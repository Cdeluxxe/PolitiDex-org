// ─────────────────────────────────────────────────────────────────────────────
// Compass — "show, don't tell" page navigation (Compass fix #3)
// ─────────────────────────────────────────────────────────────────────────────
// Colt's Dec 21 mobile tests: Compass should drive the real page instead of
// trapping the visitor in a chat panel full of text.
//   · politician + issue questions ("What issue does Trump most align with?")
//     → /p/<slug>#stances (All Issues by Topic), or ?topic=<key>#stances when a
//     specific issue is named;
//   · "my reps" / ballot lookup ("what one of my reps voted for ...")
//     → /find (Ballot & Location finder) with the ZIP / address box focused;
//   · Sunlight Governance concept questions → a short 1–2 sentence reply plus a
//     compact chip that opens /sunlight (explicit "take me to Sunlight" opens it).
// Every turn carries stage_directions.page_nav, which compass-overlay.js uses to
// dismiss a blocking welcome modal, collapse the chat panel and land on the
// target section (persisted across the page load in sessionStorage).
// Routes are only ever built from the roster (db/share-index.json) and the
// canonical issue keys, through the existing entity resolver.

import fs from "node:fs";
import {
  COMMON_WORD_SURNAMES,
  defaultCompassEntityIndex,
  resolveCompassPerson,
  resolveCompassTopic,
  normalizeEntityText,
} from "./compass-entity-resolver.mjs";
import ISSUE_KEYS_FIX6 from "../../db/issue-keys.json" with { type: "json" };
import SHARE_INDEX_FIX6 from "../../db/share-index.json" with { type: "json" };

export const COMPASS_PAGE_NAV_FIND = "/find";
export const COMPASS_PAGE_NAV_SUNLIGHT = "/sunlight";

function baseTurn(reply, stage) {
  return {
    mode: "frontier",
    interrupted: false,
    fallback_to_manual: false,
    reply,
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    stage_directions: stage,
    saved: false,
  };
}

