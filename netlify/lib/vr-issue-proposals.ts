// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — automatic bill→issue mapping PROPOSALS + their human review
// ─────────────────────────────────────────────────────────────────────────────
// Until this module, a measure got issue keys only from a hand-written migration
// or the curated seed (db/vr-issue-seed.json). That stays exactly as it was. What
// this adds is a lane for measures the ingest pulls in that NOBODY has mapped yet:
//
//   1. PROPOSE. After an ingest run, every measure the run touched that has no row
//      at all in vr_measure_issues is read by the bill-key-patterns per-key
//      patterns (subject + instrument + facet, read over the measure's title, short
//      title and summary), falling back to the conservative keyword suggester
//      (suggestIssue) when no pattern fits. Each proposal is written as a
//      vr_measure_issues row with
//         review_status = 'proposed', weight ≤ 40, rationale "auto — review",
//         support_meaning = the column default (never read — see below).
//      Unknown issue keys are rejected against db/issue-keys.json before any write.
//      A measure that already has ANY mapping row (curated, reviewed, proposed or
//      rejected) is skipped, and the insert is ON CONFLICT DO NOTHING, so a curated
//      or reviewed mapping is never overwritten.
//
//   2. KEEP IT OUT OF VERDICTS. A proposed row is not verdict-bearing: every public
//      read of vr_measure_issues (voting-record.mts, the offline pack builder, the
//      digest) skips rows whose status is 'proposed' or 'rejected'. Its
//      support_meaning is therefore never served, which is why a placeholder is
//      safe there — the client's verdict code would read ANY unknown value as
//      "yea_supports", so the guard has to be server-side and it is.
//
//   2b. SCORE (AND, ONLY WHEN ASKED, AUTO-APPROVE). Each proposed key gets a
//      0..100 confidence (see "Confidence" below). Auto-approval is a caller
//      option (`autoApprove: true`); the scheduled ingest and the catch-up pass
//      pass it unless VR_AUTO_APPROVE=0. Without it every proposal stays 'proposed' for a
//      human, and a confident one carries its machine-suggested direction in its
//      rationale, labelled as automatic (see suggestedRationale) — so a reviewer
//      sees the suggestion, and nothing machine-chosen becomes verdict-bearing.
//      With it, at or above AUTO_APPROVE_CUTOFF (70 by default — see vr-auto-approve.ts) — and only for a key in
//      db/issue-keys.json — the row is promoted at once through the same
//      guarded proposed→reviewed transition a manual review uses, with
//      reviewed_by 'auto', a rationale that starts "auto-approved", and the
//      support_meaning the direction rule picks: 'yea_opposes' when the
//      measure's text carries a reversal/restriction cue, 'yea_supports'
//      otherwise. Below the cutoff it stays 'proposed' ("auto — review").
//
//   3. REVIEW. An authenticated operator (POST /api/vr-ingest/proposals/:id/review)
//      confirms or edits the issue key, sets the final weight and support_meaning,
//      optionally marks it primary, and the row becomes 'reviewed' — a normal
//      mapping from then on. Or rejects it ('rejected'), which keeps the row so the
//      same proposal is not re-made on the next run.
//
//   4. RE-PACK. After proposals are written or a review is applied, the affected
//      members' offline packs are rewritten through writeMemberPack under the
//      current mapping version (review_status is part of the fingerprint, so a
//      review always moves the key).
//
// This file is pure logic over a small repository interface — no database or Blobs
// import — so scripts/test-vr-issue-proposals.mjs can execute it against an
// in-memory repo. The drizzle-backed repo lives in vr-issue-proposals-db.ts.

import { BILL_KEY_PATTERNS, MAPPED_KEYS, PATTERNS_VERSION } from "./bill-key-patterns.mjs";
import { ISSUE_KEYS, suggestIssue } from "./vr-normalize.js";
import { bodySections, sectionsNeeded, stripBoilerplate, stripForTopics, stripNonOperativeSubsections, subjectIsAmbiguousOnly, isNonOperativeSection } from "./bill-text.js";
import { REVERSAL_CUES, denoise, resolveTitles, topicDirection, mirrorKey, oppositeSide, parseCited, citedSectionIndexes, isOperativeSection, type Side } from "./tagger-side-rules.js";
export { REVERSAL_CUES };
import { REVIEW_STATUS } from "./vr-review-status.js";
import { AUTO_REVIEWER as SHARED_AUTO_REVIEWER, autoApproveMinConfidence } from "./vr-auto-approve.js";

// ── Vocabulary ───────────────────────────────────────────────────────────────
export const PROPOSAL_RATIONALE = "auto — review";
export const PROPOSAL_MAX_WEIGHT = 40;
export const PROPOSAL_PRIMARY_WEIGHT = 40; // first pattern hit
export const PROPOSAL_SECONDARY_WEIGHT = 25; // further pattern hits
export const PROPOSAL_KEYWORD_WEIGHT = 30; // keyword-suggester fallback
export const PROPOSAL_MAX_PER_MEASURE = 3;
export const PROPOSAL_PLACEHOLDER_SUPPORT = "yea_supports"; // never served — see header

