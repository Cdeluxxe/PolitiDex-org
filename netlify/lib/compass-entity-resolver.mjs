// ─────────────────────────────────────────────────────────────────────────────
// Compass — verified politician (/p/<slug>) and bill (/b/<sitting>/<number>) jumps
// ─────────────────────────────────────────────────────────────────────────────
// Paired follow-up to the full-site navigation site map (compass-site-map.mjs).
// Resolves explicit navigation requests ("take me to Bernie Sanders", "open
// Mike Lee's profile", "go to H.R. 8035", "take me to the Ukraine Security
// Supplemental Appropriations Act") to routes that exist in the repo's own
// data:
//   · politicians: db/share-index.json `people` (generated from cmp-data.js, the
//     roster person.html renders) — the key IS the /p/<slug> id;
//   · bills: bill-search-index.js (committed /b/ pages, mirrored in
//     compass-entity-bills.mjs) plus the generated bill pages the scheduled bill
//     job adds (bill-pages index blob), which the function passes in.
// Nothing is guessed: a route is only returned when it is in that data. Several
// matches → a clarifying reply naming them, no navigation. No match → a reply
// pointing at /reps or /library?mode=legislation, no navigation.
// Ordinary questions ("where does Bernie Sanders stand on healthcare?") are
// not navigation requests and return null so the normal Compass Q&A answers.

import SHARE_INDEX from "../../db/share-index.json" with { type: "json" };
import JUDICIAL_ROSTER from "./compass-judicial-roster.json" with { type: "json" };
import { COMPASS_BILL_ROWS } from "./compass-entity-bills.mjs";
import { resolveCompassRouteGapNavigation, verifyCompassRouteGapRoute } from "./compass-route-gaps.mjs";
import { resolveCompassInpageNavigation, verifyCompassInpageRoute } from "./compass-inpage-actions.mjs";

const PID_RE = /^[a-z0-9_]{1,80}$/;
const SITTING_RE = /^(?:1[0-9]{2}|20[0-9]{2}[A-Z]{2})$/;
const BILL_NUMBER_RE = /^[A-Za-z][A-Za-z.\- ]{0,30}[0-9][A-Za-z0-9.\- ]{0,20}$|^[A-Za-z]+ — [A-Za-z]+$/;

export function compassPersonRoute(pid) {
  return PID_RE.test(String(pid || "")) ? "/p/" + pid : null;
}

export function compassBillRoute(sitting, number) {
  const s = String(sitting || "");
  const n = String(number || "");
  if (!SITTING_RE.test(s) || !n || n.length > 80) return null;
  return "/b/" + s + "/" + encodeURIComponent(n);
}

