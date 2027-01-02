// Executive profiles: All Actions and Bills Signed or Vetoed.
// Legislators and judges retain Focused, Multi-Topic and All.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const win = makeSandbox(), ctx = vm.createContext(win);
win.CMP_DATA = {
  pres: { name: "President", office: "President of the United States" },
  former: { name: "Former", office: "42nd President" },
  gov: { name: "Governor", office: "Governor" },
  rep: { name: "Representative", office: "U.S. Representative" },
  sen: { name: "Senator", office: "U.S. Senator" },
  judge: { name: "Judge", office: "Chief Justice" },
  statejudge: { name: "State judge", office: "Supreme Court Justice" },
  chamber: { name: "Presiding officer", office: "State Senate President" },
  vp: { name: "Vice", office: "Vice President" }
};
win.PROFILES = win.CMP_DATA;
for (const f of ["stance-helpers.js", "voting-record.js", "wva-branch-fair.js"]) vm.runInContext(R(f), ctx, { filename: f });
const VR = win.PDXVotingRecord, BF = win.PDXBranchFair;

let seq = 0;
function record(pid, name, action, n, kind = "position") {
  seq++;
  return {
    kind, measureId: seq, number: pid + " " + name, title: name, congress: 119,
    chamber: kind === "position" && action === "issued" ? "executive" : "house",
    measureType: action === "issued" ? name : "bill",
    action, actionType: action, position: action, date: "2026-01-01T00:00:00.000Z",
    supports: true,
    issues: ["a", "b", "c", "d"].slice(0, n).map(k => ({ issueKey: k, supportMeaning: "yea_supports" }))
  };
}
const ids = [];
for (const pid of Object.keys(win.CMP_DATA)) ids.push(pid);
const executive = ["pres", "former", "gov"];
for (const pid of ids) {
  const ex = executive.includes(pid);
  const vote = !ex;
  VR.noteMember(pid, [
    record(pid, "executive_order", vote ? "yea" : "issued", 1, vote ? "vote" : "position"),
    record(pid, "proclamation", vote ? "yea" : "issued", 3, vote ? "vote" : "position"),
    record(pid, "memorandum", vote ? "nay" : "issued", 4, vote ? "vote" : "position"),
    record(pid, "signed narrow", pid === "gov" ? "gov_signed" : vote ? "yea" : "signed", 2, vote ? "vote" : "position"),
    record(pid, "vetoed broad", pid === "gov" ? "gov_vetoed" : vote ? "nay" : "vetoed", 4, vote ? "vote" : "position"),
    record(pid, "unmapped", vote ? "yea" : "signed", 0, vote ? "vote" : "position")
  ]);
}
const names = (pid, lens) => Array.from(VR.withBillFocusLens(lens, () => VR.memberRecords(pid)), r => r.title);
let checks = 0;
function eq(a, b, m) { assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); checks++; }

// A direct whole-record score differs from a blend of separate topic-size views.
const topic = score => ({ issueKey: "topic", test: { score, token: "consistent", judged: 4 } });
win.PDXWordAction = {
  read(pid) {
    const lens = VR.billFocusLens();
    let score;
    if (executive.includes(pid)) {
      const rows = VR.memberRecords(pid);
      score = !rows.length ? 0 : rows.filter(r => r.supports && !String(r.action).includes("veto")).length / rows.length * 100;
      // Keep the whole-record figure distinct from any blend.
      if (lens === "all") score = 73.25;
    } else score = { focused: 90, bundled: 40, all: 60 }[lens];
    return { pct: Math.round(score), publishable: true, verdict: { key: "mixed", label: "Mixed record" }, tested: [topic(score)] };
  }
};

const src = R("compact-wva-v3.js");
function extract(name) {
  const start = src.indexOf("  function " + name + "(");
  assert.ok(start >= 0, name);
  const open = src.indexOf("{", src.indexOf(")", start));
  let depth = 0;
  // These functions contain only balanced braces in their strings.
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error("unterminated " + name);
}
const ui = { window: win, ...Object.fromEntries(["deckSlots"].map(k => [k, {}])) };
Object.assign(ui, {
  lensCounts: pid => VR.billFocusCounts(pid),
  noteDeckRotation() {},
  execOnly: pid => executive.includes(pid),
  esc: s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"),
  deckFromSlots: null, lensExplainOpen: false, deckTipHtml: () => "", headerLensRead: () => ({ counts: { tested: 12 } })
});
vm.createContext(ui);
vm.runInContext(["executiveLenses", "executiveBody", "executiveExplainer", "executiveInfoHtml", "lensChecksHtml", "lensEarlyHtml", "lensFlowHtml", "lensControlsHtml"].map(extract).join("\n"), ui);
const labels = html => [...html.matchAll(/<span class="lb">([^<]*)<\/span>/g)].map(m => m[1]);

