// ─────────────────────────────────────────────────────────────────────────────
// Compass — Mission 1: Site-map & route gap resolvers (/terms, /privacy,
// /district/<slug>, /vote/:congress/:chamber/:session/:roll, /committee/:code)
// ─────────────────────────────────────────────────────────────────────────────
// Deterministic resolvers + route verifiers backed by the repo's real indices:
//   · /terms, /privacy          — root HTML pages (terms.html, privacy.html)
//   · /district/<slug>          — 2,445 live district-<slug>.html boards
//   · /vote/:c/:ch/:s/:roll     — published congressional roll-call votes
//   · /committee/<code>         — 163 active committees in db/person-committees.json
// Never invents a district slug, roll call number, or committee code.

import PERSON_COMMITTEES from "../../db/person-committees.json" with { type: "json" };
import { committeeCodes } from "./committee-index.mjs";
import { COMPASS_DISTRICT_SLUG_SET } from "./compass-district-slugs.mjs";
import {
  canonicalCompassDistrictRoute,
  canonicalCompassVoteRoute,
  canonicalCompassCommitteeRoute,
} from "./compass-site-map.mjs";

const NAV_LEAD_RE =
  /^(?:(?:hey |ok |okay |hi )?compass )?(?:(?:please|can you|could you|would you|will you|i want to|i wanna|i would like to|id like to|lets|let us|now)\s+)*(?:please\s+)?(take me to|take me|go to|bring me to|bring me|navigate to|navigate me to|navigate|head to|head over to|jump to|send me to|send me|get me to|open up|open|show me|pull up|visit|view|load)\b\s*(.*)$/i;

const QUESTION_LEAD_RE =
  /^(?:who|what|whats|what's|where|when|why|how|which|did|does|do|is|are|was|were|has|have|had|can you explain|tell me about|explain)\b/i;

const ANALYTICAL_RE =
  /\b(who represents|who holds|who is on|who chairs|who voted|how did|how does|what does|what is|why did|explain|tell me about|where does|stand on|stance on)\b/i;

const STATE_NAME_BY_ABBR = Object.freeze({
  al: "Alabama", ak: "Alaska", az: "Arizona", ar: "Arkansas", ca: "California",
  co: "Colorado", ct: "Connecticut", de: "Delaware", fl: "Florida", ga: "Georgia",
  hi: "Hawaii", id: "Idaho", il: "Illinois", in: "Indiana", ia: "Iowa",
  ks: "Kansas", ky: "Kentucky", la: "Louisiana", me: "Maine", md: "Maryland",
  ma: "Massachusetts", mi: "Michigan", mn: "Minnesota", ms: "Mississippi", mo: "Missouri",
  mt: "Montana", ne: "Nebraska", nv: "Nevada", nh: "New Hampshire", nj: "New Jersey",
  nm: "New Mexico", ny: "New York", nc: "North Carolina", nd: "North Dakota", oh: "Ohio",
  ok: "Oklahoma", or: "Oregon", pa: "Pennsylvania", ri: "Rhode Island", sc: "South Carolina",
  sd: "South Dakota", tn: "Tennessee", tx: "Texas", ut: "Utah", vt: "Vermont",
  va: "Virginia", wa: "Washington", wv: "West Virginia", wi: "Wisconsin", wy: "Wyoming",
  dc: "District of Columbia",
});

// Two-letter abbreviations that are also common English words — only accept them
// as state codes when hyphenated (UT-01, ME-01) or paired with cd/hd/sd/district.
const AMBIGUOUS_ABBRS = new Set(["in", "or", "me", "oh", "ok", "hi", "id", "la", "ma", "mo", "pa", "va", "al", "de", "ne"]);

const STATE_ENTRIES_BY_LEN = Object.entries(STATE_NAME_BY_ABBR)
  .map(([abbr, name]) => [abbr, name.toLowerCase()])
  .sort((a, b) => b[1].length - a[1].length);

const AT_LARGE_STATES = new Set(["ak", "de", "nd", "sd", "vt", "wy"]);

function ordinal(n) {
  const v = n % 100;
  if (v >= 11 && v <= 13) return "th";
  return { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th";
}

function normText(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018\x60]/g, "'")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9'/\-\s#]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function turn(reply, nav, meta) {
  return {
    mode: "ai",
    reply,
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    stage_directions: nav ? { navigate: nav } : null,
    saved: false,
    entity_jump: meta || null,
  };
}

