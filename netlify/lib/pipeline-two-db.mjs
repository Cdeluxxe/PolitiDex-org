// pipeline-two-db.mjs — database side of Pipeline Two (intake log, publishing,
// review queue, lookups). Every write goes through the caller's db handle, so
// the intake function writes whichever database branch it runs on (a Deploy
// Preview writes its own branch).
import { sql } from "drizzle-orm";
import pipelineTwoQuoteReview from "./pipeline-two-quote-review.json" with { type: "json" };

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
  for (const r of rowsOf(await db.execute(sql`SELECT id, card_hash, politician_id, issue_key, source_url, source_label, source_date, stance, quote, decision, reasons, review_status FROM pdx_pipeline_two_intake WHERE decision IN ('published','attached','review') AND review_status <> 'rejected' ORDER BY id`))) {
    const k = `${r.politician_id}|${r.issue_key}`;
    if (!intakeRows.has(k)) intakeRows.set(k, []);
    intakeRows.get(k).push({
      id: r.id, cardHash: r.card_hash, sourceUrl: r.source_url, sourceLabel: r.source_label,
      date: r.source_date, stance: r.stance, quote: r.quote, decision: r.decision,
      reasons: r.reasons, reviewStatus: r.review_status,
    });
  }
  return { existingRows, intakeRows };
}

function reviewedPipelineTwoText(r) {
  const review = pipelineTwoQuoteReview[r.personId + "|" + r.issueKey];
  const quote = String(r.quote || "").trim().replace(/^[“"]+|[”"]+$/g, "");
  if (review && review.quote === quote) return review.text;
  return r.quote || r.summary || "";
}

