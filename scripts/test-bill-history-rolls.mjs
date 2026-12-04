#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-history-rolls.mjs — roll calls live inside the history; one line per topic
//
//   1. THE MERGE RULE (bill-roll-calls.js mergeHistory): a roll call a row names sits
//      under that row; a passage vote (or an amendment agreed to) is a milestone —
//      under a same-day "Passed …" row if there is one, else its own — and other
//      roll calls fold under the milestone before them. No row is lost or re-ordered.
//   2. THE PANEL RUNS THE SAME RULE: the block between <merge-history> markers is
//      byte-identical in bill-roll-calls.js and bill-detail.js.
//   3. ONE LINE PER TOPIC: bill-topic-line.ts and the panel's JS port agree on every
//      ledger rationale in the archive; S. 5653's Protect Public Lands line says what
//      the bill does; nothing is invented (no sentence → no line); no banned wording.
//   4. DISPLAY ONLY: no scoring, locker or promotion word in the new code.
//
//   node scripts/test-bill-history-rolls.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

const RC = R("bill-roll-calls.js"), BD = R("bill-detail.js");
const block = (s) => { const a = s.indexOf("// <merge-history>"), b = s.indexOf("// </merge-history>"); return a < 0 || b < 0 ? "" : s.slice(a, b); };
ok(block(RC).length > 500, "bill-roll-calls.js carries the merge block");
ok(block(RC) === block(BD), "the panel's merge block is byte-identical to the /b/ page's");

const win = { addEventListener() {} };
const ctx = vm.createContext({ window: win, document: { readyState: "complete", addEventListener() {}, getElementById: () => null }, location: { pathname: "/" }, fetch: undefined });
vm.runInContext(RC, ctx);
const M = win.PDXBillRollCalls;

const step = (date, stage, text = "") => ({ date, stage, text });
const roll = (n, date, question, result, extra = {}) => ({ roll: n, date, chamber: "senate", question, result, ...extra });
const flat = (gs) => gs.flatMap((g) => [g.head, ...g.rest]);
{
  const base = [
    { head: step("2026-09-30", "Introduced"), rest: [] },
    { head: step("2026-09-30", "Referred to committee"), rest: [step("2026-11-09", "Floor action", "Cloture invoked (record vote 257).")] },
    { head: step("2026-11-18", "S.Amdt. 6883 — Floor action", "Amendment SA 6883 agreed to, 69-27 (record vote 267)."), rest: [] },
  ];
  const rolls = [
    roll(257, "2026-11-09", "On Cloture on the Motion to Proceed", "Agreed to"),
    roll(267, "2026-11-18", "On the Amendment S.Amdt. 6883", "Amendment Agreed to (69-27)"),
    roll(300, "2026-11-20", "On Passage of the Bill", "Passed (51-49)"),
    roll(301, "2026-11-19", "On the Motion to Table", "Agreed to"),
  ];
  const g = M.mergeHistory(base, rolls);
  eq(flat(g).filter((x) => !x.isRoll).length, 4, "no record row is lost");
  eq(base[1].rest.length, 1, "the input is not mutated");
  const r257 = flat(g).find((x) => x.votes && x.votes.some((v) => v.roll === 257));
  ok(r257 && r257.text.includes("record vote 257"), "a roll call the row names sits under that row");
  const r267 = g.find((x) => x.head.votes && x.head.votes.some((v) => v.roll === 267));
  ok(!!r267, "roll 267 sits under its own milestone row");
  const last = g[g.length - 1];
  ok(last.head.isRoll && last.head.roll.roll === 300, "an unnamed passage vote is a milestone of its own, and can be one of the last three");
  const folded = g.flatMap((x) => x.rest).concat(g.map((x) => x.head)).find((x) => x.isRoll && x.roll.roll === 301);
  ok(!!folded, "a procedural roll call is placed");
  eq(M.compactFrom(g.length), Math.max(0, g.length - 3), "three milestones show by default");
  // a Passed row on the same day takes the passage vote
  const g2 = M.mergeHistory([{ head: step("2026-02-10", "Introduced"), rest: [] }, { head: step("2026-03-12", "Passed the Senate"), rest: [] }],
    [roll(88, "2026-03-12", "On Passage of the Bill", "Passed (89-10)")]);
  eq(g2.length, 2, "a passage vote on a 'Passed the Senate' day adds no second milestone");
  ok(g2[1].head.votes && g2[1].head.votes.length === 1, "…it sits under that row");
  const g3 = M.mergeHistory([{ head: step("2026-02-10", "Introduced"), rest: [] }], [roll(5, "2026-03-01", "On Cloture on the Motion to Proceed", "Agreed to")]);
  eq(g3.length, 1, "a cloture vote is not a milestone");
  eq(g3[0].rest.length, 1, "…it folds under the milestone before it");
}
for (const [q, res, want] of [
  ["On Passage of the Bill", "Passed", true], ["On the Joint Resolution", "Passed", true], ["On Motion to Suspend the Rules and Pass", "Passed", true],
  ["On the Amendment S.Amdt. 6883", "Amendment Agreed to", true], ["On the Amendment S.Amdt. 1", "Amendment Rejected", false],
  ["On the Cloture Motion H.R. 2347", "Agreed to", false], ["On the Motion to Proceed H.R. 2347", "Agreed to", false],
  ["On the Motion (Motion to Waive All Applicable Budgetary Discipline)", "Agreed to", false],
]) eq(M.isMilestoneRoll({ question: q, result: res }), want, `milestone? ${q}`);
ok(!M.isMilestoneRoll({ question: "On Passage of the Bill", procedural: true }), "a procedural roll is never a milestone");

