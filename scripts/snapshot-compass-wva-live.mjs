#!/usr/bin/env node
// Snapshot the Word vs Action lens figures a live profile prints, using the
// same two inputs the profile loads:
//   GET https://politidex.fyi/api/stated-positions
//   GET https://politidex.fyi/api/voting-record/member/<pid>?pageSize=2000
// Output: db/compass-wva-live-snapshot.json, read offline by gen-compass-wva-scores.mjs.
//   PDX_ORIGIN=https://... node scripts/snapshot-compass-wva-live.mjs
//   PDX_ORIGIN=https://... node scripts/snapshot-compass-wva-live.mjs --only trump,cox
// --only refreshes the named people and keeps every other person's existing row.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "db", "compass-wva-live-snapshot.json");
const ORIGIN = process.env.PDX_ORIGIN || "https://deploy-preview-2042--politidex-org.netlify.app";
const ENGINE_FILES = [
  "cmp-data.js", "issue-map.js", "formal-index.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", ...Array.from({ length: 15 }, (_, i) => "state-senate-stances-w" + (i + 2) + ".js"),
  "stance-helpers.js", "alignment-tool.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js", "exec-record.js",
  "exec-record-ui.js", "stance-timeline.js", "consistency.js", "voting-record.js", "word-action.js", "wva-branch-fair.js",
  "publication-floor.js",
];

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

async function getJson(url) {
  let last = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      if (!res.ok) throw new Error(url + " " + res.status);
      return await res.json();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  throw last;
}

async function memberItems(pid) {
  const items = [];
  let page = 1;
  for (;;) {
    const vr = await getJson(ORIGIN + "/api/voting-record/member/" + encodeURIComponent(pid) + "?pageSize=2000&page=" + page);
    items.push(...(vr.items || []));
    if (!vr.hasMore) break;
    page += 1;
    if (page > 20) break;
  }
  return items;
}

const win = makeSandbox();
const ctx = vm.createContext(win);
for (const f of ENGINE_FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
win.PROFILES = win.CMP_DATA;
const sp = await getJson(ORIGIN + "/api/stated-positions");
if (win.PDXPipelineStances && typeof win.PDXPipelineStances.ingest === "function") win.PDXPipelineStances.ingest(sp);

const share = JSON.parse(fs.readFileSync(path.join(ROOT, "db", "share-index.json"), "utf8"));
const existing = JSON.parse(fs.readFileSync(path.join(ROOT, "db", "compass-wva-scores.json"), "utf8"));
const allPids = [...new Set([...Object.keys(existing.people || {}), "cox", "trump", "gavin_newsom", "ron_desantis", "lee", "massie", "chip_roy", "aoc", "candice_pierucci"])]
  .filter((pid) => /^[a-z0-9_]{1,80}$/.test(pid))
  .sort();

const onlyIdx = process.argv.indexOf("--only");
const only = onlyIdx >= 0 ? String(process.argv[onlyIdx + 1] || "").split(",").map((x) => x.trim()).filter(Boolean) : null;
if (only && (!only.length || only.some((pid) => !/^[a-z0-9_]{1,80}$/.test(pid)))) {
  console.error("--only needs a comma-separated list of politician ids");
  process.exit(1);
}
const pids = only ? [...new Set(only)].sort() : allPids;

const BF = win.PDXBranchFair;
const VR = win.PDXVotingRecord;
const TL = win.PDXStanceTimeline;
const people = {};
let done = 0;
let failed = 0;

async function one(pid) {
  let items = [];
  try { items = await memberItems(pid); }
  catch (e) { failed++; return; }
  try { VR.noteMember(pid, items); } catch { /* one member */ }
  let ls = null, counts = null;
  try { ls = BF.lensScores(pid); } catch { ls = null; }
  try { counts = VR.billFocusCounts(pid); } catch { counts = null; }
  const row = {};
  const exec = !!(ls && ls.executive);
  const gov = !!(VR.usesGovernorLenses && VR.usesGovernorLenses(pid));
  if (ls) {
    const lenses = {};
    const keys = gov
      ? ["bundled", "all", "gov_ordered", "gov_board", "gov_signed_ordered", "gov_signed_board", "gov_ordered_board"]
      : exec ? ["bundled", "all"] : ["focused", "all", "bundled"];
    for (const l of keys) {
      const e = ls[l];
      if (e && typeof e.pct === "number" && Number.isFinite(e.pct)) lenses[l] = [Math.round(e.pct), e.slotCount || 0];
    }
    if (Object.keys(lenses).length) {
      let def;
      if (exec) def = lenses.bundled && (!counts || counts.bundled > 0) ? "bundled" : "all";
      else def = lenses.focused && (!counts || counts.focused > 0) ? "focused" : "all";
      if (!lenses[def]) def = lenses.all ? "all" : Object.keys(lenses)[0];
      row.lenses = lenses;
      row.def = def;
      if (exec) row.exec = 1;
      if (gov) row.gov = 1;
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
  } catch {}
  if (flips.length) row.flips = flips;
  if (Object.keys(row).length) people[pid] = row;
  done++;
  if (done % 50 === 0) console.log("scored", done, "failed", failed);
}

const queue = pids.slice();
async function worker() {
  while (queue.length) {
    const pid = queue.shift();
    await one(pid);
  }
}
await worker();

if (only && failed) {
  console.error("snapshot not written: a requested person could not be refreshed");
  process.exit(1);
}
const previous = only && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : null;
const now = new Date().toISOString();
const out = {
  _comment: "Live-profile Word vs Action lens figures, computed by scripts/snapshot-compass-wva-live.mjs with the same engine and the same two live inputs the profile loads (GET /api/stated-positions and GET /api/voting-record/member/<pid>). scripts/gen-compass-wva-scores.mjs overlays these rows so Compass quotes the number the profile shows. Do not hand-edit.",
  fetchedAt: previous ? previous.fetchedAt : now,
  origin: previous ? previous.origin : ORIGIN,
  ...(previous && previous.partialRefreshes ? { partialRefreshes: previous.partialRefreshes } : {}),
  people: previous ? { ...previous.people, ...people } : people,
};
if (previous) {
  out.partialRefreshes = { ...(previous.partialRefreshes || {}), [now]: { origin: ORIGIN, people: pids } };
}
fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
console.log("wrote", OUT, "people", Object.keys(people).length, "fetched", done, "failed", failed);
console.log("cox", JSON.stringify(people.cox));
