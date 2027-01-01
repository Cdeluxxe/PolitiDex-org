// ─────────────────────────────────────────────────────────────────────────────
// pipeline-two-intake-core.mjs — run staged cards through the Pipeline Two gates
// ─────────────────────────────────────────────────────────────────────────────
// Shared by the intake function (netlify/functions/pipeline-two-intake.mts) and
// the local CLI (scripts/pipeline-two-intake.mjs). Loads the bundled reference
// data (share-index people and aliases, canonical issue keys, curated pairs),
// fetches each primary source once, evaluates every card with evaluateCard(),
// and, unless dryRun, records every outcome in pdx_pipeline_two_intake and
// publishes the high-confidence cards into pdx_stated_positions tagged
// pipeline_label = 'pipeline_two'.
// ─────────────────────────────────────────────────────────────────────────────

import shareIndex from "../../db/share-index.json" with { type: "json" };
import issueKeyFile from "../../db/issue-keys.json" with { type: "json" };
import curatedPairsFile from "./pipeline-two-curated-pairs.json" with { type: "json" };
import curatedDirectionsFile from "./pipeline-two-curated-directions.json" with { type: "json" };
import curatedEvidenceFile from "./pipeline-two-curated-evidence.json" with { type: "json" };
import curatedCitationsFile from "./pipeline-two-curated-citations.json" with { type: "json" };
import { createSourceCache, evaluateCard, PIPELINE_TWO, PIPELINE_TWO_VERSION } from "./pipeline-two-gates.mjs";

export const REFERENCE = {
  people: shareIndex.people || {},
  personAliases: shareIndex.personAliases || {},
  issueKeys: new Set(issueKeyFile.keys || []),
  issueLabels: shareIndex.issues || {},
  curatedPairs: new Set(curatedPairsFile),
  curatedDirections: new Map(curatedPairsFile.map((p, i) => [p, ({ s: "support", o: "oppose", m: "mixed" })[curatedDirectionsFile.directions[i]] || null])),
  curatedCitations: new Map(Object.entries(curatedCitationsFile).map(([k, list]) => [k, list.map(([sourceUrl, quote]) => ({ sourceUrl, quote }))])),
  curatedEvidence: new Map(curatedPairsFile.map((p, i) => [p, (curatedEvidenceFile[i] || []).map(([stance, quote, sourceUrl, sourceLabel, date]) => ({ stance, quote, sourceUrl, sourceLabel, date }))])),
};

/** Accepts a staging file ({ cards: [...] }), an array of cards, or { cards, lane }. */
export function cardsOf(body) {
  if (Array.isArray(body)) return { cards: body, lane: null, batch: null };
  if (body && Array.isArray(body.cards)) return { cards: body.cards, lane: body.lane || body.sourceLane || null, batch: body.batch || body.runDate || (body.runTime ? String(body.runTime).slice(0, 10) : null) };
  return { cards: [], lane: null, batch: null };
}

export async function fetchSourceText(url, { fetchImpl = fetch, cache = new Map(), timeoutMs = 15000 } = {}) {
  if (!url) return null;
  if (cache.has(url)) return cache.get(url);
  let text = null;
  try {
    const res = await fetchImpl(url, { headers: { "user-agent": "PolitiDex Pipeline Two (primary source check)", accept: "text/html,text/plain" }, signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) text = await res.text();
  } catch { text = null; }
  cache.set(url, text);
  return text;
}

/**
 * Evaluate a batch. deps: { fetchImpl, existingRows, intakeRows, dryRun, store }
 * store (only when not dryRun): { saveIntake(result, batch), publish(result) }
 */
export async function runIntake(body, { fetchImpl = fetch, existingRows = new Map(), intakeRows = new Map(), dryRun = true, store = null, lane = null, reference = REFERENCE, batchSeen = new Map(), retryReview = false } = {}) {
  const parsed = cardsOf(body);
  const batchLane = lane || parsed.lane;
  const cache = new Map();
  const ctx = { ...reference, existingRows, intakeRows, batchSeen, lane: batchLane, retryReview, sourceCache: createSourceCache() };
  const results = [];
  for (const card of parsed.cards) {
    const url = String(card?.url || card?.sourceUrl || "").trim();
    const sourceText = card?.sourceText ? String(card.sourceText) : await fetchSourceText(url, { fetchImpl, cache });
    const r = evaluateCard(card, { ...ctx, sourceText, sourceIsHtml: card?.sourceText ? false : true });
    results.push(r);
  }
  const writes = { intakeRows: 0, published: 0, publishSkipped: [] };
  if (!dryRun && store) {
    for (const r of results) {
      const saved = await store.saveIntake(retryReview ? { ...r, retryRequested: true } : r, parsed.batch);
      writes.intakeRows += saved?.inserted ? 1 : 0;
      if ((r.retryId != null || (retryReview && r.decision === "published")) && !saved?.inserted) {
        (writes.retrySkipped ??= []).push({ personId: r.personId, issueKey: r.issueKey, reason: "queued card was not changed" });
        continue;
      }
      if (r.decision === "published") {
        const p = await store.publish(r);
        if (p?.published) writes.published++;
        else {
          writes.publishSkipped.push({ personId: r.personId, issueKey: r.issueKey, reason: p?.reason || "not published" });
          if (saved?.inserted && store.markSkipped) {
            const moved = await store.markSkipped(saved.id);
            if (moved) {
              r.decision = "review";
              r.reasons = Array.isArray(moved.reasons) ? moved.reasons : JSON.parse(moved.reasons || "[]");
              r.conflict = moved.conflict || null;
            }
          }
        }
      }
    }
  }
  return { summary: summarize(results), results, writes, dryRun, version: PIPELINE_TWO_VERSION };
}

export function summarize(results) {
  const counts = { total: results.length, published: 0, attached: 0, review: 0, rejected: 0, duplicate: 0 };
  const reasons = { review: {}, rejected: {}, duplicate: {} };
  const lanes = {};
  for (const r of results) {
    counts[r.decision] = (counts[r.decision] || 0) + 1;
    lanes[r.lane] = (lanes[r.lane] || 0) + 1;
    if (reasons[r.decision]) for (const why of r.reasons) {
      const k = why.replace(/: ".*$/, "").replace(/\(.*\)/, "").replace(/ for [a-z0-9_]+ on [a-z0-9_]+$/, "").replace(/ [a-z0-9_]+\|[a-z0-9_]+/, "").trim();
      reasons[r.decision][k] = (reasons[r.decision][k] || 0) + 1;
    }
  }
  return { ...counts, lanes, reasons, pipeline: PIPELINE_TWO };
}
