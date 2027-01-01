#!/usr/bin/env node
// gen-compass-wva-scores.mjs — db/compass-wva-scores.json, the Word vs Action
// figures Compass quotes to the AI.
//
// THERE IS NO SECOND SCORING ENGINE HERE. The site's own engines (consistency.js,
// voting-record.js, word-action.js, wva-branch-fair.js, stance-timeline.js) are
// loaded into a node:vm sandbox and CALLED, the same way gen-crawl-record.mjs
// does it. Each lens figure is PDXBranchFair.lensScores(pid), the number the
// profile's Word vs Action header prints for that lens, and the default lens
// follows the profile landing rule (compact-wva-v3.js applyProfileDefaultLens):
//   executives   Bills Signed or Vetoed ('bundled') when that lane is scored,
//                otherwise All Actions ('all')
//   everyone else Focused bills ('focused') when there are any, otherwise All
//
// The record is the committed corpus gen-crawl-record.mjs reads (federal and
// Utah seeds) plus the bundled executive actions, so the output is reproducible
// offline and --check can compare it byte for byte.
//
// Compact shape, one row per politician:
//   lenses: { <lens>: [pct, testedTopics] }   only lenses with a published pct
//   def:    the default lens key
//   topics: { <issueKey>: [pct, judgedActions] }  per-topic actual match on the default lens
//   flips:  [[issueKey, "Was against (2019), now supports (2024)", basis], ...]
//
//   node scripts/gen-compass-wva-scores.mjs          write
//   node scripts/gen-compass-wva-scores.mjs --check  exit 1 when stale
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";
import { buildUtahLane } from "./gen-crawl-record.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const OUT = path.join(ROOT, "db", "compass-wva-scores.json");

const ENGINE_FILES = [
  "cmp-data.js", "issue-map.js", "formal-index.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", ...Array.from({ length: 15 }, (_, i) => `state-senate-stances-w${i + 2}.js`),
  "stance-helpers.js", "alignment-tool.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js", "exec-record.js",
  "exec-record-ui.js", "stance-timeline.js", "consistency.js", "voting-record.js", "word-action.js", "wva-branch-fair.js",
  "publication-floor.js",
];

export const LENS_LABELS = {
  executive: { bundled: "Bills Signed or Vetoed", all: "All Actions" },
  legislator: { focused: "Focused bills", all: "All Votes", bundled: "Omnibus bills" },
};

// Utah governor signed / vetoed bills, packed the way scripts/test-cox-gsl-pilot.mjs
// packs db/vr-utah-exec-seed.json into voting-record items.
function utahExecActs() {
  const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
  const shipped = new Map();
  for (const [ses, f] of [["2025GS", "db/vr-utah-bills.json"], ["2024GS", "db/vr-utah-bills-2024GS.json"], ["2023GS", "db/vr-utah-bills-2023GS.json"], ["2025GS", "db/vr-utah-committee-bills-2025GS.json"], ["2024GS", "db/vr-utah-committee-bills-2024GS.json"], ["2023GS", "db/vr-utah-committee-bills-2023GS.json"], ["2025GS", "db/vr-utah-exec-bills.json"]]) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    for (const b of J(f).bills || []) { const k = ses + "|" + b.bill; if (!shipped.has(k)) shipped.set(k, b.issues || []); }
  }
  const out = new Map();
  let mid = 800000;
  for (const a of J("db/vr-utah-exec-seed.json").acts || []) {
    const iss = (shipped.get(a.session + "|" + a.bill) || []).map((i) => ({ issueKey: i.issueKey, supportMeaning: i.supportMeaning || "yea_supports", rationale: i.rationale || "" }));
    const item = { kind: "position", measureId: ++mid, measureType: "bill", number: a.number, title: a.title, chamber: a.chamber, status: null, date: a.actedAt + "T00:00:00.000Z", action: a.actionType, actionType: a.actionType, position: a.actionType, result: null, isParty: null, supports: a.supports, isProcedural: false, advanceInverted: false, isAmendment: false, parentMeasureId: null, rollcallId: null, congress: null, session: a.session, rollNumber: null, issues: iss, source: { url: a.sourceUrl, label: "Utah bill status" } };
    if (!out.has(a.politicianId)) out.set(a.politicianId, []);
    out.get(a.politicianId).push(item);
  }
  return out;
}

function boot() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  for (const f of ENGINE_FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  win.PROFILES = win.CMP_DATA;
  const lane = new Map();
  for (const [pid, items] of buildCorpus(ROOT).byMember) lane.set(pid, items.slice());
  for (const [pid, items] of buildUtahLane(ROOT)) lane.set(pid, (lane.get(pid) || []).concat(items));
  for (const [pid, items] of utahExecActs()) lane.set(pid, (lane.get(pid) || []).concat(items));
  for (const [pid, items] of lane) {
    try { win.PDXVotingRecord.noteMember(pid, items); } catch { /* one member is not the run */ }
  }
  return win;
}

