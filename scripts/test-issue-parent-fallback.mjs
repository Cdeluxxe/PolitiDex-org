#!/usr/bin/env node
// test-issue-parent-fallback.mjs — scores plan, phase 2 (Colt approved: parent-only matching).
//   A specific key may name ONE parent in ISSUE_MAP. A stance on it tests against its own votes
//   first; only with NO votes of its own does it test against votes filed under that parent key.
//   Never the whole family, never a parent's parent, never on top of its own votes, never with
//   no stance. A key with no parent behaves exactly as before.
//   node scripts/test-issue-parent-fallback.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const FILES = ["cmp-data.js","politician-stances-core.js","politician-stances-ext.js","state-senate-stances.js","stance-helpers.js","alignment-tool.js","pdx-issue-family.js","acct-spotlight-data.js","say-vs-do.js","exec-action-data.js","exec-record.js","issue-colors.js","consistency.js","voting-record.js","word-action.js"];
function boot() { const win = makeSandbox(); const ctx = vm.createContext(win); win.PROFILES = win.CMP_DATA; for (const f of FILES) vm.runInContext(R(f), ctx, { filename: f }); return win; }
let passed = 0; const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const must = (c, m) => { if (c) { passed++; return; } console.error("✗ parent fallback: " + m); process.exit(2); };

const W = boot();
const PID = "barrasso";
must(W.CMP_DATA[PID], "fixture profile missing");
const vote = (n, key, pos, meaning) => ({ kind: "vote", rollcallId: 900 + n, measureId: 1900 + n, number: "H.R. " + (500 + n), date: "2025-0" + ((n % 9) + 1) + "-11", action: "On Passage", position: pos, isProcedural: false, title: "Measure " + n, source: { url: "https://www.congress.gov/roll-call-vote/" + (900 + n), label: "Congress.gov" }, issues: [{ issueKey: key, weight: 100, isPrimary: true, supportMeaning: meaning || "yea_supports" }] });

// 1 · the declared parent
const CHILD = "great_salt_lake", PARENT = "water";
eq(W.ISSUE_MAP[CHILD].parent, PARENT, "great_salt_lake declares water as its parent");
const EXPECT = {
  great_salt_lake: "water", israel_military_aid: "israel_support", property_tax: "prop_tax",
  housing_build: "housing", housing_first_time: "housing", health_drug_prices: "healthcare_costs",
  student_debt_college_access: "edu_college_cost", voter_id: "election_integrity",
  election_security: "election_integrity", deportations: "border_security",
  tariffs_growth: "econ_trade", tariffs_china: "econ_trade",
  // more keys pass (Dec 2026): each parent is in the child's own family
  medicare: "social_security", medicaid: "healthcare", aca_subsidies: "healthcare_costs",
  minimum_wage: "econ_workers", union_rights: "econ_workers", ai_regulation: "tech_balance",
  kids_online_safety: "tech_balance", taiwan_support: "china_policy", tiktok_ban: "china_policy",
  nato_commitment: "foreign_balance", daca_dreamers: "immigration_reform", asylum_rules: "border_security",
  h1b_visas: "immig_legal", proof_of_citizenship: "election_integrity", mail_voting: "voting_access",
  ev_mandates: "climate_action", nuclear_waste_storage: "nuclear_power", death_penalty: "tough_on_crime", trans_athletes: "lgbtq_rights",
  // more keys pass, batch 2
  child_tax_credit: "family_support", snap_benefits: "gov_services", postal_service: "gov_services",
  antitrust_big_tech: "econ_corp_account", insulin_costs: "healthcare_costs", opioid_crisis: "health_mental",
  mifepristone: "pro_choice", federal_workforce_cuts: "cut_spending", usaid_foreign_aid: "america_first_fp",
  scotus_ethics: "scotus_reform", foreign_election_interference: "election_integrity", same_sex_marriage: "lgbtq_rights",
  // more keys pass, batch 3
  no_tax_on_tips: "tax_middle_class", estate_tax: "wealth_inequality_tax_fairness", corporate_tax_rate: "wealth_inequality_tax_fairness",
  right_to_repair: "econ_corp_account", noncompete_agreements: "econ_workers", gig_worker_rights: "econ_workers",
  medical_debt: "healthcare_costs", border_wall: "border_security", sanctuary_cities: "border_security",
  e_verify: "border_security", bail_reform: "justice_reform", civil_asset_forfeiture: "justice_reform",
  private_prisons: "justice_reform", lobbying_revolving_door: "gov_transparency", pardon_power: "checks_balances",
  school_library_books: "edu_parental", foreign_farmland_ownership: "china_policy",
  // tagger batch 9
  doge: "gov_waste",
  tribal_water_rights: "tribal_consultation",
  offshore_drilling: "lands_energy", ai_content_labels: "tech_balance", building_appliance_efficiency: "climate_action",
  // key sweep batch 1
  dc_home_rule: "dc_statehood", pesticide_rules: "public_health_vs_chemical_liability", farm_programs: "rural_ag", food_safety: "food_drug_safety",
};
const parents = Object.keys(W.ISSUE_MAP).filter((k) => W.ISSUE_MAP[k].parent);
eq(parents.sort().join(","), Object.keys(EXPECT).sort().join(","), "exactly the reviewed pairs declare a parent");
Object.entries(EXPECT).forEach(([k, par]) => eq(W.ISSUE_MAP[k].parent, par, `${k} → ${par}`));
// pairs reviewed and LEFT OUT (direction or scope not clean) must stay without a parent
["ukraine_aid", "iran_hostilities", "no_new_wars", "america_first_fp", "housing_support",
 "national_debt", "gov_waste", "end_fed", "lands_keep_public", "datacenter_water", "water_storage", "stock_trading_ban",
 "war_powers", "immig_fentanyl", "immigration_reform", "epstein_files_transparency"].forEach((k) =>
  eq(W.ISSUE_MAP[k].parent, undefined, `${k} was reviewed and left out — it declares no parent`));
