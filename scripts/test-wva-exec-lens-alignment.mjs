#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-wva-exec-lens-alignment.mjs — executive Word vs Action cards follow the lens
// ─────────────────────────────────────────────────────────────────────────────
// Trump → "Tackle the Cost of Living" printed "Backed up · 100% (16/16 actions)"
// beside "10 advanced · 6 against" under the Focused lens. The score and the
// evidence count came from the lens-filtered records, but the executive display
// index (_stExecDisplayIndex in consistency.js) counted every seeded action.
//
// Verifies, on the executive lane, that the card's counts, depth, percentage and
// verdict describe the same lens-filtered set of actions:
//   · All Actions: Contradicted · 63% · 16 actions · 10 advanced · 6 against
//   · Focused:     Backed up · 100% · 4 actions · 4 advanced (none against)
//   · Bundled:     Contradicted · 50% · 12 actions · 6 advanced · 6 against
//   · A signed law named "Public Law …" in the seed and "H.R. …" in the records
//     still matches, by source URL, so it is not dropped from its lens.
//   · Before the records load, the lens filter is skipped (All Actions read).
//   · A legislative profile (Massie) is unchanged by this executive-only read.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; }
  else { fail++; console.error("  ✗", msg); }
}
function eq(a, b, msg) {
  if (a === b) { pass++; }
  else { fail++; console.error("  ✗", msg, "(got:", JSON.stringify(a), "expected:", JSON.stringify(b), ")"); }
}

const MODULES = [
  "cmp-data.js",
  "politician-stances-core.js",
  "politician-stances-ext.js",
  "state-senate-stances.js",
  "stance-helpers.js",
  "alignment-tool.js",
  "pdx-issue-family.js",
  "acct-spotlight-data.js",
  "say-vs-do.js",
  "exec-action-data.js",
  "exec-record.js",
  "exec-record-ui.js",
  "issue-colors.js",
  "consistency.js",
  "voting-record.js",
  "word-action.js",
  "profile-spine.js",
  "stance-tree.js",
];

function bootEngine() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const m of MODULES) vm.runInContext(R(m), ctx, { filename: m });
  win.PROFILES = win.CMP_DATA;
  return win;
}

// The voting-record feed serves a president's formal actions in the same shape as
// roll calls: kind 'position', the document in 'number', its source URL alongside.
function vrFromSeed(a, i, overrides) {
  const cls = a.actionClass || "";
  const rec = {
    kind: "position", measureId: 5000 + i, measureType: cls || "executive_order",
    number: a.documentId, title: a.title || "", chamber: "executive", status: "enacted",
    date: (a.actedAt || "2025-01-01") + "T00:00:00.000Z",
    action: cls === "vetoed_law" ? "vetoed" : cls === "signed_law" ? "signed" : "issued",
    actionType: cls === "vetoed_law" ? "vetoed" : cls === "signed_law" ? "signed" : "issued",
    position: cls === "vetoed_law" ? "vetoed" : cls === "signed_law" ? "signed" : "issued",
    supports: true, isProcedural: false, advanceInverted: cls === "vetoed_law",
    congress: typeof a.congress === "number" ? a.congress : null,
    issues: (a.issues || []).map((m) => ({
      issueKey: m.issueKey,
      supportMeaning: m.direction === "opposes" ? "yea_opposes" : "yea_supports",
      weight: typeof m.weight === "number" ? m.weight : 100,
    })),
    source: { url: a.sourceUrl, label: a.sourceLabel || "Federal Register" },
  };
  return Object.assign(rec, overrides || {});
}

function leafRecord(win, pid, key) {
  const lf = win.PDXStanceTree.leaf(pid, key);
  return (lf && lf.record) || {};
}
function depthN(rec) {
  const m = /^(\d+)/.exec(String(rec.depth || ""));
  return m ? +m[1] : 0;
}

