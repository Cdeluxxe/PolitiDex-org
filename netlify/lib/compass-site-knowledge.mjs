// ─────────────────────────────────────────────────────────────────────────────
// Compass Mission 3 — Live Site-Knowledge Lookup (Part 1: Stances + WvA + Gaps)
// ─────────────────────────────────────────────────────────────────────────────
// Grounds Compass replies in PolitiDex's own live data:
//   1. Curated stance cards (db/share-stances.json) + optional live promoted
//      Evidence Locker stances (pdx_stated_positions, curated always wins).
//   2. Word vs Action (WvA) verdicts computed from stated positions paired
//      against formal legislative records (live voting-record rows when
//      provided, with db/share-index.json personRecord as zero-latency floor).
//   3. Canonical topic & branch metadata and ordering from issue-core-of.json
//      (pinned to PDXIssueColors / CORE_NATIONAL_ISSUES — never alphabetical).
//   4. Honest gap disclosure whenever PolitiDex lacks a stance card, tested
//      WvA verdict, or politician profile — plus a strictly anonymized demand
//      gap payload for Netlify Blobs (compass-demand-gaps.mjs).

import SHARE_INDEX from "../../db/share-index.json" with { type: "json" };
import { COMPASS_WVA_VIEW as WVA_SCORES, ensureLiveCompassWva } from "./compass-wva-store.mjs";
import SHARE_STANCES from "../../db/share-stances.json" with { type: "json" };
import ISSUE_CORE_TABLE from "./issue-core-of.json" with { type: "json" };
import {
  compassPersonRoute,
  compassPersonTopicRoute,
  compassTopicLabel,
  defaultCompassEntityIndex,
  normalizeEntityText,
  resolveCompassPerson,
  resolveCompassTopic,
} from "./compass-entity-resolver.mjs";
import { sanitizePoliticianName } from "./compass-demand-gaps.mjs";
import { detectSiteKnowledgeP2Intent, resolveCompassSiteKnowledgeP2 } from "./compass-site-knowledge-p2.mjs";

const CORE_OF = (ISSUE_CORE_TABLE && ISSUE_CORE_TABLE.coreOf) || {};
const PALETTE = (ISSUE_CORE_TABLE && ISSUE_CORE_TABLE.palette) || {};
const CANONICAL_BRANCH_KEYS = Object.keys(PALETTE);
const BRANCH_ORDER_MAP = new Map(CANONICAL_BRANCH_KEYS.map((k, i) => [k, i]));
const LEAF_ORDER_MAP = new Map(Object.keys(CORE_OF).map((k, i) => [k, i]));

const ISSUE_LABELS = (SHARE_INDEX && SHARE_INDEX.issues) || {};
const PEOPLE_MAP = (SHARE_INDEX && SHARE_INDEX.people) || {};
const PERSON_ALIASES = (SHARE_INDEX && SHARE_INDEX.personAliases) || {};
const CURATED_STANCES = (SHARE_STANCES && SHARE_STANCES.stances) || {};
const CURATED_POSITIONS = (SHARE_STANCES && SHARE_STANCES.positions) || {};

function stripLeadingEmoji(s) {
  return String(s || "")
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function canonicalPid(pid) {
  const raw = String(pid || "").trim().toLowerCase();
  if (!raw) return "";
  if (Object.prototype.hasOwnProperty.call(PEOPLE_MAP, raw)) return raw;
  if (Object.prototype.hasOwnProperty.call(PERSON_ALIASES, raw)) {
    return String(PERSON_ALIASES[raw] || "");
  }
  return raw;
}

/**
 * Return canonical topic + branch metadata (PDXIssueColors palette & order).
 */
export function canonicalTopicMeta(issueKey) {
  const key = String(issueKey || "").trim().toLowerCase();
  const rawLabel = ISSUE_LABELS[key] || "";
  const issueLabel = rawLabel ? stripLeadingEmoji(rawLabel) : compassTopicLabel(key);
  const branchKey = CORE_OF[key] || null;
  const pal = branchKey && PALETTE[branchKey] ? PALETTE[branchKey] : null;
  const branchOrder = branchKey && BRANCH_ORDER_MAP.has(branchKey) ? BRANCH_ORDER_MAP.get(branchKey) : 999;
  const leafOrder = LEAF_ORDER_MAP.has(key) ? LEAF_ORDER_MAP.get(key) : 9999;
  return {
    issueKey: key,
    issueLabel,
    branchKey,
    branchLabel: pal ? pal.label : null,
    branchColor: pal ? pal.color : null,
    branchInk: pal ? pal.ink : null,
    branchOrder,
    leafOrder,
  };
}

/**
 * Sort any array of topic-bearing items in PolitiDex's canonical branch order
 * (matching PDXIssueColors / CORE_NATIONAL_ISSUES — never alphabetical).
 */
export function sortByCanonicalBranch(items, getIssueKey = (x) => x.issueKey) {
  return (Array.isArray(items) ? items : []).slice().sort((a, b) => {
    const ma = canonicalTopicMeta(getIssueKey(a));
    const mb = canonicalTopicMeta(getIssueKey(b));
    if (ma.branchOrder !== mb.branchOrder) return ma.branchOrder - mb.branchOrder;
    if (ma.leafOrder !== mb.leafOrder) return ma.leafOrder - mb.leafOrder;
    return ma.issueKey.localeCompare(mb.issueKey);
  });
}

/**
 * Extract a verbatim quoted passage from a curated stance card text if one
 * actually appears inside quotation marks. Never invents or paraphrases.
 */
function extractVerbatimQuote(text) {
  const s = String(text || "");
  const curly = s.match(/“([^”]{12,320})”/);
  if (curly && curly[1]) return curly[1].trim();
  const straight = s.match(/"([^"]{12,320})"/);
  if (straight && straight[1]) return straight[1].trim();
  return null;
}

