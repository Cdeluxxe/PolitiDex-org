// ─────────────────────────────────────────────────────────────────────────────
// Compass Mission 2 — safe in-page ZIP, click & filter actions
// ─────────────────────────────────────────────────────────────────────────────
// A structured, ALLOWLISTED contract between the server (stance-guide-agent-core
// validateStageDirections / parseModelTurnOutput) and the client
// (compass-overlay.js). An action names a control by its
// data-compass-action="<id>" hook (or a fixed, verified hook listed below),
// never by an arbitrary CSS selector, and only ever does something the visitor
// could do with one reversible tap: fill the /find ZIP box, change a filter or
// sort, switch a library mode, pick an alignment scope, jump to a /me region or
// a Sunlight chapter.
//
// Hard Sunlight rule: Compass NEVER saves a stance, never clicks Confirm & Save,
// never submits a form, never signs in / out, never deletes, never opens an
// outside URL and never runs arbitrary JavaScript. Every control whose label,
// id or type looks like a save / confirm / submit / delete / auth control is
// refused on the client even if it carries an allowlisted hook.
//
// Every hook below was checked against the live HTML / JS:
//   /find      #pdx-map-search-input + window.pdxMapSearchAddress(), ?zip=\d{5}
//   /tracker   #myteam-browse-office|status|party|state <select> → myteamBrowseFilter(),
//              Reset → myteamBrowseReset(); ?compare=a,b,c,d (2–4, compare-table.js)
//   /library   #dlib-modes [data-mode=legislation|library]; Legislation facets
//              [data-jump=all|active|upcoming|enacted|followed], [data-topic=<cat>],
//              [data-bf=chamber|status]; ?mode=&phase=&category= (library.html SEAM 2)
//   /align     #ap-scope .ap-seg → PDXAlignPage.setScope('ballot'|'all')
//   /mandate   .pp-sort-btn[data-sort=top|new], #pp-team-toggle
//   /ballot    ?seat=senate|house|governor|statesenate|statehouse|local (ballot-workspace.js)
//   /voice     ?room=district|usa|forum|leads|proposals (+ talk-hub.js aliases)
//   /me        ?tab=positions|stars|ballot|saved → a[data-me-tab] (me-desk.js TABS)
//   /sunlight  story chapters #sh-ledger #sh-bill #sh-before-after #sh-graph-h #sh-aim

import { COMPASS_DISTRICT_SLUGS } from "./compass-district-slugs.mjs";

const DISTRICT_SLUGS = new Set(COMPASS_DISTRICT_SLUGS);

export const COMPASS_ACTION_HANDOFF_KEY = "pdx_compass_inpage_action_v1";
export const COMPASS_ZIP_RE = /^\d{5}$/;

export const COMPASS_US_STATES = Object.freeze([
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware",
  "District of Columbia", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa",
  "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota",
  "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey",
  "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon",
  "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah",
  "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming",
]);
const STATE_ABBR = Object.freeze({
  al: "Alabama", ak: "Alaska", az: "Arizona", ar: "Arkansas", ca: "California", co: "Colorado", ct: "Connecticut",
  de: "Delaware", dc: "District of Columbia", fl: "Florida", ga: "Georgia", hi: "Hawaii", id: "Idaho", il: "Illinois",
  in: "Indiana", ia: "Iowa", ks: "Kansas", ky: "Kentucky", la: "Louisiana", me: "Maine", md: "Maryland",
  ma: "Massachusetts", mi: "Michigan", mn: "Minnesota", ms: "Mississippi", mo: "Missouri", mt: "Montana",
  ne: "Nebraska", nv: "Nevada", nh: "New Hampshire", nj: "New Jersey", nm: "New Mexico", ny: "New York",
  nc: "North Carolina", nd: "North Dakota", oh: "Ohio", ok: "Oklahoma", or: "Oregon", pa: "Pennsylvania",
  ri: "Rhode Island", sc: "South Carolina", sd: "South Dakota", tn: "Tennessee", tx: "Texas", ut: "Utah",
  vt: "Vermont", va: "Virginia", wa: "Washington", wv: "West Virginia", wi: "Wisconsin", wy: "Wyoming",
});

export const COMPASS_LIBRARY_TOPICS = Object.freeze([
  "economy", "spending", "health", "immigration", "energy", "defense", "elections", "government",
  "education", "tech", "justice", "social", "rural",
]);
export const COMPASS_LIBRARY_STATUSES = Object.freeze([
  "introduced", "passed_house", "passed_senate", "enacted", "failed", "vetoed", "pending",
]);
export const COMPASS_BALLOT_SEATS = Object.freeze({
  senate: "U.S. Senate",
  house: "U.S. House",
  governor: "Governor",
  statesenate: "State Senate",
  statehouse: "State House",
  local: "Local Office",
});
// talk-hub.js ALIAS table (the /voice room vocabulary), canonical room per alias.
export const COMPASS_VOICE_ROOM_ALIASES = Object.freeze({
  district: "district", voice: "district", "my-district": "district",
  usa: "usa", national: "usa",
  forum: "forum", "open-forum": "forum", discussion: "forum",
  leads: "leads", exchange: "leads", "community-exchange": "leads", evidence: "leads",
  proposals: "proposals", mandate: "proposals", "peoples-proposals": "proposals",
});
export const COMPASS_VOICE_ROOM_LABELS = Object.freeze({
  district: "My District",
  usa: "USA Voice",
  forum: "Open Forum",
  leads: "Evidence Leads",
  proposals: "Proposals",
});
export function compassVoiceRoomRoute(room) {
  const k = String(room || "").toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(COMPASS_VOICE_ROOM_ALIASES, k)) return null;
  const r = COMPASS_VOICE_ROOM_ALIASES[k];
  return r === "district" ? "/voice" : "/voice?room=" + r;
}

