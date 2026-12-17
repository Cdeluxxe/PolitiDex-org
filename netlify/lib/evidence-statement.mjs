// ─────────────────────────────────────────────────────────────────────────────
// Evidence statements — when it was said, and whether it is the politician's
// own words. Applied by the Locker writer (evidence-locker-core.mjs
// maybeWriteLockerItem) to every scored candidate from a raw-ingest record
// (crawler pages, high-profile sources, videos, floor speeches, hearings).
// Neither check changes a score: the scorer's rules run first, untouched.
// ─────────────────────────────────────────────────────────────────────────────
//
// STATEMENT DATE — statementDateFor(raw) → { date, source, via }:
//   1. "source_metadata" — the record's own date from its source metadata (a
//      video's YouTube publish date, a floor speech's / hearing's date).
//   2. "page" — an explicit date on the page: the strict dated-document read
//      (statementDateOf: published meta / <time> / dateline / URL path on a
//      release, speech, statement …), else, on any page, an explicit
//      published-date meta tag or JSON-LD datePublished, else a /YYYY/MM/DD/
//      URL path. Modified / updated dates are never used.
//   3. "fetch_time" — the fetch timestamp, only when nothing above exists.
//   A page date after the fetch date is ignored (a typo or a future event).
//
// OWN-WORDS FILTER — ownWordsCheck(candidate, raw) → { ok, reason?, code? }.
// For a clear-position candidate (support / oppose), the statements the
// scorer counted for the winning side must include at least one in the
// politician's own voice. Filtered:
//   · quoted_other — every supporting line is a quote from someone else
//   · paraphrase   — a reporter's / outlet's paraphrase (news repost with no
//                    quote or first-person line, framing "reported", or a
//                    line relayed "according to …" / "the report said" with
//                    no quote and no first person)
//   · third_party  — a third party describing the politician's position
//                    (attributed to another actor, or a third-person line
//                    naming them on a page that is not their own)
//   · no_own_words — no supporting line at all, only the page headline, or
//                    only generic boilerplate (navigation, sign-up, donate …)
// Mentions ("no clear position" / "mixed") are not stances and pass through.
// A candidate without the scorer's statement detail (no statement text —
// older or hand-built shapes) passes.

import { statementDateOf } from "./evidence-locker-core.mjs";
import { isNewsRepost, WEIGHTS } from "./stance-score-core.mjs";

const isoOk = (y, m, d) => y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;

function dayOf(v) {
  const m = ISO_DAY.exec(String(v || "").trim());
  return m && isoOk(+m[1], +m[2], +m[3]) ? iso(+m[1], +m[2], +m[3]) : null;
}