export {
  REVIEW_STATUS,
  REVIEW_STATUSES,
  NON_VERDICT_STATUSES,
  isVerdictBearingStatus,
  type ReviewStatus,
} from "./vr-review-status.js";

export const SUPPORT_MEANINGS = new Set(["yea_supports", "yea_opposes"]);

// ── The proposer (pure) ──────────────────────────────────────────────────────
export type MeasureLite = {
  id: number;
  measureType?: string | null;
  title?: string | null;
  shortTitle?: string | null;
  summary?: string | null;
  sourceUrl?: string | null;
  // TEXT FIRST: the bill's own operative text (bill-text.ts billTextFromXml) and
  // its newest official long title, when the repo could read them.
  text?: string | null;
  officialTitle?: string | null;
  // The short title the bill's own text gives itself. A stored title that shares no word with it
  // (a vehicle bill's old name) is not read; the text's own short title is read instead.
  textShortTitle?: string | null;
  // Sections a reviewer cites for the sides ("24", "1501-1503", or { water_storage: ["24"] }).
  // When given, a side is set ONLY by those sections; other matches still list the topic.
  citedSections?: string[] | Record<string, string[]> | null;
};

export type ProposalCandidate = {
  issueKey: string;
  weight: number;
  basis: string; // which reader produced it — kept out of the served rationale
  confidence: number; // 0..100, see scoreProposal
  directionClear: boolean; // false when the measure's text carries a reversal cue
  supportMeaning: "yea_supports" | "yea_opposes"; // the direction rule's pick — see below
  signals: string[]; // the scoring rules that fired, for the rationale + tests
  // SIDE EVIDENCE (tagger-side-rules.ts). supportMeaning is the suggestion as it always was (now read per
  // topic, not per bill). side is the same suggestion ONLY when an operative body section (the cited ones,
  // when cited sections were supplied) backs it, else null: a topic read from a title, CRS summary, subject
  // term, definitions or non-cited section is listed but sets no side. Nothing here changes a score.
  side?: Side | null;
  sideSource?: "cited" | "body" | "none";
  sideRule?: string | null;
  mirror?: { issueKey: string; supportMeaning: Side }; // gun_safety <-> gun_rights
};

// ── Confidence (0..100) and the auto-approve cutoff ─────────────────────────
// Each proposed key is scored from HOW it was selected:
//   location     subject + instrument (+ facet) read in the title / short title → 75
//                (the strongest single signal)
//                read in the summary on its own → 55, and then
//                  +10 unambiguous: it is the only pattern key the measure fits
//                  +10 clear: the summary names ≥ 3 distinct subject/instrument
//                       terms of the key (e.g. "border", "security",
//                       "enforcement", "detention")
//                  → a generic-titled bill whose summary is clearly and only about
//                    one issue reaches 75. A summary reading that is NOT both
//                    unambiguous and clear is capped at 65 (WEAK_SUMMARY_CAP), so
//                    facet / keyword bonuses can never lift it to the cutoff.
//                read only across title + summary together (neither alone fits)
//                  → 45, also capped at 65
//                keyword suggester only (no pattern fits) → 35
//   specificity  the key has a facet (a narrower child key) and it read → +10
//   agreement    title AND summary each match the pattern on their own → +10
//                the keyword suggester independently picks the same key → +10
//   competition  more than one pattern key fits the measure → −10 for every key,
//                and a further −10 for each key after the first
// The score measures the ISSUE MATCH only. Direction is decided separately and
// never lowers the score:
//   direction    a measure whose text carries a reversal or restriction cue
//                (REVERSAL_CUES: repeal, rescind, prohibit, ban, restrict, …) gets
//                supportMeaning 'yea_opposes' — a yea reverses or restricts the
//                issue. Without a cue: 'yea_supports'. A strong match is
//                auto-approved in whichever direction the rule picks; a weak match
//                stays proposed either way, and a human sets the final direction.
// TEXT FIRST (owner-approved, Dec 2026). Where the bill's own text is on hand
// the keys come from the TEXT, section by section (subject + instrument in one
// section), ranked by how many sections name them:
//                read in the text → 60, +10 when it is the only key the text
//                  fits, +10 when the text names ≥ 3 distinct terms of the key;
//                  a text reading that is not both is capped at 65, so a long
//                  bill that touches many keys never auto-approves one alone
//                the summary also fits it on its own → +10 (agreement)
// ADD-ONLY: every key the v15 reading of title + summary proposes is still
// proposed, with the same support_meaning; the text only adds keys. A TITLE is
// never enough alone: a title match is 50, and a key read only in the title is
// capped at 65 and is never auto-approved, whatever the cutoff is set to.
// Bands: high ≥ 70, medium 60–69, low < 60. Scores ≥ AUTO_APPROVE_CUTOFF (70 by
// default, so: high) are auto-approved — review_status 'reviewed', reviewed_by
// 'auto' — and everything below it (medium and low, at the default) stays
// 'proposed' with the "auto — review" rationale in the manual queue.
// The auto-approve cutoff is shared with the deriver (vr-auto-approve.ts):
// default 70, tunable with VR_AUTO_APPROVE_MIN_CONFIDENCE (50..100). The band
// labels are fixed and only describe the score; the cutoff alone decides what is
// promoted.
export const AUTO_APPROVE_CUTOFF = autoApproveMinConfidence();
export const HIGH_CONFIDENCE = 70;
export const MEDIUM_CONFIDENCE = 60;
export const AUTO_REVIEWER = SHARED_AUTO_REVIEWER;
export const CONF = {
  titleMatch: 50,
  textMatch: 60,
  textUnambiguous: 10,
  textClear: 10,
  textAndSummary: 10,
  summaryMatch: 55,
  summaryUnambiguous: 10,
  summaryClear: 10,
  combinedOnly: 45,
  keywordOnly: 35,
  facet: 10,
  titleAndSummary: 10,
  keywordAgrees: 10,
  competing: 10,
  secondaryRank: 10,
} as const;
// A summary reading that is not both unambiguous and clear never scores above
// this, whatever bonuses fire — it stays below the default cutoff of 70.
export const WEAK_SUMMARY_CAP = 65;
// A key read only in a title never scores above this and is never auto-approved.
export const TITLE_ONLY_CAP = 65;
export const TITLE_ONLY_SIGNAL = "title-only";
// Distinct subject/instrument terms a summary must name for a "clear" reading.
export const SUMMARY_CLEAR_TERMS = 3;

