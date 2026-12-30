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
const PERSON_RECORDS = (SHARE_INDEX && SHARE_INDEX.personRecord) || {};
const CURATED_STANCES = (SHARE_STANCES && SHARE_STANCES.stances) || {};
const CURATED_POSITIONS = (SHARE_STANCES && SHARE_STANCES.positions) || {};

// Reverse map: normalized issue label (without leading emoji) -> canonical issueKey
const LABEL_TO_ISSUE_KEY = (() => {
  const map = new Map();
  for (const [k, rawLabel] of Object.entries(ISSUE_LABELS)) {
    const clean = stripLeadingEmoji(rawLabel).toLowerCase();
    if (clean && !map.has(clean)) map.set(clean, k);
  }
  return map;
})();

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

/**
 * Parse a formal record count string like "5 advanced · 1 against" into numbers.
 */
function parseAdvancedAgainst(countStr) {
  const s = String(countStr || "");
  const adv = s.match(/(\d+)\s+advanced/i);
  const agn = s.match(/(\d+)\s+against/i);
  if (!adv && !agn) return null;
  return {
    advanced: adv ? Number(adv[1]) : 0,
    against: agn ? Number(agn[1]) : 0,
  };
}

/**
 * Compute PolitiDex WvA verdict token & label from consistent/contradicts counts.
 * Uses the site-wide five-tier ladder (_pdxHeadlineVerdict in stance-helpers.js):
 *   85-100 Backed up, 70-84 Mostly backs it up, 50-69 Mixed record,
 *   30-49 Mostly contradicts, 0-29 Says one thing, does another.
 */
export function classifyWvaScore(consistent, contradicts) {
  const total = Math.max(0, Number(consistent || 0)) + Math.max(0, Number(contradicts || 0));
  if (total <= 0) return { score: null, token: "untested", label: "Not yet tested" };
  const score = Math.round((Number(consistent || 0) / total) * 100);
  if (score >= 85) return { score, token: "backed_up", label: "Backed up" };
  if (score >= 70) return { score, token: "mostly_backed", label: "Mostly backs it up" };
  if (score >= 50) return { score, token: "mixed", label: "Mixed record" };
  if (score >= 30) return { score, token: "mostly_contradicts", label: "Mostly contradicts" };
  return { score, token: "contradicted", label: "Says one thing, does another" };
}

// A YEA normally advances the measure. A yea on a motion to RECOMMIT / to COMMIT
// sends the bill back to committee and a yea on a motion to TABLE kills it, so
// those roll calls invert the vote→measure read. Mirrors yeaBlocksMeasure() in
// netlify/functions/voting-record.mts and netlify/lib/vr-pack.ts.
export function compassYeaBlocksMeasure(question) {
  const q = String(question || "").toLowerCase();
  return q.indexOf("recommit") !== -1 || q.indexOf("to commit") !== -1 || q.indexOf("to table") !== -1 || q.indexOf("on the point of order s.j.res. 98") !== -1;
}

function livePositionAdvances(position) {
  const s = String(position || "").trim().toLowerCase().replace(/\s+/g, "_");
  if (["yea", "aye", "yes", "y", "for"].includes(s)) return true;
  if (["nay", "no", "n"].includes(s)) return false;
  return null; // present / not voting / unknown: no position
}

function isPerVoteLiveRow(r) {
  if (!r || typeof r !== "object") return false;
  if (r.advanced != null || r.against != null) return false;
  return r.position != null || Array.isArray(r.issueEffects) || Array.isArray(r.issueKeys) || r.billNumber != null;
}

/**
 * Aggregate per-vote live rows (from loadLiveVotingRecord in
 * stance-guide-agent.mts) into [{ issueKey, advanced, against }] per issue.
 * Per vote × issue mapping, same convention as the profile engine:
 *   vote→measure: yea advances, nay blocks; flip on recommit / commit / table.
 *   measure→issue: 'yea_opposes' flips; 'both_sides' carries no direction.
 * Present / not-voting rows are skipped. Duplicate roll calls are counted once.
 * Rows already aggregated ({ issueKey, advanced, against }) pass through.
 */