export const COMPASS_ME_TABS = Object.freeze({
  positions: "your positions",
  stars: "your starred politicians",
  ballot: "your ballot",
  saved: "your saved items",
});
export const COMPASS_SUNLIGHT_SECTIONS = Object.freeze({
  "sh-ledger": "What a full ledger shows",
  "sh-bill": "Your bill, two ways",
  "sh-before-after": "Before and after",
  "sh-graph-h": "Asked for vs. approved",
  "sh-aim": "What we're aiming toward",
});

// ── The allowlist ───────────────────────────────────────────────────────────
const oneOf = (list) => ({ type: "enum", values: list });
export const COMPASS_INPAGE_ACTIONS = Object.freeze({
  zip_lookup: { page: "/find", kind: "zip", label: "ZIP lookup" },

  tracker_office: {
    page: "/tracker", kind: "select",
    values: oneOf(["", "president", "senator", "representative", "governor", "state", "local", "candidate", "cabinet"]),
    label: "office filter",
  },
  tracker_status: { page: "/tracker", kind: "select", values: oneOf(["", "office", "candidate"]), label: "status filter" },
  tracker_party: { page: "/tracker", kind: "select", values: oneOf(["", "R", "D", "I"]), label: "party filter" },
  tracker_state: { page: "/tracker", kind: "select", values: { type: "state" }, label: "state filter" },
  tracker_reset: { page: "/tracker", kind: "click", label: "reset filters" },

  library_mode: { page: "/library", kind: "click", values: oneOf(["legislation", "library"]), label: "library mode" },
  library_phase: {
    page: "/library", kind: "click", values: oneOf(["all", "active", "upcoming", "enacted", "followed"]),
    needsMode: "legislation", label: "bill status jump",
  },
  library_topic: {
    page: "/library", kind: "click", values: oneOf(["", ...COMPASS_LIBRARY_TOPICS]),
    needsMode: "legislation", label: "bill topic",
  },
  library_chamber: {
    page: "/library", kind: "select", values: oneOf(["", "house", "senate"]),
    needsMode: "legislation", label: "bill chamber",
  },
  library_status: {
    page: "/library", kind: "select", values: oneOf(["", ...COMPASS_LIBRARY_STATUSES]),
    needsMode: "legislation", label: "bill status",
  },

  align_scope: { page: "/align", kind: "click", values: oneOf(["ballot", "all"]), label: "alignment scope" },

  mandate_sort: { page: "/mandate", kind: "click", values: oneOf(["top", "new"]), label: "proposal sort" },
  mandate_team: { page: "/mandate", kind: "click", toggle: true, label: "Involves my picks" },

  me_tab: { page: "/me", kind: "click", values: oneOf(Object.keys(COMPASS_ME_TABS)), label: "PersonalDex section" },
  person_lens: { page: "/p/", kind: "click", values: oneOf(["all", "bundled", "board"]), label: "Word vs Action lens" },
  person_wva_tier: { page: "/p/", kind: "click", values: oneOf(["contradicted", "mostly_contradicts", "mixed", "mostly_backed", "backed_up"]), label: "Word vs Action issue-by-issue tier tab" },

  sunlight_section: {
    page: "/sunlight", kind: "scroll", values: oneOf(Object.keys(COMPASS_SUNLIGHT_SECTIONS)), label: "Sunlight chapter",
  },
});

export const COMPASS_INPAGE_ACTION_IDS = Object.freeze(Object.keys(COMPASS_INPAGE_ACTIONS));

function canonState(v) {
  const s = String(v == null ? "" : v).trim();
  if (!s) return "";
  if (/^national$/i.test(s)) return "National";
  const low = s.toLowerCase().replace(/\./g, "");
  if (Object.prototype.hasOwnProperty.call(STATE_ABBR, low)) return STATE_ABBR[low];
  const hit = COMPASS_US_STATES.find((n) => n.toLowerCase() === low);
  return hit || null;
}

/**
 * Validate a proposed action { id, value } (or a bare id string).
 * Returns { id, page, value? } or null.
 */
/**
 * A full street address safe to type into Who Reps Me's lookup box:
 * 6-120 chars, starts with a house number, contains a street word, and only
 * plain address characters (letters, digits, spaces, . , # ' -). No URLs,
 * markup, selectors or scripts.
 */
