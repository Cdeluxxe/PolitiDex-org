// pipeline-two-db.mjs — database side of Pipeline Two (intake log, publishing,
// review queue, lookups). Every write goes through the caller's db handle, so
// the intake function writes whichever database branch it runs on (a Deploy
// Preview writes its own branch).
import { sql } from "drizzle-orm";

const rowsOf = (res) => (Array.isArray(res) ? res : res?.rows ?? []);

export async function loadExisting(db) {
  const existingRows = new Map();
  for (const r of rowsOf(await db.execute(sql`SELECT s.politician_id, s.issue_key, s.source_url, s.source_label, s.status, s.pipeline_label, s.stance, s.text, s.quote, s.evidence, d.source_date
    FROM pdx_stated_positions s
    LEFT JOIN (SELECT DISTINCT ON (stated_position_id) stated_position_id, source_date
               FROM pdx_pipeline_two_intake WHERE stated_position_id IS NOT NULL
               ORDER BY stated_position_id, id) d ON d.stated_position_id = s.id`))) {
    existingRows.set(`${r.politician_id}|${r.issue_key}`, { sourceUrl: r.source_url, sourceLabel: r.source_label, status: r.status, pipelineLabel: r.pipeline_label, stance: r.stance, text: r.text, quote: r.quote, date: r.source_date, evidence: r.evidence });
  }
  const intakeRows = new Map();
  for (const r of rowsOf(await db.execute(sql`SELECT politician_id, issue_key, source_url, decision, review_status FROM pdx_pipeline_two_intake WHERE decision IN ('published','attached','review') AND review_status <> 'rejected'`))) {
    const k = `${r.politician_id}|${r.issue_key}`;
    if (!intakeRows.has(k)) intakeRows.set(k, []);
    intakeRows.get(k).push({ sourceUrl: r.source_url, decision: r.decision });
  }
  return { existingRows, intakeRows };
}

export function dbStore(db) {
  return {
    async saveIntake(r, batch) {
      const res = rowsOf(await db.execute(sql`
        INSERT INTO pdx_pipeline_two_intake (card_hash, pipeline_label, source_lane, politician_id, issue_key, stance, quote, summary, title,
          source_url, source_label, source_date, confidence, decision, reasons, gates, speaker, ground_truth, batch, conflict)
        VALUES (${r.cardHash}, 'pipeline_two', ${r.lane}, ${r.personId || r.inputPersonId || ""}, ${r.issueKey || ""}, ${r.stance || null}, ${r.quote || ""},
          ${r.summary || null}, ${r.title || null}, ${r.sourceUrl || ""}, ${r.sourceLabel || null}, ${r.date || null}, ${r.confidence},
          ${r.decision}, ${JSON.stringify(r.reasons || [])}::jsonb, ${JSON.stringify(r.gates || {})}::jsonb, ${r.speaker ? JSON.stringify(r.speaker) : null}::jsonb,
          ${r.groundTruth || null}, ${batch || null}, ${r.conflict ? JSON.stringify(r.conflict) : null}::jsonb)
        ON CONFLICT (card_hash) DO NOTHING
        RETURNING id`));
      return { inserted: res.length > 0, id: res[0]?.id ?? null };
    },
    /** Move an intake card to review when publishing it was blocked by an existing row. */
    async markSkipped(id) {
      if (id == null) return null;
      const [row] = rowsOf(await db.execute(sql`
        UPDATE pdx_pipeline_two_intake i
        SET decision = 'review', review_status = 'pending',
            reasons = jsonb_build_array(
              CASE WHEN s.status = 'withdrawn'
                THEN 'a withdrawn card already covers ' || i.politician_id || '|' || i.issue_key || '; not published over it'
                WHEN s.stance = i.stance
                THEN 'a live pipeline card already covers ' || i.politician_id || '|' || i.issue_key || ' from another source; not overwritten'
                ELSE 'an existing database card already covers ' || i.politician_id || '|' || i.issue_key || '; not published over it'
              END),
            conflict = COALESCE(i.conflict,
              CASE WHEN s.status = 'active' AND s.stance <> i.stance THEN jsonb_build_object(
                'type', 'direction_conflict', 'issueKey', i.issue_key,
                'existing', jsonb_build_array(jsonb_build_object(
                  'kind', CASE WHEN s.pipeline_label = 'pipeline_two' THEN 'pipeline_two' ELSE 'pipeline' END,
                  'personId', s.politician_id, 'stance', s.stance,
                  'quote', COALESCE(NULLIF(s.quote, ''), s.text, ''),
                  'sourceUrl', s.source_url, 'sourceLabel', s.source_label,
                  'date', (SELECT p.source_date FROM pdx_pipeline_two_intake p WHERE p.stated_position_id = s.id ORDER BY p.id LIMIT 1)
                )),
                'incoming', jsonb_build_object(
                  'kind', 'pipeline_two', 'personId', i.politician_id, 'stance', i.stance,
                  'quote', i.quote, 'sourceUrl', i.source_url, 'sourceLabel', i.source_label,
                  'date', i.source_date, 'sourceLane', i.source_lane
                )
              ) ELSE NULL END),
            updated_at = now()
        FROM pdx_stated_positions s
        WHERE i.id = ${id} AND i.decision = 'published' AND i.stated_position_id IS NULL
          AND s.politician_id = i.politician_id AND s.issue_key = i.issue_key
        RETURNING i.*`));
      return row || null;
    },
    /** Insert a published card. Never overwrites an existing row for the person and key. */
    async publish(r) {
      const res = rowsOf(await db.execute(sql`
        INSERT INTO pdx_stated_positions (politician_id, issue_key, stance, text, source_url, source_label, confidence, strength,
          strong_count, weak_count, rules_version, status, provenance, evidence, pipeline_label, source_lane, quote, summary)
        VALUES (${r.personId}, ${r.issueKey}, ${r.stance}, ${r.summary || ""}, ${r.sourceUrl}, ${r.sourceLabel || "Source"}, ${r.confidence},
          'strong', 1, 0, 'pipeline-two-v1', 'active', 'pipeline', '[]'::jsonb, 'pipeline_two', ${r.lane}, ${r.quote}, ${r.summary || null})
        ON CONFLICT (politician_id, issue_key) DO NOTHING
        RETURNING id`));
      if (!res.length) return { published: false, reason: "a row already exists for this person and issue; not overwritten" };
      await db.execute(sql`UPDATE pdx_pipeline_two_intake SET stated_position_id = ${res[0].id}, updated_at = now() WHERE card_hash = ${r.cardHash}`);
      return { published: true, id: res[0].id };
    },
  };
}