/**
 * Look up all verified stance cards for a politician (curated + optional live
 * promoted stances; curated always wins on the same issueKey).
 * Always returned in canonical branch order.
 */
export async function lookupPoliticianStanceCards(pid, opts = {}) {
  const id = canonicalPid(pid);
  if (!id) return [];

  const curatedStances = opts.curatedStances || CURATED_STANCES;
  const curatedPositions = opts.curatedPositions || CURATED_POSITIONS;
  const byKey = new Map();

  // 1. Curated stance cards from db/share-stances.json
  const posEntry = curatedPositions[id];
  const candidateKeys =
    posEntry && Array.isArray(posEntry.k) && posEntry.k.length
      ? posEntry.k
      : null;

  if (candidateKeys) {
    for (const ik of candidateKeys) {
      const card = curatedStances[`${id}|${ik}`];
      if (!card || !card.t) continue;
      const meta = canonicalTopicMeta(ik);
      byKey.set(ik, {
        ...meta,
        stance: card.w || "unclear",
        headline: card.h || meta.issueLabel,
        text: String(card.t),
        quote: extractVerbatimQuote(card.t),
        sourceLabel: card.s ? String(card.s) : null,
        sourceUrl: card.u ? String(card.u) : null,
        provenance: "curated",
      });
    }
  } else {
    const prefix = `${id}|`;
    for (const [k, card] of Object.entries(curatedStances)) {
      if (!k.startsWith(prefix) || !card || !card.t) continue;
      const ik = k.slice(prefix.length);
      const meta = canonicalTopicMeta(ik);
      byKey.set(ik, {
        ...meta,
        stance: card.w || "unclear",
        headline: card.h || meta.issueLabel,
        text: String(card.t),
        quote: extractVerbatimQuote(card.t),
        sourceLabel: card.s ? String(card.s) : null,
        sourceUrl: card.u ? String(card.u) : null,
        provenance: "curated",
      });
    }
  }

  // 2. Optional live pipeline-promoted stances (curated always wins)
  if (typeof opts.loadLiveStances === "function") {
    try {
      const liveCards = await opts.loadLiveStances(id);
      if (Array.isArray(liveCards)) {
        for (const c of liveCards) {
          const ik = String(c?.issueKey || c?.issue_key || "").trim().toLowerCase();
          if (!ik || byKey.has(ik) || !c?.text) continue;
          const meta = canonicalTopicMeta(ik);
          byKey.set(ik, {
            ...meta,
            stance: c.issueStance || c.stance || "unclear",
            headline: c.topic || c.headline || meta.issueLabel,
            text: String(c.text),
            quote: extractVerbatimQuote(c.text),
            sourceLabel: c.source?.label || c.sourceLabel || null,
            sourceUrl: c.source?.url || c.sourceUrl || null,
            provenance: "pipeline",
          });
        }
      }
    } catch {
      // Live enrichment failure never breaks curated stance lookup.
    }
  }

  return sortByCanonicalBranch([...byKey.values()], (c) => c.issueKey);
}

// ── Word vs Action scores: the generated site-engine file ────────────────────
// db/compass-wva-scores.json is written by scripts/gen-compass-wva-scores.mjs
// from the site's own scoring engine, so the figures Compass quotes are the
// figures the profile prints. Lens keys: executives "bundled" (Bills Signed or
// Vetoed, the default) and "all" (All Actions); legislators "focused" (Focused
// bills, the default), "all" (All Votes) and "bundled" (Omnibus bills).
export const COMPASS_WVA_SCORES = WVA_SCORES;

export function wvaVerdictForPct(pct) {
  if (typeof pct !== "number" || !Number.isFinite(pct)) return { score: null, token: "untested", label: "Not yet tested" };
  const score = Math.round(pct);
  if (score >= 85) return { score, token: "backed_up", label: "Backed up" };
  if (score >= 70) return { score, token: "mostly_backed", label: "Mostly backs it up" };
  if (score >= 50) return { score, token: "mixed", label: "Mixed record" };
  if (score >= 30) return { score, token: "mostly_contradicts", label: "Mostly contradicts" };
  return { score, token: "contradicted", label: "Says one thing, does another" };
}

export function wvaLensLabel(lens, executive, governor = false) {
  const table = (WVA_SCORES && WVA_SCORES.lensLabels) || {};
  const labels = governor && table.governor ? table.governor : executive ? table.executive : table.legislator;
  return (labels && labels[lens]) || (table.governor && table.governor[lens]) || lens;
}

function scoreRow(pid, opts) {
  const table = opts.wvaScores || (WVA_SCORES && WVA_SCORES.people) || {};
  return table[pid] || null;
}

/**
 * A politician's Word vs Action summary from db/compass-wva-scores.json:
 * the default-lens score and verdict, every published lens, per-topic actual
 * match percentages on the default lens, and stance flips. Never fabricates a
 * score: a politician with no published lens has hasVerdict false.
 */