export function aggregateLiveVotingRecordRows(rows) {
  if (!Array.isArray(rows)) return [];
  const out = [];
  const byKey = new Map();
  const seen = new Set();
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    if (!isPerVoteLiveRow(r)) {
      out.push(r);
      continue;
    }
    const vid = [
      String(r.route || ""),
      String(r.jurisdiction || ""),
      String(r.congress ?? ""),
      String(r.chamber || "").toLowerCase(),
      String(r.session ?? ""),
      String(r.rollNumber ?? ""),
      String(r.billNumber || "").replace(/\s+/g, "").toUpperCase(),
      String(r.voteDate || "").slice(0, 10),
      String(r.question || "").toLowerCase(),
    ].join("|");
    if (seen.has(vid)) continue;
    seen.add(vid);
    let advances = livePositionAdvances(r.position);
    if (advances === null) continue;
    if (compassYeaBlocksMeasure(r.question || r.motion)) advances = !advances;
    const effects =
      Array.isArray(r.issueEffects) && r.issueEffects.length
        ? r.issueEffects
        : Array.isArray(r.issueKeys)
          ? r.issueKeys.map((k) => ({ issueKey: k, supportMeaning: "yea_supports" }))
          : [];
    const meanings = new Map();
    for (const e of effects) {
      const ik = String((e && typeof e === "object" ? e.issueKey : e) || "").trim().toLowerCase();
      if (!ik) continue;
      const m = String((e && typeof e === "object" && e.supportMeaning) || "yea_supports");
      if (!meanings.has(ik)) meanings.set(ik, new Set());
      meanings.get(ik).add(m);
    }
    for (const [ik, ms] of meanings) {
      // Both directions mapped on one key for one bill: no direction on that key.
      if (ms.has("both_sides") || (ms.has("yea_opposes") && ms.has("yea_supports"))) continue;
      const supports = ms.has("yea_opposes") ? !advances : advances;
      let agg = byKey.get(ik);
      if (!agg) {
        agg = { issueKey: ik, advanced: 0, against: 0 };
        byKey.set(ik, agg);
        out.push(agg);
      }
      if (supports) agg.advanced += 1;
      else agg.against += 1;
    }
  }
  return out;
}

/**
 * Compute a politician's grounded Word vs Action (WvA) summary by pairing
 * verified stated positions with verified formal legislative records.
 * Never fabricates a score when testedCount === 0.
 */