// ── topic lines ────────────────────────────────────────────────────────────
const out = mkdtempSync(join(tmpdir(), "btl-"));
execFileSync(join(ROOT, "node_modules/.bin/esbuild"), [join(ROOT, "netlify/lib/bill-topic-line.ts"), "--bundle", "--platform=node", "--format=esm", `--outfile=${out}/t.mjs`, "--log-level=error"]);
const { topicLineFrom, topicLinesFrom, uniqueTopicItems, isJudging, isConcreteChange, isTopicish, overlapsIssueCopy } = await import(`${out}/t.mjs`);
const a = BD.indexOf("  // <topic-line>"), b = BD.indexOf("  // </topic-line>");
ok(a > 0 && b > a, "bill-detail.js carries the topic-line block");
const jctx = vm.createContext({});
vm.runInContext(BD.slice(a, b) + "\nthis.topicLineFrom = topicLineFrom; this.topicLinesFrom = topicLinesFrom; this.uniqueTopicItems = uniqueTopicItems; this.overlapsIssueCopy = overlapsIssueCopy; this.isConcreteChange = isConcreteChange;", jctx);
const jsFrom = jctx.topicLineFrom;
const jsLines = jctx.topicLinesFrom;
const jsUnique = jctx.uniqueTopicItems;
const jsOverlap = jctx.overlapsIssueCopy;

