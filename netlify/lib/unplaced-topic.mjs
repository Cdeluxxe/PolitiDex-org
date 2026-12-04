// ─────────────────────────────────────────────────────────────────────────────
// unplaced-topic.mjs — "this page takes a position on something no issue key covers"
// ─────────────────────────────────────────────────────────────────────────────
// LOG-ONLY. The stance scorer can only read a topic that already has a key and a
// word list, so a politician talking about a topic with NO key is never seen by
// anything (the old "New keys" admin filter compared the key list with itself and
// could not fill). This module is the missing input: it reads a page the crawler
// already fetched and names the position-taking sentences that NO key's mention
// vocabulary touches, with a SUGGESTED key name, family and parent for a human.
//
// It is pure: it is handed the page, the sentences and the vocabulary, it returns
// plain objects, and its only import is the static key → family table
// (db/issue-core-categories.json, read-only data, no store), so stance-score-core
// can call it without a cycle and without importing anything from db/ itself. Nothing here is read by the scorer, the Evidence Locker, a stance store,
// the promotion step or any score. The only consumer is a log line
// ("stance-score: unplaced {…}") that raw-ingest-suggestions folds into the admin
// "New keys" list. A suggestion is a prompt for a person, never a stance.
//
//   detectUnplaced(raw, { sentences, mentionRes, vocab, categoryOf, keys })
//     → [{ suggested_key, family, family_basis, nearest_key, parent, sentences, cue, sample }]
//
// WHAT COUNTS. A sentence in the speaker's own voice ("I/we support / oppose /
// fight for / introduced …") whose object is a noun phrase, where neither the
// sentence nor the phrase matches any key's mention words. A bill name (… Act /
// Bill / Resolution) is not a topic and is skipped. A phrase must repeat on the
// page (2+ sentences) unless the verb is a strong act (introduced, sponsored,
// voted for / against). At most MAX_PER_PAGE per page.
//
// SUGGESTION. The key name is the phrase's last content words, snake_case. The
// nearest existing key is the one whose label / position / mention words share the
// most words with the phrase; the family is that key's family (else the page
// topic's family); the nearest key is named only on a clear match (2+ shared words, or the label's own word), and the parent only on 2+ shared words. All of it
// is a hint; the written rules for accepting one are in ISSUE_KEYS.md.

import coreCategories from "../../db/issue-core-categories.json" with { type: "json" };

export const UNPLACED_VERSION = "unplaced-v1";
export const MAX_PER_PAGE = 2;
export const MAX_SENTENCES = 400;

const STOP = new Set(("a an the and or but nor of to for in on at by with from into onto over under about against as is are was were be been being this that these those it its " +
  "our your their his her my we us you i me they them who whom which what when where while than then so such not no yes all any each every both more most less least much many " +
  "some other another own same very just also still even only ever never always every one two three four five new old good great strong real true full open free " +
  "make makes made making help helps get gets keep keeps work works working fight fights fighting stand stands support supports oppose opposes introduce introduced " +
  "will would should must can could may might have has had do does did").split(/\s+/));
// Objects that are not a topic by themselves ("I support this", "our families").
const GENERIC = new Set(("america american americans country nation nations people person persons family families community communities citizen citizens voter voters " +
  "bill bills law laws legislation measure measures policy policies effort efforts plan plans way ways thing things idea ideas change changes reform reforms " +
  "president administration congress senate house government state states district constituent constituents everyone anyone someone folks men women " +
  "freedom liberty justice future today tomorrow years year time day need needs best right rights fair fairness progress solutions solution results result").split(/\s+/));
const LEAD_VERB = /^(?:end|ending|ban|banning|expand|expanding|protect|protecting|require|requiring|stop|stopping|cut|cutting|fund|funding|repeal|repealing|reform|reforming|create|creating|pass|passing|restore|restoring|raise|raising|lower|lowering|build|building|strengthen|strengthening|defend|defending|preserve|preserving|reduce|reducing|increase|increasing|eliminate|eliminating|improve|improving|ensure|ensuring|guarantee|guaranteeing|legalize|legalizing)\s+/i;

// The speaker's own position verb, then its object. The object stops at a
// clause break. Strong verbs (an act, not a feeling) may stand on one sentence.
const CUE = /\b(?:I|we)(?:[’']ve|[’']ll| have| will| must| should| am| are| do| did)?\s+(?:strongly |proudly |firmly |always |fully |wholeheartedly |also |again |keep |continue to |will continue to )*(?<verb>support(?:ed|s)?|oppos(?:e|ed|es|ing)|introduced|sponsored|co-?sponsored|fight(?:ing)? (?:for|to end|to ban|to stop|against)|fought (?:for|against)|voted (?:for|against)|work(?:ing)? to (?:end|ban|stop|expand|protect|require|pass|repeal|reform)|stand(?:ing)? (?:for|against)|champion(?:ed)?|believe in|want to (?:end|ban|expand|protect|require|stop|repeal))\s+(?<obj>[^.;:!?\n]{3,90})/i;
const STRONG = /^(?:introduced|sponsored|co-?sponsored|voted)/i;