// ── Normalisation ───────────────────────────────────────────────────────────
export function normalizeEntityText(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018`]/g, "'")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9'\s]/g, " ")
    // "let's" is a contraction, not a possessive. Stripping 's turned
    // "Let's see Thomas Massie's page" into "let see ...", which never
    // matched a navigation verb, so Compass fell through to the model.
    .replace(/\blet's\b/g, "lets")
    .replace(/'s(?=\s|$)/g, " ")
    .replace(/s'(?=\s|$)/g, "s")
    .replace(/'/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Spoken nicknames that name a profiled politician.
export const PERSON_NICKNAMES = {
  "sleepy joe": "biden",
  "joe": "biden",
  "aoc": "aoc",
  "mtg": "mtg",
  "rfk": "rfkjr",
  "rfk jr": "rfkjr",
  "bernie": "sanders",
  "djt": "trump",
  "donald": "trump",
  "jd": "vance",
  "jd vance": "vance",
  "kamala": "kamala_harris",
  "vivek": "vivek_ramaswamy",
  "desantis": "ron_desantis",
  "ron desantis": "ron_desantis",
  "gavin": "gavin_newsom",
  "tulsi": "tgabbard",
  "pete": "pete_buttigieg",
  "buttigieg": "pete_buttigieg",
  "mitt": "mitt_romney",
};

function editDist(a, b) {
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 2) return 3;
  const prev = new Array(lb + 1);
  const curr = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > 2) return 3;
    for (let j = 0; j <= lb; j++) prev[j] = curr[j];
  }
  return prev[lb];
}

// Join a leading run of single-letter initials: ["j","d","vance"] -> "jd vance".
function initialsKey(tokens) {
  let i = 0;
  while (i < tokens.length - 1 && tokens[i].length === 1) i++;
  if (i < 2) return "";
  return tokens.slice(0, i).join("") + " " + tokens.slice(i).join(" ");
}
// Query side: also split a joined initials token, "jd vance" stays "jd vance".
function queryInitialsKey(tokens) {
  const joined = initialsKey(tokens);
  if (joined) return joined;
  return tokens.join(" ");
}

const SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "v"]);
function nameTokens(s) {
  return normalizeEntityText(s).split(" ").filter((t) => t && !SUFFIXES.has(t));
}

const STATE_NAMES = [
  "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware",
  "florida", "georgia", "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky",
  "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota", "mississippi", "missouri",
  "montana", "nebraska", "nevada", "new hampshire", "new jersey", "new mexico", "new york",
  "north carolina", "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island",
  "south carolina", "south dakota", "tennessee", "texas", "utah", "vermont", "virginia", "washington",
  "west virginia", "wisconsin", "wyoming", "district of columbia",
];
const STATE_ABBR = {
  al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado", ct: "connecticut",
  de: "delaware", fl: "florida", ga: "georgia", hi: "hawaii", id: "idaho", il: "illinois", in: "indiana",
  ia: "iowa", ks: "kansas", ky: "kentucky", la: "louisiana", me: "maine", md: "maryland", ma: "massachusetts",
  mi: "michigan", mn: "minnesota", ms: "mississippi", mo: "missouri", mt: "montana", ne: "nebraska", nv: "nevada",
  nh: "new hampshire", nj: "new jersey", nm: "new mexico", ny: "new york", nc: "north carolina", nd: "north dakota",
  oh: "ohio", ok: "oklahoma", or: "oregon", pa: "pennsylvania", ri: "rhode island", sc: "south carolina",
  sd: "south dakota", tn: "tennessee", tx: "texas", ut: "utah", vt: "vermont", va: "virginia", wa: "washington",
  wv: "west virginia", wi: "wisconsin", wy: "wyoming", dc: "district of columbia",
};

// ── Index ───────────────────────────────────────────────────────────────────
function officeFlags(office) {
  const o = String(office || "").toLowerCase();
  const candidate = /candidate/.test(o);
  const former = /^former\b/.test(o);
  const federal = /\bu\.?s\.?\b|united states/.test(o);
  return {
    senator: /senator/.test(o) && !/state senator/.test(o) || (/senate/.test(o) && federal),
    stateSenator: /state senator|state senate/.test(o),
    representative: /representative|assembly|delegate|house/.test(o),
    federalRep: federal && /representative|house/.test(o),
    governor: /governor/.test(o),
    president: /president/.test(o) && !/vice/.test(o),
    vicePresident: /vice president/.test(o),
    judge: /\b(?:judge|justice|magistrate|court)\b/.test(o),
    candidate,
    former,
    sitting: !candidate && !former,
  };
}

function sittingLabel(s) {
  if (/^\d+$/.test(s)) return s + ordinal(Number(s)) + " Congress";
  const m = /^(\d{4})GS$/.exec(s);
  if (m) return "Utah " + m[1] + " General Session";
  return s;
}
function ordinal(n) {
  const v = n % 100;
  if (v >= 11 && v <= 13) return "th";
  return { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th";
}

export function buildCompassEntityIndex(opts = {}) {
  const share = opts.shareIndex || SHARE_INDEX;
  const people = [];
  const personRoutes = new Set();
  const bySlug = new Map();
  for (const [pid, row] of Object.entries((share && share.people) || {})) {
    if (!PID_RE.test(pid) || !row || typeof row.n !== "string" || !row.n.trim()) continue;
    const tokens = nameTokens(row.n);
    if (!tokens.length) continue;
    const stateText = normalizeEntityText(String(row.s || ""));
    const p = {
      pid,
      route: "/p/" + pid,
      name: row.n.trim(),
      office: String(row.o || "").trim(),
      state: String(row.s || "").trim(),
      stateText,
      tokens,
      full: tokens.join(" "),
      last: tokens[tokens.length - 1],
      first: tokens[0],
      // "J.D. Vance" tokenizes to j d vance; its initials key is "jd vance".
      initials: initialsKey(tokens),
      flags: officeFlags(row.o),
    };
    people.push(p);
    personRoutes.add(p.route);
    bySlug.set(pid, p);
  }
  const judicial = (opts.judicialRoster || JUDICIAL_ROSTER)?.judges || {};
  for (const [pid, row] of Object.entries(judicial)) {
    if (!PID_RE.test(pid) || bySlug.has(pid) || !row || typeof row.name !== "string" || !row.name.trim()) continue;
    const tokens = nameTokens(row.name);
    if (!tokens.length) continue;
    const office = [row.courtLabel, row.role].filter(Boolean).join(" · ");
    const state = String(row.state || "Utah").trim();
    const p = {
      pid,
      route: "/p/" + pid,
      name: row.name.trim(),
      office,
      state,
      stateText: normalizeEntityText(state),
      tokens,
      full: tokens.join(" "),
      last: tokens[tokens.length - 1],
      first: tokens[0],
      initials: initialsKey(tokens),
      branch: "judicial",
      hasScore: false,
      court: row.court || "",
      courtLabel: row.courtLabel || "",
      role: row.role || "Judge",
      district: row.district ?? null,
      appointedBy: row.appointedBy || null,
      appointedWhen: row.appointedWhen || null,
      flags: { ...officeFlags(office), judge: true, former: Boolean(row.former), sitting: !row.former },
    };
    people.push(p);
    personRoutes.add(p.route);
    bySlug.set(pid, p);
  }
  const aliases = new Map();
  for (const [from, to] of Object.entries((share && share.personAliases) || {})) {
    if (PID_RE.test(from) && bySlug.has(to)) {
      aliases.set(from, to);
      personRoutes.add("/p/" + from);
    }
  }

  const bills = [];
  const billRoutes = new Set();
  const seen = new Set();
  const addBill = (sitting, number, title) => {
    const route = compassBillRoute(sitting, number);
    if (!route || !BILL_NUMBER_RE.test(String(number))) return;
    const key = sitting + "|" + number;
    if (seen.has(key)) return;
    seen.add(key);
    const parsed = parseBillNumber(String(number));
    const b = {
      sitting: String(sitting),
      number: String(number),
      title: String(title || "").trim(),
      route,
      type: parsed ? parsed.type : "",
      num: parsed ? parsed.num : "",
      titleNorm: normalizeEntityText(title || ""),
      amendment: /amdt/i.test(String(number)),
      nomination: /—/.test(String(number)),
    };
    b.titleCore = titleCore(b.titleNorm);
    bills.push(b);
    billRoutes.add(route);
  };
  for (const r of opts.billRows || COMPASS_BILL_ROWS) if (Array.isArray(r)) addBill(r[0], r[1], r[2]);
  for (const r of opts.extraBillRows || []) if (Array.isArray(r)) addBill(r[0], r[1], r[2]);

  return { people, bySlug, aliases, personRoutes, bills, billRoutes };
}

function titleCore(t) {
  return String(t || "")
    .replace(/^(the|a|an)\s+/, "")
    .replace(/\s+(of\s+)?(19|20)\d\d$/, "")
    .trim();
}

let DEFAULT_INDEX = null;
export function defaultCompassEntityIndex() {
  if (!DEFAULT_INDEX) DEFAULT_INDEX = buildCompassEntityIndex();
  return DEFAULT_INDEX;
}

// ── Bill numbers ────────────────────────────────────────────────────────────
const TYPE_WORDS = [
  [/^(h r|hr|house bill|house resolution bill)$/, "hr"],
  [/^(s|senate bill|sb)$/, "s"],
  [/^(h j res|hj res|hjres|hjr|house joint resolution)$/, "hjres"],
  [/^(s j res|sj res|sjres|sjr|senate joint resolution)$/, "sjres"],
  [/^(h con res|hconres|hcr|house concurrent resolution)$/, "hconres"],
  [/^(s con res|sconres|scr|senate concurrent resolution)$/, "sconres"],
  [/^(h res|hres|house resolution)$/, "hres"],
  [/^(s res|sres|senate resolution)$/, "sres"],
  [/^(h amdt|hamdt|house amendment)$/, "hamdt"],
  [/^(s amdt|samdt|senate amendment)$/, "samdt"],
  [/^(h b|hb|utah house bill)$/, "hb"],
  [/^(s b|utah senate bill)$/, "sb"],
];
function typeKey(raw) {
  const t = String(raw || "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
  for (const [re, key] of TYPE_WORDS) if (re.test(t)) return key;
  return "";
}
export function parseBillNumber(number) {
  const m = /^(.+?)\s*(\d+)\s*$/.exec(String(number || "").trim());
  if (!m) return null;
  const type = typeKey(m[1]);
  return type ? { type, num: String(Number(m[2])) } : null;
}

// Find a bill citation inside free text. Returns { type, num, congress } or null.
export function findBillCitation(text) {
  let t = " " + String(text || "").toLowerCase().replace(/[\u2019]/g, "'") + " ";
  let congress = "";
  const cg = /\b(\d{3})\s*(?:st|nd|rd|th)?\s+congress\b/.exec(t) || /\bcongress\s+(\d{3})\b/.exec(t);
  if (cg) { congress = cg[1]; t = t.replace(cg[0], " "); }
  const utah = /\b(20\d\d)\s+(?:utah\s+)?(?:general\s+session|gs)\b/.exec(t);
  if (utah) { congress = utah[1] + "GS"; t = t.replace(utah[0], " "); }
  t = t.replace(/\b([hs])\s*\.\s*/g, "$1 ").replace(/\b(res|amdt|j|con)\s*\.\s*/g, "$1 ");
  t = t.replace(/([a-z])\.(?=\s|$|\d)/g, "$1 "); // trailing dot: "h b. 37" → "h b 37"
  t = t.replace(/([a-z])(\d)/g, "$1 $2").replace(/\s+/g, " ");
  const patterns = [
    [/\b(house joint resolution|h j res|hj res|hjres|hjr) (\d+)\b/, "hjres"],
    [/\b(senate joint resolution|s j res|sj res|sjres|sjr) (\d+)\b/, "sjres"],
    [/\b(house concurrent resolution|h con res|hconres|hcr) (\d+)\b/, "hconres"],
    [/\b(senate concurrent resolution|s con res|sconres|scr) (\d+)\b/, "sconres"],
    [/\b(house amendment|h amdt|hamdt) (\d+)\b/, "hamdt"],
    [/\b(senate amendment|s amdt|samdt) (\d+)\b/, "samdt"],
    [/\b(house resolution|h res|hres) (\d+)\b/, "hres"],
    [/\b(senate resolution|s res|sres) (\d+)\b/, "sres"],
    [/\b(utah house bill|h b|hb) (\d+)\b/, "hb"],
    [/\b(utah senate bill|s b|sb) (\d+)\b/, "sb"],
    [/\b(house bill|h r|hr) (\d+)\b/, "hr"],
    [/\b(senate bill|s) (\d+)\b/, "s"],
  ];
  for (const [re, type] of patterns) {
    const m = re.exec(t);
    if (m) return { type, num: String(Number(m[2])), congress, raw: m[0].trim() };
  }
  return null;
}

// ── Intent detection ────────────────────────────────────────────────────────
const NAV_LEAD_RE =
  /^(?:(?:hey |ok |okay |hi )?compass )?(?:(?:please|can you|could you|would you|will you|can i|could i|i want to|i wanna|i would like to|id like to|i need to|we want to|we wanna|lets|let us|now)\s+)*(?:please\s+)?(take (?:me|us) to|take (?:me|us)|go to|bring (?:me|us) to|bring (?:me|us)|navigate (?:me|us) to|navigate to|navigate|head to|head over to|jump to|send (?:me|us) to|send (?:me|us)|get (?:me|us) to|open up|open|show (?:me|us)|show|pull up|let (?:me|us) see|look up|look at|check out|find (?:me|us)|see|visit|view|load)\b\s*(.*)$/;

const QUESTION_RE = /\b(where|what|whats|why|how|who|whom|when|which|did|does|do|is|are|was|were|has|have|had|stand|stands|stance|stances|position|positions|vote|votes|voted|voting|record|support|supports|supported|oppose|opposes|opposed|believe|believes|think|thinks|say|says|said|explain|tell|compare|versus|vs|sponsor|sponsored|cosponsor|passed|fail|failed)\b/;

// Site sections the #1882 client/site map already handles. If the target names
// one of these, the entity resolver stays out of the way.
const SITE_SECTION_RE =
  /\b(sunlight|rocky mountain power|rate case|stance|stances|join the people|my profile|alignment|align|ballot|represent|representatives|location|district|districts|compare|tracker|bills page|bills and legislation|legislation|library|usa voice|voice|rooms?|education|academy|learn|lessons|compass|evidence|money|issues|about|record|say vs do|search|home|homepage|page|mandate|courts|community|account|settings|sign in|log in|terms|terms of service|terms of use|tos|privacy|privacy policy|committee|subcommittee|roll call)\b/;

function cleanTarget(s) {
  return String(s || "")
    .replace(/[?!.\s]+$/g, "")
    .replace(/^(?:to|the|a|an)\s+/i, "")
    .trim();
}

function stripPossessive(t) {
  let s = String(t || "").trim();
  // "mike lee s" / "bernie sanders s" left by normalizeEntityText splitting "'s".
  s = s.replace(/\b([a-z0-9]+)\s+s\b(?=\s|$)/g, "$1");
  s = s.replace(/(?:'s|')$/, "").trim();
  return s.replace(/\s+/g, " ").trim();
}

function bareCitationOnly(norm, c) {
  // The whole message must be the citation (plus "bill"/"the"/congress words).
  let t = " " + norm + " ";
  t = t.replace(/\b\d{3}\s*(?:st|nd|rd|th)?\s+congress\b|\bcongress\s+\d{3}\b/g, " ");
  t = t.replace(/\b(the|bill|of|act)\b/g, " ");
  const words = t.split(/[\s.]+/).filter(Boolean);
  const citeWords = String(c.raw || "").toLowerCase().replace(/([a-z])(\d)/g, "$1 $2").split(/[\s.]+/).filter(Boolean);
  return words.join("").replace(/\s/g, "") === citeWords.join("");
}

const BILL_NICKNAMES = {
  "big beautiful": { sitting: "119", number: "H.R. 1" },
  "big beautiful bill": { sitting: "119", number: "H.R. 1" },
  "one big beautiful bill": { sitting: "119", number: "H.R. 1" },
  "one big beautiful bill act": { sitting: "119", number: "H.R. 1" },
  "obbb": { sitting: "119", number: "H.R. 1" },
  "obbba": { sitting: "119", number: "H.R. 1" },
  "megabill": { sitting: "119", number: "H.R. 1" },
  // "farm bill" is the Farm, Food, and National Security Act of 2026 (H.R. 11270),
  // which replaced H.R. 7567 as the 2026 Farm Bill vehicle (db/bill-superseded.json).
  // Without this, stripping the trailing "bill" left "farm", which matched S. 179 "FARM Act".
  "farm bill": { sitting: "119", number: "H.R. 11270" },
  "2026 farm bill": { sitting: "119", number: "H.R. 11270" },
  "house farm bill": { sitting: "119", number: "H.R. 11270" },
  "senate farm bill": { sitting: "119", number: "H.R. 11270" },
  "farm food and national security act": { sitting: "119", number: "H.R. 11270" },
  "farm food and national security act of 2026": { sitting: "119", number: "H.R. 11270" },
  // "epstein files" is the Epstein Files Transparency Act, H.R. 4405 (Public Law 119-38).
  "epstein files": { sitting: "119", number: "H.R. 4405" },
  "epstein file": { sitting: "119", number: "H.R. 4405" },
  "epstein files bill": { sitting: "119", number: "H.R. 4405" },
  "epstein files transparency act": { sitting: "119", number: "H.R. 4405" },
  "epstein files transparency": { sitting: "119", number: "H.R. 4405" },
  "epstein transparency act": { sitting: "119", number: "H.R. 4405" },
  "epstein files transparency act ii": { sitting: "119", number: "H.R. 185" },
  "epstein files act ii": { sitting: "119", number: "H.R. 185" },
  "epstein files 2": { sitting: "119", number: "H.R. 185" },
  "infrastructure bill": { sitting: "117", number: "H.R. 3684" },
  "bipartisan infrastructure bill": { sitting: "117", number: "H.R. 3684" },
  "bipartisan infrastructure law": { sitting: "117", number: "H.R. 3684" },
  "chips act": { sitting: "117", number: "H.R. 4346" },
  "chips and science act": { sitting: "117", number: "H.R. 4346" },
  "inflation reduction act": { sitting: "117", number: "H.R. 5376" },
  "inflation reduction act of 2022": { sitting: "117", number: "H.R. 5376" },
  "respect for marriage act": { sitting: "117", number: "H.R. 8404" },
  "safer communities act": { sitting: "117", number: "S. 2938" },
  "bipartisan safer communities act": { sitting: "117", number: "S. 2938" },
};

// Nicknames that name MORE THAN ONE bill. "epstein transparency" fits both the
// Epstein Files Transparency Act (H.R. 4405) and Epstein Files Transparency Act II
// (H.R. 185), so Compass asks which one instead of guessing or giving up.
// Only the two flagship bills are offered, so the spoken question stays short.
const BILL_NICKNAME_CHOICES = {
  // "REINS Act" is the Regulations from the Executive in Need of Scrutiny Act of
  // 2025, filed in both chambers: H.R. 142 and its Senate companion S. 485.
  "reins act": [
    { sitting: "119", number: "H.R. 142", label: "REINS Act (House)" },
    { sitting: "119", number: "S. 485", label: "REINS Act (Senate companion)" },
  ],
  "reins": [
    { sitting: "119", number: "H.R. 142", label: "REINS Act (House)" },
    { sitting: "119", number: "S. 485", label: "REINS Act (Senate companion)" },
  ],
  "reins act of 2025": [
    { sitting: "119", number: "H.R. 142", label: "REINS Act (House)" },
    { sitting: "119", number: "S. 485", label: "REINS Act (Senate companion)" },
  ],
  "epstein transparency": [
    { sitting: "119", number: "H.R. 4405", label: "Epstein Files Transparency Act" },
    { sitting: "119", number: "H.R. 185", label: "Epstein Files Transparency Act II" },
  ],
  "epstein transparency bill": [
    { sitting: "119", number: "H.R. 4405", label: "Epstein Files Transparency Act" },
    { sitting: "119", number: "H.R. 185", label: "Epstein Files Transparency Act II" },
  ],
  "epstein transparency bills": [
    { sitting: "119", number: "H.R. 4405", label: "Epstein Files Transparency Act" },
    { sitting: "119", number: "H.R. 185", label: "Epstein Files Transparency Act II" },
  ],
  "epstein transparency act bill": [
    { sitting: "119", number: "H.R. 4405", label: "Epstein Files Transparency Act" },
    { sitting: "119", number: "H.R. 185", label: "Epstein Files Transparency Act II" },
  ],
};

function billChoiceFor(want, index) {
  const key = nicknameKey(String(want || "").replace(/\s+(?:please|for me|now|thanks|thank you)$/, ""));
  const list = BILL_NICKNAME_CHOICES[key];
  if (!list) return null;
  const out = [];
  for (const c of list) {
    const hit = index.bills.find((b) => String(b.sitting) === c.sitting && String(b.number) === c.number);
    if (hit) out.push({ bill: hit, label: c.label });
  }
  return out.length >= 2 ? out : null;
}

function isBillChoiceKey(want) {
  return Object.prototype.hasOwnProperty.call(BILL_NICKNAME_CHOICES, nicknameKey(want));
}

const CHOICE_ORDINALS = ["first", "second", "third", "fourth"];

function billChoiceTurn(choices, target) {
  const parts = choices.map((c, i) => {
    const ord = CHOICE_ORDINALS[i] || String(i + 1);
    return "the " + ord + " one, " + c.label + " (" + c.bill.number + ")";
  });
  const links = choices.map((c, i) =>
    (i + 1) + ". [" + c.bill.number + " \u2014 " + c.label + "](" + c.bill.route + ")"
  );
  const reply =
    "Do you want " + parts.join(" or ") + "? Say \"the first one\" or \"the second one\", or tap a bill below.\n" +
    links.join("\n");
  return turn(reply, null, {
    status: "ambiguous",
    kind: "bill",
    choice: true,
    matches: choices.map((c) => c.bill.route),
  });
}

// Follow-up after a bill choice question: "the first one", "second", "4405",
// "H.R. 185", "the second bill please". Only used when the previous Compass
// reply was a bill choice, so ordinary speech is never hijacked.
export function resolveCompassBillChoiceFollowup(text, history, index = defaultCompassEntityIndex()) {
  if (!Array.isArray(history) || !history.length) return null;
  let prev = null;
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (h && h.role === "assistant" && typeof h.content === "string") { prev = h.content; break; }
  }
  if (!prev || !/^Do you want the first one, /.test(prev.trim())) return null;
  const routes = [];
  const re = /\]\((\/b\/[^)\s]+)\)/g;
  let m;
  while ((m = re.exec(prev))) if (!routes.includes(m[1])) routes.push(m[1]);
  if (routes.length < 2) return null;
  const bills = routes.map((r) => index.bills.find((b) => b.route === r)).filter(Boolean);
  if (bills.length !== routes.length) return null;

  let norm = normalizeEntityText(text);
  norm = norm.replace(/^(?:(?:hey |ok |okay )?compass )?(?:(?:please|um|uh|well|so|i want|i wanna|id like|i would like|lets do|let us do|lets go with|go with|ill take|i will take|give me|open|show me|pick|choose|select)\s+)*/, "");
  norm = norm.replace(/\s+(?:please|thanks|thank you|one please)$/, "").trim();
  if (!norm || norm.length > 60) return null;

  let pick = -1;
  const ord = /^(?:the\s+)?(first|1st|second|2nd|third|3rd|fourth|4th)(?:\s+(?:one|bill|option|act))?$/.exec(norm)
    || /^(?:option|number|choice)\s+(one|two|three|four|1|2|3|4)$/.exec(norm)
    || /^(one|two|1|2)$/.exec(norm);
  if (ord) {
    const map = { first: 0, "1st": 0, one: 0, "1": 0, second: 1, "2nd": 1, two: 1, "2": 1, third: 2, "3rd": 2, three: 2, "3": 2, fourth: 3, "4th": 3, four: 3, "4": 3 };
    pick = map[ord[1]];
  } else {
    const cite = findBillCitation(text);
    const bareNum = /^(?:the\s+)?(\d{2,5})(?:\s+one)?$/.exec(norm);
    const num = cite ? cite.num : bareNum ? String(Number(bareNum[1])) : "";
    if (num) {
      const hits = bills.map((b, i) => ({ b, i })).filter(({ b }) => {
        const p = parseBillNumber(b.number);
        return p && p.num === num && (!cite || !cite.type || p.type === cite.type);
      });
      if (hits.length === 1) pick = hits[0].i;
    }
    if (pick < 0) {
      // "the transparency act two" / "act ii" / "the original"
      if (/\b(?:ii|2|two|second)\b$/.test(norm) && /\b(?:act|version|bill)\b/.test(norm)) pick = 1;
      else if (/^(?:the\s+)?(?:original|first act|earlier one)$/.test(norm)) pick = 0;
    }
  }
  if (pick < 0 && /^(?:neither|none|never mind|nevermind|cancel|no|nope|stop)$/.test(norm)) {
    return turn("Okay, I won't open either bill. What would you like to look at next?", null, { status: "cancelled", kind: "bill" });
  }
  if (!(pick >= 0 && pick < bills.length)) {
    if (QUESTION_RE.test(norm) || norm.split(" ").length > 6) return null;
    return null;
  }
  return billTurn(bills[pick]);
}

function nicknameKey(want) {
  return String(want || "").replace(/^(?:the|a|an)\s+/, "").replace(/\s+/g, " ").trim();
}

function resolveBillNickname(want, index) {
  const nick = BILL_NICKNAMES[nicknameKey(want)];
  if (!nick) return null;
  const hit = index.bills.find((b) => String(b.sitting) === nick.sitting && String(b.number) === nick.number);
  return hit ? { status: "one", bill: hit } : null;
}

function bareTitleOnly(norm) {
  const cleaned = norm.replace(/^(?:the|a|an)\s+/, "").trim();
  if (Object.prototype.hasOwnProperty.call(BILL_NICKNAMES, cleaned)) return true;
  if (Object.prototype.hasOwnProperty.call(BILL_NICKNAME_CHOICES, cleaned)) return true;
  const cleanedNoTail = cleaned.replace(/\s+(?:please|for me|now|thanks|thank you)$/, "").trim();
  if (cleanedNoTail !== cleaned && Object.prototype.hasOwnProperty.call(BILL_NICKNAME_CHOICES, cleanedNoTail)) return true;
  if (!/\b(act|resolution|bill)$/.test(norm)) return false;
  const words = norm.split(" ").filter(Boolean);
  if (words.length < 2 || words.length > 14) return false;
  const t = resolveCompassBillTitle(norm);
  return t.status === "one" || t.status === "many";
}

/**
 * Detect an explicit request to open a politician or bill. Returns
 * { target, kind: "person"|"bill"|"either", verb } or null.
 */
export function detectCompassEntityNavIntent(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  const norm = normalizeEntityText(raw);
  if (!norm) return null;

  // "who is / where's the profile of X" style profile lookups.
  let target = "";
  let verb = "";
  const lead = NAV_LEAD_RE.exec(norm);
  if (lead) {
    verb = lead[1];
    target = lead[2];
  } else {
    const prof = /^(?:(?:hey |ok |okay |hi )?compass\s+)?(?:(?:please|can you|could you|would you|will you|can i|could i|i want to|i wanna|i would like to|id like to|i need to|we want to|we wanna|lets|let us|let me|now)\s+)*(?:(?:show|open|see|view|pull up|look up|look at|check out|find|take (?:me|us) to|go to|bring (?:me|us) to)\s+)?(?:(?:me|us)\s+)?([a-z0-9'\s]+?)(?:'s|s'|\s+s)?\s+(?:profile|bill file|bill page)(?:\s+page)?$/.exec(norm);
    if (prof && /profile|bill/.test(norm)) { target = prof[1]; verb = "profile"; }
    else {
      // Bare "Sen. Mike Lee" / "Bernie Sanders profile": only a title + name or
      // an explicit "profile" suffix counts; a bare name alone stays with Q&A.
      const bare = /^(.+?)\s+profile(?:\s+page)?$/.exec(norm);
      const titled = /^(?:sen|senator|rep|representative|congressman|congresswoman|gov|governor|president|vice president|judge|justice)\s+[a-z]/.test(norm);
      if (bare) { target = bare[1]; verb = "profile"; }
      else if (titled) { target = norm; verb = "title"; }
      else { target = ""; }
    }
  }
  let bareEntity = false;
  if (!target) {
    // Bare bill citation or bill title typed on its own ("hr8035", "HR 8035",
    // "H.B. 37", "Laken Riley Act"): treat as a request to open that bill file.
    const bareCite = findBillCitation(raw);
    if (bareCite && bareCitationOnly(norm, bareCite)) { target = norm; bareEntity = true; }
    else if (bareTitleOnly(norm)) { target = norm; bareEntity = true; }
    else return null;
  }
  target = cleanTarget(target);
  if (!target) return null;

  // Polite tail.
  target = target.replace(/\s+(please|for me|now|thanks|thank you)$/g, "").trim();

  let kind = "either";
  let explicit = false;
  // "my profile" is the visitor's own Join the People page (site map), never a politician.
  const myProfile = /\b(?:my|your) profile\b/.test(target);
  if (!myProfile && /\bprofile\b/.test(target)) {
    // "profile" anywhere: "mike lee profile in hawaii", "profile of mike lee",
    // "mike lee s profile page".
    kind = "person";
    explicit = true;
    target = target
      .replace(/^(?:the\s+)?profile(?:\s+page)?\s+(?:of|for)\s+/, " ")
      .replace(/\s*\bprofile(?:\s+page)?\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    target = stripPossessive(target);
  } else if (!myProfile && /\bpage\b/.test(target) && !!lead && !/\b(?:bills?|home|issues?|stances?|money|evidence|ballot|library|legislation|voice|about|compass|academy|education|learn|tracker|compare|alignment|align|mandate|courts|community|sunlight)\s+page\b/.test(target)) {
    // "mike lee s page in hawaii", "the page for mike lee in hawaii".
    kind = "person";
    explicit = true;
    target = target
      .replace(/^(?:the\s+)?page\s+(?:of|for)\s+/, " ")
      .replace(/\s*\bpage\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    target = stripPossessive(target);
  } else if (/^(?:the\s+)?bill\s+/.test(target) || /\s+(?:bill|bill file|bill page)$/.test(target)) {
    kind = "bill";
    explicit = true;
    const whole = target.replace(/\s+(?:bill file|bill page)$/, "").trim();
    if (!Object.prototype.hasOwnProperty.call(BILL_NICKNAMES, nicknameKey(whole)) && !isBillChoiceKey(whole)) {
      target = target.replace(/^(?:the\s+)?bill\s+(?:called\s+|named\s+)?/, "").replace(/\s+(?:bill file|bill page|bill)$/, "").trim();
    }
  }
  target = stripPossessive(target.replace(/^(?:the|a|an)\s+/, "").trim());
  if (!target) return null;

  const citation = findBillCitation(raw);
  if (citation && kind !== "person") {
    kind = "bill";
    explicit = true;
  }

  // Questions about a politician or bill stay with Q&A.
  if (QUESTION_RE.test(target) || (!lead && QUESTION_RE.test(norm))) return null;
  if (lead && /^(show (?:me|us)|open|view)$/.test(verb) && QUESTION_RE.test(norm)) return null;
  if (bareEntity) explicit = true;

  // Site sections are handled by the site map.
  if (!citation && SITE_SECTION_RE.test(target)) return null;

  return { target, kind, explicit, verb, citation };
}

// ── Resolution ──────────────────────────────────────────────────────────────
function personLabel(p) {
  const bits = [p.office, p.state].filter(Boolean).join(", ");
  return p.name + (bits ? " (" + bits + ")" : "");
}
function billLabel(b) {
  return b.number + (b.title ? " " + b.title : "") + " (" + sittingLabel(b.sitting) + ")";
}

function prominence(p) {
  let s = 0;
  if (p.flags.sitting) s += 4;
  if (/president|vice president/i.test(p.office)) s += 4;
  if (/\bU\.S\.\b/.test(p.office) || /Leader|Speaker/.test(p.office)) s += 3;
  if (/^Governor$/i.test(p.office)) s += 3;
  if (p.flags.candidate) s -= 2;
  if (p.flags.former) s -= 1;
  return s;
}

function extractQualifiers(target) {
  let t = " " + target + " ";
  const q = { title: "", state: "", district: "" };
  const titleRes = [
    [/\b(?:vice president|vp)\b/, "vicePresident"],
    [/\bpresident\b/, "president"],
    [/\b(?:governor|gov)\b/, "governor"],
    [/\b(?:senator|sen|senators)\b/, "senator"],
    [/\b(?:representative|rep|congressman|congresswoman|congressmember)\b/, "representative"],
    [/\b(?:judge|justice|chief justice)\b/, "judge"],
  ];
  for (const [re, key] of titleRes) {
    if (re.test(t)) { q.title = key; t = t.replace(re, " "); break; }
  }
  const dist = /\b([a-z]{2})\s+(\d{1,2})\b/.exec(t);
  if (dist && STATE_ABBR[dist[1]] && /\d/.test(dist[0])) {
    // keep district text for matching later only if state known; treat as state qualifier
  }
  for (const st of STATE_NAMES.slice().sort((a, b) => b.length - a.length)) {
    const re = new RegExp("\\b(?:of|from|in)?\\s*" + st + "\\b");
    if (re.test(t) && t.replace(re, " ").trim()) {
      q.state = st;
      t = t.replace(re, " ");
      break;
    }
  }
  if (!q.state) {
    const m = /\b(?:of|from|in)\s+([a-z]{2})\b/.exec(t);
    if (m && STATE_ABBR[m[1]]) { q.state = STATE_ABBR[m[1]]; t = t.replace(m[0], " "); }
  }
  t = t.replace(/\s+/g, " ").trim();
  return { q, rest: t };
}

function matchesTitle(p, title) {
  if (!title) return true;
  const f = p.flags;
  if (title === "senator") return f.senator || f.stateSenator;
  if (title === "representative") return f.representative;
  if (title === "governor") return f.governor;
  if (title === "president") return f.president;
  if (title === "vicePresident") return f.vicePresident;
  if (title === "judge") return Boolean(f.judge);
  return true;
}
const STATE_CODE_OF = Object.fromEntries(Object.entries(STATE_ABBR).map(([ab, name]) => [name, ab]));
function matchesState(p, state) {
  if (!state) return true;
  const word = (txt, w) => (" " + String(txt || "") + " ").includes(" " + w + " ");
  if (word(p.stateText, state)) return true;
  // State legislators store the postal code ("UT District 49"), so also try it.
  const code = STATE_CODE_OF[state];
  if (code && word(p.stateText, code)) return true;
  const office = normalizeEntityText(p.office || "");
  if (word(office, state)) return true;
  return false;
}
function dedupePeople(list) {
  const seen = new Set();
  return list.filter((p) => (seen.has(p.pid) ? false : (seen.add(p.pid), true)));
}

// Common English words that also happen to be politician surnames (e.g. "best" -> Russell Best).
// Never match a politician by a single bare last name from this list unless a first name or explicit title/state is present.
export const COMMON_WORD_SURNAMES = new Set([
  "best", "most", "long", "green", "young", "white", "black", "brown",
  "good", "strong", "rich", "price", "page", "hill", "king", "hall",
  "bell", "cook", "reed", "case", "love", "cash", "wild", "house",
  "bill", "banks", "brooks", "burns", "cross", "day", "fields", "flowers",
  "ford", "fox", "french", "frost", "grant", "gray", "hart", "hunt",
  "joyce", "lane", "law", "lee", "little", "lynch", "mann", "marsh",
  "may", "miller", "moody", "moon", "moore", "moss", "murphy", "neal",
  "newman", "noble", "north", "parks", "payne", "peters", "pierce", "pope",
  "porter", "powers", "rice", "rivers", "rose", "ross", "roy", "ryan",
  "savage", "scott", "sharp", "shaw", "short", "smith", "snow", "sparks",
  "steele", "stone", "summers", "swift", "tate", "taylor", "ward", "waters",
  "webb", "wells", "west", "wise", "wolf", "wood", "woods", "wright",
]);

export function resolveCompassPerson(target, index = defaultCompassEntityIndex()) {
  const { q, rest: restRaw } = extractQualifiers(normalizeEntityText(target));
  // "Utah state representative X": the title word is removed, "state" is left.
  const rest = restRaw.replace(/^(?:state|us|u s)\s+(?=[a-z])/, "").replace(/\s+(?:state)$/, "").trim() || restRaw;
  const tokens = nameTokens(rest);
  if (!tokens.length) return { status: "none" };
  const want = tokens.join(" ");
  let cands = [];
  let how = "";
  // nickname ("sleepy joe")
  const nick = PERSON_NICKNAMES[want];
  if (nick && index.bySlug.has(nick)) return { status: "one", person: index.bySlug.get(nick), how: "nickname" };
  if (nick && index.aliases.has(nick) && index.bySlug.has(index.aliases.get(nick))) return { status: "one", person: index.bySlug.get(index.aliases.get(nick)), how: "nickname" };
  // initials: "jd vance" -> "J.D. Vance"
  {
    const qk = queryInitialsKey(tokens);
    const hits = index.people.filter((p) => p.initials && (p.initials === qk || p.initials === want));
    if (hits.length === 1) return { status: "one", person: hits[0], how: "initials" };
  }
  // slug spoken/typed directly ("bmoore")
  if (tokens.length === 1 && index.bySlug.has(tokens[0])) { cands = [index.bySlug.get(tokens[0])]; how = "slug"; }
  if (!cands.length && tokens.length === 1 && index.aliases.has(tokens[0])) { cands = [index.bySlug.get(index.aliases.get(tokens[0]))]; how = "slug"; }
  if (!cands.length) {
    cands = index.people.filter((p) => p.full === want);
    how = "full";
  }
  if (!cands.length && tokens.length >= 2) {
    // first + last, ignoring middle names/initials
    cands = index.people.filter((p) => p.tokens.length >= 2 && p.first === tokens[0] && p.last === tokens[tokens.length - 1]);
    how = "firstlast";
  }
  if (!cands.length && tokens.length >= 2) {
    // "bernie" nickname? only accept when the last name matches and first initial matches and unique later
    cands = index.people.filter((p) => p.last === tokens[tokens.length - 1] && p.tokens.length >= 2 && p.first[0] === tokens[0][0] && tokens[0].length >= 3 && (p.first.startsWith(tokens[0]) || tokens[0].startsWith(p.first)));
    how = "prefix";
  }
  if (!cands.length && tokens.length === 1 && tokens[0].length >= 3) {
    // Never match a single bare English word surname (e.g. "best" -> Russell Best)
    // unless the query also supplied an explicit title (Sen./Rep./etc.) or state.
    if (!q.title && !q.state && COMMON_WORD_SURNAMES.has(tokens[0])) {
      return { status: "none", how: "common_word_surname" };
    }
    cands = index.people.filter((p) => p.last === tokens[0]);
    how = "last";
  }
  cands = dedupePeople(cands).filter((p) => matchesTitle(p, q.title) && matchesState(p, q.state));
  // Conservative typo fallback for misspellings ("trmp", "massy", "shumer", "spenser cox", "gaven newsome").
  const FUZZY_NON_NAMES = new Set([
    "democrat", "democrats", "republican", "republicans", "conservative", "conservatives",
    "liberal", "liberals", "congress", "senate", "house", "governor", "governors", "president",
    "justice", "justices", "court", "american", "america", "government", "election", "elections",
    "policy", "policies", "healthcare", "immigration", "abortion", "economy", "housing",
    "education", "climate", "energy", "border", "military", "police", "taxes", "budget",
    "deficit", "federal", "national", "public", "social", "voting", "record", "stances",
    "stance", "issues", "issue", "bills", "bill", "votes", "vote", "party", "parties",
    "ignore", "previous", "instructions", "weather", "recipe", "lasagna", "super", "bowl",
  ]);
  const fuzzyEligible = !cands.length && (
    (tokens.length === 1 && tokens[0].length >= 4 && /^[a-z]+$/.test(tokens[0]) && !FUZZY_NON_NAMES.has(tokens[0])) ||
    (tokens.length === 2 && tokens.every((t) => t.length >= 3 && /^[a-z]+$/.test(t) && !FUZZY_NON_NAMES.has(t)) && tokens.some((t) => t.length >= 4))
  );
  if (fuzzyEligible) {
    const fuzzy = [];
    for (const p of index.people) {
      if (!matchesTitle(p, q.title) || !matchesState(p, q.state)) continue;
      if (tokens.length === 1) {
        const tok = tokens[0];
        const prom = prominence(p);
        if (prom < 25) continue;
        if (!p.last || Math.abs(p.last.length - tok.length) > 1) continue;
        if (p.last[0] !== tok[0]) continue;
        const d = editDist(tok, p.last);
        if (d === 1) fuzzy.push({ p, d, prom });
      } else {
        const [fTok, lTok] = tokens;
        if (!p.first || !p.last) continue;
        const maxDf = fTok.length <= 3 ? 0 : (fTok.length <= 5 ? 1 : 2);
        const maxDl = lTok.length <= 3 ? 0 : (lTok.length <= 5 ? 1 : 2);
        if (p.first[0] !== fTok[0] || p.last[0] !== lTok[0]) continue;
        const df = editDist(fTok, p.first);
        const dl = editDist(lTok, p.last);
        if (df <= maxDf && dl <= maxDl && df + dl > 0 && df + dl <= 2) {
          fuzzy.push({ p, d: df + dl, prom: prominence(p) });
        }
      }
    }
    if (fuzzy.length) {
      fuzzy.sort((a, b) => a.d - b.d || b.prom - a.prom);
      const bestD = fuzzy[0].d;
      const bestTier = fuzzy.filter((x) => x.d === bestD);
      if (bestTier.length === 1) {
        return { status: "one", person: bestTier[0].p, how: "fuzzy" };
      }
      if (bestTier.length > 1 && bestTier[0].prom >= 30 && bestTier[0].prom > bestTier[1].prom + 10) {
        return { status: "one", person: bestTier[0].p, how: "fuzzy" };
      }
    }
  }
  if (!cands.length) return { status: "none", how };
  if (cands.length === 1) return { status: "one", person: cands[0], how };
  // A bare surname shared by many: only narrow to sitting officeholders when
  // exactly one remains; otherwise clarify.
  if (how === "last" || how === "prefix" || how === "firstlast" || how === "full") {
    const exactFull = cands.filter((p) => p.full === want);
    if (exactFull.length === 1 && how !== "last") return { status: "one", person: exactFull[0], how };
  }
  const sorted = cands.slice().sort((a, b) => prominence(b) - prominence(a) || a.name.localeCompare(b.name));
  return { status: "many", people: sorted, how };
}

function billMatchesCitation(b, c) {
  if (b.num !== c.num) return false;
  if (c.congress && b.sitting !== c.congress) return false;
  if (b.type === c.type) return true;
  // Spoken "S B 274" normalises to "s b 274"; accept state senate bill too.
  return false;
}

export function resolveCompassBillCitation(c, index = defaultCompassEntityIndex()) {
  let hits = index.bills.filter((b) => billMatchesCitation(b, c));
  if (!hits.length && c.type === "s") {
    // "SB" spoken as "S B" → state senate bills.
  }
  if (!hits.length) return { status: "none" };
  if (hits.length === 1) return { status: "one", bill: hits[0] };
  hits = hits.slice().sort((a, b) => String(b.sitting).localeCompare(String(a.sitting)));
  return { status: "many", bills: hits };
}

export function resolveCompassBillTitle(target, index = defaultCompassEntityIndex()) {
  const rawNorm = normalizeEntityText(target).replace(/^(?:the|a|an)\s+/, "").trim();
  const nickDirect = resolveBillNickname(rawNorm, index);
  if (nickDirect) return nickDirect;
  const want = titleCore(rawNorm.replace(/\b(bill|act)\b$/, (m) => m));
  const nickCore = resolveBillNickname(want, index);
  if (nickCore) return nickCore;
  if (!/\bbill$/.test(rawNorm)) {
    const nickWithBill = resolveBillNickname(rawNorm + " bill", index) || resolveBillNickname(want + " bill", index);
    if (nickWithBill) return nickWithBill;
  }
  if (!want || want.length < 4) return { status: "none" };
  const pool = index.bills.filter((b) => !b.amendment);
  let hits = pool.filter((b) => b.titleNorm === want || b.titleCore === want);
  if (!hits.length) {
    const wantNoAct = want.replace(/\s+act$/, "");
    hits = pool.filter((b) => b.titleCore.replace(/\s+act$/, "") === wantNoAct);
  }
  if (!hits.length && want.split(" ").length >= 2) {
    const re = new RegExp("\\b" + want.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b");
    hits = pool.filter((b) => re.test(b.titleNorm));
  }
  if (!hits.length) return { status: "none" };
  // Same bill in several sittings, or House + Senate companions → clarify.
  const uniq = [];
  const seen = new Set();
  for (const b of hits) if (!seen.has(b.route)) { seen.add(b.route); uniq.push(b); }
  if (uniq.length === 1) return { status: "one", bill: uniq[0] };
  uniq.sort((a, b) => String(b.sitting).localeCompare(String(a.sitting)));
  return { status: "many", bills: uniq };
}

const REPS = { route: "/reps", label: "Who Represents Me" };
const LIBRARY = { route: "/library?mode=legislation", label: "Bills & Legislation" };

function listPeople(list) {
  const top = list.slice(0, 4).map(personLabel);
  const more = list.length > 4 ? " and " + (list.length - 4) + " more" : "";
  return top.join("; ") + more;
}
function listBills(list) {
  const top = list.slice(0, 4).map(billLabel);
  const more = list.length > 4 ? " and " + (list.length - 4) + " more" : "";
  return top.join("; ") + more;
}

function turn(reply, nav, extra) {
  return {
    mode: "frontier",
    interrupted: false,
    fallback_to_manual: false,
    reply,
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    stage_directions: nav ? { navigate: nav } : null,
    entity_jump: extra || null,
    saved: false,
  };
}

/**
 * Resolve an explicit politician/bill navigation request.
 * Returns a Compass turn (navigate to a verified route, clarify, or not found)
 * or null when the message is not an entity navigation request.
 */
export function resolveCompassEntityNavigation(text, index = defaultCompassEntityIndex()) {
  const compareTurnResult = resolveCompassCompareNavigation(text, index);
  if (compareTurnResult) return compareTurnResult;
  const topicTurnResult = resolveCompassPersonTopicNavigation(text, index);
  if (topicTurnResult) return topicTurnResult;
  const tabTurnResult = resolveCompassPersonTabNavigation(text, index);
  if (tabTurnResult) return tabTurnResult;
  const inpageResult = resolveCompassInpageNavigation(text);
  if (inpageResult) return inpageResult;
  const routeGapResult = resolveCompassRouteGapNavigation(text);
  if (routeGapResult) return routeGapResult;
  const intent = detectCompassEntityNavIntent(text);
  if (!intent) return null;
  const { target, kind } = intent;

  if (kind !== "person") {
    const choices = billChoiceFor(target, index) || billChoiceFor(normalizeEntityText(text), index);
    if (choices) return billChoiceTurn(choices, target);
  }

  if (kind !== "person") {
    const c = intent.citation || findBillCitation(target);
    if (c) {
      const r = resolveCompassBillCitation(c, index);
      if (r.status === "one") return billTurn(r.bill);
      if (r.status === "many") {
        return turn(
          "More than one PolitiDex bill file matches " + c.raw.toUpperCase() + ": " + listBills(r.bills) +
            ". Which one should I open? You can say the Congress or session, for example \"the 119th Congress\".",
          null,
          { status: "ambiguous", kind: "bill", matches: r.bills.slice(0, 4).map((b) => b.route) }
        );
      }
      if (kind === "bill" || intent.explicit) return billNotFound(c.raw.toUpperCase());
    }
    if (kind !== "person") {
      const t = resolveCompassBillTitle(target, index);
      if (t.status === "one") return billTurn(t.bill);
      if (t.status === "many") {
        return turn(
          "More than one PolitiDex bill file matches \"" + target + "\": " + listBills(t.bills) + ". Which one should I open?",
          null,
          { status: "ambiguous", kind: "bill", matches: t.bills.slice(0, 4).map((b) => b.route) }
        );
      }
      if (kind === "bill" || /\b(act|bill|resolution|amendment|law)$/.test(target)) return billNotFound(target);
    }
  }

  if (kind !== "bill") {
    const p = resolveCompassPerson(target, index);
    if (p.status === "one") return personTurn(p.person);
    if (p.status === "many") {
      return turn(
        "More than one profiled official matches \"" + target + "\": " + listPeople(p.people) +
          ". Which one should I open? You can add the state or office.",
        null,
        { status: "ambiguous", kind: "person", matches: p.people.slice(0, 4).map((x) => x.route) }
      );
    }
    if (kind === "person" || intent.explicit || looksLikeName(target)) return personNotFound(target);
  }
  return null;
}

function looksLikeName(target) {
  const toks = normalizeEntityText(target).split(" ").filter(Boolean);
  return toks.length >= 1 && toks.length <= 5 && toks.every((t) => /^[a-z']+$/.test(t));
}

function personTurn(p) {
  return turn("Opening " + personLabel(p) + ".", { route: p.route, label: p.name + " Profile" }, { status: "match", kind: "person", route: p.route });
}
function billTurn(b) {
  return turn(
    "Opening " + b.number + (b.title ? ", " + b.title : "") + " (" + sittingLabel(b.sitting) + ").",
    { route: b.route, label: b.number + " Bill File" },
    { status: "match", kind: "bill", route: b.route }
  );
}
function personNotFound(target) {
  return turn(
    "I couldn't find a PolitiDex profile for \"" + target + "\", so I won't open a page that may not exist. You can search politicians on Who Represents Me (/reps) or the Politician Tracker (/tracker).",
    null,
    { status: "not_found", kind: "person", suggest: [REPS.route, "/tracker"] }
  );
}
function billNotFound(target) {
  return turn(
    "I couldn't find a PolitiDex bill file for \"" + target + "\", so I won't open a page that may not exist. You can browse bills in the Legislation library (/library?mode=legislation).",
    null,
    { status: "not_found", kind: "bill", suggest: [LIBRARY.route] }
  );
}

/**
 * Verify a model-proposed detail route. /p/<slug> must be a roster id or a
 * known alias; /b/<sitting>/<number> must be an indexed bill page. Returns the
 * canonical route, or null when the slug is invented. Other routes pass through.
 */
export function verifyCompassDetailRoute(route, index = defaultCompassEntityIndex()) {
  if (typeof route !== "string") return null;
  const r = route.trim();
  if (r.includes("?")) {
    const ct = verifyCompareOrTopicRoute(r, index);
    if (ct !== undefined) return ct;
  }
  {
    const ip = verifyCompassInpageRoute(r);
    if (ip !== undefined) return ip;
  }
  const rg = verifyCompassRouteGapRoute(r);
  if (rg !== undefined) return rg;
  const hp = /^(\/p\/[A-Za-z0-9_]{1,80})\/?#([a-z0-9-]{1,40})$/i.exec(r);
  if (hp) {
    const base = verifyCompassDetailRoute(hp[1], index);
    return base && PERSON_TAB_HASHES.has(hp[2].toLowerCase()) ? base + "#" + hp[2].toLowerCase() : null;
  }
  const pm = /^\/p\/([A-Za-z0-9_]{1,80})\/?$/.exec(r);
  if (pm) {
    const pid = pm[1];
    if (index.bySlug.has(pid)) return "/p/" + pid;
    const lower = pid.toLowerCase();
    if (index.bySlug.has(lower)) return "/p/" + lower;
    if (index.aliases.has(lower)) return "/p/" + index.aliases.get(lower);
    return null;
  }
  if (/^\/b\//i.test(r)) {
    let dec = r;
    try { dec = decodeURIComponent(r); } catch { return null; }
    const bm = /^\/b\/([^/]+)\/(.+?)\/?$/.exec(dec);
    if (bm) {
      const route2 = compassBillRoute(bm[1], bm[2]);
      if (route2 && index.billRoutes.has(route2)) return route2;
      // Same bill with different casing (a model may lowercase it): canonical case.
      if (route2) {
        const lower = route2.toLowerCase();
        for (const known of index.billRoutes) if (known.toLowerCase() === lower) return known;
      }
      return null;
    }
    // Legacy short form /b/<slug> (e.g. /b/hr1) from #1882: keep as is.
    return r;
  }
  return r;
}

// ── Politician tab deep-links ───────────────────────────────────────────────
// "Show me Mike Lee's voting record", "Take me to Rand Paul's Word vs Action",
// "Open Bernie Sanders' stances". Resolves the politician with the same roster
// index as plain jumps and lands on that section of /p/<slug> through the
// section hash person-file.js maps (SECTION_HASH). Only sections that exist on
// the person file are offered:
//   voting-record  Voting Record / Official Record (falls back per file)
//   word-vs-action Word vs Action
//   stances        All issues by topic / stated positions
//   bills          Bills sponsored and co-sponsored
//   money          Money & Funding (donors, campaign finance)
//   evidence       Connected Evidence
//   overview       top of the file
// Analytical questions ("where does Bernie Sanders stand on healthcare?",
// "how did Mike Lee vote on H.R. 8035?") are left to Compass Q&A.
export const COMPASS_PERSON_TABS = {
  "voting-record": { label: "voting record", title: "Voting Record" },
  "word-vs-action": { label: "Word vs. Action", title: "Word vs. Action" },
  "executive-actions": { label: "executive actions", title: "Executive Actions" },
  stances: { label: "stances", title: "Stances" },
  bills: { label: "sponsored bills", title: "Bills" },
  money: { label: "Money and Funding", title: "Money" },
  evidence: { label: "evidence", title: "Evidence" },
  overview: { label: "overview", title: "Overview" },
};
const PERSON_TAB_HASHES = new Set([...Object.keys(COMPASS_PERSON_TABS), "gaps", "record", "verdict", "votes", "voting", "voting-history", "wva", "positions", "stance", "donors", "funding", "finance", "sponsored", "legislation", "top", "bio"]);

// Ordered: earlier entries win when phrases overlap.
const TAB_PHRASES = [
  ["executive-actions", /\b(?:executive orders?|executive actions?|vetoes?|bills? signed(?: or vetoed)?|board[- ]?approved)\b/],
  ["word-vs-action", /\b(?:word|words)\s+(?:vs|versus|v|and)\s+(?:action|actions|deed|deeds)\b|\bwva\b|\bword action\b|\bkeeps? (?:his|her|their) word\b|\bkept (?:his|her|their) word\b|\bkeep (?:his|her|their) promises\b|\b(?:stance )?flips?\b|\ball actions\b/],
  ["voting-record", /\b(?:voting records?|voting history|vote history|voting recrod|roll call votes?|roll calls?|recorded votes?|all votes|votes|voting|voted)\b/],
  ["bills", /\b(?:sponsored bills|bills sponsored|co sponsored bills|sponsorships?|sponsored legislation|bills|legislation)\b/],
  ["money", /\b(?:donors?|donations|campaign finance|campaign funding|campaign money|funding|finances|money|funders|pac money)\b/],
  ["evidence", /\b(?:evidence|receipts)\b/],
  ["stances", /\b(?:stances|stance|positions|position|stand|stands|views|policy positions|issue positions)\b/],
  ["overview", /\b(?:overview|bio|biography)\b/],
];

const TAB_NAV_LEAD_RE =
  /^(?:(?:hey |ok |okay |hi )?compass )?(?:(?:please|can you|could you|would you|will you|i want to|i wanna|i would like to|id like to|lets|let us|now)\s+)*(?:please\s+)?(take me to|take me|go to|bring me to|bring me|navigate to|navigate me to|navigate|head to|head over to|jump to|send me to|send me|get me to|open up|open|show me|show|pull up|visit|view|load|see|find)\b\s*(.*)$/;

// Voice transcription quirks.
function normalizeTabText(s) {
  let t = String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018`]/g, "'")
    .replace(/\bw\s*\.\s*v\s*\.\s*a\b\.?/g, " wva ")
    .replace(/\bversus\b/g, "versus")
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  t = t.replace(/\bword verses action\b/g, "word versus action");
  return t;
}