// REVERSAL_CUES (the bill-wide restriction / reversal cue list) lives in tagger-side-rules.ts and is re-exported above.

export function confidenceBand(c: number): "high" | "medium" | "low" {
  return c >= HIGH_CONFIDENCE ? "high" : c >= MEDIUM_CONFIDENCE ? "medium" : "low";
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

const PATTERN_MEASURE_TYPES_SKIPPED = new Set(["litigation", "nomination"]);

// A pattern regex is case-insensitive and stateless (no /g) today; re-create
// defensively so a future /g flag can never make .test() alternate.
// A pattern field is a RegExp OR a predicate object with .test() (healthcare's
// `cedes` is one). Only a real RegExp is rebuilt without g / y; a predicate is
// used as-is; anything else counts as absent rather than throwing.
type Tester = { test: (t: string) => boolean };
const stateless = (re: RegExp | Tester | undefined | null): Tester | null => {
  if (re instanceof RegExp) return new RegExp(re.source, String(re.flags || "").replace(/g|y/g, ""));
  return re && typeof (re as Tester).test === "function" ? (re as Tester) : null;
};

const str = (v: unknown) => String(v ?? "").trim();
function titleText(m: MeasureLite): string {
  return [m.title, m.shortTitle].map(str).filter(Boolean).join(" — ");
}
function measureText(m: MeasureLite): string {
  return [m.title, m.shortTitle, m.summary].map(str).filter(Boolean).join(" — ");
}

// The direction rule: a reversal/restriction cue anywhere in the measure's text
// (title, short title, summary) means a yea opposes the issue.
export function directionFor(text: string): "yea_supports" | "yea_opposes" {
  return REVERSAL_CUES.test(text) ? "yea_opposes" : "yea_supports";
}

// Every key whose bill-key-patterns subject AND instrument (and facet, when the
// key has one) read in the measure's own text, in pattern order — the same order
// the per-key yields rule uses, so an earlier key leads.
function patternHits(text: string, bodyText = false): string[] {
  const hits: string[] = [];
  for (const key of MAPPED_KEYS as string[]) {
    const P: any = (BILL_KEY_PATTERNS as any)[key];
    if (!P) continue;
    const subject = stateless(P.subject);
    const instrument = stateless(P.instrument);
    if (!subject || !instrument) continue;
    if (!subject.test(text) || !instrument.test(text)) continue;
    const facet = stateless(P.facet);
    if (facet && !facet.test(text)) continue;
    const cedes = stateless(P.cedes);
    if (cedes && cedes.test(text)) continue;
    if (bodyText && subjectIsAmbiguousOnly(P.subject, text, key)) continue;
    hits.push(key);
  }
  return hits;
}

// How many DISTINCT subject + instrument terms of a key's pattern the text names
// (case-folded). A predicate-style field counts once when it reads.
export function distinctPatternTerms(key: string, text: string): number {
  const P: any = (BILL_KEY_PATTERNS as any)[key];
  if (!P || !text) return 0;
  const terms = new Set<string>();
  for (const field of ["subject", "instrument"]) {
    const re = P[field];
    if (re instanceof RegExp) {
      const g = new RegExp(re.source, String(re.flags || "").replace(/g|y/g, "") + "g");
      for (const m of text.matchAll(g)) if (m[0]) terms.add(`${field}:${m[0].toLowerCase()}`);
    } else if (re && typeof re.test === "function" && re.test(text)) {
      terms.add(`${field}:*`);
    }
  }
  return terms.size;
}

// Propose issue keys for ONE measure, each scored. Returns accepted proposals
// (known keys, capped, low weight) and the unknown keys the guard rejected.
export function proposeIssueKeys(input: MeasureLite): {
  accepted: ProposalCandidate[];
  rejected: Array<{ issueKey: string; basis: string }>;
} {
  // Titles first: a stored display title that does not match the bill's own short title is not read, and the
  // cue-word noise (utility "transmission tariffs", "Gold Book", "import" in a firearm ban) is removed.
  const rt = resolveTitles(input);
  const m: MeasureLite = { ...input, title: denoise(rt.title), shortTitle: denoise(rt.shortTitle), officialTitle: denoise(rt.officialTitle), summary: denoise(str(input.summary)) };
  const accepted: ProposalCandidate[] = [];
  const rejected: Array<{ issueKey: string; basis: string }> = [];
  if (PATTERN_MEASURE_TYPES_SKIPPED.has(String(m.measureType || ""))) return { accepted, rejected };
  const sections = String(m.measureType || "") === "amendment" ? [] : bodySections(m.text).map(denoise);
  const secHitCache = new Map<number, string[]>();
  const hitsAt = (i: number): string[] => {
    let h = secHitCache.get(i);
    if (!h) { h = patternHits(stripForTopics(sections[i]), true); secHitCache.set(i, h); }
    return h;
  };
  const text = measureText(m);
  if (!text && !sections.length) return { accepted, rejected };

  // The title fallback reads the official long title when there is one.
  const titleRead = str(m.officialTitle) || titleText(m);
  const titleHits = new Set(patternHits(titleRead));
  const summary = str(m.summary);
  const summaryHits = new Set(summary ? patternHits(summary) : []);
  const kw = suggestIssue(text || titleRead);
  // Direction reads the same title + summary it always has (unchanged rule).
  const supportMeaning = directionFor(text);
  const directionClear = supportMeaning === "yea_supports";

  const guard = (keys: string[]) => keys.filter((k) => {
    if (ISSUE_KEYS.has(k)) return true;
    rejected.push({ issueKey: k, basis: PATTERNS_VERSION });
    return false;
  });

  // ── The v15 reading (title + summary), scored exactly as v15 scored it ─────
  // (a title alone is 50 and never auto-approves — the owner-approved change).
  const allHits = [...new Set([...patternHits(text), ...patternHits([titleRead, summary].filter(Boolean).join(" — "))])];
  for (const k of patternHits(titleText(m))) titleHits.add(k);
  const v15Keys = guard(allHits);
  const v15Cand = new Map<string, ProposalCandidate>();
  v15Keys.slice(0, PROPOSAL_MAX_PER_MEASURE).forEach((key, rank) => {
    const P: any = (BILL_KEY_PATTERNS as any)[key];
    const signals: string[] = [];
    let c: number;
    let capped = false;
    let titleOnly = false;
    if (summaryHits.has(key)) {
      c = CONF.summaryMatch; signals.push("summary-match");
      const unambiguous = v15Keys.length === 1;
      const clear = distinctPatternTerms(key, summary) >= SUMMARY_CLEAR_TERMS;
      if (unambiguous) { c += CONF.summaryUnambiguous; signals.push("summary-unambiguous"); }
      if (clear) { c += CONF.summaryClear; signals.push("summary-clear"); }
      capped = !(unambiguous && clear);
    } else if (titleHits.has(key)) { c = CONF.titleMatch; signals.push("title-match", TITLE_ONLY_SIGNAL); titleOnly = true; }
    else { c = CONF.combinedOnly; signals.push("combined-match"); capped = true; }
    if (P && P.facet) { c += CONF.facet; signals.push("facet"); }
    if (titleHits.has(key) && summaryHits.has(key)) { c += CONF.titleAndSummary; signals.push("title+summary-agree"); }
    if (kw === key) { c += CONF.keywordAgrees; signals.push("keyword-agrees"); }
    if (v15Keys.length > 1) { c -= CONF.competing; signals.push("competing-keys"); }
    if (rank > 0) { c -= CONF.secondaryRank; signals.push("secondary-key"); }
    if (capped && c > WEAK_SUMMARY_CAP) { c = WEAK_SUMMARY_CAP; signals.push("weak-summary-cap"); }
    if (titleOnly && c > TITLE_ONLY_CAP) { c = TITLE_ONLY_CAP; signals.push("title-only-cap"); }
    if (!directionClear) signals.push("reversal-cue");
    v15Cand.set(key, { issueKey: key, weight: rank === 0 ? PROPOSAL_PRIMARY_WEIGHT : PROPOSAL_SECONDARY_WEIGHT, basis: PATTERNS_VERSION, confidence: clamp(c), directionClear, supportMeaning, signals });
  });

  // ── The bill's own text ADDS: keys the text names, and a text reading that
  //    can lift a v15 key's score. A text reading reaches the auto-approve
  //    cutoff only with two readings agreeing: the CRS summary names the same
  //    key AND (when the bill has more than one operative section) a second
  //    section names it too; competing keys count over v15 + text together.
  //    A key the text alone adds (no summary or title reading) is capped below
  //    the cutoff, so full text never auto-approves a key by itself.
  const textCand = new Map<string, ProposalCandidate>();
  const textOrder: string[] = [];
  if (sections.length) {
    const perKey = new Map<string, number>();
    const termText: Record<string, string[]> = {};
    const operativeKeys = new Set<string>();
    for (const [si, raw] of sections.entries()) {
      const sec = stripForTopics(raw);
      for (const k of hitsAt(si)) {
        perKey.set(k, (perKey.get(k) || 0) + 1);
        (termText[k] ||= []).push(sec);
        if (!isNonOperativeSection(raw)) operativeKeys.add(k);
      }
    }
    const need = sectionsNeeded(sections.length);
    // A key found only in definitions / findings / sense-of-Congress sections does not count.
    for (const [k, n] of perKey) if (n < need || !operativeKeys.has(k)) perKey.delete(k);
    const order = [...perKey.keys()];
    const tKnown = guard(order.slice().sort((a, b) => (perKey.get(b)! - perKey.get(a)!) || order.indexOf(a) - order.indexOf(b)));
    const operativeSections = sections.filter((x) => !isNonOperativeSection(x)).length;
    const union = [...new Set([...v15Keys, ...tKnown])];
    for (const key of tKnown) {
      const P: any = (BILL_KEY_PATTERNS as any)[key];
      const n = perKey.get(key)!;
      const signals: string[] = ["text-match", `text-sections:${n}`];
      let c: number = CONF.textMatch;
      const unambiguous = union.length === 1;
      const clear = distinctPatternTerms(key, termText[key].join(" ")) >= SUMMARY_CLEAR_TERMS;
      if (unambiguous) { c += CONF.textUnambiguous; signals.push("text-unambiguous"); }
      if (clear) { c += CONF.textClear; signals.push("text-clear"); }
      if (P && P.facet) { c += CONF.facet; signals.push("facet"); }
      if (summaryHits.has(key)) { c += CONF.textAndSummary; signals.push("text+summary-agree"); }
      if (kw === key) { c += CONF.keywordAgrees; signals.push("keyword-agrees"); }
      if (union.length > 1) { c -= CONF.competing; signals.push("competing-keys"); }
      const rank = v15Cand.has(key) ? v15Keys.indexOf(key) : union.indexOf(key);
      if (rank > 0) { c -= CONF.secondaryRank; signals.push("secondary-key"); }
      const twoSections = n >= Math.min(2, operativeSections);
      // Two readings must agree, in a bill whose text points at one topic: a bill
      // that touches several keys never lifts one of them to auto-approve from text.
      // The side (support_meaning) is a guess when the direction cue is unclear, so
      // text never lifts such a mapping to auto-approve either.
      if ((!summaryHits.has(key) || !twoSections || union.length > 1 || !directionClear) && c > WEAK_SUMMARY_CAP) {
        c = WEAK_SUMMARY_CAP;
        signals.push(!summaryHits.has(key) ? "weak-text-cap" : union.length > 1 ? "multi-topic-text-cap" : !directionClear ? "unclear-side-text-cap" : "single-section-cap");
      }
      if (!directionClear) signals.push("reversal-cue");
      textCand.set(key, { issueKey: key, weight: rank === 0 ? PROPOSAL_PRIMARY_WEIGHT : PROPOSAL_SECONDARY_WEIGHT, basis: `${PATTERNS_VERSION}+text`, confidence: clamp(c), directionClear, supportMeaning, signals });
      textOrder.push(key);
    }
  }
  // v15 keys first, in v15 order (each at its v15 score, or the text score when
  // that is higher — never lower), then the keys only the text names.
  for (const [key, c15] of v15Cand) {
    const ct = textCand.get(key);
    accepted.push(ct && ct.confidence > c15.confidence ? { ...ct, weight: c15.weight, basis: `${PATTERNS_VERSION}+text` } : c15);
  }
  for (const key of textOrder) {
    if (v15Cand.has(key) || accepted.length >= PROPOSAL_MAX_PER_MEASURE) continue;
    accepted.push(textCand.get(key)!);
  }

  // The keyword suggester stands in when title + summary fit no pattern (as in v15), add-only.
  if (!patternHits(text).some((k) => ISSUE_KEYS.has(k)) && kw && ISSUE_KEYS.has(kw) && !accepted.some((c) => c.issueKey === kw)) {
    const signals = ["keyword-only"];
    if (!summary) signals.push(TITLE_ONLY_SIGNAL);
    if (!directionClear) signals.push("reversal-cue");
    accepted.push({ issueKey: kw, weight: PROPOSAL_KEYWORD_WEIGHT, basis: "keyword-suggester", confidence: clamp(CONF.keywordOnly), directionClear, supportMeaning, signals });
  }

  // ── Direction PER TOPIC, and the section evidence behind a side ────────────
  // The bill-wide cue above stays the fallback (and keeps feeding directionClear and every score, unchanged).
  // A topic with its own rule (energy production, gun safety) reads its own text instead; a side is claimed only
  // when an operative body section backs it (the cited sections, when cited sections were supplied).
  const evidenceFor = (key: string): { texts: string[]; source: "cited" | "body" | "none" } => {
    if (!sections.length) return { texts: [], source: "none" };
    const cs = m.citedSections;
    const spec = parseCited(Array.isArray(cs) ? cs : cs && typeof cs === "object" ? (cs as Record<string, string[]>)[key] : null);
    if (spec) {
      const texts = [...citedSectionIndexes(sections, spec)].sort((a, b) => a - b).filter((i) => isOperativeSection(sections[i])).map((i) => stripNonOperativeSubsections(sections[i]));
      return { texts, source: texts.length ? "cited" : "none" };
    }
    const texts: string[] = [];
    sections.forEach((sec, i) => { if (isOperativeSection(sec) && hitsAt(i).includes(key)) texts.push(stripNonOperativeSubsections(sec)); });
    return { texts, source: texts.length ? "body" : "none" };
  };
  const withSide = (c: ProposalCandidate): ProposalCandidate => {
    const ev = evidenceFor(c.issueKey);
    const special = topicDirection(c.issueKey, ev.texts.length ? ev.texts : [text].filter(Boolean));
    const sm: Side = special ? special.side : c.supportMeaning;
    const out: ProposalCandidate = { ...c, supportMeaning: sm, side: ev.texts.length ? sm : null, sideSource: ev.source, sideRule: special ? special.rule : ev.texts.length ? "bill-cue" : null };
    const mk = mirrorKey(c.issueKey);
    if (mk) out.mirror = { issueKey: mk, supportMeaning: oppositeSide(sm) };
    return out;
  };
  return { accepted: accepted.map(withSide), rejected };
}

// Should this scored candidate be promoted without a human? Never for a key the
// allow-list lacks, never below the cutoff. Direction does not gate it — the
// direction rule only chooses the support_meaning the promotion writes.
export function shouldAutoApprove(c: Pick<ProposalCandidate, "issueKey" | "confidence"> & { signals?: string[] }): boolean {
  // A title alone is never enough, whatever the cutoff is tuned to.
  if ((c.signals || []).includes(TITLE_ONLY_SIGNAL)) return false;
  return ISSUE_KEYS.has(c.issueKey) && c.confidence >= AUTO_APPROVE_CUTOFF;
}

// The rationale a confident proposal carries when auto-approval is off. It starts
// with PROPOSAL_RATIONALE ("auto — review") so it reads as a machine proposal
// everywhere that label is shown, then names the direction the machine would have
// chosen — explicitly as automatic, never as a decision.
export function suggestedRationale(p: Pick<ProposalCandidate, "supportMeaning" | "confidence" | "signals">): string {
  return `${PROPOSAL_RATIONALE} · automatic suggestion ${p.supportMeaning} — confidence ${p.confidence} (${confidenceBand(p.confidence)}: ${p.signals.join(", ")}); not approved`;
}

// Validate a proposal row against the guard before it is ever written. Exported
// so the write path and the tests check the exact same thing.
export function validateProposalRow(row: { issueKey: string; weight: number }): string | null {
  if (!ISSUE_KEYS.has(row.issueKey)) return `unknown issue key: ${row.issueKey}`;
  if (!Number.isInteger(row.weight) || row.weight < 0 || row.weight > PROPOSAL_MAX_WEIGHT) {
    return `proposal weight must be an integer 0..${PROPOSAL_MAX_WEIGHT}`;
  }
  return null;
}

// ── Repository interface (the DB-backed one is in vr-issue-proposals-db.ts) ────
export type MappingRow = {
  id: number;
  measureId: number;
  issueKey: string;
  weight: number;
  isPrimary: boolean;
  supportMeaning: string;
  rationale: string | null;
  sourceUrl: string | null;
  reviewStatus: string;
  reviewedAt: Date | string | null;
  reviewedBy: string | null;
  confidence?: number | null;
};

export type ProposalInsert = {
  measureId: number;
  issueKey: string;
  weight: number;
  isPrimary: boolean;
  supportMeaning: string;
  rationale: string;
  sourceUrl: string | null;
  reviewStatus: "proposed";
  confidence: number;
};

export type ReviewUpdate = Partial<
  Pick<MappingRow, "issueKey" | "weight" | "isPrimary" | "supportMeaning" | "rationale" | "sourceUrl" | "reviewStatus" | "reviewedAt" | "reviewedBy">
>;

export interface ProposalRepo {
  loadMeasures(ids: number[]): Promise<MeasureLite[]>;
  // Measure ids (of those given) that already have ANY vr_measure_issues row.
  mappedMeasureIds(ids: number[]): Promise<Set<number>>;
  // ON CONFLICT (measure_id, issue_key, support_meaning) DO NOTHING. The new row's id, or null
  // when nothing was written.
  insertProposal(row: ProposalInsert): Promise<number | null>;
  getMapping(id: number): Promise<MappingRow | null>;
  findMapping(measureId: number, issueKey: string): Promise<MappingRow | null>;
  // Guarded on the row still being in `expectStatus`; null when it was not.
  updateMapping(id: number, expectStatus: string, set: ReviewUpdate): Promise<MappingRow | null>;
  listMappings(opts: { status: string | null; limit: number }): Promise<MappingRow[]>;
  votersForMeasures(ids: number[]): Promise<string[]>;
  // Re-read the mapping version, then writeMemberPack for each member.
  refreshPacks(pids: string[]): Promise<{ written: number; errors: string[] }>;
}

// ── Propose for a set of measures ────────────────────────────────────────────
export type ProposeReport = {
  considered: number;
  skippedMapped: number;
  proposalsWritten: number;
  // Of those: promoted to 'reviewed' by the confidence cutoff, and left 'proposed'.
  autoApproved: number;
  queuedForReview: number;
  measuresProposed: number[];
  rejectedKeys: string[];
  packsWritten: number;
  affectedMembers: string[];
  errors: string[];
};

export async function proposeForMeasures(
  repo: ProposalRepo,
  measureIds: number[],
  opts: { refreshPacks?: boolean; autoApprove?: boolean } = {}
): Promise<ProposeReport> {
  // Off unless the caller asks: a machine-chosen direction is not a review.
  const autoApprove = opts.autoApprove === true;
  const ids = [...new Set(measureIds.filter((n) => Number.isInteger(n) && n > 0))];
  const out: ProposeReport = {
    considered: 0, skippedMapped: 0, proposalsWritten: 0, autoApproved: 0, queuedForReview: 0, measuresProposed: [],
    rejectedKeys: [], packsWritten: 0, affectedMembers: [], errors: [],
  };
  if (!ids.length) return out;

  const mapped = await repo.mappedMeasureIds(ids);
  const measures = await repo.loadMeasures(ids.filter((id) => !mapped.has(id)));
  out.skippedMapped = ids.filter((id) => mapped.has(id)).length;

  for (const m of measures) {
    out.considered++;
    try {
      const { accepted, rejected } = proposeIssueKeys(m);
      for (const r of rejected) out.rejectedKeys.push(r.issueKey);
      let wrote = false;
      for (const p of accepted) {
        const row: ProposalInsert = {
          measureId: m.id,
          issueKey: p.issueKey,
          weight: p.weight,
          isPrimary: false,
          supportMeaning: PROPOSAL_PLACEHOLDER_SUPPORT,
          // A confident proposal that is NOT being auto-approved keeps its
          // machine-suggested direction visible to the reviewer, labelled as such.
          rationale: !autoApprove && shouldAutoApprove(p) ? suggestedRationale(p) : PROPOSAL_RATIONALE,
          sourceUrl: m.sourceUrl ?? null,
          reviewStatus: REVIEW_STATUS.proposed,
          confidence: p.confidence,
        };
        const invalid = validateProposalRow(row);
        if (invalid) { out.rejectedKeys.push(p.issueKey); continue; }
        const id = await repo.insertProposal(row);
        if (id == null) continue;
        out.proposalsWritten++;
        wrote = true;
        // AUTO-APPROVAL: the same guarded transition a manual review makes
        // (proposed → reviewed, only while the row is still 'proposed'), with
        // the reviewer recorded as "auto". Below the cutoff the row stays in
        // the manual queue exactly as written above.
        if (autoApprove && shouldAutoApprove(p)) {
          const promoted = await repo.updateMapping(id, REVIEW_STATUS.proposed, {
            supportMeaning: SUPPORT_MEANINGS.has(p.supportMeaning) ? p.supportMeaning : "yea_supports",
            rationale: `auto-approved ${p.supportMeaning} — confidence ${p.confidence} (${confidenceBand(p.confidence)}: ${p.signals.join(", ")})`,
            reviewStatus: REVIEW_STATUS.reviewed,
            reviewedAt: new Date(),
            reviewedBy: AUTO_REVIEWER,
          });
          if (promoted) out.autoApproved++;
          else out.queuedForReview++;
        } else {
          out.queuedForReview++;
        }
      }
      if (wrote) out.measuresProposed.push(m.id);
    } catch (e: any) {
      out.errors.push(`propose ${m.id}: ${e?.message || String(e)}`);
    }
  }
  out.rejectedKeys = [...new Set(out.rejectedKeys)];

  if (out.measuresProposed.length) {
    out.affectedMembers = await repo.votersForMeasures(out.measuresProposed);
    if (opts.refreshPacks !== false && out.affectedMembers.length) {
      const res = await repo.refreshPacks(out.affectedMembers);
      out.packsWritten = res.written;
      out.errors.push(...res.errors);
    }
  }
  return out;
}

// ── Review ───────────────────────────────────────────────────────────────────
export type ReviewResult =
  | { ok: true; status: 200; row: MappingRow; packsWritten: number; errors: string[] }
  | { ok: false; status: 400 | 404 | 409; error: string };

const fail = (status: 400 | 404 | 409, error: string): ReviewResult => ({ ok: false, status, error });

// "auto" is reserved for the confidence cutoff, so the audit trail can always
// tell a machine promotion from a human one.
function cleanReviewer(v: unknown): string {
  const s = String(v ?? "").trim().slice(0, 80);
  return s && s.toLowerCase() !== AUTO_REVIEWER ? s : "operator";
}

// body: { issueKey?, supportMeaning, rationale?, sourceUrl?, reviewer? }
// (weight and isPrimary are retired; see below)
export async function reviewProposal(repo: ProposalRepo, id: number, body: any): Promise<ReviewResult> {
  if (!Number.isInteger(id) || id <= 0) return fail(400, "id must be a positive integer");
  const row = await repo.getMapping(id);
  if (!row) return fail(404, "mapping not found");
  if (row.reviewStatus !== REVIEW_STATUS.proposed) {
    // Curated and already-reviewed mappings are never edited from here.
    return fail(409, `only proposed mappings can be reviewed (this one is ${row.reviewStatus})`);
  }

  const b = body && typeof body === "object" ? body : {};
  const issueKey = b.issueKey == null || b.issueKey === "" ? row.issueKey : String(b.issueKey).trim();
  if (!ISSUE_KEYS.has(issueKey)) return fail(400, `unknown issue key: ${issueKey}`);

  // Bill weights are retired (Dec 13, 2026): every side counts as one full vote and
  // nothing reads the column. A reviewer no longer sets one; a confirmed row is
  // written at the full default. An old client that still sends a weight must send
  // a valid one, but it is not used.
  if (b.weight != null) {
    const w = Number(b.weight);
    if (!Number.isInteger(w) || w < 0 || w > 100) return fail(400, "weight, if sent, must be an integer 0..100 (it is not used)");
  }
  const weight = 100;
  const supportMeaning = String(b.supportMeaning ?? "");
  if (!SUPPORT_MEANINGS.has(supportMeaning)) {
    return fail(400, "supportMeaning is required: yea_supports or yea_opposes");
  }
  if (b.isPrimary != null && typeof b.isPrimary !== "boolean") return fail(400, "isPrimary must be a boolean");

  if (issueKey !== row.issueKey) {
    const clash = await repo.findMapping(row.measureId, issueKey);
    if (clash) return fail(409, `measure already has a ${clash.reviewStatus} mapping for ${issueKey}`);
  }

  const rationaleIn = b.rationale == null ? "" : String(b.rationale).trim().slice(0, 500);
  const rationale = rationaleIn && rationaleIn !== PROPOSAL_RATIONALE
    ? rationaleIn
    : "auto-proposed mapping, confirmed on review";
  const sourceUrl = b.sourceUrl == null || b.sourceUrl === "" ? row.sourceUrl : String(b.sourceUrl).trim();
  if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) return fail(400, "sourceUrl must be an http(s) URL");

  const updated = await repo.updateMapping(id, REVIEW_STATUS.proposed, {
    issueKey,
    weight,
    supportMeaning,
    // The primary flag is retired and unread; a review no longer sets it.
    isPrimary: row.isPrimary,
    rationale,
    sourceUrl: sourceUrl || null,
    reviewStatus: REVIEW_STATUS.reviewed,
    reviewedAt: new Date(),
    reviewedBy: cleanReviewer(b.reviewer),
  });
  if (!updated) return fail(409, "mapping changed while it was being reviewed — reload and retry");

  const voters = await repo.votersForMeasures([updated.measureId]);
  const res = voters.length ? await repo.refreshPacks(voters) : { written: 0, errors: [] };
  return { ok: true, status: 200, row: updated, packsWritten: res.written, errors: res.errors };
}

