// Private conflict records for older intake rows that conflict with a curated card.
import curatedPairs from "./pipeline-two-curated-pairs.json" with { type: "json" };
import curatedEvidence from "./pipeline-two-curated-evidence.json" with { type: "json" };
import shareIndex from "../../db/share-index.json" with { type: "json" };
import { sql } from "drizzle-orm";

let index = null;
function curatedIndex() {
  if (!index) index = new Map(curatedPairs.map((p, i) => [p, curatedEvidence[i] || []]));
  return index;
}
const DIRS = ["support", "oppose", "mixed"];

export function legacyCuratedConflicts(r) {
  if (!r || r.decision === "rejected" || !DIRS.includes(r.stance)) return null;
  const aliases = shareIndex.personAliases || {};
  const ids = [r.politician_id, ...Object.entries(aliases).filter(([, v]) => v === r.politician_id).map(([a]) => a)];
  const existing = [];
  for (const a of ids) for (const [stance, quote, sourceUrl, sourceLabel, date] of curatedIndex().get(a + "|" + r.issue_key) || []) {
    if (DIRS.includes(stance) && stance !== r.stance) existing.push({ kind: "curated", personId: a, stance, quote, sourceUrl, sourceLabel, date });
  }
  if (!existing.length) return null;
  return {
    type: "direction_conflict", existing,
    incoming: { kind: "pipeline_two", personId: r.politician_id, stance: r.stance, quote: r.quote,
      sourceUrl: r.source_url, sourceLabel: r.source_label, date: r.source_date, sourceLane: r.source_lane },
  };
}

// Called only by a writing intake request, never by a dry run.
export async function persistLegacyCuratedConflicts(db) {
  const res = await db.execute(sql`SELECT id, politician_id, issue_key, stance, quote, source_url, source_label, source_date, source_lane, decision
    FROM pdx_pipeline_two_intake
    WHERE pipeline_label = 'pipeline_two' AND conflict IS NULL AND decision IN ('review', 'attached')`);
  const rows = Array.isArray(res) ? res : res?.rows ?? [];
  let n = 0;
  for (const r of rows) {
    const c = legacyCuratedConflicts(r);
    if (!c) continue;
    await db.execute(sql`UPDATE pdx_pipeline_two_intake SET conflict = ${JSON.stringify(c)}::jsonb, updated_at = now() WHERE id = ${r.id} AND conflict IS NULL`);
    n++;
  }
  return n;
}
