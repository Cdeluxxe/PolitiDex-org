#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-post-reset-bills-mappings-migration.mjs — post-reset bill mappings
// (migration 20270101001043), modeled on scripts/gen-dec-2026-bills-batch1-migration.mjs
// ─────────────────────────────────────────────────────────────────────────────
// Writes netlify/database/migrations/20270101001043_vr_post_reset_bills_mappings.sql.
// The House roll comes from the official Clerk XML kept in scripts/fixtures/house/roll199.xml.
//
//   node scripts/gen-post-reset-bills-mappings-migration.mjs           write the migration
//   node scripts/gen-post-reset-bills-mappings-migration.mjs --check   exit 1 if the file is stale
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseHouse, tally } from "./gen-close-vote-mappings-migration.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const MIGRATION = "netlify/database/migrations/20270101001043_vr_post_reset_bills_mappings.sql";
const q = (s) => (s == null ? "NULL" : "'" + String(s).replace(/'/g, "''") + "'");
const POS = { Yea: "yea", Aye: "yea", Nay: "nay", No: "nay", "Not Voting": "not_voting", Present: "present" };

export const HJRES89_TITLE = 'Providing congressional disapproval under chapter 8 of title 5, United States Code, of the rule submitted by the Environmental Protection Agency relating to "California State Motor Vehicle and Engine and Nonroad Engine Pollution Control Standards; The \'Omnibus\' Low NOX Regulation; Waiver of Preemption; Notice of Decision".';
const HJRES89_SHORT = "CRA disapproval of the EPA waiver for California's Omnibus Low NOx Regulation";
const HJRES89_SUMMARY = "A Congressional Review Act resolution disapproving the EPA decision (90 Fed. Reg. 643, January 6, 2025) that granted California a Clean Air Act waiver for its Heavy-Duty Vehicle and Engine \"Omnibus\" Low NOx Regulation, which sets nitrogen oxide exhaust emission standards for new medium- and heavy-duty engines and vehicles, and an authorization for the parts of that program covering off-road diesel engines. Enacted 2025-06-12 as Public Law 119-17.";
const ENR89 = "https://www.govinfo.gov/content/pkg/BILLS-119hjres89enr/html/BILLS-119hjres89enr.htm";

// H.J.Res. 89 rationales that described H.J.Res. 87's Advanced Clean Trucks rule, rewritten from H.J.Res. 89's own enrolled text.
export const HJRES89_RATIONALES = [
  ["climate_action", "yea_opposes", "Disapproves the EPA waiver for California's Omnibus Low NOx Regulation, which sets nitrogen oxide exhaust emission standards for new medium- and heavy-duty engines and vehicles. A yea strikes that state emission rule."],
  ["energy_production", "yea_supports", "Revokes the Clean Air Act waiver behind California's Omnibus Low NOx Regulation, which sets nitrogen oxide exhaust emission standards for new medium- and heavy-duty engines and vehicles. A yea removes those engine emission standards."],
  ["cost_living", "yea_supports", "Ends California's Omnibus Low NOx Regulation, which sets stricter nitrogen oxide exhaust emission standards for new medium- and heavy-duty engines and vehicles, so buyers are no longer required to purchase engines built to those standards."],
  ["states_federal_power", "yea_opposes", "Disapproves the EPA waiver that let California enforce its Omnibus Low NOx Regulation, its own nitrogen oxide exhaust standards for medium- and heavy-duty engines. A yea strips that state authority, so it is recorded as cutting against state power."],
];

const AIR = [
  { chamber: "house", number: "H.J.Res. 210", type: "resolution", side: "yea_opposes",
    why: "Congressional Review Act resolution that cancels the EPA notice authorizing California's Ocean-Going Vessels At-Berth rule, an air-pollution rule limiting emissions from ships while docked. A yea cancels that emission limit, so it cuts against limiting air pollution. The House passed it 216 to 211 (Roll no. 306) and the Senate 51 to 46 (Record Vote 288).",
    src: "https://www.govinfo.gov/content/pkg/BILLS-119hjres210ih/html/BILLS-119hjres210ih.htm" },
  { chamber: "house", number: "H.J.Res. 213", type: "resolution", side: "yea_opposes",
    why: "Congressional Review Act resolution that cancels the EPA notice authorizing California's Commercial Harbor Craft rule, an air-pollution rule limiting emissions from harbor craft engines. A yea cancels that emission limit, so it cuts against limiting air pollution. The House passed it 214 to 208 (Roll no. 311) and the Senate 50 to 39 (Record Vote 291).",
    src: "https://www.govinfo.gov/content/pkg/BILLS-119hjres213ih/html/BILLS-119hjres213ih.htm" },
  { chamber: "house", number: "H.J.Res. 89", type: "resolution", side: "yea_opposes",
    why: "Congressional Review Act resolution disapproving the EPA waiver for California's Omnibus Low NOx Regulation, which sets nitrogen oxide exhaust emission standards for new medium- and heavy-duty engines and vehicles. A yea strikes those emission limits, so it cuts against limiting air pollution.",
    src: ENR89 },
  { chamber: "house", number: "H.R. 7567", type: "bill", side: "yea_opposes",
    why: "Title XII, Sec. 12422. Sec. 12422 exempts farm tractors and self-propelled farm equipment from Clean Air Act engine emission standards. A yea enacts that exemption, so it cuts against limiting air pollution.",
    src: "https://www.govinfo.gov/content/pkg/BILLS-119hr7567eh/html/BILLS-119hr7567eh.htm" },
  { chamber: "house", number: "H.Amdt. 207", type: "amendment", side: "yea_opposes",
    why: "Spartz amendment to H.R. 7567 exempting agricultural tractors and self-propelled agricultural equipment from the Clean Air Act section 213 emission standards. A yea agrees to the exemption, so it cuts against limiting air pollution. Agreed to 215 to 213 (Roll no. 152).",
    src: "https://www.congress.gov/amendment/119th-congress/house-amendment/207" },
];
const UTAH420 = "Enrolled text allows the Division of Air Quality to complete a best available control technology emissions reduction plan for major halogen sources and sets the process for imposing the resulting controls. A yes vote supports cutting air pollution.";

export function build() {
  const house = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-member-map.json"), "utf8")).map;
  const out = [];
  const P = (s = "") => out.push(s);
  P("-- ────────────────────────────────────────────────────────────────────────────");
  P("-- Post-reset bill mappings (Dec 2026 backlog): air quality mappings, the H.J.Res. 89 title fix, and House Roll 199 on H.Con.Res. 86.");
  P("-- Generated by scripts/gen-post-reset-bills-mappings-migration.mjs. House Roll 199 is read from the official Clerk XML in");
  P("-- scripts/fixtures/house/roll199.xml; House members are linked by bioguide through db/vr-member-map.json. A member the roster");
  P("-- does not hold is counted in the totals and gets no member-vote row.");
  P("--");
  P("-- AIR QUALITY. air_quality goes into dd_issue_keys (ON CONFLICT DO NOTHING), so district threads, polls, voice posts and");
  P("-- letters on this topic are accepted. air_quality rows are added on H.J.Res. 210 and H.J.Res. 213 (California ship and harbor");
  P("-- craft emission rules; left unmapped in 20270101001036 because the key did not exist yet), H.J.Res. 89 (California Omnibus");
  P("-- Low NOx Regulation), H.R. 7567 (Sec. 12422 farm-equipment exemption) and H.Amdt. 207 (the same exemption as an amendment),");
  P("-- and on Utah 2025GS H.B. 420 (halogen emissions plan). Utah 2025GS H.B. 85 is about permits, not emission limits, and is not mapped.");
  P("--");
  P("-- H.J.RES. 89 TITLE. The stored title, short title, summary and rationales described California's Advanced Clean Trucks rule,");
  P("-- which is H.J.Res. 87. H.J.Res. 89's enrolled text disapproves the waiver for California's Omnibus Low NOx Regulation");
  P("-- (" + ENR89 + "). The title is set to the enrolled title.");
  P("--");
  P("-- H.CON.RES. 86. House Roll no. 199 (119th Congress, 2nd session, Jun 3, 2026, On Agreeing to the Resolution, passed 215-208)");
  P("-- is stored on H.Con.Res. 86 beside the Senate vote (Record Vote 184) that 20270101001036 stored.");
  P("-- ────────────────────────────────────────────────────────────────────────────");
  P("-- MERGE ORDER. Migration 20270101001043. Main's highest is 001042. A migration that sorts before one already applied makes");
  P("-- the Netlify preview fail; renumber this one if main moves past it.");
  P("-- NO WEIGHTS. Each separate idea counts 1 on its topic. Mapping rows write only measure, key, side, rationale and source;");
  P("-- weight and is_primary keep their column defaults. No scoring, ground-truth, Evidence Locker or publish rule changes.");
  P("-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in netlify/lib/vr-pack.ts.");
  P("");
  P("INSERT INTO \"dd_issue_keys\" (\"issue_key\") VALUES ('air_quality')");
  P("ON CONFLICT (\"issue_key\") DO NOTHING;");

  // air quality rows
  for (const A of AIR) {
    P("");
    P("-- " + A.number + " · 119th · air_quality (" + A.side + ")");
    P("DO $$");
    P("DECLARE m_id integer;");
    P("BEGIN");
    P("  SELECT id INTO m_id FROM vr_measures");
    P("   WHERE congress = 119 AND chamber = " + q(A.chamber) + " AND number = " + q(A.number) + " AND measure_type = " + q(A.type));
    P("   ORDER BY id LIMIT 1;");
    P("  IF m_id IS NULL THEN RAISE EXCEPTION " + q(A.number + " is not on file; air quality mapping skipped.") + "; END IF;");
    P("  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'air_quality' AND support_meaning = " + q(A.side) + ") THEN");
    P("    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)");
    P("    VALUES (m_id, 'air_quality', " + [q(A.side), q(A.why), q(A.src)].join(", ") + ");");
    P("  END IF;");
    P("END $$;");
  }
  P("");
  P("-- Utah 2025GS H.B. 420 · Halogen Emissions Amendments · air_quality (yea_supports)");
  P("DO $$");
  P("DECLARE m_id integer;");
  P("BEGIN");
  P("  SELECT id INTO m_id FROM vr_measures");
  P("   WHERE number = 'H.B. 420' AND chamber = 'utah house' AND external_ids->>'utahSession' = '2025GS' LIMIT 1;");
  P("  IF m_id IS NULL THEN RAISE EXCEPTION 'Utah 2025GS H.B. 420 is not on file; air quality mapping skipped.'; END IF;");
  P("  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'air_quality' AND support_meaning = 'yea_supports') THEN");
  P("    INSERT INTO vr_measure_issues (measure_id, issue_key, support_meaning, rationale, source_url)");
  P("    VALUES (m_id, 'air_quality', 'yea_supports', " + q(UTAH420) + ", 'https://le.utah.gov/Session/2025/bills/enrolled/HB0420.xml');");
  P("  END IF;");
  P("END $$;");

  // H.J.Res. 89 title fix
  P("");
  P("-- H.J.Res. 89 · 119th · title, short title, summary and rationales corrected to the Omnibus Low NOx Regulation");
  P("UPDATE vr_measures");
  P("   SET title = " + q(HJRES89_TITLE) + ",");
  P("       short_title = " + q(HJRES89_SHORT) + ",");
  P("       summary = " + q(HJRES89_SUMMARY) + ",");
  P("       updated_at = now()");
  P(" WHERE congress = 119 AND chamber = 'house' AND number = 'H.J.Res. 89';");
  for (const [k, side, rat] of HJRES89_RATIONALES) {
    P("UPDATE vr_measure_issues");
    P("   SET rationale = " + q(rat));
    P(" WHERE issue_key = " + q(k) + " AND support_meaning = " + q(side));
    P("   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND chamber = 'house' AND number = 'H.J.Res. 89');").toString();
  }

  // H.Con.Res. 86 roll 199
  const xml = fs.readFileSync(path.join(ROOT, "scripts/fixtures/house/roll199.xml"), "utf8");
  const D = parseHouse(xml);
  const t = tally(D.members);
  const doc = String(D.doc).replace(/\s+/g, " ").trim();
  if (doc !== "H CON RES 86") throw new Error("roll199 document " + doc);
  if (D.session !== 2 || D.roll !== 199) throw new Error("roll199 roll/session mismatch");
  if (D.date !== "3-Jun-2026") throw new Error("roll199 date " + D.date);
  if (D.question !== "On Agreeing to the Resolution") throw new Error("roll199 question " + D.question);
  if (t.yea !== 215 || t.nay !== 208) throw new Error("roll199 tally " + t.yea + "-" + t.nay);
  const flag = (m) => { const v = POS[m.vote], p = t.byParty[m.party]; if (!p || (v !== "yea" && v !== "nay")) return null; return v === (p.yea >= p.nay ? "yea" : "nay") ? "with_party" : "against_party"; };
  const rows = []; const unlinked = [];
  for (const m of D.members) {
    const slug = house[m.id];
    if (!slug) { unlinked.push(m.name + " (" + m.id + ")"); continue; }
    const f = flag(m);
    rows.push("    (rc, " + q(slug) + ", " + q(POS[m.vote] || "not_voting") + ", " + (f ? q(f) : "NULL") + ")");
  }
  P("");
  P("-- H.Con.Res. 86 · 119th · Iran War Powers Resolution · House roll 199");
  P("DO $$");
  P("DECLARE m_id integer; rc integer;");
  P("BEGIN");
  P("  SELECT id INTO m_id FROM vr_measures");
  P("   WHERE congress = 119 AND chamber = 'house' AND number = 'H.Con.Res. 86'");
  P("   ORDER BY id LIMIT 1;");
  P("  IF m_id IS NULL THEN RAISE EXCEPTION 'H.Con.Res. 86 is not on file; House roll 199 not stored.'; END IF;");
  P("  -- house 119/2 roll 199 · 2026-06-03 · On Agreeing to the Resolution H.Con.Res. 86 · Passed (215-208) · " + D.members.length + " voters, " + rows.length + " linked to the roster");
  P("  -- why stored: the House vote that agreed to the resolution, 215 to 208; the Senate agreed 50 to 48 (Record Vote 184).");
  P("  INSERT INTO vr_rollcalls (measure_id, chamber, congress, session, roll_number, vote_date, question, action_type, result, required_majority, totals, source_url, source_label)");
  P("  VALUES (m_id, 'house', 119, 2, 199, TIMESTAMPTZ '2026-06-03T12:00:00-05:00', 'On Agreeing to the Resolution H.Con.Res. 86', 'passage', 'Passed (215-208)', '1/2', " + q(JSON.stringify(t)) + "::jsonb, 'https://clerk.house.gov/evs/2026/roll199.xml', 'U.S. House Clerk')");
  P("  ON CONFLICT (chamber, congress, session, roll_number) DO NOTHING;");
  P("  SELECT id INTO rc FROM vr_rollcalls WHERE chamber = 'house' AND congress = 119 AND session = 2 AND roll_number = 199 LIMIT 1;");
  P("  IF rc IS NULL THEN RAISE EXCEPTION 'house 119/2 roll 199 could not be read back after insert.'; END IF;");
  P("  IF (SELECT measure_id FROM vr_rollcalls WHERE id = rc) <> m_id THEN RAISE EXCEPTION 'house 119/2 roll 199 is stored on a different measure.'; END IF;");
  P("  INSERT INTO vr_member_votes (rollcall_id, politician_id, position, is_party) VALUES");
  P(rows.join(",\n"));
  P("  ON CONFLICT (rollcall_id, politician_id) DO NOTHING;");
  P("END $$;");
  return { sql: out.join("\n") + "\n", stats: { voters: D.members.length, linked: rows.length, unlinked } };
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
    console.log("roll199", stats.voters + " voters, " + stats.linked + " linked; unlinked: " + (stats.unlinked.join(", ") || "none"));
  }
}
