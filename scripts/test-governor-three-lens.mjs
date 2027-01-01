#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-governor-three-lens.mjs — governor Word vs Action: Signed / Ordered / Board-approved
// ─────────────────────────────────────────────────────────────────────────────
// Colt, Dec 31 2026: governor profiles get three stackable toggles.
//   Signed          bills the governor signed or vetoed (the default lens)
//   Ordered         executive orders, emergency declarations, proclamations
//   Board-approved  approvals by state boards where official records show the
//                   governor appointed (or removed and replaced) a majority of
//                   the sitting members; weighed by BOARD_APPROVAL_WEIGHT (0.5)
// Presidents keep the two executive toggles; legislators are untouched.

import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.error("  ✗", msg); } }
function eq(a, b, msg) {
  if (a === b) pass++;
  else { fail++; console.error("  ✗", msg, "(got:", JSON.stringify(a), "expected:", JSON.stringify(b), ")"); }
}

const sb = {
  window: {},
  document: { readyState: "complete", addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) },
  navigator: { userAgent: "node" },
  location: { pathname: "/p/cox", search: "", hash: "", href: "https://politidex.fyi/p/cox" },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
  console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
  CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
};
sb.window = sb; sb.self = sb; sb.globalThis = sb;
for (const f of ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js", "pdx-issue-family.js", "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js", "exec-record.js", "issue-colors.js", "voting-record.js", "consistency.js", "word-action.js", "wva-branch-fair.js", "stance-timeline.js"]) {
  vm.runInNewContext(R(f), sb, { filename: f });
}
const VR = sb.PDXVotingRecord;

console.log("── 1 · the weight constant ──");
eq(sb.BOARD_APPROVAL_WEIGHT, 0.5, "BOARD_APPROVAL_WEIGHT is 0.5");
eq(sb.RESULT_CHECK_WEIGHT ?? sb.PDXStanceTimeline?.RESULT_CHECK_WEIGHT, 1, "RESULT_CHECK_WEIGHT stays 1");
ok(sb.BOARD_APPROVAL_WEIGHT < 1, "board approvals weigh lighter than the governor's own signature");

console.log("── 2 · who gets the three governor lenses ──");
ok(VR.usesGovernorLenses("cox"), "Cox (governor) gets the three governor lenses");
ok(!VR.usesGovernorLenses("trump"), "Trump (president) does not");
ok(!VR.usesGovernorLenses("lee"), "Mike Lee (senator) does not");
const govs = Object.keys(sb.CMP_DATA || {}).filter((k) => VR.usesGovernorLenses(k));
ok(govs.length >= 40, "the lens is generic across governors (got " + govs.length + ")");
const lt = Object.keys(sb.CMP_DATA || {}).filter((k) => /lieutenant|lt\.? governor/i.test(String(sb.CMP_DATA[k].office || "")));
ok(lt.every((k) => !VR.usesGovernorLenses(k)), "lieutenant governors are excluded");

console.log("── 3 · lens keys and stacking flags ──");
const combos = {
  bundled: [1, 0, 0], gov_ordered: [0, 1, 0], gov_board: [0, 0, 1],
  gov_signed_ordered: [1, 1, 0], gov_signed_board: [1, 0, 1], gov_ordered_board: [0, 1, 1], all: [1, 1, 1],
};
for (const [lens, [s, o, b]] of Object.entries(combos)) {
  const f = VR.governorLensFlags(lens);
  eq([f.signed, f.ordered, f.board].map(Number).join(""), "" + s + o + b, lens + " flags");
  eq(VR.governorLensFromFlags(f), lens, lens + " round-trips through governorLensFromFlags");
  eq(VR._normalizeLens(lens), lens, lens + " is accepted by setBillFocusLens");
}
eq(VR._normalizeLens("gov_signed"), "bundled", "gov_signed aliases the default Signed lens");
eq(VR._normalizeLens("nonsense"), "all", "unknown lens falls back to all");

console.log("── 4 · classifying actions ──");
const signed = { kind: "position", actionType: "gov_signed", measureType: "bill", chamber: "utah house" };
const vetoed = { kind: "position", actionType: "gov_vetoed", measureType: "bill", chamber: "utah senate" };
const order = { kind: "position", actionType: "issued", measureType: "executive_order", chamber: "executive" };
const proc = { kind: "position", actionType: "issued", measureType: "proclamation", chamber: "executive" };
const board = { kind: "position", actionType: "board_approved", measureType: "board_approval", chamber: "executive" };
ok(VR.isBillDecision(signed) && VR.isBillDecision(vetoed), "signed and vetoed bills are Signed");
ok(VR.isGovernorOrder(order) && VR.isGovernorOrder(proc), "executive orders and proclamations are Ordered");
ok(!VR.isGovernorOrder(board) && VR.isBoardApproval(board), "board approvals are Board-approved, not Ordered");
ok(!VR.isBoardApproval(order) && !VR.isBoardApproval(signed), "orders and bills are not Board-approved");

