// Pipeline Two quotes that support an existing card. The existing card keeps its
// text, direction and primary source; the verified quote is only added to its
// sources. Every read rechecks the current direction.
import { sql } from "drizzle-orm";
import shareIndex from "../../db/share-index.json" with { type: "json" };
import retainedEvidence from "./pipeline-two-retained-evidence.json" with { type: "json" };
import curatedPairs from "./pipeline-two-curated-pairs.json" with { type: "json" };
import curatedDirectionFile from "./pipeline-two-curated-directions.json" with { type: "json" };
import { LOCKED_GROUND_TRUTH_INDEX, lockedLabelFor } from "./locked-ground-truth.mjs";
import { primarySourceRejection } from "./primary-source-gate.mjs";
import { heldOnlyForEarlierIntake } from "./pipeline-two-gates.mjs";
import { normalizedCitationPresent } from "./pipeline-two-evidence-dedupe.mjs";

const CODES = { s: "support", o: "oppose", m: "mixed" };
const CURATED_SET = new Set(curatedPairs);
export const CURATED_DIRECTIONS = new Map(curatedPairs.map((p, i) => [p, CODES[curatedDirectionFile.directions[i]] || null]));

export function existingTarget(ctx, pid, key, rawPid = pid) {
  const aliases = ctx.personAliases || {};
  const ids = [...new Set([pid, rawPid, ...Object.entries(aliases).filter(([, v]) => v === pid).map(([a]) => a)])];
  const hits = ctx.curatedPairs ? ids.filter((a) => ctx.curatedPairs.has(a + "|" + key)) : [];
  if (hits.length) {
    const dirs = hits.map((a) => ctx.curatedDirections?.get(a + "|" + key) || null);
    return { kind: "curated", direction: dirs.every((d) => d && d === dirs[0]) ? dirs[0] : null, ids: hits };
  }
  const row = ctx.existingRows?.get(pid + "|" + key);
  if (row && row.status !== "withdrawn") return { kind: "live", direction: row.stance || null, row };
  return null;
}

export function heldOnlyForExistingCard(r) {
  if (!r || r.decision !== "review" || (r.review_status && r.review_status !== "pending")) return false;
  let reasons = r.reasons;
  if (typeof reasons === "string") { try { reasons = JSON.parse(reasons); } catch { return false; } }
  if (!Array.isArray(reasons) || reasons.length !== 1) return false;
  const why = String(reasons[0]);
  return (why.startsWith("a curated card already covers ") && why.endsWith("; not published over it")) ||
    (why.startsWith("a live pipeline card already covers ") && why.endsWith("from another source; not overwritten")) ||
    heldOnlyForEarlierIntake(r.decision, r.review_status, reasons, r.politician_id + "|" + r.issue_key);
}

export function supportsExisting(r, existingRows) {
  if (!r || r.review_status === "rejected") return false;
  if (r.decision !== "attached" && !heldOnlyForExistingCard(r)) return false;
  if (!["support", "oppose", "mixed"].includes(r.stance) || !String(r.quote || "").trim()) return false;
  const locked = lockedLabelFor(LOCKED_GROUND_TRUTH_INDEX, r.politician_id, r.issue_key);
  if (locked && locked.position !== r.stance) return false;
  if (r.ground_truth && r.ground_truth !== r.stance) return false;
  if (r.confidence == null || Number(r.confidence) < 0.85) return false;
  if (primarySourceRejection({ link: r.source_url, sourceLabel: r.source_label })) return false;
  const target = existingTarget({
    curatedPairs: CURATED_SET, curatedDirections: CURATED_DIRECTIONS,
    personAliases: shareIndex.personAliases || {}, existingRows,
  }, r.politician_id, r.issue_key);
  return !!target && target.direction === r.stance;
}

const rowsOf = (res) => (Array.isArray(res) ? res : res?.rows ?? []);
export async function loadSupportingCandidates(db) {
  return rowsOf(await db.execute(sql`
    SELECT i.id, i.politician_id, i.issue_key, i.stance, i.quote, i.source_url, i.source_label, i.source_date,
           i.source_lane, i.confidence, i.decision, i.review_status, i.reasons, i.ground_truth,
           s.stance AS existing_stance, s.status AS existing_status, s.source_url AS existing_url
    FROM pdx_pipeline_two_intake i
    LEFT JOIN pdx_stated_positions s ON s.politician_id = i.politician_id AND s.issue_key = i.issue_key
    WHERE i.pipeline_label = 'pipeline_two'
      AND (i.decision = 'attached' OR (i.decision = 'review' AND i.review_status = 'pending'
           AND (i.reasons::text LIKE '%already covers%' OR i.reasons::text LIKE '%from another source%')))
      AND i.review_status <> 'rejected'
    ORDER BY i.id`));
}