export async function lookupPoliticianWvaSummary(pid, opts = {}) {
  const id = canonicalPid(pid);
  if (!id) {
    return {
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
    };
  }

  const stanceCards = Array.isArray(opts.stanceCards)
    ? opts.stanceCards
    : await lookupPoliticianStanceCards(id, opts);
  const stanceByKey = new Map(stanceCards.map((c) => [c.issueKey, c]));

  // Formal legislative acts per issueKey: { issueKey, advanced, against, patternLabel }
  const recordByKey = new Map();

  // 1. Optional live voting-record loader (preferred when present)
  if (typeof opts.loadLiveVotingRecord === "function") {
    try {
      const liveRec = aggregateLiveVotingRecordRows(await opts.loadLiveVotingRecord(id));
      if (Array.isArray(liveRec)) {
        for (const r of liveRec) {
          const ik = String(r?.issueKey || "").trim().toLowerCase();
          const advanced = Math.max(0, Math.floor(Number(r?.advanced || 0)));
          const against = Math.max(0, Math.floor(Number(r?.against || 0)));
          if (!ik || advanced + against <= 0) continue;
          recordByKey.set(ik, {
            issueKey: ik,
            advanced,
            against,
            patternLabel: r.patternLabel || null,
          });
        }
      }
    } catch {
      // Fall back cleanly to built-in share-index personRecord.
    }
  }

  // 2. Built-in verified formal record lines from db/share-index.json personRecord
  const personRecords = opts.personRecords || PERSON_RECORDS;
  const builtIn = Array.isArray(personRecords[id]) ? personRecords[id] : [];
  for (const row of builtIn) {
    if (!row || !row.i) continue;
    const cleanLabel = stripLeadingEmoji(row.i).toLowerCase();
    const ik = LABEL_TO_ISSUE_KEY.get(cleanLabel);
    if (!ik || recordByKey.has(ik)) continue;
    const counts = parseAdvancedAgainst(row.c);
    if (!counts || counts.advanced + counts.against <= 0) continue;
    recordByKey.set(ik, {
      issueKey: ik,
      advanced: counts.advanced,
      against: counts.against,
      patternLabel: row.p || null,
    });
  }

  const testedTopics = [];
  const formalRecordOnly = [];
  let backedUpCount = 0;
  let mixedCount = 0;
  let contradictedCount = 0;
  let totalConsistent = 0;
  let totalContradicts = 0;

  for (const rec of recordByKey.values()) {
    const meta = canonicalTopicMeta(rec.issueKey);
    const card = stanceByKey.get(rec.issueKey);
    if (!card || (card.stance !== "support" && card.stance !== "oppose" && card.stance !== "mixed")) {
      formalRecordOnly.push({
        ...meta,
        advanced: rec.advanced,
        against: rec.against,
        patternLabel: rec.patternLabel,
      });
      continue;
    }

    if (card.stance === "mixed") {
      mixedCount += 1;
      testedTopics.push({
        ...meta,
        stance: "mixed",
        advanced: rec.advanced,
        against: rec.against,
        consistent: null,
        contradicts: null,
        score: null,
        verdictToken: "mixed",
        verdictLabel: "Mixed stance",
      });
      continue;
    }

    const consistent = card.stance === "support" ? rec.advanced : rec.against;
    const contradicts = card.stance === "support" ? rec.against : rec.advanced;
    const cls = classifyWvaScore(consistent, contradicts);

    totalConsistent += consistent;
    totalContradicts += contradicts;
    if (cls.token === "backed_up" || cls.token === "mostly_backed") backedUpCount += 1;
    else if (cls.token === "mixed") mixedCount += 1;
    else if (cls.token === "contradicted" || cls.token === "mostly_contradicts") contradictedCount += 1;

    testedTopics.push({
      ...meta,
      stance: card.stance,
      advanced: rec.advanced,
      against: rec.against,
      consistent,
      contradicts,
      score: cls.score,
      verdictToken: cls.token,
      verdictLabel: cls.label,
    });
  }

  const sortedTopics = sortByCanonicalBranch(testedTopics, (t) => t.issueKey);
  const sortedRecordOnly = sortByCanonicalBranch(formalRecordOnly, (t) => t.issueKey);
  const testedCount = sortedTopics.length;
  const overallCls =
    totalConsistent + totalContradicts > 0
      ? classifyWvaScore(totalConsistent, totalContradicts)
      : testedCount > 0
        ? { score: null, token: "mixed", label: "Mixed record" }
        : { score: null, token: "untested", label: "Not yet tested" };

  return {
    hasVerdict: testedCount > 0,
    overallScore: overallCls.score,
    verdictToken: overallCls.token,
    verdictLabel: overallCls.label,
    testedCount,
    backedUpCount,
    mixedCount,
    contradictedCount,
    topics: sortedTopics,
    formalRecordOnly: sortedRecordOnly,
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
export function detectSiteKnowledgeQuery(rawText, index = defaultCompassEntityIndex()) {
  const text = String(rawText || "").trim();
  if (!text || text.length < 6) return null;

  const isWva = WVA_INTENT_RE.test(text);
  let personPhrase = null;
  let topicPhrase = null;

  const patterns = [
    // "Where does Thomas Massie stand on healthcare?"
    /where\s+does\s+([^?,;]+?)\s+stand(?:\s+on\s+([^?.;]+))?/i,
    // "What is Thomas Massie's stance/position/Word vs Action score on healthcare?"
    /what(?:'s|\s+is|\s+are)\s+([^?,;]+?)(?:['’]s)?\s+(?:word\s+(?:vs\.?|versus)\s+action(?:\s+score|\s+verdict|\s+record)?|wva(?:\s+score|\s+verdict|\s+record)?|voting\s+record|stances?|positions?|views?|record)(?:\s+(?:on|about|for)\s+([^?.;]+))?/i,
    // "How does Thomas Massie vote on healthcare?" / "Does Thomas Massie vote how he talks on healthcare?"
    /(?:how|does)\s+([^?,;]+?)\s+(?:vote|voted|act|walk\s+the\s+talk|match\s+(?:his|her|their)\s+words?|support|oppose|feel|say)(?:\s+(?:how\s+(?:he|she|they)\s+talks?\s+)?(?:on|about)?\s*([^?.;]+))?/i,
    // "Tell me about Thomas Massie's Word vs Action / stances on healthcare"
    /(?:tell\s+me\s+about|show\s+me|check|look\s+up|what\s+do\s+you\s+have\s+on)\s+([^?,;]+?)(?:['’]s)?\s+(?:word\s+(?:vs\.?|versus)\s+action(?:\s+score|\s+verdict|\s+record)?|wva(?:\s+score|\s+verdict)?|voting\s+record|stances?|positions?)(?:\s+(?:on|about)\s+([^?.;]+))?/i,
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

  if (!personPhrase) return null;

  // Resolve politician against PolitiDex roster
  const personRes = resolveCompassPerson(personPhrase, index);
  const intent = isWva ? "wva_lookup" : "stance_lookup";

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

  if (k.wvaSummary && k.wvaSummary.hasVerdict) {
    const w = k.wvaSummary;
    const scorePart = w.overallScore != null ? `${w.overallScore}% (${w.verdictLabel})` : w.verdictLabel;
    lines.push(
      `- Verified Word vs Action Summary: ${scorePart} across ${w.testedCount} tested issue(s) — ${w.backedUpCount} backed up, ${w.mixedCount} mixed, ${w.contradictedCount} contradicted.`
    );
    if (k.topicWva) {
      const tw = k.topicWva;
      const twScore = tw.score != null ? `${tw.score}% (${tw.verdictLabel})` : tw.verdictLabel;
      lines.push(
        `  Topic WvA [${tw.issueKey} — ${tw.issueLabel}]: stated=${tw.stance}, formal record=${tw.advanced} advanced / ${tw.against} against -> ${twScore}`
      );
    } else if (w.topics.length) {
      const topWva = w.topics
        .slice(0, 4)
        .map((t) => `${t.issueLabel}: ${t.verdictLabel}${t.score != null ? ` (${t.score}%)` : ""}`)
        .join("; ");
      lines.push(`  Tested issues (canonical branch order): ${topWva}`);
    }
  } else if (k.politician) {
    lines.push("- Verified Word vs Action Summary: No tested Word vs Action verdict on file yet (do NOT invent a percentage).");
  }

  return lines.join("\n");
}

/**
 * Main entry point: resolve live site knowledge (stance cards + WvA verdicts +
 * honest gap disclosure + anonymized demand gap payload) for a visitor turn.
 */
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
    promptBlock: "",
  };
  result.promptBlock = siteKnowledgePromptBlock(result);
  return result;
}