export function dbStore(db) {
  return {
    async saveIntake(r, batch) {
      if (r.retryId != null) {
        // Reevaluate only the same pending card, and never overwrite a curator decision.
        if (!["published", "attached", "review"].includes(r.decision)) return { inserted: false, id: null };
        const retried = rowsOf(await db.execute(sql`
          UPDATE pdx_pipeline_two_intake
          SET decision = ${r.decision}, reasons = ${JSON.stringify(r.reasons || [])}::jsonb,
              gates = ${JSON.stringify(r.gates || {})}::jsonb,
              speaker = ${r.speaker ? JSON.stringify(r.speaker) : null}::jsonb,
              summary = ${r.summary || null}, confidence = ${r.confidence},
              ground_truth = ${r.groundTruth || null},
              conflict = ${r.conflict ? JSON.stringify(r.conflict) : null}::jsonb,
              updated_at = now()
          WHERE id = ${r.retryId} AND card_hash = ${r.cardHash} AND pipeline_label = 'pipeline_two'
            AND decision = 'review' AND review_status = 'pending' AND stance = ${r.stance}
            AND (reasons = jsonb_build_array('Pipeline Two already holds ' || politician_id || '|' || issue_key || ' from another source')
              OR reasons = jsonb_build_array('this batch already has ' || politician_id || '|' || issue_key || ' from another source'))
          RETURNING id`));
        return { inserted: retried.length > 0, id: retried[0]?.id ?? null };
      }
      const recoveryConflict = ["published", "attached", "review"].includes(r.decision)
        ? sql`
        ON CONFLICT (card_hash) DO UPDATE
        SET decision = EXCLUDED.decision, reasons = EXCLUDED.reasons, gates = EXCLUDED.gates,
            speaker = EXCLUDED.speaker, summary = EXCLUDED.summary, confidence = EXCLUDED.confidence,
            ground_truth = EXCLUDED.ground_truth, conflict = EXCLUDED.conflict,
            batch = EXCLUDED.batch, updated_at = now()
        WHERE pdx_pipeline_two_intake.pipeline_label = 'pipeline_two'
          AND pdx_pipeline_two_intake.decision = 'duplicate'
          AND pdx_pipeline_two_intake.review_status = 'pending'
          AND pdx_pipeline_two_intake.reviewed_by IS NULL
          AND pdx_pipeline_two_intake.reviewed_at IS NULL
          AND pdx_pipeline_two_intake.review_note IS NULL
          AND pdx_pipeline_two_intake.stated_position_id IS NULL
          AND pdx_pipeline_two_intake.politician_id = EXCLUDED.politician_id
          AND pdx_pipeline_two_intake.issue_key = EXCLUDED.issue_key
          AND pdx_pipeline_two_intake.stance = EXCLUDED.stance
          AND EXCLUDED.decision IN ('published', 'attached', 'review')
          AND pdx_pipeline_two_intake.reasons IN (
            '["already a live card from the same source"]'::jsonb,
            '["already taken in by Pipeline Two from the same source"]'::jsonb,
            '["duplicate within this batch (same person, key and source)"]'::jsonb,
            '["the existing card already cites this source and quote"]'::jsonb
          )
`
        : sql`ON CONFLICT (card_hash) DO NOTHING`;
      // Preserve existing intake rows, except unreviewed duplicates discarded by
      // the former source-only or fuzzy rules. A resend must pass today's gates
      // before that old duplicate can become supporting evidence or a review.
      const res = rowsOf(await db.execute(sql`
        INSERT INTO pdx_pipeline_two_intake (card_hash, pipeline_label, source_lane, politician_id, issue_key, stance, quote, summary, title,
          source_url, source_label, source_date, confidence, decision, reasons, gates, speaker, ground_truth, batch, conflict)
        VALUES (${r.cardHash}, 'pipeline_two', ${r.lane}, ${r.personId || r.inputPersonId || ""}, ${r.issueKey || ""}, ${r.stance || null}, ${r.quote || ""},
          ${r.summary || null}, ${r.title || null}, ${r.sourceUrl || ""}, ${r.sourceLabel || null}, ${r.date || null}, ${r.confidence},
          ${r.decision}, ${JSON.stringify(r.reasons || [])}::jsonb, ${JSON.stringify(r.gates || {})}::jsonb, ${r.speaker ? JSON.stringify(r.speaker) : null}::jsonb,
          ${r.groundTruth || null}, ${batch || null}, ${r.conflict ? JSON.stringify(r.conflict) : null}::jsonb)
        ${recoveryConflict}
        RETURNING id`));
      if (!res.length && r.retryRequested && ["published", "attached", "review"].includes(r.decision)) {
        // Recover a card automatically rejected only because its quote or speaker
        // could not be verified. The card has just passed every gate again.
        const recovered = rowsOf(await db.execute(sql`
          UPDATE pdx_pipeline_two_intake i
          SET decision = ${r.decision}, reasons = ${JSON.stringify(r.reasons || [])}::jsonb,
              gates = ${JSON.stringify(r.gates || {})}::jsonb,
              speaker = ${r.speaker ? JSON.stringify(r.speaker) : null}::jsonb,
              summary = ${r.summary || null}, confidence = ${r.confidence},
              ground_truth = ${r.groundTruth || null},
              conflict = ${r.conflict ? JSON.stringify(r.conflict) : null}::jsonb,
              updated_at = now()
          WHERE i.card_hash = ${r.cardHash} AND i.pipeline_label = 'pipeline_two'
            AND i.decision = 'rejected' AND i.review_status = 'pending'
            AND i.reviewed_by IS NULL AND i.reviewed_at IS NULL AND i.stated_position_id IS NULL
            AND i.politician_id = ${r.personId} AND i.issue_key = ${r.issueKey} AND i.stance = ${r.stance}
            AND jsonb_array_length(CASE WHEN jsonb_typeof(i.reasons) = 'array' THEN i.reasons ELSE '[]'::jsonb END) > 0
            AND NOT EXISTS (
              SELECT 1 FROM jsonb_array_elements_text(
                CASE WHEN jsonb_typeof(i.reasons) = 'array' THEN i.reasons ELSE '[]'::jsonb END
              ) AS reason(value)
              WHERE NOT (
                starts_with(reason.value, 'quote is not verbatim in the primary source')
                OR reason.value = 'primary source text could not be fetched, so the quote cannot be verified'
                OR (starts_with(reason.value, 'quote is spoken by someone else in the transcript (') AND ${r.speaker?.status === "match"}::boolean)
              )
            )
          RETURNING i.id`));
        return { inserted: recovered.length > 0, id: recovered[0]?.id ?? null };
      }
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
        VALUES (${r.personId}, ${r.issueKey}, ${r.stance}, ${reviewedPipelineTwoText(r)}, ${r.sourceUrl}, ${r.sourceLabel || "Source"}, ${r.confidence},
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