export async function listIntake(db, { decision = null, lane = null, reviewStatus = null, pid = null, limit = 200 } = {}) {
  return rowsOf(await db.execute(sql`
    SELECT id, card_hash, pipeline_label, source_lane, politician_id, issue_key, stance, quote, summary, title, source_url, source_label,
           source_date, confidence, decision, reasons, gates, speaker, ground_truth, conflict, review_status, review_note, reviewed_by, reviewed_at,
           stated_position_id, batch, created_at
    FROM pdx_pipeline_two_intake
    WHERE pipeline_label = 'pipeline_two'
      AND (${decision}::text IS NULL OR decision = ${decision})
      AND (${lane}::text IS NULL OR source_lane = ${lane})
      AND (${reviewStatus}::text IS NULL OR review_status = ${reviewStatus})
      AND (${pid}::text IS NULL OR politician_id = ${pid})
    ORDER BY created_at DESC, id DESC
    LIMIT ${limit}`));
}

export async function intakeCounts(db) {
  return rowsOf(await db.execute(sql`SELECT decision, review_status, source_lane, count(*)::int AS n FROM pdx_pipeline_two_intake GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`));
}

/**
 * Curator decision on a review-queue card. Approve publishes it into
 * pdx_stated_positions (never over an existing row, never over a locked
 * ground-truth conflict unless the curator says so explicitly). Reject closes it.
 */
export async function reviewIntake(db, { id, action, note = null, by = null }) {
  const [row] = rowsOf(await db.execute(sql`SELECT * FROM pdx_pipeline_two_intake WHERE id = ${id} AND decision IN ('review', 'attached')`));
  if (!row) return { ok: false, status: 404, error: "no review-queue card with that id" };
  if (action === "reject") {
    await db.execute(sql`UPDATE pdx_pipeline_two_intake SET review_status = 'rejected', review_note = ${note}, reviewed_by = ${by}, reviewed_at = now(), updated_at = now() WHERE id = ${id}`);
    return { ok: true, id, review_status: "rejected" };
  }
  if (action !== "approve") return { ok: false, status: 400, error: "action must be approve or reject" };
  if (row.ground_truth && row.ground_truth !== row.stance) return { ok: false, status: 409, error: `contradicts the locked ground-truth stance (${row.ground_truth}); the locked stance is never overwritten` };
  const store = dbStore(db);
  const p = await store.publish({ cardHash: row.card_hash, personId: row.politician_id, issueKey: row.issue_key, stance: row.stance, summary: row.summary, sourceUrl: row.source_url, sourceLabel: row.source_label, confidence: row.confidence, lane: row.source_lane, quote: row.quote });
  if (!p.published) return { ok: false, status: 409, error: p.reason };
  await db.execute(sql`UPDATE pdx_pipeline_two_intake SET review_status = 'approved', decision = 'published', review_note = ${note}, reviewed_by = ${by}, reviewed_at = now(), updated_at = now() WHERE id = ${id}`);
  return { ok: true, id, review_status: "approved", stated_position_id: p.id };
}
