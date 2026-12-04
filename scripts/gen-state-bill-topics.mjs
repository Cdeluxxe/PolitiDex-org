#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-state-bill-topics.mjs — state bills → issue keys (display only)
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. Writes db/state-bill-topics.json: for each state bill with a recorded
// floor vote on the site, the issue keys it is about, chosen by the reviewed
// rules in scripts/state-bill-topic-rules.mjs (bill-title phrases and Open States
// subject terms, strong matches only). A bill no rule matches is left out —
// untagged is the default and is honest.
//
// WHERE THE BILLS COME FROM. The site's own public read,
// GET <base>/api/voting-record/member/<pid>?view=state-votes, which returns each
// vote's bill key, Open States title and subjects. For every state chamber in
// db/openstates-person-map-2026-12.json it samples members, then reads every
// page for the members with the most votes on file (they sat for nearly every
// floor vote, so between them they cover the chamber's bills). Read-only: no
// database, no Blobs, no Open States key, nothing written anywhere but the one
// output file (and an optional cache of what was read).
//
// WHAT THE FILE IS FOR. The issue drawer lists a state floor vote under the
// topic its bill is filed under, labelled as a state floor vote. The file is
// never read by a score, the Evidence Locker, a conflict or alignment check, a
// publish gate or a promotion — see scripts/test-state-vote-topics.mjs.
//
//   node scripts/gen-state-bill-topics.mjs [--base https://politidex.fyi]
//        [--cache /path/bills.json] [--from-cache] [--per-chamber 2] [--sample 8]
//        [--report /path/report.json] [--full wy,ut]   (--full: read every mapped
//        member of those states, not just the top voters — for pilot states)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as RULES from "./state-bill-topic-rules.mjs";
const { RULES_VERSION, tagStateBill, assertRulesValid } = RULES;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const flag = (n) => process.argv.includes(`--${n}`);
const BASE = String(arg("base", "https://politidex.fyi")).replace(/\/$/, "");
const CACHE = arg("cache", "");
const PER_CHAMBER = +arg("per-chamber", 2);
const SAMPLE = +arg("sample", 8);
const REPORT = arg("report", "");
const FULL = new Set(String(arg("full", "")).toUpperCase().split(",").filter(Boolean));
const MERGE = arg("merge", "");   // an earlier cache whose bills are kept alongside this read
const OUT = join(ROOT, "db/state-bill-topics.json");

assertRulesValid(readFileSync(join(ROOT, "alignment-tool.js"), "utf8"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json" } });
      if (r.ok) return await r.json();
      if (r.status < 500) return null;
    } catch { /* retry */ }
    await sleep(800 * (i + 1));
  }
  return null;
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}
const svUrl = (pid, page, size) => `${BASE}/api/voting-record/member/${encodeURIComponent(pid)}?view=state-votes&page=${page}&pageSize=${size}`;

async function crawl() {
  const map = JSON.parse(readFileSync(join(ROOT, "db/openstates-person-map-2026-12.json"), "utf8")).people || {};
  const chambers = new Map();
  for (const v of Object.values(map)) {
    if (!v?.pid) continue;
    const k = `${String(v.state || "").toUpperCase()}|${v.chamber || ""}`;
    if (!chambers.has(k)) chambers.set(k, []);
    chambers.get(k).push(v.pid);
  }
  const bills = {};      // billKey → { state, bill, title, subjects }
  const people = {};     // pid → { total, read }
  for (const [ck, pids] of [...chambers].sort()) {
    // Spread the sample across the chamber rather than the first names alphabetically.
    const full = FULL.has(ck.split("|")[0]);
    if (FULL.size && !full) continue;
    const step = Math.max(1, Math.floor(pids.length / SAMPLE));
    const sample = full ? pids : pids.filter((_, i) => i % step === 0).slice(0, SAMPLE);
    const totals = await pool(sample, 4, async (pid) => ({ pid, total: (await getJson(svUrl(pid, 1, 1)))?.total || 0 }));
    const top = totals.filter((t) => t.total > 0).sort((a, b) => b.total - a.total).slice(0, full ? undefined : PER_CHAMBER);
    await pool(top, 3, async (t) => {
      let read = 0;
      for (let page = 1; page <= 100; page++) {
        const r = await getJson(svUrl(t.pid, page, 25));
        if (!r || !Array.isArray(r.items)) break;
        for (const it of r.items) {
          read++;
          if (!it.billKey) continue;
          const b = bills[it.billKey] || (bills[it.billKey] = { state: it.state, bill: it.bill, title: it.title || "", subjects: [] });
          if (!b.title && it.title) b.title = it.title;
          for (const s of it.subjects || []) if (!b.subjects.includes(s)) b.subjects.push(s);
        }
        if (!r.hasMore) break;
      }
      people[t.pid] = { total: t.total, read };
    });
    process.stderr.write(`${ck}: ${top.map((t) => `${t.pid}(${t.total})`).join(", ") || "no votes"} · bills so far ${Object.keys(bills).length}\n`);
  }
  return { base: BASE, read_on: new Date().toISOString().slice(0, 10), bills, people };
}

const data = flag("from-cache") && CACHE && existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : await crawl();
if (MERGE && existsSync(MERGE)) {
  const old = JSON.parse(readFileSync(MERGE, "utf8"));
  for (const [k, v] of Object.entries(old.bills || {})) {
    const x = data.bills[k];
    if (!x) data.bills[k] = v;
    else { if (!x.title && v.title) x.title = v.title; for (const s of v.subjects || []) if (!x.subjects.includes(s)) x.subjects.push(s); }
  }
  data.people = { ...(old.people || {}), ...(data.people || {}) };
}
if (CACHE && !flag("from-cache")) writeFileSync(CACHE, JSON.stringify(data));
if (!data.bills || !Object.keys(data.bills).length) { console.error("no bills read — nothing written"); process.exit(1); }