const words = (s) => String(s || "").toLowerCase().replace(/[^a-z\s'-]/g, " ").split(/\s+/).map((w) => w.replace(/^['-]+|['-]+$/g, "")).filter(Boolean);
const stem = (w) => (w.length > 4 && /[^s]s$/.test(w) ? (/ies$/.test(w) ? w.replace(/ies$/, "y") : w.slice(0, -1)) : w);
const content = (s) => words(s).map(stem).filter((w) => w.length >= 3 && !STOP.has(w) && !GENERIC.has(w));

/** The noun phrase a sentence's position verb points at → { tokens, verb } or null. */
export function objectOf(sentence) {
  const m = CUE.exec(sentence);
  if (!m) return null;
  let obj = m.groups.obj.split(/\s+(?:and|but|because|so that|which|that would|that will|while|if|when|in|on|at|across|throughout|by|under|during|from)\s+|,/i)[0].trim();
  obj = obj.replace(/^(?:to|that|for|against|the|a|an|our|my|their|all|any)\s+/i, "");
  obj = obj.replace(/^(?:legislation|a bill|bills|a resolution|efforts?|measures?|laws?)\s+(?:to|that|for)\s+/i, "");
  obj = obj.replace(LEAD_VERB, "").replace(/^(?:the|a|an|our|my|their|all|any)\s+/i, "");
  if (/\b(?:act|bill|resolution|amendment)\b\s*$/i.test(obj)) return null; // a bill name is not a topic
  const tokens = content(obj).slice(-3);
  if (!tokens.length || !tokens.some((t) => t.length >= 4)) return null;
  return { tokens, verb: m.groups.verb.toLowerCase() };
}

const prefix5 = (w) => w.slice(0, 5);

/** Nearest existing key by shared words: { key, overlap } or null. */
export function nearestKey(tokens, vocab = {}) {
  let best = null;
  const want = new Set(tokens.map(prefix5));
  for (const [key, v] of Object.entries(vocab)) {
    const bag = new Set(content(`${v?.label || ""} ${v?.pos || ""} ${String(v?.terms || "").replace(/[\\^$|?*+()[\]{}]|\\b/g, " ")}`).map(prefix5));
    let n = 0;
    for (const w of want) if (bag.has(w)) n++;
    if (n && (!best || n > best.overlap)) best = { key, overlap: n, label: v?.label || "" };
  }
  return best;
}

/**
 * Position-taking sentences no key covers, as suggestions. Never throws on odd
 * input (returns []); never touches `raw`.
 */
export function detectUnplaced(raw, { sentences = [], mentionRes = [], vocab = {}, categoryOf = coreCategories.categoryOf, keys = [] } = {}) {
  const known = new Set([...keys, ...Object.keys(categoryOf)]);
  const found = new Map();
  const list = sentences.length > MAX_SENTENCES ? sentences.slice(0, MAX_SENTENCES) : sentences;
  for (const s of list) {
    const text = String(s || "");
    if (text.length < 25 || text.length > 500 || /\?\s*["”’]?\s*$/.test(text)) continue;
    const o = objectOf(text);
    if (!o) continue;
    if (mentionRes.some((re) => re.test(text))) continue; // a key's words are in this sentence: it is placed
    const name = o.tokens.join("_");
    if (known.has(name) || o.tokens.some((t) => known.has(t))) continue;
    const f = found.get(name) || { tokens: o.tokens, count: 0, strong: false, verb: o.verb, sample: text.replace(/\s+/g, " ").slice(0, 200) };
    f.count++;
    if (STRONG.test(o.verb)) f.strong = true;
    found.set(name, f);
  }
  const out = [];
  for (const [name, f] of found) {
    if (f.count < 2 && !f.strong) continue;
    const near = nearestKey(f.tokens, vocab);
    const pageFamily = categoryOf[raw?.topic] || null;
    // One shared word is noise; a clear match is 2+ shared words, or the one word of a one-word phrase named in the key's label.
    const clear = near && (near.overlap >= 2 || (f.tokens.length === 1 && content(near.label).map(prefix5).includes(prefix5(f.tokens[0]))));
    const family = (clear && categoryOf[near.key]) || pageFamily;
    out.push({
      suggested_key: name, family: family || null, family_basis: clear && categoryOf[near.key] ? "nearest_key" : family ? "page_topic" : "none",
      nearest_key: clear ? near.key : null, parent: clear && near.overlap >= 2 ? near.key : null,
      sentences: f.count, cue: f.verb, sample: f.sample,
    });
  }
  return out.sort((a, b) => b.sentences - a.sentences || (a.suggested_key < b.suggested_key ? -1 : 1)).slice(0, MAX_PER_PAGE);
}
