// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-score-gate.mjs — what a stored page may hand to the scorer
// ─────────────────────────────────────────────────────────────────────────────
// The raw record is always stored in full (raw-ingest-core.mjs pullOne). This
// gate only decides what the SCORER reads, before scoring starts:
//
//   · BINARY / PDF → not scored. A PDF, image, archive or other binary
//     response fetched as text is no readable page. On 2026-11-29 one such
//     body (a 1.08 MB CMS PDF) tied up the scorer for 37 s or more in
//     production, and every run was killed at 60 s. Such a body never yields
//     an item anyway (the Locker writer drops an excerpt with no readable
//     text), so skipping it changes no outcome.
//   · OVERSIZED → scored on a bounded copy. Scoring time grows with the raw
//     size. A page over MAX_SCORE_BODY_CHARS first loses the blocks the scorer
//     throws away anyway (scripts other than JSON-LD, styles, noscript, svg,
//     comments). If it is still over the cap, it is cut at the cap, on a tag
//     boundary, so <head> (title) and the top of the page stay.
//
// Scoring rules are unchanged: the scorer reads a shorter input, nothing else.
// Video and speech transcripts (rec.type set) are not pages, so they pass through
// unchanged. Their own builders already bound them.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Most page-source characters the scorer reads from one page. Counted on the
 * markup, which runs 3–10× the readable text: 600 KB of source is well under
 * 200 KB of text and scores in about a second. A tighter 200 KB source cap was
 * tried on the 2 MB Evers newsroom page and lost a strong item that sits past
 * the first 600 KB.
 */
export const MAX_SCORE_BODY_CHARS = 600_000;
/** Sample checked for binary bytes, and the share of control characters that marks it binary. */
export const BINARY_SAMPLE_CHARS = 16_384;
export const BINARY_CONTROL_SHARE = 0.05;

const BINARY_TYPE = /^\s*(?:application\/(?:pdf|x-pdf|octet-stream|zip|x-zip-compressed|gzip|x-gzip|x-tar|msword|vnd\.ms-|vnd\.openxmlformats|vnd\.oasis)|image\/|audio\/|video\/|font\/)/i;

const isControl = (n) => n === 0xfffd || n < 9 || (n > 13 && n < 32) || n === 0x7f;

/** Why a stored page is binary / PDF data (a short reason), or null when it is text. */
export function binaryReason(rec) {
  const ct = String(rec?.content_type || "");
  if (BINARY_TYPE.test(ct)) return `content-type ${ct.split(";")[0].trim()}`;
  const body = typeof rec?.body === "string" ? rec.body : "";
  if (/^\s{0,16}%PDF-/.test(body.slice(0, 64))) return "PDF data (%PDF- header)";
  const sample = body.slice(0, BINARY_SAMPLE_CHARS);
  if (!sample.length) return null;
  let bad = 0;
  for (let i = 0; i < sample.length; i++) if (isControl(sample.charCodeAt(i))) bad++;
  const share = bad / sample.length;
  return share >= BINARY_CONTROL_SHARE ? `${Math.round(share * 100)}% control / replacement characters in the first ${sample.length} chars` : null;
}

/**
 * The body the scorer reads: unchanged when it fits; otherwise stripped of
 * script / style / noscript / svg / comment blocks and, if still too long, cut
 * at `max` on a tag boundary. Returns { body, truncated, from, to, stripped }.
 */
export function scoringBody(body, max = MAX_SCORE_BODY_CHARS) {
  const s = String(body ?? "");
  if (s.length <= max) return { body: s, truncated: false, from: s.length, to: s.length, stripped: false };
  const lean = s
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<(style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  if (lean.length <= max) return { body: lean, truncated: false, from: s.length, to: lean.length, stripped: true };
  let cut = lean.slice(0, max);
  // Never end inside a tag: back off to the last ">" (if one is near the end).
  const lt = cut.lastIndexOf("<");
  if (lt > cut.lastIndexOf(">") && lt > max - 4_096) cut = cut.slice(0, lt);
  return { body: cut, truncated: true, from: s.length, to: cut.length, stripped: lean.length < s.length };
}

/**
 * The gate. → { skip: reason } (do not score) or { rec, note } where `rec` is
 * the record to score (the same object when nothing changed) and `note` a log
 * fragment when the body was bounded.
 */
export function gateForScoring(rec, { max = MAX_SCORE_BODY_CHARS } = {}) {
  if (!rec || rec.type) return { rec, note: null };
  const bin = binaryReason(rec);
  if (bin) return { skip: `binary / PDF content (${bin}, ${String(rec.body || "").length} chars)` };
  const b = scoringBody(rec.body, max);
  if (b.body === rec.body) return { rec, note: null };
  const note = b.truncated
    ? `oversized page: ${b.from} chars → first ${b.to} chars scored${b.stripped ? " (after dropping script / style blocks)" : ""}, cap ${max}`
    : `oversized page: ${b.from} chars → ${b.to} chars after dropping script / style blocks (whole text scored), cap ${max}`;
  return { rec: Object.freeze({ ...rec, body: b.body, body_chars: b.body.length, scored_body: { from: b.from, to: b.to, truncated: b.truncated } }), note };
}

/** One log line for a gated page (null when the page passed unchanged). */
export function gateLine(prefix, rec, g) {
  const id = `${rec?.politician_id}|${rec?.topic}${rec?.source_id ? "|" + rec.source_id : ""}`;
  if (g.skip) return `${prefix}: SKIP-UNREADABLE ${id} ${rec?.url} — ${g.skip}; not scored, counted as fetched`;
  if (g.note) return `${prefix}: ${g.rec.scored_body?.truncated ? "TRUNCATED" : "TRIMMED"} ${id} ${rec?.url} — ${g.note}`;
  return null;
}