function topicRows(win, pid, lens) {
  const VR = win.PDXVotingRecord;
  let r = null;
  try { r = VR.withBillFocusLens(lens, () => win.PDXWordAction.read(pid)); } catch { r = null; }
  const out = {};
  for (const t of (r && Array.isArray(r.tested) ? r.tested : [])) {
    const k = String(t?.issueKey || "").trim().toLowerCase();
    if (!k || out[k]) continue;
    const score = t?.test && typeof t.test.score === "number" ? t.test.score : (typeof t?.score === "number" ? t.score : null);
    if (score == null) continue;
    const judged = t?.test && typeof t.test.judged === "number" ? t.test.judged : null;
    out[k] = judged == null ? [Math.round(score)] : [Math.round(score), judged];
  }
  return out;
}

export function buildScores() {
  const win = boot();
  const BF = win.PDXBranchFair;
  const VR = win.PDXVotingRecord;
  const TL = win.PDXStanceTimeline;
  const share = JSON.parse(fs.readFileSync(path.join(ROOT, "db", "share-index.json"), "utf8"));
  const pids = [...new Set([...Object.keys(win.CMP_DATA || {}), ...Object.keys(share.people || {})])].sort();
  const people = {};
  for (const pid of pids) {
    if (!/^[a-z0-9_]{1,80}$/.test(pid)) continue;
    let ls = null, counts = null;
    try { ls = BF.lensScores(pid); } catch { ls = null; }
    try { counts = VR.billFocusCounts(pid); } catch { counts = null; }
    const row = {};
    const exec = !!(ls && ls.executive);
    if (ls) {
      const lenses = {};
      for (const l of exec ? ["bundled", "all"] : ["focused", "all", "bundled"]) {
        const e = ls[l];
        if (e && typeof e.pct === "number" && Number.isFinite(e.pct)) lenses[l] = [Math.round(e.pct), e.slotCount || 0];
      }
      if (Object.keys(lenses).length) {
        let def;
        // billFocusCounts is null when the member's record was never loaded
        // through noteMember (a president's actions come from the bundled
        // executive data), so a published lens score also counts as "has any".
        if (exec) def = lenses.bundled && (!counts || counts.bundled > 0) ? "bundled" : "all";
        else def = lenses.focused && (!counts || counts.focused > 0) ? "focused" : "all";
        if (!lenses[def]) def = lenses.all ? "all" : Object.keys(lenses)[0];
        row.lenses = lenses;
        row.def = def;
        if (exec) row.exec = 1;
        const topics = topicRows(win, pid, def);
        if (Object.keys(topics).length) row.topics = topics;
      }
    }
    const flips = [];
    try {
      for (const f of TL && typeof TL.flipsFor === "function" ? TL.flipsFor(pid) || [] : []) {
        const k = String(f?.issueKey || "").trim().toLowerCase();
        if (!k) continue;
        let label = "";
        let basis = "";
        try { label = TL.flipStanceLabel(pid, k) || ""; } catch { label = ""; }
        try { basis = TL.flipBasisText(pid, k) || ""; } catch { basis = ""; }
        flips.push(basis ? [k, label, basis] : [k, label]);
      }
    } catch { /* no timeline for this person */ }
    if (flips.length) row.flips = flips;
    if (Object.keys(row).length) people[pid] = row;
  }
  // Overlay the live-profile figures. The offline corpus misses rows that only
  // exist in the live tables (governor orders, board approvals, later mappings)
  // and the promoted pipeline stance cards the profile loads from
  // /api/stated-positions. db/compass-wva-live-snapshot.json is produced by
  // scripts/snapshot-compass-wva-live.mjs from those same live inputs, so the
  // default-lens number Compass quotes is the number the profile prints.
  const livePath = path.join(ROOT, "db", "compass-wva-live-snapshot.json");
  if (fs.existsSync(livePath)) {
    const live = JSON.parse(fs.readFileSync(livePath, "utf8"));
    for (const [pid, liveRow] of Object.entries(live.people || {})) {
      if (!liveRow || typeof liveRow !== "object" || !liveRow.lenses) continue;
      people[pid] = liveRow;
    }
  }
  return {
    _comment: "Word vs Action scores Compass quotes, generated by scripts/gen-compass-wva-scores.mjs from the site's own scoring engine (PDXBranchFair.lensScores) over the committed record corpus. lenses: { lens: [pct, testedTopics] }; def: the lens the profile opens on (executives Bills Signed or Vetoed, legislators Focused bills); topics: per-topic actual match percentage on the default lens; flips: [issueKey, stated-position label with years, scoring basis]. Do not hand-edit.",
    lensLabels: {
    ...LENS_LABELS,
    governor: {
      bundled: "Bills Signed or Vetoed",
      all: "All Actions",
      gov_ordered: "Ordered",
      gov_board: "Board-approved",
      gov_signed_ordered: "Signed and Ordered",
      gov_signed_board: "Signed and Board-approved",
      gov_ordered_board: "Ordered and Board-approved",
    },
  },
    people,
  };
}

export function serialize(data) {
  return JSON.stringify(data) + "\n";
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const text = serialize(buildScores());
  if (process.argv.includes("--check")) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
    if (cur !== text) {
      console.error("db/compass-wva-scores.json is stale; run node scripts/gen-compass-wva-scores.mjs");
      process.exit(1);
    }
    console.log("db/compass-wva-scores.json is current");
  } else {
    fs.writeFileSync(OUT, text);
    console.log("wrote db/compass-wva-scores.json", text.length, "bytes");
  }
}
