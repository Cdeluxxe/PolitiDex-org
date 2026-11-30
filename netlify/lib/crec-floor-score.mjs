// crec-floor-score.mjs — LOG-ONLY stance scoring of stored Congressional Record
// floor remarks.
//
// Reads remarks the floor-speech engine already stored (crec_floor_remarks) and
// runs the EXISTING stance scorer on each one's raw text, through the same path
// the raw-ingest job uses for a page with no filed topic:
//   targetTopic (raw-ingest-fresh.mjs) picks the page topic from the text's own
//   signal → logCandidateStances (stance-score-core.mjs) scores that topic and
//   every other topic under the cross-topic rules (R9/R13/R17), with the same
//   actor attribution (own words vs. quoted / named others) and the same R8
//   floor-speech source rule (the govinfo CREC link marks it a floor speech).
//
// Scoring itself writes nothing. When the pass is given a `promote` step
// (crec-floor-promote.mjs, turned on by the scheduled entry point), each clear
// candidate is then offered to the existing Evidence Locker writer under the
// same thresholds and rules as campaign-page candidates. No ground-truth file
// is ever written and no stored remark is changed. Remarks not linked to a
// roster politician are skipped (the scorer needs to know whose words they
// are). A scorer or promotion error on one remark is logged and counted, and
// the pass moves on.

import { logCandidateStances, RULES_VERSION } from "./stance-score-core.mjs";
import { targetTopic } from "./raw-ingest-fresh.mjs";

export const SCORE_STATE_STORE = "crec-floor-score-state";
export const SCORE_STATE_KEY = "state-v1";
export const SOURCE_TYPE = "floor speech (Congressional Record)";
// The scorer's fallback page topic for a page with no clear topic signal (the
// raw-ingest discovery default). Only the page's own topic falls back to it; a
// candidate on it still has to clear the same rules as any other.
export const DEFAULT_TOPIC = "cost_living";

const CLEAR = (c) => c && c.position && c.position !== "no clear position";

/**
 * The scorer reads paragraphs; the Record prints hard-wrapped lines with a
 * two-space indent opening each paragraph. Re-flow into one line per paragraph
 * (blank line between). The stored text is not touched — this is a copy.
 */
export function reflow(text) {
  const paras = [];
  let cur = [];
  for (const line of String(text || "").replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*$/.test(line) || /^  \S/.test(line)) { if (cur.length) paras.push(cur.join(" ")); cur = []; }
    if (!/^\s*$/.test(line)) cur.push(line.trim());
  }
  if (cur.length) paras.push(cur.join(" "));
  return paras.map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n\n");
}

/** The raw-record shape the scorer reads, built from one stored remark. */
export function remarkRecord(r) {
  return {
    url: r.sourceUrl,
    final_url: r.sourceUrl,
    fetched_at: (r.fetchedAt instanceof Date ? r.fetchedAt.toISOString() : r.fetchedAt) || new Date().toISOString(),
    source_type: SOURCE_TYPE,
    // "discovered-" = a page with no filed topic, so targetTopic reads the topic
    // from the text itself (raw-ingest-fresh.mjs isUntargeted).
    source_id: `discovered-crec-${r.id}`,
    politician_id: r.politicianId,
    topic: DEFAULT_TOPIC,
    title: r.granuleTitle || "",
    body: reflow(r.rawText),
  };
}

/** One remark → { status: "skipped"|"error"|"scored", clear: [candidate…] }. Never throws. */
export function scoreRemark(r, { log = console.log } = {}) {
  if (!r || !r.politicianId) return { status: "skipped", clear: [] };
  try {
    let rec = remarkRecord(r);
    const tg = targetTopic(rec);
    if (tg && tg.topic && tg.topic !== rec.topic) rec = { ...rec, topic: tg.topic };
    // The scorer's own per-topic lines are detail; this pass logs its own
    // candidate lines. Scorer ERROR lines are kept.
    let scorerError = null;
    const quiet = (l) => { if (/^stance-score: ERROR/.test(l)) { scorerError = l; log(l); } };
    const cands = logCandidateStances(rec, { log: quiet }) || [];
    const clear = cands.filter(CLEAR);
    for (const c of clear) {
      log(`crec-score: candidate ${JSON.stringify({
        remark_id: r.id,
        politician_id: c.politician_id,
        topic: c.topic,
        position: c.position,
        confidence: c.confidence,
        reason: c.confidence_reason,
        record_date: r.recordDate,
        chamber: r.chamber,
        url: r.sourceUrl,
        rules_version: c.rules_version,
      })}`);
    }
    if (scorerError && !cands.length) return { status: "error", clear: [] };
    return { status: "scored", clear, rec };
  } catch (e) {
    log(`crec-score: ERROR remark ${r.id} — ${e?.message || e}`);
    return { status: "error", clear: [] };
  }
}

export function emptyScoreReport() {
  return { read: 0, scored: 0, clear: 0, candidates: 0, skippedUnlinked: 0, errors: 0, lastId: 0, more: false, rulesVersion: RULES_VERSION,
    promote: false, promoted: 0, promoteSkipped: 0, promoteErrors: 0, promotedItems: [] };
}

export function scoreSummaryLine(r) {
  return `crec-score: remarks scored ${r.scored}, clear position ${r.clear} (${r.candidates} candidate line(s)); ` +
    `skipped unlinked ${r.skippedUnlinked}; errors ${r.errors}; cursor at remark ${r.lastId}` +
    `${r.more ? " — more waiting" : ""}. ` +
    (r.promote
      ? `Evidence Locker: ${r.promoted} promoted, ${r.promoteSkipped} not promoted, ${r.promoteErrors} promotion error(s).`
      : "Log only: nothing written to any stance store.");
}

/**
 * One pass over remarks stored after the cursor.
 * repo.remarksAfter(lastId, limit) → stored rows in id order.
 * state: { lastId } (Blobs). Returns { report, state }.
 */
export async function runCrecScore({ repo, state, budgetMs = 20_000, batch = 50, log = console.log, promote = null }) {
  const started = Date.now();
  const report = emptyScoreReport();
  report.promote = typeof promote === "function";
  let lastId = Number(state?.lastId) || 0;
  report.lastId = lastId;
  let more = true;
  while (more && Date.now() - started < budgetMs) {
    let rows;
    try { rows = await repo.remarksAfter(lastId, batch); }
    catch (e) { log(`crec-score: ERROR reading remarks — ${e?.message || e}`); report.errors++; break; }
    more = rows.length >= batch;
    for (const r of rows) {
      if (Date.now() - started >= budgetMs) { more = true; break; }
      report.read++;
      const out = scoreRemark(r, { log });
      if (out.status === "skipped") report.skippedUnlinked++;
      else if (out.status === "error") report.errors++;
      else {
        report.scored++;
        if (out.clear.length) {
          report.clear++; report.candidates += out.clear.length;
          // Promotion runs after scoring and is fully contained: a failure is
          // counted and the pass (and the cursor) move on.
          if (report.promote) {
            try {
              const p = (await promote(r, out.rec, out.clear)) || {};
              report.promoted += (p.promoted || []).length;
              report.promotedItems.push(...(p.promoted || []));
              report.promoteSkipped += p.skipped || 0;
              report.promoteErrors += p.errors || 0;
            } catch (e) {
              report.promoteErrors++;
              log(`crec-promote: ERROR remark ${r.id} — ${e?.message || e}`);
            }
          }
        }
      }
      lastId = r.id;
    }
  }
  report.lastId = lastId;
  report.more = more;
  return { report, state: { lastId, rulesVersion: RULES_VERSION, updatedAt: new Date().toISOString() } };
}
