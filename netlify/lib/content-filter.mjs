// ─────────────────────────────────────────────────────────────────────────────
// Content filter — one server-side civility floor for every place a member writes
// text that other members can see (community posts and comments, the open forum,
// item threads, district rooms, district boards, Sunlight comments, Mandate ideas).
// ─────────────────────────────────────────────────────────────────────────────
// WHAT IT DOES
//   • REJECTS threats of violence, slurs / hate speech, and doxxing patterns
//     (phone numbers, e-mail addresses, SSNs, street addresses). The caller
//     answers 400 with REJECT_MESSAGE.
//   • MASKS ordinary profanity in place ("shit" → "s***") and stores the masked
//     text. Common evasions are caught: leetspeak (sh1t, $h!t), stretched
//     letters (shiiiit), spaced or punctuated letters (s h i t, f.u.c.k),
//     symbols standing in for letters (f*ck, f#ck) and zero-width characters.
//   • Leaves everything else alone. Matching is WHOLE-WORD on the original
//     text's own word boundaries, so "Scunthorpe", "Essex", "class", "assassin",
//     "shiitake", "Dick Durbin" and "cocktail" are never touched. Political
//     speech is never filtered by party, politician or opinion: words like
//     "assassination" in a news sentence pass, and only a threat aimed at a
//     person ("assassinate you") is refused.
//
// The browser mirror (ugc-safety.js) gives early feedback only. This module is
// the authority.

export const REJECT_MESSAGE =
  "Keep it civil: posts can't include threats, slurs, or personal info.";

// ── Normalisation ────────────────────────────────────────────────────────────
// Leetspeak and look-alike substitutions, applied per character.
const LEET = {
  "0": "o", "1": "i", "!": "i", "|": "i", "3": "e", "4": "a", "@": "a",
  "5": "s", "$": "s", "7": "t", "+": "t", "8": "b", "9": "g",
};
// Symbols that may stand in for ANY letter inside a word (f*ck, f#ck).
const WILDCARDS = new Set(["*", "#"]);
const ZERO_WIDTH = /[\u200B-\u200F\u2060\uFEFF\u00AD]/g;

function foldChar(ch) {
  const c = ch.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (LEET[c]) return LEET[c];
  return c;
}

// Collapse runs of the same letter: "shiiiit" → "shit", "ass" → "as".
function squeeze(s) {
  return s.replace(/(.)\1+/g, "$1");
}

// ── Word lists ───────────────────────────────────────────────────────────────
// Ordinary profanity: masked, never rejected. Inflections are listed explicitly
// rather than matched by prefix, which is what keeps "Scunthorpe" safe.
const PROFANITY = [
  "fuck", "fucks", "fucked", "fucker", "fuckers", "fuckin", "fucking", "fuckface", "fuckhead",
  "motherfuck", "motherfucker", "motherfuckers", "motherfucking", "clusterfuck",
  "shit", "shits", "shitty", "shitting", "bullshit", "shithead", "shitheads", "dipshit", "shitshow",
  "bitch", "bitches", "bitchy", "bitching",
  "asshole", "assholes", "jackass", "dumbass", "dumbasses", "smartass", "kiss my ass",
  "bastard", "bastards", "dickhead", "dickheads",
  "crap", "crappy", "piss", "pissed", "pissing", "prick", "pricks", "wanker", "wankers",
  "twat", "twats", "bollocks", "douche", "douchebag", "douchebags", "slut", "sluts", "whore", "whores",
  "goddamn", "goddammit", "dammit",
];
// Multi-word profanity is matched as a phrase.
const PROFANITY_PHRASES = PROFANITY.filter((w) => w.includes(" "));
const PROFANITY_WORDS = PROFANITY.filter((w) => !w.includes(" "));

