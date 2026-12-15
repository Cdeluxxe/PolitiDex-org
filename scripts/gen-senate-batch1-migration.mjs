#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-senate-batch1-migration.mjs — Senate batch 1: ten measures and their Senate roll calls
// ─────────────────────────────────────────────────────────────────────────────
// Writes netlify/database/migrations/20270101001036_vr_senate_batch1_measures.sql from
// scripts/senate-batch1-measures.json and the official senate.gov roll-call XML kept in
// scripts/fixtures/senate/. Senators are linked to the roster by LIS id through
// lisMap() in scripts/gen-bill-standard.mjs; a senator the roster does not hold is
// counted in the totals and gets no member-vote row.
//
// ONE PER IDEA (Dec 13-14, 2026). Mapping rows write only measure, key, side, rationale
// and source, nothing else. Each measure here is one idea, so each topic side counts 1
// and no provision rows are needed.
//
//   node scripts/gen-senate-batch1-migration.mjs           write the migration
//   node scripts/gen-senate-batch1-migration.mjs --check   exit 1 if the file is stale
//
// The migration is applied once and is then immutable; roll forward with a new one.
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lisMap } from "./gen-bill-standard.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const MIGRATION = "netlify/database/migrations/20270101001036_vr_senate_batch1_measures.sql";
export const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/senate-batch1-measures.json"), "utf8"));
const FIX = path.join(ROOT, "scripts/fixtures/senate");
const q = (s) => (s == null ? "NULL" : "'" + String(s).replace(/'/g, "''") + "'");
function tag(x, t) { const m = String(x).match(new RegExp("<" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + t + ">")); return m ? m[1].replace(/\s+/g, " ").trim() : ""; }
const POS = { Yea: "yea", Nay: "nay", "Not Voting": "not_voting", Present: "present" };

export function parseSenate(xml) {
  const members = [...xml.matchAll(/<member>([\s\S]*?)<\/member>/g)].map((m) => ({ id: tag(m[1], "lis_member_id"), party: tag(m[1], "party"), name: tag(m[1], "member_full"), vote: tag(m[1], "vote_cast") }));
  return { members, question: tag(xml, "vote_question_text"), result: tag(xml, "vote_result_text"), doc: tag(xml, "document_name"), majority: tag(xml, "majority_requirement"), date: tag(xml, "vote_date"), session: Number(tag(xml, "session")), roll: Number(tag(xml, "vote_number")) };
}
export function tally(members) {
  const t = { yea: 0, nay: 0, present: 0, notVoting: 0 }, by = {};
  for (const m of members) {
    const v = POS[m.vote];
    if (v === "yea") t.yea++; else if (v === "nay") t.nay++; else if (v === "present") t.present++; else t.notVoting++;
    if (v === "yea" || v === "nay") { const p = (by[m.party] = by[m.party] || { yea: 0, nay: 0 }); p[v]++; }
  }
  return { ...t, byParty: by };
}
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
function isoDate(senateDate) { const m = senateDate.match(/^(\w+) (\d+), (\d{4})/); return m[3] + "-" + String(MONTHS.indexOf(m[1]) + 1).padStart(2, "0") + "-" + m[2].padStart(2, "0"); }

export function build() {
  const lis = lisMap();
  const out = [];
  const P = (s = "") => out.push(s);
  P("-- ────────────────────────────────────────────────────────────────────────────");
  for (const l of DATA.header) P("-- " + l);
  P("-- ────────────────────────────────────────────────────────────────────────────");
  P("-- MERGE ORDER. Migration 20270101001036. Main's highest is 001034. A migration that sorts before one already");
  P("-- applied makes the Netlify preview fail; renumber this one if main moves past it.");
  P("-- WHAT IT ADDS. Eight new measures (two, H.J.Res. 210 and 213, are already on file and are only looked up), ten Senate");
  P("-- roll calls with every roster senator's vote, and " + DATA.measures.reduce((a, m) => a + m.issues.length, 0) + " vr_measure_issues rows, one per topic side. Each separate");
  P("-- idea counts 1 on its topic. No new keys, routes or gates; no scoring, ground-truth, Evidence Locker or publish rule changes.");
  P("-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in netlify/lib/vr-pack.ts.");
  const stats = [];
  for (const M of DATA.measures) {
    P("");
    P("-- " + M.number + " · 119th · " + M.shortTitle);
    P("DO $$");
    P("DECLARE m_id integer; rc integer;");
    P("BEGIN");
    P("  SELECT id INTO m_id FROM vr_measures");
    P("   WHERE congress = 119 AND chamber = " + q(M.chamber) + " AND number = " + q(M.number));
    P("   ORDER BY id LIMIT 1;");
    P("  IF m_id IS NULL THEN");
    P("    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,");
    P("      short_title, summary, introduced_at, status, source_url, source_label, external_ids)");
    P("    VALUES (" + [q(M.measureType), "119", q(M.chamber), q(M.number), q(M.title)].join(", ") + ",");
    P("      " + [q(M.shortTitle), q(M.summary), "DATE " + q(M.introduced), q(M.status), q(M.congressGovUrl), "'Congress.gov'"].join(", ") + ",");
    P("      jsonb_build_object('congressGovUrl', " + q(M.congressGovUrl) + ", 'mappingTextUrl', " + q(M.congressGovUrl + "/text") + "))");
    P("    RETURNING id INTO m_id;");
    P("  END IF;");
    for (const s of M.issues) {
      P("  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = " + q(s.issueKey) + " AND support_meaning = " + q(s.supportMeaning) + ") THEN");
      P("    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)");
      P("    VALUES (m_id, " + [q(s.issueKey), q(s.supportMeaning), q(s.rationale), q(M.congressGovUrl + "/text")].join(", ") + ");");
      P("  END IF;");
    }
    for (const R of M.rolls) {
      const xml = fs.readFileSync(path.join(FIX, R.file), "utf8");
      const D = parseSenate(xml);
      const t = tally(D.members);
      if (t.yea !== R.expect[0] || t.nay !== R.expect[1]) throw new Error(R.file + ": tally " + t.yea + "-" + t.nay + " is not " + R.expect.join("-"));
      if (D.doc !== M.number) throw new Error(R.file + ": document " + D.doc + " is not " + M.number);
      if (D.session !== R.session || D.roll !== R.roll) throw new Error(R.file + ": roll mismatch");
      if (isoDate(D.date) !== R.date) throw new Error(R.file + ": date " + D.date + " is not " + R.date);
      if (!/^On the (Joint|Concurrent) Resolution /.test(D.question)) throw new Error(R.file + ": not a decisive question: " + D.question);
      const flag = (m) => { const v = POS[m.vote], p = t.byParty[m.party]; if (!p || (v !== "yea" && v !== "nay")) return null; return v === (p.yea >= p.nay ? "yea" : "nay") ? "with_party" : "against_party"; };
      const rows = []; const unlinked = [];
      for (const m of D.members) {
        const slug = lis[m.id];
        if (!slug) { unlinked.push(m.name + " (" + m.id + ")"); continue; }
        const f = flag(m);
        rows.push("    (rc, " + q(slug) + ", " + q(POS[m.vote] || "not_voting") + ", " + (f ? q(f) : "NULL") + ")");
      }
      stats.push({ file: R.file, total: D.members.length, linked: rows.length, unlinked });
      P("  -- senate 119/" + R.session + " roll " + R.roll + " · " + R.date + " · " + D.question + " · " + D.result + " · " + D.members.length + " voters, " + rows.length + " linked to the roster");
      P("  INSERT INTO vr_rollcalls (measure_id, chamber, congress, session, roll_number, vote_date, question, action_type, result, required_majority, totals, source_url, source_label)");
      P("  VALUES (m_id, " + ["'senate'", "119", String(R.session), String(R.roll), "TIMESTAMPTZ " + q(R.date + "T12:00:00-05:00"), q(D.question), q(R.actionType), q(D.result), q(D.majority), q(JSON.stringify(t)) + "::jsonb", q(R.sourceUrl), "'U.S. Senate'"].join(", ") + ")");
      P("  ON CONFLICT (chamber, congress, session, roll_number) DO NOTHING;");
      P("  SELECT id INTO rc FROM vr_rollcalls WHERE chamber = 'senate' AND congress = 119 AND session = " + R.session + " AND roll_number = " + R.roll + " LIMIT 1;");
      P("  IF rc IS NULL THEN RAISE EXCEPTION 'senate 119/" + R.session + " roll " + R.roll + " could not be read back after insert.'; END IF;");
      P("  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES");
      P(rows.join(",\n"));
      P("  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;");
    }
    P("END $$;");
  }
  return { sql: out.join("\n") + "\n", stats };
}

if (import.meta.url === "file://" + process.argv[1]) {
  const { sql, stats } = build();
  const file = path.join(ROOT, MIGRATION);
  if (process.argv.includes("--check")) {
    const cur = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    if (cur !== sql) { console.error("stale: " + MIGRATION); process.exit(1); }
    console.log("up to date: " + MIGRATION);
  } else {
    fs.writeFileSync(file, sql);
    for (const s of stats) console.log(s.file, s.total + " voters, " + s.linked + " linked; unlinked: " + (s.unlinked.join(", ") || "none"));
  }
}
