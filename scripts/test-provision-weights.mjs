#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-provision-weights.mjs — one per idea, no weights
// ─────────────────────────────────────────────────────────────────────────────
// Provision rows from Dec 9, 2026 (20270101001005_vr_provision_weights). Counting
// rule changed Dec 13, 2026 (owner): NO WEIGHTS. Dec 14, 2026 (owner): every
// separate idea counts 1 on every bill, even on the same topic. Each provision row
// with a key and a side, not removed, counts exactly 1 on its topic, whatever its
// old level, and a row with no level counts too; a bill/topic side with no
// provision rows counts 1. Pins:
//   1. THE DATA. Every provision row on file has a level in {0,1,2,4} and a reason;
//      the three H.R. 7567 pesticide rows carry the real removed flag; H.R. 1's
//      deficit row is major, labelled a CBO estimate and cites CBO 61570; the
//      migration matches its JSON source and sorts after every migration on main.
//   2. THE COUNT. Removed rows and rows with no key or side add nothing; every other
//      row adds exactly 1, per bill, key and direction, whatever its old level (or
//      none), with no cap.
//   3. THE ENGINE. A bill with no provision rows counts 1. A bill with 3 scored
//      provisions on a topic counts 3 and one with 1 counts 1, regardless of old
//      levels. The curated mapping weight and primary flag move nothing. The count
//      never changes the bill's side.
//   4. THE READ PATHS. The live read and the member pack attach provisionPoints from
//      the same module, the pack key moves with the provisions and names the counting
//      rule, and the bill page prints no weight, level or weight reason.
//
//   node scripts/test-provision-weights.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { sumProvisionPoints } from "../netlify/lib/vr-provision-weights-core.mjs";
import vm from "node:vm";
import { ENGINE_FILES, makeSandbox } from "./gen-hero-showcase.mjs";
import { buildSql, MIGRATION, CBO_61570 } from "./gen-provision-weights-migration.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the data");
const DATA = JSON.parse(R("db/vr-provision-weights.json"));
eq(DATA.rows.length, 127, "every provision row on file is leveled");
for (const r of DATA.rows) {
  ok([0, 1, 2, 4].includes(r.level), `${r.number} ${r.label}: level ${r.level} is not 0/1/2/4`);
  ok(typeof r.reason === "string" && r.reason.trim().length > 10, `${r.number} ${r.label}: no reason`);
  ok(!/\bbipartisan\b|\bequity\b|Utah-first|\b(Republican|Democrat)/i.test(r.reason), `${r.number} ${r.label}: reason uses banned wording`);
  if (!r.issueKey) eq(r.level, 0, `${r.number} ${r.label}: a row with no topic key must be neutral`);
}
const removed = DATA.rows.filter((r) => r.removed);
eq(removed.length, 3, "exactly three removed rows");
ok(removed.every((r) => r.number === "H.R. 7567" && /Sec\. 1020[567] \(removed\)/.test(r.label)), "the removed rows are the H.R. 7567 pesticide rows");
ok(removed.every((r) => r.level === 0), "a removed row carries no weight");
const cbo = DATA.rows.find((r) => r.number === "H.R. 1" && r.label === "Deficit impact");
eq(cbo && cbo.level, 4, "H.R. 1's CBO deficit row is major");
ok(cbo && /^CBO estimate/.test(cbo.reason) && /\$3\.4 trillion/.test(cbo.reason) && /2025–2034/.test(cbo.reason), "the CBO row's reason says it is a CBO estimate of $3.4 trillion over 2025–2034");
const SQL = R(MIGRATION);
eq(SQL, buildSql(DATA), "the migration is stale against db/vr-provision-weights.json");
ok(SQL.includes(CBO_61570) && CBO_61570 === "https://www.cbo.gov/publication/61570", "the CBO row cites CBO 61570");
ok(/ADD COLUMN "weight_level" integer/.test(SQL) && /ADD COLUMN "weight_reason" text/.test(SQL) && /ADD COLUMN "removed" boolean DEFAULT false NOT NULL/.test(SQL), "the three columns are added");
ok(!/\bDELETE\b|\bINSERT\b|SET\s+issue_key|SET\s+support_meaning|vr_measure_issues/i.test(SQL.replace(/^\s*--.*$/gm, "")), "the pass only levels provisions — no mapping, key or direction moves");
const migs = readdirSync(join(ROOT, "netlify/database/migrations")).sort();
eq(migs[migs.length - 1], "20270101001005_vr_provision_weights", "the weights migration sorts last");
const schema = R("db/schema.ts");
ok(/weightLevel: integer\("weight_level"\)/.test(schema) && /weightReason: text\("weight_reason"\)/.test(schema) && /removed: boolean\(\)\.notNull\(\)\.default\(false\)/.test(schema), "schema.ts carries the three columns");