// Slurs and hate speech: rejected. Matched as whole words (plus plural).
const SLURS = [
  "nigger", "niggers", "nigga", "niggas", "niggaz", "faggot", "faggots", 
  "kike", "kikes", "spic", "spics", "wetback", "wetbacks", "chink", "chinks", "gook", "gooks",
  "towelhead", "towelheads", "raghead", "ragheads", "beaner", "beaners", "tranny", "trannies",
  "retard", "retards", "retarded", "coon", "coons", "jigaboo", "porch monkey", "zipperhead",
  "rag head", "sand nigger", "sand niggers",
];
const SLUR_PHRASES = SLURS.filter((w) => w.includes(" "));
const SLUR_WORDS = SLURS.filter((w) => !w.includes(" "));

// Hate phrases: rejected.
const HATE_PHRASES = [
  /\b(?:gas|kill|exterminate|deport)\s+(?:all\s+)?(?:the\s+)?(?:jews|muslims|blacks|mexicans|immigrants|gays|trans\s+people)\b/,
  /\b(?:white|aryan)\s+power\b/,
  /\bheil\s+hitler\b/,
  /\b(?:death|hang)\s+(?:to|all)\s+(?:the\s+)?(?:jews|muslims|blacks|gays)\b/,
];

// Threats of violence aimed at a person: rejected. Each needs a target pronoun
// or "your <person>" so news talk ("the assassination of Lincoln", "threats to
// kill the bill") is not caught.
const PERSON = "(?:you|u|ya|yourself)";
const ANYONE = "(?:you|u|ya|him|her|them|yourself|himself|herself|themselves|your\\s+(?:family|kids|children|wife|husband|mom|mother|dad|father|daughter|son))";
const VIOLENT = "(?:kill|murder|shoot|stab|slaughter|behead|lynch|hang|rape|assassinate|execute|strangle|bomb)";
const THREATS = [
  // Violence aimed at the reader ("kill you", "we will shoot u").
  new RegExp("\\b" + VIOLENT + "\\s+" + PERSON + "\\b"),
  // First-person intent against anyone ("I'm going to kill him").
  new RegExp("\\b(?:i|we|im|i'm|we'll|i'll|gonna)\\s+(?:will\\s+|am\\s+going\\s+to\\s+|going\\s+to\\s+)?" + VIOLENT + "\\s+" + ANYONE + "\\b"),
  /\b(?:kill|hang)\s+yourself\b/,
  /\bkys\b/,
  new RegExp("\\b" + PERSON + "\\s+(?:should|will|deserve\\s+to|gonna|need\\s+to|ought\\s+to)\\s+(?:die|be\\s+killed|be\\s+shot|be\\s+hanged|be\\s+lynched|be\\s+murdered)\\b"),
  new RegExp("\\b(?:i|we)(?:'ll|\\s+will|'m\\s+going\\s+to|\\s+am\\s+going\\s+to|\\s+gonna)\\s+(?:find|hunt)\\s+" + ANYONE + "\\s+down\\b"),
  /\bi(?:'ll|\s+will)\s+(?:find|come\s+to)\s+where\s+you\s+live\b/,
  /\b(?:beat|kick)\s+(?:the\s+)?(?:shit|crap)\s+out\s+of\s+(?:you|u|him|her|them)\b/,
  /\b(?:put\s+a\s+bullet\s+in|slit\s+the\s+throat\s+of)\s+(?:you|your)/,
];

// Doxxing patterns: rejected.
const DOXX = [
  // US phone numbers, with or without separators: 801-555-0142, (801) 555 0142, 8015550142
  /(?:^|[^\d])(?:\+?1[\s.-]?)?(?:\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}|\d{3}[\s.-]\d{3}[\s.-]?\d{4}|\d{3}[\s.-]\d{3}[\s.-]\d{4})(?!\d)/,
  // E-mail addresses
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
  // Social Security numbers
  /\b\d{3}-\d{2}-\d{4}\b/,
  // Street addresses: "1234 West Main Street", "55 Elm Ave"
  /\b\d{1,6}\s+(?:[nsew]\.?\s+|(?:north|south|east|west)\s+)?(?:[a-z0-9'.]+\s+){1,4}(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|circle|cir|way|place|pl|terrace|parkway|pkwy|highway|hwy)\b\.?(?=\s|,|$|\d)/i,
  // "lives at", "home address is", "her address:"
  /\b(?:lives\s+at|home\s+address(?:\s+is)?|his\s+address(?:\s+is)?|her\s+address(?:\s+is)?|their\s+address(?:\s+is)?)\s*[:\-]?\s*\d/i,
];

// ── Tokenising ───────────────────────────────────────────────────────────────
// A token is a run of letters, digits and the symbols that can stand in for
// letters. Everything else (spaces, punctuation) separates tokens. Positions in
// the ORIGINAL string are kept so masking edits the text the member typed.
const TOKEN_CHAR = /[\p{L}\p{N}!|$@+*#]/u;

function tokenize(text) {
  const chars = Array.from(text);
  const tokens = [];
  let cur = null;
  let idx = 0;
  for (const ch of chars) {
    const len = ch.length;
    if (TOKEN_CHAR.test(ch) || /\p{M}/u.test(ch)) {
      if (!cur) cur = { start: idx, end: idx + len, raw: "" };
      cur.raw += ch;
      cur.end = idx + len;
    } else if (cur) {
      tokens.push(cur);
      cur = null;
    }
    idx += len;
  }
  if (cur) tokens.push(cur);
  return { chars, tokens };
}

// Normalised letter form of a token, wildcards kept as "*".
function tokenForm(raw) {
  let out = "";
  for (const ch of raw.replace(ZERO_WIDTH, "")) {
    if (WILDCARDS.has(ch)) { out += "*"; continue; }
    const f = foldChar(ch);
    if (/[a-z]/.test(f)) out += f;
    else if (/[0-9]/.test(ch)) out += ch; // unmapped digit stays, cannot match a letter word
  }
  return out;
}

function wildcardMatch(form, word) {
  if (form.length !== word.length) return false;
  for (let i = 0; i < word.length; i++) {
    if (form[i] !== "*" && form[i] !== word[i]) return false;
  }
  return true;
}

// Does a normalised form equal a listed word, allowing stretched letters?
function formMatches(form, word) {
  if (!form) return false;
  if (form === word) return true;
  if (squeeze(form) === squeeze(word)) return true;
  if (form.includes("*")) {
    if (wildcardMatch(form, word)) return true;
    // stretched + wildcard: compare squeezed forms only when lengths allow
    const sf = squeeze(form.replace(/\*+/g, "*"));
    const sw = squeeze(word);
    if (sf.includes("*") && wildcardMatch(sf, sw)) return true;
  }
  return false;
}

function inList(form, list) {
  for (const w of list) if (formMatches(form, w)) return true;
  return false;
}

// Spaced-out evasions: a run of 3+ single-letter tokens separated by single
// spaces or single punctuation marks ("s h i t", "f.u.c.k", "f-u-c-k").
function spacedRuns(text, tokens) {
  const runs = [];
  let i = 0;
  while (i < tokens.length) {
    const forms = [tokenForm(tokens[i].raw)];
    if (forms[0].length !== 1) { i++; continue; }
    let j = i;
    while (j + 1 < tokens.length) {
      const gap = text.slice(tokens[j].end, tokens[j + 1].start);
      const next = tokenForm(tokens[j + 1].raw);
      if (next.length !== 1 || !/^[\s.\-_*·•]{1,2}$/.test(gap)) break;
      forms.push(next);
      j++;
    }
    if (j - i + 1 >= 3) runs.push({ start: tokens[i].start, end: tokens[j].end, form: forms.join("") });
    i = j + 1;
  }
  return runs;
}

// Phrase checks run on a normalised, space-separated version of the text.
function phraseText(text) {
  const clean = String(text).replace(ZERO_WIDTH, "");
  let out = "";
  for (const ch of clean) {
    const f = foldChar(ch);
    if (/[a-z0-9']/.test(f)) out += f;
    else if (WILDCARDS.has(ch)) out += ch;
    else out += " ";
  }
  return out.replace(/\s+/g, " ").trim();
}

function maskSpan(chars, start, end) {
  const span = chars.slice(start, end);
  const first = span[0] || "";
  return first + "*".repeat(Math.max(1, span.length - 1));
}

/**
 * Check one piece of member-written text.
 * Returns { ok, action: "allow"|"mask"|"reject", text, reason }.
 *   reject → ok false, reason "threat" | "hate" | "doxxing"
 *   mask   → ok true, text is the masked version
 */
export function checkContent(input) {
  const original = typeof input === "string" ? input : "";
  if (!original.trim()) return { ok: true, action: "allow", text: original, reason: null };

  // Doxxing is checked on the raw text (digits and @ matter here).
  const rawNoZero = original.replace(ZERO_WIDTH, "");
  for (const re of DOXX) {
    if (re.test(rawNoZero)) return { ok: false, action: "reject", text: original, reason: "doxxing" };
  }

  const phrase = phraseText(original);
  const squeezedPhrase = phrase.split(" ").map(squeeze).join(" ");
  for (const re of THREATS) {
    if (re.test(phrase) || re.test(squeezedPhrase)) return { ok: false, action: "reject", text: original, reason: "threat" };
  }
  for (const re of HATE_PHRASES) {
    if (re.test(phrase) || re.test(squeezedPhrase)) return { ok: false, action: "reject", text: original, reason: "hate" };
  }
  for (const p of SLUR_PHRASES) {
    if ((" " + phrase + " ").includes(" " + p + " ")) return { ok: false, action: "reject", text: original, reason: "hate" };
  }

  const { chars, tokens } = tokenize(original);
  const spans = []; // {start, end, kind}
  for (const t of tokens) {
    const form = tokenForm(t.raw);
    if (!form) continue;
    if (inList(form, SLUR_WORDS)) return { ok: false, action: "reject", text: original, reason: "hate" };
    if (inList(form, PROFANITY_WORDS)) spans.push({ start: t.start, end: t.end });
  }
  for (const run of spacedRuns(original, tokens)) {
    if (inList(run.form, SLUR_WORDS)) return { ok: false, action: "reject", text: original, reason: "hate" };
    if (inList(run.form, PROFANITY_WORDS)) spans.push({ start: run.start, end: run.end });
    for (const p of SLUR_PHRASES) if (run.form === p.replace(/\s+/g, "")) return { ok: false, action: "reject", text: original, reason: "hate" };
  }
  // Multi-word profanity ("kiss my ass"): mask the whole phrase.
  for (const p of PROFANITY_PHRASES) {
    const words = p.split(" ");
    for (let i = 0; i + words.length <= tokens.length; i++) {
      if (words.every((w, k) => formMatches(tokenForm(tokens[i + k].raw), w))) {
        spans.push({ start: tokens[i].start, end: tokens[i + words.length - 1].end });
      }
    }
  }

  if (!spans.length) return { ok: true, action: "allow", text: original, reason: null };
  spans.sort((a, b) => a.start - b.start);
  let out = "";
  let pos = 0;
  for (const s of spans) {
    if (s.start < pos) continue;
    out += chars.slice(pos, s.start).join("");
    out += maskSpan(chars, s.start, s.end);
    pos = s.end;
  }
  out += chars.slice(pos).join("");
  return { ok: true, action: "mask", text: out, reason: "profanity" };
}

/**
 * Check several fields of one submission together. Rejects if ANY field is
 * rejected; otherwise returns the fields with profanity masked.
 */
export function filterFields(fields) {
  const out = {};
  let masked = false;
  for (const [k, v] of Object.entries(fields || {})) {
    if (typeof v !== "string" || !v) { out[k] = v; continue; }
    const r = checkContent(v);
    if (!r.ok) return { ok: false, reason: r.reason, message: REJECT_MESSAGE, field: k };
    if (r.action === "mask") masked = true;
    out[k] = r.text;
  }
  return { ok: true, fields: out, masked };
}