console.log("\n── 1 · Trump cost of living: All Actions / Focused / Bundled ──");
{
  const win = bootEngine();
  const VR = win.PDXVotingRecord;
  const seed = (win.EXEC_ACTIONS && win.EXEC_ACTIONS.trump) || [];
  ok(seed.length > 0, "Trump executive action seed is loaded");
  VR.noteMember("trump", seed.map((a, i) => vrFromSeed(a, i)));

  const read = (lens) => {
    VR.setBillFocusLens(lens);
    const rec = leafRecord(win, "trump", "cost_living");
    const row = win.PDXConsistency.issueRow("trump", "cost_living");
    return { rec, row, lensRecords: (win._pdxRecordIssueSummary("trump", "cost_living") || {}).total };
  };

  const all = read("all");
  eq(all.row.lane, "exec", "cost of living row is on the executive lane");
  eq(all.rec.label, "Contradicted", "All Actions verdict is Contradicted");
  eq(all.rec.pct, 63, "All Actions percentage is 63");
  eq(depthN(all.rec), 16, "All Actions depth is 16 actions");
  eq(all.rec.counts, "10 advanced · 6 against", "All Actions counts are 10 advanced · 6 against");
  eq(all.lensRecords, 16, "All Actions lens holds 16 records on cost of living");

  const foc = read("focused");
  eq(foc.lensRecords, 4, "Focused lens holds 4 records on cost of living");
  eq(foc.row.verdict.score, 100, "Focused score is 100");
  eq(foc.rec.label, "Backed up", "Focused verdict is Backed up");
  eq(foc.rec.pct, 100, "Focused percentage is 100");
  eq(depthN(foc.rec), 4, "Focused depth is 4 actions, not the unfiltered 16");
  ok(/\b4\b/.test(foc.rec.depth || ""), "Focused depth text names 4 actions (" + foc.rec.depth + ")");
  ok(!/advanced · \d+ against/.test(foc.rec.counts || "") || foc.rec.counts === "4 advanced · 0 against",
    "Focused counts do not carry the unfiltered 10 advanced · 6 against (got: " + foc.rec.counts + ")");
  ok(/^4 actions? advanced$/.test(foc.rec.counts || "") || foc.rec.counts === "4 advanced · 0 against",
    "Focused counts read 4 advanced and none against (got: " + foc.rec.counts + ")");
  ok(foc.rec.tone === "support", "Focused record side reads Supports, not Split (tone: " + foc.rec.tone + ")");

  const bun = read("bundled");
  eq(bun.lensRecords, 12, "Bundled lens holds 12 records on cost of living");
  eq(bun.rec.label, "Contradicted", "Bundled verdict is Contradicted");
  eq(bun.rec.pct, 50, "Bundled percentage is 50");
  eq(depthN(bun.rec), 12, "Bundled depth is 12 actions, not the unfiltered 16");
  eq(bun.rec.counts, "6 advanced · 6 against", "Bundled counts are 6 advanced · 6 against");

  const back = read("all");
  eq(back.rec.pct, 63, "returning to All Actions restores 63%");
  eq(depthN(back.rec), 16, "returning to All Actions restores 16 actions");
  eq(back.rec.counts, "10 advanced · 6 against", "returning to All Actions restores 10 advanced · 6 against");
}

console.log("\n── 2 · every executive card's depth matches its lens-filtered records ──");
{
  const win = bootEngine();
  const VR = win.PDXVotingRecord;
  const seed = (win.EXEC_ACTIONS && win.EXEC_ACTIONS.trump) || [];
  VR.noteMember("trump", seed.map((a, i) => vrFromSeed(a, i)));
  for (const lens of ["focused", "bundled"]) {
    VR.setBillFocusLens(lens);
    let checked = 0; const bad = [];
    for (const row of win.PDXConsistency.issueRows("trump") || []) {
      if (!row || row.lane !== "exec") continue;
      const rec = leafRecord(win, "trump", row.key);
      const s = win._pdxRecordIssueSummary("trump", row.key);
      if (!s || !s.total || !rec.depth) continue;
      checked++;
      const d = depthN(rec);
      const m = /(\d+) advanced · (\d+) against/.exec(rec.counts || "");
      const m2 = /^(\d+) actions? (advanced|against)$/.exec(rec.counts || "");
      const judged = m ? +m[1] + +m[2] : m2 ? +m2[1] : 0;
      if (d > s.total || judged > s.total) bad.push(row.key + " depth " + d + " counts " + judged + " > lens records " + s.total);
    }
    ok(checked > 20, lens + ": checked " + checked + " executive cards");
    eq(bad.length, 0, lens + ": no executive card counts more actions than its lens holds " + JSON.stringify(bad.slice(0, 5)));
  }
  VR.setBillFocusLens("all");
}

