#!/usr/bin/env node
// test-locker-feed-budget.mjs — the whole-store Evidence Locker feed is time-boxed.
// GET /api/evidence-locker/items (no ?pid=) used to list and read every blob
// (30,000+) and returned a 504. With a deadline it serves what it read, marked
// partial; with no deadline (and with ?pid=) every key is read, as before.
import { pathToFileURL } from "node:url";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { interleaveByPolitician } from "../netlify/lib/locker-read.mjs";
import { publicCdnHeaders, CDN_DEFAULT } from "../netlify/lib/public-cdn-cache.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const { listLockerEntries, LOCKER_LIST_BUDGET_MS } = await import(pathToFileURL(join(ROOT, "netlify/functions/evidence-locker-items.mts")).href);

const mk = (pid, i) => ({ key: `${pid}/health/${i}.json`, doc: { politician_id: pid, topic: "health", position: "support", confidence: 0.9, strength: "strong", link: `https://example.gov/${pid}/${i}`, excerpt: `${pid} says number ${i} about care for families in the state.`, source_type: "campaign" } });
const makeStore = (rows, { delayMs = 0, pageSize = 50 } = {}) => {
  const data = new Map(rows.map((r) => [r.key, r.doc]));
  const st = { gets: 0, lists: 0 };
  return {
    st,
    list(opts = {}) {
      st.lists++;
      const keys = [...data.keys()].filter((k) => !opts.prefix || k.startsWith(opts.prefix));
      if (!opts.paginate) return Promise.resolve({ blobs: keys.map((key) => ({ key })) });
      return (async function* () {
        for (let i = 0; i < keys.length; i += pageSize) { if (delayMs) await new Promise((r) => setTimeout(r, delayMs)); yield { blobs: keys.slice(i, i + pageSize).map((key) => ({ key })) }; }
      })();
    },
    async get(k) { st.gets++; if (delayMs) await new Promise((r) => setTimeout(r, delayMs)); return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
  };
};
const rows = [];
for (const pid of ["a_one", "b_two", "c_three"]) for (let i = 0; i < 40; i++) rows.push(mk(pid, i));
const noFlags = { flags: [] };
const gt = new Map();

// 1. No deadline: everything is read, no partial flag (unchanged behaviour).
{
  const s = makeStore(rows);
  const full = await listLockerEntries(s, noFlags, { groundTruth: gt });
  ok(s.st.gets === rows.length, "no deadline reads every key");
  ok(full.partial === undefined, "no deadline: not marked partial");
  ok(full.count > 0, "no deadline: items are served");
  // 2. A deadline far in the future gives the same items as no deadline.
  const s2 = makeStore(rows);
  const timed = await listLockerEntries(s2, noFlags, { groundTruth: gt, deadlineAt: Date.now() + 60_000 });
  ok(JSON.stringify(timed) === JSON.stringify(full), "a roomy deadline serves exactly the same body as no deadline");
}
// 3. Deadline already passed: nothing slow happens, response is partial, and it returns at once.
{
  const s = makeStore(rows, { delayMs: 20 });
  const t0 = Date.now();
  const r = await listLockerEntries(s, noFlags, { groundTruth: gt, deadlineAt: Date.now() - 1 });
  ok(Date.now() - t0 < 1000, "an expired deadline returns quickly");
  ok(r.partial === true, "an expired deadline is marked partial");
  ok(s.st.gets === 0, "an expired deadline reads no blobs");
}
// 4. Tight deadline on a slow store: cut off well before the full read would finish, partial, still spread across people.
{
  const s = makeStore(rows, { delayMs: 25 });
  const t0 = Date.now();
  const r = await listLockerEntries(s, noFlags, { groundTruth: gt, deadlineAt: Date.now() + 150 });
  const took = Date.now() - t0;
  ok(took < 1500, `slow store is cut off near the deadline (took ${took} ms; a full read needs ~${Math.round(rows.length * 25 / 24)}+ ms of reads)`);
  ok(r.partial === true, "a cut-off read is marked partial");
  ok(s.st.gets < rows.length, "a cut-off read does not read every blob");
  ok(r.count > 0, "a cut-off read still serves what it read");
  ok(Object.keys(r.items).length === 3, "a cut-off read covers every politician, not just the first in the alphabet");
}
// 5. ?pid= reads are never time-boxed by the function (prefix read, small).
{
  const s = makeStore(rows);
  const r = await listLockerEntries(s, noFlags, { groundTruth: gt, pids: ["b_two"], deadlineAt: Date.now() - 1 });
  ok(r.partial === undefined && r.count > 0, "?pid= path ignores the whole-store deadline");
}
// 6. Interleave keeps every key once.
{
  const keys = rows.map((r) => r.key);
  const il = interleaveByPolitician(keys);
  ok(il.length === keys.length && new Set(il).size === keys.length, "interleave keeps every key exactly once");
  ok(il[0].startsWith("a_one/") && il[1].startsWith("b_two/") && il[2].startsWith("c_three/"), "interleave takes one key per politician in turn");
}
// 7. Wiring: the endpoint sets a budget for the unfiltered path only, and caches a partial body briefly.
{
  const src = readFileSync(join(ROOT, "netlify/functions/evidence-locker-items.mts"), "utf8");
  ok(/deadlineAt: pids\.length \? null : Date\.now\(\) \+ LOCKER_LIST_BUDGET_MS/.test(src), "GET sets the budget only when there is no ?pid=");
  ok(/body\.partial \? "public, max-age=60"/.test(src), "a partial body is cached for 60 s, not 300");
  ok(LOCKER_LIST_BUDGET_MS <= 8000, "the budget leaves room inside a 10 s function");
  ok(/publicCdnHeaders\(\{[^}]*cdn: CDN_DEFAULT[^}]*varyQuery: true/.test(src), "the CDN keeps the feed 300 s with stale-while-revalidate, varying on the query");
  const h = publicCdnHeaders({ status: 200, cacheControl: "public, max-age=60", cdn: CDN_DEFAULT, varyQuery: true });
  ok(/s-maxage=300/.test(h["netlify-cdn-cache-control"]) && /stale-while-revalidate/.test(h["netlify-cdn-cache-control"]), "the CDN value is s-maxage=300 with stale-while-revalidate");
  ok(h["cache-control"] === "public, max-age=60" && h["netlify-vary"] === "query", "the browser value is unchanged and the CDN varies on the query");
  const pl = readFileSync(join(ROOT, "profile-locker.js"), "utf8");
  ok(/if \(pp\) return \(loading = loadFor\(pp\)\);/.test(pl), "a person page reads only its own politician (?pid=), not the whole feed");
}
if (failures.length) { console.log(`FAIL ${failures.length}\n - ` + failures.join("\n - ")); process.exit(1); }
console.log(`ok — ${passed} checks passed`);
