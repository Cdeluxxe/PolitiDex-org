#!/usr/bin/env node
// test-state-leg-url-seed-b2.mjs — state-legislator URL seed, batch 2 (WV, AZ, MN Senate, IN Senate, MO, NV).
// No network, no database.
//   · seed file schema: same record shape as batch 1 / the Open States member-page file,
//     260 https rows in the six batch-2 states, every row reviewable, URLs unique;
//   · every seeded URL passes page-ownership.mjs as that legislator's own page;
//   · zero overlap with batch 1 and db/raw-ingest-openstates-member-pages-2026-12.json
//     (politician ids and URLs), and both files are byte-identical to HEAD / origin/main;
//   · merge order: batch 2 is spread last, so batch 1 and Open States rows always win;
//   · every seeded id is an active sitting tier-3 legislator;
//   · PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves the seed out, and every row neither seed
//     touches is byte-identical with the seed on or off;
//   · net coverage gain: sitting tier-3 legislators who gain a raw-ingest URL.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (f) => readFileSync(path.join(root, f), "utf8");
const seed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch2.json"));
const b1 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch1.json"));
const os = JSON.parse(rd("db/raw-ingest-openstates-member-pages-2026-12.json"));
const share = JSON.parse(rd("db/share-index.json"));
const { pageOwnership } = await import(pathToFileURL(path.join(root, "netlify/lib/page-ownership.mjs")).href);
const B = await import(pathToFileURL(path.join(root, "scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs")).href);

let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

const STATES = ["WV", "AZ", "MN", "IN", "MO", "NV"];
const EXPECT_SEED = { WV: 117, AZ: 72, MN: 36, IN: 28, MO: 5, NV: 2 };
const EXPECT_GAIN = { WV: 117, AZ: 72, MN: 36, IN: 28, MO: 5, NV: 2 };
// Roster cleanup (Dec 2026): schomacker_mn and the departed NV Assembly rows are now Former, and gallant_nv (moved to the Senate) counts as a gap until the roster-cleanup seed, so MN 37 -> 36 and NV 9 -> 3 before batch 2.
const EXPECT_GAP_BEFORE = { WV: 118, AZ: 74, MN: 36, IN: 29, MO: 6, NV: 3 };
// After the roster cleanup MN 1 -> 0 and NV 7 -> 1 (gallant_nv is still a gap right after batch 2; the roster-cleanup seed covers her).
const EXPECT_GAP_AFTER = { WV: 1, AZ: 2, MN: 0, IN: 1, MO: 1, NV: 1 };
const KEYS = ["accepted_because", "chamber", "district", "openstates_id", "openstates_name", "state", "url"];
const norm = (u) => String(u).toLowerCase().replace(/\/$/, "");

t("seed file: header (version, batch, states, source)", () => {
  assert.equal(seed.version, "state-leg-url-seed-batch2-v1");
  assert.equal(seed.batch, 2);
  assert.deepEqual(seed.states, STATES);
  assert.equal(seed.source, "https://data.openstates.org/people/current/");
  assert.equal(typeof seed.politicians, "object");
});

t("seed file: 260 rows, per-state counts WV 117 / AZ 72 / MN 36 / IN 28 / MO 5 / NV 2, summary agrees", () => {
  const P = seed.politicians;
  assert.equal(Object.keys(P).length, 260);
  const by = {};
  for (const v of Object.values(P)) by[v.state] = (by[v.state] || 0) + 1;
  assert.deepEqual(by, EXPECT_SEED);
  assert.equal(seed.summary.seeded, 260);
  const byCh = {};
  for (const v of Object.values(P)) { const k = v.state + " " + v.chamber; byCh[k] = (byCh[k] || 0) + 1; }
  assert.deepEqual(byCh, seed.summary.by_state_chamber);
  for (const v of Object.values(P)) if (v.state === "MN" || v.state === "IN") assert.equal(v.chamber, "senate", v.state + " senate only");
});

