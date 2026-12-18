#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-zero-stance-queue.mjs — shared prioritized zero-stance target manifest
// ─────────────────────────────────────────────────────────────────────────────
// Computes the deterministic, prioritized list of sitting lawmakers who have
// ZERO curated stance cards on PolitiDex:
//   1. Sitting U.S. House members with 0 curated stance cards (sorted by state,
//      then politician_id).
//   2. Sitting state legislators across the 11 live states with 0 curated
//      stance cards, ordered with priority states FIRST:
//        MT, ND, NM, SD, AZ, WY
//      followed by the remaining live states:
//        CO, ID, NE, NV, UT
//      (within each state, sorted by politician_id).
//
// Reads ONLY committed repo files (offline, deterministic, no timestamp):
//   · cmp-data.js                  (window.CMP_DATA)
//   · db/vr-member-map.json        (119th Congress sitting U.S. House roster)
//   · db/roster-seat-snapshot.json (current state-by-state seat holders)
//   · db/share-index.json          (personAliases)
//   · scripts/stance-bundle-files.mjs (the exact 18 stance chunks person.html loads)
//
// Writes db/zero-stance-queue.json — read by BOTH:
//   · netlify/lib/raw-ingest-core.mjs (Tier 0 zero-card priority in planRun)
//   · the daily PolitiDex coverage PR routine
//
//   node scripts/gen-zero-stance-queue.mjs           write db/zero-stance-queue.json
//   node scripts/gen-zero-stance-queue.mjs --check   exit 0 if current, 1 if stale
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { STANCE_FILES } from "./stance-bundle-files.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "db", "zero-stance-queue.json");

export const PRIORITY_STATES = ["MT", "ND", "NM", "SD", "AZ", "WY"];
export const REMAINING_LIVE_STATES = ["CO", "ID", "NE", "NV", "UT"];
export const LIVE_STATES = [...PRIORITY_STATES, ...REMAINING_LIVE_STATES];

export const STATE_SLUGS = {
  MT: "montana",
  ND: "north-dakota",
  NM: "new-mexico",
  SD: "south-dakota",
  AZ: "arizona",
  WY: "wyoming",
  CO: "colorado",
  ID: "idaho",
  NE: "nebraska",
  NV: "nevada",
  UT: "utah",
};

const NOT_SITTING_RE = /\b(?:candidate|former|nominee|elect)\b/i;
const STATE_LEG_OFFICE_RE = /\b(?:State (?:Representative|Senator|Assembly|House|Senate|Legislator)|Assembly ?Member|House of Delegates|UT House Speaker|Utah Senate President)\b/i;
const FEDERAL_OR_EXEC_RE = /\bU\.S\.|Governor|Attorney General|Secretary of State|Lieutenant Governor|Treasurer|Auditor|Superintendent|Commissioner\b/i;

function loadSandbox(files, root = ROOT) {
  const sandbox = { window: {}, document: {}, console: { log() {}, warn() {}, error() {} } };
  vm.createContext(sandbox);
  for (const f of files) {
    const p = join(root, f);
    if (!existsSync(p)) continue;
    vm.runInContext(readFileSync(p, "utf8"), sandbox, { filename: f });
  }
  return sandbox.window;
}

export function isSittingStateLegislatorOffice(office = "") {
  const o = String(office || "");
  if (!o || NOT_SITTING_RE.test(o) || FEDERAL_OR_EXEC_RE.test(o)) return false;
  return STATE_LEG_OFFICE_RE.test(o);
}