const kids = new Set(parents);
parents.forEach((k) => {
  const par = W.ISSUE_MAP[k].parent;
  ok(!!W.ISSUE_MAP[par], `${k}: the parent is a real key`);
  ok(par !== k, `${k}: not its own parent`);
  ok(!W.ISSUE_MAP[par].parent, `${k}: the parent has no parent (one level only)`);
  ok(!kids.has(par), `${k}: the parent is not itself a child`);
  const a = W.coreIssueForKey(k), b = W.coreIssueForKey(par);
  ok(a && b && a.key === b.key, `${k}: parent sits in the same core family`);
  ok(W.ISSUE_MAP[par].label && W.ISSUE_MAP[k].label, `${k}: child and parent both have labels`);
});
// both copies of the register agree
const rowOf = (f, k) => (R(f).match(new RegExp(k + ":\\s*\\{[^\\n]*")) || [""])[0];
Object.keys(EXPECT).concat(Object.values(EXPECT)).forEach((k) => { ok(rowOf("alignment-tool.js", k).length > 10, `${k}: row found in alignment-tool.js`); eq(rowOf("alignment-tool.js", k), rowOf("issue-map.js", k), `${k}: alignment-tool.js and issue-map.js carry the same row`); });
eq(W._pdxIssueParentOf(CHILD), PARENT, "_pdxIssueParentOf reads it");
eq(W._pdxIssueParentOf(PARENT), "", "a key with no parent reads ''");

// helper: give the member a stance on `key` and a record
function setup(stanceKey, side, items) {
  const w = boot();
  const orig = w._polPositionMap;
  w._polPositionMap = (id, p) => { const m = Object.assign({}, orig(id, p) || {}); if (id === PID) m[stanceKey] = { stance: side }; return m; };
  w.PDXVotingRecord.noteMember(PID, items);
  return w;
}
const sum = (w, k) => w._pdxRecordIssueSummary(PID, k);