t("seed file: every row has the Open States record shape, an https URL, chamber house/senate, an ocd-person id and review reasons", () => {
  for (const [pid, v] of Object.entries(seed.politicians)) {
    assert.deepEqual(Object.keys(v).sort(), KEYS, pid + " keys");
    assert.match(v.url, /^https:\/\/[^\s]+$/, pid + " url");
    assert.ok(STATES.includes(v.state), pid + " state " + v.state);
    assert.ok(["house", "senate"].includes(v.chamber), pid + " chamber");
    assert.match(v.openstates_id, /^ocd-person\//, pid + " openstates_id");
    assert.ok(typeof v.openstates_name === "string" && v.openstates_name.trim(), pid + " openstates_name");
    assert.ok(Array.isArray(v.accepted_because) && v.accepted_because.length, pid + " accepted_because");
  }
});

t("seed file: URLs unique within the seed", () => {
  const seen = new Map();
  for (const [pid, v] of Object.entries(seed.politicians)) {
    const n = norm(v.url);
    assert.ok(!seen.has(n), v.url + " on both " + seen.get(n) + " and " + pid);
    seen.set(n, pid);
  }
});

t("every seeded URL passes the ownership check as that legislator's own page", () => {
  for (const [pid, v] of Object.entries(seed.politicians)) {
    const o = pageOwnership({ link: v.url, politicianId: pid, sourceType: B.SOURCE_TYPE });
    assert.ok(o.own && o.kind === "legislature_member_page", pid + " " + v.url + " " + JSON.stringify(o));
  }
});

t("ownership rules stay narrow: other chamber, roster, id-less, lookalike and http WV/AZ addresses are refused", () => {
  const own = (link, pid) => pageOwnership({ link, politicianId: pid, sourceType: B.SOURCE_TYPE }).own;
  const wvDel = Object.keys(seed.politicians).find((p) => seed.politicians[p].state === "WV" && seed.politicians[p].chamber === "house");
  const wvSen = Object.keys(seed.politicians).find((p) => seed.politicians[p].state === "WV" && seed.politicians[p].chamber === "senate");
  const azRep = Object.keys(seed.politicians).find((p) => seed.politicians[p].state === "AZ" && seed.politicians[p].chamber === "house");
  assert.ok(!own("https://www.wvlegislature.gov/Senate1/lawmaker.cfm?member=Senator%20Adkins", wvDel), "delegate on a Senate page");
  assert.ok(!own("https://www.wvlegislature.gov/House/lawmaker.cfm?member=Delegate%20Azinger", wvSen), "senator on a House page");
  assert.ok(!own("https://www.wvlegislature.gov/House/roster.cfm?member=Delegate%20Adkins", wvDel), "roster page");
  assert.ok(!own("https://www.wvlegislature.gov/House/lawmaker.cfm", wvDel), "no member");
  assert.ok(!own("http://www.wvlegislature.gov/House/lawmaker.cfm?member=Delegate%20Adkins", wvDel), "http");
  assert.ok(!own("https://wvlegislature.gov.evil.example/House/lawmaker.cfm?member=Delegate%20Adkins", wvDel), "lookalike host");
  assert.ok(!own("https://www.azleg.gov/senate-member/?legislature=57&legislator=2366", azRep), "representative on a Senate page");
  assert.ok(!own("https://www.azleg.gov/house-member/", azRep), "id-less");
  assert.ok(!own("https://www.azleg.gov/house-member/?legislature=57&legislator=2366", wvDel), "another state");
});

t("zero overlap with batch 1 and the existing Open States file (politician ids and URLs)", () => {
  for (const other of [b1, os]) {
    const ids = new Set(Object.keys(other.politicians));
    const urls = new Set(Object.values(other.politicians).map((v) => norm(v.url)));
    assert.deepEqual(Object.keys(seed.politicians).filter((p) => ids.has(p)), []);
    assert.deepEqual(Object.entries(seed.politicians).filter(([, v]) => urls.has(norm(v.url))).map(([p]) => p), []);
  }
});

t("batch 1 and the existing Open States file are unchanged (byte-identical to HEAD / origin/main when available)", () => {
  for (const f of ["db/raw-ingest-state-leg-url-seed-batch1.json", "db/raw-ingest-openstates-member-pages-2026-12.json"]) {
    const now = readFileSync(path.join(root, f));
    for (const ref of ["HEAD", "origin/main"]) {
      let old;
      try { old = execFileSync("git", ["show", ref + ":" + f], { cwd: root, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { continue; }
      assert.ok(now.equals(old), f + " differs from " + ref);
    }
  }
});

t("merge order: batch 2 is spread last, so batch 1 and Open States rows always win", () => {
  const core = rd("netlify/lib/raw-ingest-core.mjs");
  assert.ok(core.includes("politicians: { ...(STATE_LEG_URL_SEED_BATCH1.politicians || {}), ...(OPENSTATES_MEMBER_PAGES.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH2.politicians || {})"), "batch 2 spread last");
  assert.ok(core.includes("openstates: OPENSTATES_WITH_STATE_LEG_SEED"), "resolver receives the merged doc");
  assert.ok(core.includes("process.env?.PDX_STATE_LEG_URL_SEED_DISABLED"), "kill switch env read");
  const someB1 = Object.keys(b1.politicians)[0];
  const merged = { [someB1]: { url: "https://example.invalid/seed2" }, ...b1.politicians };
  assert.deepEqual(merged[someB1], b1.politicians[someB1]);
});

const coreUrl = pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href;
const coreOut = (env) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", [
  "const C = await import(" + JSON.stringify(coreUrl) + ");",
  "const rows = C.ROSTER.map((r) => ({ pid: r.politician_id, tier: r.tier, urls: [...(r.sources || []).map((s) => s && s.url), r.official && r.official.url].filter(Boolean), json: JSON.stringify(r) }));",
  "const res = C.RESOLUTION.resolved.map((x) => ({ pid: x.politician_id, via: x.via, url: x.url }));",
  "console.log(JSON.stringify({ seedApplied: C.STATE_LEG_URL_SEED_APPLIED, rows, res }));",
].join("\n")], { encoding: "utf8", maxBuffer: 1 << 30, env: { ...process.env, ...env } }));

