import { primarySourceRejection } from "./primary-source-gate.mjs";
import pipelineTwoQuoteReview from "./pipeline-two-quote-review.json" with { type: "json" };
// ─────────────────────────────────────────────────────────────────────────────
// stated-positions-core.mjs — Evidence Locker items → promoted stance records
// ─────────────────────────────────────────────────────────────────────────────
// The promotion step. The raw-ingest cron writes Evidence Locker items (what a
// politician SAID, read by the stance scorer); this module turns the items one
// politician holds into AT MOST ONE stance record per issue key, and syncs those
// records into the pdx_stated_positions table. GET /api/stated-positions serves
// them as stance cards in the ISSUE_STANCE_DATA shape, and stance-helpers.js
// merges them into _resolveStanceList / _polPositionMap — the one chokepoint
// every stance surface reads.
//
// CONSISTENCY (phase9-v1). Every promoted record carries a consistency signal
// (stanceConsistency), read from the same entries the promotion reads:
//   · steady — two or more strong items on the leading side and no solid
//              evidence the other way (a stray item on the other side is
//              counted — "same position in 14 of 15 items" — not hidden);
//   · mixed  — solid evidence on BOTH sides (each side at level 2: one strong
//              item, or PROMOTE_WEAK_N weak items, and the smaller side at
//              least MIXED_MIN_SHARE of the clear items or MIXED_MIN_STRONG
//              strong items), or a clear change over time (dated items: at
//              least SHIFT_MIN_ITEMS on one side, then at least as many on the
//              other, the later side holding a strong item);
//   · thin   — anything else: one or two items, or only weak evidence.
// Contradictions are not errors: when both sides are solid the issue is
// promoted as a MIXED stance (it used to be dropped as an even split) and the
// card says how often the politician kept the same position.
//
// THE THRESHOLDS ARE profile-locker.js promotedStance()'s, unchanged:
//   · an item's strength is strengthOf(): strong = clear support/oppose at
//     confidence ≥ 0.8 (or no confidence given), weak = clear at 0.3–0.79,
//     anything else is a mention and never a stance;
//   · per issue and side, level 2 = at least one strong item OR
//     PROMOTE_WEAK_N (3) weak items; level 1 = at least one weak item;
//   · the higher level wins; equal levels promote nothing, EXCEPT both sides
//     at level 2: a 'mixed' stance when the consistency signal is Mixed, else
//     the majority side (phase9-v1).
// The items read are exactly the ones the Locker endpoint serves: hidden items
// dropped, older items regraded, one claim restated under several keys served
// once, pages that are not the politician's own and site-menu text dropped, and
// one sentence quoted from several pages counted once (ownEvidenceRows,
// locker-own-v1; listLockerEntries in evidence-locker-items.mts).
//
// CURATED ALWAYS WINS — and is never written. This module writes only the
// pdx_stated_positions table. It cannot see the curated cards (they are
// committed client data), so the precedence rule is enforced where both meet:
// stance-helpers.js appends a pipeline card only for an issue key the person's
// curated list does not already carry.
//
// RECOMPUTE. syncPolitician() recomputes from the Locker every time it is
// called: an issue that qualifies is upserted (stance, text, counts, evidence
// refreshed); an active row whose issue no longer qualifies — an item hidden,
// a split appearing — is set to status 'withdrawn' (kept for audit, never
// served). The cron calls it for every politician with a Locker write in the run
// and for every politician it planned, so review-flag and regrade changes are
// picked up as the rotation reaches each person.
//
// Pure where it can be: promoteEntries / planSync / toCard take plain data; the
// database is reached only through the injected `db` adapter (dbAdapter below
// builds the production one).

import { toSpotlightEntry, reviewFor, regradeStatedPosition, collapseRestatedItems, ownEvidenceRows, lockerItemAccepted, isBillListPage } from "./evidence-locker-core.mjs";
import { readLockerDocs, mapLimit, LOCKER_READ_CONCURRENCY } from "./locker-read.mjs";
import { itemOwnership, isCspanSource } from "./page-ownership.mjs";
import { SITE_POLICY } from "./evidence-statement.mjs";
import { evidenceTypeOf } from "./evidence-type.mjs";
import { LOCKED_GROUND_TRUTH_INDEX, contradictsLockedLabel, lockedLabelFor } from "./locked-ground-truth.mjs";

export const PROMOTE_WEAK_N = 3;
export const STRONG_MIN = 0.8;
export const WEAK_MIN = 0.3;
export const PROVENANCE = "pipeline";
export const STATED_POSITIONS_VERSION = "stated-positions-v1";
// A new Locker item on a politician + issue that is thin or empty puts that
// politician first in the run's recompute (never deferred by the run budget)
// when it is strong, or weak at this confidence or above.
export const PROMOTE_THIN_WEAK_MIN = 0.5;