export async function lookupPoliticianWvaSummary(pid, opts = {}) {
  const id = canonicalPid(pid);
  if (id && !opts.wvaScores) {
    await ensureLiveCompassWva(id);
    const raw = String(pid || "").trim().toLowerCase();
    if (raw && raw !== id) await ensureLiveCompassWva(raw);
  }
  const empty = {
    hasVerdict: false,
    overallScore: null,
    verdictToken: "untested",
    verdictLabel: "Not yet tested",
    testedCount: 0,
    backedUpCount: 0,
    mixedCount: 0,
    contradictedCount: 0,
    topics: [],
    formalRecordOnly: [],
    executive: false,
    defaultLens: null,
    defaultLensLabel: null,
    lenses: [],
    flips: [],
  };
  if (!id) return empty;
  const row = scoreRow(id, opts);
  if (!row) return empty;
  const executive = !!row.exec;
  const lenses = [];
  for (const [lens, v] of Object.entries(row.lenses || {})) {
    if (!Array.isArray(v) || typeof v[0] !== "number") continue;
    const cls = wvaVerdictForPct(v[0]);
    lenses.push({ lens, label: wvaLensLabel(lens, executive, !!row.gov), score: cls.score, verdictLabel: cls.label, verdictToken: cls.token, testedCount: v[1] || 0, isDefault: lens === row.def });
  }
  const flips = (Array.isArray(row.flips) ? row.flips : []).map((f) => ({
    issueKey: f[0],
    issueLabel: canonicalTopicMeta(f[0]).issueLabel,
    label: f[1] || "",
    basis: f[2] || "",
  }));
  const def = lenses.find((l) => l.isDefault) || null;
  const topics = [];
  let backedUpCount = 0;
  let mixedCount = 0;
  let contradictedCount = 0;
  for (const [ik, v] of Object.entries(row.topics || {})) {
    if (!Array.isArray(v) || typeof v[0] !== "number") continue;
    const cls = wvaVerdictForPct(v[0]);
    if (cls.token === "backed_up" || cls.token === "mostly_backed") backedUpCount += 1;
    else if (cls.token === "mixed") mixedCount += 1;
    else contradictedCount += 1;
    topics.push({
      ...canonicalTopicMeta(ik),
      score: cls.score,
      judged: v.length > 1 ? v[1] : null,
      verdictToken: cls.token,
      verdictLabel: cls.label,
    });
  }
  return {
    ...empty,
    hasVerdict: !!def,
    overallScore: def ? def.score : null,
    verdictToken: def ? def.verdictToken : "untested",
    verdictLabel: def ? def.verdictLabel : "Not yet tested",
    testedCount: def ? def.testedCount : topics.length,
    backedUpCount,
    mixedCount,
    contradictedCount,
    topics: sortByCanonicalBranch(topics, (t) => t.issueKey),
    executive,
    defaultLens: def ? def.lens : null,
    defaultLensLabel: def ? def.label : null,
    lenses,
    flips,
  };
}

// ── Query intent & entity detection ─────────────────────────────────────────
const WVA_INTENT_RE =
  /\b(?:word\s+(?:vs\.?|versus)\s+action|wva|walk\s+the\s+talk|vote\s+how\s+(?:they|he|she)\s+talk|match\s+(?:their|his|her)\s+(?:words?|stances?)|kept\s+(?:their|his|her)\s+word|voting\s+record|contradict(?:s|ed|ion)?|backed\s+up|hypocrit|consistency\s+score|alignment\s+score|action\s+score)\b/i;

const NON_PERSON_PHRASES = new Set([
  "i", "me", "my", "you", "your", "we", "us", "our", "they", "them", "their", "he", "she", "it",
  "someone", "anyone", "everyone", "people", "voters", "americans", "citizens", "politicians",
  "congress", "senate", "house", "government", "federal government", "supreme court", "white house",
  "democrats", "republicans", "independents", "conservatives", "liberals", "libertarians", "gop",
  "the party", "both parties", "politidex", "compass", "constitution", "the constitution",
  "america", "united states", "the us", "the u s", "utah", "texas", "california", "florida",
  "my rep", "my reps", "my senator", "my senators", "my representative", "my congressman",
]);