// body: { reviewer?, note? }
export async function rejectProposal(repo: ProposalRepo, id: number, body: any): Promise<ReviewResult> {
  if (!Number.isInteger(id) || id <= 0) return fail(400, "id must be a positive integer");
  const row = await repo.getMapping(id);
  if (!row) return fail(404, "mapping not found");
  if (row.reviewStatus !== REVIEW_STATUS.proposed) {
    return fail(409, `only proposed mappings can be rejected (this one is ${row.reviewStatus})`);
  }
  const b = body && typeof body === "object" ? body : {};
  const note = b.note == null ? "" : String(b.note).trim().slice(0, 300);
  const updated = await repo.updateMapping(id, REVIEW_STATUS.proposed, {
    reviewStatus: REVIEW_STATUS.rejected,
    rationale: note ? `${PROPOSAL_RATIONALE} — rejected: ${note}` : `${PROPOSAL_RATIONALE} — rejected`,
    reviewedAt: new Date(),
    reviewedBy: cleanReviewer(b.reviewer),
  });
  if (!updated) return fail(409, "mapping changed while it was being reviewed — reload and retry");
  // A rejected row was never verdict-bearing, but it does move the fingerprint, so
  // repack to keep the eager keys current.
  const voters = await repo.votersForMeasures([updated.measureId]);
  const res = voters.length ? await repo.refreshPacks(voters) : { written: 0, errors: [] };
  return { ok: true, status: 200, row: updated, packsWritten: res.written, errors: res.errors };
}