/** Does this Locker write warrant an immediate recompute (see PROMOTE_THIN_WEAK_MIN)? */
export function promotableWrite(w) {
  if (!w) return false;
  if (w.strength === "strong") return true;
  return w.strength === "weak" && typeof w.confidence === "number" && w.confidence >= PROMOTE_THIN_WEAK_MIN;
}

const SIDES = ["support", "oppose"];
const isUrl = (u) => /^https?:\/\//.test(String(u || ""));
const num = (v) => (typeof v === "number" && isFinite(v) ? v : null);

/** 'strong' | 'weak' | 'mention' | null — profile-locker.js strengthOf(), verbatim. */
export function strengthOf(entry) {
  const pl = (entry && entry.pipeline) || {};
  const clear = pl.position === "support" || pl.position === "oppose";
  const c = num(pl.confidence);
  if (clear && (c === null || c >= STRONG_MIN)) return "strong";
  if (clear && c >= WEAK_MIN) return "weak";
  return String(pl.excerpt || "").trim() ? "mention" : null;
}

const level = (s) => (s.strong || s.weak >= PROMOTE_WEAK_N ? 2 : s.weak ? 1 : 0);

export const MIXED_MIN_SHARE = 0.25;
export const MIXED_MIN_STRONG = 2;
export const SHIFT_MIN_ITEMS = 2;
export const CONSISTENCY_LABELS = { steady: "Steady", mixed: "Mixed", thin: "Thin" };
const CONSISTENCY_NOTES = {
  steady: "Several strong statements, all on the same side.",
  mixed: "Solid evidence on both sides, or a change of position over time.",
  thin: "Only one or two items, or only weak evidence, so far.",
};

/**
 * The consistency signal for ONE politician + issue from its Locker entries
 * (spotlight shape). Pure. Returns
 *   { label: 'steady'|'mixed'|'thin', title, note, support: { strong, weak },
 *     oppose: { strong, weak }, items, same, side, shift? }
 * or null when there is no clear item at all. `same` is how many clear items
 * sit on the leading side (`side`), out of `items`.
 */
