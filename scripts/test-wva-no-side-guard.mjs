#!/usr/bin/env node
// test-wva-no-side-guard.mjs — a topic with no defined side is never scored.
//
// Owner decision, Dec 29, 2026: the 16 former no-side topics now state a side,
// and any key that still has none (a key listed in _RD_NO_POLE, or a *_balance
// key other than gov_balance) stays out of the tested set, the headline and the
// branch scores with the untested reason "no_side".
//
//   node scripts/test-wva-no-side-guard.mjs
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { ISSUE_TOPIC_VOCAB } from "../netlify/lib/stance-topic-vocab.mjs";
import { NO_POLE_TOPICS } from "../netlify/lib/stance-score-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

const SIDED = ["guard_authority", "states_federal_power", "tariffs_authority", "civil_service_control", "state_standing",
  "homeless", "medical_freedom", "crypto_cbdc", "datacenter_water", "datacenter_power", "tariffs_prices", "tariffs_growth",
  "iran_policy", "ukraine_policy", "yemen_policy", "venezuela_policy"];
const FILES = ["cmp-data.js", "issue-map.js", "formal-index.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js", "issue-scope.js", "acct-spotlight-data.js", "say-vs-do.js",
  "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "consistency.js", "voting-record.js", "stance-timeline.js",
  "word-action.js", "publication-floor.js", "wva-branch-fair.js", "stance-tree.js", "issue-subtopic-tree-data.js"];
const SRC = FILES.filter((f) => existsSync(join(ROOT, f))).map((f) => [f, R(f)]);
const fx = JSON.parse(R("scripts/fixtures/vr-massie-member.json"));
const PID = "massie";

function boot(listed = []) {
  const w = makeSandbox();
  const ctx = vm.createContext(w);
  for (const [f, s] of SRC) {
    try { vm.runInContext(s, ctx, { filename: f }); } catch (e) { failures.push(`${f} failed to load: ${e.message}`); }
    if (f === "stance-helpers.js") for (const k of listed) w._PDX_RD_NO_POLE[k] = 1;
  }
  w.PROFILES = w.CMP_DATA;
  if (w.PDXVotingRecord._liveRead) w.PDXVotingRecord._liveRead[PID] = true;
  w.PDXVotingRecord.noteMember(PID, fx.items, "live");
  return w;
}
function view(w) {
  const WA = w.PDXWordAction, p = w.CMP_DATA[PID];
  let out;
  w.PDXVotingRecord.withBillFocusLens("all", () => {
    const r = WA.read(PID, p);
    out = { r, set: WA.sectionIssueSet(PID, p), fam: WA.familyScores(PID, p), fig: WA.figure(PID, p),
      lens: w.PDXBranchFair.lensScores(PID) };
  });
  out.keys = out.r.tested.map((it) => it.issueKey);
  out.famKeys = out.fam.flatMap((f) => f.issues.map((i) => i.issueKey));
  return out;
}
const sideless = (k) => /_balance$/.test(k) && k !== "gov_balance";

const W = boot();
const WA = W.PDXWordAction;

// 1. The 16 topics left every no-side list and state both sides.
const tl = /var TL_NO_POLE = \{([^}]*)\}/.exec(R("bill-detail.js"));
const dos = /var _DOS_LEDGER_NO_SIDE = \{([^}]*)\}/.exec(R("consistency.js"));
ok(tl && dos, "the bill-detail and ledger no-side tables are still declared");
const rows = Object.fromEntries(W.PDX_ISSUE_SUBTOPIC_DATA.rows.map((r) => [r[0], r]));
for (const k of SIDED) {
  ok(!W._PDX_RD_NO_POLE[k], `${k} is still in _RD_NO_POLE`);
  ok(tl && !new RegExp("\\b" + k + "\\b").test(tl[1]), `${k} is still in TL_NO_POLE`);
  ok(dos && !new RegExp("\\b" + k + "\\b").test(dos[1]), `${k} is still in _DOS_LEDGER_NO_SIDE`);
  ok(!ISSUE_TOPIC_VOCAB[k].noPole, `${k} still carries noPole`);
  ok(!WA.noSideKey(k), `${k} is still treated as sideless by word-action.js`);
  const s = W.PDXIssueScope.read(k);
  ok(s && s.poled && /^Supports = .+\. Opposes = .+\.$/.test(s.pole), `${k} has no Supports / Opposes pole`);
  eq(rows[k] && rows[k][4], W.ISSUE_MAP[k].label, `${k}: tree label matches ISSUE_MAP`);
}
// The pipeline keeps bare-country-name rules at mentions only, on its own flag.
for (const k of ["iran_policy", "ukraine_policy", "yemen_policy", "venezuela_policy"]) {
  ok(ISSUE_TOPIC_VOCAB[k].mentionsOnly && NO_POLE_TOPICS.has(k), `${k}: pipeline stays mentions-only`);
}

