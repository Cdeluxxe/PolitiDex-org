#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// PolitiDex — FEDERAL FORMAL PATTERN INDEX, MEASURED (read-only)
// ─────────────────────────────────────────────────────────────────────────────
// THE QUESTION, ASKED OF THE FEDERAL LANE THIS TIME. scripts/vr-utah-fpi.mjs
// answers "how many members hold nothing, hold material the engine will not
// characterise, and hold a record that reads" for the Utah state lane, off the
// shipped seeds. The federal lane's record does not live in a seed — it lives in
// the database behind /api/voting-record — so the same triple could not be
// quoted for a federal wave without a harness that reads there. This is that
// harness, and it is a deliberate transcript of the Utah one: same three bands,
// same derivation, same refusal to define a threshold of its own.
//
//   node scripts/vr-federal-fpi.mjs                      # Utah federal set
//   node scripts/vr-federal-fpi.mjs --set touched        # every pid the seed moves
//   node scripts/vr-federal-fpi.mjs --set all            # every pid in the corpus
//   node scripts/vr-federal-fpi.mjs --member lee         # one member, both reads
//   node scripts/vr-federal-fpi.mjs --member lee --rows  # one member, every issue row, before/after
//   node scripts/vr-federal-fpi.mjs --json               # machine-readable
//   node scripts/vr-federal-fpi.mjs --drift              # per-issue tier changes
//   node scripts/vr-federal-fpi.mjs --set all --chambers # PRIMARY by chamber + Senate unread
//   node scripts/vr-federal-fpi.mjs --set all --band     # the promotable band: 0-primary keys by judged depth
//   node scripts/vr-federal-fpi.mjs --set all --reach    # reachable unread: what a NEW primary could convert
//
// "AFTER" INCLUDES ROWS THE DATABASE DOES NOT HOLD YET. The wave's migration is
// applied by the platform at build, and the build cannot be run from here, so the
// after column is produced by projecting BOTH seeds in memory: the vote seed's
// measures, roll calls and member votes, then the mapping seed's issue rows on
// top. See voteOverlay() for why a mapping overlay alone would have reported no
// change at all, and for the guards that keep the projection from doubling a roll
// the database already holds.
//
// BEFORE AND AFTER, WITHOUT APPLYING ANYTHING. "before" is the mapping set the
// database holds right now. "after" is that set OVERLAID with the selected waves'
// mapping seeds (see WAVES) in memory only. Nothing is written:
// this script opens the database with plain SELECTs, and the seed becomes real
// when its migration is applied by the platform, not when this runs. That is
// what makes the table quotable before the deploy rather than after it. A mapping
// seed may also RETRACT a live row; see overlay() for how a removal is projected.
//
// THE DERIVATION IS NOT REIMPLEMENTED HERE. consistency.js is loaded through the
// node:vm sandbox the test suite boots and PDXConsistency.formalPatternIndex is
// CALLED, on item objects shaped exactly the way netlify/lib/vr-pack.ts shapes a
// /api/voting-record response. No floor, bar, tier or weight is read out of a
// comment and no threshold is redefined:
//
//   empty     — the member holds no issue row at all. Nothing formal on file
//               that carries a reviewed mapping.
//   thin      — rows on file, none of them characterised. The engine declines to
//               name a direction on every issue this member touches.
//   readable  — at least one issue the engine will characterise, one way or both.
//
// Requires NETLIFY_DB_URL. READ-ONLY: no INSERT, no UPDATE, no file written.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import pg from "pg";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const J = (f) => JSON.parse(f.startsWith("/") ? readFileSync(f, "utf8") : R(f));
// ── WHICH WAVES ARE PROJECTED ────────────────────────────────────────────────
// One entry per federal wave, in the order its migration applies. Each wave is a
// mapping seed (issue rows, and any row it RETRACTS) plus a vote seed (measures,
// roll calls, member votes). A wave whose migration the platform has already
// applied is harmless to leave selected: the overlays skip a roll the database
// already holds by its unique tuple and skip an issue row already on file, so a
// run made after the deploy reports the same numbers as one made before it.
//
// `--waves` narrows the projection, which is how the before/after pair for a NEW
// wave is produced without applying anything:
//
//   node scripts/vr-federal-fpi.mjs --set utah --waves f1        # the record as deployed
//   node scripts/vr-federal-fpi.mjs --set utah --waves f1,f2     # with F2's rows projected
const WAVES = {
  f1: { mapping: "db/vr-federal-mapping-seed-f1.json", votes: "db/vr-federal-depth-vote-seed.json" },
  f2: { mapping: "db/vr-federal-mapping-seed-f2.json", votes: "db/vr-federal-wave-f2-vote-seed.json" },
  f3: { mapping: "db/vr-federal-mapping-seed-f3.json", votes: "db/vr-federal-wave-f3-vote-seed.json" },
  f4: { mapping: "db/vr-federal-mapping-seed-f4.json", votes: "db/vr-federal-wave-f4-vote-seed.json" },
  f5: { mapping: "db/vr-federal-mapping-seed-f5.json", votes: "db/vr-federal-wave-f5-vote-seed.json" },
  f6: { mapping: "db/vr-federal-mapping-seed-f6.json", votes: "db/vr-federal-wave-f6-vote-seed.json" },
  f7: { mapping: "db/vr-federal-mapping-seed-f7.json", votes: "db/vr-federal-wave-f7-vote-seed.json" },
  // F8 and F9 are absent on purpose: F8 shipped an ATTRIBUTION seed (member votes onto
  // rolls the database already held, no measure and no mapping) and F9's rows are in its
  // migration, so neither has anything for these two overlays to project. F10 is here
  // because it carries a mapping seed whose row count the harness has to be able to read
  // — even when, as this wave, that count is zero.
  f10: { mapping: "db/vr-federal-mapping-seed-f10.json", votes: "db/vr-federal-wave-f10-vote-seed.json" },
  // F11 is the mirror of F10. F10 carried a mapping seed and no vote seed because it
  // admitted nothing; F11 carries both, and its vote seed is the smaller half of the
  // wave by row count and the larger half by consequence: one House passage roll on a
  // measure F9 had already curated and left actless. Its mapping seed writes ONE row
  // and RETRACTS two, so the overlay's `added`, `retracted` and `skipped` counters all
  // move here and the before/after table is the wave's own cost disclosure.
  f11: { mapping: "db/vr-federal-mapping-seed-f11.json", votes: "db/vr-federal-wave-f11-vote-seed.json" },
};

const FILES = [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js", "exec-record.js",
  "exec-record-ui.js", "consistency.js", "voting-record.js", "word-action.js",
  "profile-spine.js", "profiles-full.js",
];
const SRC = FILES.map((f) => [f, R(f)]);
function boot() {
  const win = makeSandbox();
  const sandbox = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const [f, src] of SRC) vm.runInContext(src, sandbox, { filename: f });
  win.PROFILES = win.CMP_DATA;
  return win;
}

const AS_JSON = process.argv.includes("--json");
const argOf = (n) => { const i = process.argv.indexOf(`--${n}`); return i !== -1 ? process.argv[i + 1] || "" : ""; };
const ONE = argOf("member");
const SET = argOf("set") || "utah";
const WAVE_KEYS = (argOf("waves") || Object.keys(WAVES).join(",")).split(",").map((w) => w.trim()).filter(Boolean);
for (const w of WAVE_KEYS) if (!WAVES[w]) throw new Error(`unknown wave '${w}' — known waves: ${Object.keys(WAVES).join(", ")}`);
// Only files that exist are projected, so a wave whose seeds have been retired
// degrades to "nothing to add" rather than crashing a measurement run.
// ── ONE SEED SWAPPED FOR ANOTHER, WITHOUT TOUCHING THE TREE ─────────────────
// `--seed-override f11=/tmp/f11-minus-one-row.json` projects a DIFFERENT mapping
// seed in a wave's slot for the duration of one run. It exists for one specific
// job: a wave test's MUTATION clause — "drop one admitted mapping and the members
// who gained a read on that key must return to empty" — which has to be answered
// against the real engine and the real corpus, on a seed that is one row lighter.
//
// The alternative is what scripts/test-vr-federal-wave-f8.mjs does for its identity
// walls: rewrite the shipped file on disk, run, and restore it in a finally. That is
// the exact pattern runbook rule 47 exists because of — every twin-boot suite in this
// tree reads the working copy FROM DISK, so any audit booting inside that window sees
// a mutated tree and blames the record for a fault three processes away. A flag that
// swaps a path in memory cannot do that to a sibling, and the override is REPORTED in
// the header of every mode so a run made under one can never be mistaken for a
// measurement of the shipped seed.
const SEED_OVERRIDES = new Map();
for (let i = 0; i < process.argv.length; i++) {
  if (process.argv[i] !== "--seed-override") continue;
  const spec = process.argv[i + 1] || "";
  const at = spec.indexOf("=");
  if (at <= 0) throw new Error(`--seed-override wants <wave>=<path>, got '${spec}'`);
  const w = spec.slice(0, at).trim(), p = spec.slice(at + 1).trim();
  if (!WAVES[w]) throw new Error(`--seed-override names unknown wave '${w}'`);
  if (!existsSync(p)) throw new Error(`--seed-override path does not exist: ${p}`);
  SEED_OVERRIDES.set(w, p);
}
const mappingOf = (w) => SEED_OVERRIDES.get(w) || WAVES[w].mapping;
const SEED_FILES = WAVE_KEYS.map(mappingOf).filter((f) => existsSync(f.startsWith("/") ? f : join(ROOT, f)));
const VOTE_SEED_FILES = WAVE_KEYS.map((w) => WAVES[w].votes).filter((f) => existsSync(join(ROOT, f)));
if (SEED_OVERRIDES.size) {
  // Loud, on stderr, every mode, before any number. A number produced under an
  // override is not a measurement of the shipped seed and must never be quoted as one.
  for (const [w, p] of SEED_OVERRIDES) console.error(`  ⚠ SEED OVERRIDE — wave ${w} projected from ${p} instead of ${WAVES[w].mapping}. This run does not measure the shipped seed.`);
}

// ── THE DENOMINATOR ─────────────────────────────────────────────────────────
// "empty" is a count of PEOPLE, so it needs a roster, and the roster cannot be
// "whoever turned up with a vote" — that definition can never report an empty
// member, which is the population the number exists to disclose. Same two-list
// union the Utah harness uses, with the federal equivalents of each list:
//   • every slug in the reviewed federal member map (db/vr-member-map.json)
//     whose annotated state is UT — the set the bioguide→roster pass resolved,
//     which is why maloy and owens are in the table even though CMP_DATA files
//     them under a bare "District 2"/"District 4" state string; and
//   • every CMP_DATA profile whose office names a federal seat and whose office
//     or state names Utah, which catches a former member ("Former U.S. Rep")
//     whose bioguide never entered the map.
// Nobody is added or removed here to make a number move.
const FED_OFFICE = /U\.?S\.?\s*(Senator|Representative|Rep\b|House|Senate)/i;
function utahFederal(win) {
  const out = new Set();
  const mm = J("db/vr-member-map.json");
  for (const v of Object.values(mm.members || {})) {
    if (v && v.slug && String(v.state || "").toUpperCase() === "UT") out.add(v.slug);
  }
  const D = win.CMP_DATA || {};
  for (const pid of Object.keys(D)) {
    const d = D[pid] || {};
    const o = String(d.office || ""), s = String(d.state || "");
    if (FED_OFFICE.test(o) && /\bUtah\b|\bUT\b/i.test(`${o} ${s}`)) out.add(pid);
  }
  // A candidate for a federal seat is not a member of the delegation and holds no
  // roll call by definition; counting one as "empty" would report a hole that is
  // not a hole. They are excluded by office, not by name.
  for (const pid of [...out]) {
    const o = String((D[pid] || {}).office || "");
    if (/Candidate/i.test(o)) out.delete(pid);
  }
  return out;
}