export function buildZeroStanceQueue({ root = ROOT } = {}) {
  const cmpWin = loadSandbox(["cmp-data.js"], root);
  const CMP = cmpWin.CMP_DATA || {};

  const stanceWin = loadSandbox(STANCE_FILES, root);
  const STANCES = stanceWin.ISSUE_STANCE_DATA || {};
  const STANCE_ALIASES = stanceWin.STANCE_ALIASES || {};

  const share = JSON.parse(readFileSync(join(root, "db", "share-index.json"), "utf8"));
  const personAliases = share.personAliases || {};
  const revAliases = {};
  for (const [k, v] of Object.entries(personAliases)) (revAliases[v] ||= []).push(k);

  function hasCuratedStance(pid) {
    const keys = [pid, STANCE_ALIASES[pid], personAliases[pid], ...(revAliases[pid] || [])].filter(Boolean);
    for (const k of keys) {
      if (Array.isArray(STANCES[k]) && STANCES[k].length > 0) return true;
    }
    return false;
  }

  // ── 1. Sitting U.S. House members with 0 curated stance cards ───────────────
  const mm = JSON.parse(readFileSync(join(root, "db", "vr-member-map.json"), "utf8"));
  const houseMap = new Map();
  for (const m of mm.members || []) {
    if (m.chamber !== "house" || m.serving119 !== true) continue;
    const pid = m.slug;
    const rec = CMP[pid];
    if (!rec) continue;
    const off = String(rec.office || "");
    if (rec.candidate || NOT_SITTING_RE.test(off)) continue;
    houseMap.set(pid, {
      politician_id: pid,
      name: rec.name || m.name || pid,
      state: m.state || rec.state || "",
      office: off || "U.S. Representative",
    });
  }
  for (const [pid, rec] of Object.entries(CMP)) {
    if (houseMap.has(pid)) continue;
    const off = String(rec.office || "");
    if (rec.candidate || NOT_SITTING_RE.test(off)) continue;
    if (/^U\.S\. Representative\b/i.test(off)) {
      houseMap.set(pid, {
        politician_id: pid,
        name: rec.name || pid,
        state: rec.state || "",
        office: off,
      });
    }
  }
  const house = [...houseMap.values()]
    .filter((r) => !hasCuratedStance(r.politician_id))
    .sort((a, b) => a.state.localeCompare(b.state) || a.politician_id.localeCompare(b.politician_id));

  // ── 2. Sitting state legislators across the 11 live states with 0 cards ───
  const snap = JSON.parse(readFileSync(join(root, "db", "roster-seat-snapshot.json"), "utf8"));
  const prioritySet = new Set(PRIORITY_STATES);
  const stateLegislators = [];
  const byState = {};
  const seen = new Set(house.map((r) => r.politician_id));

  for (const code of LIVE_STATES) {
    const slug = STATE_SLUGS[code];
    const members = snap[slug] || {};
    const rows = [];
    for (const [pid, info] of Object.entries(members)) {
      if (seen.has(pid)) continue;
      const off = String(info?.office || "");
      if (!isSittingStateLegislatorOffice(off)) continue;
      const rec = CMP[pid];
      if (rec?.candidate || (rec?.office && NOT_SITTING_RE.test(rec.office))) continue;
      if (hasCuratedStance(pid)) continue;
      seen.add(pid);
      rows.push({
        politician_id: pid,
        name: info?.name || rec?.name || pid,
        state: code,
        priority_state: prioritySet.has(code),
        office: off,
      });
    }
    rows.sort((a, b) => a.politician_id.localeCompare(b.politician_id));
    byState[code] = rows.length;
    stateLegislators.push(...rows);
  }

  const queue = [
    ...house.map((r) => r.politician_id),
    ...stateLegislators.map((r) => r.politician_id),
  ];

  const priorityStateCount = stateLegislators.filter((r) => r.priority_state).length;
  const remainingStateCount = stateLegislators.length - priorityStateCount;

  return {
    _generatedBy: "scripts/gen-zero-stance-queue.mjs",
    _note: "Prioritized zero-stance queue for sitting U.S. House members and sitting state legislators across the 11 live states (MT, ND, NM, SD, AZ, WY prioritized first). Shared by netlify/lib/raw-ingest-core.mjs (Tier 0 zero-card priority) and the daily PolitiDex coverage PR routine.",
    priority_states: PRIORITY_STATES,
    live_states: LIVE_STATES,
    summary: {
      total: queue.length,
      house: house.length,
      state_legislators: stateLegislators.length,
      priority_state_legislators: priorityStateCount,
      remaining_state_legislators: remainingStateCount,
      by_state: byState,
    },
    queue,
    house,
    state_legislators: stateLegislators,
  };
}

export function serialiseQueue(doc) {
  return JSON.stringify(doc, null, 2) + "\n";
}

function main(argv = process.argv.slice(2)) {
  const check = argv.includes("--check");
  const doc = buildZeroStanceQueue({ root: ROOT });
  const text = serialiseQueue(doc);
  if (check) {
    const cur = existsSync(OUT) ? readFileSync(OUT, "utf8") : null;
    if (cur === text) {
      console.log(`zero-stance-queue: current (${doc.summary.total} total: ${doc.summary.house} House, ${doc.summary.state_legislators} state legislators across ${LIVE_STATES.length} live states)`);
      process.exit(0);
    }
    console.error(`zero-stance-queue: STALE (${OUT}) — run node scripts/gen-zero-stance-queue.mjs`);
    process.exit(1);
  }
  writeFileSync(OUT, text, "utf8");
  console.log(`zero-stance-queue: wrote ${OUT} (${doc.summary.total} total: ${doc.summary.house} House, ${doc.summary.state_legislators} state legislators — priority 6: ${doc.summary.priority_state_legislators}, remaining 5: ${doc.summary.remaining_state_legislators})`);
}

if (process.argv[1] && join(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