// 2. Country children move in the browse tree only.
for (const [c, p] of [["iran_hostilities", "iran_policy"], ["ukraine_aid", "ukraine_policy"], ["russia_sanctions", "ukraine_policy"]]) {
  eq([rows[c][1], rows[c][2]], [p, 2], `${c} sits under ${p} at depth 2`);
  ok(!W.ISSUE_MAP[c].parent, `${c} must not carry ISSUE_MAP.parent`);
}

// 3. The predicate and testOf.
const balance = Object.keys(W.ISSUE_MAP).filter(sideless);
ok(balance.length > 0, "ISSUE_MAP has sideless *_balance keys");
for (const k of balance) ok(WA.noSideKey(k), `${k} should be sideless`);
ok(!WA.noSideKey("gov_balance"), "gov_balance keeps its side");
const forced = { kind: "position-verified", issueKey: balance[0], formalMatch: { summary: { consistent: 3, contradicts: 0, netVerdict: "consistent" } } };
eq(WA.testOf(forced, PID), { state: "untested", reason: "no_side", token: "no_record" }, "testOf refuses a sideless key");
eq(WA.testOf({ kind: "pledge-tracked", resolution: "kept", issueKey: balance[0] }, PID).reason, "no_side", "testOf refuses a pledge on a sideless key");
eq(WA.testOf({ ...forced, issueKey: "gov_balance" }, PID).state, "tested", "testOf still tests gov_balance");

// 4. Real data: no sideless key anywhere in the scored views.
const base = view(W);
ok(base.keys.length > 3, "Massie has tested topics");
ok(base.set && base.set.nTested > 3, "Massie has a tested issue set");
ok(base.famKeys.length > 0, "Massie has branch scores");
for (const k of [...base.keys, ...Object.keys(base.set.tested), ...base.famKeys]) ok(!sideless(k), `${k} reached a scored view`);
for (const it of base.r.untested) if (it.issueKey && sideless(it.issueKey)) eq(it.test.reason, "no_side", `${it.issueKey} reason`);

// 5. Listing a scored key in the no-side table removes it from every view.
const target = base.keys.find((k) => base.famKeys.includes(k) && base.set.tested[k]);
ok(target, "a scored target key exists");
const W2 = boot([target]);
const after = view(W2);
ok(!after.keys.includes(target), `${target} stayed in the tested set`);
ok(!after.set.tested[target], `${target} stayed in issueSetOf's tested set`);
ok(!after.famKeys.includes(target), `${target} stayed in the branch scores`);
const held = after.r.untested.filter((it) => it.issueKey === target);
ok(held.length > 0 && held.every((it) => it.test.reason === "no_side"), `${target} is untested with reason no_side`);
eq(after.r.coverage.tested, base.r.coverage.tested - 1, "the headline counts one fewer tested topic");
const rest = base.r.tested.filter((it) => it.issueKey !== target);
eq(after.keys.slice().sort(), rest.map((it) => it.issueKey).sort(), "every other topic stays scored");
eq(W2.PDXBranchFair.topicEqualScore(after.r).pct, W.PDXBranchFair.topicEqualScore(rest).pct, "the headline math runs over the remaining topics only");
eq(after.fig.tested, base.fig.tested - 1, "the headline figure counts one fewer topic");

if (failures.length) { for (const f of failures.slice(0, 30)) console.log("  ✗ " + f); console.log(`✗ no-side guard: ${failures.length} failure(s), ${passed} passed`); process.exit(1); }
console.log(`✓ no-side guard: ${passed} passed`);
