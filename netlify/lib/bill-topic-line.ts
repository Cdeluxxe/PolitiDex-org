// ─────────────────────────────────────────────────────────────────────────────
// bill-topic-line.ts — ONE PLAIN LINE UNDER EACH TOPIC A BILL IS MAPPED TO.
//
// DISPLAY ONLY. The line is what THIS BILL does on that topic, taken word for
// word from a ledger provision's plain text (db/bill-standard/ provisions[].plain,
// keyed by issue, in the ledger's order). Only a sentence that describes a
// concrete change is used — shortens, requires, bars, funds, repeals, sets,
// extends, exempts, and similar verbs acting on a provision. Findings
// ("States that NEPA is…"), topic definitions, scope sentences, chip text and
// issue labels are never used. If a provision's plain is topic-ish, its title is
// tried, then the next provision for that issue. Every distinct concrete line
// for a topic is kept (identical ones are dropped); the page shows them as
// bullets under one row. A topic with no concrete sentence gets NO line —
// never a topic summary, and never a guess.
//
// Lines are kept in full — the page clamps a closed preview to two lines and
// expands on a tap, rather than cutting the sentence with an ellipsis.
// Bracketed section numbers ("(1302)", "(Sec. 2107)") are stripped so they do
// not clutter it. The mapped row's rationale is a FALLBACK only when no
// concrete plain or title is on file, and only when it does not judge
// ("cut against", "undermine", "helps", "hurts") and is itself a concrete
// change, not a definition.
//
// bill-detail.js (the in-page panel) carries the same rules as plain JS;
// scripts/test-bill-history-rolls.mjs runs both over every ledger provision
// and fails on any difference, and asserts that no line equals or substantially
// overlaps the issue's DEFS, scope or chip text. uniqueTopicItems collapses
// split mapping rows so a topic is listed once.
// ─────────────────────────────────────────────────────────────────────────────

export const TOPIC_LINE_MAX = 150;