// WYOMING FROM THE OFFICIAL FEED. db/wy-legislature-votes.json (2025 + 2026, every
// bill with a floor roll call) is read directly: no network. A bill is tagged from
// its short catch title (whole) and the LEADING CLAUSE of the Legislature's official
// long title ("AN ACT relating to water; …" → "AN ACT relating to water"), with the
// same strict rules; the two answers are merged, and a merge that reaches more than
// MAX_KEYS topics is dropped as an omnibus. Official feed rows replace the Open
// States rows for the same bill.
const wyFile = join(ROOT, "db/wy-legislature-votes.json");
const wyOfficial = {};
if (!flag("no-wy-official") && existsSync(wyFile)) {
  const wy = JSON.parse(readFileSync(wyFile, "utf8"));
  // The same canonical key as topicBillKey() in netlify/lib/state-votes-read.ts
  // ("2026/HB0116" → "wy-2026-hb116"); scripts/test-state-vote-topics.mjs pins the two together.
  const key = (b) => { const m = /^(\d{4})\/([A-Za-z]+)0*(\d+)([A-Za-z]*)$/.exec(b); return m ? `wy-${m[1]}-${m[2].toLowerCase()}${m[3]}${m[4].toLowerCase()}` : null; };
  for (const [b, catchTitle] of Object.entries(wy.bills || {})) {
    const k = key(b); if (!k) continue;
    const longTitle = (wy.billTitles || {})[b] || "";
    wyOfficial[k] = { state: "WY", bill: b.split("/")[1].replace(/^([A-Z]+)0*/, "$1 "), title: catchTitle || "", longTitle, year: b.split("/")[0] };
  }
}

const out = {};
const report = { byState: {}, byKey: {}, hits: {} };
for (const [bk, b] of Object.entries(data.bills).sort(([a], [z]) => a.localeCompare(z))) {
  const st = String(b.state || bk.slice(0, 2)).toUpperCase();
  const s = report.byState[st] || (report.byState[st] = { bills: 0, tagged: 0 });
  s.bills++;
  if (wyOfficial[bk]) continue;   // tagged below from the official feed
  const t = tagStateBill({ title: b.title, subjects: b.subjects });
  if (!t.keys.length) continue;
  s.tagged++;
  out[bk] = t.keys;
  report.hits[bk] = { st, bill: b.bill, title: b.title, subjects: b.subjects, keys: t.keys, why: t.why };
  for (const k of t.keys) report.byKey[k] = (report.byKey[k] || 0) + 1;
}
report.wyOfficial = { bills: 0, tagged: 0, byYear: {} };
for (const [bk, w] of Object.entries(wyOfficial).sort(([a], [z]) => a.localeCompare(z))) {
  const y = report.wyOfficial.byYear[w.year] || (report.wyOfficial.byYear[w.year] = { bills: 0, tagged: 0 });
  y.bills++; report.wyOfficial.bills++;
  (report.byState.WY ||= { bills: 0, tagged: 0 });
  // tagStateBill reads only the leading clause of a multi-clause "AN ACT relating to …"
  // title, and a never-tag word anywhere in either title leaves the bill untagged.
  const a = tagStateBill({ title: w.title });
  // A resolution's long title is one running sentence, not "An Act relating to X; …", so it has
  // no leading clause to hold to: resolutions are tagged on the short title alone.
  const isAct = /^\s*an act\b/i.test(w.longTitle);
  const l = w.longTitle && isAct ? tagStateBill({ title: w.longTitle }) : { keys: [], why: {} };
  if (a.never || l.never) continue;
  const keys = [...new Set([...a.keys, ...l.keys])].sort();
  const why = {}; for (const [k, r] of Object.entries(a.why)) why[k] = r.map((x) => `catch ${x}`);
  for (const [k, r] of Object.entries(l.why)) why[k] = [...(why[k] || []), ...r.map((x) => `long ${x}`)];
  if (!keys.length || keys.length > RULES.MAX_KEYS) continue;
  y.tagged++; report.wyOfficial.tagged++;
  out[bk] = keys;
  report.hits[bk] = { st: "WY", bill: w.bill, title: w.longTitle || w.title, subjects: [], keys, why };
  for (const k of keys) report.byKey[k] = (report.byKey[k] || 0) + 1;
}
const file = {
  _note: "State bill → issue keys, display only. Generated by scripts/gen-state-bill-topics.mjs (rules in scripts/state-bill-topic-rules.mjs). Never edited by hand. Read by netlify/lib/state-votes-read.ts to list a state floor vote under its topic in the issue drawer; never read by any score, Locker, conflict or alignment path.",
  version: "state-bill-topics-v1",
  rules_version: RULES_VERSION,
  generated_on: data.read_on,
  source: `${data.base}/api/voting-record/member/<pid>?view=state-votes (Open States titles and subjects)`,
  summary: { bills_read: Object.keys(data.bills).length, bills_tagged: Object.keys(out).length, wyoming_official: report.wyOfficial },
  bills: out,
};
// One bill per line keeps the diff readable when the file is regenerated.
const body = JSON.stringify(file, null, 1).replace(/\[\n\s+("[^\]]*?)\n\s+\]/g, (m, inner) => `[${inner.replace(/\n\s+/g, " ")}]`);
writeFileSync(OUT, body + "\n");
if (REPORT) writeFileSync(REPORT, JSON.stringify({ ...report, people: data.people }, null, 1));
console.log(JSON.stringify({ bills_read: file.summary.bills_read, bills_tagged: file.summary.bills_tagged, byKey: report.byKey }, null, 0));
