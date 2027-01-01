// ─────────────────────────────────────────────────────────────────────────────
// pipeline-two-gates.mjs — Pipeline Two hard gates (pure functions)
// ─────────────────────────────────────────────────────────────────────────────
// Pipeline Two takes the stated-position cards the drips stage (GovInfo
// hearings, YouTube, X, speeches) and decides, card by card, whether it may go
// live. The intake function (netlify/functions/pipeline-two-intake.mts) and the
// local CLI (scripts/pipeline-two-intake.mjs) both call evaluateCard(), so they
// decide identically.
//
// HARD GATES. A failure is rejected or routed to review, never published:
//   quote        the quote appears verbatim in the primary source text, after
//                normalizing HTML and whitespace. Line-break hyphenation is
//                accepted in both forms the drips produce ("world-class" and
//                "high- voltage"), and an ellipsis quote must have every
//                segment verbatim, in order.
//   source       primary sources only, through primary-source-gate.mjs: no
//                news, reference pages, reposts or indexes.
//   key          the issue key is one of the canonical keys.
//   pid          the politician id resolves in db/share-index.json (directly
//                or through its personAliases).
//   direction    support | oppose | mixed.
//   speaker      GovInfo hearings: the transcript turn (or prepared-statement
//                heading) the quote sits in is the politician's. An unresolved
//                chair label ("The Chairman.") or statement goes to review; a
//                turn by someone else is rejected.
//   summary      a plain-outcome summary that leads the card, generated from
//                the card; if a good one cannot be produced, review. The
//                verbatim quote is kept for the drawer.
//   dashes       no em dash, en dash, or hyphen used as punctuation in the
//                summary. Hyphens inside compound words (Low-Carbon) are fine.
//   groundTruth  a card whose direction contradicts a locked ground-truth label
//                for the same person and key goes to review, and the locked
//                stance is never overwritten.
//   dedupe       person + issue key + source + normalized quote against existing
//                cards (curated cards, live pipeline rows, earlier Pipeline Two
//                cards, and the same batch). A distinct quote is attached when
//                the direction agrees; a direction conflict goes to review.
//                Existing cards are never overwritten.
//
// CONFIDENCE. Hard failures reject. Cards that pass every hard gate but carry a
// review reason go to review. The rest get a confidence score; at or above
// AUTO_PUBLISH_MIN they publish, below it they go to review.
// Multi-key is allowed: one source can yield several cards, one per key.
// ─────────────────────────────────────────────────────────────────────────────

import { plainSummary } from "./pipeline-two-summary.mjs";
import { normalizedCitationPresent, sameNormalizedQuote } from "./pipeline-two-evidence-dedupe.mjs";
import { canonicalPolarityMismatch } from "./pipeline-two-polarity.mjs";
import { primarySourceRejection } from "./primary-source-gate.mjs";
import { LOCKED_GROUND_TRUTH_INDEX, lockedLabelFor } from "./locked-ground-truth.mjs";

export const PIPELINE_TWO = "pipeline_two";
export const PIPELINE_TWO_VERSION = "pipeline-two-v1";
export const SOURCE_LANES = ["govinfo_hearing", "youtube", "x", "speech"];
export const AUTO_PUBLISH_MIN = 0.85;
export const DIRECTIONS = ["support", "oppose", "mixed"];

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "\u2013", mdash: "\u2014", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", hellip: "\u2026" };

