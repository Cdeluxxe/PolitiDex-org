#!/usr/bin/env node
// test-wva-exec-leg-parity.mjs — Executive vs Legislative Word vs Action parity,
// built on top of the branch-fair model from PR #1788.
//   1. Topic-Equal Scoring: 1 tested topic = 1 equal slot, zero bill weights,
//      identical scale for Executive and Legislative officials.
//   2. Branch Benchmark peers: House/Senate leadership & committee titles,
//      cabinet/agency heads, "President pro tempore", state-legislature leaders.
//   3. Peer pool: roster-wide, published headlines only, self excluded, no cap.
//
// Run: node scripts/test-wva-exec-leg-parity.mjs

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const R = (p) => readFileSync(join(ROOT, p), "utf8");

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log("  ✓ " + msg); }
  else { fail++; console.error("  ✗ " + msg); }
}
function eq(a, b, msg) {
  const same = JSON.stringify(a) === JSON.stringify(b);
  if (same) { pass++; console.log("  ✓ " + msg); }
  else { fail++; console.error("  ✗ " + msg + " — got " + JSON.stringify(a) + ", expected " + JSON.stringify(b)); }
}

function loadBF(extra) {
  const ctx = Object.assign({ window: {}, globalThis: {} }, extra || {});
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(R("wva-branch-fair.js"), ctx, { filename: "wva-branch-fair.js" });
  return { BF: ctx.PDXBranchFair, ctx };
}

console.log("\n── 1 · Topic-Equal Scoring parity (1 topic = 1 slot, zero bill weights) ──");
{
  const src = R("wva-branch-fair.js");
  ok(!/\b(weightLevel|isPrimary)\b/.test(src), "wva-branch-fair.js has no weightLevel or isPrimary identifiers");
  ok(!/\.(weight|primary)\b/.test(src), "wva-branch-fair.js reads no .weight or .primary properties");
  const { BF } = loadBF();

  // Legislative topic with 40 roll calls vs Executive topic with 1 action.
  const legislative = BF.topicEqualScore([
    { issueKey: "border", aligned: 40, total: 40 },
    { issueKey: "taxes", aligned: 0, total: 30 },
  ]);
  const executive = BF.topicEqualScore([
    { issueKey: "border", aligned: 1, total: 1 },
    { issueKey: "taxes", aligned: 0, total: 1 },
  ]);
  eq(legislative.pct, 50, "legislative: 40-vote topic and 30-vote topic each = 1 slot -> 50%");
  eq(executive.pct, 50, "executive: 1-action topics -> 50%");
  eq(legislative.pct, executive.pct, "Executive and Legislative score on the same 1-topic = 1-slot scale");

  // Weight-looking fields are ignored entirely.
  const weighted = BF.topicEqualScore([
    { issueKey: "a", token: "consistent", weight: 9, weightLevel: "high", isPrimary: true, primary: true },
    { issueKey: "b", token: "contradicts", weight: 1 },
  ]);
  eq(weighted.pct, 50, "weight / weightLevel / isPrimary / primary fields never change the score");

  const readShape = { tested: [
    { issueKey: "x", test: { token: "consistent" } },
    { issueKey: "y", test: { token: "mixed" } },
    { issueKey: "z", test: { token: "contradicts" } },
  ] };
  eq(BF.topicEqualScore(readShape).pct, 50, "read() shape: (1 + 0.5 + 0) / 3 -> 50%");
}