// Explicit published-date markup on any page (never modified / updated dates).
const PUBLISHED_META = [
  ["article:published_time", /<meta[^>]+(?:property|name)=["']article:published_time["'][^>]*content=["']\s*(\d{4}-\d{2}-\d{2})/i],
  ["article:published_time", /<meta[^>]+content=["']\s*(\d{4}-\d{2}-\d{2})[^"']*["'][^>]*(?:property|name)=["']article:published_time["']/i],
  ["datePublished", /["']datePublished["']\s*:\s*["']\s*(\d{4}-\d{2}-\d{2})/i],
  ["itemprop datePublished", /itemprop=["']datePublished["'][^>]*(?:content|datetime)=["']\s*(\d{4}-\d{2}-\d{2})/i],
  ["publish date meta", /<meta[^>]+name=["'](?:publish[_-]?date|pubdate|date|dc\.date(?:\.issued)?|parsely-pub-date|sailthru\.date)["'][^>]*content=["']\s*(\d{4}-\d{2}-\d{2})/i],
];
const URL_DATE = /\/((?:19|20)\d{2})\/(\d{1,2})\/(\d{1,2})\//;

/** The best statement date for a raw record → { date, source, via }. */
export function statementDateFor(raw) {
  const fetched = dayOf(raw?.fetched_at);
  const notFuture = (d) => d && (!fetched || d <= fetched) ? d : null;
  // 1. The record's own source metadata (video publish date, speech date).
  const meta = notFuture(dayOf(raw?.date));
  if (meta && (raw?.type === "video" || raw?.type === "speech" || raw?.date)) {
    return { date: meta, source: "source_metadata", via: raw?.type === "video" ? "video publish date" : raw?.type === "speech" ? `${raw?.speech_kind || "speech"} date` : "record date" };
  }
  // 2. An explicit date on the page.
  const strict = notFuture(statementDateOf(raw));
  if (strict) return { date: strict, source: "page", via: "dated document (published / dateline / URL)" };
  const body = String(raw?.body || "").slice(0, 200_000);
  for (const [via, re] of PUBLISHED_META) {
    const m = re.exec(body);
    const d = m ? notFuture(dayOf(m[1])) : null;
    if (d) return { date: d, source: "page", via };
  }
  const u = URL_DATE.exec(String(raw?.final_url || raw?.url || ""));
  if (u && isoOk(+u[1], +u[2], +u[3])) {
    const d = notFuture(iso(+u[1], +u[2], +u[3]));
    if (d) return { date: d, source: "page", via: "URL path date" };
  }
  // 3. Last resort: when it was fetched.
  return fetched ? { date: fetched, source: "fetch_time", via: "fetch timestamp (no date on the page)" } : { date: null, source: "none", via: "no date available" };
}

/** One log line for a statement date. */
export function statementDateLine(id, d) {
  if (d.source === "fetch_time") return `evidence-date: FETCH FALLBACK ${id} — no date on the page or in its metadata; using fetch time ${d.date}`;
  if (d.source === "none") return `evidence-date: NONE ${id} — no page date and no fetch time`;
  return `evidence-date: ${d.source === "page" ? "PAGE" : "METADATA"} ${id} — ${d.date} (${d.via})`;
}

const CLEAR = (p) => p === "support" || p === "oppose";
const HAS_QUOTE = /[“”"]/;
const FIRST_PERSON = /\b(?:I|I['’](?:m|ve|ll|d)|we|we['’](?:re|ve|ll)|my|our|us)\b/;
const BOILERPLATE = /\b(?:sign up|subscribe|newsletter|donate|contribute|paid for by|privacy policy|terms of (?:use|service)|cookie|skip to (?:main )?content|all rights reserved|contact us|follow us|share (?:this|on)|click here|read more|learn more|get involved|volunteer|join (?:us|our team)|menu|search)\b/i;

// Privacy-policy / site-terms sentences are page chrome at ANY length: "We take
// reasonable measures to protect your personal information from unauthorized
// access, disclosure, and use." is 16 words, past the short-boilerplate cut above,
// and was promoted as a stance. Narrow on purpose: a politician's own line about
// protecting people's data ("I will protect Americans' personal information") is
// not site policy.
export const SITE_POLICY = /\b(?:privacy (?:policy|notice|statement)|terms (?:of|and) (?:use|service|conditions)|cookie (?:policy|settings|consent|notice)|we use cookies|all rights reserved|(?:we|this (?:web)?site) (?:collects?|uses?|stores?|shares?|takes?|may (?:collect|share|use))\b[^.]{0,80}\b(?:personal information|your (?:information|data)|cookies|reasonable (?:measures|steps|precautions))|reasonable (?:measures|steps|precautions) to (?:protect|safeguard)|unauthorized access,? (?:or )?(?:disclosure|use))/i;
/** Site chrome: short generic boilerplate, or a privacy-policy / terms sentence of any length. */
const isChrome = (t) => (BOILERPLATE.test(t) && words(t) < 15) || SITE_POLICY.test(t);
const OUTLET_VIA = /\b(?:reporter|outlet|news|article|press coverage|media)\b/i;
// Reported speech: a line that says someone else relayed it.
const REPORTED_SPEECH = /\b(?:according to|reportedly|(?:the|a|his|her|their)\s+(?:report|article|story|outlet|reporter|newspaper|paper|aide|aides|spokesperson|spokesman|spokeswoman|office)\s+(?:said|says|noted|reported|wrote|told)|(?:aides|officials|sources|staff(?:ers)?)\s+(?:said|say)|told (?:reporters|the press)|(?:was|were|has been) quoted as)\b/i;
const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;

/** Third-person reference to the politician (name or pronoun as subject). */
function thirdPersonAbout(text, raw) {
  const pid = String(raw?.politician_id || "");
  const last = pid.split("_").filter(Boolean).pop() || pid;
  const name = last.length > 2 ? new RegExp(`\\b${last.replace(/[^a-z]/gi, "")}\\b`, "i") : null;
  return (name && name.test(text)) || /^(?:he|she|they)\s+(?:has|have|is|are|was|were|supports?|opposes?|backs?|wants?|called|calls|said|says|believes?)\b/i.test(String(text || "").trim());
}

/**
 * Is a clear-position candidate's supporting text the politician's own words?
 * `ownPage` = the source is the politician's own page (isOwnPage); passed in so
 * this module does not re-derive the Locker's own-page rules.
 */
export function ownWordsCheck(candidate, raw, { ownPage = true, attributedLine = null, guest = "" } = {}) {
  if (!candidate || !CLEAR(candidate.position)) return { ok: true, reason: "not a clear position (mention) — not filtered" };
  const src = candidate.sources?.[0] || {};
  // The scorer records each statement's text and side; a list without any text
  // is an older / hand-built shape with nothing to judge, so it passes.
  if (!Array.isArray(src.statements) || !src.statements.some((s) => s && typeof s.text === "string")) return { ok: true, reason: "no statement detail (older candidate shape)" };
  const side = candidate.position;
  const supporting = src.statements.filter((s) => s && ((s.kind === "clear" || s.kind === "implication") && s.side === side || s.lean === side));
  if (!supporting.length) return { ok: false, code: "no_own_words", reason: "no clear own words — no line on the page states the position" };
  const quotedOther = (s) => s.quoted_speaker === "other";
  const reported = (s) => s.framing === "reported" || (s.attributed_to && OUTLET_VIA.test(String(s.attributed_via || "")))
    || (REPORTED_SPEECH.test(String(s.text || "")) && !HAS_QUOTE.test(String(s.text || "")) && !FIRST_PERSON.test(String(s.text || "")));
  const thirdParty = (s) => Boolean(s.attributed_to) && !reported(s);
  const voiced = supporting.filter((s) => !quotedOther(s) && !reported(s) && !thirdParty(s));
  if (!voiced.length) {
    const n = (f) => supporting.filter(f).length;
    const [code, what] = n(quotedOther) >= Math.max(n(reported), n(thirdParty))
      ? ["quoted_other", "every supporting line is a quote from someone else"]
      : n(reported) >= n(thirdParty)
        ? ["paraphrase", "reporter / outlet paraphrase only"]
        : ["third_party", `a third party describing the position (${[...new Set(supporting.filter(thirdParty).map((s) => s.attributed_via || s.attributed_to))].join(", ")})`];
    return { ok: false, code, reason: what };
  }
  // locker-attrib-v1: on a page that is not theirs, accepted because the item is
  // attributed to them, the position must rest on those attributed lines — a
  // quote attributed to them by name, or a line naming them on a vote or bill.
  if (typeof attributedLine === "function") {
    const tied = voiced.filter((s) => attributedLine(s.text));
    if (!tied.length && guest) return { ok: false, code: "guest_piece", reason: "a guest piece on their site written by someone else (" + guest + "): no supporting line is a quote attributed to them by name" };
    if (!tied.length) return { ok: false, code: "not_attributed", reason: "no supporting line is a quote attributed to them by name, or a vote or bill naming them" };
    const solid = tied.filter((s) => !s.headline && words(s.text) >= 4 && !isChrome(s.text));
    if (!solid.length) return { ok: false, code: "no_own_words", reason: "no clear own words — the attributed line is only a heading or boilerplate" };
    return { ok: true, reason: `${solid.length} attributed line(s)` };
  }
  // A news article reposted on their site: only a quote or first-person line is theirs.
  if (isNewsRepost(raw) && !voiced.some((s) => HAS_QUOTE.test(s.text) || FIRST_PERSON.test(s.text))) {
    return { ok: false, code: "paraphrase", reason: "reporter paraphrase only — news repost with no quote or first-person line from the politician" };
  }
  // A page that is not theirs: a third-person line naming them is a description, not a statement.
  if (!ownPage) {
    const own = voiced.filter((s) => HAS_QUOTE.test(s.text) || FIRST_PERSON.test(s.text) || !thirdPersonAbout(s.text, raw));
    if (!own.length) return { ok: false, code: "third_party", reason: "third-party description of the politician's position (third-person, no quote) on a page that is not theirs" };
  }
  const substantive = voiced.filter((s) => !s.headline && words(s.text) >= 4 && !isChrome(s.text));
  if (!substantive.length) {
    return { ok: false, code: "no_own_words", reason: voiced.every((s) => s.headline) ? "no clear own words — only the page headline states it" : "no clear own words — only generic page boilerplate" };
  }
  return { ok: true, reason: `${substantive.length} own-voice line(s)` };
}


// ── QUESTION TO SOMEONE ELSE (video-quality-v1, narrowed) ───────────────────
// In a video, a question put to someone else ("do you think we should …?",
// "can you shed light on …?") is not a statement of the speaker's own
// position, and in an interview it is often the host's line credited to the
// politician. A clear read whose every supporting own line is such a question
// is read as a mention — but only when the backing line's speaker label is
// UNCERTAIN (not confidently attributed to the politician). When the
// transcript confidently says the politician said it, the question is theirs
// and the read is left as scored.
//
// Rhetorical jabs and questions where "you" means people in general
// ("how many times have you voted …?", "can you imagine …?") are the
// speaker's own point, so they never count as a question to someone else.
// Only video and speech records (raw.type "video" / "speech"); pages are unchanged.
const SECOND_PERSON = /\b(?:you|your|yours|yourself|you're|you've|you'd|you'll)\b/i;

// Tight, documented list of second-person question phrasings that are the
// speaker's own rhetorical point rather than a question put to the politician:
//   · "how many times have / did you (vote) …?" — a jab at an opponent's record
//   · "can / could you imagine …?", "can / could you believe …?" — appeal to the audience
//   · "do you know how much / many …?", "do you know anybody / anyone …?" — appeal to the audience
//   · "have you (ever) seen / heard …?" — appeal to the audience
//   · "how are / can / could you supposed to …?", "what are you supposed to …?" — general "you"
//   · "what would you do (if) …?" — general "you"
//   · "if you take / look at …" — general "you" (a hypothetical example)
// Interviewer phrasings ("do you think …?", "do you support …?", "can you shed
// light on …?", "would you vote …?") are deliberately NOT listed.
export const RHETORICAL_YOU_PATTERNS = Object.freeze([
  /\bhow many times (?:have|did|do|would|will) you\b/i,
  /\b(?:can|could) you (?:imagine|believe)\b/i,
  /\bdo you know (?:how (?:much|many)|anybody|anyone)\b/i,
  /\bhave you (?:ever )?(?:seen|heard)\b/i,
  /\b(?:how (?:are|can|could)|what are) you supposed to\b/i,
  /\bwhat would you do\b/i,
  /\bif you (?:take|look at)\b/i,
]);
/** Is this second-person question a rhetorical jab or a general-public "you"? */
export function isRhetoricalYouQuestion(text) {
  const t = String(text || "").replace(/[‘’]/g, "'");
  return RHETORICAL_YOU_PATTERNS.some((re) => re.test(t));
}
/** Is this line a question put to someone else (ends in "?" and addresses "you"), not a rhetorical / general-public one? */
export function isQuestionToOther(text) {
  const t = String(text || "").replace(/[”"’']+\s*$/, "").trim();
  return /\?$/.test(t) && SECOND_PERSON.test(t) && !isRhetoricalYouQuestion(t);
}

const foldQ = (s) => String(s || "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").toLowerCase();
/** The record segment ({ t, at, low?, unflagged? }) a line is in, or null (same lookup as videoExcerptSegment). */
function segmentOfLine(raw, line) {
  const segs = Array.isArray(raw?.segments) ? raw.segments : [];
  if (!segs.length || !line) return null;
  const needle = foldQ(String(line).replace(/…\s*$/, "")).trim().slice(0, 60);
  if (needle.length < 8) return null;
  const body = String(raw.body || "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s/g, " ").toLowerCase();
  let at = body.indexOf(needle);
  if (at < 0) {
    const map = []; let flat = "";
    for (let i = 0; i < body.length; i++) { if (body[i] === " " && flat.endsWith(" ")) continue; map.push(i); flat += body[i]; }
    const j = flat.indexOf(needle);
    if (j < 0) return null;
    at = map[j];
  }
  let hit = null;
  for (const s of segs) if (Number(s.at) <= at) hit = s; else break;
  return hit;
}
const LEGACY_PROMPTS_Q = new Set(["transcript-prompt-v1", "transcript-prompt-v2"]);
/**
 * Is this backing line's speaker label uncertain (not confidently attributed
 * to the politician)?
 *   · speech (hearing / floor transcript, Record remark): the body is only the
 *     member's own turns, split on the transcript's printed speaker labels →
 *     confidently attributed → never uncertain.
 *   · video: uncertain when the segment holding the line is `low` or
 *     `unflagged`; when the line cannot be found in the record; when the record
 *     has no segments; or when the transcript predates speaker confidence
 *     (prompt v1 / v2 or unstamped) and others speak in the video.
 */
export function speakerLabelUncertain(raw, line) {
  if (raw?.type === "speech") return false;
  if (raw?.type !== "video") return false;
  const segs = Array.isArray(raw.segments) ? raw.segments : [];
  if (!segs.length) return true;
  const seg = segmentOfLine(raw, line);
  if (!seg) return true;
  if (seg.low || seg.unflagged) return true;
  const pv = raw.transcript?.prompt_version;
  const legacy = !pv || LEGACY_PROMPTS_Q.has(String(pv));
  const t = raw.transcript || {};
  const mixed = Number(t.all_segments) > Number(t.own_segments);
  return legacy && mixed;
}

/** The candidate, or a mention of it when its clear read rests only on questions to someone else whose speaker label is uncertain. */
export function questionDowngrade(candidate, raw, { log = () => {} } = {}) {
  if (!candidate || !CLEAR(candidate.position)) return candidate;
  if (raw?.type !== "video" && raw?.type !== "speech") return candidate;
  const src = candidate.sources?.[0] || {};
  const st = Array.isArray(src.statements) ? src.statements : [];
  const side = candidate.position;
  const supporting = st.filter((s) => s && typeof s.text === "string" && s.quoted_speaker !== "other" && ((s.kind === "clear" || s.kind === "implication") && s.side === side));
  const lines = supporting.length ? supporting.map((s) => s.text) : [src.excerpt].filter((x) => typeof x === "string" && x.trim());
  if (!lines.length || !lines.every(isQuestionToOther)) return candidate;
  // Narrowed: only when every backing line's speaker label is uncertain.
  if (!lines.every((l) => speakerLabelUncertain(raw, l))) return candidate;
  log(`stance-score: QUESTION ${candidate.politician_id}|${candidate.topic} — ${candidate.position} ${candidate.confidence} read as a mention: the cited words are a question put to someone else (speaker label uncertain)`);
  const out = {
    ...candidate,
    position: "no clear position",
    confidence: WEIGHTS.mentionOnlyConfidence,
    confidence_reason: `${candidate.confidence_reason || ""}; read as a mention: the cited words are a question put to someone else, not a stated position`,
    question_to_other: { was: candidate.position, confidence: candidate.confidence },
  };
  delete out.stated_position;
  delete out.primary_kind;
  return out;
}
