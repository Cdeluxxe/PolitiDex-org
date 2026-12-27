#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-generator-section-priority.mjs — bill generator priority + section map
// ─────────────────────────────────────────────────────────────────────────────
// Pins the provisions generator upgrade:
//   1. priority: bills that died in committee without passing a chamber are
//      skipped; 119th enacted / chamber-passed bills go first, then 118th, then
//      117th and earlier; bills that passed a chamber and failed later still
//      count as moved; bills that never passed a chamber wait until every moved
//      bill of every Congress is done
//   2. section map: the bill's own text is read section by section, every
//      canonical issue key each section touches is recorded, and distinct
//      touches on the same key (subsections / sentences) are counted separately,
//      including a "southern border" subsection the shared clean-up used to strip
//   3. the run stores the section map on the provisions record, adds it to
//      records that were already current, upgrades a summary-based map once the
//      bill text is on file, and bp-prov-v1 readers still read the record
//
//   node scripts/test-bill-generator-section-priority.mjs   (no database, no network)

import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`   ── ${t}`);

const dir = mkdtempSync(join(tmpdir(), "bp-prio-test-"));
const build = async (entry, out) => {
  await esbuild.build({ entryPoints: [entry], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
};
const P = await build(join(ROOT, "netlify/lib/bill-provisions-priority.ts"), join(dir, "prio.mjs"));
const S = await build(join(ROOT, "netlify/lib/bill-provisions-sections.ts"), join(dir, "sec.mjs"));
const C = await build(join(ROOT, "netlify/lib/bill-provisions-core.ts"), join(dir, "core.mjs"));
const R = await build(join(ROOT, "netlify/lib/bill-provisions-run.ts"), join(dir, "run.mjs"));
const canon = new Set(JSON.parse(readFileSync(join(ROOT, "db/issue-keys.json"), "utf8")).keys);

// ── 1. priority ─────────────────────────────────────────────────────────────
section("1 · priority order");
{
  const enacted = { congress: 119, st: "enacted", sl: "Enacted — became law" };
  const ph = { congress: 119, st: "passed_house", sl: "Passed the House — not law" };
  const later = { congress: 118, st: "failed", sl: "Failed — passed the House, never passed the Senate" };
  const laterHist = { congress: 117, st: "failed", sl: "Failed — did not pass", history: [{ a: "Passed the Senate" }] };
  const dead = { congress: 119, st: "failed", sl: "Failed — died in committee" };
  const deadEnded = { congress: 117, st: "failed", sl: "Failed — did not pass", history: [{ a: "Introduced in the House" }, { a: "Died when the sitting ended" }] };
  const floor = { congress: 119, st: "failed", sl: "Failed — failed on the floor" };
  const pending = { congress: 119, st: "pending", sl: "Pending — no final action yet" };
  eq(P.progressClass(enacted), "moved", "enacted is moved");
  eq(P.progressClass(ph), "moved", "passed the House is moved");
  eq(P.progressClass({ congress: 119, st: "passed_senate" }), "moved", "passed the Senate is moved");
  eq(P.progressClass({ congress: 119, st: "passed_both" }), "moved", "passed both is moved");
  eq(P.progressClass({ congress: 119, st: "vetoed" }), "moved", "vetoed (passed both) is moved");
  eq(P.progressClass({ congress: 119, st: "adopted" }), "moved", "adopted is moved");
  eq(P.progressClass(later), "moved", "passed one chamber, then died at the end, is still moved");
  eq(P.progressClass(laterHist), "moved", "a chamber passage in the history counts as moved");
  eq(P.progressClass(dead), "dead_committee", "died in committee is skipped");
  eq(P.progressClass(deadEnded), "dead_committee", "an ended Congress's failed bill with no floor action died in committee");
  eq(P.progressClass(floor), "not_moved", "failed on the floor without passage is not moved, not skipped");
  eq(P.progressClass(pending), "not_moved", "pending without passage is not moved");
  ok(P.isSkipped(dead) && !P.isSkipped(floor) && !P.isSkipped(enacted), "only dead-in-committee bills are skipped");

  const q = [
    { id: "117 moved", congress: 117, st: "enacted" },
    { id: "119 pending", congress: 119, st: "pending" },
    { id: "118 moved", congress: 118, st: "passed_house" },
    { id: "116 moved", congress: 116, st: "enacted" },
    { id: "119 moved", congress: 119, st: "enacted" },
    { id: "118 pending", congress: 118, st: "pending" },
    { id: "119 moved later-failed", congress: 119, st: "failed", sl: "Failed — passed the Senate, failed in the House" },
  ];
  const order = q.slice().sort((a, b) => P.compareQueue(a, b, (x, y) => x.id.localeCompare(y.id))).map((x) => x.id);
  eq(order, ["119 moved", "119 moved later-failed", "118 moved", "117 moved", "116 moved", "119 pending", "118 pending"], "119th moved → 118th → 117th → earlier, then bills that never passed a chamber");
}

// ── 2. section map ──────────────────────────────────────────────────────────
section("2 · section-by-section multi-touch map");
const TEXT = [
  "SEC. 2. BORDER. (a) The Secretary of Homeland Security shall construct physical barriers along the southern border. (b) The Secretary shall hire additional Border Patrol agents. (c) This section takes effect on enactment.",
  "SEC. 3. HOUSING. The Secretary shall provide rental assistance vouchers to low-income tenants. Grants are authorized for affordable housing construction. Mortgage insurance premiums for first-time homebuyers are reduced.",
  "SEC. 4. DEFINITIONS. In this Act, the term border barrier means a wall.",
  "SEC. 5. NORTHERN BORDER. The Commissioner shall deploy surveillance towers along the northern border.",
  "SEC. 6. TAXES. The child tax credit is increased to $2,500. The corporate income tax rate is reduced.",
  "SEC. 7. LAND. The boundary shall run thence north to the corner; along the southern border of said parcel to the road.",
].join("\n\u2029\n");
{
  const m = S.buildSectionMap({ text: TEXT, textVersion: "Enrolled (2026-01-01)" });
  ok(m && m.basis === "bill_text", "a stored bill text is mapped from its sections");
  eq(m.sectionsRead, 6, "every section is read");
  eq(m.sections.map((s) => s.ref), ["Sec. 2", "Sec. 3", "Sec. 4", "Sec. 5", "Sec. 6", "Sec. 7"], "each section is named by its own number");
  const border = m.touches.border_security || [];
  eq(border.filter((t) => t.ref === "Sec. 2").map((t) => t.unit), ["(a)", "(b)"], "Sec. 2 touches border security twice: the southern border barriers in (a) and Border Patrol agents in (b)");
  ok(border.some((t) => t.ref === "Sec. 5"), "Sec. 5 (northern border) touches border security");
  eq(border.filter((t) => t.ref === "Sec. 5").length, 1, "a section heading is not counted as a separate touch");
  eq(m.touchCounts.border_security, 3, "border security has 3 counted touches across the bill");
  eq(m.touchCounts.housing, 3, "Sec. 3 touches housing three ways (vouchers, construction grants, first-time buyer mortgage insurance)");
  ok((m.touchCounts.housing_support || 0) >= 1 && (m.touchCounts.housing_first_time || 0) >= 1, "every canonical key a section touches is recorded, not just one broad tag");
  ok((m.touchCounts.child_tax_credit || 0) >= 1 && (m.touchCounts.corporate_tax_rate || 0) >= 1, "Sec. 6 records both the child tax credit and the corporate rate");
  const def = m.sections.find((s) => s.ref === "Sec. 4");
  ok(def && def.operative === false && def.touches === 0, "a definitions section is marked non-operative and not counted");
  ok(!(m.touches.border_security || []).some((t) => t.ref === "Sec. 7"), "a property description (southern border of said parcel) is not read as the national border");
  ok(m.keys.every((k) => canon.has(k)), "every mapped key is a canonical issue key");
  ok(m.keys.every((k) => m.touchCounts[k] >= 1 || m.sections.some((s) => !s.operative && s.keys.includes(k))), "every key has a touch count");
  eq(m.totalTouches, Object.values(m.touchCounts).reduce((a, b) => a + b, 0), "total touches is the sum of the per-key counts");
  eq(S.buildSectionMap({ text: TEXT }).sig, m.sig, "the map signature is stable for the same text");
  ok(S.buildSectionMap({ text: TEXT + " SEC. 8. More." }).sig !== m.sig, "a changed text changes the map signature");

  const sum = S.buildSectionMap({ summary: "This bill directs the Nuclear Regulatory Commission to license future recycling facilities that reprocess spent nuclear fuel. The bill applies to domestic facilities that reprocess spent nuclear fuel." });
  eq(sum?.basis, "summary", "with no bill text the summary is mapped and marked as summary basis");
  eq(S.buildSectionMap({ summary: "short" }), null, "no text and no usable summary gives no map");
}

// ── 3. the run ──────────────────────────────────────────────────────────────
section("3 · run: priority queue, skip, stored section map, compatibility");
const CRS = "This bill directs the Nuclear Regulatory Commission (NRC) to license future recycling facilities that reprocess certain spent nuclear fuel under regulations for special nuclear material. The bill applies to domestic facilities that reprocess spent nuclear fuel in a manner that does not isolate plutonium.";
const GOOD = JSON.stringify({ points: [
  { text: "Tells the Nuclear Regulatory Commission to license future plants that recycle used nuclear fuel.", from: "directs the Nuclear Regulatory Commission (NRC) to license future recycling facilities" },
  { text: "Covers only U.S. plants that do not separate out plutonium.", from: "The bill applies to domestic facilities that reprocess spent nuclear fuel in a manner that does not isolate plutonium." },
] });
const memStore = () => {
  const m = new Map();
  return { m, get: async (k) => m.get(k) ?? null, setJSON: async (k, v) => { m.set(k, JSON.parse(JSON.stringify(v))); }, list: async ({ prefix }) => ({ blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }) };
};
const NOW = new Date("2026-12-26T12:00:00Z");
const key = (c, n) => `us/${c}/${encodeURIComponent(n)}`;
const bills = [
  [117, "H.R. 10", { st: "enacted", sl: "Enacted — became law" }],
  [119, "H.R. 20", { st: "pending", sl: "Pending — no final action yet" }],
  [118, "H.R. 30", { st: "passed_senate", sl: "Passed the Senate — not law" }],
  [119, "H.R. 40", { st: "failed", sl: "Failed — died in committee" }],
  [119, "H.R. 50", { st: "enacted", sl: "Enacted — became law" }],
  [116, "H.R. 60", { st: "enacted", sl: "Enacted — became law" }],
  [119, "H.R. 70", { st: "failed", sl: "Failed — passed the House, never passed the Senate" }],
];
const pageKeys = bills.map(([c, n]) => key(c, n));
const inputs = async (w) => new Map(w.map((x) => [`${x.congress}|${x.number}`, { congress: x.congress, number: x.number, measureType: "bill", title: "Nuclear recycling", summary: CRS, sourceUrl: "https://www.congress.gov/" }]));
const progress = async () => new Map(bills.map(([c, n, p]) => [`${c}|${n}`, p]));
const texts = new Map([["119|H.R. 50", { text: TEXT, textVersion: "Enrolled" }]]);
const billText = async (inp) => texts.get(`${inp.congress}|${inp.number}`) || null;
{
  const store = memStore();
  const order = [];
  const generate = async (_s, u) => { const m = /Measure: ([^\n]+?) \((\d+)th/.exec(u); order.push(`${m[2]}|${m[1]}`); return GOOD; };
  let state = null;
  const r1 = await R.runProvisions({ pageKeys, handBuilt: new Set(), inputs, progress, billText, generate, store, state, now: () => NOW, maxPerRun: 2, log: () => {} });
  state = r1.state;
  eq(order, ["119|H.R. 50", "119|H.R. 70"], "first run (cap 2) generates the 119th enacted bill and the 119th bill that passed a chamber");
  eq(r1.report.skippedDeadCommittee, 1, "the bill that died in committee is skipped");
  ok(!store.m.has(key(119, "H.R. 40")), "nothing is written for the dead-in-committee bill");
  const rec50 = store.m.get(key(119, "H.R. 50"));
  eq([rec50.v, rec50.status, rec50.items.length], ["bp-prov-v1", "ok", 2], "the record keeps the bp-prov-v1 shape and its checked points");
  eq(rec50.sections?.basis, "bill_text", "the new record carries a section map read from the bill text");
  eq(rec50.sections?.touchCounts?.border_security, 3, "the stored map keeps multi-touch counts");
  ok(C.provisionsForPage(rec50, "119", "H.R. 50")?.items.length === 2, "bp-prov-v1 readers still read a record that carries a section map");

  order.length = 0;
  const r2 = await R.runProvisions({ pageKeys, handBuilt: new Set(), inputs, progress, billText, generate, store, state, now: () => NOW, maxPerRun: 2, log: () => {} });
  state = r2.state;
  eq(order, ["118|H.R. 30", "117|H.R. 10"], "next run walks back to the 118th, then the 117th");
  order.length = 0;
  const r3 = await R.runProvisions({ pageKeys, handBuilt: new Set(), inputs, progress, billText, generate, store, state, now: () => NOW, maxPerRun: 2, log: () => {} });
  state = r3.state;
  eq(order, ["116|H.R. 60", "119|H.R. 20"], "then earlier moved bills, and only then a 119th bill that never passed a chamber");
  eq(store.m.get(key(118, "H.R. 30")).sections?.basis, "summary", "a bill with no stored text gets a summary-based map");

  // Text arrives later for the 118th bill: the summary map is upgraded, no model call.
  texts.set("118|H.R. 30", { text: TEXT, textVersion: "Engrossed" });
  let calls = 0;
  const r4 = await R.runProvisions({ pageKeys, handBuilt: new Set(), inputs, progress, billText, generate: async () => { calls++; return GOOD; }, store, state, now: () => NOW, log: () => {} });
  eq(calls, 0, "upgrading a section map makes no model call");
  eq(store.m.get(key(118, "H.R. 30")).sections?.basis, "bill_text", "a summary-based map is rebuilt from the bill text once it is on file");
  state = r4.state;
}
{
  // Records written before this upgrade (no section map) get one added.
  const store = memStore();
  const old = C.okRecord({ congress: 119, number: "H.R. 50", measureType: "bill", title: "x" }, C.pickSource({ congress: 119, number: "H.R. 50", measureType: "bill", title: "x", summary: CRS, sourceUrl: "" }).source, [{ t: "Tells the Nuclear Regulatory Commission to license future plants that recycle used nuclear fuel.", q: "directs the Nuclear Regulatory Commission (NRC) to license future recycling facilities" }], NOW);
  await store.setJSON(key(119, "H.R. 50"), old);
  const state = { v: C.PROVISIONS_VERSION, pages: { [key(119, "H.R. 50")]: { sig: old.sig, status: "ok", at: old.generatedAt, points: 1 } } };
  let calls = 0;
  const r = await R.runProvisions({ pageKeys: [key(119, "H.R. 50")], handBuilt: new Set(), inputs, progress, billText, generate: async () => { calls++; return GOOD; }, store, state, now: () => NOW, log: () => {} });
  const rec = store.m.get(key(119, "H.R. 50"));
  eq(calls, 0, "adding a section map to a current record makes no model call");
  eq([rec.sections?.basis, rec.items.length, rec.v], ["bill_text", 1, "bp-prov-v1"], "the old record keeps its points and version and gains the section map");
  ok(r.state.pages[key(119, "H.R. 50")].mapSig, "the state remembers the map so it is not redone");
  const again = await R.runProvisions({ pageKeys: [key(119, "H.R. 50")], handBuilt: new Set(), inputs, progress, billText, generate: async () => { calls++; return GOOD; }, store, state: r.state, now: () => NOW, log: () => {} });
  eq(again.report.mapped, 0, "a current map is not rewritten");
}
{
  // Without a progress reader (older callers) nothing is skipped and the run still works.
  const store = memStore();
  const r = await R.runProvisions({ pageKeys, handBuilt: new Set(), inputs, generate: async () => GOOD, store, state: null, now: () => NOW, log: () => {} });
  eq([r.report.generated, r.report.skippedDeadCommittee], [7, 0], "with no status source every page is still generated");
}

// ── 4. wiring ───────────────────────────────────────────────────────────────
section("4 · worker wiring");
{
  const fn = readFileSync(join(ROOT, "netlify/functions/bill-provisions.mts"), "utf8");
  ok(/progress: \(wanted\) => loadProgress\(pageStore, wanted\)/.test(fn), "the worker hands each page's stored status to the run");
  ok(/billText: \(inp: any\) => billTextFrom\(rawStore, inp.rawRef\)/.test(fn), "the worker hands the stored bill text to the run");
  ok(/textFromResponses/.test(fn), "the bill text is read from the stored GovInfo payload");
  ok(!/\.(insert|update|delete)\(/.test(fn.replace(/store\.delete\(PROVISIONS_LOCK_KEY\)/, "")), "the worker still writes no database rows");
}

rmSync(dir, { recursive: true, force: true });
if (failures.length) {
  console.log(`✗ ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.log("  ✗ " + f);
  process.exit(1);
}
console.log(`✓ bill generator priority + section map: ${passed} checks passed`);
