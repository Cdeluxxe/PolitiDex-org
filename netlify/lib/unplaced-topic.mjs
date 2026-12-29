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
// A suggestion must also be a real policy topic: person names (from the sentence
// or an optional roster/surname list), procedural vote words, verb- or filler-led
// leftovers, and fragments are dropped. When the sentence clearly already fits an
// existing key (for example elections, education, aviation), it is mapped there
// or dropped instead of proposing a new key. The same filter hides already-logged
// junk rows in the admin view; nothing here changes a score, a stance or the Locker.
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

// Procedural floor/vote leftover words: not a policy topic.
const PROCEDURAL = new Set(("discharge discharging discharged cloture motion motions amendment amendments unanimous consent yielding yield adjourn adjournment " +
  "quorum filibuster recommit tabling tabled germaneness enbloc en_bloc rider riders markup calendar invoking invoke proceeding proceedings " +
  "previous_question point_of_order").split(/\s+/));
// Verbs and filler words that should not lead a suggested key ("strengthen_education_system", "better_uphold").
const VERB_FILLER_LEAD = new Set(("end ending ban banning expand expanding protect protecting require requiring stop stopping cut cutting fund funding " +
  "repeal repealing reform reforming create creating pass passing restore restoring raise raising lower lowering build building strengthen strengthening " +
  "defend defending preserve preserving reduce reducing increase increasing eliminate eliminating improve improving ensure ensuring guarantee guaranteeing " +
  "legalize legalizing support supporting oppose opposing uphold upholding introduce introduced sponsor sponsored champion " +
  "better best well further also several many piece pieces version versions").split(/\s+/));
const FRAGMENT_TAILS = new Set(["version", "versions", "rider", "riders", "piece", "pieces", "text", "copy", "ones"]);
// Words that never make a topic, wherever they sit in a suggested key: dates and
// months, ordinals and counts, time words, legislative-process words, party /
// partisanship words, titles and filler from speech ("back", "together",
// "exactly"). A key holding any of them is a sentence fragment, not a topic.
const JUNK_TOKENS = new Set((
  // dates, months, time
  "january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec " +
  "monday tuesday wednesday thursday friday saturday sunday today yesterday tomorrow tonight week weeks month months year years decade decades " +
  "ago since soon yet recently recent lately later earlier now then once twice almost nearly session sessions " +
  // ordinals and counts
  "first second third fourth fifth sixth seventh eighth ninth tenth last next number numbers numerous several dozen dozens hundred hundreds thousand thousands " +
  "one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty sixty seventy eighty ninety " +
  // legislative process
  "pass passed passing passage carried vote votes voted introduction introduced introduce sponsor sponsored sponsoring cosponsor cosponsored co " +
  "package packages link links decision decisions confirmation confirmations confirm confirmed hearing hearings testimony committee committees caucus " +
  "assembly representative representatives senator senators congressman congresswoman member members colleague colleagues counterpart counterparts delegation " +
  "legislative legislature lawmaker lawmakers helped help signed enacted chamber agenda dialogue overhaul " +
  // party and partisanship
  "bipartisan nonpartisan partisan bipartisanship partisanship democrat democrats republican republicans gop dem dems " +
  // speech filler and adverbs
  "back together along after before listening listen folk aim aims exactly extremely really truly simply clearly certainly absolutely emphasize emphasized " +
  "take taking took prompt promptly hold holding promise promises coming going thing stuff lot lots kind sort way issue issues topic topics matter matters"
).split(/\s+/));
// One word alone is too broad to be a topic ("economy", "choice") unless it is
// a specific policy word. Two or more words must still hold one real noun.
const POLICY_SINGLE = new Set(("fentanyl tariff tariffs cryptocurrency crypto stablecoin deepfake deepfakes filibuster earmarks earmark " +
  "gerrymandering redistricting vaping fracking desalination wildfire wildfires drought broadband telehealth insulin daylight").split(/\s+/));
// Places alone are not topics.
const PLACE_TOKENS = new Set(("alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas " +
  "kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada hampshire jersey mexico york carolina " +
  "dakota ohio oklahoma oregon pennsylvania rhode tennessee texas utah vermont virginia washington wisconsin wyoming america usa county city town state " +
  "north south east west new").split(/\s+/));