console.log("\n── 2 · Branch Benchmark peer groups ──");
{
  const { BF } = loadBF();
  const B = (office, extra) => BF.classifyBranchForBenchmark(Object.assign({ office }, extra || {})).key;
  eq(typeof BF.classifyBranchForBenchmark, "function", "classifyBranchForBenchmark is exported");

  // Unchanged base classifications still hold.
  eq(BF.classifyBranch({ office: "President of the United States" }).key, "executive", "classifyBranch unchanged: President -> executive");
  eq(BF.classifyBranch({ office: "U.S. Senator" }).key, "us_senate", "classifyBranch unchanged: U.S. Senator -> us_senate");

  eq(B("45th & 47th President"), "executive", "President -> Executive");
  eq(B("Vice President"), "executive", "Vice President -> Executive");
  eq(B("Governor"), "executive", "Governor -> Executive");
  eq(B("U.S. Secretary of State"), "executive", "Secretary of State -> Executive");
  eq(B("HHS Secretary"), "executive", "HHS Secretary -> Executive");
  eq(B("EPA Administrator"), "executive", "EPA Administrator -> Executive");
  eq(B("FBI Director"), "executive", "FBI Director -> Executive");
  eq(B("Director of Nat. Intel."), "executive", "Director of Nat. Intel. -> Executive");
  eq(B("U.S. Ambassador to the United Nations"), "executive", "UN Ambassador -> Executive");
  eq(B("U.S. Trade Representative"), "executive", "Trade Representative -> Executive");

  eq(B("House Majority Leader"), "us_house", "House Majority Leader -> U.S. House");
  eq(B("House Judiciary Committee Chair"), "us_house", "House committee chair -> U.S. House");
  eq(B("House Ways & Means Ranking Member"), "us_house", "House ranking member -> U.S. House");
  eq(B("Speaker of the U.S. House"), "us_house", "Speaker -> U.S. House");
  eq(B("Congressional Progressive Caucus Chair"), "us_house", "Congressional caucus chair -> U.S. House");
  eq(B("NRCC Chair"), "us_house", "NRCC Chair -> U.S. House");

  eq(B("Senate Judiciary Chair & President pro tempore"), "us_senate", "Senate President pro tempore -> U.S. Senate (not Executive)");
  eq(B("Senate Homeland Security Chair"), "us_senate", "Senate committee chair -> U.S. Senate");
  eq(B("Assistant Senate Democratic Leader"), "us_senate", "Assistant Senate leader -> U.S. Senate");

  eq(B("Utah Senate President"), "state_leg", "Utah Senate President -> State Legislature");
  eq(B("UT House Speaker"), "state_leg", "UT House Speaker -> State Legislature");
  eq(B("State Senate President pro Tempore"), "state_leg", "State Senate President pro Tempore -> State Legislature");
  eq(B("Michigan State Representative"), "state_leg", "State Representative -> State Legislature");

  eq(B("Davis County Sheriff"), "other", "County sheriff stays outside the federal branch groups");
  eq(B("Cache County School Board · President (District 7)"), "executive", "local board titles keep their existing classification");
}

console.log("\n── 3 · Peer pool: roster-wide, published only, self excluded ──");
{
  const roster = {};
  const reads = {};
  const add = (pid, office, pct) => { roster[pid] = { office }; reads[pid] = pct === undefined ? { pct: null, tested: [] } : { pct, tested: [] }; };
  add("pres", "45th & 47th President", 60);
  add("sec", "U.S. Secretary of State", 80);
  add("epa", "EPA Administrator", 70);
  add("gov", "Governor", undefined);            // unpublished -> not a peer
  add("thin", "FBI Director", undefined);        // unpublished -> not a peer
  add("lead", "House Majority Leader", 90);
  for (let i = 0; i < 130; i++) add("rep" + i, "U.S. Representative", 50);
  add("cand", "U.S. House Candidate (UT-1)", 100); // candidate -> not a peer
  add("sen1", "U.S. Senator", 40);
  add("sen2", "Senate Appropriations Committee Chair", 60);
  add("grass", "Senate Judiciary Chair & President pro tempore", 80);

  const { BF } = loadBF({
    CMP_DATA: roster,
    PDXWordAction: { read: (pid) => reads[pid] || null },
    PDXVotingRecord: { _records: {}, billFocusLens: () => "all" },
  });

  const pres = BF.branchBenchmark("pres", { lens: "all", score: 60 });
  eq(pres.branch.key, "executive", "President benchmarked against Executive");
  eq(pres.peerCount, 2, "Executive peers = Secretary of State + EPA (self, unpublished excluded)");
  eq(pres.peerAvg, 75, "Executive peer avg (80 + 70) / 2 = 75");
  eq(pres.source, "live", "Executive benchmark uses live peers");

  const lead = BF.branchBenchmark("lead", { lens: "all", score: 90 });
  eq(lead.branch.key, "us_house", "House Majority Leader benchmarked against U.S. House");
  eq(lead.peerCount, 130, "House peers include all 130 scored reps (no 120 cap), candidate excluded");
  eq(lead.peerAvg, 50, "House peer avg = 50");

  const grass = BF.branchBenchmark("grass", { lens: "all", score: 80 });
  eq(grass.branch.key, "us_senate", "President pro tempore benchmarked against U.S. Senate");
  eq(grass.peerCount, 2, "Senate peers = Senator + Appropriations Chair");
  eq(grass.peerAvg, 50, "Senate peer avg (40 + 60) / 2 = 50");

  const epa = BF.branchBenchmark("epa", { lens: "all", score: 70 });
  eq(epa.branch.key, "executive", "EPA Administrator benchmarked against Executive");
  eq(epa.peerCount, 2, "EPA peers = President + Secretary of State");
}