// ═════════════════════════════════════════════════════════════════════════════
section("2 · the count");
const m = sumProvisionPoints([
  { measureId: 1, issueKey: "national_debt", supportMeaning: "yea_opposes", weightLevel: 4, removed: false },
  { measureId: 1, issueKey: "national_debt", supportMeaning: "yea_opposes", weightLevel: 1, removed: false },
  { measureId: 1, issueKey: "national_debt", supportMeaning: "yea_opposes", weightLevel: 2, removed: false },
  { measureId: 1, issueKey: "national_debt", supportMeaning: "yea_supports", weightLevel: 4, removed: false },
  { measureId: 1, issueKey: "rural_ag", supportMeaning: "yea_opposes", weightLevel: 4, removed: true },
  { measureId: 1, issueKey: "rural_ag", supportMeaning: "yea_supports", weightLevel: 0, removed: false },
  { measureId: 1, issueKey: null, supportMeaning: "yea_supports", weightLevel: 2, removed: false },
  { measureId: 2, issueKey: "rural_ag", supportMeaning: "yea_supports", weightLevel: 4, removed: false },
  { measureId: 3, issueKey: "rural_ag", supportMeaning: "yea_supports", weightLevel: 1, removed: false },
  // Dec 14, 2026: rows with no level are separate ideas and count too.
  ...[1, 2, 3, 4, 5, 6].map(() => ({ measureId: 4, issueKey: "rural_ag", supportMeaning: "yea_supports", weightLevel: null, removed: false })),
  { measureId: 5, issueKey: "rural_ag", supportMeaning: "yea_supports", weightLevel: null, removed: false },
  { measureId: 5, issueKey: "rural_ag", supportMeaning: "yea_supports", weightLevel: 2, removed: false },
  { measureId: 5, issueKey: "rural_ag", supportMeaning: null, weightLevel: null, removed: false },
]);
const sums = Object.fromEntries(m);
eq(JSON.stringify(sums["1|national_debt|yea_opposes"]), JSON.stringify({ points: 3, provisions: 3 }), "three scored rows (old levels 4, 1, 2) count 3");
eq(sums["1|national_debt|yea_supports"].points, 1, "each direction counts on its own; one major row counts 1");
eq(sums["2|rural_ag|yea_supports"].points, 1, "one old 'major' row counts 1");
eq(sums["3|rural_ag|yea_supports"].points, 1, "one old 'minor' row counts 1 — the same as a major one");
ok(!sums["1|rural_ag|yea_opposes"], "a removed row adds nothing");
eq(sums["1|rural_ag|yea_supports"] && sums["1|rural_ag|yea_supports"].points, 1, "the level is never read: a level-0 row with a key and a side counts 1");
eq(JSON.stringify(sums["4|rural_ag|yea_supports"]), JSON.stringify({ points: 6, provisions: 6 }), "6 separate ideas with no level on one topic count 6, not 1");
eq(sums["5|rural_ag|yea_supports"].points, 2, "a row with no level and a leveled row on one side add up to 2");
ok(!sums["5|rural_ag|yea_opposes"] && !sums["5|rural_ag|null"], "a row with no side adds nothing");
for (const [k, v] of m) eq(v.points, v.provisions, `${k}: points equal the number of provisions`);

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the engine");
const win = makeSandbox(); const ctx = vm.createContext(win);
for (const f of ENGINE_FILES) vm.runInContext(R(f), ctx, { filename: f });
eq(win._PDX_PROVISION_DEFAULT_POINTS, 1, "a bill/topic side with no provision rows counts 1");
const K = "israel_support";
let rc = 5000;
const vote = (measureId, position, pts, o = {}) => ({
  kind: "vote", measureId, congress: 119, rollcallId: ++rc, number: `H.R. ${measureId}`, position,
  isProcedural: false, advanceInverted: false, isAmendment: false, parentMeasureId: null, chamber: "house",
  actionType: "passage", action: "On Passage", date: `2025-0${(measureId % 9) + 1}-10T12:00:00.000Z`,
  source: { url: "https://clerk.house.gov/x", label: "Clerk" },
  issues: [{ issueKey: K, weight: o.weight != null ? o.weight : 100, ...(o.isPrimary != null ? { isPrimary: o.isPrimary } : {}),
    supportMeaning: o.mean || "yea_supports", ...(pts != null ? { provisionPoints: pts } : {}) }],
});
// No provision rows: 3 bills back, 1 against.
const plain = [vote(1, "yea"), vote(2, "yea"), vote(3, "yea"), vote(4, "nay")];
const s0 = win._issueRecordSummary(K, "support", plain);
eq(s0.consistent, 3, "no provisions: three bills back the stance"); eq(s0.contradicts, 1, "no provisions: one bill against");
// One provision on the side is the same as no provision rows: 1.
const atOne = plain.map((v) => ({ ...v, issues: [{ ...v.issues[0], provisionPoints: 1 }] }));
eq(win._issueRecordSummary(K, "support", atOne).consistent, 3, "1 provision counts 1, exactly like no provision rows");
// A bill whose 3 sections hit the topic counts 3; one that touches it once counts 1.
const three = [vote(1, "yea", 1), vote(4, "nay", 3)];
const s1 = win._issueRecordSummary(K, "support", three);
eq(s1.consistent, 1, "a bill with 1 section on the topic counts 1"); eq(s1.contradicts, 3, "a bill with 3 sections on the topic counts 3");
eq(s1.judgedBills, 2, "the floors still count bills, not sections");
// The count never flips a side.
const s2 = win._issueRecordSummary(K, "support", [vote(4, "yea", 3)]);
eq(s2.consistent, 3, "a 3-section bill voted with the stance backs it"); eq(s2.contradicts, 0, "…and never against");
// Direction index: counts stay bills, points are sections.
const ix1 = win._recordDirectionIndex(K, three, { memberRecordCount: 50, label: K });
eq(ix1.advances, 1, "index counts stay bills (advances)"); eq(ix1.opposes, 1, "index counts stay bills (opposes)");
eq(ix1.advancePoints, 1, "index points: 1 section"); eq(ix1.opposePoints, 3, "index points: 3 sections");
// An amendment does not take the bill's count: the bill's own mapping wins.
const amend = { ...vote(9, "yea", 3), measureId: 90, isAmendment: true, parentMeasureId: 9, actionType: "amendment", action: "On the Amendment" };
const own = vote(9, "yea", 1);
eq(win._pdxBillFactor([{ item: own, mapping: own.issues[0] }, { item: amend, mapping: amend.issues[0] }]), 1, "a bill is sized by its own mapping, not an amendment's");
// NO WEIGHT, NO PRIMARY PULL. Two sides on one bill — the same bill mapped to two
// topics — count the same however the old curated weight and primary flag differ.
const K2 = "national_debt";
const twoSides = (wA, pA, wB, pB) => [{
  ...vote(20, "yea"),
  issues: [
    { issueKey: K, weight: wA, isPrimary: pA, supportMeaning: "yea_supports" },
    { issueKey: K2, weight: wB, isPrimary: pB, supportMeaning: "yea_opposes" },
  ],
}];
for (const [wA, pA, wB, pB] of [[100, true, 20, false], [20, false, 100, true], [70, true, 45, false], [1, false, 1, false]]) {
  const rec = twoSides(wA, pA, wB, pB);
  const a = win._issueRecordSummary(K, "support", rec), b = win._issueRecordSummary(K2, "oppose", rec);
  eq(a.consistent, 1, `side A (weight ${wA}, primary ${pA}) counts one full vote`);
  eq(b.consistent, 1, `side B (weight ${wB}, primary ${pB}) counts one full vote`);
  eq(a.consistentScore, b.consistentScore, `both sides carry the same score units (weights ${wA}/${wB})`);
}
const brk = win._measureComponentBreakdown(twoSides(100, true, 20, false)[0], {});
ok(brk.components.every((c) => !("weight" in c)), "the bill breakdown carries no weight");
eq(brk.components.map((c) => c.issueKey).join(","), [K, K2].join(","), "the breakdown keeps record order, not weight order");
ok(typeof win._rdIsProvision === "undefined", "the retired provision / lesser-slice helper is back");

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the read paths");
const live = R("netlify/functions/voting-record.mts"), pack = R("netlify/lib/vr-pack.ts");
ok(/loadProvisionPoints\(measureIds\)/.test(live) && /provisionPoints: pp\.points/.test(live), "the live read attaches provisionPoints");
ok(/loadProvisionPoints\(measureIds\)/.test(pack) && /provisionPoints: pp\.points/.test(pack), "the pack attaches provisionPoints the same way");
ok(/from vr_measure_provisions p/.test(pack) && /p\.weight_level::text/.test(pack) && /p\.removed::text/.test(pack), "the pack key moves with the provisions");
ok(/'#pc2#'/.test(pack) && !/'#pc1#'/.test(pack) && !/'#pw#'/.test(pack), "the pack key names the one-per-idea rule, so packs built under older rules retire");
const core = R("netlify/lib/vr-provision-weights-core.mjs"), loader = R("netlify/lib/vr-provision-weights.ts");
ok(!/weightLevel|weight_level/.test(core.replace(/^\s*\/\/.*$/gm, "")), "the counter never reads a level");
ok(!/weightLevel/.test(loader.replace(/^\s*\/\/.*$/gm, "")), "the provision query neither selects nor filters on a level");
ok(!/b\.weight - a\.weight/.test(live) && !/b\.weight - a\.weight/.test(pack), "no read path ranks a bill's topics by weight");
ok(!/weightLevel:|weightReason:|weightName:/.test(live) && /tagOnly: p\.weightLevel === 0/.test(live) && /removed: !!p\.removed/.test(live), "the measure read sends no level or weight reason, only tag-only and removed flags");
const bd = R("bill-detail.js");
ok(!/Weight: |Major|Minor|weightReason/.test(bd.slice(bd.indexOf("function provisionWeightLine"), bd.indexOf("function provisionsSection"))), "the bill page prints no weight, level or weight reason");
ok(/Removed before passage · not scored/.test(bd), "a removed provision says so on the bill page");
ok(/Tag only · no side, not scored/.test(bd), "a tag-only provision says so on the bill page");

console.log(`\n${failures.length ? "✗" : "✓"} test-provision-weights: ${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log("   ✗ " + f);
process.exit(failures.length ? 1 : 0);