const PLAIN_LANDS = "Shortens Endangered Species Act section 7 consultations from 90 to 60 days, and the outer limit from 150 to 100 days.";
const PLAIN_NEPA_FINDING = "States that NEPA sets a procedure that produces an informational document and does not require any particular decision.";
const PLAIN_NEPA_CHANGE = "Redefines which federal actions trigger NEPA review; non-federal projects with minimal federal money or control, or only a federal loan or loan guarantee, are excluded.";
eq(topicLineFrom([PLAIN_LANDS], "Operative changes cut against protection: shorter ESA consultation (1302)."), PLAIN_LANDS, "S. 5653 Protect Public Lands uses the ledger's plain, not the judging rationale");
eq(jsFrom([PLAIN_LANDS], "Operative changes cut against protection: shorter ESA consultation (1302)."), PLAIN_LANDS, "the panel agrees on Protect Public Lands");
eq(topicLineFrom([PLAIN_NEPA_FINDING, PLAIN_NEPA_CHANGE]), topicLineFrom([PLAIN_NEPA_CHANGE]), "a findings/definition plain is skipped for the next concrete change");
eq(jsFrom([PLAIN_NEPA_FINDING, PLAIN_NEPA_CHANGE]), jsFrom([PLAIN_NEPA_CHANGE]), "the panel skips a findings plain too");
ok(topicLineFrom([PLAIN_NEPA_FINDING, PLAIN_NEPA_CHANGE]).startsWith("Redefines which federal actions trigger NEPA review"), "the Faster Permits line is the NEPA-review change");
eq(topicLineFrom([], "Operative changes cut against protection: shorter ESA consultation (1302)."), "", "a judging rationale is not a fallback");
eq(topicLineFrom([], "Data-center grid costs stay off other customers' rates."), "", "a fallback still has to be a concrete change, not a soft description");
eq(topicLineFrom([], "Requires FERC to make data centers pay the full transmission costs they cause."), "Requires FERC to make data centers pay the full transmission costs they cause.", "a concrete, non-judging rationale is a fallback when no plain is on file");
eq(topicLineFrom(["Shortens ESA consultations (1302) and grants rights-of-way (2251)."]), "Shortens ESA consultations and grants rights-of-way.", "bracketed section numbers are stripped");
eq(topicLineFrom(["Chip: ignored.", "Requires Interior to act on State wildlife action plans within 180 days."]), "Requires Interior to act on State wildlife action plans within 180 days.", "an unusable first plain falls through to the next");
eq(topicLineFrom(["", ""]), "", "no usable plain and no rationale → no line");
eq(topicLineFrom(["Who pays for the electricity data centers use, and whether they must supply their own power rather than raise utility bills for other customers."], "Requires FERC to make data centers pay the full transmission costs they cause."), "Requires FERC to make data centers pay the full transmission costs they cause.", "a topic definition is never used; a concrete rationale may fill in");
eq(topicLineFrom(["NEPA is a procedure, not an outcome", PLAIN_NEPA_FINDING], "", { titles: ["NEPA is a procedure, not an outcome", "Narrower major Federal action"] }), "", "topic-ish plains and titles produce no line when nothing concrete is left");
eq(topicLineFrom(["Requires challenges to a biological opinion to be filed in the D.C. Circuit within 150 days of its publication."]), "Requires challenges to a biological opinion to be filed in the D.C. Circuit within 150 days of its publication.", "D.C. is not treated as the end of the sentence");
eq(jsFrom(["Requires challenges to a biological opinion to be filed in the D.C. Circuit within 150 days of its publication."]), "Requires challenges to a biological opinion to be filed in the D.C. Circuit within 150 days of its publication.", "the panel keeps the D.C. Circuit sentence intact");
const LONG = "Requires FERC to assign transmission costs " + "to data-center owners and operators ".repeat(8) + "and bars passing them on.";
ok(!topicLineFrom([LONG]).endsWith("…") && topicLineFrom([LONG]).includes("and bars passing them on."), "a long sentence is kept in full, not cut with an ellipsis");
eq(jsFrom([LONG]), topicLineFrom([LONG]), "the panel also keeps a long sentence in full");
eq(JSON.stringify(topicLinesFrom([PLAIN_NEPA_CHANGE, PLAIN_NEPA_CHANGE, PLAIN_LANDS])), JSON.stringify([PLAIN_NEPA_CHANGE, PLAIN_LANDS]), "identical effect lines are dropped; distinct ones are kept in order");
eq(JSON.stringify(jsLines([PLAIN_NEPA_CHANGE, PLAIN_NEPA_CHANGE, PLAIN_LANDS])), JSON.stringify([PLAIN_NEPA_CHANGE, PLAIN_LANDS]), "the panel drops identical effect lines too");
eq(uniqueTopicItems([{ issueKey: "tribal_consultation" }, { issueKey: "tribal_consultation" }, { issueKey: "mine_cleanup" }, { key: "mine_cleanup" }, { issueKey: "property_rights" }]).map((x) => x.issueKey || x.key).join(","), "tribal_consultation,mine_cleanup,property_rights", "split mapping rows collapse to one item per topic");
eq(jsUnique([{ issueKey: "tribal_consultation" }, { issueKey: "tribal_consultation" }, { issueKey: "mine_cleanup" }]).length, 2, "the panel unique helper agrees");
ok(isConcreteChange("Has condemnation actions brought by FERC transmission permit holders follow the federal rule for condemning property (Rule 71.1) instead of the practice of the State's courts."), "Has condemnation… is a concrete change");
ok(isConcreteChange("Interior may not require a federal drilling permit for wells on non-federal land where the federal mineral interest is small."), "Interior may not require… is a concrete change");
eq(topicLineFrom(["Has condemnation actions brought by FERC transmission permit holders follow the federal rule."]), "Has condemnation actions brought by FERC transmission permit holders follow the federal rule.", "a Has… provision is used as a line");
ok(isConcreteChange("Bars NEPA lawsuits filed more than 150 days after a permit is published."), "Bars… is a concrete change");
ok(isConcreteChange(PLAIN_LANDS) && isConcreteChange(PLAIN_NEPA_CHANGE), "Protect Public Lands and the NEPA change are concrete");
ok(!isConcreteChange(PLAIN_NEPA_FINDING) && !isConcreteChange("Who pays for the electricity data centers use."), "a findings sentence and a 'Who pays…' definition are not concrete");
ok(!isJudging(PLAIN_LANDS), "the Protect Public Lands plain does not judge");