function possessive(n) {
  n = String(n || "");
  return /s$/i.test(n) ? n + "'" : n + "'s";
}
function norm(text) {
  return String(text || "")
    .replace(/[\u2019\u2018`]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// ── My reps / ballot lookup ────────────────────────────────────────────────
const MY_REPS_RE =
  /\b(my|our) (repz|reps?|representatives?|senators?|congress(man|woman|member|people)|house member|legislators?|lawmakers?|elected officials?|delegation)\b|\bwho (represents|is representing) (me|us)\b|\bwho (?:are|r) (my|our)\b|\bwho('s| is| are| r) (my|our)\b|\bmy (ballot|districts?)\b|\b(ballot (and|&) location)\b/;

export function detectCompassMyRepsIntent(text) {
  const t = norm(text);
  if (!t || t.length > 300) return false;
  if (/\b\d{5}\b/.test(t)) return false; // a ZIP was given: existing ZIP lookup handles it
  if (/\b(compare|comparison|side by side)\b/.test(t)) return false;
  // "Where can I find my reps" / "show me where ..." asks where the control is
  // on the page: the spatial guide (page manifest) answers that in place.
  if (/\bwhere (can|do|could|would|should) (i|we) (find|see|look)\b|\bshow me where\b/.test(t)) return false;
  if (/\bhow (do|does|can) (i|we)\b.*\bset (my|our) stances?\b/.test(t)) return false;
  if (/\b(align|aligns|aligned|alignment|match|matches|matching)\b/.test(t)) return false;
  return MY_REPS_RE.test(t);
}

export function buildCompassMyRepsTurn(text) {
  if (!detectCompassMyRepsIntent(text)) return null;
  return {
    ...baseTurn("Opening Ballot & Location. Enter your ZIP or address in the lookup box and I'll show you your reps and their votes.", {
      navigate: { route: COMPASS_PAGE_NAV_FIND, label: "Ballot & Location" },
      page_nav: { kind: "reps", focus: "zip", collapse: true },
    }),
    page_nav: { kind: "reps" },
  };
}

// ── Sunlight Governance ────────────────────────────────────────────────────
const SUNLIGHT_EXPLICIT_RE =
  /\b(take me|go to|bring me|open|navigate|head to|jump to|send me|show me|pull up|visit)\b/;

function sunlightTarget(t) {
  if (/\b(pharma\w*|drug (prices?|pricing)|prescription)\b/.test(t)) return ["/sunlight-pharma", "Sunlight Pharma & Drug Pricing"];
  if (/\b(health ?care|hospitals?)\b/.test(t)) return ["/sunlight-healthcare", "Sunlight Healthcare"];
  if (/\b(banking|banks?)\b/.test(t)) return ["/sunlight-banking", "Sunlight Banking"];
  if (/\bconcrete\b/.test(t)) return ["/sunlight-concrete", "Sunlight Concrete"];
  if (/\b(rocky mountain power|rate case)\b/.test(t)) return ["/sunlight/rocky-mountain-power", "Rocky Mountain Power Rate Case"];
  return [COMPASS_PAGE_NAV_SUNLIGHT, "Sunlight Governance"];
}

export function buildCompassSunlightPageTurn(text) {
  const t = norm(text);
  if (!t || t.length > 300 || !/\bsunlight\b/.test(t)) return null;
  // Solution questions that mention Sunlight (the "How do we fix it?" ask chip
  // sends "What is Sunlight Governance, and how does it help fix things?") keep
  // the grounded Sunlight solution answer with its ledger links.
  if (/\b(fix|fixes|solve|solutions?|how does it help|help fix)\b/.test(t) && !SUNLIGHT_EXPLICIT_RE.test(t)) return null;
  const [route, label] = sunlightTarget(t);
  if (SUNLIGHT_EXPLICIT_RE.test(t) && !/\bhow (do|does|can)\b/.test(t)) {
    return {
      ...baseTurn("Opening " + label + ".", {
        navigate: { route, label },
        page_nav: { kind: "sunlight", collapse: true },
      }),
      page_nav: { kind: "sunlight" },
    };
  }
  const reply =
    route === COMPASS_PAGE_NAV_SUNLIGHT
      ? "Sunlight Governance is PolitiDex's open ledger for systems people can't opt out of, putting costs, profits, contracts and decisions in one public place. Tap below to see it on the page."
      : label + " is one of PolitiDex's open Sunlight Governance ledgers. Tap below to see it on the page.";
  return {
    ...baseTurn(reply, {
      page_nav: { kind: "sunlight", chip: { route, label: "Open " + label } },
    }),
    page_nav: { kind: "sunlight" },
    sunlight_solution: true,
  };
}

// ── Politician + issues ────────────────────────────────────────────────────
const PERSON_ISSUE_CUE_RE =
  /\b(issues?|aligns?|aligned|alignment|stances?|stands?|stood|views?|positions?|belie(f|fs|ve|ves)|priorit(y|ies)|record|topics?|agenda|platform|supports?|opposes?|voted?|votes|voting|thinks?)\b/;
const FIRST_PERSON_RE = /\b(my|your|our) (stances?|positions?|views?|reps?|representatives?|profile|ballot)\b/;

const STOP = new Set(
  ("what which who whom whose where when why how is are was were do does did the a an of on in to for about with and or " +
    "most align aligns aligned alignment issue issues stance stances stand stands view views position positions record topics topic " +
    "tell me show open please compass his her their its he she they it that this s has have had any all main top biggest key " +
    "believe believes believes think thinks say says said vote voted votes voting support supports oppose opposes can could would should " +
    "you i we us be been by from at as up so if than then there here get give know like want see find really actually ever never " +
    "senator sen representative rep congressman congresswoman president governor mr mrs ms dr").split(/\s+/)
);

const EXPLICIT_TITLES = new Set([
  "sen", "senator", "rep", "representative", "congressman", "congresswoman",
  "gov", "governor", "pres", "president", "mr", "mrs", "ms", "dr"
]);

function personCandidates(text) {
  const words = normalizeEntityText(text).split(" ").filter(Boolean);
  const out = [];
  for (let len = 3; len >= 1; len--) {
    for (let i = 0; i + len <= words.length; i++) {
      const span = words.slice(i, i + len);
      if (span.every((w) => STOP.has(w))) continue;
      if (len === 1) {
        if (STOP.has(span[0]) || span[0].length < 3) continue;
        const prev = i > 0 ? words[i - 1] : "";
        const hasTitle = EXPLICIT_TITLES.has(prev);
        if (COMMON_WORD_SURNAMES.has(span[0]) && !hasTitle) continue;
        out.push({ phrase: hasTitle ? prev + " " + span[0] : span[0], len, hasTitle });
        continue;
      }
      if (STOP.has(span[0]) || STOP.has(span[len - 1])) continue;
      out.push({ phrase: span.join(" "), len, hasTitle: false });
    }
  }
  return out;
}

function findPerson(text, index) {
  const hits = [];
  for (const c of personCandidates(text)) {
    const r = resolveCompassPerson(c.phrase, index);
    if (r.status === "one" && r.person) hits.push({ ...c, person: r.person });
    else if (r.status === "many" && c.len >= 1 && hits.length === 0 && c.len >= 2) return { many: true };
  }
  if (!hits.length) return null;
  hits.sort((a, b) => b.len - a.len);
  const best = hits[0];
  const pids = new Set(hits.filter((h) => h.len === best.len).map((h) => h.person.pid));
  if (pids.size > 1) return { many: true };
  return { person: best.person, phrase: best.phrase, len: best.len, hasTitle: !!best.hasTitle };
}

let _personRecordsCache = null;
function getPersonRecords() {
  if (_personRecordsCache) return _personRecordsCache;
  try {
    const raw = fs.readFileSync(new URL("../../db/share-index.json", import.meta.url), "utf8");
    const parsed = JSON.parse(raw);
    _personRecordsCache = (parsed && parsed.personRecord && typeof parsed.personRecord === "object") ? parsed.personRecord : {};
  } catch {
    _personRecordsCache = {};
  }
  return _personRecordsCache;
}

const ALIGN_QUERY_RE = /\b(most(ly)?\s+align(s|ed)?|align(s|ed)?\s+most|top\s+align|align(s|ed)?\s+(with|on)|alignment)\b/i;

function stripLeadingEmoji(s) {
  return String(s || "").replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/gu, "").trim();
}

function topAlignedTopicsForPerson(pid, maxCount = 3) {
  const rows = getPersonRecords()[pid];
  if (!Array.isArray(rows) || !rows.length) return [];
  const out = [];
  const seen = new Set();
  for (const r of rows) {
    if (!r || !r.i || !r.p) continue;
    if (/\b(split|mixed|unclear|none)\b/i.test(String(r.p))) continue;
    if (!/\b(support|oppos)/i.test(String(r.p))) continue;
    const label = stripLeadingEmoji(r.i);
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    out.push(label);
    if (out.length >= maxCount) break;
  }
  return out;
}

function formatTopicList(list) {
  if (!list.length) return "";
  if (list.length === 1) return list[0];
  if (list.length === 2) return list[0] + " and " + list[1];
  return list.slice(0, -1).join(", ") + ", and " + list[list.length - 1];
}

const TOPIC_AFTER_RE = /\b(?:on|about|regarding|toward|towards|over)\s+(?:the\s+)?(.+?)[?.!]*$/i;

function topicFromText(text, pid) {
  const m = TOPIC_AFTER_RE.exec(String(text || "").trim());
  if (!m) return null;
  const phrase = m[1].replace(/\b(issues?|policy|policies)\b/gi, " ").replace(/\s+/g, " ").trim();
  if (!phrase) return null;
  const t = resolveCompassTopic(phrase, pid);
  return t && t.status === "one" ? { key: t.key, phrase } : null;
}

export function resolveCompassPoliticianIssueNavigation(text, index = defaultCompassEntityIndex()) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  const t = norm(raw);
  if (FIRST_PERSON_RE.test(t)) return null;
  if (!PERSON_ISSUE_CUE_RE.test(t)) return null;
  if (MY_REPS_RE.test(t)) return null;
  if (/\b(compare|versus|vs\.?)\b/.test(t)) return null;
  // Voting-record questions keep their own routes (or stay with the AI backend).
  if (/\b(voting record|roll[- ]?calls?|votes? on|voted (on|for|against)|how (did|does) .* vote)\b/.test(t)) return null;
  if (/\b(h\.?\s?r\.?|s\.)\s?\d+/.test(t)) return null;
  // Yes/no stance questions ("Does Aaron Bean support cannabis reform?") are
  // answered by the grounded Q&A, not turned into a page jump.
  if (/^(does|do|did|is|are|was|were|has|have|had|will|would|should|can|could)\b/.test(t)) return null;
  // Ranking / discovery questions ("what politician supports public land the best",
  // "which politician aligns best with...", "who supports public land") go to the
  // AI/topic lookup unless an explicit full name (2+ tokens) is present.
  const isRankingDiscovery =
    /\b(what|which|who)\s+(politicians?|lawmakers?|legislators?|officials?|representatives?|senators?|candidates?|members?|congress(man|woman|member|people))\b/.test(t) ||
    /\bwho\s+(supports?|opposes?|aligns?|backs?|favors?|votes?|voted|stands?)\b/.test(t) ||
    /\b(best|most|top|highest|strongest)\s+(politicians?|lawmakers?|officials?|supporters?)\b/.test(t);
  const found = findPerson(raw, index);
  if (!found || found.many || !found.person) return null;
  if (isRankingDiscovery && found.len < 2) return null;
  const pid = found.person.pid;
  if (!/^[a-z0-9_]{1,80}$/.test(pid)) return null;
  const name = found.person.name || found.phrase;
  // "... stand on <something>": if that something is not a tracked issue, leave
  // the question with the AI backend instead of guessing the whole section.
  const topicPhrase = TOPIC_AFTER_RE.exec(raw);
  const topic = topicFromText(raw, pid);
  if (topicPhrase && !topic && topicPhrase[1].replace(/\b(issues?|policy|policies)\b/gi, " ").trim()) return null;

  const wantsAlignsFilter = !topic && ALIGN_QUERY_RE.test(t);
  const topAligned = wantsAlignsFilter ? topAlignedTopicsForPerson(pid, 3) : [];
  const route = topic ? "/p/" + pid + "?topic=" + topic.key + "#stances" : "/p/" + pid + "#stances";
  let reply;
  if (topic) {
    reply = "Opening " + possessive(name) + " page at " + topic.phrase + " in All Issues by Topic.";
  } else if (wantsAlignsFilter && topAligned.length) {
    reply = "Opening " + possessive(name) + " Word vs Action card to see where their record backs up what they said.";
  } else if (wantsAlignsFilter) {
    reply = "Opening " + possessive(name) + " Word vs Action card to see where their record backs up what they said.";
  } else {
    reply = "Opening " + possessive(name) + " page at All Issues by Topic so you can see where they stand.";
  }
  const pageNavObj = {
    kind: "person",
    scroll: topic ? "topic" : "stances",
    ...(topic ? { topic: topic.key } : {}),
    ...(wantsAlignsFilter ? { filter: "aligns" } : {}),
    collapse: true,
  };
  return {
    ...baseTurn(reply, {
      navigate: { route, label: name + (topic ? " on " + topic.phrase : " · All Issues by Topic") },
      page_nav: pageNavObj,
    }),
    entity_jump: { status: "match", kind: topic ? "person_topic" : "person_issues", ...(topic ? { topic: topic.key } : {}), route },
    page_nav: { kind: "person", ...(wantsAlignsFilter ? { filter: "aligns" } : {}) },
  };
}

// Adds page_nav hints to turns the existing entity resolver already navigates
// (politician profiles, politician + topic, tabs) so the client collapses the
// panel and lands on the right section.
export function annotateCompassPageNav(turn) {
  if (!turn || typeof turn !== "object") return turn;
  const nav = turn.stage_directions && turn.stage_directions.navigate;
  const route = nav && typeof nav === "object" ? nav.route : typeof nav === "string" ? nav : "";
  if (!route || (turn.stage_directions && turn.stage_directions.page_nav)) return turn;
  const ej = turn.entity_jump || {};
  if (ej.status && ej.status !== "match") return turn;
  let pn = null;
  const tm = /^\/p\/([a-z0-9_]+)\/?\?topic=([a-z0-9_]+)/i.exec(route);
  if (tm) pn = { kind: "person", scroll: "topic", topic: tm[2], collapse: true };
  else if (/^\/p\/[a-z0-9_]+\/?$/i.test(route) && (ej.kind === "person" || !ej.kind)) pn = { kind: "person", collapse: true };
  else if (/^\/sunlight/i.test(route)) pn = { kind: "sunlight", collapse: true };
  else if (/^\/find\b/i.test(route)) pn = { kind: "reps", focus: "zip", collapse: true };
  if (!pn) return turn;
  return { ...turn, stage_directions: { ...turn.stage_directions, page_nav: pn } };
}

// Single entry: returns a deterministic "show, don't tell" turn or null.
export function resolveCompassPageNavTurn(text, index = defaultCompassEntityIndex()) {
  return buildCompassMyRepsTurn(text) || buildCompassSunlightPageTurn(text) || resolveCompassPoliticianIssueNavigation(text, index);
}

// ── Compass fix #6: specific topic → that topic's Issue File (/i/<key>) ─────
// Colt's Dec 21 test: "ban stock trading" should open the specific issue page
// (/i/stock_trading_ban), not the all-topics list, and Compass must never say it
// "opened the topic" unless a real navigation is returned.

const ISSUE_FILE_KEYS = new Set((ISSUE_KEYS_FIX6.keys || []).filter((k) => /^[a-z0-9_]{1,80}$/.test(k)));

// Spoken / ASR variants → canonical Issue File key.
const ISSUE_FILE_ALIASES = [
  [/\b(ban|band|banned|banning|bands)\s+(congressional\s+|congress\s+|member\s+)?stock\s+trad(ing|e)\b|\bstock\s+trad(ing|e)\s+ban\b|\bcongressional\s+stock\s+trad(ing|e)\b|\binsider\s+trad(ing|e)\b|\bcongress\w*\s+(trading\s+)?stocks?\b|\bstock\s+act\b/, "stock_trading_ban"],
];

const TOPIC_CUE_RE =
  /\b(topics?|issues?|bills?|legislation)\b/;
const TOPIC_LEAD_RE =
  /^(?:(?:please|hey|ok|okay|compass|so|um|uh)\s+)*(?:(?:can|could|would|will)\s+you\s+)?(?:(?:take|bring|send|get)\s+me\s+(?:to\s+)?|(?:go|jump|head|navigate)\s+to\s+|open(?:\s+up)?\s+|show\s+me\s+|pull\s+up\s+|tell\s+me\s+about\s+|what\s+about\s+|let'?s\s+(?:look\s+at|see)\s+)?(?:the\s+)?/;

function issueFileNorm(text) {
  return String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018\x60]/g, "'")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compassIssueFileLabel(key) {
  const labels = (SHARE_INDEX_FIX6 && SHARE_INDEX_FIX6.issues) || {};
  const lab = String(labels[key] || "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return lab || String(key || "").replace(/_/g, " ");
}

function topicPhraseFromQuery(t) {
  let m = /\b(?:topics?|issues?)\s+(?:of|about|on|called|for)\s+(?:the\s+)?(.+)$/.exec(t);
  if (m) return { phrase: m[1], explicit: true };
  m = /\b(?:bills?|legislation)\s+(?:that\s+)?(?:touch(?:es)?|mention|involve|deal\s+with|relate\s+to|are\s+about|on|about)\s+(?:the\s+)?(.+)$/.exec(t);
  if (m) return { phrase: m[1].replace(/^(?:topic|issue)\s+(?:of\s+)?/, ""), explicit: true };
  m = /\b(?:issue|topic)\s+(?:page|file)\s+(?:for|on|about)\s+(?:the\s+)?(.+)$/.exec(t);
  if (m) return { phrase: m[1], explicit: true };
  const stripped = t.replace(TOPIC_LEAD_RE, "").replace(/\s+(?:issue|topic)(?:\s+(?:page|file))?$/, "").trim();
  return { phrase: stripped, explicit: false };
}

function resolveIssueFileKey(phrase) {
  const p = issueFileNorm(phrase).replace(/^(?:the|a|an)\s+/, "").trim();
  if (!p) return null;
  for (const [re, key] of ISSUE_FILE_ALIASES) if (re.test(p) && ISSUE_FILE_KEYS.has(key)) return key;
  for (const cand of [p, p.replace(/\bband\b/g, "ban")]) {
    const r = resolveCompassTopic(cand);
    if (r && r.status === "one" && ISSUE_FILE_KEYS.has(r.key)) return r.key;
  }
  const kws = ISSUE_KEYS_FIX6.keywords || {};
  let best = null;
  for (const key of Object.keys(kws)) {
    if (!ISSUE_FILE_KEYS.has(key)) continue;
    for (const w of kws[key] || []) {
      const kw = issueFileNorm(w);
      if (!kw || kw.split(" ").length < 2) continue;
      if (new RegExp("\\b" + kw.replace(/[.*+?^\${}()|[\]\\]/g, "\\$&") + "\\b").test(p)) {
        if (!best || kw.length > best.len) best = { key, len: kw.length };
      }
    }
  }
  return best ? best.key : null;
}

export function resolveCompassIssueFileNavigation(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  const t = issueFileNorm(raw);
  if (!t) return null;
  if (/\b(compare|versus|vs|side by side)\b/.test(t)) return null;
  if (/\b(my|your|our) (stances?|profile|reps?|representatives?|ballot)\b/.test(t)) return null;
  if (/\bsunlight\b/.test(t)) return null;
  if (/\bhow (do|can|could|should|would) (i|we|you)\b/.test(t)) return null;
  if (/\b(h r|s)\s?\d+\b/.test(t)) return null;
  if (/\b(where|what) (does|do|did)\b.*\b(stand|think|believe)\b/.test(t)) return null;
  if (/\b(senator|sen|rep|representative|congressman|congresswoman|governor|president)\b/.test(t)) return null;
  const { phrase, explicit } = topicPhraseFromQuery(t);
  if (!explicit) {
    const words = phrase.split(" ").filter(Boolean);
    if (!TOPIC_CUE_RE.test(t) && words.length > 6) return null;
    if (/\b(why|when|who|explain)\b/.test(t) && !TOPIC_CUE_RE.test(t)) return null;
  }
  const key = resolveIssueFileKey(phrase);
  if (!key) return null;
  try {
    const idx = defaultCompassEntityIndex();
    const words = t.split(" ");
    for (let len = 2; len <= 3; len++) {
      for (let i = 0; i + len <= words.length; i++) {
        const span = words.slice(i, i + len).join(" ");
        const pr = resolveCompassPerson(span, idx);
        if (pr && pr.status === "one" && pr.person) return null;
      }
    }
  } catch {}
  const route = "/i/" + key;
  const label = compassIssueFileLabel(key);
  return {
    ...baseTurn("Opening the " + label + " issue page, where you can see the bills and votes on this topic.", {
      navigate: { route, label: label + " · Issue File" },
      page_nav: { kind: "issue", topic: key, collapse: true },
    }),
    active_topic_key: key,
    entity_jump: { status: "match", kind: "issue_file", topic: key, route },
    page_nav: { kind: "issue", topic: key },
  };
}

// Never claim a topic/page was opened unless the turn really navigates.
export function stripFalseCompassOpenedClaim(turn) {
  if (!turn || typeof turn !== "object" || typeof turn.reply !== "string") return turn;
  const sd = turn.stage_directions;
  const nav = sd && typeof sd === "object" ? (sd.navigate || sd.open_tab) : null;
  const chip = sd && sd.page_nav && sd.page_nav.chip;
  if (nav || chip) return turn;
  if (!/\b(opened|opening)\b/i.test(turn.reply) || !/\b(topic|issue|page)\b/i.test(turn.reply)) return turn;
  if (!/\b(i(?:'ve| have)?(?: just)? opened|i(?:'m| am) opening|opening)\b/i.test(turn.reply)) return turn;
  const reply = turn.reply
    .replace(/\bI've opened\b/gi, "Here is")
    .replace(/\bI have opened\b/gi, "Here is")
    .replace(/\bI opened\b/gi, "Here is")
    .replace(/\bI'm opening\b/gi, "Here is")
    .replace(/\bI am opening\b/gi, "Here is")
    .replace(/\bOpening\b/g, "Here is")
    .replace(/\bopening\b/g, "here is");
  return { ...turn, reply };
}

// ── Items 4 + 8 (Colt, Dec 31 2026 videos): Word vs Action tier tabs ─────────
// "Which issue is Trump most aligned with or conflicts with the most?" and
// "open the Says one thing, does another tab" go to the Word vs Action card's
// Issue by issue tabs, ranked by the actual per-topic match percentages on the
// default lens (db/compass-wva-scores.json), and use the five-tier ladder
// wording site-wide instead of "Aligns" / "Cuts against".
import { COMPASS_WVA_VIEW as WVA_SCORES_TIERS } from "./compass-wva-store.mjs";

export const COMPASS_WVA_TIERS = Object.freeze([
  { token: "backed_up", label: "Backed up", min: 85 },
  { token: "mostly_backed", label: "Mostly backs it up", min: 70 },
  { token: "mixed", label: "Mixed record", min: 50 },
  { token: "mostly_contradicts", label: "Mostly contradicts", min: 30 },
  { token: "contradicted", label: "Says one thing, does another", min: 0 },
]);

export function compassWvaTierForPct(pct) {
  const n = Number(pct);
  for (const t of COMPASS_WVA_TIERS) if (n >= t.min) return t;
  return COMPASS_WVA_TIERS[COMPASS_WVA_TIERS.length - 1];
}

function tierIssueLabel(key) {
  const labels = (SHARE_INDEX_FIX6 && SHARE_INDEX_FIX6.issues) || {};
  const RESULT_LABELS = { result_grocery_prices: "Grocery prices promise", result_gas_prices: "Gas prices promise", result_end_ukraine_war: "Promise to end the Ukraine war", result_manufacturing_jobs: "Manufacturing jobs promise", result_factory_construction: "Factory construction promise" };
  if (RESULT_LABELS[key]) return RESULT_LABELS[key];
  if (!labels[key] && key.startsWith("result_")) return "Promised result: " + key.slice(7).replace(/_/g, " ");
  return String(labels[key] || key.replace(/_/g, " ")).replace(/^[^\p{L}\p{N}]+/u, "").trim();
}

export function compassWvaTopicRanking(pid) {
  const person = WVA_SCORES_TIERS && WVA_SCORES_TIERS.people && WVA_SCORES_TIERS.people[pid];
  const topics = person && person.topics && typeof person.topics === "object" ? person.topics : null;
  if (!topics) return [];
  const rows = [];
  for (const [key, v] of Object.entries(topics)) {
    const pct = Array.isArray(v) ? Number(v[0]) : Number(v);
    const tested = Array.isArray(v) ? Number(v[1]) : 1;
    if (!Number.isFinite(pct) || !(tested > 0)) continue;
    rows.push({ key, pct, tested, label: tierIssueLabel(key) });
  }
  rows.sort((a, b) => b.pct - a.pct || b.tested - a.tested || a.label.localeCompare(b.label));
  return rows;
}

function tierList(rows) {
  return formatTopicList(rows.map((r) => r.label + " (" + Math.round(r.pct) + "%, " + compassWvaTierForPct(r.pct).label + ")"));
}

const TIER_TAB_PHRASES = [
  ["contradicted", /\b(says one thing,? (?:and )?does another|said one thing)\b/],
  ["mostly_contradicts", /\bmostly contradicts\b/],
  ["mixed", /\bmixed record\b/],
  ["mostly_backed", /\bmostly backs (?:it )?up\b/],
  ["backed_up", /\bbacked up\b/],
];

function tierTurn(reply, pid, name, token) {
  const route = "/p/" + pid + "#word-vs-action";
  const tier = COMPASS_WVA_TIERS.find((t) => t.token === token);
  return {
    ...baseTurn(reply, {
      navigate: { route, label: name + " · Word vs Action" },
      action: { id: "person_wva_tier", page: "/p/", value: token },
      page_nav: { kind: "person", collapse: true, scroll: "wva_tier" },
    }),
    entity_jump: { status: "match", kind: "person_wva_tier", route, tier: token },
    wva_tier: { pid, tier: token, label: tier ? tier.label : token },
  };
}

function profilePidFromManifest(pageManifest) {
  const path = pageManifest && typeof pageManifest.path === "string" ? pageManifest.path : "";
  const m = /^\/p\/([a-z0-9_]+)/i.exec(path);
  return m ? m[1].toLowerCase() : "";
}

export function resolveCompassWvaTierTurn(text, pageManifest = null, index = defaultCompassEntityIndex()) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 260) return null;
  const t = norm(raw);
  if (/\b(compare|versus|vs\.?|sunlight)\b/.test(t) && !/word vs\.? action/.test(t)) return null;
  if (FIRST_PERSON_RE.test(t)) return null;

  let pid = "";
  let name = "";
  const found = findPerson(raw, index);
  if (found && found.many) return null;
  if (found && found.person) { pid = found.person.pid; name = found.person.name || found.phrase; }
  if (!pid) {
    pid = profilePidFromManifest(pageManifest);
    if (pid) {
      const people = (SHARE_INDEX_FIX6 && SHARE_INDEX_FIX6.people) || {};
      const p = people[pid];
      name = (p && (p.n || p.name)) || pid.replace(/_/g, " ");
    }
  }
  if (!pid || !/^[a-z0-9_]{1,80}$/.test(pid)) return null;

  // Explicit tab request: "open the Says one thing, does another tab".
  if (/\b(tab|bucket|tier)\b/.test(t) && /\b(open|show|switch|go|see|jump|take|pull)\b/.test(t)) {
    for (const [token, re] of TIER_TAB_PHRASES) {
      if (re.test(t)) {
        const tier = COMPASS_WVA_TIERS.find((x) => x.token === token);
        return tierTurn("Here is the " + tier.label + " tab on " + possessive(name) + " Word vs Action card, under Issue by issue.", pid, name, token);
      }
    }
  }

  const asksBest = /\b(most(ly)?\s+align\w*|align\w*\s+(the\s+)?most|best\s+align\w*|most\s+consistent|backs?\s+(it\s+)?up\s+(the\s+)?most|backs?\s+up\s+(?:his|her|their)\s+words?|kept\s+(?:his|her|their)\s+word|most\s+backed|strongest)\b/.test(t);
  const asksWorst = /\b(conflicts?|conflicting|contradict\w*|clash\w*|cuts?\s+against|worst|least\s+align\w*|most\s+inconsistent)\b/.test(t);
  if (!asksBest && !asksWorst) return null;
  // "Where does Trump contradict himself (most)?" names no issue or topic,
  // but it asks the same thing: where the record contradicts what they said.
  const selfContradict = /\bcontradict\w*\s+(himself|herself|themself|themselves)\b/.test(t);
  if (!selfContradict && !/\b(issues?|topics?|record|stances?|words?|align\w*)\b/.test(t)) return null;

  const ranked = compassWvaTopicRanking(pid);
  if (!ranked.length) {
    const token = asksWorst && !asksBest ? "contradicted" : "backed_up";
    const tier = COMPASS_WVA_TIERS.find((x) => x.token === token);
    return tierTurn("Opening the " + tier.label + " tab on " + possessive(name) + " Word vs Action card, under Issue by issue.", pid, name, token);
  }
  const top = ranked[0].pct;
  const bottom = ranked[ranked.length - 1].pct;
  const best = ranked.filter((r) => r.pct === top).slice(0, 3);
  const worst = ranked.filter((r) => r.pct === bottom).slice(-3);
  const bestTier = compassWvaTierForPct(top);
  const worstTier = compassWvaTierForPct(bottom);

  if (asksBest && asksWorst) {
    const token = worstTier.token;
    return tierTurn(
      possessive(name) + " record backs up " + tierList(best) + " the most, and conflicts most on " + tierList(worst) +
      ", ranked by each topic's actual match percentage on the default lens. Opening the " + worstTier.label + " tab on the Word vs Action card.",
      pid, name, token);
  }
  if (selfContradict && !asksBest) {
    const tier = COMPASS_WVA_TIERS.find((x) => x.token === "contradicted");
    return tierTurn(
      possessive(name) + " record conflicts most on " + tierList(worst) + ", the lowest topic match " + (worst.length > 1 ? "percentages" : "percentage") +
      " on the default lens. Opening the " + tier.label + " tab on the Word vs Action card.",
      pid, name, "contradicted");
  }
  if (asksWorst) {
    return tierTurn(
      possessive(name) + " record conflicts most on " + tierList(worst) + ", the lowest topic match " + (worst.length > 1 ? "percentages" : "percentage") +
      " on the default lens. Opening the " + worstTier.label + " tab on the Word vs Action card.",
      pid, name, worstTier.token);
  }
  return tierTurn(
    possessive(name) + " record is most backed up on " + tierList(best) + ", the highest topic match " + (best.length > 1 ? "percentages" : "percentage") +
    " on the default lens. Opening the " + bestTier.label + " tab on the Word vs Action card.",
    pid, name, bestTier.token);
}


// ── Deterministic site-page, stances & alignment navigation ──────────────────
// Ensures high-intent user asks ("Take me to my stances", "Which politicians
// match my stances?", "Show me who aligns with me on my ballot", "Open District
// Voice", "Take me to the education hub", "Where can I see lobbying money?")
// actually act and navigate instead of falling through to text-only replies.
export function resolveCompassSitePageNavigation(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 260) return null;
  const t = norm(raw);
  if (!t) return null;
  if (/\b(compare|versus|vs\.?|side by side)\b/.test(t)) return null;
  if (/\b(h\.?\s*r\.?|s\.?\s*res|h\.?\s*res|s\.?)\s*\d+\b/.test(t)) return null;
  if (/\badmin\b/.test(t)) return null;

  // 1. Alignment & matching politicians (/align + optional align_scope)
  if (
    /\b(which|what|who)\b.*\b(politicians?|candidates?|reps?|representatives?|lawmakers?|people)\b.*\b(match|matches|align|aligns|line up)\b.*\b(my|me|our|us)\b/.test(t) ||
    /\b(who|everyone|politicians?)\b.*\b(aligns?|matches?)\s+(with\s+)?(me|my|us|our)\b/.test(t) ||
    /\b(show|take|open|go to)\b.*\b(my\s+)?alignment\b/.test(t)
  ) {
    if (/\b(ballot|my\s+ballot|on\s+my\s+ballot)\b/.test(t)) {
      return baseTurn(
        "Opening Alignment filtered to your ballot so you can see which candidates on your ballot line up with your stances.",
        {
          navigate: { route: "/align", label: "Alignment · My Ballot" },
          action: { id: "align_scope", page: "/align", value: "ballot" },
          page_nav: { kind: "align", collapse: true },
        }
      );
    }
    if (/\b(nationwide|everyone|all\s+politicians|across\s+the\s+country|whole\s+country)\b/.test(t)) {
      return baseTurn(
        "Opening Alignment across all politicians nationwide so you can see who lines up with your stances.",
        {
          navigate: { route: "/align", label: "Alignment · Everyone" },
          action: { id: "align_scope", page: "/align", value: "all" },
          page_nav: { kind: "align", collapse: true },
        }
      );
    }
    return baseTurn(
      "Opening Alignment so you can see which politicians match your stances and whether their record backs it up.",
      {
        navigate: { route: "/align", label: "Alignment" },
        page_nav: { kind: "align", collapse: true },
      }
    );
  }

  // 2. Setting, viewing, or changing the user's own stances (/my-stances)
  if (
    /\b(take me to|go to|open|show me|start|begin)\b.*\b(my\s+stances?|stance\s+quiz|my\s+positions?)\b/.test(t) ||
    /\b(what\s+do\s+i\s+believe|where\s+do\s+i\s+stand)\b/.test(t) ||
    /\b(i\s+want\s+to|help\s+me|let\s+me|can\s+i)\s+(change|update|edit|set|review)\s+(my\s+)?stances?\b/.test(t)
  ) {
    return baseTurn(
      "Opening Your Stances so you can review or update where you stand. Nothing is saved until you click Confirm & Save.",
      {
        navigate: { route: "/my-stances", label: "Your Stances" },
        page_nav: { kind: "stances", collapse: true },
      }
    );
  }

  // 3. Explicit navigation to core PolitiDex destinations
  const explicitNav = /^(?:please\s+)?(?:take me to|go to|open|show me|bring me to|head to|jump to|navigate to|where can i see|where do i see|where is)\b/.test(t);
  if (!explicitNav) return null;

  if (/\b(education\s+hub|voter\s+academy|academy|learn\s+hub)\b/.test(t)) {
    return baseTurn("Opening Voter Academy, PolitiDex's education hub with short plain-English lessons on how power, money, and your vote work.", {
      navigate: { route: "/academy", label: "Voter Academy" },
      page_nav: { kind: "site", collapse: true },
    });
  }
  if (/\b(district\s+voice|community\s+rooms?|voice\s+rooms?)\b/.test(t)) {
    return baseTurn("Opening District Voice, where you can join your district room, USA Voice, and the community boards.", {
      navigate: { route: "/voice", label: "District Voice" },
      page_nav: { kind: "site", collapse: true },
    });
  }
  if (/\b(people'?s\s+mandate|mandate\s+page|the\s+mandate|proposals?\s+page)\b/.test(t)) {
    return baseTurn("Opening The People's Mandate, where people across the country propose and vote on what they want representatives to do.", {
      navigate: { route: "/mandate", label: "The People's Mandate" },
      page_nav: { kind: "site", collapse: true },
    });
  }
  if (/\b(evidence\s+locker)\b/.test(t)) {
    return baseTurn("Opening the Evidence Locker, where every documented receipt lives in one public place.", {
      navigate: { route: "/evidence", label: "Evidence Locker" },
      page_nav: { kind: "site", collapse: true },
    });
  }
  if (/\b(follow\s+the\s+money|money\s+page|campaign\s+donations?|lobbying\s+money|who\s+funds)\b/.test(t) && !/\b(aipac|norpac|udp)\b/.test(t)) {
    return baseTurn("Opening Follow the Money, where you can inspect campaign donations, PACs, and lobbying filings from FEC and disclosure records.", {
      navigate: { route: "/money", label: "Follow the Money" },
      page_nav: { kind: "site", collapse: true },
    });
  }

  return null;
}
