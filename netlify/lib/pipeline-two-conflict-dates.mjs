// Recover the statement date of older Evidence Locker cards in private conflict
// records. Capture time is never substituted for the date of a statement.
import { sql } from "drizzle-orm";

const rowsOf = (res) => (Array.isArray(res) ? res : res?.rows ?? []);

export function lockerStatementDate(doc) {
  if (!doc) return null;
  if (doc.stated_date) return String(doc.stated_date);
  if (doc.statement_date && doc.statement_date_source && doc.statement_date_source !== "fetch_time") return String(doc.statement_date);
  if (doc.floor_remark?.date) return String(doc.floor_remark.date);
  return null;
}

export async function fillConflictDates(db, conflict, readDoc) {
  if (!conflict || !Array.isArray(conflict.existing)) return conflict;
  let changed = false;
  const existing = [];
  for (const e of conflict.existing) {
    let next = e;
    if (e && !e.date && e.kind === "pipeline") {
      try {
        let keys = Array.isArray(e.evidenceKeys) ? e.evidenceKeys : [];
        if (!keys.length) {
          const [s] = rowsOf(await db.execute(sql`
            SELECT evidence FROM pdx_stated_positions
            WHERE politician_id = ${conflict.incoming?.personId || e.personId}
              AND issue_key = ${conflict.issueKey || ""}
              AND source_url = ${e.sourceUrl || ""}
            LIMIT 1`));
          keys = Array.isArray(s?.evidence) ? s.evidence : [];
        }
        const docs = await Promise.all(keys.slice(0, 30).map(async (key) => {
          if (typeof key !== "string") return null;
          let timer;
          try {
            return await Promise.race([
              readDoc(key),
              new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), 3000); }),
            ]);
          } catch { return null; }
          finally { clearTimeout(timer); }
        }));
        const matching = docs.filter((d) => d && d.link === e.sourceUrl && d.politician_id === e.personId);
        const sameQuote = matching.filter((d) => String(d.excerpt || "").trim() === String(e.quote || "").trim());
        const candidates = sameQuote.length ? sameQuote : matching;
        const dates = [...new Set(candidates.map(lockerStatementDate).filter(Boolean))];
        if (dates.length === 1) {
          next = { ...e, date: dates[0] };
          changed = true;
        }
      } catch (err) {
        console.log("pipeline-two: conflict date lookup skipped " + String(err?.message || err));
      }
    }
    existing.push(next);
  }
  return changed ? { ...conflict, existing } : conflict;
}

export function storeWithConflictDates(db, store, readDoc) {
  return {
    ...store,
    async saveIntake(r, batch) {
      if (r.conflict) r.conflict = await fillConflictDates(db, { ...r.conflict, issueKey: r.issueKey }, readDoc);
      return store.saveIntake(r, batch);
    },
  };
}

export async function backfillConflictDates(db, readDoc, { limit = 30, write = true } = {}) {
  const rows = rowsOf(await db.execute(sql`
    SELECT id, issue_key, conflict FROM pdx_pipeline_two_intake
    WHERE pipeline_label = 'pipeline_two' AND conflict IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(conflict->'existing') = 'array' THEN conflict->'existing' ELSE '[]'::jsonb END) e
        WHERE e->>'kind' = 'pipeline' AND NULLIF(e->>'date', '') IS NULL
      )
    ORDER BY updated_at, id
    LIMIT ${limit}`));
  const filledRows = new Map();
  for (const r of rows) {
    const c = { ...r.conflict, issueKey: r.issue_key };
    const filled = await fillConflictDates(db, c, readDoc);
    if (filled !== c) {
      if (write) await db.execute(sql`UPDATE pdx_pipeline_two_intake SET conflict = ${JSON.stringify(filled)}::jsonb, updated_at = now() WHERE id = ${r.id}`);
      filledRows.set(Number(r.id), filled);
    }
  }
  return filledRows;
}