// Issue copy: DEFS, scope (inn) and chip, for the overlap assertion.
const sc = { window: {}, document: { readyState: "complete" } };
vm.createContext(sc);
vm.runInContext(R("issue-map.js"), sc, { filename: "issue-map.js" });
vm.runInContext(R("issue-scope.js"), sc, { filename: "issue-scope.js" });
const MAP = sc.window.ISSUE_MAP || {};
const SCOPE = sc.window.PDXIssueScope;
function copyFor(key) {
  const out = [];
  try {
    const r = SCOPE && SCOPE.read && SCOPE.read(key);
    if (r) {
      if (r.def) out.push(r.def);
      if (r.inn) out.push(r.inn);
      if (r.chip) out.push(r.chip);
      if (r.label) out.push(r.label);
    }
  } catch (e) {}
  const e = MAP[key];
  if (e) { if (e.chip) out.push(e.chip); if (e.label) out.push(e.label); }
  if (SCOPE && SCOPE.DEFS && SCOPE.DEFS[key]) out.push(SCOPE.DEFS[key]);
  if (SCOPE && SCOPE.SCOPE && SCOPE.SCOPE[key] && SCOPE.SCOPE[key].inn) out.push(SCOPE.SCOPE[key].inn);
  return out;
}

let n = 0, differ = 0, banned = 0, judgingFallback = 0, overlap = 0, notConcrete = 0;
const dir = join(ROOT, "db/bill-standard");
const s5653 = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
  let j; try { j = JSON.parse(readFileSync(join(dir, f), "utf8")); } catch { continue; }
  const by = {};
  const titles = {};
  for (const p of j.provisions || []) {
    const plain = String((p && p.plain) || "").trim();
    const title = String((p && p.label) || "").trim();
    for (const k of (p && p.issueKeys) || []) {
      (by[k] = by[k] || []).push(plain);
      (titles[k] = titles[k] || []).push(title);
    }
  }
  for (const r of j.issues || []) {
    if (!r || !r.issueKey) continue;
    n++;
    const forbidden = copyFor(r.issueKey);
    const opts = { titles: titles[r.issueKey] || [], forbidden };
    const t = topicLineFrom(by[r.issueKey] || [], r.rationale, opts);
    if (t !== jsFrom(by[r.issueKey] || [], r.rationale, opts)) differ++;
    if (/utah-first|\bequity\b/i.test(t)) banned++;
    if (!((by[r.issueKey] || []).some((p) => p)) && t && isJudging(r.rationale)) judgingFallback++;
    if (t && !isConcreteChange(t)) notConcrete++;
    if (t && forbidden.some((c) => overlapsIssueCopy(t, c) || jsOverlap(t, c))) overlap++;
    if (String(j.key || f).includes("5653")) s5653[r.issueKey] = t;
  }
}
console.log(`   ${n} ledger issue rows compared`);
eq(differ, 0, "the TS and JS topic-line rules agree on every ledger provision and rationale");
eq(banned, 0, "no banned wording in any topic line");
eq(judgingFallback, 0, "no judging rationale leaked through as a fallback");
eq(notConcrete, 0, "every printed line describes a concrete bill change");
eq(overlap, 0, "no topic line equals or substantially overlaps the issue's DEFS, scope or chip text");
eq(s5653.permitting_reform, topicLineFrom([PLAIN_NEPA_CHANGE]), "S. 5653 Faster Permits uses the concrete NEPA-review change, not the findings sentence");
eq(s5653.lands_preserve, PLAIN_LANDS, "S. 5653 Protect Public Lands stays the ESA-consultation line");
const s5653Path = join(dir, "119-s-5653.json");
const s5653Doc = JSON.parse(readFileSync(s5653Path, "utf8"));
const s5653Rows = (s5653Doc.issues || []).map((r) => ({ issueKey: r.issueKey }));
eq(s5653Rows.length, 18, "S. 5653's ledger still has 18 mapping rows");
eq(uniqueTopicItems(s5653Rows).length, 15, "those rows collapse to 15 unique topics");
eq(jsUnique(s5653Rows).length, 15, "the panel collapses them to 15 too");
const tribalPlains = [];
for (const p of s5653Doc.provisions || []) if ((p.issueKeys || []).includes("tribal_consultation") && p.plain) tribalPlains.push(p.plain);
ok(topicLinesFrom(tribalPlains).length >= 1, "Tribal Consultation has at least one concrete line");
eq(JSON.stringify(topicLinesFrom(tribalPlains)), JSON.stringify(jsLines(tribalPlains)), "TS and JS agree on Tribal Consultation's distinct lines");