// When these distinctive words show up, an existing key already covers the sentence.
const EXISTING_TOPIC_WORDS = {
  election: ["election_integrity", "voting_access"],
  elections: ["election_integrity", "voting_access"],
  voting: ["voting_access", "election_integrity", "ranked_choice_voting"],
  ballot: ["voting_access", "mail_voting", "election_integrity"],
  education: ["public_schools", "school_choice"],
  school: ["public_schools", "school_choice", "school_safety"],
  schools: ["public_schools", "school_choice"],
  aviation: ["infrastructure"],
  airport: ["infrastructure"],
  airports: ["infrastructure"],
  airline: ["infrastructure"],
  airlines: ["infrastructure"],
  aircraft: ["infrastructure"],
};

// The speaker's own position verb, then its object. The object stops at a
// clause break. Strong verbs (an act, not a feeling) may stand on one sentence.
const CUE = /\b(?:I|we)(?:[’']ve|[’']ll| have| will| must| should| am| are| do| did)?\s+(?:strongly |proudly |firmly |always |fully |wholeheartedly |also |again |keep |continue to |will continue to )*(?<verb>support(?:ed|s)?|oppos(?:e|ed|es|ing)|introduced|sponsored|co-?sponsored|fight(?:ing)? (?:for|to end|to ban|to stop|against)|fought (?:for|against)|voted (?:for|against)|work(?:ing)? to (?:end|ban|stop|expand|protect|require|pass|repeal|reform)|stand(?:ing)? (?:for|against)|champion(?:ed)?|believe in|want to (?:end|ban|expand|protect|require|stop|repeal))\s+(?<obj>[^.;:!?\n]{3,90})/i;
const STRONG = /^(?:introduced|sponsored|co-?sponsored|voted)/i;