// 2 · borrows the parent's votes when it has none of its own
{
  const w = setup(CHILD, "support", [vote(1, PARENT, "yea"), vote(2, PARENT, "yea"), vote(3, PARENT, "nay")]);
  const s = sum(w, CHILD);
  must(!!s, "a stance with no votes of its own tests against the parent's votes");
  eq(s.total, 3, "all three parent votes are read");
  eq(s.consistent, 2, "two yeas back a Supports stance");
  eq(s.contradicts, 1, "one nay cuts against it");
  const items = w._pdxRecordIssueItems(PID, CHILD) || [];
  eq(items.length, 3, "the proof-line items follow the same fallback");
  // each vote keeps its own 'what a yes means' tag
  const w2 = setup(CHILD, "support", [vote(4, PARENT, "yea", "yea_opposes")]);
  eq(sum(w2, CHILD).contradicts, 1, "a borrowed vote keeps its own meaning (yea that opposes cuts against Supports)");
}
// 3 · own votes win, and the parent's are NOT added on top
{
  const w = setup(CHILD, "support", [vote(1, CHILD, "yea"), vote(2, PARENT, "nay"), vote(3, PARENT, "nay"), vote(4, PARENT, "nay")]);
  const s = sum(w, CHILD);
  eq(s.total, 1, "own votes only — the parent's three are not borrowed");
  eq(s.consistent, 1, "…and the own yea backs the stance");
}
// 4 · no stance, no borrowing
{
  const w = boot(); w.PDXVotingRecord.noteMember(PID, [vote(1, PARENT, "yea")]);
  const orig = w._polPositionMap; w._polPositionMap = (id, p) => { const m = Object.assign({}, orig(id, p) || {}); delete m[CHILD]; return m; };
  eq(sum(w, CHILD), null, "no stance on the child: nothing is read from the parent");
}
// 5 · no whole-family fallback: a sibling's votes are not borrowed
{
  const SIB = "climate_action";
  eq(W.coreIssueForKey(SIB).key, W.coreIssueForKey(CHILD).key, "fixture: climate_action is a sibling in the same family");
  const w = setup(CHILD, "support", [vote(1, SIB, "yea"), vote(2, SIB, "yea"), vote(3, SIB, "yea")]);
  eq(sum(w, CHILD), null, "sibling votes in the same family are NOT borrowed");
}
// 6 · a key with no parent is untouched: no votes, no summary
{
  const w = setup("climate_action", "support", [vote(1, PARENT, "yea")]);
  eq(sum(w, "climate_action"), null, "a key with no parent never borrows");
  eq(w._pdxRecordIssueItems(PID, "climate_action").length, 0, "…and its proof-line items stay empty");
}
// 6b · every declared pair borrows, labelled, and gives the same side
Object.entries(EXPECT).forEach(([child, par]) => {
  const w = setup(child, "support", [vote(1, par, "yea"), vote(2, par, "yea")]);
  const s = sum(w, child);
  ok(s && s.total === 2 && s.consistent === 2, `${child}: borrows ${par}'s votes and a Supports stance reads them as consistent`);
  const items = w._pdxRecordIssueItems(PID, child) || [];
  ok(items.length === 2 && items.every((it) => it.issues.some((m) => m.issueKey === child && m.viaParent === par)), `${child}: borrowed votes are marked viaParent=${par}`);
  const own = setup(child, "support", [vote(1, child, "yea"), vote(2, par, "nay")]);
  eq(sum(own, child).total, 1, `${child}: own votes win over ${par}`);
});
// 6c · the proof line says a vote was on the broader topic (record-view label)
{
  const w = setup("housing_build", "support", [vote(1, "housing", "yea"), vote(2, "housing", "yea")]);
  const html = String((w.PDXConsistency && w.PDXConsistency.officialRecordSectionHtml && w.PDXConsistency.officialRecordSectionHtml(PID)) || "");
  ok(/Vote on the broader topic: [^<]*Housing/.test(html), "the record view labels borrowed votes as votes on the broader topic");
  const own = setup("housing_build", "support", [vote(3, "housing_build", "yea")]);
  ok(!/Vote on the broader topic/.test(String(own.PDXConsistency.officialRecordSectionHtml(PID))), "a vote on the exact issue carries no such label");
  ok(/_orViaParentTag\(p\.item, issueKey\)/.test(R("consistency.js")), "the proof line calls the via-parent tag");
}
// 7 · floors and formula untouched
eq(W.PDXWordAction.MIN_TESTED_ITEMS, 3, "MIN_TESTED_ITEMS is still 3");
eq(W.PDXWordAction.MIN_TESTED_WEIGHT, 4, "MIN_TESTED_WEIGHT is still 4");
eq(W.PDXWordAction.directionPct({ consistent: 2, mixed: 1 }, 4), 63, "pooled formula is still round(100 × (backed + ½ mixed) ÷ tested)");
// (The before/after score-snap over the whole roster lives with the PR notes; this file does not read box paths.)

if (fails.length) { console.error("✗ parent fallback: " + fails.length + " failed"); fails.forEach((f) => console.error("  • " + f)); process.exit(1); }
console.log(`✓ parent fallback: all ${passed} assertions passed — parent-only, own votes win, no family fallback`);
