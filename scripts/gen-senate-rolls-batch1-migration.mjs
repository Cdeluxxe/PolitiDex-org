#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-senate-rolls-batch1-migration.mjs — Senate roll calls, batch 1 (Dec 2026)
// ─────────────────────────────────────────────────────────────────────────────
// Writes netlify/database/migrations/20270101001035_vr_senate_rolls_batch1.sql
// from scripts/senate-rolls-batch1.json and the official senate.gov roll-call XML
// kept in scripts/fixtures/senate/ (fetched from
// https://www.senate.gov/legislative/LIS/roll_call_votes/vote119{s}/vote_119_{s}_{nnnnn}.xml).
//
// Adds roll calls and member votes ONLY to measures already on file (a missing
// measure raises; nothing is created). Fails closed per roll unless the XML's
// <document_name> is the expected measure, <vote_question_text> matches the
// decisive-question pattern, the printed day matches the declared day, and the
// yea-nay tally matches the expected tally (runbook rules 8, 9, 37).
// Senators link to the roster by LIS id through lisMap() in scripts/gen-bill-standard.mjs;
// a senator the roster does not hold is counted in the totals and gets no row.
//
//   node scripts/gen-senate-rolls-batch1-migration.mjs          # write the migration
//   node scripts/gen-senate-rolls-batch1-migration.mjs --check  # compare, write nothing
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lisMap } from "./gen-bill-standard.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/senate-rolls-batch1.json"), "utf8"));
export const FIXTURES = path.join(ROOT, "scripts/fixtures/senate");
const q = (s) => (s == null ? "NULL" : "'" + String(s).replace(/'/g, "''") + "'");
const tag = (x, t) => { const m = String(x).match(new RegExp("<" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + t + ">")); return m ? m[1].replace(/\s+/g, " ").trim() : ""; };
export const POS = { Yea: "yea", Nay: "nay", "Not Voting": "not_voting", Present: "present" };
const MON = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };

// Same Eastern offset rule as scripts/vr-build-federal-depth-vote-seed.mjs (runbook rule 37).
function etOffset(y, mo, d) {
  const nth = (month, dow, n) => { let c = 0; for (let day = 1; day <= 31; day++) { const dt = new Date(Date.UTC(y, month - 1, day)); if (dt.getUTCMonth() !== month - 1) break; if (dt.getUTCDay() === dow && ++c === n) return day; } return null; };
  const s = { mo: 3, d: nth(3, 0, 2) }, e = { mo: 11, d: nth(11, 0, 1) };
  const onOrAfter = (a, b) => a.mo > b.mo || (a.mo === b.mo && a.d >= b.d);
  const before = (a, b) => a.mo < b.mo || (a.mo === b.mo && a.d < b.d);
  return onOrAfter({ mo, d }, s) && before({ mo, d }, e) ? "-04:00" : "-05:00";
}

export function parseSenate(xml) {
  const members = [...xml.matchAll(/<member>([\s\S]*?)<\/member>/g)].map((m) => ({ id: tag(m[1], "lis_member_id"), party: tag(m[1], "party"), name: tag(m[1], "member_full"), vote: tag(m[1], "vote_cast") }));
  const dm = tag(xml, "vote_date").match(/^(\w+)\s+(\d+),\s+(\d{4}),\s+(\d+):(\d+)\s*(AM|PM)$/);
  if (!dm) throw new Error("unparsed vote_date " + tag(xml, "vote_date"));
  const mo = MON[dm[1]], hh = (+dm[4] % 12) + (dm[6] === "PM" ? 12 : 0);
  const day = dm[3] + "-" + String(mo).padStart(2, "0") + "-" + String(+dm[2]).padStart(2, "0");
  const official = { yea: +tag(xml, "yeas"), nay: +tag(xml, "nays"), present: +(tag(xml, "present") || 0), absent: +(tag(xml, "absent") || 0) };
  return {
    members, official, day,
    voteDate: day + "T" + String(hh).padStart(2, "0") + ":" + dm[5] + ":00" + etOffset(+dm[3], mo, +dm[2]),
    congress: +tag(xml, "congress"), session: +tag(xml, "session"), roll: +tag(xml, "vote_number"),
    question: tag(xml, "vote_question_text"), result: tag(xml, "vote_result_text"), document: tag(xml, "document_name"),
  };
}
export function tally(members) {
  const t = { yea: 0, nay: 0, present: 0, notVoting: 0 }, by = {};
  for (const m of members) {
    const v = POS[m.vote];
    if (!v) throw new Error("unknown vote_cast " + m.vote);
    if (v === "yea") t.yea++; else if (v === "nay") t.nay++; else if (v === "present") t.present++; else t.notVoting++;
    if (v === "yea" || v === "nay") { const p = (by[m.party] = by[m.party] || { yea: 0, nay: 0 }); p[v]++; }
  }
  return { ...t, byParty: by };
}

export function build() {
  const lis = lisMap();
  const out = [], stats = [];
  const P = (s = "") => out.push(s);
  P("-- ────────────────────────────────────────────────────────────────────────────");
  P("-- Senate roll calls, batch 1 (Dec 2026): Senate votes on bills already mapped, so senators are credited like House members");
  P("-- ────────────────────────────────────────────────────────────────────────────");
  P("-- GENERATED by scripts/gen-senate-rolls-batch1-migration.mjs from scripts/senate-rolls-batch1.json and the official");
  P("-- senate.gov roll-call XML kept in scripts/fixtures/senate/ (read Dec 13, 2026). Do not hand-edit: once applied, roll");
  P("-- forward with a new migration.");
  P("--");
  P("-- MERGE ORDER. This is migration 20270101001035. Main's highest is 001033; 001034 is taken by the lopsided House mapping");
  P("-- batch. A migration that sorts before one already applied fails the Netlify preview, so merge 001034 first or renumber.");
  P("--");
  P("-- WHAT IT ADDS. " + CFG.rolls.length + " Senate roll calls and their member votes on 119th Congress measures that are already on file,");
  P("-- already mapped to topics, and whose House vote is already on file. No measures, mappings, provisions or keys are");
  P("-- created. No scoring, threshold, ground-truth, Evidence Locker or publish rule changes. No sw.js bump.");
  P("--");
  P("-- WHAT IT LEAVES OUT (listed in scripts/senate-rolls-batch1.json):");
  for (const h of CFG.heldForColt) P("--   · senate 119/" + h.session + "/" + h.roll + " " + h.measure + " (" + h.tally + "): held for Colt, appropriations-vehicle doctrine.");
  for (const h of CFG.heldLopsided) P("--   · senate 119/" + h.session + "/" + h.roll + " " + h.measure + " (" + h.tally + "): below the one-tenth gate on main; held until the full-ledger change merges.");
  P("--   Cloture, motion-to-proceed, table and waive votes stay out (runbook rule 8).");
  P("--");
  P("-- Idempotent: roll calls and member votes are ON CONFLICT DO NOTHING, so a roll already stored is not duplicated.");
  P("-- pack-generation: derived — new member votes on mapped measures move what vr-pack.ts reads.");
  for (const R of CFG.rolls) {
    const xml = fs.readFileSync(path.join(FIXTURES, R.file), "utf8");
    const D = parseSenate(xml);
    const at = "senate 119/" + R.session + "/" + R.roll;
    if (D.congress !== 119 || D.session !== R.session || D.roll !== R.roll) throw new Error(at + ": XML is " + D.congress + "/" + D.session + "/" + D.roll);
    if (D.document !== R.measure.number) throw new Error(at + ": document_name " + D.document + " is not " + R.measure.number);
    if (!new RegExp(R.questionPattern).test(D.question)) throw new Error(at + ": question " + D.question + " fails the decisive pattern");
    if (D.day !== R.date) throw new Error(at + ": printed day " + D.day + " is not the declared " + R.date);
    const t = tally(D.members);
    if (t.yea !== R.expect[0] || t.nay !== R.expect[1]) throw new Error(at + ": member tally " + t.yea + "-" + t.nay + " is not " + R.expect.join("-"));
    if (t.yea !== D.official.yea || t.nay !== D.official.nay) throw new Error(at + ": member tally disagrees with the XML count block");
    const flag = (m) => { const v = POS[m.vote], p = t.byParty[m.party]; if (!p || (v !== "yea" && v !== "nay")) return null; return v === (p.yea >= p.nay ? "yea" : "nay") ? "with_party" : "against_party"; };
    const rows = [], unlinked = [], seen = new Set();
    for (const m of D.members) {
      const slug = lis[m.id];
      if (!slug) { unlinked.push(m.name + " (" + m.id + ")"); continue; }
      if (seen.has(slug)) throw new Error(at + ": " + slug + " linked twice");
      seen.add(slug);
      const f = flag(m);
      rows.push("    (rc, " + q(slug) + ", " + q(POS[m.vote]) + ", " + (f ? q(f) : "NULL") + ")");
    }
    stats.push({ at, measure: R.measure.number, question: D.question, result: D.result, tally: t.yea + "-" + t.nay, voters: D.members.length, linked: rows.length, unlinked });
    const src = "https://www.senate.gov/legislative/LIS/roll_call_votes/vote119" + R.session + "/vote_119_" + R.session + "_" + String(R.roll).padStart(5, "0") + ".xml";
    P("");
    P("-- " + R.measure.number + " · 119th · " + at + " · " + D.question + " · " + D.result);
    P("-- " + R.why);
    P("-- House vote already on file: " + R.houseRollOnFile + ".");
    P("DO $$");
    P("DECLARE m_id integer; rc integer;");
    P("BEGIN");
    P("  SELECT id INTO m_id FROM vr_measures WHERE number = " + q(R.measure.number) + " AND congress = " + R.measure.congress + " ORDER BY id LIMIT 1;");
    P("  IF m_id IS NULL THEN RAISE EXCEPTION 'Senate rolls batch 1: vr_measures " + R.measure.number + " (119th) is not on file; this migration creates no measures.'; END IF;");
    P("  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id) THEN RAISE EXCEPTION 'Senate rolls batch 1: " + R.measure.number + " has no topic mapping on file.'; END IF;");
    P("  -- " + at + " · " + D.voteDate + " · " + D.members.length + " voters, " + rows.length + " linked to the roster" + (unlinked.length ? "; not linked: " + unlinked.join(", ") : ""));
    P("  INSERT INTO vr_rollcalls (measure_id, chamber, congress, session, roll_number, vote_date, question, action_type, result, required_majority, totals, source_url, source_label)");
    P("  VALUES (m_id, " + ["'senate'", "119", String(R.session), String(R.roll), "TIMESTAMPTZ " + q(D.voteDate), q(D.question), q(R.actionType), q(D.result), q(R.requiredMajority), q(JSON.stringify(t)) + "::jsonb", q(src), "'U.S. Senate'"].join(", ") + ")");
    P("  ON CONFLICT (chamber, congress, session, roll_number) DO NOTHING;");
    P("  SELECT id INTO rc FROM vr_rollcalls WHERE chamber = 'senate' AND congress = 119 AND session = " + R.session + " AND roll_number = " + R.roll + " LIMIT 1;");
    P("  IF rc IS NULL THEN RAISE EXCEPTION '" + at + " could not be read back after insert.'; END IF;");
    P("  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES");
    P(rows.join(",\n"));
    P("  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;");
    P("END $$;");
  }
  return { sql: out.join("\n") + "\n", stats };
}

if (import.meta.url === "file://" + process.argv[1]) {
  const { sql, stats } = build();
  const target = path.join(ROOT, CFG.migration);
  if (process.argv.includes("--check")) {
    const same = fs.existsSync(target) && fs.readFileSync(target, "utf8") === sql;
    console.log(same ? "migration matches the generator" : "migration DIFFERS from the generator");
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(target, sql);
  for (const s of stats) console.log(JSON.stringify(s));
}
