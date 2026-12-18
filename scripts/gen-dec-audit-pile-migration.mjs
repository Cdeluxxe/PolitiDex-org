#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-dec-audit-pile-migration.mjs — December 2026 audit pile: 4 failed
// suspension votes, 9 unmapped December recorded-vote bills, and 2 stale
// December Senate-UC status updates, modeled on gen-dec-2026-bills-batch1-migration.mjs
// ─────────────────────────────────────────────────────────────────────────────
// Writes netlify/database/migrations/20270101001046_vr_dec_audit_pile.sql from
// scripts/dec-audit-pile.json and official roll-call XML in scripts/fixtures/house/.
//
// ONE PER IDEA. Mapping rows write only measure, key, side, rationale and source.
//
//   node scripts/gen-dec-audit-pile-migration.mjs           write the migration
//   node scripts/gen-dec-audit-pile-migration.mjs --check   exit 1 if the file is stale
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lisMap } from "./gen-bill-standard.mjs";
import { parseSenate, parseHouse, tally } from "./gen-close-vote-mappings-migration.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const MIGRATION = "netlify/database/migrations/20270101001046_vr_dec_audit_pile.sql";
export const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/dec-audit-pile.json"), "utf8"));
const q = (s) => (s == null ? "NULL" : "'" + String(s).replace(/'/g, "''") + "'");
const POS = { Yea: "yea", Aye: "yea", Nay: "nay", No: "nay", "Not Voting": "not_voting", Present: "present" };
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const MON3 = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function isoDate(d) {
  let m = d.match(/^(\w+) (\d+), (\d{4})/);
  if (m) return m[3] + "-" + String(MONTHS.indexOf(m[1]) + 1).padStart(2, "0") + "-" + m[2].padStart(2, "0");
  m = d.match(/^(\d+)-(\w{3})-(\d{4})/);
  if (m) return m[3] + "-" + String(MON3.indexOf(m[2]) + 1).padStart(2, "0") + "-" + m[1].padStart(2, "0");
  return d;
}
const normDoc = (d) =>
  String(d)
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^H J RES /, "H.J.Res. ")
    .replace(/^H CON RES /, "H.Con.Res. ")
    .replace(/^H RES /, "H.Res. ")
    .replace(/^H R /, "H.R. ")
    .replace(/^S J RES /, "S.J.Res. ")
    .replace(/^S CON RES /, "S.Con.Res. ")
    .replace(/^S RES /, "S.Res. ")
    .replace(/^S /, "S. ");

export function rollKind(chamber, question) {
  const s = String(question || "").trim();
  if (/cloture|motion to proceed|motion to table|recommit|previous question/i.test(s)) return null;
  if (chamber === "house" && (/^On Passage/i.test(s) || /^On Motion to Suspend the Rules and (Pass|Agree|Concur)\b/i.test(s) || /^On Motion to Concur in the Senate Amendment/i.test(s))) return "passage";
  return null;
}

export function build() {
  const lis = lisMap();
  const house = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-member-map.json"), "utf8")).map;
  const out = [];
  const P = (s = "") => out.push(s);
  P("-- ────────────────────────────────────────────────────────────────────────────");
  for (const l of DATA.header) P("-- " + l);
  P("-- ────────────────────────────────────────────────────────────────────────────");
  P("-- MERGE ORDER. Migration 20270101001046. Sorts after PR #1697 (001045) and main (001044).");
  const rolls = DATA.measures.reduce((a, m) => a + m.rolls.length, 0);
  const newCount = DATA.measures.filter((m) => m.create).length;
  const updCount = DATA.measures.filter((m) => !m.create).length;
  P("-- WHAT IT ADDS. " + newCount + " new measures, " + updCount + " stale-status updates, " + rolls + " roll calls with every roster member's vote, and " + DATA.measures.reduce((a, m) => a + m.issues.length, 0) + " vr_measure_issues rows, one per topic side.");
  P("-- Each separate idea counts 1 on its topic. No new keys, routes or gates; no scoring, ground-truth, Evidence Locker or publish rule changes.");
  P("-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in netlify/lib/vr-pack.ts.");
  const stats = [];
  for (const M of DATA.measures) {
    P("");
    P("-- " + M.number + " · 119th · " + (M.shortTitle || M.title));
    P("DO $$");
    P("DECLARE m_id integer; rc integer;");
    P("BEGIN");
    P("  SELECT id INTO m_id FROM vr_measures");
    P("   WHERE congress = 119 AND chamber = " + q(M.chamber) + " AND number = " + q(M.number));
    P("   ORDER BY id LIMIT 1;");
    if (!M.create) {
      P("  IF m_id IS NULL THEN RAISE EXCEPTION " + q(M.number + " is not on file; audit pile only updates its status.") + "; END IF;");
    } else {
      P("  IF m_id IS NULL THEN");
      P("    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,");
      P("      short_title, summary, introduced_at, status, source_url, source_label, external_ids)");
      P("    VALUES (" + [q(M.measureType), "119", q(M.chamber), q(M.number), q(M.title)].join(", ") + ",");
      P("      " + [q(M.shortTitle), q(M.summary), M.introduced ? "DATE " + q(M.introduced) : "NULL", q(M.status), q(M.congressGovUrl), q("Congress.gov")].join(", ") + ",");
      P("      jsonb_build_object('congressGovUrl', " + q(M.congressGovUrl) + ", 'mappingTextUrl', " + q(M.textUrl) + "))");
      P("    RETURNING id INTO m_id;");
      P("  END IF;");
    }
    if (M.setStatus) P("  UPDATE vr_measures SET status = " + q(M.setStatus) + ", updated_at = now() WHERE id = m_id AND status <> " + q(M.setStatus) + ";");
    for (const s of M.issues) {
      P("  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = " + q(s.issueKey) + " AND support_meaning = " + q(s.supportMeaning) + ") THEN");
      P("    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)");
      P("    VALUES (m_id, " + [q(s.issueKey), q(s.supportMeaning), q(s.rationale), q(M.textUrl)].join(", ") + ");");
      P("  END IF;");
    }
    for (const R of M.rolls) {
      const xml = fs.readFileSync(path.join(ROOT, "scripts/fixtures", R.chamber, R.file), "utf8");
      const D = R.chamber === "house" ? parseHouse(xml) : parseSenate(xml);
      const t = tally(D.members);
      if (t.yea !== R.expect[0] || t.nay !== R.expect[1]) throw new Error(R.file + ": tally " + t.yea + "-" + t.nay + " is not " + R.expect.join("-"));
      if (normDoc(D.doc) !== M.number) throw new Error(R.file + ": document " + D.doc + " (" + normDoc(D.doc) + ") is not " + M.number);
      if (D.session !== R.session || D.roll !== R.roll) throw new Error(R.file + ": roll mismatch");
      if (isoDate(D.date) !== R.date) throw new Error(R.file + ": date " + D.date + " is not " + R.date);
      const kind = rollKind(R.chamber, D.question);
      if (!kind) throw new Error(R.file + ": not an accepted question: " + D.question);
      if (kind !== R.actionType) throw new Error(R.file + ": action type " + R.actionType + " but the question is " + kind);
      if (typeof R.decisiveWhy !== "string" || R.decisiveWhy.length < 24) throw new Error(R.file + ": decisiveWhy missing");
      const flag = (m) => { const v = POS[m.vote], p = t.byParty[m.party]; if (!p || (v !== "yea" && v !== "nay")) return null; return v === (p.yea >= p.nay ? "yea" : "nay") ? "with_party" : "against_party"; };
      const rows = []; const unlinked = [];
      for (const m of D.members) {
        const slug = R.chamber === "house" ? house[m.id] : lis[m.id];
        if (!slug) { unlinked.push(m.name + " (" + m.id + ")"); continue; }
        const f = flag(m);
        rows.push("    (rc, " + q(slug) + ", " + q(POS[m.vote] || "not_voting") + ", " + (f ? q(f) : "NULL") + ")");
      }
      stats.push({ file: R.file, total: D.members.length, linked: rows.length, unlinked });
      const question = R.chamber === "house" && !D.question.includes(M.number) ? D.question + " " + M.number : D.question;
      const result = /\d+-\d+/.test(D.result) ? D.result : D.result + " (" + t.yea + "-" + t.nay + ")";
      P("  -- " + R.chamber + " 119/" + R.session + " roll " + R.roll + " · " + R.date + " · " + question + " · " + result + " · " + D.members.length + " voters, " + rows.length + " linked to the roster");
      P("  -- why stored: " + R.decisiveWhy);
      P("  INSERT INTO vr_rollcalls (measure_id, chamber, congress, session, roll_number, vote_date, question, action_type, result, required_majority, totals, source_url, source_label)");
      P("  VALUES (m_id, " + [q(R.chamber), "119", String(R.session), String(R.roll), "TIMESTAMPTZ " + q(R.date + "T12:00:00-05:00"), q(question), q(R.actionType), q(result), q(R.majority || D.majority), q(JSON.stringify(t)) + "::jsonb", q(R.sourceUrl), q(R.chamber === "house" ? "U.S. House Clerk" : "U.S. Senate")].join(", ") + ")");
      P("  ON CONFLICT (chamber, congress, session, roll_number) DO NOTHING;");
      P("  SELECT id INTO rc FROM vr_rollcalls WHERE chamber = " + q(R.chamber) + " AND congress = 119 AND session = " + R.session + " AND roll_number = " + R.roll + " LIMIT 1;");
      P("  IF rc IS NULL THEN RAISE EXCEPTION '" + R.chamber + " 119/" + R.session + " roll " + R.roll + " could not be read back after insert.'; END IF;");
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