export function selectSupporting(candidates) {
  const existingRows = new Map();
  for (const r of candidates || []) if (r.existing_status) {
    existingRows.set(r.politician_id + "|" + r.issue_key, { status: r.existing_status, stance: r.existing_stance, sourceUrl: r.existing_url });
  }
  return (candidates || []).filter((r) => supportsExisting(r, existingRows));
}

export function appendSupportingSource(card, entry) {
  const sources = Array.isArray(card.sources) ? card.sources.slice() : [];
  if (!sources.length && card.source) {
    const s = card.source;
    sources.push({ label: s.label || "Source", url: s.url || s.link, link: s.link || s.url,
      excerpt: String(card.text || "").replace(/^[“"]+|[”"]+$/g, "") });
  }
  if (sources.some((s) => s && typeof s === "object" && (s.link || s.url) === entry.link && s.excerpt === entry.excerpt)) return card;
  const citations = [...sources];
  if (card.source && typeof card.source === "object") citations.push({ ...card.source, quote: card.quote || card.source.excerpt || card.source.quote });
  if (Array.isArray(card.timeline)) citations.push(...card.timeline);
  if (normalizedCitationPresent(entry.link || entry.url, entry.excerpt, citations)) return card;
  sources.push(entry);
  return { ...card, sources };
}

// Previous verbatim evidence remains available after a corrected pipeline card
// is republished with a newer verified quote. Only apply to that replacement.
function retainCorrectedEvidence(body) {
  if (!body?.cards) return body;
  let cards = body.cards;
  for (const r of retainedEvidence) {
    const arr = cards[r.pid];
    if (!Array.isArray(arr)) continue;
    const i = arr.findIndex((c) => c.issueKey === r.key && (c.issueStance || c.pos) === r.stance &&
      c.pipelineLabel === "pipeline_two" && c.source?.url === r.replacementUrl);
    if (i < 0) continue;
    if (cards === body.cards) cards = { ...cards };
    const next = arr.slice();
    next[i] = appendSupportingSource(arr[i], r.source);
    cards[r.pid] = next;
  }
  return cards === body.cards ? body : { ...body, cards };
}

export function applySupportingEvidence(body, selected) {
  body = retainCorrectedEvidence(body);
  if (!body || !body.cards || !selected?.length) return body;
  const cards = { ...body.cards };
  const supportingEvidence = {};
  for (const r of selected) {
    const pid = r.politician_id, key = r.issue_key;
    const entry = {
      type: r.source_label || "Source", label: r.source_label || "Source",
      url: r.source_url, link: r.source_url, excerpt: String(r.quote).trim(),
      ...(r.source_date ? { date: r.source_date } : {}),
      pipelineLabel: "pipeline_two", sourceLane: r.source_lane,
    };
    ((supportingEvidence[pid] ??= {})[key] ??= []).push({ stance: r.stance, source: entry });
    const arr = cards[pid];
    if (!Array.isArray(arr)) continue;
    const i = arr.findIndex((c) => c.issueKey === key && (c.issueStance || c.pos) === r.stance);
    if (i < 0) continue;
    const next = arr.slice();
    next[i] = appendSupportingSource(next[i], entry);
    cards[pid] = next;
  }
  return { ...body, cards, supportingEvidence };
}

// Admin uses the same effective decision as public serving.
export function effectiveAdminRows(rows, selected) {
  const ids = new Set(selected.map((r) => Number(r.id)));
  return rows.map((r) => {
    if (ids.has(Number(r.id))) return { ...r, decision: "attached" };
    if (r.decision === "attached") return {
      ...r, decision: "review", review_status: "pending",
      reasons: [...(Array.isArray(r.reasons) ? r.reasons : []), "the existing card no longer agrees with this direction"],
    };
    return r;
  });
}