const words = (s) => String(s || "").toLowerCase().replace(/[^a-z\s'-]/g, " ").split(/\s+/).map((w) => w.replace(/^['-]+|['-]+$/g, "")).filter(Boolean);
// Plural → singular. Words ending in -ss, -us (-ous) or -is are not plurals:
// "numerous", "frivolous", "dangerous", "census", "crisis" stay whole.
const stem = (w) => (w.length > 4 && /[^siu]s$/.test(w) ? (/ies$/.test(w) ? w.replace(/ies$/, "y") : w.slice(0, -1)) : w);
const content = (s) => words(s).map(stem).filter((w) => w.length >= 3 && !STOP.has(w) && !GENERIC.has(w));

/** The noun phrase a sentence's position verb points at → { tokens, verb } or null. */
export function objectOf(sentence) {
  const m = CUE.exec(sentence);
  if (!m) return null;
  let obj = m.groups.obj.split(/\s+(?:and|but|because|so that|which|that would|that will|while|if|when|in|on|at|across|throughout|by|under|during|from)\s+|,/i)[0].trim();
  obj = obj.replace(/^(?:to|that|for|against|the|a|an|our|my|their|all|any)\s+/i, "");
  // "several pieces of legislation to …", "a bill to …"
  obj = obj.replace(/^(?:(?:several|many|multiple|some)\s+)?(?:pieces?\s+of\s+)?(?:legislation|a bill|bills|the bill|a resolution|efforts?|measures?|laws?)\s+(?:to|that|for)\s+/i, "");
  obj = obj.replace(/^(?:to\s+)?(?:support|oppose|protect|uphold|defend|preserve)\s+/i, "");
  obj = obj.replace(/^(?:better|well|further|more)\s+(?:to\s+)?(?:uphold|protect|defend|support|preserve|strengthen)\s+/i, "");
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

/** Title-case person names in a sentence, including "Representative Jane Doe". */
export function properNamesIn(text) {
  const found = [];
  const add = (s) => { const t = String(s || "").replace(/\s+/g, " ").trim(); if (t && !found.includes(t)) found.push(t); };
  const src = String(text || "");
  const titled = /\b(?:Representative|Senator|Governor|President|Congressman|Congresswoman|Rep\.|Sen\.|Gov\.|Delegate)\s+([A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+){0,3})/g;
  let m;
  while ((m = titled.exec(src))) add(m[1]);
  const proper = /\b([A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+)+)\b/g;
  while ((m = proper.exec(src))) add(m[1]);
  return found;
}

const nameParts = (n) => words(n).map(stem).filter((w) => w.length >= 3);

function keyLooksLikePerson(tokens, sample, { surnames, peopleIds } = {}) {
  const key = tokens.join("_");
  if (peopleIds && (peopleIds.has?.(key) || peopleIds.includes?.(key))) return true;
  const names = properNamesIn(sample);
  const stems = new Set(tokens.map(stem));
  for (const n of names) {
    const hits = nameParts(n).filter((p) => stems.has(p) || [...stems].some((s) => s.startsWith(p) || p.startsWith(s)));
    if (hits.length >= 2) return true;
  }
  if (surnames && tokens.length >= 2) {
    const hasSurname = tokens.some((t) => surnames.has?.(t) || surnames.has?.(t[0].toUpperCase() + t.slice(1)) || surnames.has?.(stem(t)));
    const other = tokens.filter((t) => !PROCEDURAL.has(t) && !VERB_FILLER_LEAD.has(t));
    if (hasSurname && other.length >= 2 && names.length) return true;
  }
  return false;
}

/** An existing key already covers this text (map there or drop; do not propose a new key). */
export function fitsExistingKey(text, vocab = {}) {
  const raw = new Set([...content(text), ...words(text).map(stem)]);
  for (const w of raw) {
    const mapped = EXISTING_TOPIC_WORDS[w] || EXISTING_TOPIC_WORDS[stem(w)];
    if (mapped) return mapped[0];
  }
  const lower = String(text || "").toLowerCase();
  for (const [key, v] of Object.entries(vocab || {})) {
    const label = String(v?.label || "").replace(/^[^a-zA-Z]+/, "").toLowerCase();
    if (label.length >= 8 && lower.includes(label)) return key;
  }
  return null;
}

/**
 * True when `suggested_key` looks like a real policy topic a person might add.
 * Rejects person names, procedural leftovers, verb/filler-led phrases and fragments.
 * Real phrases such as "right to repair" or "AI and jobs" still pass.
 */
export function isPlausibleNewKey(details = {}, { surnames, peopleIds } = {}) {
  const key = String(details.suggested_key || details.key || "").toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{2,59}$/.test(key)) return false;
  const tokens = key.split(/[_-]+/).filter(Boolean);
  if (!tokens.length) return false;
  const sample = details.sample || "";
  if (keyLooksLikePerson(tokens, sample, { surnames, peopleIds })) return false;
  if (tokens.some((t) => PROCEDURAL.has(t))) return false;
  if (VERB_FILLER_LEAD.has(tokens[0])) return false;
  if (tokens[0] === "clean" && tokens.some((t) => FRAGMENT_TAILS.has(t))) return false;
  if (tokens.every((t) => STOP.has(t) || GENERIC.has(t) || FRAGMENT_TAILS.has(t) || VERB_FILLER_LEAD.has(t) || /^\d+$/.test(t))) return false;
  return passesQualityBar(tokens);
}

/**
 * The quality bar a suggested key must clear on its words alone: no junk word
 * anywhere (dates, counts, process, party, filler), no truncated "-ou" stem
 * (the old plural bug: "numerou", "frivolou"), not a bill-name leftover
 * ("act_thirty_ago"), not only place names, and noun-like: one word alone must
 * be a specific policy word, and a longer phrase must end on a noun-like word
 * that is not a stop, generic, filler or process word.
 */
export function passesQualityBar(tokens) {
  const ts = (tokens || []).map((t) => String(t).toLowerCase()).filter(Boolean);
  if (!ts.length) return false;
  if (ts.some((t) => JUNK_TOKENS.has(t) || /^\d/.test(t))) return false;
  if (ts.some((t) => t.length > 4 && /ou$/.test(t))) return false;
  if (ts[0] === "act" || ts[0] === "bill") return false;
  if (ts.every((t) => PLACE_TOKENS.has(t) || STOP.has(t))) return false;
  if (ts.length === 1) return POLICY_SINGLE.has(ts[0]);
  const meaningful = ts.filter((t) => t.length >= 3 && !STOP.has(t) && !GENERIC.has(t) && !VERB_FILLER_LEAD.has(t) && !PLACE_TOKENS.has(t));
  if (!meaningful.length) return false;
  const last = ts[ts.length - 1];
  if (STOP.has(last) || (last.length > 4 && /[^e]ed$/.test(last))) return false;
  return true;
}

// ── where a surviving suggestion probably belongs ───────────────────────────
// Plain-word hints for the family when no existing key shares a clear word.
const FAMILY_HINT_WORDS = {
  healthcare: "hiv aids vaccine vaccines medicare medicaid hospital hospitals drug drugs prescription insulin cancer disease mental pharmacy health",
  crime_safety: "assault survivor survivors crime crimes police trafficking fentanyl victim victims violence prison prisons sentencing",
  climate_energy: "epa biofuel biofuels ethanol grid energy power electricity pipeline emissions climate water wildfire drought land lands",
  economy_cost_of_living: "consolidation antitrust monopoly merger mergers checkoff farm farmer farmers agriculture tariff tariffs housing rent wage wages price prices",
  spending_debt_waste: "appropriation appropriations budget deficit debt shutdown spending earmark earmarks",
  immigration_border: "birth citizenship asylum visa visas border deportation migrant migrants",
  civil_rights_culture: "eeoc discrimination workplace equal speech religious",
  checks_and_balances: "slapp lawsuit lawsuits court courts judicial",
  transparency_ethics: "transparency ethics epstein disclosure records lobbying corruption",
  guns: "gun guns firearm firearms rifle ammunition concealed",
  election_integrity: "ballot ballots election elections voter",
  education_parental: "school schools student students teacher teachers college tuition",
  foreign_policy_defense: "military defense veteran veterans troops nato ukraine israel china",
  abortion_repro: "abortion ivf contraception pregnancy",
};
const HINT_FAMILY = new Map();
for (const [fam, ws] of Object.entries(FAMILY_HINT_WORDS)) for (const w of ws.split(/\s+/)) if (!HINT_FAMILY.has(w)) HINT_FAMILY.set(w, fam);

let FIT_CACHE = null;
function fitIndex(vocab) {
  if (FIT_CACHE && FIT_CACHE.vocab === vocab) return FIT_CACHE;
  const bag = (s) => new Set(words(s).flatMap((w) => w.split(/[_-]+/)).map(stem).filter((w) => w.length >= 2 && !STOP.has(w)));
  const keys = Object.entries(vocab || {}).map(([key, v]) => {
    const name = bag(key);
    return { key, name, all: new Set([...name, ...bag(`${v?.label || ""} ${v?.pos || ""} ${String(v?.terms || "").replace(/[\\^$|?*+()[\]{}]|\\b/g, " ")}`)]) };
  });
  const df = new Map();
  for (const k of keys) for (const w of k.all) df.set(w, (df.get(w) || 0) + 1);
  FIT_CACHE = { vocab, keys, df, n: keys.length || 1 };
  return FIT_CACHE;
}

/**
 * A HINT for the curator: which family a suggested key likely fits under, and
 * which existing key it may duplicate, so it can be folded into the topic tree
 * instead of added loose. Words are weighted by how rare they are across the
 * register's keys; a word in a key's own name counts extra. Never adds a key,
 * never touches a score.
 *   → { family, maybe_key, basis: "existing_key" | "word_hint" | "logged" } or null
 */
export function suggestFit(details = {}, { vocab = {}, categoryOf = coreCategories.categoryOf } = {}) {
  const key = String(details.suggested_key || details.key || "").toLowerCase();
  const tokens = [...new Set(key.split(/[_-]+/).map(stem).filter((w) => w.length >= 2 && !STOP.has(w)))];
  if (!tokens.length) return null;
  const { keys, df, n } = fitIndex(vocab);
  let best = null;
  for (const k of keys) {
    let score = 0, hits = 0, nameHit = false;
    for (const t of tokens) if (k.all.has(t)) { hits++; score += Math.log(n / df.get(t)); if (k.name.has(t)) { score += 1; nameHit = true; } }
    if (score > 0 && (!best || score > best.score)) best = { key: k.key, score, hits, nameHit };
  }
  const strong = best && best.score >= 5 && (best.hits >= 2 || best.nameHit);
  const hinted = tokens.map((t) => HINT_FAMILY.get(t)).find(Boolean);
  // One shared word is a weak match: when a word hint names a family, trust the hint over a one-word key match.
  if (strong && categoryOf[best.key] && !(best.hits === 1 && hinted && hinted !== categoryOf[best.key])) return { family: categoryOf[best.key], maybe_key: best.key, basis: "existing_key" };
  if (hinted) return { family: hinted, maybe_key: null, basis: "word_hint" };
  if (details.family) return { family: details.family, maybe_key: details.nearest_key || null, basis: "logged" };
  return null;
}

/**
 * Whether this should appear as a New-key suggestion: a plausible policy topic
 * that does not already clearly fit an existing key. Used by detectUnplaced and
 * by the admin log (to hide already-logged junk) — never by scoring.
 */
export function shouldProposeNewKey(details = {}, { vocab = {}, surnames, peopleIds } = {}) {
  if (!isPlausibleNewKey(details, { surnames, peopleIds })) return false;
  const sample = details.sample || "";
  if (sample && fitsExistingKey(sample, vocab)) return false;
  return true;
}

/**
 * Position-taking sentences no key covers, as suggestions. Never throws on odd
 * input (returns []); never touches `raw`.
 */
export function detectUnplaced(raw, { sentences = [], mentionRes = [], vocab = {}, categoryOf = coreCategories.categoryOf, keys = [], surnames, peopleIds } = {}) {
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
    if (!shouldProposeNewKey({ suggested_key: name, sample: f.sample }, { vocab, surnames, peopleIds })) continue;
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