const ABBREV_TAIL = /(?:^|[\s(\[]|\.)(?:[A-Za-z]|Sec|Secs|No|Nos|Art|Res|Amdt|Amdts|Div|Doc|Ch|Pt|Cl|Stat|Pub|Cong|Rep|Reps|Sen|Sens|Fed|Reg|Regs|Cir|Ed|Dept|Govt|Comm|Subpt|vol|pp|al|etc|approx|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Mr|Mrs|Ms|Dr|St)$/;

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

const SKIP_START = /^\s*(?:chip|scope|precedent|split row|contested|read as|note|secondary|primary|internal|advanced\s*=|supporters|the key'?s)\b/i;
const SKIP_ANY = /\bsee claims?\b|\byea_\w+|\b[a-z]{3,}_[a-z][a-z_]*\b|\b(?:this|the|that) (?:row|key|chip|axis)\b|\brows? (?:above|below)\b|\bscope\b|\bweight/i;
const XREF_PAREN = /\s*\((?:see|cf\.?)\s[^)]*\)/gi;
const SECTION_PAREN = /\s*\(\s*(?:secs?\.?\s*)?\d{2,5}(?:\s*[-–—]\s*\d{2,5})?(?:\s*(?:,|;|\/|and|or|&)\s*(?:secs?\.?\s*)?\d{2,5}(?:\s*[-–—]\s*\d{2,5})?)*(?:,?\s*(?:and\s+)?(?:secs?\.?\s*)?\d{2,5})*(?:,?\s*(?:in the substitute|substitute only))?\.?\s*\)/gi;
const JUDGING = /\b(?:cut against|cuts against|cutting against|undermine[sd]?|undermining|helps|helping|hurts?|hurting|harms?|harming|weakens?|weakening|threatens?|threatening|rolls back|runs against|runs with)\b/i;

// Findings and definitional openers: these describe a topic or restate existing
// law, not a change the bill makes.
const TOPICISH_OPEN = /^(?:who\b|whether\b|what (?:a|the)\b|how (?:long|much)\b|a middle-ground\b|making lower\b|preparing for\b|public investment in\b|government-to-government\b|keep public lands\b|(?:states|declares|finds|provides|clarifies|confirms|reaffirms) that\b)/i;

// A concrete change the bill makes. Matched at the start of the sentence,
// after an optional "The bill" / "Sec. 2107" lead-in, so "States that NEPA sets
// a procedure" (whose first verb is "States") is not treated as a "sets".
const LEAD_IN = /^(?:the bill |this (?:act|measure|section) |sec(?:tion)?\.?\s*[\d.]+\s+|in the substitute,?\s+)/i;
const ACTION_VERB = /^(?:shorten(?:s|ed)?|require(?:s|d)?|bars?|barred|fund(?:s|ed)?|repeal(?:s|ed)?|sets?|set|extend(?:s|ed)?|exempt(?:s|ed)?|lets?|let|create(?:s|d)?|authorize(?:s|d)?|authorise(?:s|d)?|limit(?:s|ed)?|cuts?|cut|replace(?:s|d)?|treat(?:s|ed)?|redefine(?:s|d)?|narrow(?:s|ed)?|direct(?:s|ed)?|prohibit(?:s|ed)?|amend(?:s|ed)?|adds?|added|remove(?:s|d)?|waive(?:s|d)?|assign(?:s|ed)?|grant(?:s|ed)?|appropriate(?:s|d)?|establish(?:es|ed)?|impose(?:s|d)?|caps?|capped|raise(?:s|d)?|lower(?:s|ed)?|increase(?:s|d)?|reduce(?:s|d)?|transfer(?:s|ed)?|terminate(?:s|d)?|sunsets?|strike(?:s|d)?|insert(?:s|ed)?|revise(?:s|d)?|expand(?:s|ed)?|widen(?:s|ed)?|tighten(?:s|ed)?|accelerate(?:s|d)?|delay(?:s|ed)?|block(?:s|ed)?|bans?|banned|forbid(?:s|den)?|allow(?:s|ed)?|makes?|made|keep(?:s)?|kept|drop(?:s|ped)?|open(?:s|ed)?|close(?:s|d)?|move(?:s|d)?|build(?:s|ed)?|ends?|ended|stop(?:s|ped)?|rename(?:s|d)?|consolidate(?:s|d)?|merge(?:s|d)?|shift(?:s|ed)?|gives?|gave|takes?|took|withhold(?:s)?|withheld|den(?:y|ies|ied)|enable(?:s|d)?|eased|loosened|eliminated|phased|reauthorized|funded|created|has|have|had|changes?|changed|excludes?|excluded)\b/i;

export function isJudging(raw: unknown): boolean {
  return JUDGING.test(String(raw == null ? "" : raw));
}

export function tidyLine(raw: unknown, max = 0): string {
  let t = String(raw == null ? "" : raw).replace(/\s+/g, " ").replace(XREF_PAREN, "").replace(SECTION_PAREN, "").replace(/\s+/g, " ").replace(/\s+([.,;:])/g, "$1").trim();
  if (!t) return "";
  if (!max || t.length <= max) return t;
  const cut = t.slice(0, max).replace(/\s+\S*$/, "").replace(/[\s,;:(\-–—]+$/, "");
  return cut ? cut + "…" : "";
}

function fold(s: string): string {
  return String(s || "")
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d]/g, "'")
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function words(s: string): string[] {
  return fold(s).split(" ").filter((w) => w.length >= 4);
}

// True when `line` is the same idea as a definition, scope note or chip: equal
// after normalizing, one contains the other (when the shorter is long enough
// to be a real phrase), or most of their significant words are shared.
export function overlapsIssueCopy(line: unknown, copy: unknown): boolean {
  const a = fold(String(line == null ? "" : line));
  const b = fold(String(copy == null ? "" : copy));
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 40 && b.length >= 40 && (a.includes(b) || b.includes(a))) return true;
  const wa = words(a), wb = words(b);
  if (wa.length < 5 || wb.length < 5) return false;
  const sb = new Set(wb);
  const inter = wa.filter((w) => sb.has(w)).length;
  const union = new Set(wa.concat(wb)).size;
  return union > 0 && inter / Math.min(wa.length, wb.length) >= 0.7 && inter / union >= 0.5;
}

export function isConcreteChange(raw: unknown): boolean {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  if (!t) return false;
  const lead = t.replace(LEAD_IN, "").replace(/^(?:permanently|temporarily|also|then)\s+/i, "");
  if (TOPICISH_OPEN.test(lead)) return false;
  if (ACTION_VERB.test(lead)) return true;
  const may = lead.replace(/^.+?\b(?:may not|shall not|must not)\s+/i, "");
  return may !== lead && ACTION_VERB.test(may);
}

export function isTopicish(raw: unknown, forbidden: unknown[] = []): boolean {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  if (!t) return true;
  if (SKIP_START.test(t) || SKIP_ANY.test(t)) return true;
  if (TOPICISH_OPEN.test(t.replace(LEAD_IN, ""))) return true;
  for (const f of forbidden) if (overlapsIssueCopy(t, f)) return true;
  return false;
}

function usableSentence(raw: unknown, opts: { allowJudging: boolean }): string {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").replace(XREF_PAREN, "").trim();
  if (!t) return "";
  const sentence = splitSentences(t).find((s) => !SKIP_START.test(s) && !SKIP_ANY.test(s) && (opts.allowJudging || !JUDGING.test(s)));
  if (!sentence) return "";
  return tidyLine(sentence);
}

function accept(raw: unknown, opts: { allowJudging: boolean; forbidden: unknown[] }): string {
  const line = usableSentence(raw, { allowJudging: opts.allowJudging });
  if (!line) return "";
  if (!isConcreteChange(line) || isTopicish(line, opts.forbidden)) return "";
  return line;
}

export type TopicLineOpts = { titles?: unknown[]; forbidden?: unknown[]; max?: number };

// EVERY DISTINCT CONCRETE LINE FOR A TOPIC, in ledger order. Identical lines
// (after normalizing) are dropped. A topic-ish plain falls through to that
// provision's title, then the next provision. `rationale` is used only when
// nothing concrete is on file.
export function topicLinesFrom(plains: unknown, rationale?: unknown, maxOrOpts?: number | TopicLineOpts): string[] {
  const opts: TopicLineOpts = typeof maxOrOpts === "number" ? { max: maxOrOpts } : (maxOrOpts || {});
  const forbidden = opts.forbidden || [];
  const max = opts.max || 0;
  const list = Array.isArray(plains) ? plains : plains == null || plains === "" ? [] : [plains];
  const titles = Array.isArray(opts.titles) ? opts.titles : [];
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (line: string) => {
    const t = max ? tidyLine(line, max) : line;
    const f = fold(t);
    if (!t || !f || seen.has(f)) return;
    seen.add(f);
    out.push(t);
  };
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    const plain = x && typeof x === "object" ? String((x as { plain?: string; p?: string }).plain || (x as { p?: string }).p || "") : x;
    const title = x && typeof x === "object"
      ? String((x as { title?: string; t?: string; label?: string }).title || (x as { t?: string }).t || (x as { label?: string }).label || "")
      : (titles[i] == null ? "" : titles[i]);
    const fromPlain = accept(plain, { allowJudging: true, forbidden });
    if (fromPlain) { push(fromPlain); continue; }
    const fromTitle = accept(title, { allowJudging: true, forbidden });
    if (fromTitle) push(fromTitle);
  }
  if (!out.length) {
    const fb = accept(rationale, { allowJudging: false, forbidden });
    if (fb) push(fb);
  }
  return out;
}

// The first concrete line, for callers that only need one.
export function topicLineFrom(plains: unknown, rationale?: unknown, maxOrOpts?: number | TopicLineOpts): string {
  return topicLinesFrom(plains, rationale, maxOrOpts)[0] || "";
}

// Split mapping rows share an issue key; the topic list shows one row per key,
// keeping the first item in the already-ordered list.
export function uniqueTopicItems<T extends { issueKey?: string; key?: string }>(list: T[] | null | undefined): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const it of list || []) {
    const k = String((it && (it.issueKey || it.key)) || "");
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(it);
  }
  return out;
}

export function topicLine(raw: unknown, max = TOPIC_LINE_MAX): string {
  return accept(raw, { allowJudging: true, forbidden: [] }) || tidyLine(raw, max);
}