console.log("── 5 · board weight in the issue score ──");
const summ = sb._issueRecordSummary;
ok(typeof summ === "function", "_issueRecordSummary is exported");
if (typeof summ === "function") {
  const mk = (id, type, meaning) => ({ kind: "position", measureId: id, number: "X" + id, measureType: type === "board_approved" ? "board_approval" : "bill", chamber: type === "board_approved" ? "executive" : "utah house", actionType: type, action: type, position: type, supports: true, issues: [{ issueKey: "water", supportMeaning: meaning }] });
  const billFor = mk(1, "gov_signed", "yea_supports");
  const boardAgainst = mk(2, "board_approved", "yea_opposes");
  const billAgainst = mk(3, "gov_signed", "yea_opposes");
  const a = summ("water", "support", [billFor, boardAgainst]);
  const b = summ("water", "support", [billFor, billAgainst]);
  const share = (x) => x.consistent / (x.consistent + x.contradicts);
  ok(Math.abs(share(b) - 0.5) < 1e-9, "one signed bill for and one against split 50/50 (got " + share(b) + ")");
  ok(Math.abs(share(a) - 1 / 1.5) < 1e-9, "one signed bill for and one board approval against weigh 1 : 0.5 (got " + share(a) + ")");
}

console.log("── 6 · migration ──");
const migDir = join(ROOT, "netlify/database/migrations");
const migs = readdirSync(migDir).filter((f) => f.endsWith(".sql"));
const boardMig = migs.find((f) => f.endsWith("_vr_utah_cox_board_approvals.sql"));
ok(!!boardMig, "board approvals migration exists");
if (boardMig) {
  ok(boardMig >= "20270101001139", "board migration number is 20270101001139 or later (got " + boardMig + ")");
  const sql = readFileSync(join(migDir, boardMig), "utf8");
  ok(/MIDA-2026-STRATOS/.test(sql) && /GOEO-2026-CREEKSTONE/.test(sql), "migration records Stratos (MIDA) and Creekstone (GOEO)");
  ok(/'board_approved'/.test(sql), "migration uses the board_approved action type");
  const stratosBlock = sql.slice(sql.indexOf("MIDA-2026-STRATOS"), sql.indexOf("GOEO-2026-CREEKSTONE"));
  ok(/'datacenter_growth'/.test(stratosBlock) && /'enviro_energy'/.test(stratosBlock), "Stratos maps data center growth and energy");
  ok(!/'datacenter_water'/.test(stratosBlock.replace(/--.*$/gm, "")), "Stratos leaves datacenter_water unmapped (Cox's stance is mixed)");
  ok(!/INSERT INTO vr_measure_issues[^;]*\bweight\b/s.test(sql), "mappings carry no weight field");
}
const prefixes = migs.map((f) => f.slice(0, 14));
const coxNums = migs.filter((f) => /^202701010011(39|4\d|5[0-2])_/.test(f));
eq(coxNums.length, 14, "PR migrations occupy 20270101001139 through 20270101001152");
for (const f of coxNums) eq(prefixes.filter((p) => p === f.slice(0, 14)).length, 1, f + " has a unique number");