const on = coreOut({});
const off = coreOut({ PDX_STATE_LEG_URL_SEED_DISABLED: "1" });
const seedIds = new Set(Object.keys(seed.politicians));
const b1Ids = new Set(Object.keys(b1.politicians));
// Batch 3 (spread after batch 2) touches its own rows too; they are not "rows neither seed touches".
const b3Ids = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch3.json")).politicians));
// Batch 4 (spread after batch 3) touches its own rows too, including galaviz_id, whose stale Open States ID house row it overrides.
const b4Ids = new Set([...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch4.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-roster-cleanup.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-mi-hi.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-maine-133rd.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-al.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ks.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ky.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ia.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-final-4.json")).politicians)]); // + the roster-cleanup seed spread after batch 4, the Michigan + Hawaii seed spread after it, and the Maine 133rd seed spread after that

const STATE_NAME = { "West Virginia": "WV", Arizona: "AZ", Minnesota: "MN", Indiana: "IN", Missouri: "MO", Nevada: "NV" };
const sittingAny = (pid) => {
  const p = share.people?.[pid];
  if (!p || !STATE_NAME[p.s]) return null;
  const o = p.o || "";
  if (/^Former\b/.test(o) || /Candidate/.test(o)) return null;
  if (!/(Representative|Senator|Delegate|Legislat|Assembly)/.test(o)) return null;
  return STATE_NAME[p.s];
};

t("every seeded id is an active sitting tier-3 legislator in its seed state", () => {
  const rows = new Map(on.rows.map((r) => [r.pid, r]));
  for (const [pid, v] of Object.entries(seed.politicians)) {
    const r = rows.get(pid);
    assert.ok(r, pid + " on roster");
    assert.equal(r.tier, 3, pid + " tier");
    assert.equal(sittingAny(pid), v.state, pid + " sitting in " + v.state);
  }
});

t("env kill switch: PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves batch 2 out; with it on all 260 rows resolve by step 6", () => {
  assert.equal(on.seedApplied, true);
  assert.equal(off.seedApplied, false);
  const seedUrls = new Set(Object.values(seed.politicians).map((v) => v.url));
  assert.equal(off.rows.filter((r) => r.urls.some((u) => seedUrls.has(u))).length, 0, "no seeded URL on any row while disabled");
  assert.equal(off.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates").length, 0, "no batch-2 row resolved by step 6 while disabled");
  assert.equal(on.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates").length, 260);
  const rows = new Map(on.rows.map((r) => [r.pid, r]));
  for (const [pid, v] of Object.entries(seed.politicians)) assert.ok(rows.get(pid).urls.includes(v.url), pid + " carries its seeded URL");
});

t("every row neither seed touches is byte-identical with the seed on or off; no row loses a URL", () => {
  const b = new Map(off.rows.map((r) => [r.pid, r]));
  let changedOutside = 0, lost = 0;
  for (const r of on.rows) {
    const o = b.get(r.pid);
    if (!seedIds.has(r.pid) && !b1Ids.has(r.pid) && !b3Ids.has(r.pid) && !b4Ids.has(r.pid) && r.json !== o.json) changedOutside++;
    if (o.urls.length && !r.urls.length) lost++;
  }
  assert.equal(changedOutside, 0);
  assert.equal(lost, 0);
});

t("existing batch 1 and Open States resolutions are unchanged by batch 2", () => {
  // The kill switch turns batch 1 off too, so compare with the seed ON against the committed files themselves.
  const res = new Map(on.res.filter((x) => x.via === "openstates").map((x) => [x.pid, x.url]));
  const rows = new Map(on.rows.map((r) => [r.pid, r]));
  let checked = 0;
  for (const src of [os, b1]) for (const [pid, v] of Object.entries(src.politicians)) {
    if (!res.has(pid) || b4Ids.has(pid)) continue;
    assert.equal(res.get(pid), v.url, pid + " resolved to a different URL");
    assert.ok(rows.get(pid).urls.includes(v.url), pid + " lost its page");
    checked++;
  }
  assert.ok(checked > 1000, "checked " + checked);
  for (const pid of b1Ids) if (res.has(pid)) assert.equal(res.get(pid), b1.politicians[pid].url, pid);
  assert.equal(on.res.filter((x) => x.via === "openstates" && b1Ids.has(x.pid)).length, 311, "batch 1 still resolves its 311 rows (310 + zamora_nm since the final-4 cleanup)");
});

// The kill switch turns off batch 1 as well, so compare against batch 1 alone (batch 2 file emptied in memory is not
// possible here); instead "before" is measured with the seed on, counting only rows whose URL did not come from batch 2.
const b2Urls = new Map(Object.entries(seed.politicians).map(([p, v]) => [p, v.url]));
// A URL that batch 3 added later does not count as "had before batch 2".
const b3Urls = new Map(Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch3.json")).politicians).map(([p, v]) => [p, v.url]));
// A URL that batch 4 added later does not count as "had before batch 2" either.
const b4Urls = new Map([...Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch4.json")).politicians), ...Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-roster-cleanup.json")).politicians), ...Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-mi-hi.json")).politicians), ...Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-maine-133rd.json")).politicians).filter(([, v]) => v.url), ...Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-al.json")).politicians), ...Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ky.json")).politicians), ...Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ia.json")).politicians), ...Object.entries(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-final-4.json")).politicians)].map(([p, v]) => [p, v.url]));
const hadBefore = (r) => r.urls.some((u) => !(seedIds.has(r.pid) && u === b2Urls.get(r.pid)) && !(b3Ids.has(r.pid) && u === b3Urls.get(r.pid)) && !(b4Ids.has(r.pid) && u === b4Urls.get(r.pid)));