export function decodeEntities(s) {
  return String(s ?? "").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function straighten(s) {
  return String(s ?? "")
    .replace(/\u00ad/g, "")
    .replace(/[\u2018\u2019\u02bc\u2032]/g, "'")
    .replace(/[\u201c\u201d\u2033]/g, '"')
    .replace(/\x60\x60/g, '"')
    .replace(/''/g, '"')
    .replace(/\u00a0/g, " ");
}

/** Preprocessed source documents, scoped to one intake request. */
export function createSourceCache() {
  return new Map();
}

function preparedSource(cache, text) {
  if (!cache) return {};
  let doc = cache.get(text);
  if (!doc) {
    doc = {};
    cache.set(text, doc);
  }
  return doc;
}

/** HTML → text: tags dropped, entities decoded, GPO `` '' quotes and curly quotes straightened. */
export function htmlToText(html) {
  let s = String(html ?? "");
  s = s.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<\/(p|div|pre|li|h\d|tr)>/gi, "\n");
  // Only markup starts a tag. A literal "<" such as the symbol "<3" in a
  // transcript must not consume the text up to the next closing tag.
  s = s.replace(/<!--[\s\S]*?-->|<!DOCTYPE[^<>]*>|<\?[^<>]*>|<\/?[A-Za-z](?:[^<>"']|"[^"]*"|'[^']*')*>|<\/?[A-Za-z][^<>]*>/gi, "");
  return straighten(decodeEntities(s));
}

const collapse = (s) => s.replace(/\s+/g, " ").trim();

/**
 * Comparable forms of a text. "plain" collapses whitespace only, which keeps a
 * line-break hyphen as "high- voltage" when the drip copied the break as a
 * space. "joined" first joins "high-\nvoltage" into "high-voltage".
 */
export function textForms(text, { isHtml = true, sourceCache = null } = {}) {
  const doc = preparedSource(sourceCache, text);
  const key = isHtml ? "htmlForms" : "textForms";
  if (doc[key]) return doc[key];
  let t;
  if (isHtml) t = doc.raw ??= htmlToText(text);
  else t = straighten(String(text ?? ""));
  const forms = {
    plain: collapse(t),
    joined: collapse(t.replace(/(\w)-[ \t]*\n\s*(\w)/g, "$1-$2")),
  };
  doc[key] = forms;
  return forms;
}

const ELLIPSIS = /\s*(?:\.\.\.+|\u2026|\[\s*(?:\.\.\.+|\u2026)\s*\]|\(\s*(?:\.\.\.+|\u2026)\s*\))\s*/;

export function quoteSegments(quote) {
  return String(quote ?? "").split(ELLIPSIS).map((s) => s.trim()).filter(Boolean);
}

/** Is the quote verbatim in the source? { ok, form, missing }. Ellipsis segments must appear in order. */
export function quoteMatch(quote, sourceText, { isHtml = true, sourceCache = null } = {}) {
  const segs = quoteSegments(quote);
  if (!segs.length) return { ok: false, form: null, missing: "empty quote" };
  if (!sourceText) return { ok: false, form: null, missing: "source text unavailable" };
  const src = textForms(sourceText, { isHtml, sourceCache });
  for (const form of ["plain", "joined"]) {
    const hay = src[form];
    let pos = 0, ok = true;
    for (const seg of segs) {
      const needle = textForms(seg, { isHtml: false })[form];
      if (!needle) continue;
      const i = hay.indexOf(needle, pos);
      if (i < 0) { ok = false; break; }
      pos = i + needle.length;
    }
    if (ok) return { ok: true, form, missing: null };
  }
  const missing = segs.find((seg) => !src.plain.includes(textForms(seg, { isHtml: false }).plain) && !src.joined.includes(textForms(seg, { isHtml: false }).joined)) || segs[0];
  return { ok: false, form: null, missing };
}

export function isGovinfoHearing(url) {
  try { const u = new URL(String(url || "")); return /(^|\.)govinfo\.gov$/.test(u.hostname.toLowerCase()) && /\/pkg\/CHRG-[^/]+\//i.test(u.pathname); } catch { return false; }
}

export const govinfoPackage = (url) => (/\/pkg\/(CHRG-[^/]+)\//i.exec(String(url || "")) || [])[1] || null;

export function laneOf(card, fallback = null) {
  let host = "", path = "";
  try { const u = new URL(String(card?.url || card?.sourceUrl || "")); host = u.hostname.toLowerCase(); path = u.pathname; } catch { /* no url */ }
  if (/(^|\.)govinfo\.gov$/.test(host) && /\/CHRG-/i.test(path)) return "govinfo_hearing";
  if (/(^|\.)govinfo\.gov$/.test(host) && /\/CREC-/i.test(path)) return "speech";
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return "youtube";
  if (/(^|\.)(x\.com|twitter\.com)$/.test(host)) return "x";
  const given = String(card?.sourceLane || card?.lane || fallback || "").trim();
  if (SOURCE_LANES.includes(given)) return given;
  return "speech";
}

/**
 * Dashes used as punctuation: any em or en dash, a hyphen with whitespace on
 * either side, and a hyphen opening or closing the text. A hyphen between two
 * word characters (Low-Carbon, E-Verify) is a compound word and is fine.
 */
export function punctuationDashes(text) {
  const s = String(text ?? "");
  const hits = [];
  for (const m of s.matchAll(/[\u2012\u2013\u2014\u2015]/g)) hits.push(m[0]);
  for (const m of s.matchAll(/(^|\s)-+(?=\s|$)|\S\s-+\s*\S?|(?<=\S)-+\s/g)) hits.push(m[0].trim() || "-");
  return hits;
}

/** The plain-outcome summary a Pipeline Two card leads with. */
export function buildSummary(card, { name = null, issueLabel = null } = {}) {
  const built = plainSummary(card, { name, issueLabel });
  const summary = built.summary;
  const reasons = [...built.reasons];
  if (summary) {
    const title = String(card?.title || "").replace(/\s+/g, " ").trim();
    if (summary.split(" ").length < 4) reasons.push("the summary is too short to state an outcome");
    if (summary.length > 220) reasons.push("the summary is too long to be a plain outcome");
    const q = String(card?.quote || "").replace(/\s+/g, " ").trim();
    if (q && title.length > 60 && q.includes(title)) reasons.push("the summary repeats the quote instead of stating the outcome");
    if (/["\u201c\u201d]/.test(summary)) reasons.push("the summary quotes instead of stating the outcome");
    if (punctuationDashes(summary).length) reasons.push("the summary uses a dash as punctuation");
  }
  return { summary, ok: !!summary && reasons.length === 0, reasons };
}

// ── Speaker attribution (GovInfo hearing transcripts) ───────────────────────

const fold = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const BASE_TITLES = [
  "The Chairman",
  "The Chairwoman",
  "The Chair",
  "Chairman",
  "Chairwoman",
  "Chair",
  "Vice Chairman",
  "Acting Chairman",
  "Ranking Member",
  "Mr",
  "Ms",
  "Mrs",
  "Miss",
  "Senator",
  "Representative",
  "Dr",
  "Governor",
  "Ambassador",
  "Secretary",
  "Undersecretary",
  "Attorney General",
  "AG",
  "Solicitor General",
  "Inspector General",
  "Surgeon General",
  "Comptroller General",
  "Postmaster General",
  "General Counsel",
  "General",
  "Admiral",
  "Colonel",
  "Col",
  "Lieutenant Colonel",
  "Lieutenant General",
  "Lieutenant Governor",
  "Lieutenant Commander",
  "Lieutenant",
  "Lt. Colonel",
  "Lt. General",
  "Lt. Gen",
  "Lt. Governor",
  "Lt",
  "Major General",
  "Major",
  "Brigadier General",
  "Rear Admiral",
  "Vice Admiral",
  "Captain",
  "Commander",
  "Commandant",
  "Commodore",
  "Master Chief Petty Officer",
  "Chief Master Sergeant",
  "Senior Master Sergeant",
  "Command Sergeant Major",
  "Sergeant Major",
  "Master Sergeant",
  "Master Chief",
  "Chief Petty Officer",
  "Petty Officer",
  "Sergeant",
  "Corporal",
  "Chief Justice",
  "Chief",
  "Sheriff",
  "Magistrate Judge",
  "Judge",
  "Justice",
  "Director",
  "Administrator",
  "Commissioner",
  "Professor",
  "Prof",
  "President",
  "Vice President",
  "Vice Chair",
  "Vice Chairwoman",
  "Co-chair",
  "Co-Chair",
  "Cochair",
  "Co-chairman",
  "Co-Chairman",
  "Congressman",
  "Congresswoman",
  "Congressperson",
  "Sen",
  "Rep",
  "Delegate",
  "Resident Commissioner",
  "Speaker",
  "Mayor",
  "Chancellor",
  "Superintendent",
  "Hon",
  "The Honorable",
  "Honorable",
  "Reverend",
  "Rev",
  "Doctor",
  "Gov",
  "Treasurer",
  "Auditor",
  "Comptroller",
  "Marshal",
  "Detective",
  "Officer",
  "Special Agent",
  "Agent",
  "Minister",
  "Counsel",
  "Executive Director",
  "Staff Director",
  "Chairperson",
];
const MODIFIED_TITLES = BASE_TITLES.filter((t) => !/^(?:The |Mr$|Ms$|Mrs$|Miss$|Dr$)/.test(t));
const ALL_TITLES = [...new Set([
  ...BASE_TITLES,
  ...["Acting", "Deputy", "Assistant", "Associate", "Interim", "Under", "Principal Deputy", "Former"]
    .flatMap((prefix) => MODIFIED_TITLES.map((t) => prefix + " " + t)),
])].sort((a, b) => b.length - a.length);
const TITLE_WORDS = "(?:" + ALL_TITLES.map((t) => t.split(" ").map((part) => part.split(".").join("\\.")).join("[ \\t]+")).join("|") + ")";
const SPEAKER_ANNOTATION = "(?:[ \\t]+\\[(?:presiding|Presiding|continuing|Continuing|continued|Continued|interrupting|Interrupting|interposing|Interposing)\\.?\\])?";
// A speaker label opens a line: "    Senator Markey. Thank you ..."
const TURN_RE = new RegExp("\n(?:[ \t]{2,}| +)(?:(The Chairman|The Chairwoman|The Chair|The Ranking Member|The Clerk|The CLERK|The Witness|A Voice|Voice|Question|Answer)" + SPEAKER_ANNOTATION + "\\.|" + TITLE_WORDS + "\\.?[ \t]+([A-Z][A-Za-z'\\-]+(?:[ \\t]+(?:of[ \\t]+)?[A-Z][A-Za-z'\\-]+)?)" + SPEAKER_ANNOTATION + "[ \t]*\\.)(?=[ \t]|\n)", "g");
// Preserve a boundary for speaker turns whose label cannot be parsed, so the
// following words are sent to review instead of being credited to the previous speaker.
const UNPARSED_TURN_RE = new RegExp("\n(?:[ \t]{2,}| +)" + "(?:" + "([A-Z][A-Za-z'\\-]*(?:\\.?[ \\t]+[A-Z][A-Za-z'\\-]*){0,4}[ \\t]+\\[(?:presiding|Presiding|continuing|Continuing|continued|interrupting|interposing)\\]\\.)" + "|(" + TITLE_WORDS + "\\.?[ \\t]+[A-Z][A-Za-z'.\\-]*(?:[ \\t]+[A-Z][A-Za-z'.\\-]*){0,4}\\.)" + ")" + "(?=[ \\t]|\\n)", "g");
// A prepared or opening statement heading: "OPENING STATEMENT OF HON. RICK LARSEN OF WASHINGTON, RANKING"
const HEAD_RE = /\n[ \t]*((?:OPENING[ \t]+|PREPARED[ \t]+)?STATEMENT[ \t]+OF[ \t]+[^\n]+(?:\n[ \t]+[^\n]+){0,2})/g;

export function surnameOf(name) {
  let n = String(name ?? "").replace(/"[^"]*"|\u201c[^\u201d]*\u201d|\([^)]*\)/g, " ");
  n = n.replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)\s*$/i, "").trim();
  const parts = n.split(/\s+/).filter(Boolean);
  return fold(parts[parts.length - 1] || "").replace(/[^a-z'\-]/g, "");
}

function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
}

function nameMatches(label, surname) {
  const l = fold(label).replace(/\./g, "");
  if (!surname) return false;
  const esc = surname.replace(/[-']/g, "[-']?");
  if (new RegExp("(^|[^a-z])" + esc + "([^a-z]|$)").test(l)) return true;
  const last = l.split(/\s+/).filter((w) => w !== "of").pop() || "";
  return surname.length >= 5 && lev(last, surname) <= 1;
}

/** True only when two surnames differ by one swap of adjacent letters. */
function adjacentTransposition(a, b) {
  if (!a || !b || a.length !== b.length || a.length < 6 || a === b) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i + 1 < a.length && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

const rosterSurnameCache = new WeakMap();
function rosterSurnameCount(people, surname) {
  if (!people || typeof people !== "object") return 0;
  let counts = rosterSurnameCache.get(people);
  if (!counts) {
    counts = new Map();
    for (const p of Object.values(people)) {
      const s = surnameOf(p?.n);
      if (s) counts.set(s, (counts.get(s) || 0) + 1);
    }
    rosterSurnameCache.set(people, counts);
  }
  return counts.get(surname) || 0;
}

/** The preceding turn explicitly handed the floor to the correctly spelled person. */
function introducedByPreviousTurn(previousText, surname) {
  const text = fold(previousText).replace(/\s+/g, " ").trim();
  const tail = text.slice(-500);
  const titles = new Set(["mr", "ms", "mrs", "dr", "senator", "representative", "congressman", "congresswoman", "secretary", "ambassador", "chairman", "chairwoman", "chair", "governor"]);
  const calls = [...tail.matchAll(/\b(?:recognize|recognise|yield(?: the remainder of my time| the rest of my time)? to|turn to)\s+/g)];
  const passive = [...tail.matchAll(/\b([a-z][a-z'-]*),? (?:is recognized|you are recognized)\b/g)];
  const found = [];
  for (const call of calls) {
    let pos = call.index + call[0].length;
    let name = "";
    for (let i = 0; i < 4; i++) {
      const word = /^[a-z][a-z'-]*/.exec(tail.slice(pos));
      if (!word) break;
      name = word[0];
      pos += name.length;
      const dot = tail[pos] === "." && ["mr", "ms", "mrs", "dr"].includes(name) ? 1 : 0;
      if (!titles.has(name) || tail[pos + dot] !== " ") break;
      pos += dot + 1;
    }
    found.push({ index: call.index, end: pos, name });
  }
  for (const m of passive) found.push({ index: m.index, end: m.index + m[0].length, name: m[1] });
  if (!found.length) return false;
  found.sort((a, b) => a.index - b.index);
  const latest = found[found.length - 1];
  if (latest.name !== surname) return false;
  const before = tail.slice(Math.max(0, latest.index - 30), latest.index);
  if (/(?:\bnot|n't|\bnever|\bcannot|\bbefore i|\bwill not)\s+(?:now\s+)?$/.test(before)) return false;
  // Only a short handoff may follow the introduction. If the chair goes on
  // to address anyone else, or changes the subject, leave it for review.
  let rest = tail.slice(latest.end);
  rest = rest.replace(/^ from (?:the (?:great )?state of )?[a-z]+(?: [a-z]+)?(?=[.,])/, "");
  const allowed = /^(?:for (?:a statement on the bill|an amendment|his amendment|her amendment|their amendment)|for (?:\d+|one|two|three|four|five|ten) minutes|you are recognized(?: for (?:\d+|five) minutes)?|your time starts now|please proceed|go ahead)$/;
  return rest.split(/[.,:]/).map((part) => part.trim()).filter(Boolean).every((part) => allowed.test(part));
}

/** Committee chair / ranking member names from the transcript's member list. */
export function committeeRoles(text) {
  const c = text.search(/C\s*O\s*N\s*T\s*E\s*N\s*T\s*S|CONTENTS/);
  const head = text.slice(0, c > 0 ? c : 6000);
  const roles = { chair: [], ranking: [] };
  const flat = head.replace(/\s+/g, " ");
  for (const m of flat.matchAll(/([A-Z][A-Z.\s'\-]{2,40}?),\s+(?:[A-Z][a-z]+\s+){0,2}[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?,\s+(Chairman|Chairwoman|Chair)\b/g)) roles.chair.push(m[1].trim());
  for (const m of flat.matchAll(/([A-Z][A-Z.\s'\-]{2,40}?),\s+(?:[A-Z][a-z]+\s+){0,2}[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?,\s+Ranking(?:\s+Member)?\b/g)) roles.ranking.push(m[1].trim());
  const lines = head.split("\n");
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^\s*Ranking\s*$/.test(lines[i + 1])) {
      const m = /([A-Z][A-Z.\s'\-]{2,40}?),\s+[A-Z][a-z]+/.exec(lines[i].trim());
      if (m && !roles.ranking.includes(m[1].trim())) roles.ranking.push(m[1].trim());
    }
  }
  return roles;
}

const foldedCharacters = new Map();
const asciiCharacters = new Array(128);
function foldedCharacter(ch) {
  const cached = foldedCharacters.get(ch);
  if (cached !== undefined) return cached;
  const value = (/\s/.test(ch) || ch === "-" || ch === '"' || ch === "`") ? "" : fold(ch);
  foldedCharacters.set(ch, value);
  return value;
}
for (let i = 0; i < 128; i++) asciiCharacters[i] = foldedCharacter(String.fromCharCode(i));

function flatIndex(raw) {
  const parts = [];
  let map = new Int32Array(raw.length);
  let n = 0;
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    const folded = code < 128 ? asciiCharacters[code] : foldedCharacter(raw[i]);
    if (!folded) continue;
    parts.push(folded);
    // One entry per code point, as before.
    const count = folded.length === 1 || code < 128 ? 1 : [...folded].length;
    if (n + count > map.length) {
      const grown = new Int32Array(Math.max(n + count, map.length * 2));
      grown.set(map);
      map = grown;
    }
    for (let k = 0; k < count; k++) map[n++] = i;
  }
  return { flat: parts.join(""), map: map.subarray(0, n) };
}

/** Additional chair names when the older member-list parser finds none. */
function fallbackHearingChair(text) {
  const met = text.search(/\bmet,?\s+pursuant\b/i);
  const contents = text.search(/C\s*O\s*N\s*T\s*E\s*N\s*T\s*S|CONTENTS/);
  const limits = [met, contents].filter((n) => n > 0);
  const head = text.slice(0, limits.length ? Math.min(...limits) : 12000);
  const lines = head.split(/\r?\n/);
  const committee = [], subcommittee = [];
  let section = committee;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (/^SUBCOMMITTEE\b/.test(line) && committee.length) section = subcommittee;
    const column = line.split(/[ \t]{2,}/)[0].trim();
    const m = /^([A-Z][A-Za-z.'" -]*?),\s+(?:(?:Jr\.?|Sr\.?|MD|M\.D\.|II|III|Ph\.D\.),\s+)?([A-Z]{2}|[A-Z][a-z]+(?:[ \t]+[A-Z][a-z]+)*),\s+(?:Chairman|Chairwoman|Chairperson|Chair)$/.exec(column);
    if (!m) continue;
    const context = lines.slice(Math.max(0, i - 6), i).join("\n");
    if (!/\b(?:COMMITTEE|SUBCOMMITTEE|COMMISSION|CONGRESS)\b/.test(context)) continue;
    section.push(m[1].trim());
  }
  const printed = head.search(/Printed for the use of/i);
  const cover = head.slice(0, printed > 0 ? printed : 1500).replace(/\s+/g, " ");
  const isSubcommittee = /\bBEFORE\s+THE\s+SUBCOMMITTEE\b/i.test(cover);
  const introText = met >= 0 ? text.slice(met, met + 800).replace(/\s+/g, " ") : "";
  const intro = /Hon\.\s+([A-Z][^,\[\]()]*?)\s*,?\s*(?:\[\s*|\(\s*)?(Chair(?:man|woman|person)?)\s+(?:of\s+the\s+)?(Subcommittee|Committee)\b/i.exec(introText);
  if (isSubcommittee && subcommittee.length) return [...new Set(subcommittee)];
  if (intro && (!isSubcommittee || /subcommittee/i.test(intro[3]))) return [intro[1].trim().replace(/,$/, "")];
  if (!isSubcommittee && committee.length) return [...new Set(committee)];
  return [];
}

function speakerDocument(sourceHtml, sourceCache) {
  const doc = preparedSource(sourceCache, sourceHtml);
  if (doc.speaker) return doc.speaker;
  const raw = doc.raw ??= htmlToText(sourceHtml);
  const { flat, map } = flatIndex(raw);
  const marks = [];
  for (const m of raw.matchAll(TURN_RE)) marks.push({ at: m.index, kind: "turn", label: m[0].trim(), title: m[1], name: m[2] || null });
  // Some transcripts label the chair simply "Chair." A period ends the speaker
  // label, so "Chair. Yes." is the chair speaking, not a speaker named Yes.
  const parsedTurns = new Set(marks.filter((m) => m.kind === "turn").map((m) => m.at));
  const bareChair = new RegExp("\\n(?:[ \\t]{2,}|\\u2003+)(Chairman|Chairwoman|Chairperson|Chair|The Chairperson)" + SPEAKER_ANNOTATION + "\\.(?=[ \\t]|\\r?\\n|$)", "g");
  for (const m of raw.matchAll(bareChair)) {
    const existing = marks.find((x) => x.at === m.index);
    const turn = { at: m.index, kind: "turn", label: m[0].trim(), title: m[1], name: null };
    if (existing) {
      // Retain the legacy named reading only when the hearing itself identifies
      // no chair, e.g. an excerpt beginning with "Chairman. Greer."
      if (!doc.chairForBareLabel) {
        const roles = doc.roles ??= committeeRoles(raw);
        doc.chairForBareLabel = (roles.chair.length ? roles.chair : (doc.fallbackChair ??= fallbackHearingChair(raw)));
      }
      if (!doc.chairForBareLabel.length) continue;
      Object.assign(existing, turn);
    } else marks.push(turn);
    parsedTurns.add(m.index);
  }
  for (const m of raw.matchAll(/\n(?:[ \t]{2,}|\u2003+)((?:The[ \t]+)?(?:Vice|Acting|Co-)[ \t-]?Chair(?:man|woman|person)?)(?:[ \t]+\[[^\]\n]+\])?\.(?=[ \t]|\r?\n|$)/g)) {
    if (!parsedTurns.has(m.index) && !marks.some((x) => x.at === m.index)) {
      marks.push({ at: m.index, kind: "unknown", label: m[0].trim(), title: null, name: null });
      parsedTurns.add(m.index);
    }
  }
  for (const m of raw.matchAll(UNPARSED_TURN_RE)) {
    if (!parsedTurns.has(m.index)) marks.push({ at: m.index, kind: "unknown", label: m[0].trim(), title: null, name: null });
  }
  for (const m of raw.matchAll(HEAD_RE)) marks.push({ at: m.index, kind: "head", label: m[1].replace(/\s+/g, " ").trim() });
  // A statement heading is followed by its speaker label ("Senator Lummis.");
  // when that label comes right after the heading, the label decides.
  marks.sort((a, b) => a.at - b.at || (a.kind === "head" ? -1 : 1));
  doc.speaker = { raw, flat, map, marks, doc };
  return doc.speaker;
}

/**
 * Who spoke the quote in a GovInfo hearing transcript?
 * { status: "match" | "other" | "unresolved", speaker, how }
 */
export function speakerAttribution(sourceHtml, quote, personName, people = null, sourceCache = null) {
  const surname = surnameOf(personName);
  if (!surname) return { status: "unresolved", speaker: null, how: "no politician name" };
  const prepared = speakerDocument(sourceHtml, sourceCache);
  const { raw, flat, map, marks } = prepared;
  const seg = quoteSegments(quote)[0] || "";
  const needle = fold(straighten(seg)).replace(/[\s\-]+/g, "").replace(/["`]/g, "");
  let j = needle ? flat.indexOf(needle) : -1;
  if (j < 0 && needle.length > 40) j = flat.indexOf(needle.slice(0, 40));
  if (j < 0) return { status: "unresolved", speaker: null, how: "quote not located in transcript" };
  const at = map[j];
  let lo = 0, hi = marks.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (marks[mid].at < at) lo = mid + 1;
    else hi = mid;
  }
  // A statement heading only governs until the next speaker label; a speaker
  // label governs until the next label or heading. The latest mark wins.
  const last = marks[lo - 1];
  if (!last) return { status: "unresolved", speaker: null, how: "no speaker label before the quote" };
  if (last.kind === "head") {
    if (/^OPENING STATEMENTS?$/i.test(last.label.replace(/STATEMENT OF\s*/i, ""))) return { status: "unresolved", speaker: last.label, how: "statement heading names no one" };
    if (nameMatches(last.label, surname)) return { status: "match", speaker: last.label, how: "prepared statement heading" };
    return { status: "unresolved", speaker: last.label, how: "prepared statement heading does not name the politician" };
  }
  if (last.kind === "unknown") return { status: "unresolved", speaker: last.label, how: "speaker label could not be parsed" };
  if (last.name) {
    if (nameMatches(last.name, surname)) return { status: "match", speaker: last.label, how: "speaker label" };
    const labeled = fold(last.name).replace(/\s+of\s+[a-z'\-]+$/, "").trim();
    if (adjacentTransposition(labeled, surname)) {
      const previous = marks[lo - 2];
      const preceding = previous?.kind === "turn" ? raw.slice(previous.at, last.at) : "";
      const anotherKnownPerson = rosterSurnameCount(people, labeled) > 0;
      const ambiguousTarget = rosterSurnameCount(people, surname) > 1;
      // A repeated use of the variant spelling may identify a distinct person.
      const variant = new RegExp("(^|[^a-z])" + labeled.replace(/[-']/g, "[-']?") + "([^a-z]|$)", "g");
      const occurrences = [...fold(raw).matchAll(variant)].length;
      if (people && !anotherKnownPerson && !ambiguousTarget && occurrences === 1 && introducedByPreviousTurn(preceding, surname))
        return { status: "match", speaker: last.label, how: "transposed letters in speaker label; preceding turn introduced the politician" };
      return { status: "unresolved", speaker: last.label, how: "speaker surname differs by transposed letters and could not be confirmed" };
    }
    return { status: "other", speaker: last.label, how: "the transcript labels this turn as another speaker" };
  }
  const roles = prepared.doc.roles ??= committeeRoles(raw);
  const t = fold(last.title);
  let holders = null;
  if (/ranking/.test(t)) holders = roles.ranking;
  else if (/chair/.test(t)) {
    holders = roles.chair;
    if (!holders.length) holders = prepared.doc.fallbackChair ??= fallbackHearingChair(raw);
  }
  if (holders && holders.length) {
    if (holders.some((h) => nameMatches(h, surname))) return { status: "match", speaker: last.label + " (" + holders.join("; ") + ")", how: "role resolved from the committee list" };
    return { status: "unresolved", speaker: last.label + " (" + holders.join("; ") + ")", how: "role label held by another member; needs a check" };
  }
  return { status: "unresolved", speaker: last.label, how: "role-only speaker label could not be resolved" };
}

// ── Ground truth ────────────────────────────────────────────────────────────

/** The locked label a card contradicts, or null. Any different direction contradicts, mixed included. */
export function groundTruthConflict(pid, issueKey, stance, index = LOCKED_GROUND_TRUTH_INDEX) {
  const r = lockedLabelFor(index, pid, issueKey);
  if (!r) return null;
  return r.position !== stance ? r : null;
}

// ── Card evaluation ─────────────────────────────────────────────────────────

export const normalizeSourceUrl = (u) => {
  try { const x = new URL(String(u || "").trim()); x.hash = ""; return (x.hostname.toLowerCase().replace(/^www\./, "") + x.pathname.replace(/\/$/, "") + x.search).toLowerCase(); } catch { return String(u || "").trim().toLowerCase(); }
};

export function cardHash(pid, key, url, quote) {
  const s = [pid, key, normalizeSourceUrl(url), collapse(straighten(quote || ""))].join("|");
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) { h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 0x01000193) >>> 0; h2 = Math.imul(h2 ^ s.charCodeAt(i), 0x5bd1e995) >>> 0; }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

const batchCardDetails = new WeakMap();

/** An old queue entry held only because Pipeline Two had seen this person and issue. */
export function heldOnlyForEarlierIntake(decision, reviewStatus, reasons, pk) {
  if (decision !== "review" || (reviewStatus && reviewStatus !== "pending")) return false;
  if (typeof reasons === "string") { try { reasons = JSON.parse(reasons); } catch { return false; } }
  return Array.isArray(reasons) && reasons.length === 1 &&
    (reasons[0] === "Pipeline Two already holds " + pk + " from another source" ||
     reasons[0] === "this batch already has " + pk + " from another source");
}

/**
 * Evaluate one staged card. ctx fields:
 *   sourceText, sourceIsHtml (default true), lane (batch default),
 *   people, personAliases (db/share-index.json), issueKeys (Set), issueLabels,
 *   curatedPairs (Set "pid|key"), existingRows (Map "pid|key" → live row),
 *   intakeRows (Map "pid|key" → earlier intake rows), batchSeen (Map, mutated),
 *   groundTruth (locked label index).
 */
export function evaluateCard(card, ctx = {}) {
  const reasons = [], review = [], gates = {};
  const rawPid = String(card?.personId || card?.pid || card?.politicianId || "").trim();
  const people = ctx.people || {};
  const aliases = ctx.personAliases || {};
  let pid = rawPid;
  if (rawPid && !people[rawPid] && aliases[rawPid] && people[aliases[rawPid]]) pid = aliases[rawPid];
  const pidOk = !!pid && !!people[pid];
  gates.pid = pidOk ? "pass" : "fail";
  if (!pidOk) reasons.push("politician id " + (rawPid || "(missing)") + " does not resolve to a politician");

  const key = String(card?.issueKey || "").trim();
  const keyOk = !!key && !!ctx.issueKeys && ctx.issueKeys.has(key);
  gates.key = keyOk ? "pass" : "fail";
  if (!keyOk) reasons.push("issue key " + (key || "(missing)") + " is not a canonical key");

  const stance = String(card?.polarity || card?.stance || "").trim().toLowerCase();
  gates.direction = DIRECTIONS.includes(stance) ? "pass" : "fail";
  if (!DIRECTIONS.includes(stance)) reasons.push("direction " + (stance || "(missing)") + " is not support, oppose or mixed");

  const url = String(card?.url || card?.sourceUrl || "").trim();
  const lane = laneOf(card, ctx.lane);
  const primaryWhy = primarySourceRejection({ link: url, sourceType: card?.sourceType, sourceLabel: card?.sourceLabel });
  gates.source = primaryWhy ? "fail" : "pass";
  if (primaryWhy) reasons.push("not a primary source: " + primaryWhy);

  const quote = String(card?.quote || "").trim();
  const qm = quoteMatch(quote, ctx.sourceText, { isHtml: ctx.sourceIsHtml !== false, sourceCache: ctx.sourceCache });
  gates.quote = qm.ok ? (quoteSegments(quote).length > 1 ? "pass (ellipsis segments)" : "pass") : "fail";
  if (!qm.ok) reasons.push(ctx.sourceText ? "quote is not verbatim in the primary source" + (qm.missing ? ": \"" + String(qm.missing).slice(0, 80) + "\"" : "") : "primary source text could not be fetched, so the quote cannot be verified");

  let speaker = null;
  if (isGovinfoHearing(url)) {
    if (ctx.sourceText && qm.ok) {
      speaker = speakerAttribution(ctx.sourceText, quote, people[pid]?.n || card?.politician, people, ctx.sourceCache);
      gates.speaker = speaker.status;
      if (speaker.status === "other") reasons.push("quote is spoken by someone else in the transcript (" + speaker.speaker + ")");
      else if (speaker.status !== "match") review.push("speaker unresolved: " + speaker.how + (speaker.speaker ? " (" + speaker.speaker + ")" : ""));
    } else gates.speaker = "not checked";
  } else {
    const claimed = String(card?.speaker || card?.speakerCheck || "").trim();
    gates.speaker = claimed ? "stated by drip" : "unresolved";
    if (!claimed) review.push("speaker not stated for a " + lane + " source");
  }

  const sum = buildSummary(card, { name: people[pid]?.n || card?.politician, issueLabel: ctx.issueLabels?.[key] });
  gates.summary = sum.ok ? "pass" : "review";
  if (!sum.ok) review.push(...sum.reasons.map((r) => "summary: " + r));
  gates.dashes = punctuationDashes(sum.summary).length ? "review" : "pass";

  const polarity = canonicalPolarityMismatch({
    issueKey: key, stance, title: card?.title,
    summary: typeof card?.summary === "string" ? card.summary : "",
    quote, name: people[pid]?.n || card?.politician,
  });
  if (polarity) {
    gates.direction = "review";
    review.push(polarity);
  }

  let gt = null;
  const gtIndex = ctx.groundTruth || LOCKED_GROUND_TRUTH_INDEX;
  if (pidOk && keyOk) {
    const locked = lockedLabelFor(gtIndex, pid, key);
    const conflict = groundTruthConflict(pid, key, stance, gtIndex);
    gt = locked ? locked.position : null;
    gates.groundTruth = conflict ? "review" : locked ? "pass (agrees with locked " + locked.position + ")" : "pass (no locked label)";
    if (conflict) review.push("contradicts the locked ground-truth stance (" + conflict.position + ") for " + pid + " on " + key);
  }

  let duplicate = null;
  let attaching = false;
  let conflict = null;
  let retryRow = null;
  const nurl = normalizeSourceUrl(url);
  const pk = pid + "|" + key;
  if (pidOk && keyOk) {
    const aliasIds = [pid, rawPid, ...Object.entries(aliases).filter(([, v]) => v === pid).map(([a]) => a)];
    const curated = !!ctx.curatedPairs && aliasIds.some((a) => ctx.curatedPairs.has(a + "|" + key));
    const row = ctx.existingRows?.get(pk);
    let loaded = (ctx.intakeRows?.get(pk) || []).filter((r) => r.reviewStatus !== "rejected" && r.review_status !== "rejected");
    if (ctx.retryReview) {
      const hash = cardHash(pid, key, url, quote);
      retryRow = loaded.find((r) => r.id != null && r.cardHash === hash && r.stance === stance &&
        heldOnlyForEarlierIntake(r.decision, r.reviewStatus, r.reasons, pk)) || null;
      if (retryRow) loaded = loaded.filter((r) => r !== retryRow);
    }
    const prior = loaded.filter((r) => r.decision === "published" || r.decision === "review" || r.decision === "attached");
    const batch = ctx.batchSeen?.get(pk) || [];
    const curatedIds = curated ? [...new Set(aliasIds)].filter((a) => ctx.curatedPairs.has(a + "|" + key)) : [];
    const curatedDirs = curatedIds.map((a) => ctx.curatedDirections?.get(a + "|" + key) || null);
    const existingDirection = curated
      ? (curatedDirs.length && curatedDirs.every((d) => d && d === curatedDirs[0]) ? curatedDirs[0] : null)
      : (row?.stance || null);

    // Keep both receipts when verified statements disagree. Private admin data only.
    if (!reasons.length && DIRECTIONS.includes(stance)) {
      const existing = [];
      for (const a of curatedIds) {
        const list = ctx.curatedEvidence?.get(a + "|" + key) || [];
        for (const e of list) if (DIRECTIONS.includes(e.stance) && e.stance !== stance)
          existing.push({ kind: "curated", personId: a, ...e });
      }
      if (row && row.status !== "withdrawn" && DIRECTIONS.includes(row.stance) && row.stance !== stance) {
        existing.push({
          kind: row.pipelineLabel === "pipeline_two" ? "pipeline_two" : "pipeline",
          ...(Array.isArray(row.evidence) && row.evidence.length ? { evidenceKeys: row.evidence } : {}),
          personId: pid, stance: row.stance,
          quote: row.quote || row.text || "",
          sourceUrl: row.sourceUrl || null, sourceLabel: row.sourceLabel || null,
          date: row.date || null,
        });
      }
      if (existing.length) conflict = {
        type: "direction_conflict",
        issueKey: key,
        existing,
        incoming: {
          kind: "pipeline_two", personId: pid, stance, quote,
          sourceUrl: url, sourceLabel: card?.sourceLabel || null,
          date: card?.date || null, sourceLane: lane,
        },
      };
    }

    // A different quote from the same source is additional evidence. The
    // ordinary attachment, curated-card, withdrawal and conflict rules follow.
    let liveEvidence = row?.evidence;
    if (typeof liveEvidence === "string") { try { liveEvidence = JSON.parse(liveEvidence); } catch { liveEvidence = []; } }
    if (!Array.isArray(liveEvidence)) liveEvidence = [];
    const sameLiveQuote = row && (
      (normalizeSourceUrl(row.sourceUrl ?? row.source_url) === nurl && sameNormalizedQuote(row.quote || row.text, quote)) ||
      normalizedCitationPresent(url, quote, liveEvidence));
    const batchDetails = batchCardDetails.get(batch) || [];
    const curatedDuplicate = curatedIds.some((id) => normalizedCitationPresent(url, quote,
      [...(ctx.curatedEvidence?.get(id + "|" + key) || []), ...(ctx.curatedCitations?.get(id + "|" + key) || [])]));
    const sameBatchQuote = batchDetails.some((r) => normalizeSourceUrl(r.sourceUrl ?? r.source_url) === nurl && sameNormalizedQuote(r.quote, quote));
    // Older or external callers may supply only the source list for a batch.
    const unknownBatchQuote = batch.includes(nurl) && batchDetails.length < batch.length;
    if (sameLiveQuote) duplicate = "already a live card with the same quote from the same source";
    else if (prior.some((r) => normalizeSourceUrl(r.sourceUrl ?? r.source_url) === nurl && sameNormalizedQuote(r.quote, quote))) duplicate = "already taken in by Pipeline Two: same quote from the same source";
    else if (sameBatchQuote || unknownBatchQuote) duplicate = "duplicate within this batch (same person, key, source and quote)";
    else if (curatedDuplicate && existingDirection === stance) duplicate = "the existing card already cites this source and quote";
    else if (curated || (row && row.status !== "withdrawn")) {
      if (existingDirection && existingDirection === stance) attaching = true;
      else {
        const base = curated
          ? "a curated card already covers " + pk + "; not published over it"
          : "a live pipeline card already covers " + pk + " from another source; not overwritten";
        const detail = existingDirection && existingDirection !== stance
          ? "; direction conflict: existing " + existingDirection + ", new " + stance
          : conflict ? "; direction conflict with another existing card" : "";
        review.push(base + detail);
      }
    }
    else if (row && row.status === "withdrawn") review.push("a withdrawn card already covers " + pk + "; not published over it");
    else if (prior.length || batch.length) {
      // No curated or live card exists yet. Earlier intake may still be waiting
      // in review, or an earlier card in this same batch will publish below.
      const earlierBatch = batchCardDetails.get(batch) || [];
      const earlier = [...prior, ...earlierBatch];
      const missingBatchDetails = earlierBatch.length < batch.length;
      const differing = earlier.filter((r) => DIRECTIONS.includes(r.stance) && r.stance !== stance);
      const agrees = DIRECTIONS.includes(stance) && !missingBatchDetails && earlier.length > 0 &&
        earlier.every((r) => r.stance === stance);
      const held = prior.length
        ? "Pipeline Two already holds " + pk + " from another source"
        : "this batch already has " + pk + " from another source";
      if (agrees) {
        if (earlierBatch.some((r) => r.decision === "published")) attaching = true;
        // Otherwise the new card is judged on its own gates and becomes the live
        // card. Earlier unpublished cards keep their own review decisions.
      } else if (differing.length && DIRECTIONS.includes(stance)) {
        const dirs = [...new Set(differing.map((r) => r.stance))].join(", ");
        review.push(held + "; direction conflict: existing " + dirs + ", new " + stance);
        if (!reasons.length) conflict = {
          type: "direction_conflict",
          issueKey: key,
          existing: differing.map((r) => ({
            kind: "pipeline_two", personId: pid, stance: r.stance,
            quote: r.quote || "",
            sourceUrl: r.sourceUrl ?? r.source_url ?? null,
            sourceLabel: r.sourceLabel || null,
            date: r.date || null,
          })),
          incoming: {
            kind: "pipeline_two", personId: pid, stance, quote,
            sourceUrl: url, sourceLabel: card?.sourceLabel || null,
            date: card?.date || null, sourceLane: lane,
          },
        };
      } else {
        review.push(held + "; direction of an earlier card is unknown");
      }
    }
    gates.dedupe = duplicate ? "duplicate" : review.some((r) => /already/.test(r)) ? "review" : attaching ? "attach" : "pass";
  }

  let confidence = 0.95;
  if (qm.ok && quoteSegments(quote).length > 1) confidence -= 0.05;
  if (gates.speaker === "stated by drip") confidence -= 0.05;
  if (stance === "mixed") confidence -= 0.05;
  if (gt && gt === stance) confidence += 0.03;
  confidence = Math.max(0, Math.min(0.99, Math.round(confidence * 100) / 100));

  let decision;
  if (reasons.length) decision = "rejected";
  else if (duplicate) decision = "duplicate";
  else if (review.length) decision = "review";
  else if (confidence < AUTO_PUBLISH_MIN) { decision = "review"; review.push("confidence " + confidence + " is below the auto-publish minimum " + AUTO_PUBLISH_MIN); }
  else if (attaching) decision = "attached";
  else decision = "published";

  if (decision === "attached") {
    const citations = [];
    const ids = [...new Set([pid, rawPid, ...Object.entries(aliases).filter(([, v]) => v === pid).map(([a]) => a)])];
    for (const id of ids) {
      const k = id + "|" + key;
      citations.push(...(ctx.curatedEvidence?.get(k) || []), ...(ctx.curatedCitations?.get(k) || []));
      citations.push(...(ctx.intakeRows?.get(k) || []).filter((r) =>
        (r.decision === "published" || r.decision === "attached") &&
        r.reviewStatus !== "rejected" && r.review_status !== "rejected"));
      const live = ctx.existingRows?.get(k);
      if (live && live.status !== "withdrawn") {
        citations.push({ sourceUrl: live.sourceUrl ?? live.source_url, quote: live.quote || live.text });
        let extra = live.evidence;
        if (typeof extra === "string") { try { extra = JSON.parse(extra); } catch { extra = []; } }
        if (Array.isArray(extra)) citations.push(...extra);
      }
    }
    citations.push(...(batchCardDetails.get(ctx.batchSeen?.get(pk)) || []).filter((r) => r.decision === "published" || r.decision === "attached"));
    const present = normalizedCitationPresent(url, quote, citations);
    if (present) {
      decision = "duplicate";
      duplicate = "the existing card already cites this source and quote";
      gates.dedupe = "duplicate";
    }
  }

  if ((decision === "published" || decision === "review" || decision === "attached") && ctx.batchSeen) {
    const arr = ctx.batchSeen.get(pk) || [];
    arr.push(nurl);
    const details = batchCardDetails.get(arr) || [];
    details.push({ sourceUrl: url, sourceLabel: card?.sourceLabel || null, stance, quote, date: card?.date || null, decision });
    batchCardDetails.set(arr, details);
    ctx.batchSeen.set(pk, arr);
  }

  return {
    pipeline: PIPELINE_TWO, lane, personId: pid, inputPersonId: rawPid, issueKey: key, stance, quote,
    summary: sum.summary, title: card?.title || null, sourceUrl: url, sourceLabel: card?.sourceLabel || null,
    date: card?.date || null, confidence, decision,
    reasons: decision === "duplicate" ? [duplicate] : [...reasons, ...review],
    gates, speaker, groundTruth: gt, cardHash: cardHash(pid, key, url, quote),
    conflict: decision === "rejected" ? null : conflict,
    ...(retryRow ? { retryId: retryRow.id } : {}),
  };
}

/**
 * Direction precision of the auto-publish decision on a labeled set.
 * rows: [{ locked, predicted, decision }]. Precision = correct directions /
 * auto-published cards that carry a direction.
 */
export function directionPrecision(rows) {
  const directed = (r) => DIRECTIONS.includes(r.predicted);
  const auto = rows.filter((r) => r.decision === "published" && directed(r));
  const all = rows.filter(directed);
  const correct = (list) => list.filter((r) => r.predicted === r.locked).length;
  const byDir = {};
  for (const d of DIRECTIONS) {
    const a = auto.filter((r) => r.locked === d);
    byDir[d] = { locked: rows.filter((r) => r.locked === d).length, autoPublished: a.length, correct: correct(a) };
  }
  return {
    records: rows.length,
    autoPublished: auto.length,
    autoPublishedCorrect: correct(auto),
    precisionAutoPublished: auto.length ? correct(auto) / auto.length : null,
    directed: all.length,
    directedCorrect: correct(all),
    precisionAllDirected: all.length ? correct(all) / all.length : null,
    routedToReview: rows.filter((r) => r.decision === "review").length,
    rejected: rows.filter((r) => r.decision === "rejected").length,
    byLockedDirection: byDir,
  };
}