// ── Committee registry (backed by db/person-committees.json) ─────────────────
const ACTIVE_COMMITTEE_CODES = committeeCodes(PERSON_COMMITTEES);
export const COMPASS_COMMITTEE_CODE_SET = new Set(ACTIVE_COMMITTEE_CODES);

function normalizeCommitteePhrase(s) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019\u2018']/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(the|of|for|on|and|u\s*s|united states|permanent|select|special|standing|congressional)\b/g, " ")
    .replace(/\b(subcommittees?|committees?)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const COMMITTEE_SHORT_ALIASES = Object.freeze({
  SSHR00: ["help", "health education labor pensions"],
  SSFI00: ["finance"],
  SSBK00: ["banking", "banking housing urban affairs"],
  SSFR00: ["foreign relations"],
  FA00: ["foreign affairs"],
  WM00: ["ways means", "ways and means"],
  BA00: ["financial services"],
  IF00: ["energy commerce", "energy and commerce"],
  GO00: ["oversight", "oversight government reform"],
  PW00: ["transportation", "transportation infrastructure"],
  SY00: ["science", "science space technology"],
  ED00: ["education workforce", "education labor"],
  II00: ["natural resources"],
  HA00: ["house administration"],
  SSCM00: ["commerce", "commerce science transportation"],
  SSEG00: ["energy natural resources"],
  SSEV00: ["environment", "environment public works"],
  SSGA00: ["homeland security", "homeland security governmental affairs"],
  HM00: ["homeland security"],
  SSRA00: ["rules", "rules administration"],
  RU00: ["rules"],
  SSSB00: ["small business", "small business entrepreneurship"],
  SM00: ["small business"],
  SSAF00: ["agriculture", "agriculture nutrition forestry"],
  AG00: ["agriculture"],
  SSAP00: ["appropriations"],
  AP00: ["appropriations"],
  SSAS00: ["armed services"],
  AS00: ["armed services"],
  SSBU00: ["budget"],
  BU00: ["budget"],
  SSJU00: ["judiciary"],
  JU00: ["judiciary"],
  SSVA00: ["veterans affairs", "veterans"],
  VR00: ["veterans affairs", "veterans"],
  SLIN00: ["intelligence"],
  IG00: ["intelligence"],
  SLET00: ["ethics"],
  SO00: ["ethics"],
  SLIA00: ["indian affairs"],
  SPAG00: ["aging"],
  ZS00: ["china", "ccp", "chinese communist party", "strategic competition"],
  EC00: ["joint economic"],
  JSEC00: ["joint economic"],
  IT00: ["joint taxation"],
  JSTX00: ["joint taxation"],
});

const COMMITTEE_ENTRIES = ACTIVE_COMMITTEE_CODES.map((code) => {
  const row = PERSON_COMMITTEES.committees?.[code] || [];
  const name = String(row[0] || code);
  const chamber = String(row[1] || "").toLowerCase();
  const parent = row[2] ? String(row[2]) : null;
  const normName = normalizeCommitteePhrase(name);
  const aliases = new Set([normName]);
  if (COMMITTEE_SHORT_ALIASES[code]) {
    for (const a of COMMITTEE_SHORT_ALIASES[code]) aliases.add(normalizeCommitteePhrase(a));
  }
  return {
    code,
    route: "/committee/" + code,
    name,
    chamber,
    parent,
    isTopLevel: !parent,
    normName,
    aliases: [...aliases].filter(Boolean),
  };
});

function committeeDisplayLabel(entry) {
  const ch = entry.chamber === "senate" ? "Senate" : entry.chamber === "house" ? "House" : entry.chamber === "joint" ? "Joint" : "";
  if (!ch) return entry.name;
  if (entry.name.toLowerCase().includes(ch.toLowerCase())) return entry.name;
  return ch + " " + entry.name;
}

// ── 1. Legal routes (/terms, /privacy) ───────────────────────────────────────
export function resolveCompassLegalNavigation(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 200) return null;
  if (QUESTION_LEAD_RE.test(raw) || ANALYTICAL_RE.test(raw)) return null;
  const norm = normText(raw).replace(/[?!.]+$/, "").trim();
  if (/^\/?(?:terms(?:\.html)?|terms-of-service|terms-of-use|tos)$/.test(norm)) {
    return turn("Opening PolitiDex Terms of Use.", { route: "/terms", label: "Terms of Use" }, { status: "match", kind: "site", route: "/terms" });
  }
  if (/^\/?(?:privacy(?:\.html)?|privacy-policy)$/.test(norm)) {
    return turn("Opening the PolitiDex Privacy Policy.", { route: "/privacy", label: "Privacy Policy" }, { status: "match", kind: "site", route: "/privacy" });
  }
  const lead = NAV_LEAD_RE.exec(norm);
  const target = lead ? lead[2].replace(/\s+(please|for me|now|thanks|thank you)$/i, "").trim() : norm;
  const isBareLegal = /^(?:the\s+)?(?:politidex\s+)?(terms of service|terms of use|privacy policy|privacy notice)$/.test(target);
  if (!lead && !isBareLegal) return null;

  if (/^(?:the\s+)?(?:politidex\s+)?(?:terms of service|terms of use|terms page|terms|tos)$/.test(target)) {
    return turn("Opening PolitiDex Terms of Use.", { route: "/terms", label: "Terms of Use" }, { status: "match", kind: "site", route: "/terms" });
  }
  if (/^(?:the\s+)?(?:politidex\s+)?(?:privacy policy|privacy notice|privacy page|privacy)$/.test(target)) {
    return turn("Opening the PolitiDex Privacy Policy.", { route: "/privacy", label: "Privacy Policy" }, { status: "match", kind: "site", route: "/privacy" });
  }
  return null;
}