t("net coverage gain: seeded sitting tier-3 legislators who gain a URL, per state", () => {
  const gain = {};
  for (const st of STATES) gain[st] = 0;
  for (const r of on.rows) {
    if (!seedIds.has(r.pid) || r.tier !== 3 || !sittingAny(r.pid)) continue;
    if (!hadBefore(r) && r.urls.includes(b2Urls.get(r.pid))) gain[seed.politicians[r.pid].state]++;
  }
  console.log("    gained:", STATES.map((st) => st + " " + gain[st]).join(", "), "total", Object.values(gain).reduce((a, x) => a + x, 0));
  assert.deepEqual(gain, EXPECT_GAIN);
});

t("net coverage: sitting tier-3 gap per state, before batch 2 -> after (WV 118->1, AZ 74->2, MN 37->1, IN 29->1, MO 6->1, NV 9->7)", () => {
  const before = {}, after = {}, total = {};
  for (const st of STATES) { before[st] = 0; after[st] = 0; total[st] = 0; }
  for (const r of on.rows) {
    const st = r.tier === 3 ? sittingAny(r.pid) : null;
    if (!st) continue;
    total[st]++;
    if (!hadBefore(r) && !(seedIds.has(r.pid) && r.urls.includes(b2Urls.get(r.pid)))) after[st]++; // rows whose only URL came from batch 3 or batch 4 were still gaps right after batch 2
    if (!hadBefore(r)) before[st]++;
  }
  console.log("    sitting tier-3 gap before -> after:", STATES.map((st) => st + " " + before[st] + " -> " + after[st] + " of " + total[st]).join(", "));
  assert.deepEqual(before, EXPECT_GAP_BEFORE);
  assert.deepEqual(after, EXPECT_GAP_AFTER);
});

console.log("\n" + passed + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