console.log("\n── 3 · signed laws match by source URL ──");
{
  const win = bootEngine();
  const VR = win.PDXVotingRecord;
  const seed = (win.EXEC_ACTIONS && win.EXEC_ACTIONS.trump) || [];
  // Records name a signed law by its bill number; the seed names it "Public Law …".
  const recs = seed.map((a, i) => vrFromSeed(a, i,
    a.measureNumber ? { number: a.measureNumber } : null));
  VR.noteMember("trump", recs);
  const law = seed.find((a) => a.documentId === "Public Law 119-21");
  ok(!!law && law.measureNumber === "H.R. 1", "seed has Public Law 119-21 with measure number H.R. 1");
  const lawKeys = ((law && law.issues) || []).map((m) => m.issueKey);
  VR.setBillFocusLens("bundled");
  let checked = 0;
  for (const key of lawKeys) {
    const s = win._pdxRecordIssueSummary("trump", key);
    if (!s || !s.total) continue;
    const rec = leafRecord(win, "trump", key);
    if (!rec.depth) continue;
    checked++;
    ok(depthN(rec) <= s.total, "bundled " + key + ": depth " + rec.depth + " stays within " + s.total + " lens records");
    // The law itself must still be counted: the lens records include it, so the
    // display depth cannot be short of it unless other actions were held back.
    const inLens = (VR.memberRecords("trump") || []).some((r) => r.number === "H.R. 1" && r.congress === 119 &&
      (r.issues || []).some((m) => m.issueKey === key));
    if (inLens) ok(depthN(rec) >= 1, "bundled " + key + ": signed law matched by URL is still counted");
  }
  ok(checked > 0, "checked signed-law issues under Bundled (" + checked + ")");
  VR.setBillFocusLens("all");
}

console.log("\n── 4 · records not loaded: lens filter is skipped ──");
{
  const win = bootEngine();
  const VR = win.PDXVotingRecord;
  const before = leafRecord(win, "trump", "cost_living");
  VR.setBillFocusLens("focused");
  const after = leafRecord(win, "trump", "cost_living");
  eq(after.counts, before.counts, "with no records loaded, Focused keeps the unfiltered executive counts");
  eq(depthN(after), depthN(before), "with no records loaded, Focused keeps the unfiltered executive depth");
  VR.setBillFocusLens("all");
}

console.log("\n── 5 · legislative profile unaffected ──");
{
  const win = bootEngine();
  const VR = win.PDXVotingRecord;
  const items = [
    { kind: "vote", measureId: 9001, measureType: "bill", number: "H.R. 101", title: "Single-Issue Gun Rights Act",
      chamber: "house", date: "2026-02-01T12:00:00.000Z", position: "yea", congress: 119, session: 2, rollNumber: 101,
      issues: [{ issueKey: "gun_rights", supportMeaning: "yea_supports" }] },
    { kind: "vote", measureId: 9002, measureType: "bill", number: "H.R. 102", title: "Focused Gun Rights Act",
      chamber: "house", date: "2026-02-10T12:00:00.000Z", position: "yea", congress: 119, session: 2, rollNumber: 102,
      issues: [{ issueKey: "gun_rights", supportMeaning: "yea_supports" }, { issueKey: "border_security", supportMeaning: "yea_supports" }] },
    { kind: "vote", measureId: 9004, measureType: "bill", number: "H.R. 200", title: "Omnibus Package",
      chamber: "house", date: "2026-03-01T12:00:00.000Z", position: "nay", congress: 119, session: 2, rollNumber: 200,
      issues: [{ issueKey: "gun_rights", supportMeaning: "yea_supports" }, { issueKey: "border_security", supportMeaning: "yea_supports" },
               { issueKey: "deficit_debt", supportMeaning: "yea_supports" }] },
  ];
  VR.noteMember("massie", items);
  const snap = {};
  for (const lens of ["all", "focused", "bundled"]) {
    VR.setBillFocusLens(lens);
    const rec = leafRecord(win, "massie", "gun_rights");
    const row = win.PDXConsistency.issueRow("massie", "gun_rights");
    snap[lens] = { lane: row.lane, label: rec.label, pct: rec.pct, depth: rec.depth, counts: rec.counts };
    ok(row.lane !== "exec", "Massie gun rights row is not on the executive lane (" + lens + ")");
  }
  VR.setBillFocusLens("all");
  console.log("   massie gun_rights:", JSON.stringify(snap));
  ok(depthN({ depth: snap.focused.depth }) <= 2, "Massie Focused depth counts only focused votes");
  ok(depthN({ depth: snap.bundled.depth }) <= 1, "Massie Omnibus depth counts only omnibus votes");
}

console.log("\n" + (fail ? "✗" : "✓") + " test-wva-exec-lens-alignment: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