console.log("\n── 4 · Profile header omits branch peer average bar ──");
{
  const src = R("compact-wva-v3.js");
  ok(!/^\s*branchBenchmarkHtml\(pid,/m.test(src), "compact-wva-v3.js omits branchBenchmarkHtml from the profile header");
}

console.log("\n── 5 · Executive Focused view: peers without a published Focused score fall back to All Votes ──");
{
  // Mirrors the live corpus: under the Focused lens some Executive peers drop
  // below the publish floor even though they have Focused votes.
  const roster = {
    pres:   { office: "45th & 47th President" },
    sec:    { office: "U.S. Secretary of State" },
    epa:    { office: "EPA Administrator" },
    dhs:    { office: "Secretary of Homeland Security" },
    amb:    { office: "U.S. Ambassador to the United Nations" },
    gov:    { office: "Governor" },
    rep1:   { office: "U.S. Representative" },
    rep2:   { office: "U.S. Representative" },
    rep3:   { office: "House Majority Leader" },
  };
  const allReads = {
    pres: 62, sec: 80, epa: 100, dhs: 100, amb: 100, gov: null,
    rep1: 50, rep2: 70, rep3: 90,
  };
  const focusedReads = {
    pres: 62, sec: null, epa: null, dhs: 100, amb: 100, gov: null,
    rep1: 50, rep2: null, rep3: 90,
  };
  let lens = "all";
  const { BF } = loadBF({
    CMP_DATA: roster,
    PDXWordAction: {
      read: (pid) => {
        const t = lens === "focused" ? focusedReads : allReads;
        const v = t[pid];
        return { pct: typeof v === "number" ? v : null, tested: [] };
      },
    },
    PDXVotingRecord: {
      _records: {},
      billFocusLens: () => lens,
      withBillFocusLens: (l, fn) => { const prev = lens; lens = l; try { return fn(); } finally { lens = prev; } },
    },
  });

  const tf = BF.branchBenchmark("pres", { lens: "focused", score: 62 });
  eq(tf.branch.key, "executive", "President stays in the Executive benchmark in Focused view");
  eq(tf.peerCount, 4, "Executive Focused: all 4 published Executive peers count (2 via All Votes fallback)");
  eq(tf.peerAvg, 95, "Executive Focused peer avg = (80 + 100 + 100 + 100) / 4 = 95");
  eq(tf.fallbackPeers, 2, "Executive Focused reports 2 peers using their All Votes score");
  eq(tf.delta, -33, "Trump-style 62 vs 95 -> -33 vs Executive");

  const ta = BF.branchBenchmark("pres", { lens: "all", score: 62 });
  eq(ta.peerCount, 4, "Executive All Votes unchanged: 4 peers");
  eq(ta.peerAvg, 95, "Executive All Votes avg unchanged: 95");
  eq(ta.fallbackPeers, 0, "All Votes view uses no fallback");

  const rf = BF.branchBenchmark("sec", { lens: "focused", score: 100 });
  eq(rf.peerCount, 4, "self excluded: Secretary's Focused peers = President + EPA + DHS + Ambassador");
  eq(rf.fallbackPeers, 1, "only the other unpublished Focused peer (EPA) falls back");

  const hf = BF.branchBenchmark("rep1", { lens: "focused", score: 50 });
  ok(hf.source === "baseline" && hf.peerAvg === BF.BRANCH_BASELINES.us_house.avg, "House Focused unchanged: peer without a published Focused score is still dropped (baseline used)");
  eq(hf.fallbackPeers, 0, "House Focused uses no All Votes fallback");
  ok(hf.source === "baseline", "House Focused with 1 peer falls back to the calibrated baseline");

  const src = R("wva-branch-fair.js");
  ok(!/\b(weightLevel|isPrimary)\b/.test(src) && !/\.(weight|primary)\b/.test(src), "fallback code adds no bill weights");
  ok(!/^\s*branchBenchmarkHtml\(pid,/m.test(R("compact-wva-v3.js")), "peer benchmark bar omitted from profile header");
}


console.log("\n── Evidence weight ramp parity ──");
{
  const { BF } = loadBF();
  eq(BF.topicEvidenceRamp(1), 0.25, "ramp 1 action = 0.25");
  eq(BF.topicEvidenceRamp(2), 0.5, "ramp 2 actions = 0.50");
  eq(BF.topicEvidenceRamp(3), 0.75, "ramp 3 actions = 0.75");
  eq(BF.topicEvidenceRamp(4), 1, "ramp 4+ actions = 1.0");
  // Same action counts score the same in either branch: the ramp is by actions
  // on the topic, never by which branch cast them.
  const leg = BF.topicEqualScore([
    { issueKey: "border", token: "consistent", judged: 1 },
    { issueKey: "taxes", token: "contradicts", judged: 4 },
  ]);
  const exe = BF.topicEqualScore([
    { issueKey: "border", token: "consistent", test: { token: "consistent", judged: 1 } },
    { issueKey: "taxes", token: "contradicts", test: { token: "contradicts", judged: 6 } },
  ]);
  eq(leg.pct, 20, "legislative ramp: 1-action backed (0.25) + 4-action contradicted (1.0) -> 20%");
  eq(exe.pct, leg.pct, "executive with the same action-count tiers lands on the same ramped score");
}

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