function looksLikePersonName(phrase) {
  const clean = String(phrase || "")
    .replace(/^(?:rep\.?|sen\.?|gov\.?|mayor|congressman|congresswoman|representative|senator|governor|president|vice president|candidate)\s+/i, "")
    .replace(/['’]s$/i, "")
    .trim();
  if (!clean || clean.length < 3 || clean.length > 60) return false;
  const norm = normalizeEntityText(clean);
  if (!norm || NON_PERSON_PHRASES.has(norm)) return false;
  const words = norm.split(" ").filter(Boolean);
  if (words.length < 2 || words.length > 4) return false;
  // Require at least two alphabetic words (e.g. "Jane Doe")
  if (!words.every((w) => /^[a-z]{2,24}$/.test(w))) return false;
  return true;
}

function cleanExtractedTarget(s) {
  return String(s || "")
    .replace(/[?!.,;:]+$/g, "")
    .replace(/['’]s$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract (personPhrase, topicPhrase, intent) from a natural Compass question.
 */
const FLIP_WORDS_RE = /\b(?:change[sd]?|changed|flip(?:s|ped)?|switch(?:ed)?|reverse[sd]?|reversed|walk(?:ed)?\s+back)\b/i;
const FLIP_QUESTION_RE =
  /^(?:.*?\b)?(?:did|does|has|have|had|is|was)\s+(.+?)\s+(?:ever\s+)?(?:change[sd]?|changed|flip(?:s|ped)?|switch(?:ed)?|reverse[sd]?|reversed|walk(?:ed)?\s+back)\b(?:\s+(?:his|her|their)\s+(?:stance|position|view|mind))?(?:\s+(?:on|about)\s+([^?.;]+?))?(?:\s+(?:on\s+)?anything)?\s*[?.!]*$/i;
const SCORE_QUESTION_RE =
  /^(?:why\s+(?:is|does|was)\s+(.+?)\s+(?:only\s+|at\s+)?\d{1,3}\s*%|why\s+(?:is|does)\s+(.+?)(?:['’]s)?\s+(?:word\s+(?:vs\.?|versus)\s+action\s+)?score\b)/i;

// Words that never appear inside a politician's name. A captured phrase that
// contains one ("me their", "me who", "Where do the") is not a person, so it
// must not become an "unprofiled politician" gap disclosure.
const NON_NAME_WORDS = new Set([
  "me", "my", "their", "them", "they", "who", "whom", "whose", "the", "do", "does", "did", "where", "what",
  "why", "how", "when", "which", "show", "tell", "give", "us", "you", "your", "our", "we", "i", "is", "are",
  "was", "were", "has", "have", "had", "and", "or", "also", "voted", "vote", "votes", "stances", "stance",
  "come", "from", "his", "her", "its", "this", "that", "these", "those", "any", "some", "all", "about",
]);
function phraseHasNonNameWords(phrase) {
  const words = normalizeEntityText(phrase).split(" ").filter(Boolean);
  return words.some((w) => NON_NAME_WORDS.has(w));
}

// Unique profiled politician named in free text, by full name, "first last",
// or a distinctive surname / nickname. Common-word surnames need a first name.
function findProfiledPersonInText(text, index) {
  const norm = " " + normalizeEntityText(text) + " ";
  const hits = new Map();
  for (const p of index.people) {
    if (p.full && p.tokens.length >= 2 && norm.includes(" " + p.full + " ")) { hits.set(p.pid, p); continue; }
    if (p.tokens.length >= 2 && norm.includes(" " + p.first + " " + p.last + " ")) { hits.set(p.pid, p); continue; }
    if (p.initials && norm.includes(" " + p.initials + " ")) hits.set(p.pid, p);
  }
  if (hits.size === 0) {
    for (const [nick, pid] of Object.entries({ trump: "trump", massie: "massie", rubio: "rubio", biden: "biden", bernie: "sanders", schumer: "schumer", newsom: "newsom", vance: "vance", aoc: "aoc" })) {
      if (!norm.includes(" " + nick + " ")) continue;
      const r = resolveCompassPerson(nick, index);
      if (r.status === "one") hits.set(r.person.pid, r.person);
      else if (index.bySlug.has(pid)) hits.set(pid, index.bySlug.get(pid));
    }
  }
  if (hits.size === 0) {
    // Distinctive single surname ("Massie"), only when exactly one person has it
    // and it is not a common English word.
    const byLast = new Map();
    for (const p of index.people) {
      if (!p.last || p.last.length < 4) continue;
      if (!byLast.has(p.last)) byLast.set(p.last, []);
      byLast.get(p.last).push(p);
    }
    for (const [last, list] of byLast) {
      if (!norm.includes(" " + last + " ")) continue;
      const r = resolveCompassPerson(last, index);
      if (r.status === "one") hits.set(r.person.pid, r.person);
    }
  }
  if (hits.size === 1) return [...hits.values()][0];
  if (hits.size > 1) {
    const arr = [...hits.values()];
    const isFedOrGov = (x) => /president|senator|u\.?s\.?\s+rep|governor/i.test(String(x.office || x.role || "")) && !/state\s+(sen|rep)/i.test(String(x.office || x.role || ""));
    const fed = arr.filter(isFedOrGov);
    if (fed.length === 1) return fed[0];
  }
  return null;
}

function topicAfterOn(text) {
  const m = /\b(?:on|about|regarding)\s+(?:the\s+)?([^?.;]+?)\s*[?.!]*$/i.exec(String(text || ""));
  if (!m) return null;
  const t = cleanExtractedTarget(m[1]);
  return /^(?:anything|something|it|this|that)$/i.test(t) ? null : t;
}

export function detectSiteKnowledgeQuery(rawText, index = defaultCompassEntityIndex()) {
  const text = String(rawText || "").trim();
  if (!text || text.length < 6) return null;

  const isWva = WVA_INTENT_RE.test(text);
  let personPhrase = null;
  let topicPhrase = null;

  const patterns = [
    // "Where does Thomas Massie stand on healthcare?"
    /\bwhere\s+does\s+([^?,;]+?)\s+stand(?:\s+on\s+([^?.;]+))?/i,
    // "What is Thomas Massie's stance/position/Word vs Action score on healthcare?"
    /\bwhat(?:'s|\s+is|\s+are)\s+([^?,;]+?)(?:['’]s)?\s+(?:word\s+(?:vs\.?|versus)\s+action(?:\s+score|\s+verdict|\s+record)?|wva(?:\s+score|\s+verdict|\s+record)?|voting\s+record|stances?|positions?|views?|record)(?:\s+(?:on|about|for)\s+([^?.;]+))?/i,
    // "How does Thomas Massie vote on healthcare?" / "Does Thomas Massie vote how he talks on healthcare?"
    /\b(?:how|does)\s+([^?,;]+?)\s+(?:vote|voted|act|walk\s+the\s+talk|match\s+(?:his|her|their)\s+words?|support|oppose|feel|say)(?:\s+(?:how\s+(?:he|she|they)\s+talks?\s+)?(?:on|about)?\s*([^?.;]+))?/i,
    // "Tell me about Thomas Massie's Word vs Action / stances on healthcare"
    /\b(?:tell\s+me\s+about|show\s+me|check|look\s+up|what\s+do\s+you\s+have\s+on)\s+([^?,;]+?)(?:['’]s)?\s+(?:word\s+(?:vs\.?|versus)\s+action(?:\s+score|\s+verdict|\s+record)?|wva(?:\s+score|\s+verdict)?|voting\s+record|stances?|positions?)(?:\s+(?:on|about)\s+([^?.;]+))?/i,
    // "Thomas Massie's stance on healthcare" / "Thomas Massie Word vs Action"
    /^([^?,;]{3,55}?)(?:['’]s)?\s+(?:word\s+(?:vs\.?|versus)\s+action(?:\s+score|\s+verdict|\s+record)?|wva(?:\s+score|\s+verdict)?|voting\s+record|stances?|positions?)(?:\s+(?:on|about)\s+([^?.;]+))?/i,
  ];

  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    const candPerson = cleanExtractedTarget(m[1]);
    if (!candPerson || NON_PERSON_PHRASES.has(normalizeEntityText(candPerson))) continue;
    personPhrase = candPerson;
    if (m[2]) topicPhrase = cleanExtractedTarget(m[2]);
    break;
  }

  // Flip / score questions the patterns above do not cover:
  // "Did Trump change his stance on Bitcoin?", "Has Massie flipped on anything?",
  // "why is Trump 87%?", "Why is Massie's score what it is?".
  let flipAsk = false;
  if (!personPhrase) {
    const flip = FLIP_QUESTION_RE.exec(text);
    if (flip) {
      personPhrase = cleanExtractedTarget(flip[1]);
      if (flip[2]) topicPhrase = cleanExtractedTarget(flip[2]);
      flipAsk = true;
    } else {
      const sc = SCORE_QUESTION_RE.exec(text);
      if (sc) personPhrase = cleanExtractedTarget(sc[1] || sc[2] || "");
    }
  } else if (FLIP_WORDS_RE.test(personPhrase)) {
    // "Did Trump change his stance on Bitcoin?" matched the "<X> stance on <Y>"
    // pattern with X = "Did Trump change his". Keep the name only.
    const inner = /^(?:did|does|has|have|had|is|was)\s+(.+?)\s+(?:ever\s+)?(?:change[sd]?|changed|flip(?:ped)?|switch(?:ed)?|reverse[sd]?|reversed|walk(?:ed)?\s+back)(?:\s+(?:his|her|their))?$/i.exec(personPhrase);
    if (inner) {
      personPhrase = cleanExtractedTarget(inner[1]);
      flipAsk = true;
    }
  }

  if (!personPhrase) {
    // "What has Massie said about the national debt?", "Tell me about Senator
    // Jim Justice", "why is Trump 87%": find a profiled politician named
    // anywhere in the question. Only a unique match counts.
    const found = findProfiledPersonInText(text, index);
    if (!found) return null;
    const topicPhrase2 = topicAfterOn(text);
    const topicRes2 = topicPhrase2 ? resolveCompassTopic(topicPhrase2, found.pid) : { status: "none" };
    return {
      intent: FLIP_WORDS_RE.test(text) ? "flip_lookup" : /\bscore\b|%|\bword\s+(?:vs\.?|versus)\s+action\b/i.test(text) ? "wva_lookup" : "stance_lookup",
      personStatus: "found",
      person: found,
      rawPersonName: found.name,
      topicPhrase: topicPhrase2 || null,
      topicKey: topicRes2.status === "one" ? topicRes2.key : null,
    };
  }
  if (phraseHasNonNameWords(personPhrase)) {
    const found = findProfiledPersonInText(text, index);
    if (!found) return null;
    const topicPhrase2 = topicPhrase || topicAfterOn(text);
    const topicRes2 = topicPhrase2 ? resolveCompassTopic(topicPhrase2, found.pid) : { status: "none" };
    return {
      intent: FLIP_WORDS_RE.test(text) ? "flip_lookup" : /\bscore\b|%|\bword\s+(?:vs\.?|versus)\s+action\b|\bpromises?\b|\brecord\b/i.test(text) ? "wva_lookup" : "stance_lookup",
      personStatus: "found",
      person: found,
      rawPersonName: found.name,
      topicPhrase: topicPhrase2 || null,
      topicKey: topicRes2.status === "one" ? topicRes2.key : null,
    };
  }

  // Resolve politician against PolitiDex roster
  const personRes = resolveCompassPerson(personPhrase, index);
  const intent = flipAsk ? "flip_lookup" : isWva || SCORE_QUESTION_RE.test(text) ? "wva_lookup" : "stance_lookup";

  if (personRes.status === "one" && personRes.person) {
    const pid = personRes.person.pid || personRes.person.id;
    const topicRes = topicPhrase ? resolveCompassTopic(topicPhrase, pid) : { status: "none" };
    return {
      intent,
      personStatus: "found",
      person: personRes.person,
      rawPersonName: personRes.person.name,
      topicPhrase: topicPhrase || null,
      topicKey: topicRes.status === "one" ? topicRes.key : null,
    };
  }

  if (personRes.status === "none" && looksLikePersonName(personPhrase)) {
    const topicRes = topicPhrase ? resolveCompassTopic(topicPhrase, null) : { status: "none" };
    return {
      intent: isWva ? "wva_lookup" : "profile_lookup",
      personStatus: "unprofiled",
      person: null,
      rawPersonName: sanitizePoliticianName(personPhrase),
      topicPhrase: topicPhrase || null,
      topicKey: topicRes.status === "one" ? topicRes.key : null,
    };
  }

  return null;
}

/**
 * Format a compact grounded site-knowledge block for Compass's system prompt.
 */
export function siteKnowledgePromptBlock(k) {
  if (!k || !k.matched) return "";
  const lines = [
    "",
    "LIVE POLITIDEX SITE KNOWLEDGE (GROUNDED — CITE ONLY THESE VERIFIED FACTS):",
    "- Hard rule: NEVER invent stances, quotes, dates, source URLs, or Word vs Action numbers that are not listed below.",
  ];

  if (k.gap && k.disclosure) {
    lines.push(`- HONEST GAP DISCLOSURE (REQUIRED): State plainly to the visitor: "${k.disclosure}"`);
  }

  if (k.politician) {
    const p = k.politician;
    lines.push(
      `- Politician: ${p.name} (${[p.office, p.state, p.party].filter(Boolean).join(" · ")}) — profile route: ${p.route}`
    );
    lines.push(`- Documented stance cards on PolitiDex: ${k.stanceTotalCount}`);
    if (k.topTrackedTopics && k.topTrackedTopics.length) {
      const topicList = k.topTrackedTopics
        .slice(0, 6)
        .map((t) => (t.branchLabel ? `${t.issueLabel} [${t.branchLabel}]` : t.issueLabel))
        .join("; ");
      lines.push(`- Tracked topics (canonical branch order): ${topicList}`);
    }
  } else if (k.unprofiledName) {
    lines.push(`- Requested politician: ${k.unprofiledName} (NOT YET PROFILED on PolitiDex — suggest /reps or /find)`);
  }

  if (k.stanceHit) {
    const s = k.stanceHit;
    const topicRoute = k.politician ? compassPersonTopicRoute(k.politician.id, s.issueKey) : null;
    lines.push(
      `- Verified Stance Card [${s.issueKey} — ${s.issueLabel} | Branch: ${s.branchLabel || "Core"}]: direction=${s.stance}; headline="${s.headline}"`
    );
    lines.push(`  Summary: ${s.text}`);
    if (s.quote) lines.push(`  Verbatim quote on file: "${s.quote}"`);
    if (s.sourceLabel || s.sourceUrl) {
      lines.push(`  Source: ${[s.sourceLabel, s.sourceUrl].filter(Boolean).join(" — ")}`);
    }
    if (topicRoute) lines.push(`  Deep link: ${topicRoute}`);
  }

  if (Array.isArray(k.relatedCards) && k.relatedCards.length && k.topic) {
    lines.push(
      `- No card is filed under the exact topic ${k.topic.issueLabel} [${k.topic.issueKey}], but this is NOT a gap: ${k.politician ? k.politician.name : "this politician"} has ${k.relatedCards.length} documented stance card(s) on the same branch (${k.topic.branchLabel || k.topic.branchKey}). Use these:`
    );
    for (const c of k.relatedCards.slice(0, 6)) {
      const meta = canonicalTopicMeta(c.issueKey);
      lines.push(`  · [${c.issueKey} — ${meta.issueLabel}]: direction=${c.stance}; headline="${c.headline}"${c.text ? ". " + String(c.text).slice(0, 300) : ""}${c.sourceLabel ? " (Source: " + c.sourceLabel + ")" : ""}`);
    }
  }

  if (k.wvaSummary && k.wvaSummary.hasVerdict) {
    const w = k.wvaSummary;
    const scorePart = w.overallScore != null ? `${w.overallScore}% (${w.verdictLabel})` : w.verdictLabel;
    lines.push(
      `- Word vs Action Score on the profile (quote this default-lens percentage exactly; when you cite another lens, name that lens), default lens "${w.defaultLensLabel}" (the lens the profile opens on): ${scorePart} across ${w.testedCount} tested issue(s) — ${w.backedUpCount} backed up, ${w.mixedCount} mixed, ${w.contradictedCount} contradicted.`
    );
    const others = (w.lenses || []).filter((l) => !l.isDefault);
    if (others.length) {
      lines.push(
        `  Other lens${others.length === 1 ? "" : "es"} (one tap away on the profile): ` +
          others.map((l) => `${l.label}: ${l.score}% (${l.verdictLabel}) across ${l.testedCount} tested issue(s)`).join("; ") + "."
      );
    }
    lines.push("  Five-tier ladder: 85-100 Backed up, 70-84 Mostly backs it up, 50-69 Mixed record, 30-49 Mostly contradicts, 0-29 Says one thing, does another.");
    if (k.topicWva) {
      const tw = k.topicWva;
      const twScore = tw.score != null ? `${tw.score}% (${tw.verdictLabel})` : tw.verdictLabel;
      lines.push(
        `  Topic WvA [${tw.issueKey} — ${tw.issueLabel}], actual match on the default lens: ${twScore}${tw.judged ? ` from ${tw.judged} judged action(s)` : ""}`
      );
    } else if (w.topics.length) {
      const topWva = w.topics
        .slice(0, 6)
        .map((t) => `${t.issueLabel}: ${t.score}% (${t.verdictLabel})`)
        .join("; ");
      lines.push(`  Tested issues, actual match percentage (canonical branch order): ${topWva}`);
    }
  } else if (k.politician) {
    lines.push("- Verified Word vs Action Summary: No tested Word vs Action verdict on file yet (do NOT invent a percentage).");
  }
  if (k.politician && k.wvaSummary && Array.isArray(k.wvaSummary.flips)) {
    const resultChecks = (k.wvaSummary.topics || [])
      .filter((t) => t && typeof t.issueKey === "string" && t.issueKey.startsWith("result_"))
      .map((t) => {
        const label = t.issueKey === "result_gas_prices" ? "Gas prices promise" : t.issueKey === "result_grocery_prices" ? "Grocery prices promise" : t.issueKey === "result_end_ukraine_war" ? "Promise to end the Ukraine war" : t.issueKey === "result_manufacturing_jobs" ? "Manufacturing jobs promise" : t.issueKey === "result_factory_construction" ? "Factory construction promise" : (t.issueLabel || t.issueKey.slice(7).replace(/_/g, " "));
        return `${label}: ${t.score}% (${t.verdictLabel})`;
      });
    if (resultChecks.length) {
      lines.push(`- Promised-result checks on file (1x weight in default lens and All Actions; open-ended price promises measured as Year 1 average vs inauguration-day baseline): ${resultChecks.join("; ")}.`);
    }
    const flips = k.wvaSummary.flips;
    if (flips.length) {
      lines.push(`- Stance flips on file (${flips.length}):`);
      for (const f of flips.slice(0, 8)) {
        lines.push(`  · ${f.issueLabel} [${f.issueKey}]: ${f.label}${f.basis ? ". " + f.basis + "." : ""}`);
      }
    } else {
      lines.push("- Stance flips on file: none recorded for this politician.");
    }
  }

  return lines.join("\n");
}

/**
 * Main entry point: resolve live site knowledge (stance cards + WvA verdicts +
 * honest gap disclosure + anonymized demand gap payload) for a visitor turn.
 */
// Questions about what the Word vs Action score or its verdict words mean.
const SCORE_METHOD_RE =
  /\b(?:word\s+(?:vs\.?|versus)\s+action|wva|scored?|promised?\s+results?|result\s+checks?|stance\s+flips?|backed\s+up|mostly\s+backs\s+it\s+up|mixed\s+record|mostly\s+contradicts|says\s+one\s+thing)\b/i;
function isScoreMethodQuestion(text) {
  const t = String(text || "");
  if (!SCORE_METHOD_RE.test(t)) return false;
  return /\b(?:mean|means|calculate[sd]?|computed?|work|works|how|what\s+is|what's|explain|ladder|tiers?|verdict)\b/i.test(t);
}
const SCORE_METHOD_BLOCK = [
  "",
  "LIVE POLITIDEX SITE KNOWLEDGE (GROUNDED — CITE ONLY THESE VERIFIED FACTS):",
  "- Word vs Action compares what a politician said (their stated positions, from primary sources) with what they did in office (votes, and for executives signed bills, vetoes and executive actions).",
  "- Each tested topic uses its actual match percentage, never a fixed value for a label. Topics are weighted equally, with less weight for topics backed by only a few actions, and a topic where the politician flipped away from the position they campaigned on counts more heavily against them.",
  "- Promised-result checks (such as groceries, gas prices, or a war deadline) count at 1x (RESULT_CHECK_WEIGHT = 1) in both the default bills lens and All Actions. Open-ended price promises like groceries or gas are measured as a Year 1 average against the inauguration-day baseline, not a single anniversary day.",
  "- Stance flips: a flip counts as 3 contradictions, caps the topic at 69%, and gives the flipped topic 4x weight in the headline score, the same for every branch.",
  "- Primary sources only: Congress.gov roll calls and bills, state legislature records, Federal Register executive orders, GovInfo hearings, FEC filings, and politicians' own stated positions.",
  "- Default lens: every profile opens on the shared bills lane. Executives open on Bills Signed or Vetoed, with All Actions one tap away. Legislators open on Focused bills (1 to 3 topics), with All Votes one tap away.",
  "- Five-tier ladder, used site-wide: 85-100 Backed up, 70-84 Mostly backs it up, 50-69 Mixed record, 30-49 Mostly contradicts, 0-29 Says one thing, does another.",
  "- On a flipped topic the stated stance shows both positions with their years (for example 'Was against (2019), now supports (2024)'), and the score is measured against the position promised while campaigning for the current office.",
].join("\n");

function relatedStanceCards(cards, topicMeta) {
  if (!topicMeta || !topicMeta.branchKey) return [];
  return (cards || []).filter((c) => c.issueKey !== topicMeta.issueKey && canonicalTopicMeta(c.issueKey).branchKey === topicMeta.branchKey);
}

export async function resolveCompassSiteKnowledge(text, opts = {}) {
  const index = opts.entityIndex || defaultCompassEntityIndex();
  // Compass Mission 4 (Part 2): check high-signal voting-record, bill, Sunlight
  // ledger, campaign-funding, election/ballot, and District Voice intents first
  // (Word vs Action queries are guarded in P2 and stay on Mission 3).
  if (detectSiteKnowledgeP2Intent(text)) {
    const p2 = await resolveCompassSiteKnowledgeP2(text, { ...opts, entityIndex: index });
    if (p2 && p2.matched) return p2;
  }
  const q = detectSiteKnowledgeQuery(text, index);
  if (!q && isScoreMethodQuestion(text)) {
    return {
      matched: true,
      intent: "wva_method",
      politician: null,
      unprofiledName: null,
      topic: null,
      stanceHit: null,
      stanceTotalCount: 0,
      topTrackedTopics: [],
      wvaSummary: null,
      topicWva: null,
      gap: null,
      disclosure: null,
      promptBlock: SCORE_METHOD_BLOCK,
    };
  }
  if (!q) {
    return {
      matched: false,
      intent: null,
      politician: null,
      unprofiledName: null,
      topic: null,
      stanceHit: null,
      stanceTotalCount: 0,
      topTrackedTopics: [],
      wvaSummary: null,
      topicWva: null,
      gap: null,
      disclosure: null,
      promptBlock: "",
    };
  }

  const topicMeta = q.topicKey ? canonicalTopicMeta(q.topicKey) : null;

  // Case 1: Unprofiled politician
  if (q.personStatus === "unprofiled") {
    const name = q.rawPersonName;
    const topicSuffix = topicMeta ? ` on ${topicMeta.issueLabel}` : "";
    const disclosure = `PolitiDex doesn't have a profile or documented stance record for ${name}${topicSuffix} yet. You can browse profiled officials at /reps or look up your own representatives by ZIP at /find.`;
    const gap = {
      kind: "unprofiled_politician",
      politician_id: null,
      politician_name: name,
      topic_id: topicMeta ? topicMeta.issueKey : null,
      topic_label: topicMeta ? topicMeta.issueLabel : null,
      branch_id: topicMeta ? topicMeta.branchKey : null,
      query_category: q.intent === "wva_lookup" ? "wva_lookup" : "profile_lookup",
    };
    const result = {
      matched: true,
      intent: q.intent,
      politician: null,
      unprofiledName: name,
      topic: topicMeta,
      stanceHit: null,
      stanceTotalCount: 0,
      topTrackedTopics: [],
      wvaSummary: null,
      topicWva: null,
      gap,
      disclosure,
      promptBlock: "",
    };
    result.promptBlock = siteKnowledgePromptBlock(result);
    return result;
  }

  // Case 2: Profiled politician
  const pid = q.person.pid || q.person.id;
  const rawPerson = PEOPLE_MAP[pid] || {};
  const politician = {
    id: pid,
    name: q.person.name || rawPerson.n || pid,
    office: rawPerson.o || q.person.office || "",
    state: rawPerson.s || q.person.state || "",
    party: rawPerson.p || "",
    route: compassPersonRoute(pid),
  };

  const stanceCards = await lookupPoliticianStanceCards(pid, opts);
  const wvaSummary = await lookupPoliticianWvaSummary(pid, { ...opts, stanceCards });
  const topTrackedTopics = stanceCards.slice(0, 8).map((c) => canonicalTopicMeta(c.issueKey));

  const stanceHit = topicMeta
    ? stanceCards.find((c) => c.issueKey === topicMeta.issueKey) || null
    : null;
  const topicWva = topicMeta
    ? wvaSummary.topics.find((t) => t.issueKey === topicMeta.issueKey) || null
    : null;

  let gap = null;
  let disclosure = null;
  let relatedCards = [];

  if (q.intent === "wva_lookup") {
    if (topicMeta && !topicWva) {
      disclosure = `PolitiDex doesn't have a tested Word vs Action record for ${politician.name} on ${topicMeta.issueLabel} yet.`;
      if (stanceCards.length > 0) {
        disclosure += ` ${politician.name} currently has ${stanceCards.length} documented stance card${stanceCards.length === 1 ? "" : "s"} on PolitiDex at ${politician.route}.`;
      }
      gap = {
        kind: "missing_wva",
        politician_id: pid,
        politician_name: politician.name,
        topic_id: topicMeta.issueKey,
        topic_label: topicMeta.issueLabel,
        branch_id: topicMeta.branchKey,
        query_category: "wva_lookup",
      };
    } else if (!topicMeta && !wvaSummary.hasVerdict) {
      disclosure = `PolitiDex doesn't have a tested Word vs Action record for ${politician.name} yet.`;
      if (stanceCards.length > 0) {
        disclosure += ` ${politician.name} currently has ${stanceCards.length} documented stance card${stanceCards.length === 1 ? "" : "s"} on PolitiDex at ${politician.route}.`;
      }
      gap = {
        kind: "missing_wva",
        politician_id: pid,
        politician_name: politician.name,
        topic_id: null,
        topic_label: null,
        branch_id: null,
        query_category: "wva_lookup",
      };
    }
  } else if (topicMeta && !stanceHit && relatedStanceCards(stanceCards, topicMeta).length) {
    // The exact leaf has no card, but the same branch does (for example
    // "immigration" resolves to one leaf while the person has border and
    // deportation cards). That is not a gap: list the related cards instead.
    relatedCards = relatedStanceCards(stanceCards, topicMeta);
  } else if (topicMeta && !stanceHit) {
    disclosure = `PolitiDex doesn't have a documented stance card for ${politician.name} on ${topicMeta.issueLabel} yet.`;
    if (stanceCards.length > 0) {
      disclosure += ` ${politician.name} currently has ${stanceCards.length} documented stance card${stanceCards.length === 1 ? "" : "s"} on PolitiDex at ${politician.route}.`;
    }
    gap = {
      kind: "missing_stance",
      politician_id: pid,
      politician_name: politician.name,
      topic_id: topicMeta.issueKey,
      topic_label: topicMeta.issueLabel,
      branch_id: topicMeta.branchKey,
      query_category: "stance_lookup",
    };
  } else if (!topicMeta && stanceCards.length === 0) {
    disclosure = `PolitiDex doesn't have any documented stance cards for ${politician.name} yet. You can view their profile at ${politician.route}.`;
    gap = {
      kind: "missing_stance",
      politician_id: pid,
      politician_name: politician.name,
      topic_id: null,
      topic_label: null,
      branch_id: null,
      query_category: "stance_lookup",
    };
  }

  const result = {
    matched: true,
    intent: q.intent,
    politician,
    unprofiledName: null,
    topic: topicMeta,
    stanceHit,
    stanceTotalCount: stanceCards.length,
    topTrackedTopics,
    wvaSummary,
    topicWva,
    gap,
    disclosure,
    relatedCards,
    promptBlock: "",
  };
  result.promptBlock = siteKnowledgePromptBlock(result);
  return result;
}