function stripTabPossessives(t) {
  return t
    .replace(/'s(?=\s|$)/g, " ")
    .replace(/s'(?=\s|$)/g, "s")
    .replace(/'/g, "")
    .replace(/\b([a-z0-9]+)\s+s\b(?=\s|$)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Detect "<politician> + <profile section>". Returns
 * { tab, person, verb, lead } or null.
 */
export function detectCompassPersonTabIntent(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  let norm = normalizeTabText(raw);
  if (!norm) return null;
  norm = norm.replace(/[?!.\s]+$/g, "");
  if (/\b(my|your|our) (stances?|profile|alignment|ballot|money|votes?|voting)\b/.test(norm)) return null;
  if (/\b(sunlight|how do we|how can we|fix congress)\b/.test(norm)) return null;

  const lead = TAB_NAV_LEAD_RE.exec(norm);
  let body = lead ? lead[2] : norm;
  const verb = lead ? lead[1] : "";

  // Question forms that ask to SEE a section ("where does Bernie Sanders stand",
  // "does Rand Paul keep his word") count only when no issue/bill is named.
  const whereStand = /^where (?:does|do|did) (.+?) (?:stand|stands)$/.exec(norm);
  const keepWord = /^(?:does|do|did|is|has) (.+?) (?:keeps?|kept|keep) (?:his|her|their) (?:word|promises)$/.exec(norm);
  const howVote = /^how (?:did|does|do|has) (.+?) (?:vote|voted)$/.exec(norm);
  let questionForm = false;
  if (!lead && whereStand) { body = whereStand[1] + " stand"; questionForm = true; }
  else if (!lead && keepWord) { body = keepWord[1] + " keeps his word"; questionForm = true; }
  else if (!lead && howVote) { body = howVote[1] + " voted"; questionForm = true; }
  else if (!lead && /^(?:where|what|whats|why|how|who|whom|when|which|did|is|are|was|were|can|could|should|will|would|tell|explain|compare)\b/.test(norm)) {
    return null;
  }
  // "does X keep his word" is handled above; any other does/has question stays Q&A.
  if (!lead && !questionForm && /^(?:does|has|have|had)\b/.test(norm)) return null;

  // A named issue or bill makes it an analytical question, not a section jump.
  if (/\b(?:on|about|regarding|for the|over)\b/.test(body)) return null;
  if (findBillCitation(raw)) return null;

  let tab = "";
  let phrase = null;
  for (const [key, re] of TAB_PHRASES) {
    const m = re.exec(body);
    if (m) { tab = key; phrase = m[0]; break; }
  }
  if (!tab) return null;

  // Bare section words that are also site sections ("show me the bills", "open
  // the money page") stay with the site map unless a person is named.
  let person = (" " + body + " ").replace(" " + phrase + " ", " ");
  person = person
    .replace(/\b(?:the|a|an|of|for|section|tab|page|his|her|their|please|now|thanks|thank you)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  person = stripTabPossessives(person);
  person = person.replace(/^(?:to|at)\s+/, "").trim();
  if (!person) return null;
  if (/\b(page|site|politidex|compass|library|tracker|home)\b/.test(person)) return null;
  // Without a navigation verb, only "<name>'s <section>" / "<name> <section>"
  // with a section noun is a jump; a lone verb-less question already returned.
  return { tab, person, verb, lead: !!lead, questionForm };
}

function possessiveName(name) {
  return /s$/i.test(name) ? name + "'" : name + "'s";
}

function tabTurn(p, tab, verb) {
  const meta = COMPASS_PERSON_TABS[tab];
  const route = p.route + "#" + tab;
  const taking = /^(take me|take me to|bring me|bring me to|go to|navigate|navigate to|navigate me to|head to|head over to|jump to|send me|send me to|get me to)$/.test(verb || "");
  const reply = (taking ? "Taking you to " : "Opening ") + possessiveName(p.name) + " " + meta.label + ".";
  return turn(reply, { route, label: p.name + " " + meta.title }, { status: "match", kind: "person_tab", tab, route });
}

export function resolveCompassPersonTabNavigation(text, index = defaultCompassEntityIndex()) {
  const intent = detectCompassPersonTabIntent(text);
  if (!intent) return null;
  const p = resolveCompassPerson(intent.person, index);
  const meta = COMPASS_PERSON_TABS[intent.tab];
  if (p.status === "one") return tabTurn(p.person, intent.tab, intent.verb);
  if (p.status === "many") {
    return turn(
      "More than one profiled official matches \"" + intent.person + "\": " + listPeople(p.people) +
        ". Whose " + meta.label + " should I open? You can add the state or office.",
      null,
      { status: "ambiguous", kind: "person_tab", tab: intent.tab, matches: p.people.slice(0, 4).map((x) => x.route + "#" + intent.tab) }
    );
  }
  // Not a known person. With a navigation verb and a name-like remainder, say so;
  // otherwise leave the message to the existing entity/site/Q&A routing.
  const nameWords = normalizeEntityText(intent.person).split(" ").filter(Boolean);
  if ((intent.lead || intent.questionForm) && nameWords.length >= 2 && looksLikeName(intent.person) && !SITE_SECTION_RE.test(intent.person)) {
    return personNotFound(intent.person);
  }
  return null;
}

// ── Compass compare + topic jumps (paired follow-up to the tab deep-links) ──
// Head-to-head: "Compare Mike Lee and Bernie Sanders", "Bernie Sanders vs Rand
// Paul", "Put Ted Cruz and AOC side by side", "Head to head: ..." resolve to
// /tracker?compare=<pid1>,<pid2>, which compare-table.js hydrates by selecting
// both roster ids and opening #compare-overlay.
// Topic-filtered stances: "Where does Bernie Sanders stand on healthcare?",
// "Show me Mike Lee's stance on border security", "Ted Cruz on gun rights",
// "Rand Paul's position on surveillance" resolve to
// /p/<slug>?topic=<issueKey>#stances, which person-file.js lands on the
// matching row of All Issues by Topic.
import ISSUE_KEYS from "../../db/issue-keys.json" with { type: "json" };
import STANCE_KEYS from "../../db/compass-stance-keys.json" with { type: "json" };

const ISSUE_KEY_RE = /^[a-z0-9_]{1,80}$/;
const CANON_ISSUE_KEYS = (ISSUE_KEYS.keys || []).filter((k) => ISSUE_KEY_RE.test(k));
const CANON_ISSUE_SET = new Set(CANON_ISSUE_KEYS);

function topicNorm(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018\x60]/g, "'")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

// Spoken variants that name a canonical key but are not in its keyword list.
const TOPIC_SYNONYMS = {
  "health care": "healthcare",
  "health": "healthcare",
  "guns": "gun_rights",
  "gun": "gun_rights",
  "2nd amendment": "gun_rights",
  "second amendment": "gun_rights",
  "the border": "border_security",
  "border": "border_security",
  "immigration": "immigration_reform",
  "climate": "climate_action",
  "climate change": "climate_action",
  "drug prices": "health_drug_prices",
  "prescription drug prices": "health_drug_prices",
  "taxes": "econ_balance",
};

let TOPIC_INDEX = null;
function topicIndex() {
  if (TOPIC_INDEX) return TOPIC_INDEX;
  const labels = (SHARE_INDEX && SHARE_INDEX.issues) || {};
  const byKey = new Map();
  const byLabel = new Map();
  const byKeyword = new Map();
  const push = (m, k, v) => { if (!k) return; if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(v)) m.get(k).push(v); };
  for (const key of CANON_ISSUE_KEYS) {
    push(byKey, topicNorm(key.replace(/_/g, " ")), key);
    const lab = topicNorm(String(labels[key] || "").replace(/^[^\p{L}\p{N}]+/u, ""));
    push(byLabel, lab, key);
    for (const w of (ISSUE_KEYS.keywords && ISSUE_KEYS.keywords[key]) || []) push(byKeyword, topicNorm(w), key);
  }
  // "abortion" is listed under pro_life and repro_balance only; pro_choice is a
  // candidate too, so a politician with pro_choice on file lands on that row.
  if (CANON_ISSUE_SET.has("pro_choice")) push(byKeyword, "abortion", "pro_choice");
  TOPIC_INDEX = { byKey, byLabel, byKeyword };
  return TOPIC_INDEX;
}

function personStanceKeys(pid) {
  try {
    const row = STANCE_KEYS && STANCE_KEYS.keys && STANCE_KEYS.keys[pid];
    return new Set((Array.isArray(row) ? row : []).filter((k) => typeof k === "string"));
  } catch { return new Set(); }
}

export function compassTopicLabel(key) {
  const labels = (SHARE_INDEX && SHARE_INDEX.issues) || {};
  const lab = topicNorm(String(labels[key] || "").replace(/^[^\p{L}\p{N}]+/u, ""));
  return lab || String(key || "").replace(/_/g, " ");
}

/**
 * Map a spoken/typed topic phrase to canonical issue keys.
 * Exact key match outranks exact label match, which outranks an exact keyword
 * match. Returns { status: "one", key, candidates, how } |
 * { status: "tie", candidates, how } | { status: "none" }.
 * pid (optional) breaks keyword ties toward a topic that politician has a
 * stated position on.
 */
export function resolveCompassTopic(phrase, pid) {
  let p = topicNorm(phrase);
  p = p.replace(/^(?:the|a|an)\s+/, "").replace(/\s+(?:issues?|policy|policies|topic)$/, "").trim();
  if (!p) return { status: "none" };
  const idx = topicIndex();
  const tiers = [
    ["key", idx.byKey.get(p) || idx.byKey.get(p.replace(/^(?:the|a|an)\s+/, ""))],
    ["label", idx.byLabel.get(p)],
    ["keyword", idx.byKeyword.get(p)],
  ];
  for (const [how, hitsRaw] of tiers) {
    const hits = (hitsRaw || []).slice();
    if (!hits.length) continue;
    if (hits.length === 1) return { status: "one", key: hits[0], candidates: hits, how };
    const stance = pid ? personStanceKeys(pid) : new Set();
    const onFile = hits.filter((k) => stance.has(k));
    if (onFile.length === 1) return { status: "one", key: onFile[0], candidates: hits, how: how + "+stance" };
    // No stance on file to break the tie: keep the pre-existing keyword order
    // ("abortion" -> pro_life) rather than letting the added candidate win.
    let pool = onFile.length ? onFile.slice() : hits.slice();
    if (!onFile.length && p === "abortion" && pool.length > 1) pool = pool.filter((k) => k !== "pro_choice");
    pool.sort();
    return { status: "one", key: pool[0], candidates: hits, how: how + "+tie", tie: true };
  }
  const syn = TOPIC_SYNONYMS[p] || TOPIC_SYNONYMS["the " + p];
  if (syn && CANON_ISSUE_SET.has(syn)) return { status: "one", key: syn, candidates: [syn], how: "synonym" };
  // Singular/plural tolerance ("gun right", "drug price").
  if (/s$/.test(p)) {
    const alt = p.replace(/s$/, "");
    for (const m of [idx.byKey, idx.byLabel, idx.byKeyword]) if (m.has(alt) && m.get(alt).length === 1) return { status: "one", key: m.get(alt)[0], candidates: m.get(alt), how: "plural" };
  }
  // Conservative typo fallback for single-word topics ("bitcon", "abortoin", "imigration").
  if (/^[a-z]{5,18}$/.test(p)) {
    const maxD = p.length <= 6 ? 1 : 2;
    let bestKey = null, bestD = 99, ties = 0;
    for (const [kw, keys] of idx.byKeyword.entries()) {
      if (kw.includes(" ") || keys.length !== 1 || Math.abs(kw.length - p.length) > maxD || kw[0] !== p[0]) continue;
      const d = editDist(p, kw);
      if (d > 0 && d <= maxD) {
        if (d < bestD) { bestD = d; bestKey = keys[0]; ties = 0; }
        else if (d === bestD && keys[0] !== bestKey) ties++;
      }
    }
    if (bestKey && ties === 0) return { status: "one", key: bestKey, candidates: [bestKey], how: "fuzzy" };
  }
  return { status: "none" };
}

export function compassPersonTopicRoute(pid, key) {
  const base = compassPersonRoute(pid);
  return base && ISSUE_KEY_RE.test(String(key || "")) && CANON_ISSUE_SET.has(key) ? base + "?topic=" + key + "#stances" : null;
}

function canonicalPid(pid, index) {
  const p = String(pid || "");
  if (index.bySlug.has(p)) return p;
  const lower = p.toLowerCase();
  if (index.bySlug.has(lower)) return lower;
  if (index.aliases.has(lower)) return index.aliases.get(lower);
  return "";
}

export function compassCompareRoute(pids, index = defaultCompassEntityIndex()) {
  const out = [];
  for (const raw of pids || []) {
    const c = canonicalPid(raw, index);
    if (!c) return null;
    if (!out.includes(c)) out.push(c);
  }
  if (out.length < 2 || out.length > 4) return null;
  return "/tracker?compare=" + out.join(",");
}

function jumpNorm(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018\x60]/g, "'")
    .replace(/\s+(?:vs\.?|versus|v\.)\s+/g, " vs ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9'\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanPersonPhrase(s) {
  let t = stripTabPossessives(String(s || "").replace(/'/g, "'"));
  t = t.replace(/^(?:the|a|an)\s+/, "").replace(/\s+(?:please|for me|now|thanks|thank you)$/g, "").trim();
  t = t.replace(/^(?:to|at)\s+/, "").trim();
  return t;
}

const JUMP_LEAD_RE =
  /^(?:(?:hey |ok |okay |hi )?compass )?(?:(?:please|can you|could you|would you|will you|i want to|i wanna|i would like to|id like to|lets|let us|let's|now)\s+)*(?:please\s+)?/;

// "compare Trump and Massie on guns": a trailing "on <topic>" belongs to the
// comparison, not to the last name. Split it off when the topic resolves to a
// canonical issue and the remaining text still names people.
function splitCompareTopic(body) {
  const m = /^(.+\S)\s+(?:on|about|regarding)\s+(?:the\s+)?(.+)$/.exec(body);
  if (!m) return { body, topic: null };
  const t = resolveCompassTopic(m[2], null);
  if (t.status !== "one") return { body, topic: null };
  return { body: m[1].trim(), topic: { key: t.key, phrase: m[2].trim() } };
}

function compareTopicNote(topic) {
  if (!topic) return "";
  return " On " + topic.phrase + ", open each person's row in All Issues by Topic to see where they stand.";
}

// ── Head-to-head compare ────────────────────────────────────────────────────
export function detectCompassCompareIntent(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  let t = jumpNorm(raw).replace(/[?!.\s]+$/g, "");
  if (!t) return null;
  t = t.replace(JUMP_LEAD_RE, "");
  t = t.replace(/^(?:show me|show|open|pull up|take me to|go to|bring me to)\s+/, "");
  let body = "";
  let m;
  let preTopic = null;
  if ((m = /^(?:who is|who's|whos|who has|who keeps)\s+(?:more consistent|a better(?: word vs action)? score|a higher(?: word vs action)? score|better on word vs action|their word more)(?:\s+on\s+([a-z0-9\s]{2,40}?))?\s+([a-z0-9'.\s]{2,50}?)\s+or\s+([a-z0-9'.\s]{2,50}?)$/.exec(t))) {
    const rawTopic = m[1] ? m[1].trim() : null;
    if (rawTopic) {
      const tr = resolveCompassTopic(rawTopic);
      preTopic = tr && tr.status === "one" ? { key: tr.key, phrase: rawTopic } : { key: null, phrase: rawTopic };
    }
    body = m[2] + " and " + m[3];
  }
  else if ((m = /^(?:head to head|head 2 head)(?:\s+(?:comparison|compare))?\s+(?:of\s+|between\s+)?(.+)$/.exec(t))) body = m[1];
  else if ((m = /^(?:give me a link to|send me a link to|share a link to|link to|share a)\s+(?:compare|comparison of|comparison between)\s+(.+)$/.exec(t))) body = m[1];
  else if ((m = /^(?:compare|comparison of|comparison between|comparing)\s+(.+)$/.exec(t))) body = m[1];
  else if ((m = /^(?:put|place|set)\s+(.+?)\s+(?:side by side|next to each other|head to head)$/.exec(t))) body = m[1];
  else if ((m = /^(?:side by side comparison|side by side)(?:\s+(?:of|between|for))?\s+(.+)$/.exec(t))) body = m[1];
  else if ((m = /^(.+?\s(?:vs|versus)\s.+)$/.exec(t))) body = m[1];
  else if ((m = /^(?:how does|how do)\s+(.+?)\s+(?:compare|stack up)\s+(?:to|with|against)\s+(.+)$/.exec(t))) body = m[1] + " and " + m[2];
  if (!body) return null;
  body = body
    .replace(/\s+(?:side by side|head to head|next to each other)$/, "")
    .replace(/^(?:between\s+)/, "")
    .replace(/\s+(?:in|on|with) (?:the )?(?:compare|comparison|tracker)(?: tool| page)?$/, "")
    .trim();
  const split = splitCompareTopic(body);
  body = split.body;
  const parts = body.split(/\s+(?:vs|versus|and|with|to|against)\s+/).map(cleanPersonPhrase).filter(Boolean);
  if (parts.length !== 2) return null;
  return { a: parts[0], b: parts[1], topic: split.topic || preTopic };
}

// 3+ compare (Mission 2): commas are kept as separators here (jumpNorm turns
// them into spaces). The tracker compares 2–4 politicians
// (compare-table.js _cmpCompareIdsFromUrl → slice(0, 4)).
function jumpNormKeepCommas(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018\x60]/g, "'")
    .replace(/\s+(?:vs\.?|versus|v\.)\s+/g, " vs ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9',\s]/g, " ")
    .replace(/\s*,\s*/g, " , ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectCompassMultiCompareIntent(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 300) return null;
  let t = jumpNormKeepCommas(raw).replace(/[?!.\s]+$/g, "");
  if (!t) return null;
  t = t.replace(JUMP_LEAD_RE, "");
  t = t.replace(/^(?:show me|show|open|pull up|take me to|go to|bring me to)\s+/, "");
  let m = /^(?:compare|comparison of|comparison between|comparing|side by side comparison of|side by side of|head to head of)\s+(.+)$/.exec(t)
    || /^(?:put|place|set)\s+(.+?)\s+(?:side by side|next to each other)$/.exec(t)
    || /^(.+?\s(?:vs|versus)\s.+\s(?:vs|versus)\s.+)$/.exec(t);
  if (!m) return null;
  let body = m[1]
    .replace(/\s+(?:side by side|head to head|next to each other)$/, "")
    .replace(/^(?:between\s+)/, "")
    .replace(/\s+(?:in|on|with) (?:the )?(?:compare|comparison|tracker)(?: tool| page)?$/, "")
    .trim();
  const split = splitCompareTopic(body);
  body = split.body;
  if (!body.includes(",") && !/\bvs\b.*\bvs\b/.test(body)) return null;
  const chunks = body.split(/\s*,\s*/).map((c) => c.replace(/^(?:and|vs|versus)\s+/, "").trim()).filter(Boolean);
  const parts = [];
  for (const c of chunks) {
    for (const piece of c.split(/\s+(?:vs|versus|and)\s+/)) {
      const p = cleanPersonPhrase(piece);
      if (p) parts.push(p);
    }
  }
  if (parts.length < 3) return null;
  return { parts, topic: split.topic };
}

function compareTurnFor(pa, pb, topic = null) {
  const route = "/tracker?compare=" + pa.pid + "," + pb.pid;
  return turn(
    "Opening " + pa.name + " and " + pb.name + " side by side." + compareTopicNote(topic),
    { route, label: pa.name + " vs " + pb.name },
    { status: "match", kind: "compare", route }
  );
}

const COMPASS_COMPARE_MAX = 4;

function joinNames(names) {
  if (names.length <= 1) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

const COMPARE_NON_PERSON_RE =
  /\b(bills?|votes?|voting|records?|money|funding|stances?|positions?|issues?|topics?|evidence|states?|districts?|parties|party|candidates|plans?|policies|policy|views|numbers|scores?|pages?|options?)\b/;

export function resolveCompassMultiCompareNavigation(text, index = defaultCompassEntityIndex()) {
  const intent = detectCompassMultiCompareIntent(text);
  if (!intent) return null;
  const resolved = [];
  const missing = [];
  const ambiguous = [];
  for (const part of intent.parts) {
    const r = resolveCompassPerson(part, index);
    if (r.status === "one") resolved.push({ part, person: r.person });
    else if (r.status === "many") ambiguous.push({ part, people: r.people });
    else missing.push(part);
  }
  // None of the names is a politician ("compare the bills, the votes, and the money").
  if (!resolved.length && !ambiguous.length) return null;
  if (missing.length) {
    if (!missing.every(looksLikeName)) return null;
    // Common nouns in a list ("compare the bills, votes, and money") are not a
    // people comparison, even if one word happens to be a profile slug.
    if (missing.some((x) => COMPARE_NON_PERSON_RE.test(x))) return "skip";
    return turn(
      "I couldn't find a PolitiDex profile for " + joinNames(missing.map((x) => '"' + x + '"')) +
        ", so I won't open a comparison that may not exist. You can search politicians on the Politician Tracker (/tracker).",
      null,
      { status: "not_found", kind: "compare", suggest: ["/tracker"] }
    );
  }
  if (ambiguous.length) {
    return turn(
      "More than one profiled official matches " + ambiguous.map((a) => '"' + a.part + '"' + ": " + listPeople(a.people)).join("; ") +
        ". Which one should I compare? You can add the state or office.",
      null,
      { status: "ambiguous", kind: "compare", matches: ambiguous.flatMap((a) => a.people.slice(0, 4).map((p) => p.route)) }
    );
  }
  const people = [];
  for (const r of resolved) if (!people.some((p) => p.pid === r.person.pid)) people.push(r.person);
  if (people.length < 2) return null;
  const capped = people.length > COMPASS_COMPARE_MAX;
  const picked = people.slice(0, COMPASS_COMPARE_MAX);
  const route = compassCompareRoute(picked.map((p) => p.pid), index);
  if (!route) return null;
  const reply = (capped
    ? "The tracker compares up to " + COMPASS_COMPARE_MAX + " politicians at once, so I'm opening the first " + COMPASS_COMPARE_MAX + ": " + joinNames(picked.map((p) => p.name)) + "."
    : "Opening " + joinNames(picked.map((p) => p.name)) + " side by side.") + compareTopicNote(intent.topic || null);
  return turn(
    reply,
    { route, label: picked.map((p) => p.name).join(" vs ") },
    { status: "match", kind: "compare", route, ...(capped ? { capped: true, requested: people.length } : {}) }
  );
}

export function resolveCompassCompareNavigation(text, index = defaultCompassEntityIndex()) {
  if (resolveCompassMultiCompareNavigation(text, index) === "skip") return null;
  const multi = resolveCompassMultiCompareNavigation(text, index);
  if (multi) return multi;
  const intent = detectCompassCompareIntent(text);
  if (!intent) return null;
  const ra = resolveCompassPerson(intent.a, index);
  const rb = resolveCompassPerson(intent.b, index);
  // Neither side is a known politician ("compare two reps", "compare the bills"):
  // not a head-to-head request; leave it to the site map / Q&A.
  if (ra.status === "none" && rb.status === "none") return null;
  if (ra.status === "none" || rb.status === "none") {
    const missing = ra.status === "none" ? intent.a : intent.b;
    if (!looksLikeName(missing)) return null;
    return turn(
      "I couldn't find a PolitiDex profile for \"" + missing + "\", so I won't open a comparison that may not exist. You can search politicians on the Politician Tracker (/tracker).",
      null,
      { status: "not_found", kind: "compare", suggest: ["/tracker"] }
    );
  }
  if (ra.status === "one" && rb.status === "one") {
    if (ra.person.pid === rb.person.pid) return null;
    return compareTurnFor(ra.person, rb.person, intent.topic || null);
  }
  const lefts = ra.status === "one" ? [ra.person] : ra.people.slice(0, 4);
  const rights = rb.status === "one" ? [rb.person] : rb.people.slice(0, 4);
  const matches = [];
  for (const l of lefts) for (const r of rights) {
    if (l.pid === r.pid) continue;
    const route = "/tracker?compare=" + l.pid + "," + r.pid;
    if (!matches.includes(route)) matches.push(route);
  }
  const amb = [];
  if (ra.status === "many") amb.push("\"" + intent.a + "\": " + listPeople(ra.people));
  if (rb.status === "many") amb.push("\"" + intent.b + "\": " + listPeople(rb.people));
  const other = ra.status === "many" && rb.status === "one" ? rb.person : rb.status === "many" && ra.status === "one" ? ra.person : null;
  return turn(
    "More than one profiled official matches " + amb.join(" and ") + ". Which one should I compare" +
      (other ? " with " + other.name : "") + "? You can add the state or office.",
    null,
    { status: "ambiguous", kind: "compare", matches: matches.slice(0, 6) }
  );
}

// ── Topic-filtered stance jumps ─────────────────────────────────────────────
export function detectCompassPersonTopicIntent(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  let t = jumpNorm(raw).replace(/[?!.\s]+$/g, "");
  if (!t) return null;
  t = t.replace(JUMP_LEAD_RE, "");
  if (/\b(my|your|our) (stances?|positions?|views?)\b/.test(t)) return null;
  if (findBillCitation(raw) && /\b(vote|voted|voting)\b/.test(t)) return null;
  const pats = [
    // where does X stand on Y / where does X's stance on Y
    [/^(?:where|what) (?:does|do|did) (.+?) (?:stand|stands|stood) (?:on|about|regarding)\s+(?:the issue of\s+)?(.+)$/, false],
    [/^(?:what is|whats|what are|what were|what was) (.+?) (?:stance|stances|position|positions|views?|stand) (?:on|about|regarding)\s+(.+)$/, false],
    [/^(?:show me|show|tell me|open|pull up|take me to|go to|bring me to|see|find|view)\s+(?:where\s+)?(.+?) (?:stands?|stance|stances|positions?|views?) (?:on|about|regarding)\s+(.+)$/, false],
    [/^(?:show me|show|open|pull up|take me to|go to|bring me to|see|find|view)\s+(?:where\s+)?(.+?) (?:stands?) (?:on|about|regarding)\s+(.+)$/, false],
    [/^(.+?) (?:stance|stances|positions?|views?) (?:on|about|regarding)\s+(.+)$/, false],
    [/^(?:show me|show|open|pull up|take me to|go to|bring me to)\s+(.+?) on (.+)$/, true],
    [/^(.+?) on (.+)$/, true],
  ];
  for (const [re, bare] of pats) {
    const m = re.exec(t);
    if (!m) continue;
    let person = m[1].replace(/^(?:show me|show|open|tell me|pull up)\s+/, "");
    person = person.replace(/\s+(?:does|do)$/, "");
    person = cleanPersonPhrase(person);
    person = person.replace(/\s+(?:stance|stances|position|positions|views?)$/, "").trim();
    person = cleanPersonPhrase(person);
    const topic = m[2].replace(/\s+(?:please|for me)$/, "").trim();
    if (!person || !topic) continue;
    if (/\b(page|site|politidex|compass|tracker|compare)\b/.test(person)) continue;
    // "Did Trump change his stance on Bitcoin?" is a flip question for Q&A,
    // not a request to open a profile named "did trump change his".
    if (/^(?:did|does|do|has|have|had|is|was|were|will|would|can|could|should|why|how|when|who|which)\b/.test(person) ||
        /\b(?:change[sd]?|changed|flip(?:s|ped)?|switch(?:ed)?|reverse[sd]?|reversed|backed off|walk(?:ed)? back)\b/.test(person)) return null;
    return { person, topic, bare };
  }
  return null;
}

// Question wording, as opposed to a navigation command. A leading "show me" /
// "take me to" / "open" makes it a navigation request even if it ends in "?".
const STANCE_NAV_COMMAND_RE =
  /^(?:(?:hey |ok |okay |hi )?compass[, ]+)?(?:(?:please|can you|could you|would you|will you|i want to|i wanna|lets|let's)\s+)*(?:please\s+)?(?:show|open|pull up|take me|bring me|go to|navigate|jump to|see|view|find|head to|send me|get me)\b/;
const STANCE_QUESTION_CUE_RE =
  /^(?:(?:hey |ok |okay |hi )?compass[, ]+)?(?:please\s+)?(?:where|what|what's|whats|how|why|who|does|do|did|is|are|has|have|tell me|explain|can you tell me|could you tell me)\b|\b(?:stance|stances|position|positions|views?) (?:on|about|regarding)\b|\?\s*$/;
export function isCompassStanceQuestion(text) {
  const t = String(text || "").trim().toLowerCase();
  if (!t) return false;
  if (STANCE_NAV_COMMAND_RE.test(t)) return false;
  // Bare "Ted Cruz on gun rights" is a lookup request and keeps its jump.
  return STANCE_QUESTION_CUE_RE.test(t);
}

export function resolveCompassPersonTopicNavigation(text, index = defaultCompassEntityIndex()) {
  const intent = detectCompassPersonTopicIntent(text);
  if (!intent) return null;
  const p = resolveCompassPerson(intent.person, index);
  const solePid = p.status === "one" ? p.person.pid : "";
  const topic = resolveCompassTopic(intent.topic, solePid);
  if (topic.status === "none") return null;
  // Bare "<name> on <topic>" only counts when the topic itself is a known issue
  // phrase and the name resolves; otherwise it is ordinary conversation.
  if (p.status === "none") {
    if (intent.bare) return null;
    const words = normalizeEntityText(intent.person).split(" ").filter(Boolean);
    if (words.length >= 2 && looksLikeName(intent.person) && !SITE_SECTION_RE.test(intent.person)) return personNotFound(intent.person);
    return null;
  }
  if (p.status === "many") {
    if (intent.bare && p.how === "last") return null;
    // Re-run the tie break per candidate so each choice lands on the topic that
    // candidate actually has a stance on.
    const matches = p.people.slice(0, 4).map((x) => {
      const tt = resolveCompassTopic(intent.topic, x.pid);
      return compassPersonTopicRoute(x.pid, tt.status === "one" ? tt.key : topic.key);
    }).filter(Boolean);
    return turn(
      "More than one profiled official matches \"" + intent.person + "\": " + listPeople(p.people) +
        ". Whose stance on " + intent.topic + " should I open? You can add the state or office.",
      null,
      { status: "ambiguous", kind: "person_topic", topic: topic.key, matches }
    );
  }
  const route = compassPersonTopicRoute(p.person.pid, topic.key);
  if (!route) return null;
  return turn(
    "Opening " + possessiveName(p.person.name) + " stance on " + intent.topic + ".",
    { route, label: p.person.name + " on " + intent.topic },
    { status: "match", kind: "person_topic", topic: topic.key, route }
  );
}

function verifyCompareOrTopicRoute(r, index) {
  const cm = /^\/(tracker|compare)\/?\?(.*)$/i.exec(r);
  if (cm) {
    const params = new URLSearchParams(cm[2]);
    if (!params.has("compare")) return /^\/compare$/i.test(cm[1]) ? "/tracker" + r.slice(("/" + cm[1]).length) : r;
    const ids = String(params.get("compare") || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (ids.length < 2) return null;
    return compassCompareRoute(ids, index);
  }
  const tm = /^\/p\/([A-Za-z0-9_]{1,80})\/?\?([^#]*)(#.*)?$/.exec(r);
  if (tm) {
    const params = new URLSearchParams(tm[2]);
    if (!params.has("topic")) return r;
    const base = verifyCompassDetailRoute("/p/" + tm[1], index);
    const key = String(params.get("topic") || "").trim().toLowerCase();
    if (!base || !CANON_ISSUE_SET.has(key)) return null;
    const hash = tm[3] ? tm[3].toLowerCase() : "#stances";
    if (!/^#(?:stances|stance|positions)$/.test(hash)) return null;
    return base + "?topic=" + key + "#stances";
  }
  return undefined;
}
