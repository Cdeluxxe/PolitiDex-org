#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-pd339-migration.mjs — PD-339 rep stance batch: new keys congress_accountability and prior_auth_reform,
// and H.R. 2290 (roll 356), H.R. 11373 (roll 357), H.Res. 1696 (roll 362) and H.R. 7934 (no roll call)
// ────────────────────────────────────────────────────────────────────────
// Writes netlify/database/migrations/20270101001039_vr_pd339_stance_batch.sql
// from scripts/pd339-bills.json and the official roll-call XML:
//   House:  clerk.house.gov/evs/2026/roll356.xml, roll357.xml, roll362.xml
// Member votes are linked to the roster through db/vr-member-map.json (House,
// bioguide). A member the roster does not hold is counted in the totals and gets no row.
//
//   node scripts/gen-pd339-migration.mjs --src <dir with roll356.xml, roll357.xml, roll362.xml>
//
// The migration is applied once and is then immutable; roll forward with a new one.
// ────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lisMap } from "./gen-bill-standard.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const MIGRATION = "netlify/database/migrations/20270101001039_vr_pd339_stance_batch.sql";
const q = (s) => (s == null ? "NULL" : "'" + String(s).replace(/'/g, "''") + "'");
const gi = (pkg) => `https://www.govinfo.gov/content/pkg/${pkg}/html/${pkg}.htm`;

// One provision row per separate idea (no weights: every idea counts the same). Group the provision list into one
// vr_measure_issues row per (issueKey, supportMeaning). The rationale joins every provision's
// section, text and reason; the trailing vote sentence is kept once, on the last provision.
export function sides(issues) {
  const map = new Map();
  for (const s of issues) {
    const k = s.issueKey + "|" + s.supportMeaning;
    if (!map.has(k)) map.set(k, { issueKey: s.issueKey, supportMeaning: s.supportMeaning, items: [] });
    const g = map.get(k);
    g.items.push(s);
  }
  const VOTE = / The House passed it .*\(Roll no\. \d+\)\.$/;
  return [...map.values()].map((g) => ({
    ...g,
    rationale: g.items.map((s, i) => s.section + ". " + s.text + " " + (i < g.items.length - 1 ? String(s.why || "").replace(VOTE, "") : (s.why || ""))).map((x) => x.trim()).join(" "),
  }));
}

export const MEASURES = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/pd339-bills.json"), "utf8")).measures;

function tag(x, t) { const m = String(x).match(new RegExp("<" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + t + ">")); return m ? m[1].replace(/\s+/g, " ").trim() : ""; }
const POS = { Yea: "yea", Aye: "yea", Nay: "nay", No: "nay", "Not Voting": "not_voting", Present: "present" };

function parseHouse(xml) {
  const members = [...xml.matchAll(/<recorded-vote>([\s\S]*?)<\/recorded-vote>/g)].map((m) => {
    const leg = m[1].match(/<legislator[^>]*name-id="([^"]+)"[^>]*party="([^"]+)"[^>]*>([^<]*)<\/legislator>/);
    return { id: leg[1], party: leg[2], name: leg[3], vote: tag(m[1], "vote") };
  });
  return { members, question: tag(xml, "vote-question"), result: tag(xml, "vote-result"), legis: tag(xml, "legis-num"), date: tag(xml, "action-date") };
}
function parseSenate(xml) {
  const members = [...xml.matchAll(/<member>([\s\S]*?)<\/member>/g)].map((m) => ({ id: tag(m[1], "lis_member_id"), party: tag(m[1], "party"), name: tag(m[1], "member_full"), vote: tag(m[1], "vote_cast") }));
  return { members, question: tag(xml, "vote_question_text"), result: tag(xml, "vote_result_text"), legis: tag(xml, "document_name") || tag(xml, "issue"), date: tag(xml, "vote_date") };
}
function tally(members) {
  const t = { yea: 0, nay: 0, present: 0, notVoting: 0 }, by = {};
  for (const m of members) {
    const v = POS[m.vote];
    if (v === "yea") t.yea++; else if (v === "nay") t.nay++; else if (v === "present") t.present++; else t.notVoting++;
    if (v === "yea" || v === "nay") { const p = (by[m.party] = by[m.party] || { yea: 0, nay: 0 }); p[v]++; }
  }
  return { ...t, byParty: by };
}

export function build(src) {
  const memberMap = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-member-map.json"), "utf8")).map;
  const lis = lisMap();
  const out = [];
  const P = (s = "") => out.push(s);
  P(fs.readFileSync(path.join(ROOT, "scripts/pd339-bills.json"), "utf8") && JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/pd339-bills.json"), "utf8")).header.map((l) => "-- " + l).join("\n"));
  const NEWKEYS = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/pd339-bills.json"), "utf8")).newKeys || [];
  if (NEWKEYS.length) { P(""); P("INSERT INTO \"dd_issue_keys\" (\"issue_key\") VALUES " + NEWKEYS.map((k) => "(" + q(k) + ")").join(", ")); P("ON CONFLICT (\"issue_key\") DO NOTHING;"); }
  const stats = [];
  for (const M of MEASURES) {
    const voted = (M.rolls || []).length;
    P("");
    P("-- " + M.number + " · 119th · " + M.title);
    P("DO $$");
    P(voted ? "DECLARE m_id integer; rc integer;" : "DECLARE m_id integer;");
    P("BEGIN");
    P("  SELECT id INTO m_id FROM vr_measures");
    P("   WHERE congress = 119 AND chamber = " + q(M.chamber) + " AND number = " + q(M.number) + " AND measure_type = " + q(M.measureType));
    P("   ORDER BY id LIMIT 1;");
    P("  IF m_id IS NULL THEN");
    P("    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,");
    P("      short_title, summary, introduced_at, status, source_url, source_label, external_ids)");
    P("    VALUES (" + [q(M.measureType), "119", q(M.chamber), q(M.number), q(M.title)].join(", ") + ",");
    P("      " + [q(M.shortTitle || M.title), q(M.summary), "DATE " + q(M.introduced), q(M.status), q(M.congressGovUrl), "'Congress.gov'"].join(", ") + ",");
    P("      jsonb_build_object('congressGovUrl', " + q(M.congressGovUrl) + ", 'billStatusUrl', " + q(M.billStatusUrl) + ", 'mappingTextUrl', " + q(M.textUrl) + "))");
    P("    RETURNING id INTO m_id;");
    P("  END IF;");
    for (const [i, s] of (M.issues || []).entries()) {
      P("  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = " + q(s.label) + ") THEN");
      P("    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order)");
      P("    VALUES (m_id, " + [q(s.label), q(s.section + ": " + s.text), q(s.issueKey), q(s.supportMeaning), q(M.textUrl), String(100 + i * 10)].join(", ") + ");");
      P("  END IF;");
    }
    // One vr_measure_issues row per (key, side); its rationale carries every provision filed under it.
    for (const g of sides(M.issues || [])) {
      P("  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = " + q(g.issueKey) + " AND support_meaning = " + q(g.supportMeaning) + ") THEN");
      P("    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)");
      P("    VALUES (m_id, " + [q(g.issueKey), q(g.supportMeaning), q(g.rationale), q(M.textUrl)].join(", ") + ");");
      P("  END IF;");
    }
    for (const R of M.rolls || []) {
      const xml = fs.readFileSync(path.join(src, R.file), "utf8");
      const D = R.chamber === "house" ? parseHouse(xml) : parseSenate(xml);
      const t = tally(D.members);
      if (t.yea !== R.expect[0] || t.nay !== R.expect[1]) throw new Error(R.file + ": tally " + t.yea + "-" + t.nay + " is not " + R.expect.join("-"));
      const flag = (m) => { const v = POS[m.vote], p = t.byParty[m.party]; if (!p || (v !== "yea" && v !== "nay")) return null; return v === (p.yea >= p.nay ? "yea" : "nay") ? "with_party" : "against_party"; };
      const rows = [];
      let unlinked = [];
      for (const m of D.members) {
        const slug = R.chamber === "house" ? memberMap[m.id] : lis[m.id];
        if (!slug) { unlinked.push(m.name + " (" + m.id + ")"); continue; }
        const f = flag(m);
        rows.push("    (rc, " + q(slug) + ", " + q(POS[m.vote] || "not_voting") + ", " + (f ? q(f) : "NULL") + ")");
      }
      stats.push({ file: R.file, total: D.members.length, linked: rows.length, unlinked });
      P("  -- " + R.chamber + " 119/2 roll " + R.roll + " · " + R.date + " · " + D.question + " · " + D.result + " (" + t.yea + "-" + t.nay + ") · " + D.members.length + " voters, " + rows.length + " linked to the roster" + (R.note ? " · " + R.note : ""));
      P("  INSERT INTO vr_rollcalls (measure_id, chamber, congress, session, roll_number, vote_date, question, action_type, result, required_majority, totals, source_url, source_label)");
      P("  VALUES (m_id, " + [q(R.chamber), "119", "2", String(R.roll), "TIMESTAMPTZ " + q(R.date + "T12:00:00-05:00"), q(R.question || D.question), q(R.actionType), q(/\d+-\d+/.test(D.result) ? D.result : D.result + " (" + t.yea + "-" + t.nay + ")"), q(R.requiredMajority), q(JSON.stringify(t)) + "::jsonb", q(R.sourceUrl), q(R.chamber === "house" ? "U.S. House Clerk" : "U.S. Senate")].join(", ") + ")");
      P("  ON CONFLICT (chamber, congress, session, roll_number) DO NOTHING;");
      P("  SELECT id INTO rc FROM vr_rollcalls WHERE chamber = " + q(R.chamber) + " AND congress = 119 AND session = 2 AND roll_number = " + R.roll + " LIMIT 1;");
      P("  IF rc IS NULL THEN RAISE EXCEPTION '" + R.chamber + " 119/2 roll " + R.roll + " could not be read back after insert.'; END IF;");
      P("  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES");
      P(rows.join(",\n"));
      P("  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;");
    }
    P("END $$;");
  }
  return { sql: out.join("\n") + "\n", stats };
}

if (import.meta.url === "file://" + process.argv[1]) {
  const i = process.argv.indexOf("--src");
  const src = i > -1 ? process.argv[i + 1] : "";
  if (!src) { console.error("give --src <dir>"); process.exit(2); }
  const { sql, stats } = build(src);
  fs.writeFileSync(path.join(ROOT, MIGRATION), sql);
  for (const s of stats) console.log(s.file, s.total + " voters, " + s.linked + " linked; unlinked: " + (s.unlinked.join(", ") || "none"));
}