// A couple of other mapped bills: their stored effect lines (bill-docs `l`) are
// also concrete changes, not topic definitions.
{
  const docs = JSON.parse(R("db/bill-docs.json")).docs;
  for (const key of ["119|H.R. 1", "117|H.R. 3684"]) {
    const d = docs[key];
    ok(d && d.m && d.m.length, `${key} is on file with mapped topics`);
    let bad = 0;
    for (const x of d.m) {
      const line = String((x && x.l) || "").trim();
      if (!line) continue;
      if (copyFor(x.k).some((c) => overlapsIssueCopy(line, c))) bad++;
    }
    eq(bad, 0, `${key}: stored effect lines do not equal or substantially overlap DEFS, scope or chip text`);
  }
}

// ── display only ───────────────────────────────────────────────────────────
for (const f of ["netlify/lib/bill-topic-line.ts"]) ok(!/score|promot|locker|weight\(/i.test(R(f).replace(/\/\/.*$/gm, "").replace(/\bSKIP_ANY\b[^;]*;/g, "")), `${f} has no scoring/locker/promotion code`);

if (failures.length) { console.error(`\n✗ bill history rolls: ${failures.length} failure(s), ${passed} passed`); failures.slice(0, 30).forEach((f) => console.error("   · " + f)); process.exit(1); }
console.log(`\n✓ bill history rolls: roll calls ride in the history and each topic gets one line — ${passed} checks passed`);
