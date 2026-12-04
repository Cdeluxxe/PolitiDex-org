// ─────────────────────────────────────────────────────────────────────────────
// bill-topic-line.ts — ONE PLAIN LINE UNDER EACH TOPIC A BILL IS MAPPED TO.
//
// DISPLAY ONLY. The line is what the bill does on that topic, taken word for
// word from the ledger's provisions[].plain (db/bill-standard/), keyed by
// issue, in the ledger's own order. The first usable plain is the line; nothing
// is composed or joined across provisions. A long line is cut on a word
// boundary with an ellipsis, at about 150 characters, and bracketed section
// numbers ("(1302)", "(Sec. 2107)") are stripped so they do not clutter it.
//
// The mapped row's rationale is a FALLBACK only: used when no plain is on file,
// and only when the sentence does not judge ("cut against", "undermine",
// "helps", "hurts", and similar). Sentences about the topic's definition or the
// curators' filing system are also passed over. A topic with no usable sentence
// gets NO line — the page never fills the gap with a guess. Nothing is scored,
// mapped or ranked here.
//
// bill-detail.js (the in-page panel) carries the same rules as plain JS, because
// the panel cannot import this file; scripts/test-bill-history-rolls.mjs runs both
// over every ledger provision and rationale in the archive and fails on any
// difference.
// ─────────────────────────────────────────────────────────────────────────────

export const TOPIC_LINE_MAX = 150;

// A stop that ends nothing: "Sec. 2107", "H.R. 2347", "42 U.S.C. 4333", "Div. A".
const ABBREV_TAIL = /(?:^|[\s(\[])(?:[A-Za-z]|Sec|Secs|No|Nos|Art|Res|Amdt|Amdts|Div|Doc|Ch|Pt|Cl|Stat|Pub|Cong|Rep|Reps|Sen|Sens|Fed|Reg|Regs|Cir|Ed|Dept|Govt|Comm|Subpt|vol|pp|al|etc|approx|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Mr|Mrs|Ms|Dr|St)$/;

export function splitSentences(s: string): string[] {
  const out: string[] = [];
  const txt = String(s || "");
  let start = 0;
  for (let i = 0; i < txt.length; i++) {
    const c = txt.charAt(i);
    if (c !== "." && c !== "!" && c !== "?") continue;
    let j = i;
    while (j + 1 < txt.length && "\"')]”’".indexOf(txt.charAt(j + 1)) !== -1) j++;
    if (!/^\s+[A-Z(“"`]/.test(txt.slice(j + 1))) continue;
    if (c === "." && ABBREV_TAIL.test(txt.slice(start, i))) continue;
    out.push(txt.slice(start, j + 1));
    start = j + 1;
  }
  if (start < txt.length) out.push(txt.slice(start));
  return out.map((t) => t.trim()).filter(Boolean);
}

// A sentence that opens with a label the curators use to talk about the topic or
// to each other, or that carries the filing system's own vocabulary.
const SKIP_START = /^\s*(?:chip|scope|precedent|split row|contested|read as|note|secondary|primary|internal|advanced\s*=|supporters|the key'?s)\b/i;
const SKIP_ANY = /\bsee claims?\b|\byea_\w+|\b[a-z]{3,}_[a-z][a-z_]*\b|\b(?:this|the|that) (?:row|key|chip|axis)\b|\brows? (?:above|below)\b|\bscope\b|\bweight/i;
const XREF_PAREN = /\s*\((?:see|cf\.?)\s[^)]*\)/gi;
// Bracketed section numbers that clutter a one-line summary: (1302), (Sec. 2107),
// (1106, 1205, and 1134 in the substitute). Left alone: (FY2027-2031),
// (including Tribal cultural burning).
const SECTION_PAREN = /\s*\(\s*(?:secs?\.?\s*)?\d{2,5}(?:\s*[-–—]\s*\d{2,5})?(?:\s*(?:,|;|\/|and|or|&)\s*(?:secs?\.?\s*)?\d{2,5}(?:\s*[-–—]\s*\d{2,5})?)*(?:,?\s*(?:and\s+)?(?:secs?\.?\s*)?\d{2,5})*(?:,?\s*(?:in the substitute|substitute only))?\.?\s*\)/gi;
// Evaluative wording: a rationale that judges is not a fallback. Plains are the
// ledger's own "what the bill does" text and are not filtered on this list
// (they do not use these phrases).
const JUDGING = /\b(?:cut against|cuts against|cutting against|undermine[sd]?|undermining|helps|helping|hurts?|hurting|harms?|harming|weakens?|weakening|threatens?|threatening|rolls back|runs against|runs with)\b/i;

export function isJudging(raw: unknown): boolean {
  return JUDGING.test(String(raw == null ? "" : raw));
}

export function tidyLine(raw: unknown, max = TOPIC_LINE_MAX): string {
  let t = String(raw == null ? "" : raw).replace(/\s+/g, " ").replace(XREF_PAREN, "").replace(SECTION_PAREN, "").replace(/\s+/g, " ").replace(/\s+([.,;:])/g, "$1").trim();
  if (!t) return "";
  if (t.length <= max) return t;
  const cut = t.slice(0, max).replace(/\s+\S*$/, "").replace(/[\s,;:(\-–—]+$/, "");
  return cut ? cut + "…" : "";
}

function usableSentence(raw: unknown, opts: { allowJudging: boolean }): string {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").replace(XREF_PAREN, "").trim();
  if (!t) return "";
  const sentence = splitSentences(t).find((s) => !SKIP_START.test(s) && !SKIP_ANY.test(s) && (opts.allowJudging || !JUDGING.test(s)));
  if (!sentence) return "";
  return tidyLine(sentence);
}

// A single string's first usable sentence, tidied. Prefer topicLineFrom when
// plains and a rationale are both on hand.
export function topicLine(raw: unknown, max = TOPIC_LINE_MAX): string {
  return usableSentence(raw, { allowJudging: true }) || tidyLine(raw, max);
}

// THE LINE FOR A TOPIC. `plains` is the ledger's provisions[].plain for that
// issue, in ledger order. The first that tidies to a line wins. `rationale` is
// used only when every plain is empty, and only when it does not judge.
export function topicLineFrom(plains: unknown, rationale?: unknown, max = TOPIC_LINE_MAX): string {
  const list = Array.isArray(plains) ? plains : plains == null || plains === "" ? [] : [plains];
  for (const p of list) {
    const line = usableSentence(p, { allowJudging: true });
    if (line) return line;
  }
  return usableSentence(rationale, { allowJudging: false });
}
