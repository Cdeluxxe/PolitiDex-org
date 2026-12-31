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
  ok(!/'great_salt_lake'|'water'|'datacenter_water'/.test(stratosBlock.replace(/--.*$/gm, "")), "Stratos leaves water and Great Salt Lake unmapped");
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

console.log("\nResult: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