for (const pid of executive) {
  eq(VR.usesExecutiveLenses(pid), true, pid + " is executive");
  const html = ui.lensControlsHtml(pid, "all");
  eq(labels(html), ["All Actions", "Bills Signed or Vetoed"], pid + " has exactly two toggles");
  eq((html.match(/<button [^>]*data-pdxv3-exec-toggle/g) || []).length, 2, pid + " renders two toggle buttons");
  eq((html.match(/class="pdxv3-exec-explain"/g) || []).length, 0, pid + " toggles carry no description");
  eq((html.match(/class="pdxv3-lens-note"/g) || []).length, 1, pid + " has one Showing line");
  for (const b of html.match(/<button [^>]*data-pdxv3-exec-toggle[\s\S]*?<\/button>/g)) {
    eq(/Everything this official did|Only the bills|Early record/.test(b.replace(/title="[^"]*"/, "")), false, pid + " compact toggle text");
  }
  eq(/pdxv3-lens-note[\s\S]*Only the bills/.test(ui.lensControlsHtml(pid, "bundled")), true, pid + " Showing line follows the toggle");
  eq((html.match(/data-pdxv3-execinfo-btn="1" aria-expanded="false"/g) || []).length, 1, pid + " has one info button");
  eq(/role="tooltip"[^>]*>Executive orders and other actions[^<]*can score differently\.</.test(html), true, pid + " info popover explains the two views");
  eq(names(pid, "all").length, 6, pid + " All Actions includes the whole record");
  eq(names(pid, "bundled"), ["signed narrow", "vetoed broad"], pid + " Bills counts only mapped signings and vetoes");
  const c = VR.billFocusCounts(pid);
  eq([c.all, c.bundled], [5, 2], pid + " counts");
  for (const a of VR.withBillFocusLens("all", () => VR.memberRecords(pid))) {
    if (!a.issues.length) continue;
    const curated = { documentId: a.number, actionClass: /veto/.test(a.action) ? "vetoed_law" : /signed/.test(a.action) ? "signed_law" : "executive_order", issues: a.issues };
    eq(VR.execActionLens(pid, curated) === "bundled", /signed|vetoed/.test(a.title), pid + " curated fallback: " + a.title);
  }
  const s = BF.lensScores(pid);
  const direct = VR.withBillFocusLens("all", () => BF.topicEqualScore(win.PDXWordAction.read(pid)));
  eq(s.all.exactPct, direct.exactPct, pid + " All Actions is the direct whole-record score");
  eq(s.all.exactPct, 73.25, pid + " All Actions is not blended");
  eq(s.all.word, "Mostly backs it up", pid + " uses five-tier labels");
  eq(typeof s.focused.pct, "number", pid + " keeps an internal Focused figure that the UI never lists");
  eq(s.dropDelta, null, pid + " has no third blended score");
  eq(s.bundled.exactPct, 50, pid + " Bills score uses only signings and vetoes");
  const cmp = BF.executiveCompareHtml(pid);
  eq([...cmp.matchAll(/data-pdx-exec-compare="([^"]+)"/g)].map(m => m[1]), ["bundled", "all"], pid + " compare shows the same two scores, bills first");
  assert.ok(cmp.includes("All Actions") && cmp.includes("Bills Signed or Vetoed") && cmp.includes("73%") && cmp.includes("50%")); checks++;
}

for (const pid of ["rep", "sen", "judge", "statejudge", "chamber", "vp"]) {
  eq(VR.usesExecutiveLenses(pid), false, pid + " keeps standard lenses");
  eq(labels(ui.lensControlsHtml(pid, "focused")), ["All Votes", "Focused", "Omnibus Bills"], pid + " has three standard toggles");
  const c = VR.billFocusCounts(pid);
  eq([c.all, c.focused, c.bundled], [5, 3, 2], pid + " standard counts");
  eq(names(pid, "focused"), ["executive_order", "proclamation", "signed narrow"], pid + " Focused contains 1–3 topics");
  eq(names(pid, "bundled"), ["memorandum", "vetoed broad"], pid + " Multi-Topic contains 4+ topics");
  eq(names(pid, "all").length, 6, pid + " All contains every record");
  const s = BF.lensScores(pid);
  eq([s.focused.pct, s.bundled.pct], [90, 40], pid + " standard scores");
  eq(s.all.exactPct, (90 * 3 + 40 * 2) / 5, pid + " All remains the weighted blend");
  eq(BF.executiveCompareHtml(pid), null, pid + " compare remains standard");
  eq(VR.isBillDecision({ kind: "vote", action: "signed" }), false, "a roll call is never an executive bill decision");
}

// Default lens: the shared bills lane (Colt, Dec 29, 2026).
Object.assign(ui, { PROFILE_DEFAULT_LENS: "focused", EXECUTIVE_DEFAULT_LENS: "bundled", lensChosenByUser: false, defaultAppliedFor: null, scoreStillSettling: () => false });
vm.runInContext(["activeLens", "executiveBillsScored", "applyProfileDefaultLens", "ensureValidLens"].map(extract).join("\n"), ui);
for (const pid of executive) {
  VR.setBillFocusLens("all");
  ui.applyProfileDefaultLens(pid);
  eq(ui.ensureValidLens(pid), "bundled", pid + " profile opens on Bills Signed or Vetoed");
  eq(BF.comparisonLens(pid), "bundled", pid + " compares on Bills Signed or Vetoed");
  eq(BF.comparisonRead(pid, win.PDXWordAction.read(pid)).pct, 50, pid + " compare figure is the bills score");
  ui.lensChosenByUser = true; VR.setBillFocusLens("all"); ui.applyProfileDefaultLens(pid);
  eq(VR.billFocusLens(), "all", pid + " All Actions stays one tap away");
  ui.lensChosenByUser = false;
}
for (const pid of ["rep", "sen", "judge", "statejudge"]) {
  ui.applyProfileDefaultLens(pid);
  eq(VR.billFocusLens(), "focused", pid + " still opens on Focused bills");
  eq(BF.comparisonLens(pid), "all", pid + " compare lens is unchanged");
}
win.CMP_DATA.nobills = { name: "No bills", office: "Governor" };
VR.noteMember("nobills", [record("nobills", "executive_order", "issued", 1)]);
ui.applyProfileDefaultLens("nobills");
eq(VR.billFocusLens(), "all", "an executive with no bills opens on All Actions");
eq(BF.comparisonLens("nobills"), "all", "and compares on All Actions");

for (const f of ["compare-table.js", "compare-tray.js"]) {
  assert.ok(R(f).includes("executiveCompareHtml"), f + " uses the shared executive comparison"); checks++;
}
console.log("✓ executive two lenses: " + checks + " checks passed");
