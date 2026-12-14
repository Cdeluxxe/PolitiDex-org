#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-provision-weights-migration.mjs — db/vr-provision-weights.json → SQL
// ─────────────────────────────────────────────────────────────────────────────
// Writes netlify/database/migrations/20270101001005_vr_provision_weights/migration.sql:
// the drizzle-generated DDL (three new vr_measure_provisions columns) followed by
// one UPDATE per provision row setting its weight level and reason. Rows are found
// by bill (congress + number) and label, never by id, so the pass lands the same
// way on every database. A row the database does not hold is a no-op.
//
//   node scripts/gen-provision-weights-migration.mjs           # write
//   node scripts/gen-provision-weights-migration.mjs --check   # exit 1 if stale
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const MIGRATION = "netlify/database/migrations/20270101001005_vr_provision_weights/migration.sql";
export const LEVELS = [0, 1, 2, 4];
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";

export const CBO_61570 = "https://www.cbo.gov/publication/61570";
export const CBO_DEFICIT_DESCRIPTION =
  "CBO estimate, not bill text: CBO projects the law adds $3.4 trillion to federal deficits over 2025–2034 (net, relative to its January 2025 baseline).";

export function buildSql(data) {
  const out = [];
  out.push(`-- ─────────────────────────────────────────────────────────────────────────────
-- Provision weights — vr_measure_provisions.weight_level / weight_reason / removed
-- ─────────────────────────────────────────────────────────────────────────────
-- Approved by the owner Dec 9, 2026. Each provision row gets a level for how
-- strongly it pushes on its topic: 0 neutral (tag-only), 1 minor, 2 standard,
-- 4 major. Minor = a clear side with a small effect (a pilot, a short extension, a
-- sense of Congress with a position). Standard = a real change for a limited group
-- or area. Major = a broad change in rights or rules, or more than $1 billion per
-- CBO. A bill's weight on a topic is the sum of its live (not removed, level > 0)
-- provisions on that topic and direction, with no per-bill cap. A scored mapping
-- with no leveled provision counts at the standard default (2). Read by
-- netlify/lib/vr-provision-weights.ts.
--
-- \`removed\` marks a provision struck before passage. It is shown as removed and
-- never scored. The three H.R. 7567 pesticide rows that said "(removed)" only in
-- their text get the real flag here.
--
-- GENERATED from db/vr-provision-weights.json by
-- scripts/gen-provision-weights-migration.mjs. Edit the JSON and regenerate.
--
-- MERGE ORDER: Netlify DB rejects an out-of-order migration. This number sorts
-- after 20270101001000..001004. If a lower-numbered open migration has not merged
-- when this one does, renumber that one first.`);
  out.push(`ALTER TABLE "vr_measure_provisions" ADD COLUMN "weight_level" integer;--> statement-breakpoint
ALTER TABLE "vr_measure_provisions" ADD COLUMN "weight_reason" text;--> statement-breakpoint
ALTER TABLE "vr_measure_provisions" ADD COLUMN "removed" boolean DEFAULT false NOT NULL;--> statement-breakpoint`);
  const body = [];
  body.push(`DO $$
DECLARE
  m_hr1 integer;
  CBO_61570 text := ${q(CBO_61570)};
  n integer := 0;
  k integer;
BEGIN
  SELECT id INTO m_hr1 FROM vr_measures
   WHERE number = 'H.R. 1' AND congress = 119 AND chamber = 'house' LIMIT 1;
  IF m_hr1 IS NULL THEN
    SELECT id INTO m_hr1 FROM vr_measures WHERE number = 'H.R. 1' AND congress = 119 LIMIT 1;
  END IF;
`);
  for (const r of data.rows) {
    if (!LEVELS.includes(r.level)) throw new Error(`bad level ${r.level} on ${r.number} ${r.label}`);
    if (!r.reason || !r.reason.trim()) throw new Error(`no reason on ${r.number} ${r.label}`);
    const isHr1 = r.congress === 119 && r.number === "H.R. 1";
    const sets = [`weight_level = ${r.level}`, `weight_reason = ${q(r.reason)}`];
    if (r.removed) sets.push("removed = true");
    if (isHr1 && r.label === "Deficit impact") {
      sets.push(`description = ${q(CBO_DEFICIT_DESCRIPTION)}`, "source_url = CBO_61570");
    }
    if (r.removed) {
      // The removed rows' text called the amendment "bipartisan"; the site does not use party framing.
      sets.push("description = replace(replace(description, 'a bipartisan amendment', 'an amendment'), 'the same bipartisan amendment', 'the same amendment')");
    }
    const where = isHr1
      ? `measure_id = m_hr1 AND label = ${q(r.label)}`
      : `measure_id IN (SELECT id FROM vr_measures WHERE congress = ${r.congress} AND number = ${q(r.number)}) AND label = ${q(r.label)}`;
    body.push(`  -- ${r.congress} ${r.number} · ${r.label.replace(/\n/g, " ")} → ${data.levels[String(r.level)]}${r.removed ? " (removed)" : ""}
  UPDATE vr_measure_provisions
     SET ${sets.join(",\n         ")}
   WHERE ${where};
  GET DIAGNOSTICS k = ROW_COUNT; n := n + k;
`);
  }
  body.push(`  RAISE NOTICE 'provision weights: % row(s) leveled', n;
END $$;
`);
  out.push(body.join("\n"));
  return out.join("\n\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = JSON.parse(readFileSync(join(ROOT, "db/vr-provision-weights.json"), "utf8"));
  const sql = buildSql(data);
  const p = join(ROOT, MIGRATION);
  if (process.argv.includes("--check")) {
    const cur = readFileSync(p, "utf8");
    if (cur !== sql) { console.error("✗ migration is stale — run node scripts/gen-provision-weights-migration.mjs"); process.exit(1); }
    console.log("✓ migration matches db/vr-provision-weights.json");
  } else { writeFileSync(p, sql); console.log("wrote", MIGRATION, data.rows.length, "rows"); }
}