export function stanceConsistency(entries) {
  const side = { support: { strong: 0, weak: 0 }, oppose: { strong: 0, weak: 0 } };
  const dated = [];
  for (const it of entries || []) {
    if (!it || !isUrl(it.source && it.source.url)) continue;
    if (it.review && it.review.status === "hidden") continue;
    const st = strengthOf(it);
    if (st !== "strong" && st !== "weak") continue;
    const pos = it.pipeline.position;
    if (!side[pos]) continue;
    side[pos][st]++;
    const d = String(it.pipeline.stated_date || "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) dated.push({ d, pos, st });
  }
  const n = (x) => x.strong + x.weak;
  const items = n(side.support) + n(side.oppose);
  if (!items) return null;
  const lead = n(side.oppose) > n(side.support) || (n(side.oppose) === n(side.support) && side.oppose.strong > side.support.strong) ? "oppose" : "support";
  const other = lead === "support" ? "oppose" : "support";
  // A change over time: dated items sorted by date fall into exactly two runs,
  // one per side, and the later run holds a strong item.
  let shift = null;
  dated.sort((a, b) => a.d.localeCompare(b.d));
  if (dated.length >= 2) {
    const runs = [];
    for (const x of dated) { const r = runs[runs.length - 1]; if (r && r.pos === x.pos) { r.to = x.d; r.items.push(x); } else runs.push({ pos: x.pos, from: x.d, to: x.d, items: [x] }); }
    if (runs.length === 2 && runs.every((r) => r.items.length >= SHIFT_MIN_ITEMS) && runs[1].items.some((x) => x.st === "strong")) shift = { from: runs[0].pos, to: runs[1].pos, until: runs[0].to, since: runs[1].from };
  }
  // Both sides must be real evidence: each at the promotion bar, and the smaller
  // side at least MIXED_MIN_SHARE of the clear items or MIXED_MIN_STRONG strong
  // items. One stray item against fourteen is a steady record with an outlier,
  // shown in the count ("same position in 14 of 15 items"), not a mixed one.
  const solidBoth = level(side.support) === 2 && level(side.oppose) === 2
    && (n(side[other]) / items >= MIXED_MIN_SHARE || side[other].strong >= MIXED_MIN_STRONG);
  let label;
  if (solidBoth || shift) label = "mixed";
  else if (side[lead].strong >= 2) label = "steady";
  else label = "thin";
  return {
    label, title: CONSISTENCY_LABELS[label], note: CONSISTENCY_NOTES[label],
    support: { ...side.support }, oppose: { ...side.oppose },
    items, same: n(side[lead]), side: lead,
    ...(shift ? { shift } : {}),
  };
}

// Words of the issue key that a page about the issue would carry in its URL
// ("cost_living" → cost, living): the card prefers a page about the issue.
const slugWords = (key) => String(key || "").split("_").filter((w) => w.length > 2 && !["and", "the", "for", "pro"].includes(w));
const slugScore = (url, key) => { const p = String(url || "").toLowerCase(); return slugWords(key).filter((w) => p.includes(w)).length; };

/**
 * One issue's promotion from its entries, or null. `entries` are Locker entries
 * in the spotlight shape (toSpotlightEntry) for ONE politician and ONE issue.
 */
export function promoteIssue(entries) {
  const side = { support: { strong: 0, weak: 0, items: [] }, oppose: { strong: 0, weak: 0, items: [] } };
  for (const it of entries || []) {
    if (!it || !isUrl(it.source && it.source.url)) continue;
    if (it.review && it.review.status === "hidden") continue;
    const st = strengthOf(it);
    if (st !== "strong" && st !== "weak") continue; // a mention is never a stance
    const s = side[it.pipeline.position];
    if (!s) continue;
    s[st]++;
    s.items.push({ it, st });
  }
  const ls = level(side.support), lo = level(side.oppose);
  // Equal levels: nothing, or a weak split → no stance. Solid evidence on both
  // sides → a MIXED stance (phase9-v1), quoting the best item of either side.
  if (ls === lo && ls < 2) return null;
  // Both sides at level 2: Mixed only when the evidence really is mixed
  // (stanceConsistency); a lone outlier leaves the majority side standing.
  const cons = stanceConsistency(entries);
  const pos = ls !== lo ? (ls > lo ? "support" : "oppose") : cons && cons.label === "mixed" ? "mixed" : (cons ? cons.side : "support");
  const s = pos === "mixed"
    ? { strong: side.support.strong + side.oppose.strong, weak: side.support.weak + side.oppose.weak, items: [...side.support.items, ...side.oppose.items] }
    : side[pos];
  // The card quotes the best item on the winning side: strong before weak, then
  // a page filed under this issue before a cross-topic read of another page,
  // then a page whose address names the issue, then higher confidence, then the
  // newer capture, then the store key (deterministic).
  const best = s.items.slice().sort((a, b) =>
    (a.st === b.st ? 0 : a.st === "strong" ? -1 : 1)
    || ((a.it.pipeline.page_topic ? 1 : 0) - (b.it.pipeline.page_topic ? 1 : 0))
    || (slugScore(b.it.source.url, b.it.issueKey) - slugScore(a.it.source.url, a.it.issueKey))
    || ((num(b.it.pipeline.confidence) ?? 1) - (num(a.it.pipeline.confidence) ?? 1))
    || String(b.it.pipeline.captured || "").localeCompare(String(a.it.pipeline.captured || ""))
    || String(a.it.pipeline.key || "").localeCompare(String(b.it.pipeline.key || "")))[0].it;
  const confs = s.items.map((x) => num(x.it.pipeline.confidence)).filter((c) => c !== null);
  return {
    stance: pos,
    strength: Math.max(ls, lo) === 2 ? "strong" : "weak",
    strongCount: s.strong,
    weakCount: s.weak,
    consistency: cons,
    text: String(best.pipeline.excerpt || "").trim(),
    // phase9-v2: the quoted text is the page's headline (shown as a headline, not "They said").
    textKind: best.pipeline.excerpt_kind === "headline" ? "headline" : null,
    sourceUrl: String(best.source.url),
    sourceLabel: String(best.source.label || best.pipeline.attribution || "Source"),
    confidence: confs.length ? Math.max(...confs) : null,
    rulesVersion: best.pipeline.rules_version || null,
    evidence: s.items.map((x) => x.it.pipeline.key).filter(Boolean).sort(),
  };
}

/**
 * One politician's Locker entries, read exactly as GET /api/evidence-locker/items
 * serves them (listLockerEntries): hidden items dropped, older items regraded,
 * restatements collapsed, spotlight shape. Lists only that politician's keys
 * (`<pid>/…`). `flags` = loadReviewFlags(db/evidence-locker-review.json).
 */
export async function lockerEntriesFor(store, pid, flags = null) {
  const { blobs = [] } = (await store.list({ prefix: `${pid}/` })) || {};
  const docs = await readLockerDocs(store, blobs.map((b) => b.key));
  const rows = [];
  for (const { key, doc } of docs) {
    if (!doc || doc.politician_id !== pid || !doc.link) continue;
    const review = reviewFor(doc, key, flags);
    if (review?.status === "hidden") continue;
    rows.push({ key, doc: regradeStatedPosition(doc), review });
  }
  // Own pages only, site menus dropped, one sentence counted once (locker-own-v1).
  return ownEvidenceRows(collapseRestatedItems(rows)).kept.map(({ key, doc, review }) => toSpotlightEntry(doc, { key, review }));
}

/**
 * Every qualifying issue for one politician: { [issueKey]: promotion }.
 * With `pid`, an entry whose clear read contradicts a LOCKED ground-truth label
 * for that politician + issue (locked-ground-truth.mjs) is left out before the
 * thresholds are applied, so it can never be promoted to a card — including
 * items written to the Locker before the ingest job checked every locked label.
 */
export function promoteEntries(entries, { pid = null, groundTruth = LOCKED_GROUND_TRUTH_INDEX } = {}) {
  const byIssue = {};
  for (const it of entries || []) {
    if (!it || !it.issueKey) continue;
    if (pid && contradictsLockedLabel(groundTruth, pid, it.issueKey, it.pipeline?.position)) continue;
    (byIssue[it.issueKey] ||= []).push(it);
  }
  const out = {};
  for (const k of Object.keys(byIssue).sort()) {
    const p = promoteIssue(byIssue[k]);
    if (p) out[k] = p;
  }
  return out;
}

const sameRow = (row, p) =>
  row.status === "active" && row.stance === p.stance && row.strength === p.strength
  && row.text === p.text && row.sourceUrl === p.sourceUrl && row.sourceLabel === p.sourceLabel
  && Number(row.strongCount) === p.strongCount && Number(row.weakCount) === p.weakCount
  && (num(Number(row.confidence)) ?? null) === (p.confidence ?? null)
  && (row.rulesVersion || null) === (p.rulesVersion || null)
  && JSON.stringify(row.evidence || []) === JSON.stringify(p.evidence)
  && JSON.stringify(row.consistency ?? null) === JSON.stringify(p.consistency ?? null)
  && (row.textKind ?? null) === (p.textKind ?? null);

/**
 * A row the promoter must leave exactly as it is: a curated (non-pipeline)
 * row, or an active pipeline row resting on a Locker item an editor marked
 * "reviewed". Returns the reason, or null.
 */
export function heldRowReason(row, reviewedKeys = new Set()) {
  if (!row) return null;
  // Pipeline Two rows are published by the gated intake, not by the Locker
  // promotion, so a recompute that finds no Locker items never withdraws them.
  if (row.pipelineLabel === "pipeline_two" || row.pipeline_label === "pipeline_two") return "pipeline two";
  if (row.provenance && row.provenance !== PROVENANCE) return `curated (${row.provenance})`;
  if (row.status === "active" && (Array.isArray(row.evidence) ? row.evidence : []).some((k) => reviewedKeys.has(k))) return "rests on reviewed evidence";
  return null;
}

/**
 * What to do for one politician: { upserts: [{ issueKey, ...promotion }],
 * withdraw: [issueKey], unchanged: [issueKey], held: [{ issueKey, reason }] }.
 * `rows` are that politician's existing pdx_stated_positions rows (any
 * status). Curated and reviewed rows (heldRowReason) are never upserted or
 * withdrawn.
 */
export function planSync(promotions, rows, { reviewedKeys = new Set() } = {}) {
  const have = new Map((rows || []).map((r) => [r.issueKey, r]));
  const upserts = [], withdraw = [], unchanged = [], held = [];
  for (const [issueKey, p] of Object.entries(promotions || {})) {
    const row = have.get(issueKey);
    const why = heldRowReason(row, reviewedKeys);
    if (why) held.push({ issueKey, reason: why });
    else if (row && sameRow(row, p)) unchanged.push(issueKey);
    else upserts.push({ issueKey, ...p });
  }
  for (const [issueKey, row] of have) {
    if (row.status !== "active" || issueKey in (promotions || {})) continue;
    const why = heldRowReason(row, reviewedKeys);
    if (why) held.push({ issueKey, reason: why });
    else withdraw.push(issueKey);
  }
  return { upserts, withdraw, unchanged, held };
}

/** Store keys of entries an editor marked "reviewed". */
export const reviewedKeysOf = (entries) => new Set((entries || [])
  .filter((e) => e?.review?.status === "reviewed" && e.pipeline?.key).map((e) => e.pipeline.key));

/**
 * A database error in one short line. Drizzle wraps every driver failure as
 * "Failed query: <the whole SQL>\nparams: …", which hides the reason; the real
 * one (a network failure such as "fetch failed", a missing column, a
 * constraint) is on `.cause`, sometimes nested.
 */
export function describeDbError(e) {
  const msg = String(e?.message || e || "unknown error");
  const head = msg.startsWith("Failed query:") ? `query on ${(/\bfrom "([^"]+)"/.exec(msg) || [])[1] || "the table"} failed` : msg.split("\n")[0].slice(0, 200);
  const causes = [];
  for (let c = e?.cause, d = 0; c && d < 4; c = c.cause, d++) {
    const part = [c.code, c.message].filter(Boolean).join(" ").trim();
    if (part && !causes.includes(part)) causes.push(part.slice(0, 160));
  }
  return causes.length ? `${head} — cause: ${causes.join(" ← ")}` : head;
}

// KILL SWITCH (2026-11-30). STANCE_PROMOTION_ENABLED gates every write of a
// new or changed stance to the live store (pdx_stated_positions). Unset → on
// (the default); set → on only when it is exactly "true". When off, each
// candidate that would have been promoted is still computed and logged with
// the reason it was skipped, and nothing is upserted. Withdrawals (an active
// pipeline row that no longer qualifies) are not new stances and still run.
export const STANCE_PROMOTION_ENV = "STANCE_PROMOTION_ENABLED";
export function stancePromotionEnabled(env = typeof process !== "undefined" ? process.env : {}) {
  const v = env ? env[STANCE_PROMOTION_ENV] : undefined;
  return v === undefined || v === null || v === "true";
}
export const PROMOTION_DISABLED_REASON = `${STANCE_PROMOTION_ENV} is not "true" (stance promotion kill switch)`;

/** Support / oppose / mixed counts of a list of candidates ({ stance } or { position }) and the oppose share. */
export function sideRatio(cands) {
  const out = { support: 0, oppose: 0, mixed: 0, other: 0 };
  for (const c of cands || []) {
    const s = c?.stance ?? c?.position;
    out[s === "support" || s === "oppose" || s === "mixed" ? s : "other"]++;
  }
  const clear = out.support + out.oppose;
  return { ...out, oppose_share: clear ? Math.round((out.oppose / clear) * 1000) / 1000 : null };
}
export const sideRatioText = (r) => `support ${r.support}, oppose ${r.oppose}, mixed ${r.mixed}` +
  ` — support:oppose ${r.support}:${r.oppose}${r.oppose_share == null ? "" : ` (oppose share ${(r.oppose_share * 100).toFixed(1)}%)`}`;

/**
 * Recompute and sync one politician. `entries` = that politician's Locker
 * entries (spotlight shape). `db` = { rowsFor(pid), upsert(pid, rec, now),
 * withdraw(pid, issueKeys, now) }. Never throws; logs one line.
 * `promotionEnabled` (default: stancePromotionEnabled()) — the kill switch.
 * Returns the plan; when the switch is off `upserts` is empty and the
 * candidates that were not written are in `skipped` ({ issueKey, stance, strength, reason }).
 */
// Preserve verified verbatim replacements when the Locker sync recomputes a card.
let verbatimReplacements = null;
export function preserveVerbatimPromotions(pid, promotions, replacements) {
  const out = {};
  for (const [key, p] of Object.entries(promotions || {})) {
    const f = replacements[pid + "|" + key];
    const raw = String(p?.text || "").trim();
    const displayed = raw ? "“" + raw.replace(/^[“"]+|[”"]+$/g, "") + "”" : "";
    if (f && p.sourceUrl === f[2] && (raw === f[0] || displayed === f[0])) {
      out[key] = { ...p, text: f[1], textKind: p.textKind === "headline" ? null : (p.textKind ?? null) };
    } else out[key] = p;
  }
  return out;
}

export async function syncPolitician(pid, entries, { db, now = () => new Date(), log = console.log, promotionEnabled = stancePromotionEnabled() } = {}) {
  try {
    verbatimReplacements ??= (await import("./live-stance-verbatim-quotes.json", { with: { type: "json" } })).default;
    const promotions = preserveVerbatimPromotions(pid, promoteEntries(entries, { pid }), verbatimReplacements);
    const rows = await db.rowsFor(pid);
    const plan = planSync(promotions, rows, { reviewedKeys: reviewedKeysOf(entries) });
    const at = now();
    if (!promotionEnabled) {
      const skipped = plan.upserts.map((u) => ({ issueKey: u.issueKey, stance: u.stance, strength: u.strength, confidence: u.confidence ?? null, reason: PROMOTION_DISABLED_REASON }));
      for (const c of skipped) log(`stated-positions: PROMOTION SKIPPED ${pid} — candidate ${c.issueKey}:${c.stance}/${c.strength}${c.confidence == null ? "" : `@${c.confidence}`} not written — ${c.reason}`);
      plan.skipped = skipped;
      plan.upserts = [];
    }
    for (const rec of plan.upserts) await db.upsert(pid, rec, at);
    if (plan.withdraw.length) await db.withdraw(pid, plan.withdraw, at);
    if (plan.upserts.length || plan.withdraw.length) {
      log(`stated-positions: ${pid} — ${plan.upserts.length} promoted/updated (${plan.upserts.map((u) => `${u.issueKey}:${u.stance}/${u.strength}`).join(", ") || "none"}), ${plan.withdraw.length} withdrawn${plan.withdraw.length ? ` (${plan.withdraw.join(", ")})` : ""}, ${plan.unchanged.length} unchanged`);
    }
    if (plan.held.length) log(`stated-positions: ${pid} — ${plan.held.length} row(s) left as they are: ${plan.held.map((h) => `${h.issueKey} (${h.reason})`).join(", ")}`);
    return { pid, ...plan };
  } catch (e) {
    const error = describeDbError(e);
    log(`stated-positions: ERROR ${pid} — ${error}`);
    return { pid, upserts: [], withdraw: [], unchanged: [], held: [], ...(promotionEnabled ? {} : { skipped: [] }), error };
  }
}

/**
 * A stored row → a stance card in the ISSUE_STANCE_DATA shape, tagged
 * provenance 'pipeline'. `labels` maps issue key → reader label. The icon is
 * left for the client to fill from ISSUE_MAP (the server has no emoji table).
 */
export function toCard(row, labels = {}) {
  const key = row.issueKey;
  const isPipelineTwo = row.pipelineLabel === "pipeline_two" || row.pipeline_label === "pipeline_two";
  const verbatimQuote = String(row.quote || "").trim();
  // Pipeline Two: the card's quote slot carries the politician's verbatim words
  // (the stored quote), never the plain-outcome summary. The summary stays in
  // its own column.
  const review = isPipelineTwo
    ? pipelineTwoQuoteReview[(row.politicianId ?? row.politician_id) + "|" + key]
    : null;
  const reviewedOverride = review && review.quote === verbatimQuote.replace(/^[“"]+|[”"]+$/g, "") ? review : null;
  const text = reviewedOverride
    ? reviewedOverride.text
    : isPipelineTwo && verbatimQuote
      ? "“" + verbatimQuote.replace(/^[“"]+|[”"]+$/g, "") + "”"
      : String(row.text || "").trim();
  const evidenceType = evidenceTypeOf({ sourceLabel: row.sourceLabel, sourceUrl: row.sourceUrl });
  return {
    topic: labels[key] || String(key).replace(/_/g, " "),
    icon: "",
    pos: row.stance,
    issueKey: key,
    issueStance: row.stance,
    // The politician's own words, quoted: the excerpt the Locker item holds.
    text: (row.pipelineLabel === "pipeline_two" || row.pipeline_label === "pipeline_two") ? text : text ? `“${text.replace(/^[“"]+|[”"]+$/g, "")}”` : "",
    // phase9-v2: a page headline is labelled as one ("Headline"), not "They said".
    ...(row.textKind === "headline" ? { textKind: "headline", saidLabel: "Headline" } : {}),
    source: { label: row.sourceLabel || "Source", url: row.sourceUrl },
    // Display-only: Vote / Own words / Quoted in news. Omitted when unsure.
    // Does not affect scoring, locker acceptance or promotion.
    ...(evidenceType ? { evidenceType } : {}),
    provenance: PROVENANCE,
    // Pipeline Two: text is the plain-outcome summary; the verbatim quote rides
    // in sources[] so the drawer shows it.
    ...(row.pipelineLabel === "pipeline_two" || row.pipeline_label === "pipeline_two" ? {
      pipelineLabel: "pipeline_two",
      sourceLane: row.sourceLane ?? row.source_lane ?? null,
      sources: [{ type: row.sourceLabel || "Source", label: row.sourceLabel || "Source", url: row.sourceUrl, link: row.sourceUrl, excerpt: String(row.quote || "").trim() }],
    } : {}),
    pipeline: {
      strength: row.strength,
      confidence: row.confidence == null ? null : Number(row.confidence),
      strong: Number(row.strongCount) || 0,
      weak: Number(row.weakCount) || 0,
      items: Array.isArray(row.evidence) ? row.evidence.length : 0,
      rules_version: row.rulesVersion || null,
      // Steady / Mixed / Thin (stanceConsistency), or null on rows promoted
      // before the signal existed (filled on the next recompute).
      consistency: row.consistency ?? null,
      promoted_at: row.promotedAt ? new Date(row.promotedAt).toISOString() : null,
      updated_at: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
    },
  };
}

// ── A card is served only while accepted evidence stands behind it ──────────
// A stance row rests on Locker items (row.evidence = their keys). It may be
// served only while at least ONE of those items is accepted evidence
// (lockerItemAccepted: their own page or an attributed quote, not privacy-policy
// text, not hidden by review). Promotion already builds rows from accepted items
// only (lockerEntriesFor → ownEvidenceRows); this is the same test applied again
// when a card is served, for rows promoted before the test was shared (the
// withdrawal in syncPolitician only happens on a recompute).

/** The Source label ("Source: campaign page") as the Locker's source_type ("campaign page"). */
const typeOfLabel = (l) => String(l || "").replace(/^Source:\s*/i, "").trim();

/**
 * Cheap pre-check on the card's own fields, no Blobs read: can this row's source
 * be judged theirs from the page alone? Rows that pass are served as they are;
 * the rest ("at risk") are verified against their stored evidence. Reading every
 * row's evidence on each cold start would be ~10k+ blob reads for nothing.
 */
export function rowAtRisk(row) {
  if (isCspanSource({ sourceLabel: row?.sourceLabel, sourceUrl: row?.sourceUrl })) return true;
  if (primarySourceRejection({ link: row?.sourceUrl, sourceLabel: row?.sourceLabel })) return true;
  if (SITE_POLICY.test(String(row?.text || ""))) return true;
  if (isBillListPage({ link: row?.sourceUrl, excerpt: row?.text })) return true;
  const o = itemOwnership({ politician_id: row?.politicianId, link: row?.sourceUrl, source_type: typeOfLabel(row?.sourceLabel), excerpt: row?.text });
  return !o.own;
}

export const rowId = (r) => `${r.politicianId}|${r.issueKey}`;

/**
 * Active rows that no accepted evidence backs: Set of rowId. `readDoc(key)` →
 * the stored doc, null when there is none, and THROWS when it could not be read.
 * A read that throws leaves the row served (fail open: a Blobs outage must not
 * blank every at-risk card); a doc that is gone, hidden, foreign or policy text
 * does not back the row. A row with no evidence keys is unbacked. `budgetMs`
 * (when > 0) bounds the whole check; rows not reached in time are served.
 */
export async function unbackedRows(rows, { readDoc, flags = null, concurrency = LOCKER_READ_CONCURRENCY, cap = 2000, budgetMs = 0 } = {}) {
  const stop = budgetMs > 0 ? Date.now() + budgetMs : Infinity;
  const out = new Set();
  const risky = (rows || []).filter((r) => r && r.status === "active" && r.provenance === PROVENANCE && (!Array.isArray(r.evidence) || !r.evidence.length || rowAtRisk(r))).slice(0, cap);
  await mapLimit(risky, concurrency, async (r) => {
    if (Date.now() > stop) return; // out of time: the rest are served as before (fail open)
    const keys = Array.isArray(r.evidence) ? r.evidence : [];
    if (!keys.length) {
      // A Pipeline Two row rests on its own quote, verified verbatim against
      // the primary source by the intake gates, not on Locker items.
      if ((r.pipelineLabel === "pipeline_two" || r.pipeline_label === "pipeline_two") && String(r.quote || "").trim()) return;
      out.add(rowId(r)); return;
    }
    let backed = false, failed = false;
    for (const key of keys) {
      let doc;
      try { doc = await readDoc(key); } catch { failed = true; continue; }
      if (!doc || doc.politician_id !== r.politicianId || !doc.link) continue;
      const review = reviewFor(doc, key, flags);
      if (review?.status === "hidden") continue;
      if (lockerItemAccepted(regradeStatedPosition(doc), review).ok) { backed = true; break; }
    }
    if (!backed && !failed) out.add(rowId(r));
  });
  return out;
}

/**
 * Rows → { cards: { pid: [card] }, count }. Only active, sourced rows. A row
 * whose stance differs from a LOCKED ground-truth label for the same
 * politician + issue is never served (a row promoted before the promotion step
 * checked every locked label stays in the table until the next recompute
 * withdraws it, but no surface shows it). A row with no evidence, or whose
 * evidence is all unaccepted (`unbacked`, from unbackedRows), is not served either.
 */
export function cardsBody(rows, labels = {}, { hiddenKey = () => false, groundTruth = LOCKED_GROUND_TRUTH_INDEX, unbacked = null } = {}) {
  const cards = {};
  let count = 0;
  for (const r of rows || []) {
    if (!r || r.status !== "active" || r.provenance !== PROVENANCE || !isUrl(r.sourceUrl)) continue;
    if (r.stance !== "support" && r.stance !== "oppose" && r.stance !== "mixed") continue;
    // C-SPAN is not a source: a card whose source is a C-SPAN clip is not served (no blob read needed).
    if (isCspanSource({ sourceLabel: r.sourceLabel, sourceUrl: r.sourceUrl })) continue;
    // primary-source-v1: the card's own displayed source must be primary, even
    // if some other stored evidence item would otherwise keep the row backed.
    if (primarySourceRejection({ link: r.sourceUrl, sourceLabel: r.sourceLabel })) continue;
    const locked = lockedLabelFor(groundTruth, r.politicianId, r.issueKey);
    if (locked && locked.position !== r.stance) continue;
    // A promotion whose every piece of evidence has since been hidden is not served.
    const ev = Array.isArray(r.evidence) ? r.evidence : [];
    if (ev.length && ev.every((k) => hiddenKey(k))) continue;
    // No accepted evidence behind it (unbackedRows): a card is never served on its own say-so.
    const p2 = r.pipelineLabel === "pipeline_two" || r.pipeline_label === "pipeline_two";
    if (p2) {
      if (!String(r.quote || "").trim() || !String(r.text || "").trim()) continue;
    } else if (!ev.length || (unbacked && unbacked.has(rowId(r)))) continue;
    (cards[r.politicianId] ||= []).push(toCard(r, labels));
    count++;
  }
  for (const pid of Object.keys(cards)) cards[pid].sort((a, b) => a.issueKey.localeCompare(b.issueKey));
  return { cards, count, version: STATED_POSITIONS_VERSION };
}

/**
 * The same served set, reduced to issue keys: { keys: { pid: [issueKey] }, count }.
 * GET /api/stated-positions?view=keys. Read by the edge — the sitemap's floor
 * merge and the person share preview / crawl block — which need to know which
 * pipeline positions a file shows, not their words. Built FROM cardsBody, so a
 * key is listed exactly when the client would be handed that card.
 */
export function keysBody(body) {
  const keys = {};
  let count = 0;
  const cards = (body && body.cards) || {};
  for (const pid of Object.keys(cards).sort()) {
    const ks = [...new Set((cards[pid] || []).map((c) => c && c.issueKey).filter(Boolean))].sort();
    if (!ks.length) continue;
    keys[pid] = ks;
    count += ks.length;
  }
  return { keys, count, version: (body && body.version) || STATED_POSITIONS_VERSION };
}

/** The production adapter over drizzle (db + table passed in). */
export function dbAdapter(db, table, { eq, and, inArray }) {
  return {
    async rowsFor(pid) {
      return db.select().from(table).where(eq(table.politicianId, pid));
    },
    async upsert(pid, rec, at) {
      const values = {
        politicianId: pid, issueKey: rec.issueKey, stance: rec.stance, text: rec.text,
        sourceUrl: rec.sourceUrl, sourceLabel: rec.sourceLabel, confidence: rec.confidence,
        strength: rec.strength, strongCount: rec.strongCount, weakCount: rec.weakCount,
        rulesVersion: rec.rulesVersion, status: "active", provenance: PROVENANCE,
        evidence: rec.evidence, consistency: rec.consistency ?? null, textKind: rec.textKind ?? null, updatedAt: at,
      };
      const { politicianId, issueKey, ...set } = values;
      // A curated (non-pipeline) row on the same key is never overwritten.
      await db.insert(table).values({ ...values, promotedAt: at, createdAt: at })
        .onConflictDoUpdate({ target: [table.politicianId, table.issueKey], set, setWhere: eq(table.provenance, PROVENANCE) });
    },
    /** Politicians holding at least one active pipeline row (the re-score catch-up recomputes them all). */
    async activePoliticians() {
      const rows = await db.selectDistinct({ pid: table.politicianId }).from(table)
        .where(and(eq(table.status, "active"), eq(table.provenance, PROVENANCE)));
      return rows.map((r) => r.pid);
    },
    async withdraw(pid, issueKeys, at) {
      await db.update(table).set({ status: "withdrawn", updatedAt: at })
        .where(and(eq(table.politicianId, pid), inArray(table.issueKey, issueKeys), eq(table.provenance, PROVENANCE)));
    },
  };
}