export function isCompassStreetAddress(v) {
  const s = String(v == null ? "" : v).trim();
  if (s.length < 6 || s.length > 120) return false;
  if (!/^[0-9][0-9A-Za-z .,'#-]*$/.test(s)) return false;
  if (!/^\d{1,6}[A-Za-z]?\s+\S/.test(s)) return false;
  if (!/[A-Za-z]{2}/.test(s)) return false;
  if (/https?:|javascript:|www\./i.test(s)) return false;
  return true;
}

export function validateCompassInpageAction(raw) {
  let obj = raw;
  if (typeof raw === "string") obj = { id: raw };
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  // Reject anything that smuggles a selector, script, URL or extra target.
  for (const k of Object.keys(obj)) {
    if (!["id", "action", "value", "zip", "page", "state", "status"].includes(k)) return null;
  }
  const id = String(obj.id || obj.action || "").trim().toLowerCase();
  if (!/^[a-z_]{2,40}$/.test(id)) return null;
  if (!Object.prototype.hasOwnProperty.call(COMPASS_INPAGE_ACTIONS, id)) return null;
  const spec = COMPASS_INPAGE_ACTIONS[id];
  const out = { id, page: spec.page };
  if (obj.page !== undefined && obj.page !== spec.page) return null;
  let v = obj.value !== undefined ? obj.value : obj.zip;
  if (spec.kind === "zip") {
    v = typeof v === "number" && Number.isInteger(v) ? String(v) : String(v == null ? "" : v).trim().replace(/\s+/g, " ");
    // Who Reps Me handoff: a 5-digit ZIP or a full street address, entered into
    // /find's #pdx-map-search-input (which accepts either).
    if (!COMPASS_ZIP_RE.test(v) && !isCompassStreetAddress(v)) return null;
    out.value = v;
    return out;
  }
  if (!spec.values) {
    if (v !== undefined && v !== null && v !== "") return null;
    return out;
  }
  if (v === undefined || v === null) v = "";
  if (typeof v !== "string") return null;
  v = v.trim();
  if (v.length > 40 || /[<>"'`\\\/]|javascript:|https?:/i.test(v)) return null;
  if (spec.values.type === "state") {
    const st = canonState(v);
    if (st === null) return null;
    out.value = st;
    return out;
  }
  let hit = spec.values.values.find((x) => x.toLowerCase() === v.toLowerCase());
  // URL alias: office=state_leg means the State Leg office filter.
  if (hit === undefined && id === "tracker_office" && v.toLowerCase() === "state_leg") hit = "state";
  if (hit === undefined) return null;
  out.value = hit;
  if (obj.state !== undefined && obj.state !== null && obj.state !== "") {
    // tracker_office can carry a state too, so one action sets both filters.
    if (id !== "tracker_office" || typeof obj.state !== "string") return null;
    const st = canonState(obj.state) || STATE_ABBR[obj.state.trim().toLowerCase()] || null;
    if (!st) return null;
    out.state = st;
  }
  if (obj.status !== undefined && obj.status !== null && obj.status !== "") {
    if (id !== "tracker_office" || !["office", "candidate"].includes(obj.status)) return null;
    out.status = obj.status;
  }
  return out;
}

// ── Query-param routes the action contract may navigate to ─────────────────
// Returns canonical route | null (recognised prefix but invalid) | undefined
// (not one of these routes).
export function verifyCompassInpageRoute(route) {
  if (typeof route !== "string") return undefined;
  const r = route.trim();
  const hi = r.indexOf("#");
  const hash = hi >= 0 ? r.slice(hi) : "";
  const noHash = hi >= 0 ? r.slice(0, hi) : r;
  const qi = noHash.indexOf("?");
  const base = (qi >= 0 ? noHash.slice(0, qi) : noHash).toLowerCase().replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  const query = qi >= 0 ? noHash.slice(qi + 1) : "";
  if (base === "/find" && query) {
    const p = new URLSearchParams(query);
    for (const k of p.keys()) if (k !== "zip" && k !== "topic") return null;
    const z = p.get("zip");
    if (z !== null && !COMPASS_ZIP_RE.test(z)) return null;
    const t = p.get("topic");
    if (t !== null && !/^[a-z0-9_]{1,60}$/.test(t)) return null;
    const parts = [];
    if (z !== null) parts.push("zip=" + z);
    if (t !== null) parts.push("topic=" + t);
    return "/find" + (parts.length ? "?" + parts.join("&") : "");
  }
  if (base === "/tracker" && query) {
    const p = new URLSearchParams(query);
    for (const k of p.keys()) if (k !== "office" && k !== "state" && k !== "status") return null;
    const status = p.get("status");
    if (status !== null && status !== "office" && status !== "candidate") return null;
    const parts = [];
    const office = p.get("office");
    if (office !== null) {
      const a = validateCompassInpageAction({ id: "tracker_office", value: office });
      if (!a) return null;
      parts.push("office=" + (a.value === "state" ? "state_leg" : a.value));
    }
    const st = p.get("state");
    if (st !== null) {
      const code = stateCodeFor(st);
      if (!code) return null;
      parts.push("state=" + code);
    }
    if (status !== null) parts.push("status=" + status);
    return "/tracker" + (parts.length ? "?" + parts.join("&") : "");
  }
  if (base === "/voice" && query) {
    const p = new URLSearchParams(query);
    for (const k of p.keys()) if (k !== "room") return null;
    return compassVoiceRoomRoute(String(p.get("room") || "").toLowerCase());
  }
  if (base === "/ballot" && query) {
    const p = new URLSearchParams(query);
    for (const k of p.keys()) if (k !== "seat") return null;
    const seat = String(p.get("seat") || "").toLowerCase();
    return Object.prototype.hasOwnProperty.call(COMPASS_BALLOT_SEATS, seat) ? "/ballot?seat=" + seat : null;
  }
  if (base === "/me" && query) {
    const p = new URLSearchParams(query);
    for (const k of p.keys()) if (k !== "tab") return null;
    const tab = String(p.get("tab") || "").toLowerCase();
    return Object.prototype.hasOwnProperty.call(COMPASS_ME_TABS, tab) ? "/me?tab=" + tab : null;
  }
  if (base === "/sunlight" && hash) {
    const h = hash.slice(1).toLowerCase();
    return Object.prototype.hasOwnProperty.call(COMPASS_SUNLIGHT_SECTIONS, h) ? "/sunlight#" + h : undefined;
  }
  return undefined;
}

// ── Deterministic request resolvers (0 model calls) ─────────────────────────
function turn(reply, nav, action, meta) {
  const sd = {};
  if (nav) sd.navigate = nav;
  if (action) sd.action = action;
  return {
    mode: "frontier",
    interrupted: false,
    fallback_to_manual: false,
    reply,
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    stage_directions: Object.keys(sd).length ? sd : null,
    entity_jump: meta || null,
    saved: false,
  };
}

function normText(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018`]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const ZIP_VERB_RE =
  /\b(look ?up|lookup|find|check|search|show|see|locate|pull up|reps?|representatives?|districts?|who represents|who are|who is|who's|whos)\b/;

const SPLIT_ZIP_NOTE =
  "A ZIP code can span more than one district, so for your exact federal and state reps, enter your full street address there.";

// Street address inside a message: a house number followed (within a few words)
// by a street suffix. The address runs from the house number to the end of the
// clause (city, state and ZIP included), trimmed of trailing chatter.
const STREET_START_RE =
  /\b(\d{1,6}[a-z]?(?:\s+[a-z0-9.'#-]+){1,5}?\s+(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|way|court|ct|circle|cir|place|pl|parkway|pkwy|highway|hwy|terrace|ter|trail|trl|loop|square|sq))\b\.?/i;

/** Pull a street address out of the visitor's message, or null. */
export function extractCompassStreetAddress(text) {
  const raw = String(text || "").replace(/\s+/g, " ").trim();
  const m = STREET_START_RE.exec(raw);
  if (!m) return null;
  let addr = raw.slice(m.index);
  // Stop at sentence end or a new clause.
  addr = addr.split(/[?!;]|\.\s|\.$/)[0];
  addr = addr.replace(/\s+(please|thanks|thank you|thx)\b.*$/i, "");
  addr = addr.replace(/[^0-9A-Za-z .,'#-]+/g, " ").replace(/\s+/g, " ").replace(/[\s,.'-]+$/, "").trim();
  return isCompassStreetAddress(addr) ? addr : null;
}

/**
 * Who Reps Me handoff (Colt, Dec 23 2026). Compass never looks reps up itself
 * and never asks for a ZIP in chat:
 *   "my address is 123 Main St, Layton UT 84041" → /find + zip_lookup(address)
 *   "look up my reps for 84095", "84041" → /find?zip=XXXXX + zip_lookup,
 *     with a note that a ZIP can span districts and a street address is exact.
 */
// First three digits of every US ZIP area in use (Census ZCTA gazetteer plus
// HUD ZIP data), with IRS Holtsville 005 and military/diplomatic APO/FPO/DPO
// areas added. A five-digit number outside these areas is not a ZIP.
const KNOWN_ZIP_PREFIXES = new Set("005006007008009010011012013014015016017018019020021022023024025026027028029030031032033034035036037038039040041042043044045046047048049050051052053054056057058059060061062063064065066067068069070071072073074075076077078079080081082083084085086087088089090091092093094095096097098099100101102103104105106107108109110111112113114115116117118119120121122123124125126127128129130131132133134135136137138139140141142143144145146147148149150151152153154155156157158159160161162163164165166167168169170171172173174175176177178179180181182183184185186187188189190191193194195196197198199200201202203204205206207208209210211212214215216217218219220221222223224225226227228229230231232233234235236237238239240241242243244245246247248249250251252253254255256257258259260261262263264265266267268270271272273274275276277278279280281282283284285286287288289290291292293294295296297298299300301302303304305306307308309310312313314315316317318319320321322323324325326327328329330331333334335336337338339340341342344346347349350351352354355356357358359360361362363364365366367368369370371372373374376377378379380381382383384385386387388389390391392393394395396397398400401402403404405406407408409410411412413414415416417418420421422423424425426427430431432433434435436437438439440441442443444445446447448449450451452453454455456457458460461462463464465466467468469470471472473474475476477478479480481482483484485486487488489490491492493494495496497498499500501502503504505506507508510511512513514515516520521522523524525526527528530531532534535537538539540541542543544545546547548549550551553554556557558559560561562563564565566567570571572573574575576577580581582583584585586587588590591592593594595596597598599600601602603604605606607608609610611612613614615616617618619620622623624625626627628629630631633634635636637638639640641644645646647648650651652653654655656657658660661662664665666667668669670671672673674675676677678679680681683684685686687688689690691692693700701703704705706707708710711712713714716717718719720721722723724725726727728729730731734735736737738739740741743744745746747748749750751752753754755756757758759760761762763764765766767768769770772773774775776777778779780781782783784785786787788789790791792793794795796797798799800801802803804805806807808809810811812813814815816820821822823824825826827828829830831832833834835836837838840841843844845846847850851852853855856857859860863864865870871873874875877878879880881882883884890891893894895897898900902903904905906907908910911912913914915916917918919920921922923924925926927928930931932933934935936937939940941943944945946947948949950951952953954955956957958959960961962963964965966967968969970971972973974975976977978979980981982983984985986988989990991992993994995996997998999".match(/\d{3}/g));
export function isKnownZipPrefix(zip) {
  return KNOWN_ZIP_PREFIXES.has(String(zip || "").slice(0, 3));
}

// Online check for a well-formed ZIP whose prefix exists: zippopotam.us returns
// 404 for a ZIP that is not assigned. Short timeout; a timeout or network error
// lets the ZIP through so a slow lookup never blocks a real visitor.
export async function verifyCompassZipExists(zip, opts = {}) {
  const z = String(zip || "").trim();
  if (!/^\d{5}$/.test(z) || !isKnownZipPrefix(z)) return "invalid";
  const fetchImpl = opts.fetch || (typeof fetch === "function" ? fetch : null);
  if (!fetchImpl) return "unknown";
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), opts.timeoutMs || 1500) : null;
  try {
    const res = await fetchImpl("https://api.zippopotam.us/us/" + z, { signal: ctrl ? ctrl.signal : undefined, headers: { accept: "application/json" } });
    if (res && res.status === 404) return "not_found";
    if (res && res.ok) return "found";
    return "unknown";
  } catch {
    return "unknown";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function compassZipNotFoundTurn(zip) {
  return turn(
    "ZIP " + zip + " wasn't found. Double-check the five digits, or enter your full street address in Who Reps Me to see your reps.",
    { route: "/find", label: "Who Reps Me" },
    null,
    { status: "not_found", kind: "zip", route: "/find", zip }
  );
}

function stateCodeFor(v) {
  const raw = String(v || "").trim().toLowerCase().replace(/\./g, "");
  if (!raw) return "";
  if (Object.prototype.hasOwnProperty.call(STATE_ABBR, raw)) return raw.toUpperCase();
  for (const [ab, name] of Object.entries(STATE_ABBR)) if (name.toLowerCase() === raw) return ab.toUpperCase();
  return "";
}

// "Show me California state legislators" / "list Utah state lawmakers":
// open the tracker filtered to state legislators AND that state.
export function resolveCompassStateLegislatorList(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 200) return null;
  const t = normText(raw).replace(/[?!.]+$/, "").trim();
  if (/\b(my|our)\b/.test(t)) return null; // "my state legislators" stays with Who Reps Me (/find)
  if (/\b(voted|vote|votes|support|supports|oppose|opposes|against|for)\b/.test(t)) return null;
  // "Show me all governors" / "list governors"
  if (/\b(?:all\s+)?governors\b/.test(t) && !/\b(?:of|for|in)\s+[a-z]+\s+governor\b/.test(t) && /^(?:please\s+)?(?:show|list|see|view|open|find|browse|display|take me to|go to|pull up|all)?\b/.test(t)) {
    let state = "";
    const names = Object.entries(STATE_ABBR).sort((a, b) => b[1].length - a[1].length);
    for (const [ab, name] of names) {
      if (new RegExp("\\b" + name.toLowerCase() + "\\b").test(t)) { state = ab; break; }
    }
    const code = state ? state.toUpperCase() : "";
    const name = state ? STATE_ABBR[state] : "";
    const allGovernorProfiles = /\b(?:former|past|historical)\b/.test(t) || /\b(?:including|and) (?:former|past|candidates)\b/.test(t);
    const candidateGovernors = /\b(?:governor|gubernatorial) candidates\b|\bcandidates for governor\b/.test(t);
    const governorStatus = allGovernorProfiles ? "" : candidateGovernors ? "candidate" : "office";
    const route = "/tracker?office=governor" + (code ? "&state=" + code : "") + (governorStatus ? "&status=" + governorStatus : "");
    const action = { id: "tracker_office", page: "/tracker", value: "governor" };
    if (name) action.state = name;
    if (governorStatus) action.status = governorStatus;
    const governorPrefix = name ? name + " " : "";
    const governorLabel = governorStatus === "office" ? "current " + governorPrefix + "governors" : governorPrefix + (governorStatus === "candidate" ? "governor candidates" : "governor profiles");
    return turn(
      "Opening the Politician Tracker filtered to " + governorLabel + ".",
      { route, label: governorLabel.charAt(0).toUpperCase() + governorLabel.slice(1) },
      action,
      { status: "match", kind: "governor_list", route, state: code || null }
    );
  }
  // "Show me the bill library" / "open bill library"
  if (/\b(?:bill|legislation)\s+library\b/.test(t) && /^(?:please\s+)?(?:show|list|see|view|open|find|browse|display|take me to|go to|pull up)?\b/.test(t)) {
    return turn(
      "Opening the Legislation Library where you can browse and filter bills.",
      { route: "/library?mode=legislation", label: "Legislation Library" },
      { id: "library_mode", page: "/library", value: "legislation" },
      { status: "match", kind: "library", route: "/library?mode=legislation" }
    );
  }
  const m = /\b(?:state\s+(?:legislators?|lawmakers?|legislature|senate|house)|(?:legislators?|lawmakers?)\s+(?:in|from)\s+the\s+state)\b/.exec(t);
  if (!m) return null;
  if (!/^(?:please\s+)?(?:show|list|see|view|open|find|browse|display|who are|which are|take me to|go to|pull up)?\b/.test(t)) return null;
  let state = "";
  const names = Object.entries(STATE_ABBR).sort((a, b) => b[1].length - a[1].length);
  for (const [ab, name] of names) {
    if (new RegExp("\\b" + name.toLowerCase() + "\\b").test(t)) { state = ab; break; }
  }
  if (!state) {
    const up = /\b([A-Z]{2})\b/.exec(raw.replace(/[?!.]+$/, ""));
    if (up && Object.prototype.hasOwnProperty.call(STATE_ABBR, up[1].toLowerCase())) state = up[1].toLowerCase();
  }
  const code = state ? state.toUpperCase() : "";
  const name = state ? STATE_ABBR[state] : "";
  const route = "/tracker?office=state_leg" + (code ? "&state=" + code : "");
  const action = { id: "tracker_office", page: "/tracker", value: "state" };
  if (name) action.state = name;
  return turn(
    name
      ? "Opening the Politician Tracker filtered to " + name + " state legislators."
      : "Opening the Politician Tracker filtered to state legislators.",
    { route, label: name ? name + " state legislators" : "State legislators" },
    action,
    { status: "match", kind: "state_legislator_list", route, state: code || null }
  );
}

export function resolveCompassZipLookup(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 200) return null;
  const t = normText(raw);
  const mentionsZip = /\bzip(\s*code)?\b/.test(t);
  const mentionsAddress = /\b(address|street|live at|i live|located at)\b/.test(t);

  // Full street address → hand the whole address to Who Reps Me.
  if (!/\b(h\.? ?r\.?|s\.|bill|roll call)\s*\d/.test(t)) {
    const addr = extractCompassStreetAddress(raw);
    if (addr && (mentionsAddress || mentionsZip || ZIP_VERB_RE.test(t) || /^\d/.test(t))) {
      return turn(
        "Taking you to Who Reps Me and putting " + addr + " in the lookup box so you can see your exact federal and state reps.",
        { route: "/find", label: "Who Reps Me" },
        { id: "zip_lookup", page: "/find", value: addr },
        { status: "match", kind: "address", route: "/find", address: addr }
      );
    }
  }

  const bareZip = /^(\d{5})(?:-\d{4})?$/.exec(t);
  const m = /(?:^|[^\d\w-])(\d[\d-]{2,10}\d)(?![\d\w-])/.exec(t);
  if (!m) return null;
  const tok = m[1];
  if (!bareZip && !mentionsZip && !ZIP_VERB_RE.test(t)) return null;
  // Bill citations ("H.R. 12345") and years are not ZIPs.
  if (/\b(h\.? ?r\.?|s\.|h\.? ?j\.? ?res\.?|bill|roll call)\s*\d/.test(t)) return null;
  if (/\b(bill|act|roll call|congress|election|year|born|budget)\b/.test(t) && !mentionsZip) return null;
  const zip5 = /^(\d{5})(?:-\d{4})?$/.exec(tok);
  if (!zip5) {
    // Only respond about a malformed ZIP when the visitor said "zip".
    if (!mentionsZip || !/^\d{3,6}$|^\d{7,9}$/.test(tok)) return null;
    return turn(
      "\"" + tok + "\" isn't a full ZIP code. I'm opening Who Reps Me: enter your full street address in the lookup box there to see your exact federal and state reps.",
      { route: "/find", label: "Who Reps Me" },
      null,
      { status: "invalid", kind: "zip", route: "/find" }
    );
  }
  const zip = zip5[1];
  if (!isKnownZipPrefix(zip)) {
    return turn(
      "ZIP " + zip + " doesn't match any US ZIP code area. Double-check the five digits, or enter your full street address in Who Reps Me to see your reps.",
      { route: "/find", label: "Who Reps Me" },
      null,
      { status: "invalid", kind: "zip", route: "/find", zip }
    );
  }
  const route = "/find?zip=" + zip;
  return turn(
    "Taking you to Who Reps Me and putting ZIP " + zip + " in the lookup box. " + SPLIT_ZIP_NOTE,
    { route, label: "Who Reps Me (ZIP " + zip + ")" },
    { id: "zip_lookup", page: "/find", value: zip },
    { status: "match", kind: "zip", route, zip }
  );
}

const ROOM_PHRASES = [
  ["usa", /\b(usa voice|american room|all americans|national room|national voice)\b/],
  ["forum", /\b(open forum|discussion forum)\b/],
  ["leads", /\b(evidence leads?|community exchange|leads room)\b/],
  ["proposals", /\b(people's proposals|proposals room|proposals tab)\b/],
  ["district", /\b(my district room|district room|my district tab|district voice hallway)\b/],
];
const NAV_VERB_RE =
  /\b(take me|go to|bring me|open|show|navigate|head to|jump to|send me|switch to|visit|view|pull up|see|get me to|let me)\b/;

/** /voice?room=… room deep-links, /ballot?seat=… seat views, District Voice seat boards. */
export function resolveCompassRoomNavigation(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 200) return null;
  const t = normText(raw).replace(/[?!.]+$/, "").trim();

  const direct = /(?:^|\s)(\/(?:voice|ballot|me)\?[^\s]+|\/sunlight#[a-z0-9-]+)/.exec(t);
  if (direct) {
    const v = verifyCompassInpageRoute(direct[1]);
    if (v) return turn("Opening " + v + ".", { route: v, label: v }, null, { status: "match", kind: "inpage_route", route: v });
    if (v === null) return turn("That address isn't one PolitiDex has, so I won't open it.", null, null, { status: "not_found", kind: "inpage_route" });
  }

  // District Voice seat boards: "open the District Voice room for ut-hd-16".
  if (/\b(district voice|voice room|district room|seat board|district board)\b/.test(t) && NAV_VERB_RE.test(t)) {
    const sm = /\b([a-z]{2})[-\s](cd|hd|sd)[-\s]0*(\d{1,3}(?:-p\d)?)\b/.exec(t);
    if (sm) {
      const slug = sm[1] + "-" + sm[2] + "-" + sm[3];
      if (DISTRICT_SLUGS.has(slug)) {
        const route = "/district/" + slug;
        return turn("Opening the District Voice board for " + slug.toUpperCase() + ".", { route, label: "District Board" }, null, { status: "match", kind: "district", route });
      }
      return turn("I couldn't find a live District Voice board for " + slug.toUpperCase() + ".", null, null, { status: "not_found", kind: "district" });
    }
  }

  if (NAV_VERB_RE.test(t) || /^(the )?(open forum|evidence leads|usa voice|people's proposals)$/.test(t)) {
    if (/^(who|what|why|how|when|did|does|is|are)\b/.test(t)) return null;
    for (const [room, re] of ROOM_PHRASES) {
      if (!re.test(t)) continue;
      const route = compassVoiceRoomRoute(room);
      const label = COMPASS_VOICE_ROOM_LABELS[room];
      return turn("Taking you to " + label + " on District Voice.", { route, label: label + " (District Voice)" }, null, { status: "match", kind: "voice_room", route });
    }
  }

  if (/\bballot\b/.test(t) && /\bseat\b/.test(t) && NAV_VERB_RE.test(t)) {
    let seat = null;
    if (/\bstate senate\b/.test(t)) seat = "statesenate";
    else if (/\bstate (house|rep|representative)\b/.test(t)) seat = "statehouse";
    else if (/\b(senate|senator)\b/.test(t)) seat = "senate";
    else if (/\b(house|representative|congress)\b/.test(t)) seat = "house";
    else if (/\bgovernor\b/.test(t)) seat = "governor";
    else if (/\b(local|mayor|city council)\b/.test(t)) seat = "local";
    if (seat) {
      const route = "/ballot?seat=" + seat;
      return turn("Opening the " + COMPASS_BALLOT_SEATS[seat] + " seat on your ballot.", { route, label: "Your Ballot · " + COMPASS_BALLOT_SEATS[seat] }, null, { status: "match", kind: "ballot_seat", route });
    }
  }
  return null;
}

function pageMention(t) {
  if (/\b(tracker|politician list|browse politicians)\b/.test(t)) return "/tracker";
  if (/\b(library|legislation)\b/.test(t)) return "/library";
  if (/\b(alignment|align)\b/.test(t)) return "/align";
  if (/\b(mandate)\b/.test(t)) return "/mandate";
  if (/\b(join the people|personaldex|my desk|\/me)\b/.test(t)) return "/me";
  if (/\bsunlight\b/.test(t)) return "/sunlight";
  return null;
}

function actionTurn(id, value, reply, route) {
  const a = validateCompassInpageAction(value === undefined ? { id } : { id, value });
  if (!a) return null;
  const spec = COMPASS_INPAGE_ACTIONS[id];
  const nav = { route: route || spec.page, label: route || spec.page };
  return turn(reply, nav, a, { status: "match", kind: "inpage_action", action: a, route: nav.route });
}

/** Safe in-page filter / tab / mode requests. */
export function resolveCompassInpageActionIntent(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 220 || raw.length < 3) return null;
  const t = normText(raw).replace(/[?!.]+$/, "").trim();
  if (/\b(save|confirm|submit|delete|sign in|log in|log out|sign out)\b/.test(t)) return null;
  if (/^(who|what|why|how|when|did|does|is|are)\b/.test(t)) return null;
  const verb = /\b(filter|show|switch|sort|only|just|view|open|see|go to|take me|jump|reset|clear|select|pick|change|display|list|rank)\b/.test(t);
  if (!verb) return null;
  const page = pageMention(t);

  // /tracker
  const trackerCtx = page === "/tracker" || (/\bpoliticians\b/.test(t) && /\b(filter|only|just|show|list)\b/.test(t));
  if (trackerCtx) {
    if (/\b(reset|clear)\b.*\bfilters?\b/.test(t)) return actionTurn("tracker_reset", undefined, "Resetting the Politician Tracker filters.", "/tracker");
    if (/\b(republicans?|gop)\b/.test(t)) return actionTurn("tracker_party", "R", "Filtering the Politician Tracker to Republicans.", "/tracker");
    if (/\bdemocrats?\b/.test(t)) return actionTurn("tracker_party", "D", "Filtering the Politician Tracker to Democrats.", "/tracker");
    if (/\bindependents?\b/.test(t)) return actionTurn("tracker_party", "I", "Filtering the Politician Tracker to Independents and other parties.", "/tracker");
    if (/\bsenators\b/.test(t) && !/state senate/.test(t)) return actionTurn("tracker_office", "senator", "Filtering the Politician Tracker to U.S. Senators.", "/tracker");
    if (/\brepresentatives\b/.test(t) && !/state/.test(t)) return actionTurn("tracker_office", "representative", "Filtering the Politician Tracker to U.S. Representatives.", "/tracker");
    if (/\bgovernors\b/.test(t)) return turn("Filtering the Politician Tracker to current governors.", { route: "/tracker?office=governor&status=office", label: "Current governors" }, { id: "tracker_office", page: "/tracker", value: "governor", status: "office" }, { status: "match", kind: "governor_list", route: "/tracker?office=governor&status=office", state: null });
    if (/\bstate (legislators|lawmakers)\b/.test(t)) return actionTurn("tracker_office", "state", "Filtering the Politician Tracker to state legislators.", "/tracker");
    if (/\bofficeholders\b/.test(t)) return actionTurn("tracker_status", "office", "Filtering the Politician Tracker to current officeholders.", "/tracker");
    if (/\b2026 candidates\b/.test(t)) return actionTurn("tracker_status", "candidate", "Filtering the Politician Tracker to 2026 candidates.", "/tracker");
    if (page === "/tracker") {
      const sm = /\b(?:in|from|by)\s+([a-z]+(?: [a-z]+){0,2}?)(?:\s+(?:on|in)\s+(?:the\s+)?tracker)?$/.exec(t);
      if (sm) {
        const st = canonState(sm[1]);
        if (st) return actionTurn("tracker_state", st, "Filtering the Politician Tracker to " + st + ".", "/tracker");
      }
    }
  }

  // /library
  if (page === "/library") {
    if (/\b(explore|archive)\b/.test(t)) return actionTurn("library_mode", "library", "Switching the Library to Explore.", "/library?mode=library");
    if (/\b(legislation|bills) (mode|tab)\b/.test(t) || /\bswitch to (legislation|bills)\b/.test(t)) {
      return actionTurn("library_mode", "legislation", "Switching the Library to Legislation.", "/library?mode=legislation");
    }
    if (/\b(enacted|became law)\b/.test(t)) return actionTurn("library_phase", "enacted", "Showing enacted bills in the Legislation library.", "/library?mode=legislation&phase=enacted");
    if (/\b(currently active|active bills)\b/.test(t)) return actionTurn("library_phase", "active", "Showing currently active bills in the Legislation library.", "/library?mode=legislation&phase=active");
    if (/\bupcoming\b/.test(t)) return actionTurn("library_phase", "upcoming", "Showing upcoming bills in the Legislation library.", "/library?mode=legislation&phase=upcoming");
    if (/\bfollowed\b/.test(t)) return actionTurn("library_phase", "followed", "Showing the bills you follow in the Legislation library.", "/library?mode=legislation&followed=1");
    if (/\b(senate|house) bills\b/.test(t)) {
      const ch = /\bsenate bills\b/.test(t) ? "senate" : "house";
      return actionTurn("library_chamber", ch, "Filtering the Legislation library to " + (ch === "senate" ? "Senate" : "House") + " bills.", "/library?mode=legislation");
    }
    for (const c of COMPASS_LIBRARY_TOPICS) {
      const word = c === "health" ? "health(?: ?care)?" : c;
      if (new RegExp("\\b" + word + "\\b").test(t) && /\b(topic|bills|legislation)\b/.test(t)) {
        return actionTurn("library_topic", c, "Filtering the Legislation library to the " + c + " topic.", "/library?mode=legislation&category=" + c);
      }
    }
  }

  // /align
  if (page === "/align") {
    if (/\b(everyone|all politicians|everybody)\b/.test(t)) return actionTurn("align_scope", "all", "Ranking everyone on Alignment.", "/align");
    if (/\bmy ballot\b/.test(t)) return actionTurn("align_scope", "ballot", "Ranking just your ballot on Alignment.", "/align");
  }

  // /mandate
  if (page === "/mandate") {
    if (/\b(newest|latest|most recent)\b/.test(t)) return actionTurn("mandate_sort", "new", "Sorting the People's Mandate by newest.", "/mandate");
    if (/\b(most supported|top|popular)\b/.test(t)) return actionTurn("mandate_sort", "top", "Sorting the People's Mandate by most supported.", "/mandate");
    if (/\bmy picks\b/.test(t)) return actionTurn("mandate_team", undefined, "Showing the proposals that involve your picks.", "/mandate");
  }

  // /me — region jumps only.
  if (page === "/me") {
    if (/\b(saved|bookmarks?)\b/.test(t)) return actionTurn("me_tab", "saved", "Jumping to your saved items on Join the People.", "/me?tab=saved");
    if (/\b(starred|stars)\b/.test(t)) return actionTurn("me_tab", "stars", "Jumping to your starred politicians on Join the People.", "/me?tab=stars");
    if (/\bballot\b/.test(t)) return actionTurn("me_tab", "ballot", "Jumping to your ballot on Join the People.", "/me?tab=ballot");
    if (/\b(positions|stances)\b/.test(t)) return actionTurn("me_tab", "positions", "Jumping to your positions on Join the People.", "/me?tab=positions");
  }

  // /sunlight chapters.
  if (page === "/sunlight" && !/\b(pharma|healthcare|banking|concrete|rocky mountain)\b/.test(t)) {
    const chapters = [
      ["sh-before-after", /\bbefore (and|&) after\b/],
      ["sh-graph-h", /\basked for (vs\.?|versus) approved\b/],
      ["sh-bill", /\b(bill,? two ways|two ways)\b/],
      ["sh-aim", /\baiming toward\b/],
      ["sh-ledger", /\b(full ledger|ledger shows)\b/],
    ];
    for (const [id, re] of chapters) {
      if (re.test(t)) return actionTurn("sunlight_section", id, "Jumping to \"" + COMPASS_SUNLIGHT_SECTIONS[id] + "\" on Sunlight Governance.", "/sunlight#" + id);
    }
  }
  return null;
}

/** All Mission 2 deterministic resolvers, in priority order. */
export function resolveCompassInpageNavigation(text) {
  return resolveCompassZipLookup(text) || resolveCompassStateLegislatorList(text) || resolveCompassRoomNavigation(text) || resolveCompassInpageActionIntent(text) || null;
}

export function compassInpageActionPromptLines() {
  return [
    "SAFE IN-PAGE ACTIONS (Mission 2):",
    '- Who Reps Me handoff: never ask the visitor for a ZIP code and never look up reps yourself. When the visitor gives a 5-digit US ZIP or a full street address to find their reps or districts ("look up my reps for 84095", "my address is 123 Main St, Layton UT"), take them to Who Reps Me: "stage_directions": { "navigate": { "route": "/find?zip=84095" }, "action": { "id": "zip_lookup", "value": "84095" } }, or for an address "navigate": { "route": "/find" } with "action": { "id": "zip_lookup", "value": "123 Main St, Layton UT" }. When they only give a ZIP, note that a ZIP can span more than one district and a full street address gives their exact federal and state reps.',
    '- Compare 3 or 4 politicians: "/tracker?compare=<pid1>,<pid2>,<pid3>" (2 to 4 roster ids, never more than 4).',
    '- Rooms and seats: /voice?room=usa | forum | leads | proposals (My District is /voice); District Voice seat boards are /district/<slug>; ballot seat views are /ballot?seat=senate | house | governor | statesenate | statehouse | local; /me?tab=positions | stars | ballot | saved.',
    '- To change a safe filter, tab, sort or mode on the page, add "action": { "id": "<action id>", "value": "<allowed value>" } inside stage_directions (plus "navigate" to that page if the visitor is elsewhere). Allowed action ids:',
    "  zip_lookup (/find, 5-digit ZIP or full street address); tracker_party (/tracker: R, D, I or empty); tracker_office (/tracker: president, senator, representative, governor, state, local, candidate, cabinet); tracker_status (/tracker: office, candidate); tracker_state (/tracker: full state name or National); tracker_reset (/tracker);",
    "  library_mode (/library: legislation, library); library_phase (/library: all, active, upcoming, enacted, followed); library_topic (/library: " + COMPASS_LIBRARY_TOPICS.join(", ") + "); library_chamber (/library: house, senate); library_status (/library: " + COMPASS_LIBRARY_STATUSES.join(", ") + ");",
    "  align_scope (/align: ballot, all); mandate_sort (/mandate: top, new); mandate_team (/mandate); me_tab (/me: positions, stars, ballot, saved — section jumps only); sunlight_section (/sunlight: " + Object.keys(COMPASS_SUNLIGHT_SECTIONS).join(", ") + ").",
    "- Never send a CSS selector, element id, script, URL or any action id that is not listed. Never save, confirm, submit, delete, sign in or sign out for the visitor.",
    '- HARD RULE: Compass NEVER saves or auto-confirms a stance and NEVER clicks "Confirm & Save" or any save button, on /me, /my-stances or anywhere else. Only the visitor\'s own click saves.',
  ];
}


/**
 * Switch the Word vs Action lens on a politician profile ("Switch to All Actions",
 * "Switch to All Votes", "Switch to Bills Signed or Vetoed", "Switch to Board-approved").
 */
export function resolveCompassLensSwitch(text, pageManifest = null) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 160) return null;
  const t = normText(raw).replace(/[?!.]+$/, "").trim();
  const path = pageManifest && typeof pageManifest.path === "string" ? pageManifest.path : "";
  const pm = /^(\/p\/[a-z0-9_]+)/i.exec(path);
  if (!pm) return null;
  if (!/\b(?:switch|change|show|use|toggle|view|open|go)\b/.test(t)) return null;
  let value = "";
  let label = "";
  if (/\b(?:board[- ]?approved|board\s+approvals?|board\s+lens)\b/.test(t)) {
    value = "board";
    label = "Board-approved";
  } else if (/\b(?:bills?\s+signed(?:\s+or\s+vetoed)?|bills?\s+only|bills?\s+lens)\b/.test(t)) {
    value = "bundled";
    label = "Bills Signed or Vetoed";
  } else if (/\b(?:all\s+actions?|all\s+votes?)\b/.test(t)) {
    value = "all";
    label = /\bvotes?\b/.test(t) ? "All Votes" : "All Actions";
  }
  if (!value) return null;
  const route = pm[1] + "#word-vs-action";
  return turn(
    "Switching the Word vs Action lens to " + label + " on this profile.",
    { route, label: label + " lens" },
    { id: "person_lens", page: "/p/", value },
    { status: "match", kind: "person_lens", route, lens: value }
  );
}