// ── 2. Roll-call vote routes (/vote/:congress/:chamber/:session/:roll) ───────
export function resolveCompassVoteNavigation(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  if (QUESTION_LEAD_RE.test(raw) || ANALYTICAL_RE.test(raw)) return null;

  // Direct path: /vote/...
  const directMatch = /(?:^|\s)(\/vote\/[^\s?!,;)]+)/i.exec(raw);
  if (directMatch) {
    const canon = canonicalCompassVoteRoute(directMatch[1]);
    if (canon) {
      const parts = canon.split("/");
      const cong = parts[2], ch = parts[3], sess = parts[4], roll = parts[5];
      const chTitle = ch === "senate" ? "Senate" : "House";
      const label = cong + ordinal(Number(cong)) + " Congress " + chTitle + " Roll Call #" + roll;
      return turn(
        "Opening " + label + " (Session " + sess + ").",
        { route: canon, label },
        { status: "match", kind: "vote", route: canon }
      );
    }
    return turn(
      "That roll-call address isn't a valid PolitiDex vote route. Roll-call pages use /vote/<congress>/<house|senate>/<session 1-2>/<roll>.",
      null,
      { status: "not_found", kind: "vote" }
    );
  }

  const norm = normText(raw).replace(/[?!.]+$/, "").trim();
  const lead = NAV_LEAD_RE.exec(norm);
  if (!lead) return null;
  const target = lead[2].replace(/\s+(please|for me|now|thanks|thank you)$/i, "").trim();

  const hasRollWord = /\b(roll[\s-]*call|roll\s*#?\s*\d+|(house|senate)\s+vote\s*#?\s*\d+|vote\s*#?\s*\d+.*\b(congress|session|house|senate)\b)\b/i.test(target);
  if (!hasRollWord) return null;

  const chMatch = /\b(house|senate)\b/i.exec(target);
  const chamber = chMatch ? chMatch[1].toLowerCase() : null;

  let congress = null;
  const congMatch = /\b(\d{1,4})(?:st|nd|rd|th)?\s+congress\b/i.exec(target) || /\bcongress\s+(?:no\.?\s*|#\s*)?(\d{1,4})\b/i.exec(target);
  if (congMatch) congress = Number(congMatch[1]);

  let session = null;
  let sessionExplicit = false;
  const sessNumMatch = /\bsession\s+(?:no\.?\s*|#\s*)?(\d{1,3})\b/i.exec(target) || /\b(\d{1,2})(?:st|nd|rd|th)\s+session\b/i.exec(target);
  if (sessNumMatch) {
    session = Number(sessNumMatch[1]);
    sessionExplicit = true;
  } else if (/\bfirst\s+session\b/i.test(target)) {
    session = 1;
    sessionExplicit = true;
  } else if (/\bsecond\s+session\b/i.test(target)) {
    session = 2;
    sessionExplicit = true;
  }

  let roll = null;
  const rollMatch =
    /\broll[\s-]*call\s*(?:vote\s*)?(?:no\.?\s*|number\s*|#\s*)?(\d{1,6})\b/i.exec(target) ||
    /\broll\s*(?:no\.?\s*|number\s*|#\s*)?(\d{1,6})\b/i.exec(target) ||
    /\b(?:house|senate)\s+vote\s*(?:no\.?\s*|number\s*|#\s*)?(\d{1,6})\b/i.exec(target) ||
    /\bvote\s*(?:no\.?\s*|number\s*|#\s*)?(\d{1,6})\b/i.exec(target);
  if (rollMatch) roll = Number(rollMatch[1]);

  if (congress === null || !chamber || roll === null) {
    const missing = [];
    if (congress === null) missing.push("the Congress (for example, 119th Congress)");
    if (!chamber) missing.push("the chamber (House or Senate)");
    if (roll === null) missing.push("the roll-call number");
    return turn(
      "To open that roll-call vote without guessing, please include " + missing.join(" and ") + ".",
      null,
      { status: "ambiguous", kind: "vote" }
    );
  }

  const resolvedSession = sessionExplicit ? session : 1;
  const route = canonicalCompassVoteRoute("/vote/" + congress + "/" + chamber + "/" + resolvedSession + "/" + roll);
  if (!route) {
    return turn(
      "That roll-call reference is outside valid U.S. Congress bounds (Congress 1–125, House or Senate, Session 1 or 2, Roll 1–2000), so I won't open an invalid vote page.",
      null,
      { status: "not_found", kind: "vote" }
    );
  }

  const chTitle = chamber === "senate" ? "Senate" : "House";
  const label = congress + ordinal(congress) + " Congress " + chTitle + " Roll Call #" + roll;
  const note = sessionExplicit ? " (Session " + resolvedSession + ")." : " (Session 1). If you meant Session 2, just say session 2.";
  return turn(
    "Opening " + label + note,
    { route, label },
    { status: "match", kind: "vote", route }
  );
}

// ── 3. Committee routes (/committee/:code) ───────────────────────────────────
export function resolveCompassCommitteeNavigation(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  if (QUESTION_LEAD_RE.test(raw) || ANALYTICAL_RE.test(raw)) return null;

  // Direct path: /committee/<code>
  const directMatch = /(?:^|\s)(\/committee\/[^\s?!,;)]+)/i.exec(raw);
  if (directMatch) {
    const canon = canonicalCompassCommitteeRoute(directMatch[1]);
    if (canon) {
      const code = canon.slice("/committee/".length);
      if (COMPASS_COMMITTEE_CODE_SET.has(code)) {
        const entry = COMMITTEE_ENTRIES.find((e) => e.code === code);
        const label = entry ? committeeDisplayLabel(entry) : "Committee " + code;
        return turn("Opening " + label + ".", { route: canon, label }, { status: "match", kind: "committee", route: canon });
      }
    }
    return turn(
      "I couldn't find a PolitiDex committee with that code, so I won't open an invalid committee page.",
      null,
      { status: "not_found", kind: "committee" }
    );
  }

  const norm = normText(raw).replace(/[?!.]+$/, "").trim();
  const lead = NAV_LEAD_RE.exec(norm);
  if (!lead) return null;
  const target = lead[2].replace(/\s+(please|for me|now|thanks|thank you)$/i, "").trim();

  // Explicit committee code: "open committee SSJU00", "go to WM00", "open committee ZZ99"
  const codeWithWord = /\b(?:committee|subcommittee)\s+([a-z]{2,6}\d{2})\b/i.exec(target);
  const bareCode = /^(?:the\s+)?([a-z]{2,6}\d{2})$/i.exec(target);
  const codeHit = codeWithWord || bareCode;
  if (codeHit) {
    const code = codeHit[1].toUpperCase();
    if (COMPASS_COMMITTEE_CODE_SET.has(code)) {
      const entry = COMMITTEE_ENTRIES.find((e) => e.code === code);
      const label = entry ? committeeDisplayLabel(entry) : "Committee " + code;
      return turn("Opening " + label + ".", { route: "/committee/" + code, label }, { status: "match", kind: "committee", route: "/committee/" + code });
    }
    return turn(
      "I couldn't find a PolitiDex committee with code " + code + ", so I won't open a page that may not exist.",
      null,
      { status: "not_found", kind: "committee" }
    );
  }

  const mentionsCommitteeWord = /\b(committee|subcommittee)\b/i.test(target);
  const chamberMatch = /\b(senate|house|joint)\b/i.exec(target);
  const chamberHint = chamberMatch ? chamberMatch[1].toLowerCase() : null;

  const queryCore = target
    .replace(/^(?:the\s+)?(?:u\.?\s*s\.?\s+)?/i, "")
    .replace(/\b(senate|house|joint)\b/gi, " ")
    .trim();
  const queryNorm = normalizeCommitteePhrase(queryCore);
  if (!queryNorm || queryNorm.length < 3) return null;

  const pool = chamberHint ? COMMITTEE_ENTRIES.filter((e) => e.chamber === chamberHint) : COMMITTEE_ENTRIES;

  function findMatches(candidates, exactOnly) {
    const exact = [];
    const partial = [];
    for (const c of candidates) {
      if (c.aliases.includes(queryNorm) || c.normName === queryNorm) {
        exact.push(c);
      } else if (!exactOnly && queryNorm.length >= 5) {
        if (c.normName.includes(queryNorm) || c.aliases.some((a) => a.length >= 5 && (a.includes(queryNorm) || queryNorm.includes(a)))) {
          partial.push(c);
        }
      }
    }
    return exact.length ? exact : partial;
  }

  // Prefer top-level committees over subcommittees
  const topPool = pool.filter((e) => e.isTopLevel);
  let matches = findMatches(topPool, !mentionsCommitteeWord);
  if (!matches.length && mentionsCommitteeWord) {
    matches = findMatches(pool, false);
  }

  // Deduplicate identical joint committees if both EC00 & JSEC00 match the same name
  if (matches.length > 1) {
    const seen = new Set();
    const dedup = [];
    for (const m of matches) {
      const k = m.chamber + "|" + m.normName;
      if (!seen.has(k)) { seen.add(k); dedup.push(m); }
    }
    matches = dedup;
  }

  if (matches.length === 1) {
    const m = matches[0];
    const label = committeeDisplayLabel(m);
    return turn("Opening " + label + ".", { route: m.route, label }, { status: "match", kind: "committee", route: m.route });
  }

  if (matches.length > 1) {
    const listed = matches
      .slice(0, 4)
      .map((m) => committeeDisplayLabel(m) + " (" + m.route + ")")
      .join(" and ");
    return turn(
      "More than one committee matches \"" + target + "\": " + listed + ". Which chamber or committee should I open?",
      null,
      { status: "ambiguous", kind: "committee", matches: matches.slice(0, 4).map((m) => m.route) }
    );
  }

  if (mentionsCommitteeWord) {
    return turn(
      "I couldn't find a PolitiDex committee matching \"" + target + "\", so I won't open an unverified committee page.",
      null,
      { status: "not_found", kind: "committee" }
    );
  }

  return null;
}

// ── 4. District routes (/district/<slug>) ────────────────────────────────────
function formatDistrictLabel(slug) {
  const mCd = /^([a-z]{2})-cd-(\d+)$/.exec(slug);
  if (mCd) {
    const st = STATE_NAME_BY_ABBR[mCd[1]] || mCd[1].toUpperCase();
    const num = Number(mCd[2]);
    if (AT_LARGE_STATES.has(mCd[1]) && num === 1) return st + " At-Large Congressional District (" + mCd[1].toUpperCase() + "-AL)";
    return st + "'s " + num + ordinal(num) + " Congressional District (" + mCd[1].toUpperCase() + "-" + String(num).padStart(2, "0") + ")";
  }
  const mHd = /^([a-z]{2})-hd-([a-z0-9-]+)$/.exec(slug);
  if (mHd) {
    const st = STATE_NAME_BY_ABBR[mHd[1]] || mHd[1].toUpperCase();
    return st + " House District " + mHd[2].toUpperCase();
  }
  const mSd = /^([a-z]{2})-sd-([a-z0-9-]+)$/.exec(slug);
  if (mSd) {
    const st = STATE_NAME_BY_ABBR[mSd[1]] || mSd[1].toUpperCase();
    return st + " Senate District " + mSd[2].toUpperCase();
  }
  const mGov = /^([a-z]{2})-gov$/.exec(slug);
  if (mGov) {
    const st = STATE_NAME_BY_ABBR[mGov[1]] || mGov[1].toUpperCase();
    return st + " Governor District Board";
  }
  return "District " + slug.toUpperCase();
}

export function resolveCompassDistrictNavigation(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.length > 240) return null;
  if (QUESTION_LEAD_RE.test(raw) || ANALYTICAL_RE.test(raw)) return null;

  // Direct path: /district/<slug>
  const directMatch = /(?:^|\s)(\/district\/[^\s?!,;)]+)/i.exec(raw);
  if (directMatch) {
    const verified = verifyCompassRouteGapRoute(directMatch[1]);
    if (verified) {
      const slug = verified.slice("/district/".length);
      const label = formatDistrictLabel(slug);
      return turn("Opening " + label + ".", { route: verified, label }, { status: "match", kind: "district", route: verified });
    }
    return turn(
      "I couldn't find a live PolitiDex district board for that district slug, so I won't open an unverified page. You can look up your districts on Find My Districts (/find).",
      null,
      { status: "not_found", kind: "district", suggest: ["/find"] }
    );
  }

  const norm = normText(raw).replace(/[?!.]+$/, "").trim();
  const lead = NAV_LEAD_RE.exec(norm);
  const target = lead ? lead[2].replace(/\s+(please|for me|now|thanks|thank you)$/i, "").trim() : norm;

  // Avoid catching generic "find my districts" / "district voice" site-map phrases
  if (/\b(district voice|find my districts?|my districts?)\b/i.test(target)) return null;

  let candidateSlug = null;
  let explicitDistrictAsk = false;

  // Pattern A: explicit slug or hyphenated code — ut-cd-1, ut-hd-16, ut-sd-3, ut-gov, UT-01, TX-21, AK-AL
  const fullSlug = /\b([a-z]{2})-(cd|hd|sd|house)-0*([a-z0-9-]+)\b/i.exec(target);
  if (fullSlug && STATE_NAME_BY_ABBR[fullSlug[1].toLowerCase()]) {
    const st = fullSlug[1].toLowerCase();
    const kind = fullSlug[2].toLowerCase() === "house" ? "cd" : fullSlug[2].toLowerCase();
    const num = fullSlug[3].toLowerCase();
    candidateSlug = st + "-" + kind + "-" + num;
    explicitDistrictAsk = true;
  }

  if (!candidateSlug) {
    const govSlug = /\b([a-z]{2})-gov\b/i.exec(target);
    if (govSlug && STATE_NAME_BY_ABBR[govSlug[1].toLowerCase()]) {
      candidateSlug = govSlug[1].toLowerCase() + "-gov";
      explicitDistrictAsk = true;
    }
  }

  if (!candidateSlug) {
    // Hyphenated congressional shorthand: UT-01, UT-2, TX-21, CA-12, AK-AL
    const shortHyphen = /\b([a-z]{2})-(?:0*(\d{1,2})|al)\b/i.exec(target);
    if (shortHyphen && STATE_NAME_BY_ABBR[shortHyphen[1].toLowerCase()]) {
      const st = shortHyphen[1].toLowerCase();
      const num = shortHyphen[2] ? String(Number(shortHyphen[2])) : "1";
      candidateSlug = st + "-cd-" + num;
      explicitDistrictAsk = true;
    }
  }

  if (!candidateSlug && lead) {
    // Spaced code with explicit chamber: "UT CD 2", "UT HD 16", "UT SD 3"
    const spacedChamber = /\b([a-z]{2})\s+(cd|hd|sd)\s+0*(\d{1,3})\b/i.exec(target);
    if (spacedChamber && STATE_NAME_BY_ABBR[spacedChamber[1].toLowerCase()]) {
      candidateSlug = spacedChamber[1].toLowerCase() + "-" + spacedChamber[2].toLowerCase() + "-" + Number(spacedChamber[3]);
      explicitDistrictAsk = true;
    }
  }

  if (!candidateSlug && lead) {
    // Spaced non-ambiguous state abbr + number with "district": "district UT 2", "TX 21 district"
    const spacedDist = /\b(?:district\s+)?([a-z]{2})\s+0*(\d{1,2})\b/i.exec(target);
    if (
      spacedDist &&
      /\bdistrict\b/i.test(target) &&
      STATE_NAME_BY_ABBR[spacedDist[1].toLowerCase()] &&
      !AMBIGUOUS_ABBRS.has(spacedDist[1].toLowerCase())
    ) {
      candidateSlug = spacedDist[1].toLowerCase() + "-cd-" + Number(spacedDist[2]);
      explicitDistrictAsk = true;
    }
  }

  // Pattern B: Full state name + district
  if (!candidateSlug && lead) {
    let matchedState = null;
    for (const [abbr, stateName] of STATE_ENTRIES_BY_LEN) {
      const re = new RegExp("\\b" + stateName.replace(/\s+/g, "\\s+") + "(?:'s)?\\b", "i");
      if (re.test(target)) {
        matchedState = abbr;
        break;
      }
    }
    if (matchedState) {
      const stHouse = /\b(?:state\s+)?(?:house|assembly|hd)\s+(?:district\s+)?0*(\d{1,3})\b/i.exec(target);
      const stSenate = /\b(?:state\s+)?(?:senate|sd)\s+(?:district\s+)?0*(\d{1,3})\b/i.exec(target);
      const atLarge = /\bat[\s-]*large\b/i.test(target) && /\bdistrict\b/i.test(target);
      const ordDist = /\b(\d{1,2})(?:st|nd|rd|th)\s+(?:u\.?\s*s\.?\s+)?(?:congressional\s+)?district\b/i.exec(target);
      const distNum = /\b(?:congressional\s+)?district\s+(?:no\.?\s*|#\s*)?0*(\d{1,2})\b/i.exec(target);

      if (stHouse) {
        candidateSlug = matchedState + "-hd-" + Number(stHouse[1]);
        explicitDistrictAsk = true;
      } else if (stSenate) {
        candidateSlug = matchedState + "-sd-" + Number(stSenate[1]);
        explicitDistrictAsk = true;
      } else if (atLarge) {
        candidateSlug = matchedState + "-cd-1";
        explicitDistrictAsk = true;
      } else if (ordDist) {
        candidateSlug = matchedState + "-cd-" + Number(ordDist[1]);
        explicitDistrictAsk = true;
      } else if (distNum) {
        candidateSlug = matchedState + "-cd-" + Number(distNum[1]);
        explicitDistrictAsk = true;
      }
    }
  }

  // Only allow bare district codes without a nav lead when the entire message is the code
  if (!lead && candidateSlug && !/^[a-z]{2}-(?:cd-|hd-|sd-|house-|gov)?(?:[0-9a-z-]+|al)$/i.test(norm)) {
    return null;
  }

  if (!candidateSlug) return null;

  if (COMPASS_DISTRICT_SLUG_SET.has(candidateSlug)) {
    const route = "/district/" + candidateSlug;
    const label = formatDistrictLabel(candidateSlug);
    return turn("Opening " + label + ".", { route, label }, { status: "match", kind: "district", route });
  }

  if (explicitDistrictAsk) {
    return turn(
      "I couldn't find a PolitiDex district page for \"" + target + "\", so I won't open an unverified district route. You can look up your districts on Find My Districts (/find).",
      null,
      { status: "not_found", kind: "district", suggest: ["/find"] }
    );
  }

  return null;
}

// ── Unified dispatcher & model-route verifier ────────────────────────────────
export function resolveCompassRouteGapNavigation(text) {
  return (
    resolveCompassLegalNavigation(text) ||
    resolveCompassVoteNavigation(text) ||
    resolveCompassCommitteeNavigation(text) ||
    resolveCompassDistrictNavigation(text) ||
    null
  );
}

/**
 * Verify model-proposed /district/, /vote/, and /committee/ routes against real
 * PolitiDex registries and bounds. Returns:
 *   - canonical route string when verified
 *   - null when the route is one of these prefixes but invalid/unverified
 *   - undefined when the route is NOT one of these prefixes (caller handles it)
 */
export function verifyCompassRouteGapRoute(route) {
  if (typeof route !== "string") return undefined;
  const r = route.trim();
  const base = r.split(/[?#]/)[0];
  const suffix = r.slice(base.length);

  if (/^\/district(?:\/|$)/i.test(base)) {
    const canon = canonicalCompassDistrictRoute(base);
    if (!canon) return null;
    const slug = canon.slice("/district/".length);
    if (COMPASS_DISTRICT_SLUG_SET.has(slug)) return "/district/" + slug + suffix;
    // Normalize aliases: /district/ut-house-1 or /district/ut-01 → /district/ut-cd-1
    const alias = /^([a-z]{2})-(?:house-)?0*(\d{1,2})$/.exec(slug);
    if (alias) {
      const mapped = alias[1] + "-cd-" + Number(alias[2]);
      if (COMPASS_DISTRICT_SLUG_SET.has(mapped)) return "/district/" + mapped + suffix;
    }
    return null;
  }

  if (/^\/vote(?:\/|$)/i.test(base)) {
    const canon = canonicalCompassVoteRoute(base);
    return canon ? canon + suffix : null;
  }

  if (/^\/committee(?:\/|$)/i.test(base)) {
    const canon = canonicalCompassCommitteeRoute(base);
    if (!canon) return null;
    const code = canon.slice("/committee/".length);
    return COMPASS_COMMITTEE_CODE_SET.has(code) ? canon + suffix : null;
  }

  return undefined;
}
