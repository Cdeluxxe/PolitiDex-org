#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-provision-weights.mjs — a bill counts by the sum of its provision weights
// ─────────────────────────────────────────────────────────────────────────────
// Approved Dec 9, 2026 (20270101001005_vr_provision_weights). Pins:
//   1. THE DATA. Every provision row on file has a level in {0,1,2,4} and a reason;
//      the three H.R. 7567 pesticide rows carry the real removed flag; H.R. 1's
//      deficit row is major, labelled a CBO estimate and cites CBO 61570; the
//      migration matches its JSON source and sorts after every migration on main.
//   2. THE SUM. Removed and level-0 rows add nothing; the rest add their level, per
//      bill, key and direction, with no cap.
//   3. THE ENGINE. With nothing leveled every number is what it was. A leveled bill
//      counts points ÷ 2 against an unleveled one in the say-vs-do share and in the
//      direction index's dominance; the bill's side is never changed by its weight.
//   4. THE READ PATHS. The live read and the member pack attach provisionPoints from
//      the same module, the pack key moves with the weights, and the bill page prints
//      each provision's level and reason.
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
eq(DATA.rows.length, 100, "every provision row on file is leveled");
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
section("2 · the sum");
const m = sumProvisionPoints([
  { measureId: 1, issueKey: "national_debt", supportMeaning: "yea_opposes", weightLevel: 4, removed: false },
  { measureId: 1, issueKey: "national_debt", supportMeaning: "yea_opposes", weightLevel: 4, removed: false },
  { measureId: 1, issueKey: "national_debt", supportMeaning: "yea_supports", weightLevel: 2, removed: false },
  { measureId: 1, issueKey: "rural_ag", supportMeaning: "yea_opposes", weightLevel: 4, removed: true },
  { measureId: 1, issueKey: "rural_ag", supportMeaning: "yea_supports", weightLevel: 0, removed: false },
  { measureId: 1, issueKey: null, supportMeaning: "yea_supports", weightLevel: 2, removed: false },
  { measureId: 2, issueKey: "rural_ag", supportMeaning: "yea_supports", weightLevel: 3, removed: false },
]);
const sums = Object.fromEntries(m);
eq(JSON.stringify(sums["1|national_debt|yea_opposes"]), JSON.stringify({ points: 8, provisions: 2 }), "two major rows sum to 8, no cap");
eq(sums["1|national_debt|yea_supports"].points, 2, "each direction sums on its own");
ok(!sums["1|rural_ag|yea_opposes"], "a removed row adds nothing");
ok(!sums["1|rural_ag|yea_supports"], "a level-0 row adds nothing");
ok(!sums["2|rural_ag|yea_supports"], "an unknown level adds nothing");

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the engine");
const win = makeSandbox(); const ctx = vm.createContext(win);
for (const f of ENGINE_FILES) vm.runInContext(R(f), ctx, { filename: f });
eq(win._PDX_PROVISION_DEFAULT_POINTS, 2, "an unleveled mapping counts at standard (2)");
const K = "israel_support";
let rc = 5000;
const vote = (measureId, position, pts, o = {}) => ({
  kind: "vote", measureId, congress: 119, rollcallId: ++rc, number: `H.R. ${measureId}`, position,
  isProcedural: false, advanceInverted: false, isAmendment: false, parentMeasureId: null, chamber: "house",
  actionType: "passage", action: "On Passage", date: `2025-0${(measureId % 9) + 1}-10T12:00:00.000Z`,
  source: { url: "https://clerk.house.gov/x", label: "Clerk" },
  issues: [{ issueKey: K, weight: 100, supportMeaning: o.mean || "yea_supports", ...(pts != null ? { provisionPoints: pts } : {}) }],
});
// Unleveled: 3 bills back, 1 against → 75%.
const plain = [vote(1, "yea"), vote(2, "yea"), vote(3, "yea"), vote(4, "nay")];
const s0 = win._issueRecordSummary(K, "support", plain);
eq(s0.consistent, 3, "unleveled: three bills back the stance"); eq(s0.contradicts, 1, "unleveled: one bill against");
// Leveled at the default (2) is the same record.
const atDefault = plain.map((v) => ({ ...v, issues: [{ ...v.issues[0], provisionPoints: 2 }] }));
eq(JSON.stringify(win._issueRecordSummary(K, "support", atDefault).consistent), JSON.stringify(3), "points = 2 scores exactly like unleveled");
// The one bill against is an omnibus with 8 points on the key → 3 vs 4.
const heavy = [vote(1, "yea"), vote(2, "yea"), vote(3, "yea"), vote(4, "nay", 8)];
const s1 = win._issueRecordSummary(K, "support", heavy);
eq(s1.consistent, 3, "light bills keep one unit each"); eq(s1.contradicts, 4, "an 8-point bill counts 4 units");
eq(s1.judgedBills, 4, "the floors still count bills, not points");
ok(s1.netVerdict === "contradicts", `an 8-point bill against outweighs three ordinary bills (got ${s1.netVerdict})`);
// Weight never flips a side: the same heavy bill voted yea backs the stance.
const s2 = win._issueRecordSummary(K, "support", [vote(4, "yea", 8)]);
eq(s2.consistent, 4, "a heavy bill voted with the stance backs it"); eq(s2.contradicts, 0, "…and never against");
// Direction index: counts stay bills, points follow the weights.
const ix0 = win._recordDirectionIndex(K, plain, { memberRecordCount: 50, label: K });
const ix1 = win._recordDirectionIndex(K, heavy, { memberRecordCount: 50, label: K });
eq(ix1.advances, 3, "index counts stay bills (advances)"); eq(ix1.opposes, 1, "index counts stay bills (opposes)");
eq(ix1.advancePoints, 3, "index points: three ordinary bills"); eq(ix1.opposePoints, 4, "index points: the 8-point bill is 4");
eq(ix0.advancePoints, ix0.advances, "unleveled: points equal counts");
// A heavy procedural-only amendment does not take the bill's weight: the bill's own mapping wins.
const amend = { ...vote(9, "yea", 8), measureId: 90, isAmendment: true, parentMeasureId: 9, actionType: "amendment", action: "On the Amendment" };
const own = vote(9, "yea", 2);
eq(win._pdxBillFactor([{ item: own, mapping: own.issues[0] }, { item: amend, mapping: amend.issues[0] }]), 1, "a bill is sized by its own mapping, not an amendment's");

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the read paths");
const live = R("netlify/functions/voting-record.mts"), pack = R("netlify/lib/vr-pack.ts");
ok(/loadProvisionPoints\(measureIds\)/.test(live) && /provisionPoints: pp\.points/.test(live), "the live read attaches provisionPoints");
ok(/loadProvisionPoints\(measureIds\)/.test(pack) && /provisionPoints: pp\.points/.test(pack), "the pack attaches provisionPoints the same way");
ok(/from vr_measure_provisions p/.test(pack) && /p\.weight_level::text/.test(pack) && /p\.removed::text/.test(pack), "the pack key moves with the provision weights");
ok(/weightLevel: p\.weightLevel/.test(live) && /weightReason: p\.weightReason/.test(live) && /removed: !!p\.removed/.test(live), "the measure read sends each provision's level, reason and removed flag");
const bd = R("bill-detail.js");
ok(/function provisionWeightLine\(p\)/.test(bd) && /provisionWeightLine\(p\)/.test(bd.slice(bd.indexOf("function provisionsSection"))), "the bill page prints each provision's weight line");
ok(/Removed before passage · not scored/.test(bd), "a removed provision says so on the bill page");

console.log(`\n${failures.length ? "✗" : "✓"} test-provision-weights: ${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log("   ✗ " + f);
process.exit(failures.length ? 1 : 0);