console.log("── 7 · toggles ──");
const ui = R("compact-wva-v3.js");
ok(/data-pdxv3-gov-toggle="' \+ sl\.key/.test(ui), "governor toggles carry data-pdxv3-gov-toggle");
ok(/label: 'Signed'/.test(ui) && /label: 'Ordered'/.test(ui) && /label: 'Board-approved'/.test(ui), "three toggle labels: Signed, Ordered, Board-approved");
ok(/governorLensFromFlags\(nextFlags\)/.test(ui), "tapping a governor toggle stacks or unstacks that slice");
ok(/aria-pressed/.test(ui), "toggles expose aria-pressed");
ok(/\.pdxv3-gov-toggles/.test(R("wva-lens.css")), "governor toggle styles exist");
ok(/POS_LABEL[\s\S]*board_approved: "Board-approved"/.test(R("netlify/functions/voting-record.mts")) || /board_approved: "Board-approved"/.test(R("netlify/functions/voting-record.mts")), "API labels board approvals");


console.log("── 8 · plans count, appointee votes ──");
const planMig = migs.find((f) => f.endsWith("_vr_utah_cox_board_planning_water.sql"));
ok(!!planMig, "planning water migration exists");
if (planMig) {
  ok(planMig > "20270101001152", "planning migration is numbered after 20270101001152 (got " + planMig + ")");
  const psql = readFileSync(join(migDir, planMig), "utf8");
  const code = psql.replace(/--.*$/gm, "");
  const strat = code.slice(code.indexOf("MIDA-2026-STRATOS"), code.indexOf("GOEO-2026-CREEKSTONE"));
  ok(/'water', false, 'yea_opposes'/.test(strat) && /'great_salt_lake', false, 'yea_opposes'/.test(strat), "Stratos maps water and Great Salt Lake as yea_opposes");
  ok(/a55167/.test(strat) && /1,712/.test(strat) && /986\.55/.test(strat), "Stratos cites filed application a55167 and its figures");
  const creek = code.slice(code.indexOf("GOEO-2026-CREEKSTONE"), code.indexOf("UIPA-2026-GOOGLE-MILFORD'"));
  ok(/'water', false, 'yea_opposes'/.test(creek), "Creekstone maps statewide water as yea_opposes from the Delta City will-serve letter");
  ok(!/'great_salt_lake'/.test(creek), "Creekstone is not mapped to Great Salt Lake (Sevier River Basin)");
  ok(/will_serve_letter/.test(psql), "Creekstone cites the Delta City Will Serve Letter");
  const goog = code.slice(code.indexOf("UIPA-2026-GOOGLE-MILFORD"));
  ok(/'water', false, 'yea_opposes'/.test(goog) && /360 acre-feet/.test(goog), "Google Milford maps planned water use (up to 360 acre-feet a year) as yea_opposes");
  ok(!/'great_salt_lake'/.test(goog), "Google Milford is not mapped to Great Salt Lake");
  ok(/3 of 5 voting members/.test(goog), "Google Milford records the governor's 3 of 5 majority on UIPA");
  ok(!/INSERT INTO vr_measure_issues[^;]*\bweight\b/s.test(psql), "planning mappings carry no weight field");
  eq(prefixes.filter((p) => p === planMig.slice(0, 14)).length, 1, planMig + " has a unique number");
}
const rule = VR.boardAppointeeRule;
ok(typeof rule === "function", "boardAppointeeRule is exported for any governor and board");
if (typeof rule === "function") {
  const maj = rule({ governorName: "Cox", boardName: "UIPA", sittingVoting: 5, governorAppointed: 3, boardApproved: true });
  eq(maj.mode, "majority", "3 of 5 governor appointees is a majority board");
  ok(maj.counts && /whole board approval counts/.test(maj.explanation), "majority board counts the whole approval");
  const min = rule({ governorName: "Cox", boardName: "Example Board", sittingVoting: 5, governorAppointed: 2, appointeeVotes: [{ name: "A", vote: "yes" }, { name: "B", vote: "yes" }] });
  eq(min.mode, "minority", "2 of 5 governor appointees is a minority board");
  eq(min.entries.length, 2, "each minority-board appointee yes vote is an entry");
  ok(min.entries.every((e) => e.advances === true), "appointee yes votes advance the measure");
  ok(/2 of 5 board members appointed by Cox/.test(min.explanation), "minority explanation names the appointees' votes in plain language");
  const mixedVotes = rule({ governorName: "Cox", boardName: "Example Board", sittingVoting: 7, governorAppointed: 3, appointeeVotes: [{ name: "A", vote: "no" }, { name: "B", vote: "abstain" }, { name: "C", vote: "absent" }] });
  eq(mixedVotes.mode, "minority", "3 of 7 is not a majority");
  eq(mixedVotes.entries.length, 1, "abstain and absent appointee votes count as nothing");
  eq(mixedVotes.entries[0].advances, false, "an appointee no vote opposes the measure");
  const none = rule({ governorName: "Cox", boardName: "Example Board", sittingVoting: 5, governorAppointed: 2, appointeeVotes: [] });
  ok(!none.counts && /nothing is counted/.test(none.explanation), "minority board without an official roll call counts nothing");
  const other = rule({ governorName: "Lee", boardName: "Other Board", sittingVoting: 9, governorAppointed: 5 });
  eq(other.mode, "majority", "rule works for any governor and board");
}

console.log("── 9 · one headline score everywhere, board explanations ──");
{
  const mk = (id, issue, meaning, action) => ({
    kind: "position", measureId: 880000 + id, measureType: action === "board_approved" ? "board_approval" : "bill",
    number: "TEST-" + id, title: "Test measure " + id, chamber: "executive", status: "approved",
    date: "2026-04-0" + (1 + (id % 9)) + "T00:00:00.000Z",
    action: action || "gov_signed", actionType: action || "gov_signed", position: action || "gov_signed",
    supports: true, isProcedural: false, advanceInverted: false,
    issues: [{ issueKey: issue, supportMeaning: meaning, isPrimary: true }],
    source: { url: "https://le.utah.gov/", label: "Utah Legislature" }
  });
  const recs = [];
  let id = 0;
  for (const k of ["water", "great_salt_lake", "enviro_energy", "school_choice"])
    for (let j = 0; j < 4; j++) recs.push(mk(++id, k, "yea_supports"));
  recs.push(mk(++id, "datacenter_growth", "yea_opposes"));
  recs.push(mk(++id, "water", "yea_opposes", "board_approved"));
  recs.push(mk(++id, "water", "yea_supports", "issued"));
  VR.noteMember("cox", recs);
  const ls = sb.PDXBranchFair.lensScores("cox");
  const WA = sb.PDXWordAction;
  let compared = 0;
  for (const lens of ["bundled", "gov_ordered", "gov_board", "gov_signed_ordered", "gov_signed_board", "gov_ordered_board", "all"]) {
    VR.withBillFocusLens(lens, () => {
      const r = WA.read("cox");
      const ramped = sb.PDXBranchFair.topicEqualScore(r).pct;
      if (typeof r.pct === "number") { compared++; eq(r.pct, ramped, lens + ": read() publishes the ramped topic score"); eq(r.pct, ls[lens].pct, lens + ": read() equals the lens toggle score"); }
      if (r.limited && typeof r.limited.pct === "number") eq(r.limited.pct, ramped, lens + ": limited read publishes the ramped topic score");
      if (typeof WA.figure === "function") {
        const fig = WA.figure("cox", null, WA.scopedRead("cox"));
        if (fig && typeof fig.pct === "number") eq(fig.pct, ls[lens].pct, lens + ": profile figure equals the lens toggle score");
      }
    });
  }
  ok(compared > 0, "at least one governor lens published a score");
  const signedRead = VR.withBillFocusLens("bundled", () => WA.read("cox"));
  const avg = Math.round(signedRead.tested.reduce((a, t) => a + t.test.score, 0) / signedRead.tested.length);
  ok(typeof signedRead.pct === "number" && signedRead.pct !== avg, "fixture distinguishes ramped score (" + signedRead.pct + ") from plain average (" + avg + ")");

  // The central read gives the same score before the lazily loaded lens helper arrives.
  const savedBF = sb.PDXBranchFair;
  sb.PDXBranchFair = undefined;
  const early = VR.withBillFocusLens("bundled", () => WA.read("cox"));
  sb.PDXBranchFair = savedBF;
  eq(early.pct, ls.bundled.pct, "headline before wva-branch-fair.js loads equals the toggle score");

  const alone = { window: {} };
  alone.window = alone; alone.self = alone; alone.globalThis = alone;
  vm.runInNewContext(R("wva-branch-fair.js"), alone, { filename: "wva-branch-fair.js" });
  const fixtures = [
    [{ issueKey: "a", test: { score: 100, judged: 4 } }, { issueKey: "b", test: { score: 0, judged: 1 } }],
    [{ issueKey: "a", aligned: 2, total: 3, actionCount: 3 }, { issueKey: "b", token: "mixed", total: 2 }, { issueKey: "a", pct: 0 }],
    signedRead.tested
  ];
  for (const fx of fixtures) eq(JSON.stringify(alone.PDXBranchFair.topicEqualScore(fx)), JSON.stringify(sb.PDXBranchFair.topicEqualScore(fx)), "standalone lens helper and central read use the same formula");

  const majority = Object.assign({}, recs[0], {
    measureType: "board_approval", action: "board_approved", actionType: "board_approved", position: "board_approved",
    measureIdent: { board: { governor: "Gov. Cox", governorAppointed: 3, sittingVoting: 5, vote: "all 5 voted yes", appointeeVotes: [], boardApproved: true } }
  });
  const majText = VR.boardEntryExplanation(majority);
  ok(/Gov\. Cox appointed 3 of 5 voting members, a majority; all 5 voted yes\./.test(majText), "majority board entry explains appointments and vote");
  const minority = Object.assign({}, majority, {
    measureIdent: { board: { governor: "Gov. Cox", governorAppointed: 2, sittingVoting: 5, vote: null, appointeeVotes: [{ name: "A", vote: "yes" }, { name: "B", vote: "no" }], boardApproved: true } }
  });
  const minText = VR.boardEntryExplanation(minority);
  ok(/a minority/.test(minText) && /1 voted yes and 1 voted no/.test(minText), "minority board entry explains only the appointees' votes");
  eq(VR.boardEntryExplanation(Object.assign({}, recs[0], { measureIdent: majority.measureIdent })), "", "non-board entries do not show a board explanation");
  const card = sb._vrCardHtml(majority, {});
  ok(card.includes('data-pdx-board-explanation="1"') && card.includes("Gov. Cox appointed 3 of 5 voting members"), "Official Record card shows the board explanation");
  for (const file of ["netlify/functions/voting-record.mts", "netlify/lib/vr-pack.ts"]) ok(/x\.boardRule/.test(R(file)), file + " sends the board rule to the browser");
  ok(/VRb\.boardEntryExplanation\(d\.item \|\| d\)/.test(R("compact-wva-v3.js")), "Word vs Action mapped actions show the board explanation");
  if (planMig) {
    const p = R("netlify/database/migrations/" + planMig);
    eq((p.match(/jsonb_build_object\('boardRule'/g) || []).length, 3, "all three Cox board entries store their board rule");
  }
}

// The headline names the selected governor lens and counts only that lens's actions.
ok(/governorLenses\(pid\) && \/\^gov_\/\.test\(lens \|\| ''\) \? governorShowingSummary/.test(R("compact-wva-v3.js")), "headline label names the selected governor lens");
ok(/lkA = 'govSelected'/.test(R("compact-wva-v3.js")), "headline action count uses the selected governor slices");


console.log("── 10 · GOEO switch and Cox four-source data additions ──");
{
  eq(sb.GOEO_COUNTS_AS_GOVERNOR_APPOINTED, true, "GOEO_COUNTS_AS_GOVERNOR_APPOINTED defaults to true");
  const goeoItem = {
    kind: "position", measureId: 990001, measureType: "board_approval",
    number: "GOEO-2026-VALAR-ATOMICS", title: "GOEO Valar Atomics", chamber: "executive", status: "approved",
    date: "2026-06-01T00:00:00.000Z", action: "board_approved", actionType: "board_approved", position: "board_approved",
    supports: true, issues: [{ issueKey: "nuclear_power", supportMeaning: "yea_supports", isPrimary: true }],
    externalIds: { board: "GOEO Economic Opportunity Board" }
  };
  const bwrItem = {
    kind: "position", measureId: 990002, measureType: "board_approval",
    number: "BWR-2025-10-RE500", title: "Smithfield Irrigation", chamber: "executive", status: "approved",
    date: "2025-10-09T00:00:00.000Z", action: "board_approved", actionType: "board_approved", position: "board_approved",
    supports: true, issues: [{ issueKey: "water", supportMeaning: "yea_supports", isPrimary: true }],
    externalIds: { board: "Utah Board of Water Resources" }
  };
  ok(VR.isBoardApproval(goeoItem), "GOEO item counts as board approval when GOEO_COUNTS_AS_GOVERNOR_APPOINTED is true");
  ok(VR.isBoardApproval(bwrItem), "BWR item counts as board approval");
  sb.GOEO_COUNTS_AS_GOVERNOR_APPOINTED = false;
  ok(!VR.isBoardApproval(goeoItem), "GOEO item is excluded from Board-approved when switch is false");
  ok(!VR.isGovernorOrder(goeoItem), "excluded GOEO item does not leak into Ordered");
  ok(VR.isBoardApproval(bwrItem), "BWR item still counts when GOEO switch is false");
  sb.GOEO_COUNTS_AS_GOVERNOR_APPOINTED = true;

  const migs = readdirSync(join(ROOT, "netlify/database/migrations"));
  ok(migs.includes("20270101001154_vr_utah_cox_executive_orders.sql"), "Cox executive orders migration exists");
  ok(migs.includes("20270101001155_vr_utah_cox_missing_vetoes.sql"), "Cox missing vetoes migration exists");
  ok(migs.includes("20270101001156_vr_utah_cox_goeo_incentives.sql"), "Cox GOEO incentives migration exists");
  ok(migs.includes("20270101001157_vr_utah_cox_bwr_decisions.sql"), "Cox BWR decisions migration exists");
  const bwrSql = R("netlify/database/migrations/20270101001157_vr_utah_cox_bwr_decisions.sql");
  ok(/BWR-2026-08-RE506/.test(bwrSql) && !/BWR-2026-08-RE506[\s\S]{0,1800}'great_salt_lake'/.test(bwrSql), "Moab (Colorado River Basin) is not mapped to great_salt_lake");
  ok(/BWR-2025-12-RM129[\s\S]{0,3000}'great_salt_lake'/.test(bwrSql), "Weber-Box Elder (GSL Basin) is mapped to great_salt_lake");
  ok(migs.includes("20270101001158_vr_utah_cox_goeo_2021_minority.sql"), "Cox GOEO 2021 minority correction migration exists");
  const fixSql = R("netlify/database/migrations/20270101001158_vr_utah_cox_goeo_2021_minority.sql");
  ok(/DELETE FROM vr_measures[\s\S]{0,120}GOEO-2021-ARMSCOR/.test(fixSql), "Armscor is removed because no Cox appointee was seated on May 13, 2021");
  ok(/'sittingVoting', 15/.test(fixSql) && /'governorAppointed', 3/.test(fixSql), "2021 GOEO items record 3 of 15, a minority");
  ok((fixSql.match(/'vote', 'yes'/g) || []).length === 6, "TaxBit, Barnes Bullets and Lumio record the three Cox appointees' yes votes");
  ok(/2021-07-08T00:00:00Z/.test(fixSql) && /2021-09-09T00:00:00Z/.test(fixSql) && !/2021-09-01/.test(fixSql), "placeholder 2021-09-01 dates are replaced with the minutes dates");
  const minority = VR.boardAppointeeRule({ governorName: "Gov. Cox", boardName: "GOEO Economic Opportunity Board", sittingVoting: 15, governorAppointed: 3, appointeeVotes: [{ name: "Tanner Ainge", vote: "yes" }, { name: "Kira Slawson", vote: "yes" }, { name: "Geri Gamber", vote: "yes" }], boardApproved: true });
  eq(minority.mode, "minority", "3 of 15 GOEO seats is minority mode");
  ok(minority.counts, "recorded appointee yes votes count");
  ok(migs.includes("20270101001159_vr_utah_cox_bwr_scanned_decisions.sql"), "Cox scanned BWR decisions migration exists");
  const scanSql = R("netlify/database/migrations/20270101001159_vr_utah_cox_bwr_scanned_decisions.sql");
  ok(/BWR-2024-01-RC023/.test(scanSql), "Jan. 25, 2024 additional dam safety funds are RC023");
  ok(/BWR-2024-05-RE476/.test(scanSql) && /BWR-2024-08-RE476/.test(scanSql), "RE476 King Irrigation authorization and committal are recorded");
  ok(/BWR-2024-08-RM074/.test(scanSql) && /BWR-2024-08-RM093/.test(scanSql), "Aug. 15, 2024 meter commitments are RM074 and RM093");
  ok(/BWR-2025-08-RE495/.test(scanSql) && /BWR-2025-08-RE496/.test(scanSql), "Aug. 21, 2025 RE495 and RE496 commitments are recorded");
  ok(/BWR-2024-05-RC067/.test(scanSql) && /BWR-2024-10-RC067/.test(scanSql), "RC067 Jones Dam decisions are recorded");
  ok(/BWR-2024-08-RC068/.test(scanSql) && /BWR-2025-03-RC068/.test(scanSql), "RC068 Lindsay dam decisions are recorded");
  ok(/BWR-2025-06-RC070/.test(scanSql), "RC070 Kolob Dam is recorded");
  ok(/BWR-2024-12-RE490/.test(scanSql) && /second motion/.test(scanSql), "RE490 records the second Clinton City motion");
  ok(/lawsuit intervention/.test(scanSql) && /not a clear/.test(scanSql), "Dec. 5, 2023 GSL lawsuit intervention is recorded as skipped");
  ok(/BWR-2025-06-RC070[\s\S]{0,2200}'water_storage'/.test(scanSql), "Kolob Dam is mapped to water_storage");
  ok(!/BWR-2024-01-RC023[\s\S]{0,1800}'great_salt_lake'/.test(scanSql), "Yuba Dam (Sevier basin) is not mapped to great_salt_lake");
}


console.log("\nResult: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
