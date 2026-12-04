// ─────────────────────────────────────────────────────────────────────────────
// bill-topic-line.ts — ONE PLAIN LINE UNDER EACH TOPIC A BILL IS MAPPED TO.
//
// DISPLAY ONLY. The line is the first sentence of the mapped-provision row's own
// rationale that says what the BILL does on the topic ("Sec. 2107 keeps
// data-center grid costs off other customers' rates."), word for word, cut on a
// word boundary with an ellipsis when it is long. Nothing is composed, scored,
// mapped or ranked here, and a row with no such sentence gets NO line (the page
// never fills the gap with a guess).
//
// Sentences that are about the TOPIC's definition or the curators' filing system
// rather than about the bill are passed over: "Scope: …", "Chip: …", "Precedent:
// …", "Split row: …", "Contested: see claim …", "Read as yea_opposes …", any
// sentence with a snake_case key, "the key", "this row" or "weight" in it.
//
// bill-detail.js (the in-page panel) carries the same rules as plain JS, because
// the panel cannot import this file; scripts/test-bill-history-rolls.mjs runs both
// over every ledger rationale in the archive and fails on any difference.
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

export function topicLine(raw: unknown, max = TOPIC_LINE_MAX): string {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").replace(XREF_PAREN, "").trim();
  if (!t) return "";
  const sentence = splitSentences(t).find((s) => !SKIP_START.test(s) && !SKIP_ANY.test(s));
  if (!sentence) return "";
  if (sentence.length <= max) return sentence;
  const cut = sentence.slice(0, max).replace(/\s+\S*$/, "").replace(/[\s,;:(\-–—]+$/, "");
  return cut ? cut + "…" : "";
}