// ── the lane, read from the database ────────────────────────────────────────
// The SELECTs and the item shape are a transcript of netlify/lib/vr-pack.ts's
// buildMemberPack: same joins, same verifiability guard (an unsourced roll call
// is never emitted), same procedural/inversion flags. A shape that drifted from
// the pack would measure a record no reader ever sees.
const PROCEDURAL_TYPES = new Set(["procedural", "motion"]);
function yeaBlocksMeasure(question) {
  const q = String(question || "").toLowerCase();
  return q.indexOf("recommit") !== -1 || q.indexOf("to commit") !== -1 || q.indexOf("to table") !== -1 || q.indexOf("on the point of order s.j.res. 98") !== -1;
}

async function readLane(pids) {
  const client = new pg.Client({ connectionString: process.env.NETLIFY_DB_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const q = async (s, p) => (await client.query(s, p)).rows;
  const votes = await q(`
    select mv.politician_id pid, mv.position, mv.is_party,
           m.id measure_id, m.measure_type, m.number, m.title, m.parent_id, m.status,
           rc.id rollcall_id, rc.chamber, rc.congress, rc.session, rc.roll_number,
           rc.vote_date, rc.question, rc.action_type, rc.result,
           rc.source_url, rc.source_label
      from vr_member_votes mv
      join vr_rollcalls rc on rc.id = mv.rollcall_id
      join vr_measures m on m.id = rc.measure_id
     where mv.politician_id = any($1)
     order by rc.vote_date desc`, [pids]);
  const pos = await q(`
    select p.politician_id pid, p.action_type, p.supports, p.acted_at, p.source_url,
           m.id measure_id, m.measure_type, m.number, m.title, m.parent_id, m.status,
           m.chamber, m.source_label
      from vr_positions p
      join vr_measures m on m.id = p.measure_id
     where p.politician_id = any($1)`, [pids]);
  const issues = await q(`select measure_id, issue_key, weight, is_primary, support_meaning, rationale from vr_measure_issues`);
  const measures = await q(`select id, congress, chamber, measure_type, number, title, status from vr_measures`);
  await client.end();
  return { votes, pos, issues, measures };
}

// ── THE VOTE OVERLAY ────────────────────────────────────────────────────────
// A MAPPING OVERLAY ALONE CANNOT MEASURE THIS WAVE. The mapping seed's rows hang
// off measures, and three of wave F1's four measures do not exist in the database
// yet — their migration is applied by the platform at build, and the build cannot
// be run from here. Without this, overlay() correctly ignores every row it cannot
// attach and the "after" column reads identical to "before": not a finding, an
// artefact of the read order.
//
// So the vote seed is projected too, in memory and read-only: the measures it
// creates, the roll calls it publishes and the member votes it attributes, shaped
// exactly the way readLane() shapes the same rows out of Postgres. Synthetic
// measure ids are NEGATIVE, so they cannot collide with a serial the database
// issued, and a roll the database ALREADY holds is skipped by (chamber, congress,
// session, roll_number) — the tuple vr_rollcalls is unique on — so an already-live
// roll's real rows are never doubled by their own seed copy.
//
// This is a projection of what the migrations write, not a substitute for them. The
// numbers it produces are honest about one thing only: what the record WILL read
// like once the selected waves' migrations are applied —
// 20261009000000_vr_federal_formal_depth_f1.sql for f1 and
// 20261011000000_vr_federal_wave_f2.sql for f2.
function voteOverlay(lane, pids) {
  if (!VOTE_SEED_FILES.length) return { lane, addedRolls: 0, addedVotes: 0, addedMeasures: 0, skippedRolls: 0 };
  // Waves are projected in order, so a later wave that attributes a roll an
  // earlier wave already published sees it as live and skips it, exactly as it
  // would after both migrations had applied.
  const seed = { votes: VOTE_SEED_FILES.flatMap((f) => J(f).votes || []) };
  const want = new Set(pids);
  const liveRoll = new Set(lane.votes.map((v) => `${v.chamber}|${v.congress}|${v.session}|${v.roll_number}`));
  const byNumber = new Map();
  for (const m of lane.measures) byNumber.set(`${m.congress}|${String(m.number).trim().toLowerCase()}`, m);
  const measures = lane.measures.slice();
  const votes = lane.votes.slice();
  let nextId = -1;
  const addedMeasures = new Map();
  let addedRolls = 0, addedVotes = 0, skippedRolls = 0;
  const resolve = (m) => {
    const k = `${m.congress}|${String(m.number).trim().toLowerCase()}`;
    const live = byNumber.get(k);
    if (live) return live;
    if (addedMeasures.has(k)) return addedMeasures.get(k);
    const c = m.create || {};   // F2-style explicit creation block; F1 seeds carry the fields flat
    const row = { id: nextId--, congress: m.congress, chamber: m.chamber, measure_type: m.measureType,
      number: m.number, title: c.title || m.title || m.number, status: c.status || "pending",
      parent_id: null, synthetic: true };
    addedMeasures.set(k, row);
    measures.push(row);
    return row;
  };
  for (const v of seed.votes || []) {
    const rk = `${v.chamber}|${v.congress}|${v.session}|${v.rollNumber}`;
    if (liveRoll.has(rk)) { skippedRolls++; continue; }   // already in the database, or already projected
    liveRoll.add(rk);
    const m = resolve(v.measure);
    // parent_id, resolved only if the parent is itself in the corpus. An amendment
    // whose parent cannot be found is filed with a null parent here rather than a
    // guessed one; the migration RAISES on the same condition rather than filing it.
    if (m.synthetic && v.measure.parent) {
      const p = byNumber.get(`${v.measure.parent.congress}|${String(v.measure.parent.number).trim().toLowerCase()}`);
      if (p) m.parent_id = p.id;
    }
    addedRolls++;
    const rcId = nextId--;
    for (const mv of v.memberVotes || []) {
      if (!want.has(mv.politicianId)) continue;
      addedVotes++;
      votes.push({ pid: mv.politicianId, position: mv.position, is_party: mv.isParty,
        measure_id: m.id, measure_type: m.measureType, number: m.number, title: m.title,
        parent_id: m.parent_id ?? null, status: m.status,
        rollcall_id: rcId, chamber: v.chamber, congress: v.congress, session: v.session,
        roll_number: v.rollNumber, vote_date: v.voteDate, question: v.question,
        action_type: v.actionType, result: v.result,
        source_url: v.sourceUrl, source_label: v.sourceLabel });
    }
  }
  votes.sort((a, b) => String(b.vote_date || "").localeCompare(String(a.vote_date || "")));
  return { lane: { ...lane, votes, measures }, addedRolls, addedVotes,
    addedMeasures: addedMeasures.size, skippedRolls };
}

// The overlay. A seed row names a measure by (congress, number) — the pair the
// runbook treats as a measure's identity — and carries the four judgements the
// drafting bench refuses to make. Rows still carrying UNDECIDED are IGNORED by
// the overlay rather than counted as mappings: an unanswered draft must not move
// a published number.
function overlay(issues, measures) {
  if (!SEED_FILES.length) return { rows: issues.slice(), added: 0, skipped: 0, retracted: 0 };
  const seeds = SEED_FILES.map(J);
  const seed = { measures: seeds.flatMap((x) => x.measures || []), retractions: seeds.flatMap((x) => x.retractions || []),
                 promotes: seeds.flatMap((x) => x.promotes || []) };
  const byKey = new Map();
  for (const m of measures) byKey.set(`${m.congress}|${String(m.number).trim().toLowerCase()}`, m.id);
  const rows = issues.slice();
  // ALREADY LIVE IS NOT ADDED AGAIN. Once the wave's migration is applied the
  // seed's rows exist in vr_measure_issues, and pushing them a second time would
  // count one mapping twice — inflating the row totals in a run made AFTER the
  // deploy. A row already on file for the same (measure, key) is left alone: the
  // live rationale is the first writer's (runbook rule 21), and this harness
  // writes nothing anyway.
  const live = new Set(issues.map((r) => `${r.measure_id}|${r.issue_key}`));
  let added = 0, skipped = 0;
  for (const m of seed.measures || []) {
    const mid = byKey.get(`${m.congress}|${String(m.number).trim().toLowerCase()}`);
    if (!mid) { skipped++; continue; }
    for (const i of m.issues || []) {
      if (!i || i.decision === "UNDECIDED" || !i.supportMeaning) { skipped++; continue; }
      if (live.has(`${mid}|${i.issueKey}`)) { skipped++; continue; }
      rows.push({ measure_id: mid, issue_key: i.issueKey, weight: i.weight,
        is_primary: !!i.isPrimary, support_meaning: i.supportMeaning, rationale: i.rationale || null });
      added++;
    }
  }
  // PROMOTES. The third thing a wave can do to a mapping, and the one this overlay
  // could not project until F4 needed it: change the LANE of a row that is already
  // live. F4 wrote this comment when `is_primary` still had a consumer — the primary
  // wall at _RD_MIN_PRIMARY — and it is now WRONG, so it is corrected here rather
  // than left to mislead the next curator: BOTH consumers of that wall have since
  // been removed from stance-helpers.js, the constant is read on two lines and both
  // only word the pkgNote disclosure sentence, and test-characterise-every-act.mjs
  // carries the brief forbidding its restoration. A promote therefore changes the
  // LABEL on a row and no tier, read, direction or floor — which is exactly why the
  // F10 census could measure every promotable act in the corpus at +0/-0 and why
  // --reach had to be written to answer the question --band structurally cannot.
  // The projection stays because a wave still has to be able to SAY it promoted a
  // row, and because the loop above would skip the row as "already live" and report
  // no change at all.
  // Matched on the same (congress, number, issue_key) identity the migration's UPDATE
  // uses, and FAIL-CLOSED on the pre-state: a promote whose `from` block does not
  // describe the row on file is COUNTED as a mismatch and not applied, because a seed
  // that has drifted from the corpus must not silently rewrite a different row than
  // the one its argument was written about. A promote already applied (the row is
  // already primary) is counted separately — that is the expected steady state after
  // the migration lands, exactly like retractionsAlreadyGone.
  let promoted = 0, promotesAlreadyDone = 0, promoteMismatch = 0;
  for (const pr of seed.promotes || []) {
    const mid = byKey.get(`${pr.congress}|${String(pr.number).trim().toLowerCase()}`);
    const at = mid == null ? -1 : rows.findIndex((x) => x.measure_id === mid && x.issue_key === pr.issueKey);
    if (at === -1) { promoteMismatch++; continue; }
    const row = rows[at], f = pr.from || {};
    if (row.is_primary) { promotesAlreadyDone++; continue; }
    if ((f.weight != null && Number(row.weight) !== Number(f.weight))
      || (f.supportMeaning && row.support_meaning !== f.supportMeaning)) { promoteMismatch++; continue; }
    const t = pr.to || {};
    rows[at] = { ...row, is_primary: t.isPrimary !== false,
      weight: t.weight != null ? t.weight : row.weight,
      support_meaning: t.supportMeaning || row.support_meaning,
      rationale: pr.rationale || row.rationale };
    promoted++;
  }
  // RETRACTIONS. A wave may also REMOVE a live row — the mirror of adding one, and
  // the only way the after column can honestly show a mapping going away. Runbook
  // rule 21 governs: the live rationale is the first writer's, so a retraction has
  // to carry its own argument in the seed, and rule 32 is why they exist at all —
  // when a key's scope note narrows, a mapping left behind keeps publishing.
  // Projected here so the FPI table shows what the DELETE costs before the deploy,
  // and matched on the same (congress, number, issue_key) identity the migration
  // uses. A retraction that matches nothing is COUNTED, not silently dropped: after
  // the migration applies there is nothing left to remove, which is the expected
  // steady state and must not read as a projection failure.
  let retracted = 0, retractionsAlreadyGone = 0;
  for (const r of seed.retractions || []) {
    const mid = byKey.get(`${r.congress}|${String(r.number).trim().toLowerCase()}`);
    const at = mid == null ? -1 : rows.findIndex((x) => x.measure_id === mid && x.issue_key === r.issueKey);
    if (at === -1) { retractionsAlreadyGone++; continue; }
    rows.splice(at, 1);
    retracted++;
  }
  return { rows, added, skipped, retracted, retractionsAlreadyGone,
           promoted, promotesAlreadyDone, promoteMismatch };
}

function itemsFor(lane, issueRows) {
  const byMeasure = new Map();
  for (const r of issueRows) {
    const l = byMeasure.get(r.measure_id) || [];
    l.push({ issueKey: r.issue_key, weight: Number(r.weight), isPrimary: !!r.is_primary,
      supportMeaning: r.support_meaning, rationale: r.rationale || null });
    byMeasure.set(r.measure_id, l);
  }
  for (const l of byMeasure.values()) l.sort((a, b) => String(a.issueKey).localeCompare(String(b.issueKey)) || String(a.supportMeaning).localeCompare(String(b.supportMeaning)));
  const byMember = new Map();
  const push = (pid, it) => { const l = byMember.get(pid) || []; l.push(it); byMember.set(pid, l); };
  const stats = { votes: 0, positions: 0 };
  for (const v of lane.votes) {
    if (!v.source_url) continue;                            // verifiability guard
    stats.votes++;
    push(v.pid, {
      kind: "vote", measureId: v.measure_id, measureType: v.measure_type, number: v.number,
      title: v.title, chamber: v.chamber, status: v.status,
      date: v.vote_date ? new Date(v.vote_date).toISOString() : null,
      action: v.question, actionType: v.action_type, position: v.position, result: v.result,
      isParty: v.is_party, supports: null,
      isProcedural: PROCEDURAL_TYPES.has(v.action_type),
      advanceInverted: yeaBlocksMeasure(v.question),
      isAmendment: v.measure_type === "amendment", parentMeasureId: v.parent_id ?? null,
      rollcallId: v.rollcall_id, congress: v.congress ?? null, session: v.session ?? null,
      rollNumber: v.roll_number ?? null, issues: byMeasure.get(v.measure_id) || [],
      source: { url: v.source_url, label: v.source_label },
    });
  }
  for (const p of lane.pos) {
    if (!p.source_url) continue;
    stats.positions++;
    push(p.pid, {
      kind: "position", measureId: p.measure_id, measureType: p.measure_type, number: p.number,
      title: p.title, chamber: p.chamber, status: p.status,
      date: p.acted_at ? new Date(p.acted_at).toISOString() : null,
      action: p.action_type, actionType: p.action_type, position: p.action_type, result: null,
      isParty: null, supports: p.supports, isProcedural: false, advanceInverted: false,
      isAmendment: p.measure_type === "amendment", parentMeasureId: p.parent_id ?? null,
      rollcallId: null, congress: null, session: null, rollNumber: null,
      issues: byMeasure.get(p.measure_id) || [],
      source: { url: p.source_url, label: p.source_label ?? null },
    });
  }
  for (const l of byMember.values()) l.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  return { byMember, stats };
}

function measure(win, lane, ROSTER) {
  const FPI = win.PDXConsistency.formalPatternIndex;
  const out = { empty: 0, thin: 0, readable: 0, members: 0, withRecord: 0,
    rows: 0, strongN: 0, splitN: 0, thinN: 0, per: new Map() };
  for (const pid of [...ROSTER].sort()) {
    const items = lane.byMember.get(pid) || [];
    out.members++;
    if (!items.length) { out.empty++; out.per.set(pid, { band: "empty", issues: 0, strongN: 0, splitN: 0, thinN: 0, characterised: 0, acts: 0 }); continue; }
    out.withRecord++;
    win.PDXVotingRecord.noteMember(pid, JSON.parse(JSON.stringify(items)));
    const sh = FPI.shape(pid) || { issues: 0, characterised: 0, strongN: 0, splitN: 0, thinN: 0 };
    const band = !sh.issues ? "empty" : sh.characterised ? "readable" : "thin";
    out[band]++;
    out.rows += sh.issues; out.strongN += sh.strongN; out.splitN += sh.splitN; out.thinN += sh.thinN;
    out.per.set(pid, { band, issues: sh.issues, strongN: sh.strongN, splitN: sh.splitN,
      thinN: sh.thinN, characterised: sh.characterised, acts: items.length });
  }
  return out;
}

// ── run ─────────────────────────────────────────────────────────────────────
const winB = boot(), winA = boot();
const UT = utahFederal(winB);

// The pid set the table is over. `touched` is computed from the seed rather than
// listed by hand, so it cannot fall out of step with what the wave maps.
async function resolveSet() {
  if (SET === "utah") return [...UT];
  const client = new pg.Client({ connectionString: process.env.NETLIFY_DB_URL, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const all = (await client.query(`select distinct politician_id from vr_member_votes`)).rows.map((r) => r.politician_id);
  if (SET === "all") { await client.end(); return all; }
  const pairs = SEED_FILES.flatMap((f) => {
    const x = J(f);
    return [...(x.measures || []), ...(x.retractions || [])].map((m) => [m.congress, String(m.number).trim()]);
  });
  const touched = new Set(UT);
  // Every member the selected waves ATTRIBUTE, not only the ones the database
  // already holds. Most of a wave's measures are not in the corpus yet, so a
  // database-only definition of "touched" would silently shrink to the Utah set
  // plus whoever voted on the already-live rolls — and would report a national
  // pass as a Utah-sized one.
  for (const f of VOTE_SEED_FILES) {
    for (const v of J(f).votes || []) {
      for (const mv of v.memberVotes || []) touched.add(mv.politicianId);
    }
  }
  for (const [congress, number] of pairs) {
    const rows = (await client.query(`
      select distinct mv.politician_id pid from vr_member_votes mv
        join vr_rollcalls rc on rc.id = mv.rollcall_id
        join vr_measures m on m.id = rc.measure_id
       where m.congress = $1 and lower(trim(m.number)) = lower($2)`, [congress, number])).rows;
    for (const r of rows) touched.add(r.pid);
  }
  await client.end();
  return [...touched];
}

const PIDS = await resolveSet();
const lane = await readLane([...new Set([...PIDS, ...UT])]);
// "before" is the database as it stands. "after" is the database PLUS the wave's
// unapplied rows, projected in memory — the vote seed first, so the mapping seed
// has measures to attach to.
const V = voteOverlay(lane, [...new Set([...PIDS, ...UT])]);
const O = overlay(V.lane.issues, V.lane.measures);
const before = itemsFor(lane, lane.issues);
const after = itemsFor(V.lane, O.rows);
const ROSTER = new Set(PIDS);
const B = measure(winB, before, ROSTER), A = measure(winA, after, ROSTER);

const drift = [];
for (const pid of A.per.keys()) {
  const b = B.per.get(pid) || { band: "(absent)", issues: 0, strongN: 0, splitN: 0, thinN: 0, acts: 0 };
  const a = A.per.get(pid);
  if (b.band !== a.band || b.strongN !== a.strongN || b.splitN !== a.splitN || b.issues !== a.issues)
    drift.push({ pid, from: b, to: a });
}
const weakened = drift.filter((d) =>
  (d.from.band === "readable" && d.to.band !== "readable") || d.to.strongN < d.from.strongN);
const split = drift.filter((d) => d.to.splitN > d.from.splitN);

function issueDrift(pids) {
  const out = [];
  const tierOf = (win, l, pid) => {
    const items = l.byMember.get(pid) || [];
    if (!items.length) return new Map();
    win.PDXVotingRecord.noteMember(pid, JSON.parse(JSON.stringify(items)));
    const m = new Map();
    for (const r of win.PDXConsistency.formalPatternIndex.rows(pid) || []) m.set(r.key, r.tier);
    return m;
  };
  for (const pid of pids) {
    const b = tierOf(winB, before, pid), a = tierOf(winA, after, pid);
    for (const k of new Set([...b.keys(), ...a.keys()])) {
      const from = b.get(k) || "(absent)", to = a.get(k) || "(absent)";
      if (from !== to) out.push({ pid, key: k, from, to });
    }
  }
  return out;
}
// ── DID ANY ROW STOP BEING CHARACTERISED? ───────────────────────────────────
// The tier lists below are derived from _fpiShape's counters, which is the right
// view for "is this member's brief readable". It is the WRONG view for the one
// promise a densification wave has to keep — that no row the engine used to
// characterise stops being characterised — because a tier can move between two
// read states and a counter can net out. So the promise is checked directly on
// the row model's own `read` flag, over EVERY pid in the set rather than only the
// ones whose shape counters moved, and set-wise rather than by arithmetic.
//
// A wave that retracts a mapping (see overlay()) is exactly the case this exists
// for: subtracting an act can take a row below the judged floor, and the loss
// would be invisible in a table where the same member gained a row elsewhere.
function readSets(win, l, pids) {
  const out = new Map();
  for (const pid of pids) {
    const items = l.byMember.get(pid) || [];
    if (!items.length) { out.set(pid, new Set()); continue; }
    win.PDXVotingRecord.noteMember(pid, JSON.parse(JSON.stringify(items)));
    const keys = new Map();
    for (const r of win.PDXConsistency.formalPatternIndex.rows(pid) || []) if (r.read) keys.set(r.key, r.tier || "?");
    out.set(pid, keys);
  }
  return out;
}
const ALL_PIDS = [...ROSTER].sort();
const READ_B = readSets(winB, before, ALL_PIDS), READ_A = readSets(winA, after, ALL_PIDS);
const LOST_READS = [];
for (const pid of ALL_PIDS) {
  const b = READ_B.get(pid) || new Map(), a = READ_A.get(pid) || new Map();
  for (const [k, tier] of b) if (!a.has(k)) LOST_READS.push({ pid, key: k, wasTier: tier });
}
const GAINED_READS = [];
for (const pid of ALL_PIDS) {
  const b = READ_B.get(pid) || new Map(), a = READ_A.get(pid) || new Map();
  for (const [k, tier] of a) if (!b.has(k)) GAINED_READS.push({ pid, key: k, nowTier: tier });
}

// ── PER-ISSUE DRIFT IS MEASURED OVER EVERY PID ──────────────────────────────
// This list used to be gated on `drift` — the pids whose SHAPE COUNTERS moved —
// which looked like a free filter and was the same blind spot the read-flag note
// above exists for. A member who loses a direction on one key and gains one on
// another nets out to identical strongN/splitN counters, never enters `drift`,
// and both of their moved rows go unreported. F7 hit it squarely: angus_king's
// strong_defense fell mostly → split while his restraint rose split → mostly, and
// the gated list named neither, so the wave's own read-loss disclosure was about
// to publish eight direction changes when the real figure was several times that.
// Measuring every pid costs one extra boot per member and buys the only number
// that disclosure is allowed to print.
const MOVED = drift.map((d) => d.pid);
const DRIFT_ROWS = issueDrift(ALL_PIDS);
const LOST = DRIFT_ROWS.filter((r) => (r.from === "strong" || r.from === "mostly") && r.to !== "strong" && r.to !== "mostly");
const NEWSPLIT = DRIFT_ROWS.filter((r) => r.to === "split" && r.from !== "split");
const NEWREAD = DRIFT_ROWS.filter((r) => r.from === "(absent)" || r.from === "unread");

// ── WHY A ROW IS UNREAD ─────────────────────────────────────────────────────
// The band table says how many rows the engine declined to characterise. It does
// not say WHY, and the five refusals consistency.js distinguishes are five
// different pieces of work — one of them ("No side to read on this issue") is not
// work at all but a property of the key, and one ("Not about this issue") is a
// mapping that should probably not have been made. A densification pass aimed at
// the wrong bucket adds rows and moves nothing, so the reasons are counted.
function whyRows(win, l, pids) {
  const out = [];
  for (const pid of pids) {
    const items = l.byMember.get(pid) || [];
    if (!items.length) continue;
    win.PDXVotingRecord.noteMember(pid, JSON.parse(JSON.stringify(items)));
    for (const r of win.PDXConsistency.formalPatternIndex.rows(pid) || []) {
      if (r.read) continue;
      out.push({ pid, key: r.key, why: (r.why && r.why.id) || "(none)" });
    }
  }
  return out;
}
function whyTable(rows) {
  const tally = new Map();
  for (const r of rows) tally.set(r.why, (tally.get(r.why) || 0) + 1);
  return [...tally].sort((a, b) => b[1] - a[1]);
}

// ── WHICH CHAMBER, AND WHERE THE PRIMARY INSTRUMENTS ARE ────────────────────
// F2 closed a hole in the numbers and left one in the WRITING: it added three
// Senate rolls on two keys, and every other key a senator touches still had zero
// Senate instrument mapped at PRIMARY weight. A senator's brief on such a key is
// built entirely out of omnibus vehicles and stowaway secondaries, so the engine
// either declines to read it (`vehicle_only`, `incidental`) or reads it off a
// measure that is not about the issue. The band table cannot show that, because a
// row is a row whichever chamber's instrument produced it. So the census below is
// per (issue key, chamber), and it is the table a Senate densification wave has to
// be picked off rather than off a candidate list carried over from the last pass.
//
// "PRIMARY in chamber C" means: at least one measure carrying this key with
// `is_primary` true, on which a member of chamber C has a ROLL CALL vote in the
// corpus. Roll calls only, not positions — a cosponsorship is not a floor act and
// a wave aimed at readability cannot be measured on one. The count is of distinct
// MEASURES, not rows: two rolls on one bill are one instrument.
const MEMBER_CHAMBER = (() => {
  const out = new Map();
  for (const v of Object.values(J("db/vr-member-map.json").members || {})) {
    if (v && v.slug && v.chamber) out.set(v.slug, String(v.chamber).toLowerCase());
  }
  return out;
})();

function chamberPrimary(lane, issueRows) {
  const rollChambers = new Map();
  for (const v of lane.votes) {
    if (!v.source_url) continue;                            // same verifiability guard as itemsFor
    const s = rollChambers.get(v.measure_id) || new Set();
    s.add(String(v.chamber));
    rollChambers.set(v.measure_id, s);
  }
  const label = new Map();
  for (const m of lane.measures) label.set(m.id, String(m.number).trim());
  const per = new Map();
  const slot = (k) => {
    let e = per.get(k);
    if (!e) { e = { primary: { senate: new Set(), house: new Set() }, any: { senate: new Set(), house: new Set() } }; per.set(k, e); }
    return e;
  };
  for (const r of issueRows) {
    const chs = rollChambers.get(r.measure_id);
    if (!chs) continue;
    const e = slot(r.issue_key);
    const name = label.get(r.measure_id) || String(r.measure_id);
    for (const c of chs) {
      if (!e.any[c]) continue;                              // a third chamber would be a data error, not a bucket
      e.any[c].add(name);
      if (r.is_primary) e.primary[c].add(name);
    }
  }
  return per;
}

// ── THE OUTCOME COLUMN ──────────────────────────────────────────────────────
// The census table's last column is the wave's DECISION on the key, and it lives
// here rather than in prose so the before table and the after table are generated
// from one source. A key with no entry prints "—", which is the honest reading for
// most of the vocabulary: not examined this wave. Every entry a wave writes here
// is either SHIPPED (a Senate PRIMARY instrument landed), REFUSED (an instrument
// was found and declined, with the reason), BLOCKED (no admissible instrument
// exists yet, and the note names the bill that would unblock it), or HELD (the key
// was examined, is already correct, and the wave deliberately changed nothing —
// added by F4, whose one act sits on a measure three other keys also map).
//
// LATER WAVES OVERRIDE EARLIER ONES on the same key, which is why the tables are
// merged rather than concatenated: a key F3 recorded as BLOCKED on one bill and F4
// re-verified against the full roll universe should print F4's finding, not both.
const F3_OUTCOME = {
  broadband:        { verdict: "SHIPPED",  note: "S.J.Res. 7 — first broadband PRIMARY in either chamber" },
  lands_preserve:   { verdict: "SHIPPED",  note: "H.J.Res. 140 — first Senate-reachable lands_preserve PRIMARY" },
  lands_energy:     { verdict: "SHIPPED",  note: "H.J.Res. 140 mirror secondary; measured +8/-1, disclosed" },
  gov_regulation:   { verdict: "REFUSED",  note: "process secondary on both CRAs: gains 0 rows, costs 2 (rule 30 wall)" },
  energy_production:{ verdict: "REFUSED",  note: "no hydrocarbon programme in PLO 7917; cousin of lands_energy" },
  water:            { verdict: "REFUSED",  note: "scope note is demand-side; this is a land-protection act" },
  climate_action:   { verdict: "REFUSED",  note: "no emissions provision in the disapproved order" },
  public_schools:   { verdict: "REFUSED",  note: "E-Rate hotspots are off-premises access, not district money" },
  rural_ag:         { verdict: "REFUSED",  note: "keyword collision on 'rural broadband' / 'grazing' only" },
  health_rural:     { verdict: "BLOCKED",  note: "only Baldwin Amdt. 1693, a deficit-neutral reserve fund (rule 31)" },
  free_speech:      { verdict: "BLOCKED",  note: "S. 146 passed by unanimous consent; zero rolls to attribute" },
  econ_smallbiz:    { verdict: "BLOCKED",  note: "only Scott FL Amdt. 3113, 15-81, below rule 11's one-tenth bar" },
  econ_workers:     { verdict: "BLOCKED",  note: "H.R. 5408 received in the Senate, never voted" },
  scotus_reform:    { verdict: "BLOCKED",  note: "no Senate instrument of any kind in the 119th" },
  tax_middle_class: { verdict: "BLOCKED",  note: "every Senate act is inside a reconciliation vehicle" },
};

// F4. One SHIPPED row, and it is a promote rather than an ingest: the key's
// instrument was already in the corpus and only its lane was wrong. Everything
// else here is a refusal or a block that was re-verified against the complete
// 890-roll Senate universe of the 119th this wave, not carried over from F3.
const F4_OUTCOME = {
  housing:          { verdict: "SHIPPED",  note: "H.R. 6644 promoted to the primary lane — first housing PRIMARY in either chamber; +97 Sen / +96 Hou, -0" },
  housing_build:    { verdict: "HELD",     note: "w100 primary untouched; its chip is zoning and permitting, which cannot carry Titles IV, IX and X" },
  housing_support:  { verdict: "REFUSED",  note: "H.R. 6644 has no eviction limit or rent protection; 4 sections of 12 titles; a secondary would gain 0" },
  econ_trade:       { verdict: "REFUSED",  note: "polarity contradiction surfaced (rule 25): imposing AND terminating tariffs both read yea_supports" },
  america_first:    { verdict: "REFUSED",  note: "H.R. 4's primary is cut_spending; key superseded by america_first_fp — proposal only, no promote" },
  gov_waste:        { verdict: "REFUSED",  note: "rescinding an enacted appropriation is a funding choice, not a duplicate or improper payment" },
  audit_spending:   { verdict: "REFUSED",  note: "S.Amdt. 3535 is an IG-appointment question; congress_oversight w100 already holds it" },
  america_first_fp: { verdict: "REFUSED",  note: "H.R. 5334 is posture toward an adversary; the Aug-2026 scope note routes that to strong_defense" },
  health_drug_prices:{verdict: "REFUSED",  note: "H.R. 5376 w90 is one title of a reconciliation act — the package % the doctrine refuses" },
  child_care:       { verdict: "REFUSED",  note: "H.R. 1319 w55 is Title II of the American Rescue Plan; no standalone bill exists" },
  disaster_resilience:{verdict:"REFUSED",  note: "H.R. 3684 w50 is a division of the infrastructure act; H.R. 471 in 0 of 890 Senate rolls" },
  econ_growth:      { verdict: "REFUSED",  note: "H.R. 4346 w65 is a title of CHIPS; H.R. 3633 in 0 of 890 Senate rolls" },
  transit:          { verdict: "REFUSED",  note: "H.R. 3684 w70 is a title of the infrastructure act; no standalone transit bill in the 119th" },
  water:            { verdict: "REFUSED",  note: "H.R. 3684 w60 is a title; H.J.Res. 20 is a water-heater rule — the rural_ag keyword lesson" },
  edu_college_cost: { verdict: "REFUSED",  note: "H.R. 1 w40 and H.R. 3746 w50 are both vehicles; depth does not rescue a bad instrument" },
  health_mental:    { verdict: "REFUSED",  note: "S. 2938 is a firearms act, S. 331 a sentencing act; H.R. 2483 in 0 of 890 Senate rolls" },
  public_schools:   { verdict: "REFUSED",  note: "H.R. 1319 and S. 2938 are packages; H.R. 28 in 0 of 890 Senate rolls" },
  healthcare_costs: { verdict: "REFUSED",  note: "both candidates are reconciliation; a wrong instrument is not made right by costing 1 row" },
  cost_living:      { verdict: "REFUSED",  note: "promoting a CRA or an omnibus here collapses gov_regulation, econ_growth and cost_living into one key" },
  national_debt:    { verdict: "REFUSED",  note: "9 candidates, 8 packages and a nomination — every spending measure has a deficit consequence" },
  gov_regulation:   { verdict: "REFUSED",  note: "21 un-ingested CRAs would add process secondaries only; F3's measured King/Lujan cost stands" },
  health_rural:     { verdict: "BLOCKED",  note: "S. 2683 in 0 of 890 Senate rolls; H.R. 1968 refused — a CR is not a rural-health instrument" },
  free_speech:      { verdict: "BLOCKED",  note: "S. 146 by unanimous consent, 0 rolls; H.R. 4's w30 CPB rescission line refused" },
  econ_smallbiz:    { verdict: "BLOCKED",  note: "H.R. 3193 in 0 of 890 Senate rolls; H.R. 1319 w40 refused as a package" },
  econ_workers:     { verdict: "BLOCKED",  note: "H.R. 5408 in 0 of 890 Senate rolls; H.R. 1319 w45 refused as a package" },
  tax_middle_class: { verdict: "BLOCKED",  note: "H.R. 1 w60 is reconciliation; none of the 63 passage-form rolls is a standalone rate bill" },
  scotus_reform:    { verdict: "BLOCKED",  note: "S. 1101 in 0 of 890 Senate rolls, and no Senate-reachable act to promote either" },
  campaign_finance: { verdict: "BLOCKED",  note: "no Senate-reachable act at all — needs an instrument, not a lane change" },
  election_security:{ verdict: "BLOCKED",  note: "no Senate-reachable act at all — needs an instrument, not a lane change" },
  power_of_purse:   { verdict: "BLOCKED",  note: "no Senate-reachable act at all — needs an instrument, not a lane change" },
};

// F5. The first wave with NO SHIPPED verdict in it, because the census refused both lanes
// on measurement and on doctrine rather than on judgement, and the brief's instruction for
// that case is to stop after the census and say so.
//
// Option A died on arithmetic: the whole promotable band — 21 Senate-reachable non-primary
// acts across 17 keys with no Senate PRIMARY — was flipped to primary one at a time and
// every one measured +read 0 / -read 0, so the four Senate counters are identical before
// and after and no senator was ever movable this week.
//
// Option B died on standing doctrine. The 33-measure pool of already-ingested measures
// holding roll calls with attributed votes and ZERO issue rows was swept in full; two
// measures survived rule 11, the form screen and the engrossed text — H.R. 1069 and
// H.R. 973 — and BOTH are walled off by a written refusal in this repository that names
// the bill. H.R. 1069 → public_schools was refused by wave F1 quoting runbook follow-up
// 0c, and is asserted as a wall by the F2 and F3 tests. H.R. 973 → gov_regulation is
// refused by runbook rule 3, which names the bill and predicts, in words, the 38-member
// effect this wave went on to measure. Both rows were drafted, argued and projected before
// the walls were found; both are kept in the seed with their measured cost and neither
// ships. The lesson is the ordering: the standing-refusal check now runs before the
// measurement, because a doctrine check that runs after it is arguing with a number it has
// already fallen for.
//
// The seventeen keys no promote could move are recorded here as REFUSED with the
// measurement, not left silent, because a later wave reading this table needs to know they
// were examined and why they did not convert. Where F4 already refused a key for a
// different reason, F5's entry names the NEW reason — the read model's own suppression —
// which is a stronger finding than F4's instrument-quality one and supersedes it.
const F5_OUTCOME = {
  public_schools:   { verdict: "BLOCKED",  note: "H.R. 1069 drafted w90 PRIMARY, measured +73 clear / -0, REFUSED: F1 + runbook 0c wall it. Needs a pass that takes 0c on its own" },
  gov_regulation:   { verdict: "BLOCKED",  note: "H.R. 973 drafted w90 PRIMARY, REFUSED on runbook rule 3, which names the bill and predicts the 38 mixed records it measured" },
  edu_parental:     { verdict: "REFUSED",  note: "H.R. 1069 has no parent-facing provision; its Sec. 2(d) notice runs to state agencies. H.R. 1049 keeps the key" },
  gov_transparency: { verdict: "REFUSED",  note: "H.R. 1069 compels no disclosure — its only publication sits inside an opt-in waiver. H.R. 1005 keeps the key" },
  strong_defense:   { verdict: "REFUSED",  note: "keyword reach on 'china'; a K-12 funding condition authorises, funds and equips nothing" },
  school_choice:    { verdict: "REFUSED",  note: "no money follows any student in H.R. 1069 — the scope note OUTs exactly this" },
  end_dei:          { verdict: "REFUSED",  note: "no such provision in the engrossed text" },
  econ_corp_account:{ verdict: "REFUSED",  note: "'consumer protection' keyword only; a UL cell-pack test standard is neither antitrust nor price-gouging" },
  privacy_rights:   { verdict: "REFUSED",  note: "H.Amdt. 245 measured: -9 clear rows, 10 members weakened by the rule 30 wall. A written block, not a mapping" },
  tech_innovation:  { verdict: "REFUSED",  note: "would be the same claim as H.R. 973's gov_regulation row, twice — one instrument, one act" },
  infrastructure:   { verdict: "REFUSED",  note: "S. 2503 measured: 0 clear rows, +16 split, +2 UNREAD. An aviation equipage mandate builds no road or grid" },
  econ_smallbiz:    { verdict: "REFUSED",  note: "no promote converts a row (no_side_taken on the one senator row); H.R. 973's text is not scoped by small-business burden" },
  crypto_cbdc:      { verdict: "REFUSED",  note: "in _RD_NO_POLE — 95 senator rows, all no_pole_read. A first PRIMARY converts 0 of them" },
  guard_authority:  { verdict: "REFUSED",  note: "in _RD_NO_POLE — suppressed before the primary wall is consulted; promote measured +0/-0" },
  homeless:         { verdict: "REFUSED",  note: "in _RD_NO_POLE — promote measured +0/-0" },
  states_federal_power:{verdict:"REFUSED", note: "in _RD_NO_POLE; and on the merits a grant condition is the ordinary spending power" },
  tariffs_prices:   { verdict: "REFUSED",  note: "in _RD_NO_POLE — promote measured +0/-0" },
  war_powers:       { verdict: "REFUSED",  note: "in _RD_NO_POLE — promote measured +0/-0" },
  disaster_resilience:{verdict:"REFUSED",  note: "promote measured +0/-0: the only senator row is no_side_taken — the senator's own Present/absent" },
  econ_growth:      { verdict: "REFUSED",  note: "promote measured +0/-0: one senator row, reason no_side_taken" },
  econ_trade:       { verdict: "REFUSED",  note: "promote measured +0/-0; F4's surfaced polarity contradiction also still unresolved (rule 25)" },
  econ_workers:     { verdict: "REFUSED",  note: "promote measured +0/-0: one senator row, reason no_side_taken" },
  child_care:       { verdict: "REFUSED",  note: "promote measured +0/-0: one senator row, reason no_side_taken" },
  america_first:    { verdict: "REFUSED",  note: "promote measured +0/-0; key superseded by america_first_fp, so a promote would densify a retiring key" },
  edu_balance:      { verdict: "REFUSED",  note: "a *_balance key: _rdSuppressedKey() returns balance_key, so a row here is 109 permanently unread rows" },
  health_rural:     { verdict: "BLOCKED",  note: "unchanged from F4 — S. 2683 in 0 Senate rolls. Not re-examined this wave" },
  free_speech:      { verdict: "BLOCKED",  note: "unchanged from F4 — S. 146 by unanimous consent, 0 rolls. Not re-examined this wave" },
};

// F6. The first wave in this sequence whose SHIPPED rows are INGESTS rather than
// promotes: eleven contested standalone House rolls that were not in the corpus at
// all, on eleven measures that were not either. Four keys gain a PRIMARY act each
// (three, four, two and one of them), and every row is is_primary = true, so no
// member is carried across rule 30's primary wall by a secondary this wave wrote.
//
// The refusals below are the ones this wave actually READ and declined. They are
// worth more than the admissions to a later curator, because each names a bill: a
// refusal with a bill number can be reopened, and a refusal without one has to be
// rediscovered. Four of them are the runbook's study-and-report rule reaching
// federal text for the first time.
const F6_OUTCOME = {
  energy_production:{ verdict: "SHIPPED",  note: "H.R. 1047, H.R. 3616, H.R. 3632, H.R. 3628 — four new House PRIMARY acts on dispatchable supply and retirement notice" },
  permitting_reform:{ verdict: "SHIPPED",  note: "H.R. 3062, H.R. 4776, H.R. 3668, H.R. 3898 — four new PRIMARY acts; H.R. 4776 is the key's own subject (NEPA + judicial review) at w100" },
  lands_energy:     { verdict: "SHIPPED",  note: "H.R. 1366, H.R. 4090 — two new PRIMARY acts; supersedes F3's mirror-secondary reading with instruments of the key's own" },
  climate_action:   { verdict: "SHIPPED",  note: "H.R. 4690 — first act on the key's repeal pole in this sequence: w100 yea_opposes on a Federal-building standards repeal" },
  cost_living:      { verdict: "REFUSED",  note: "H.R. 3628 names affordability in its short title and changes no price: a PURPA standard a State must consider is not a utility bill (rule 4 — the name is not the instrument)" },
  water:            { verdict: "REFUSED",  note: "H.R. 3898 amends the Clean Water Act; the key's scope note is demand-side conservation, and a 401 certification is a permit step" },
  gov_regulation:   { verdict: "REFUSED",  note: "not restuffed. Eight of the eleven change a federal process, which is permitting_reform's subject, not the size of the rulebook (runbook rule 3)" },
  healthcare:       { verdict: "REFUSED",  note: "H.R. 1834 refused on subject scope: its title says gridlock, its text extends the section 36B enhanced premium tax credit through 2028" },
  states_federal_power:{verdict:"REFUSED", note: "in _RD_NO_POLE, and the wave declined to give it one — see the District of Columbia key refused below" },
};

// The column reads from the merge, later wave last.
const OUTCOME = { ...F3_OUTCOME, ...F4_OUTCOME, ...F5_OUTCOME, ...F6_OUTCOME };

// ── ONE ROW, BEFORE AND AFTER ───────────────────────────────────────────────
// The band table and the drift list say a row's tier moved; neither says what the
// engine was looking at when it moved. This prints the row model itself for one
// (member, issue) pair on both sides — tier, read flag, refusal reason, the act
// counts and the acts — which is the only way to tell a real densification from a
// mapping that changed the arithmetic on a key it was not aiming at.
//
//   node scripts/vr-federal-fpi.mjs --row curtis:gov_regulation
if (argOf("row")) {
  const [rpid, rkeyName] = argOf("row").split(":");
  const dump = (win, l, label) => {
    const items = l.byMember.get(rpid) || [];
    win.PDXVotingRecord.noteMember(rpid, JSON.parse(JSON.stringify(items)));
    const row = (win.PDXConsistency.formalPatternIndex.rows(rpid) || []).find((r) => r.key === rkeyName);
    console.log(`\n  ${label} — ${rpid} / ${rkeyName}`);
    if (!row) { console.log("    (no row on the index)"); return; }
    console.log(`    tier=${row.tier} read=${!!row.read} judged=${row.judged} why=${(row.why && row.why.id) || "-"}`);
    // The reason's WORDS, not just its id: a refusal that changes wording without
    // changing rung is exactly the kind of drift this dump is used to check.
    console.log(`    label=${JSON.stringify(row.patLabel || "")}`);
    if (row.why && row.why.lb) console.log(`    why.lb=${JSON.stringify(row.why.lb)}`);
    console.log(`    counts=${JSON.stringify(row.counts)}`);
    const acts = items.filter((it) => (it.issues || []).some((i) => i.issueKey === rkeyName));
    for (const a of acts) {
      const mine = (a.issues || []).find((i) => i.issueKey === rkeyName);
      console.log(`      ${String(a.number).padEnd(14)} ${String(a.actionType).padEnd(11)} ${String(a.position).padEnd(5)}`
        + ` w${mine.weight}${mine.isPrimary ? " PRIMARY" : "        "} ${mine.supportMeaning}`
        + `  ${a.isProcedural ? "procedural" : "substantive"}${a.advanceInverted ? " inverted" : ""}`);
    }
  };
  dump(winB, before, "BEFORE");
  dump(winA, after, "AFTER");
  console.log("");
} else if (process.argv.includes("--thin")) {
  // ── THE THIN BAND, NAMED ─────────────────────────────────────────────────
  // The band table counts thin members; it never says who they are, which makes the
  // number impossible to act on. F5 hit exactly that wall: it could report "10 thin"
  // and could not report whether any wave could reach them, so it had to argue from
  // the floors instead of measuring. This branch names them and prints the two numbers
  // that decide reachability — issues on file and ACTS on file — beside the member
  // floor, because a member below _PDX_RD_MEMBER_FLOOR is not short of mappings, they
  // are short of votes, and only an ingest wave moves that.
  const floor = (() => {
    // The literal is declared as _RD_MEMBER_FLOOR and only re-exported on window as
    // _PDX_RD_MEMBER_FLOOR, so read the booted value and fall back to the declaration.
    if (typeof winB._PDX_RD_MEMBER_FLOOR === "number") return winB._PDX_RD_MEMBER_FLOOR;
    const m = SRC.map(([, src]) => src).join("\n").match(/_RD_MEMBER_FLOOR\s*=\s*(\d+)/);
    return m ? +m[1] : null;
  })();
  const rows = [...B.per.entries()]
    .filter(([, v]) => v.band !== "readable")
    .sort((a, b) => (a[1].acts - b[1].acts) || a[0].localeCompare(b[0]));
  console.log(`\n  THE THIN AND EMPTY BAND — ${rows.length} of ${B.members} on the roster`);
  console.log(`  member floor (_PDX_RD_MEMBER_FLOOR) = ${floor === null ? "not found" : floor} acts\n`);
  console.log("  member                    band     issues  acts  chars  gap to floor  what would move them");
  for (const [pid, v] of rows) {
    const gap = floor === null ? null : Math.max(0, floor - v.acts);
    const why = v.band === "empty" ? "no record at all — attribution or ingest"
      : gap > 0 ? `${gap} more acts — INGEST, no mapping reaches this`
      : "acts clear the floor; a mapping or a primary could read them";
    console.log(`  ${pid.padEnd(24)} ${v.band.padEnd(8)} ${String(v.issues).padStart(5)} ${String(v.acts).padStart(6)}`
      + ` ${String(v.characterised).padStart(6)} ${String(gap === null ? "?" : gap).padStart(13)}  ${why}`);
  }
  const reachable = rows.filter(([, v]) => floor !== null && v.acts >= floor);
  console.log(`\n  reachable by a MAPPING wave: ${reachable.length}`
    + `   ·   need ACTS first: ${rows.length - reachable.length}`);
  console.log("  A wave that wants to move this band has to add votes to the named members,");
  console.log("  not rows to the corpus. Check a candidate roll's roster against this list.\n");
} else if (process.argv.includes("--reach")) {
  // ── REACHABLE UNREAD, MEASURED AGAINST A PERFECT INSTRUMENT ───────────────
  // --band answers "which EXISTING act, if promoted, converts a row". That is a
  // lane change, and its own table already closed the question: 17 of 17 candidate
  // keys measured +0/-0, and the footer says out loud that those keys "need a
  // second act, not a lane change — which is a different wave". This is the
  // different wave's question, and --band cannot ask it, because the instrument a
  // standalone-PRIMARY wave would add IS NOT IN THE CORPUS YET. There is no row to
  // flip. So the candidate is SYNTHESISED instead, and deliberately synthesised as
  // the best one that could ever exist:
  //
  //   · a floor roll in the target chamber, non-procedural, sourced, on passage,
  //   · mapped PRIMARY at w100 on the target key, one instrument one act,
  //   · with EVERY member of that chamber on the roster recorded Yea — the
  //     attribution CEILING, which is chamber headcount and cannot be exceeded by
  //     a real roll where anyone was absent, paired or opposed.
  //
  // Run at n=1 and n=2 because the floors are two, not one: `_RD_THIN_MIN` (2
  // judged acts) is the lowest bar at which a uniform run may be worded at all,
  // and `_RD_MIN_JUDGED` (4) is the characterisation floor. A key whose members
  // each hold one act cannot be moved by one more, whatever its lane — so a
  // one-instrument ceiling of 0 and a two-instrument ceiling of 0 are two
  // different refusals and the wave has to be able to tell them apart.
  //
  // WHAT A NUMBER HERE IS AND IS NOT. `+read(key)` is the count of (member, target
  // key) rows that start being characterised. `+read(other)` is collateral: adding
  // acts also raises a member's total record, which can carry a DIFFERENT key over
  // the member coverage floor, and that gain belongs to no argument about this key
  // — it is printed separately and never added in. A key whose ceiling is 0 is a
  // written blocked-on: no instrument, however clean, however heavy, however
  // unanimously voted, converts a row there, so no reading of any bill's text can
  // make one admissible. NOTHING HERE IS A RECOMMENDATION. A positive ceiling says
  // only that a real instrument on that key COULD move a number; whether one may
  // be mapped is still decided on the enrolled text, at the weight the text earns.
  //
  //   node scripts/vr-federal-fpi.mjs --set all --reach
  const CHAMBERS = ["senate", "house"];
  const CP = chamberPrimary(lane, lane.issues);
  const sp = (m, k) => ((m.get(k) || {}).primary || {});
  const KEY_UNIVERSE = [...new Set(lane.issues.map((r) => r.issue_key))].sort();
  const win2 = boot();
  const SUPPRESSED = winB._pdxRecordSuppressedKey || (() => null);

  // n synthetic instruments on `key`, every member of `pids` Yea on each.
  const synth = (key, chamber, pids, n) => {
    let id = -1000000;
    const votes = lane.votes.slice(), measures = lane.measures.slice();
    const issues = lane.issues.slice();
    for (let i = 0; i < n; i++) {
      const mid = id--, rcId = id--;
      measures.push({ id: mid, congress: 119, chamber, measure_type: "bill",
        number: `CEILING ${i + 1}`, title: `synthetic ceiling instrument ${i + 1}`,
        status: "passed", parent_id: null });
      issues.push({ measure_id: mid, issue_key: key, weight: 100, is_primary: true,
        support_meaning: "yea_supports", rationale: null });
      for (const pid of pids) {
        votes.push({ pid, position: "yea", is_party: null, measure_id: mid,
          measure_type: "bill", number: `CEILING ${i + 1}`, title: `synthetic ceiling instrument ${i + 1}`,
          parent_id: null, status: "passed", rollcall_id: rcId, chamber, congress: 119,
          session: 2, roll_number: 90000 + i, vote_date: `2026-0${i + 1}-15`,
          question: "On Passage of the Bill", action_type: "passage", result: "Passed",
          source_url: "synthetic://ceiling", source_label: "synthetic ceiling" });
      }
    }
    return itemsFor({ ...lane, votes, measures }, issues);
  };

  const out = {};
  for (const ch of CHAMBERS) {
    const pids = [...ROSTER].filter((p) => MEMBER_CHAMBER.get(p) === ch).sort();
    if (!pids.length) continue;
    const baseUnread = whyRows(winB, before, pids);
    const baseRead = readSets(winB, before, pids);
    const perKey = new Map();
    for (const r of baseUnread) {
      const e = perKey.get(r.key) || { unread: 0, why: new Map() };
      e.unread++; e.why.set(r.why, (e.why.get(r.why) || 0) + 1); perKey.set(r.key, e);
    }
    // THE KEYS IN PLAY FOR THIS CHAMBER, AND NOT ALL 98. A key with no unread row
    // here has nothing to convert, and a key that already holds a PRIMARY in this
    // chamber is not the gap this wave was chartered against — both are printed as
    // held/0 rather than simulated 392 times for a number that is arithmetically
    // fixed. The union is the brief's own framing: every key that either has unread
    // volume in this chamber, or has no instrument mapped PRIMARY here at all.
    const inPlay = KEY_UNIVERSE.filter((k) =>
      (perKey.get(k) || { unread: 0 }).unread > 0 || !(sp(CP, k)[ch] || new Set()).size);
    const rows = [];
    for (const key of inPlay) {
      const e = perKey.get(key) || { unread: 0, why: new Map() };
      const held = (sp(CP, key)[ch] || new Set()).size;
      const ceil = {};
      for (const n of [1, 2]) {
        const l2 = synth(key, ch, pids, n);
        const after2 = readSets(win2, l2, pids);
        let gk = 0, go = 0, lost = 0, attributed = 0;
        for (const pid of pids) {
          const b = baseRead.get(pid) || new Map(), a = after2.get(pid) || new Map();
          for (const k2 of a.keys()) if (!b.has(k2)) (k2 === key ? gk++ : go++);
          for (const k2 of b.keys()) if (!a.has(k2)) lost++;
        }
        for (const pid of pids) if ((l2.byMember.get(pid) || []).some((it) => it.number === "CEILING 1")) attributed++;
        ceil[n] = { gainKey: gk, gainOther: go, lost, attributed };
      }
      const top = [...e.why].sort((a, b) => b[1] - a[1])[0];
      rows.push({ key, unread: e.unread, held, suppressed: SUPPRESSED(key) || null,
        why: top ? `${top[0]} ${top[1]}` : "-", c1: ceil[1], c2: ceil[2] });
    }
    rows.sort((a, b) => (b.c2.gainKey - a.c2.gainKey) || (b.unread - a.unread) || a.key.localeCompare(b.key));
    out[ch] = { pids: pids.length, unread: baseUnread.length, rows };
    console.log(`\n  REACHABLE UNREAD — ${ch.toUpperCase()} — set "${SET}" — waves ${WAVE_KEYS.join("+")}`);
    console.log(`  ${pids.length} members on the roster, ${baseUnread.length} unread rows,`
      + ` ${KEY_UNIVERSE.length} keys in the corpus, ${inPlay.length} in play here`
      + ` (unread volume in this chamber, or no PRIMARY mapped in it).`);
    console.log(`  Each key given 1 then 2 synthetic PRIMARY w100 instruments with every member Yea.\n`);
    console.log(`  ${"key".padEnd(24)} ${"P".padStart(2)} ${"unread".padStart(6)}`
      + ` ${"n=1 +key".padStart(8)} ${"n=2 +key".padStart(8)} ${"+other".padStart(6)} ${"-read".padStart(5)}`
      + ` ${"attrib".padStart(6)}  suppressed / top unread reason`);
    console.log(`  ${"-".repeat(24)} ${"-".repeat(2)} ${"-".repeat(6)} ${"-".repeat(8)} ${"-".repeat(8)} ${"-".repeat(6)} ${"-".repeat(5)} ${"-".repeat(6)}  ${"-".repeat(34)}`);
    for (const r of rows) {
      if (!r.unread && !r.c2.gainKey) continue;      // nothing to convert and nothing convertible
      console.log(`  ${r.key.padEnd(24)} ${String(r.held).padStart(2)} ${String(r.unread).padStart(6)}`
        + ` ${String(r.c1.gainKey).padStart(8)} ${String(r.c2.gainKey).padStart(8)}`
        + ` ${String(r.c2.gainOther).padStart(6)} ${String(r.c2.lost).padStart(5)} ${String(r.c2.attributed).padStart(6)}`
        + `  ${r.suppressed ? r.suppressed : ""}${r.suppressed ? " · " : ""}${r.why}`);
    }
    const movable = rows.filter((r) => r.c1.gainKey > 0 || r.c2.gainKey > 0);
    const dead = rows.filter((r) => r.unread > 0 && r.c1.gainKey === 0 && r.c2.gainKey === 0);
    const deadSup = dead.filter((r) => r.suppressed);
    console.log(`\n  KEYS A NEW ${ch.toUpperCase()} PRIMARY CAN MOVE: ${movable.length} of ${inPlay.length}`
      + (movable.length ? ` — ${movable.map((r) => `${r.key} (+${r.c1.gainKey}/+${r.c2.gainKey})`).join(", ")}` : ""));
    console.log(`  KEYS WITH UNREAD VOLUME AND A CEILING OF ZERO: ${dead.length}`
      + `   (${deadSup.length} of them structurally suppressed: _RD_NO_POLE or *_balance)`);
    const rest = dead.filter((r) => !r.suppressed);
    if (rest.length) console.log(`  the rest: ${rest.map((r) => `${r.key} (${r.unread}, ${r.why})`).join(", ")}`);
    const ceilingOk = rows.every((r) => r.c2.attributed === pids.length);
    console.log(`  attribution ceiling holds at chamber headcount on every key: ${ceilingOk ? "yes" : "NO"}`
      + ` (${pids.length} ${ch} members, max attributed ${Math.max(...rows.map((r) => r.c2.attributed))})`);
  }
  if (AS_JSON) console.log("\n" + JSON.stringify(out, null, 2));
  console.log("");
} else if (process.argv.includes("--band")) {
  // ── THE PROMOTABLE BAND, MEASURED BY SIMULATION ──────────────────────────
  // --chambers answers "which keys have no Senate-reachable PRIMARY". That is the
  // right first question and it is NOT enough to pick a wave off, because supplying
  // a key's first primary only turns a row into a read where the REST of the row
  // already clears the depth floors. The engine is explicit about it: the primary
  // wall sits INSIDE the deep branch (_RD_MIN_JUDGED acts), and the thin branch
  // below it needs _RD_THIN_MIN acts and does not consult the primary flag at all.
  // So on a key where every senator holds exactly one act, a promote moves the
  // unread REASON from "incidental" to "single_item" and gains nothing.
  //
  // That could be argued from the floors. It is MEASURED here instead, because the
  // floors are three files away from the row and an argument is not a number: for
  // every key with no Senate-reachable PRIMARY, every non-primary Senate-reachable
  // act on that key is flipped to `is_primary` ONE AT A TIME, the formal index is
  // re-run over every senator, and the read set is diffed against the baseline.
  // The result is the exact count of senator rows that promote would start and stop
  // characterising — the same set-wise check on the row model's own `read` flag that
  // readSets() runs for a real wave, applied to a hypothetical one.
  //
  // NOTHING HERE IS A RECOMMENDATION. A promote that gains rows is still refused
  // unless the instrument's own enrolled text earns the key at primary weight; this
  // table only says which promotes are even capable of moving a number, so a wave
  // is not spent on one that cannot.
  //
  //   node scripts/vr-federal-fpi.mjs --set all --waves f1,f2,f3 --band
  const senPids = [...ROSTER].filter((p) => MEMBER_CHAMBER.get(p) === "senate").sort();
  const CP = chamberPrimary(lane, lane.issues);
  const rollCh = new Map();
  for (const v of lane.votes) { if (!v.source_url) continue;
    const st = rollCh.get(v.measure_id) || new Set(); st.add(String(v.chamber)); rollCh.set(v.measure_id, st); }
  const mLabel = new Map(lane.measures.map((m) => [m.id, String(m.number).trim()]));
  const mCong = new Map(lane.measures.map((m) => [m.id, m.congress]));
  // The keys in play, and the reason column, off the live corpus.
  const unread = whyRows(winB, before, senPids);
  const seenKey = new Map();
  for (const r of unread) {
    const e = seenKey.get(r.key) || { unread: 0, why: new Map() };
    e.unread++; e.why.set(r.why, (e.why.get(r.why) || 0) + 1); seenKey.set(r.key, e);
  }
  const baseline = readSets(winB, before, senPids);
  const readCount = (sets) => { let n = 0; for (const m of sets.values()) n += m.size; return n; };
  const BASE_N = readCount(baseline);
  const targets = [...seenKey.keys()].filter((k) => {
    const cp = CP.get(k);
    if (cp && cp.primary.senate.size > 0) return false;             // already has one
    const e = seenKey.get(k);
    return !(e.why.get("no_side") >= e.unread);                     // poleless is not work
  });
  // One candidate row per (key, Senate-reachable non-primary act).
  const cands = [];
  for (const r of lane.issues) {
    if (r.is_primary) continue;
    if (!targets.includes(r.issue_key)) continue;
    if (!(rollCh.get(r.measure_id) || new Set()).has("senate")) continue;
    cands.push({ key: r.issue_key, mid: r.measure_id, number: mLabel.get(r.measure_id),
      congress: mCong.get(r.measure_id), weight: Number(r.weight) });
  }
  cands.sort((a, b) => a.key.localeCompare(b.key) || b.weight - a.weight);
  const win2 = boot();
  const results = [];
  for (const c of cands) {
    const rows2 = lane.issues.map((r) =>
      (r.measure_id === c.mid && r.issue_key === c.key) ? { ...r, is_primary: true } : r);
    const l2 = itemsFor(lane, rows2);
    const after2 = readSets(win2, l2, senPids);
    let gained = 0, lost = 0;
    const gk = new Map();
    for (const pid of senPids) {
      const b = baseline.get(pid) || new Map(), a = after2.get(pid) || new Map();
      for (const [k, t] of a) if (!b.has(k)) { gained++; gk.set(`${k}/${t}`, (gk.get(`${k}/${t}`) || 0) + 1); }
      for (const k of b.keys()) if (!a.has(k)) lost++;
    }
    results.push({ ...c, gained, lost, detail: [...gk].sort((x, y) => y[1] - x[1]) });
  }
  results.sort((a, b) => (b.gained - a.gained) || (a.lost - b.lost) || a.key.localeCompare(b.key));
  console.log(`\n  THE PROMOTABLE BAND — every Senate-reachable non-primary act on a key with NO`);
  console.log(`  Senate-reachable PRIMARY, flipped to primary one at a time and measured.`);
  console.log(`  senators on roster: ${senPids.length}   candidate keys: ${targets.length}`
    + `   candidate acts simulated: ${cands.length}   senator rows read now: ${BASE_N}\n`);
  console.log(`  ${"key".padEnd(22)} ${"instrument".padEnd(16)} ${"cong".padStart(4)} ${"w".padStart(3)}`
    + ` ${"unread".padStart(6)} ${"+read".padStart(6)} ${"-read".padStart(6)}  top unread reason`);
  console.log(`  ${"-".repeat(22)} ${"-".repeat(16)} ${"-".repeat(4)} ${"-".repeat(3)} ${"-".repeat(6)} ${"-".repeat(6)} ${"-".repeat(6)}  ${"-".repeat(24)}`);
  for (const r of results) {
    const e = seenKey.get(r.key) || { unread: 0, why: new Map() };
    const top = [...e.why].sort((a, b) => b[1] - a[1])[0];
    console.log(`  ${r.key.padEnd(22)} ${String(r.number).padEnd(16)} ${String(r.congress).padStart(4)}`
      + ` ${String(r.weight).padStart(3)} ${String(e.unread).padStart(6)} ${String(r.gained).padStart(6)}`
      + ` ${String(r.lost).padStart(6)}  ${top ? `${top[0]} ${top[1]}` : "-"}`
      + (r.detail.length ? `   [${r.detail.map(([k, n]) => `${k} x${n}`).join(", ")}]` : ""));
  }
  const dry = targets.filter((k) => !results.some((r) => r.key === k && r.gained > 0));
  console.log(`\n  KEYS NO PROMOTE CAN MOVE (${dry.length} of ${targets.length}): ${dry.sort().join(", ")}`);
  console.log(`  On these the senator rows hold too little to characterise even WITH a primary,`);
  console.log(`  so the wall is the act count and not the flag. They need a second act, not a lane`);
  console.log(`  change — which is a different wave, and the census has to say so out loud.\n`);
} else if (process.argv.includes("--chambers")) {
  // PRIMARY-BY-CHAMBER, plus the Senate side of the unread-reason census, in one
  // table. Run it with `--set all`: on the Utah set the PRIMARY counts would be
  // limited to instruments a Utah member happened to vote on, which reads as a
  // national gap when it is a roster artefact.
  const senPids = [...ROSTER].filter((p) => MEMBER_CHAMBER.get(p) === "senate").sort();
  const CP_B = chamberPrimary(lane, lane.issues), CP_A = chamberPrimary(V.lane, O.rows);
  const bRows = whyRows(winB, before, senPids), aRows = whyRows(winA, after, senPids);
  const bucket = (rows) => {
    const m = new Map();
    for (const r of rows) {
      const e = m.get(r.key) || { vehicle_only: 0, incidental: 0, other: 0, total: 0 };
      e[r.why === "vehicle_only" || r.why === "incidental" ? r.why : "other"]++;
      e.total++;
      m.set(r.key, e);
    }
    return m;
  };
  const UB = bucket(bRows), UA = bucket(aRows);
  const keys = [...new Set([...CP_B.keys(), ...CP_A.keys(), ...UB.keys(), ...UA.keys(), ...Object.keys(OUTCOME)])];
  const sp = (m, k) => ((m.get(k) || {}).primary || {});
  const rank = (k) => {
    const u = UB.get(k) || { vehicle_only: 0, incidental: 0, total: 0 };
    const s0 = (sp(CP_B, k).senate || new Set()).size;
    return [s0 === 0 ? 0 : 1, -(u.vehicle_only * 2 + u.incidental), -u.total];
  };
  keys.sort((a, b) => {
    const x = rank(a), y = rank(b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return a.localeCompare(b);
  });
  console.log(`\n  PRIMARY BY CHAMBER — set "${SET}" — waves ${WAVE_KEYS.join("+")} — ${senPids.length} senators on the roster\n`);
  console.log(`  key                        SenP  SenP'  HouP  Sen unread (vehicle/incid/other)   outcome`);
  for (const k of keys) {
    const b = (sp(CP_B, k).senate || new Set()).size, a = (sp(CP_A, k).senate || new Set()).size;
    const h = (sp(CP_B, k).house || new Set()).size;
    const u = UB.get(k) || { vehicle_only: 0, incidental: 0, other: 0, total: 0 };
    const u2 = UA.get(k) || { vehicle_only: 0, incidental: 0, other: 0, total: 0 };
    const d = u2.total - u.total;
    const o = OUTCOME[k];
    if (!o && !u.total && !a && !h) continue;               // nothing recorded either way: not a row of this table
    console.log(`  ${k.padEnd(26)} ${String(b).padStart(4)} ${String(a === b ? "" : "→" + a).padStart(6)}`
      + ` ${String(h).padStart(5)}   ${String(u.vehicle_only).padStart(3)} /${String(u.incidental).padStart(4)} /${String(u.other).padStart(5)}`
      + `  ${String(u.total).padStart(3)} rows${d ? ` → ${u2.total} (${d > 0 ? "+" + d : d})` : "        "}`
      + `   ${o ? o.verdict + " · " + o.note : "—"}`);
  }
  const senP0 = keys.filter((k) => !(sp(CP_B, k).senate || new Set()).size);
  const senP0A = keys.filter((k) => !(sp(CP_A, k).senate || new Set()).size);
  console.log(`\n  keys with a Senate PRIMARY instrument: before ${keys.length - senP0.length} of ${keys.length}   after ${keys.length - senP0A.length} of ${keys.length}`);
  console.log(`  Senate unread rows over ${senPids.length} senators: before ${bRows.length}   after ${aRows.length}   (${aRows.length - bRows.length})`);
  const tb = whyTable(bRows), ta = new Map(whyTable(aRows));
  for (const [id, n] of tb) console.log(`    ${id.padEnd(22)} ${String(n).padStart(5)} → ${String(ta.get(id) || 0).padStart(5)}`);
  for (const [id, n] of ta) if (!tb.some((x) => x[0] === id)) console.log(`    ${id.padEnd(22)} ${String(0).padStart(5)} → ${String(n).padStart(5)}`);
  console.log("");
} else if (process.argv.includes("--why")) {
  const sorted = [...ROSTER].sort();
  const bRows = whyRows(winB, before, sorted), aRows = whyRows(winA, after, sorted);
  const b = whyTable(bRows), a = whyTable(aRows);
  const am = new Map(a);
  console.log(`\n  WHY UNREAD — set "${SET}" — waves ${WAVE_KEYS.join("+")}\n`);
  console.log(`    ${"reason".padEnd(22)} before   after   delta`);
  for (const [id, n] of b) {
    const after2 = am.get(id) || 0;
    console.log(`    ${id.padEnd(22)} ${String(n).padStart(6)} ${String(after2).padStart(7)} ${String(after2 - n).padStart(7)}`);
    am.delete(id);
  }
  for (const [id, n] of am) console.log(`    ${id.padEnd(22)} ${String(0).padStart(6)} ${String(n).padStart(7)} ${String(n).padStart(7)}`);
  // WHICH KEYS, NOT JUST HOW MANY. A reason total says how much work of that kind
  // exists; only the key list says where to aim it. "vehicle_only" and
  // "mixed_thin" are the two buckets a densification pass can actually move —
  // one wants a standalone instrument on the issue, the other wants a weightier
  // one — so their keys are named, most-blocked first, with the members behind
  // each. "no_side" and "incidental" are printed too, and are NOT work: the first
  // is a property of the key and the second usually means a mapping was too
  // generous in the first place.
  // WHICH KEY MOVED, AND WHICH WAY. The reason totals above say a wave traded 95
  // vehicle_only rows for 77 incidental ones; they do not say that the trade
  // happened on DIFFERENT KEYS, which is the only version of the sentence a reader
  // can check. Every (key, reason) pair whose count changed is printed with its
  // delta, so a wave's stowaway cost — the secondary rows that ride along on a
  // measure whose primary is what the wave was after — is visible per key instead
  // of buried in an aggregate.
  const pairKey = (r) => `${r.key}\u0000${r.why}`;
  const pairs = new Map();
  for (const r of bRows) { const e = pairs.get(pairKey(r)) || { key: r.key, why: r.why, b: 0, a: 0 }; e.b++; pairs.set(pairKey(r), e); }
  for (const r of aRows) { const e = pairs.get(pairKey(r)) || { key: r.key, why: r.why, b: 0, a: 0 }; e.a++; pairs.set(pairKey(r), e); }
  const moved = [...pairs.values()].filter((e) => e.a !== e.b).sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b) || x.key.localeCompare(y.key));
  if (moved.length) {
    console.log(`\n    (key, reason) pairs whose count changed: ${moved.length}`);
    console.log(`      ${"issue key".padEnd(26)} ${"reason".padEnd(16)} before  after  delta`);
    for (const e of moved) {
      console.log(`      ${e.key.padEnd(26)} ${e.why.padEnd(16)} ${String(e.b).padStart(6)} ${String(e.a).padStart(6)} ${String(e.a - e.b > 0 ? "+" + (e.a - e.b) : e.a - e.b).padStart(6)}`);
    }
  }

  const AIM = ["vehicle_only", "mixed_thin", "incidental", "no_side", "no_side_taken"];
  for (const bucket of AIM) {
    const rows = aRows.filter((r) => r.why === bucket);
    if (!rows.length) continue;
    const byKey = new Map();
    for (const r of rows) { const l = byKey.get(r.key) || []; l.push(r.pid); byKey.set(r.key, l); }
    console.log(`\n    ${bucket} — ${byKey.size} distinct issue keys over ${rows.length} rows`);
    for (const [k, pids] of [...byKey].sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0])))
      console.log(`      ${k.padEnd(26)} ${String(pids.length).padStart(2)}  ${pids.sort().join(" ")}`);
  }
  console.log("");
} else if (process.argv.includes("--drift")) {
  console.log(`\n  per-issue tier changes over all ${ALL_PIDS.length} pids: ${DRIFT_ROWS.length}`
    + ` (${MOVED.length} of those members also moved a shape counter)\n`);
  const show = (t, rows) => { console.log(`  ${t} (${rows.length})`); for (const r of rows.slice(0, 60)) console.log(`    ${r.pid.padEnd(26)} ${r.key.padEnd(26)} ${r.from} → ${r.to}`); };
  console.log(`  rows that STOPPED being characterised, checked on the read flag over all ${ALL_PIDS.length} pids: ${LOST_READS.length}`
    + (LOST_READS.length ? `\n${LOST_READS.slice(0, 60).map((r) => `    ${r.pid.padEnd(26)} ${r.key} (was ${r.wasTier})`).join("\n")}` : ""));
  console.log(`  rows that STARTED being characterised: ${GAINED_READS.length}\n`);
  show("characterisation lost", LOST);
  show("newly split", NEWSPLIT);
  show("newly on the index", NEWREAD.slice(0, 40));
  console.log("");
} else if (AS_JSON) {
  const strip = (m) => ({ empty: m.empty, thin: m.thin, readable: m.readable, members: m.members,
    withRecord: m.withRecord, rows: m.rows, strongN: m.strongN, splitN: m.splitN, thinN: m.thinN });
  console.log(JSON.stringify({ set: SET, waves: WAVE_KEYS,
    seedOverrides: Object.fromEntries(SEED_OVERRIDES),
    seed: { added: O.added, skipped: O.skipped, retracted: O.retracted, retractionsAlreadyGone: O.retractionsAlreadyGone,
            promoted: O.promoted, promotesAlreadyDone: O.promotesAlreadyDone, promoteMismatch: O.promoteMismatch },
    voteSeed: { measures: V.addedMeasures, rolls: V.addedRolls, memberVotes: V.addedVotes, rollsAlreadyLive: V.skippedRolls },
    before: { ...strip(B), lane: before.stats }, after: { ...strip(A), lane: after.stats },
    drift, weakened: weakened.map((d) => d.pid), newSplits: split.map((d) => d.pid),
    issueDrift: DRIFT_ROWS, lost: LOST, newlySplit: NEWSPLIT,
    lostReads: LOST_READS, gainedReads: GAINED_READS,
    per: Object.fromEntries([...A.per].map(([p, a]) => [p, { before: B.per.get(p), after: a }])) }, null, 1));
} else if (process.argv.includes("--rows")) {
  // ── ONE MEMBER, EVERY ISSUE ROW, BEFORE AND AFTER ─────────────────────────
  // `--member` prints a member's shape COUNTERS, which is the right summary and
  // the wrong instrument for a smoke. A coverage wave's promise to a reader is not
  // "your counters moved"; it is "this key now names this measure and the side you
  // actually cast". Two of the buckets make that invisible: a row that publishes a
  // thin side lands in `readThinN`, which `--member` does not print, so a member
  // who moves from nothing to "Thin supports" shows identical `characterised` and
  // `thinN` and looks unchanged. F11's Senate smoke is exactly that shape.
  //
  // So this prints the rows themselves, before and after, with the tier the engine
  // put on each and the measures behind it — including the member's own position on
  // each backing measure, which is the thing a reader can check against the Clerk.
  // Rows whose tier did not move are folded into one line unless --all is passed.
  //
  //   node scripts/vr-federal-fpi.mjs --member maloy --rows --waves f1,f2,f3,f4,f10,f11
  //   node scripts/vr-federal-fpi.mjs --member lee --rows --key housing_support
  //
  // READ-ONLY, like everything else here, and it asserts nothing: it prints what
  // the engine says so a person can compare it with the record by hand.
  if (!ONE) { console.error("--rows needs --member <pid>"); process.exit(2); }
  const KEY_FILTER = argOf("key") ? new Set(argOf("key").split(",").map((x) => x.trim()).filter(Boolean)) : null;
  const rowsOf = (win, l) => {
    const items = l.byMember.get(ONE) || [];
    if (!items.length) return { rows: new Map(), items: [] };
    win.PDXVotingRecord.noteMember(ONE, JSON.parse(JSON.stringify(items)));
    const m = new Map();
    for (const r of win.PDXConsistency.formalPatternIndex.rows(ONE) || [])
      m.set(r.key, { read: !!r.read, tier: r.tier || null, why: (r.why && r.why.id) || null, judged: r.judged || 0 });
    return { rows: m, items };
  };
  const rb = rowsOf(winB, before), ra = rowsOf(winA, after);
  // The acts behind a key, from the member's own item list, with their position.
  const actsFor = (items, key) => (items || [])
    .filter((it) => (it.issues || []).some((i) => i.issueKey === key))
    .map((it) => {
      const iss = (it.issues || []).find((i) => i.issueKey === key) || {};
      return `${(it.number || "?").padEnd(11)} ${(it.chamber || "").padEnd(7)}`
        + `${it.rollNumber != null ? `roll ${String(it.rollNumber).padEnd(4)}` : "".padEnd(9)} `
        + `${String(it.position || it.action || "?").toUpperCase().padEnd(11)} `
        + `w${String(iss.weight).padEnd(3)}${iss.isPrimary ? "PRIMARY " : "        "}${iss.supportMeaning || "?"}`
        + `   ${it.title ? String(it.title).slice(0, 46) : ""}`;
    });
  const keys = [...new Set([...rb.rows.keys(), ...ra.rows.keys()])].filter((k) => !KEY_FILTER || KEY_FILTER.has(k)).sort();
  const fmt = (e) => !e ? "ABSENT" : `${e.read ? "read" : "unread"} ${e.tier || (e.why ? `(${e.why})` : "-")}`;
  console.log(`\n  ISSUE ROWS — ${ONE} — waves ${WAVE_KEYS.join("+")}`);
  console.log(`  ${rb.items.length} acts before, ${ra.items.length} after · ${rb.rows.size} rows before, ${ra.rows.size} after`
    + `${KEY_FILTER ? ` · filtered to ${[...KEY_FILTER].join(", ")}` : ""}\n`);
  let same = 0;
  for (const k of keys) {
    const b = rb.rows.get(k), a = ra.rows.get(k);
    const moved = fmt(b) !== fmt(a);
    if (!moved && !process.argv.includes("--all") && !KEY_FILTER) { same++; continue; }
    console.log(`  ${k.padEnd(26)} ${fmt(b).padEnd(28)} → ${fmt(a)}`);
    for (const line of actsFor(ra.items, k)) console.log(`      ${line}`);
  }
  if (same) console.log(`\n  ${same} row(s) unchanged and not printed — pass --all for the whole set.`);
  console.log("");
} else if (ONE) {
  console.log(`${ONE}\n  before  ${JSON.stringify(B.per.get(ONE))}\n  after   ${JSON.stringify(A.per.get(ONE))}`);
} else {
  const row = (lbl, m, st) => console.log(
    `  ${lbl.padEnd(8)} ${String(m.empty).padStart(5)} ${String(m.thin).padStart(5)} ${String(m.readable).padStart(9)}` +
    `   │ ${String(m.members).padStart(4)} on roster, ${String(m.withRecord).padStart(4)} with a record · ${String(m.rows).padStart(5)} issue rows · ` +
    `${m.strongN} clear / ${m.splitN} split / ${m.thinN} unread   │ ${st.votes} votes + ${st.positions} positions`);
  console.log(`\n  FEDERAL FORMAL PATTERN INDEX — set "${SET}" — waves ${WAVE_KEYS.join("+")} — shipped tiers, no floor moved\n`);
  if (SEED_OVERRIDES.size) console.log(`  SEED OVERRIDE ACTIVE: ${[...SEED_OVERRIDES].map(([w, p]) => `${w}=${p}`).join(", ")}\n`);
  console.log(`           empty  thin  readable`);
  row("before", B, before.stats);
  row("after", A, after.stats);
  console.log(`\n  delta    ${String(A.empty - B.empty).padStart(5)} ${String(A.thin - B.thin).padStart(5)} ${String(A.readable - B.readable).padStart(9)}`);
  console.log(`\n  seed rows overlaid: ${O.added}   ignored (undecided, refused, or already live): ${O.skipped}`
    + `   retracted: ${O.retracted}${O.retractionsAlreadyGone ? ` (${O.retractionsAlreadyGone} already gone)` : ""}`
    + `   promoted: ${O.promoted}${O.promotesAlreadyDone ? ` (${O.promotesAlreadyDone} already primary)` : ""}`
    + `${O.promoteMismatch ? `   PROMOTE MISMATCH: ${O.promoteMismatch}` : ""}`);
  console.log(`  vote seed projected: ${V.addedMeasures} measures, ${V.addedRolls} roll calls, ${V.addedVotes} member votes on this set`
    + `${V.skippedRolls ? `   (${V.skippedRolls} roll(s) already in the database, left alone)` : ""}`);
  console.log(`  members whose shape moved: ${drift.length}`);
  console.log(`  rows that stopped being characterised (read → unread, any key, any member): ${LOST_READS.length}`
    + (LOST_READS.length ? ` — ${LOST_READS.slice(0, 12).map((r) => `${r.pid}/${r.key}`).join(", ")}` : ""));
  console.log(`  rows that started being characterised: ${GAINED_READS.length}`);
  console.log(`  tier weakening (readable→not, or fewer clear issues): ${weakened.length}` +
    (weakened.length ? ` — ${weakened.map((d) => `${d.pid} ${d.from.band}/${d.from.strongN}→${d.to.band}/${d.to.strongN}`).join(", ")}` : ""));
  console.log(`  members gaining a split row: ${split.length}` +
    (split.length ? ` — ${split.slice(0, 20).map((d) => `${d.pid} ${d.from.splitN}→${d.to.splitN}`).join(", ")}` : ""));
  if (SET === "utah") {
    console.log("\n  per member (before → after)");
    for (const pid of [...ROSTER].sort()) {
      const b = B.per.get(pid), a = A.per.get(pid);
      console.log(`    ${pid.padEnd(12)} ${String(b.band).padEnd(8)} ${String(b.issues).padStart(3)} rows ${String(b.strongN).padStart(3)} clear ${String(b.splitN).padStart(2)} split ${String(b.thinN).padStart(3)} unread   →   ` +
        `${String(a.band).padEnd(8)} ${String(a.issues).padStart(3)} rows ${String(a.strongN).padStart(3)} clear ${String(a.splitN).padStart(2)} split ${String(a.thinN).padStart(3)} unread   (${a.acts} acts)`);
    }
  }
  console.log("");
}
