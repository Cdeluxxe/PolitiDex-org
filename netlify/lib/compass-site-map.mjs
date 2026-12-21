// ─────────────────────────────────────────────────────────────────────────────
// Compass — PolitiDex site map for full-site navigation
// ─────────────────────────────────────────────────────────────────────────────
// Every route below was checked against the repo (a root *.html document served
// by Netlify pretty URLs, or an explicit netlify.toml rewrite) and against the
// live site. Nothing here is guessed:
//   /education, /learn, /bills, /compare and /bill/<slug> are NOT live pages
//   (they 404), so they are only accepted as ALIASES that resolve to the real
//   page: Voter Academy (/academy), the Legislation library
//   (/library?mode=legislation), the Politician Tracker (/tracker) and /b/<slug>.
// compass-overlay.js carries the same table on the client;
// scripts/test-compass-full-site-navigation.mjs checks the two stay identical.

export const COMPASS_SITE_MAP = Object.freeze([
  { key: "home", route: "/", label: "PolitiDex Home", page: "index.html", about: "the PolitiDex homepage" },
  { key: "say_vs_do", route: "/#say-vs-do", label: "Search / Say vs Do (Find the Record)", page: "index.html", about: "the homepage search, the All-Seeing Eye, where you search politicians, bills or claims and see Say vs Do receipts" },
  { key: "find", route: "/find", label: "Find My Districts (Voting Location)", page: "find.html", about: "the map where you set your address or ZIP so PolitiDex names your exact seats" },
  { key: "reps", route: "/reps", label: "Who Represents Me", page: "reps.html", about: "your seats and who holds them, plus who else is running" },
  { key: "me", route: "/me", label: "Join the People (PersonalDex)", page: "me.html", about: "your personal workspace: your positions, your ballot so far and saved evidence" },
  { key: "my_stances", route: "/my-stances", label: "Your Stances", page: "my-stances.html", about: "where you set where you stand on the issues" },
  { key: "align", route: "/align", label: "Alignment", page: "align.html", about: "who lines up with your stances and whether their record backs it up" },
  { key: "ballot", route: "/ballot", label: "Ballot & Ballot Workshop", page: "ballot.html", about: "your ballot: see who holds your seats and pick who you want on your ballot" },
  { key: "bills", route: "/library?mode=legislation", label: "Bills & Legislation", page: "library.html", about: "the Legislation library: bills and measures by topic" },
  { key: "library", route: "/library", label: "The Library", page: "library.html", about: "the Digital Library archive" },
  { key: "tracker", route: "/tracker", label: "Politician Tracker (Compare Reps)", page: "tracker.html", about: "browse every politician and compare records side by side" },
  { key: "voice", route: "/voice", label: "District Voice", page: "voice.html", about: "District Voice, USA Voice, the Open Forum and the other community rooms" },
  { key: "usa", route: "/usa", label: "USA Voice", page: "usa.html", about: "the national board" },
  { key: "academy", route: "/academy", label: "Voter Academy (Education Hub)", page: "academy.html", about: "short lessons on how power, money and your vote work" },
  { key: "stances", route: "/stances", label: "Browse Issues", page: "stances.html", about: "every documented position grouped by issue" },
  { key: "evidence", route: "/evidence", label: "Evidence Locker", page: "evidence.html", about: "every receipt in one place" },
  { key: "money", route: "/money", label: "Follow the Money", page: "money.html", about: "who funds your representatives" },
  { key: "mandate", route: "/mandate", label: "The People's Mandate", page: "mandate.html", about: "what people across the country are asking their representatives to do" },
  { key: "courts", route: "/courts", label: "Utah Courts", page: "courts.html", about: "Utah judges and court retention records" },
  { key: "community", route: "/community", label: "Community", page: "community.html", about: "community rooms and local voices" },
  { key: "about", route: "/about", label: "About PolitiDex", page: "about.html", about: "how PolitiDex works, mission and methodology" },
  { key: "terms", route: "/terms", label: "Terms of Use", page: "terms.html", about: "PolitiDex terms of use and service rules" },
  { key: "privacy", route: "/privacy", label: "Privacy Policy", page: "privacy.html", about: "how PolitiDex handles your privacy and data" },
  { key: "compass", route: "/compass", label: "Full Compass Session", page: "compass.html", about: "the full Compass stance guide page" },
  { key: "sunlight", route: "/sunlight", label: "Sunlight Governance", page: "sunlight.html", about: "the Sunlight Governance hub, the whole ledger in the open" },
  { key: "sunlight_pharma", route: "/sunlight-pharma", label: "Sunlight Pharma & Drug Pricing", page: "sunlight-pharma.html", about: "the Sunlight pharma and drug pricing ledger" },
  { key: "sunlight_healthcare", route: "/sunlight-healthcare", label: "Sunlight Healthcare", page: "sunlight-healthcare.html", about: "the Sunlight healthcare ledger" },
  { key: "sunlight_banking", route: "/sunlight-banking", label: "Sunlight Banking", page: "sunlight-banking.html", about: "the Sunlight banking ledger" },
  { key: "sunlight_concrete", route: "/sunlight-concrete", label: "Sunlight Concrete", page: "sunlight-concrete.html", about: "the Sunlight concrete and public works ledger" },
  { key: "sunlight_rmp", route: "/sunlight/rocky-mountain-power", label: "Rocky Mountain Power Rate Case", page: "sunlight-rocky-mountain-power.html", about: "the first working Sunlight example" },
]);

// Old or shorthand spellings the model (or an older prompt) may emit. Each maps
// to a real route above (or a real detail pattern below).
export const COMPASS_ROUTE_ALIASES = Object.freeze({
  "/compass.html": "/compass",
  "/education": "/academy",
  "/learn": "/academy",
  "/bills": "/library?mode=legislation",
  "/compare": "/tracker",
  "/sunlight-governance": "/sunlight",
  "/terms-of-service": "/terms",
  "/terms-of-use": "/terms",
  "/tos": "/terms",
  "/privacy-policy": "/privacy",
  "/index.html": "/",
  "/home": "/",
});

// Detail pages: /p/<slug> (person.html), /b/<slug> (bill.html),
// /i/<slug> (issue.html), /issue/<slug> (spotlight.html), /d/<slug> (index.html),
// /ballot/<state> (state ballot pages).
export const COMPASS_DETAIL_ROUTE_RE = /^\/(?:p|b|i|issue|d)\/[a-z0-9_-]{1,80}$/i;
// State ballot pages that have an explicit netlify.toml rewrite (no /ballot/ut).
export const COMPASS_BALLOT_SUBPAGES = Object.freeze([
  "az", "ca", "co", "fl", "fl-amendment-3", "ga", "il", "mi", "mn", "nc", "nv", "ny", "oh", "pa", "tx", "ut-amendment-a", "ut-amendment-b", "wa", "wi",
].map((s) => "/ballot/" + s));
const DETAIL_PREFIX_ALIASES = Object.freeze({ "/bill/": "/b/", "/person/": "/p/" });

// Real bill files live at /b/<sitting>/<number>: /b/118/H.R.%208035 (federal) or
// /b/2025GS/H.B.%2037 (Utah). The number keeps its exact case, dots, hyphens and
// %20 spaces (plus %2D / %E2%80%94 for "-" and the em dash in nomination rows).
// Anything else (other escapes, "..", extra segments) is not a bill route.
const BILL_SITTING_RE = /^(?:1\d{2}|20\d{2}GS)$/;
const BILL_NUMBER_PATH_RE = /^[A-Za-z0-9.%\-]+$/;
const BILL_NUMBER_TEXT_RE = /^[A-Za-z0-9][A-Za-z0-9.\- \u2014]{0,79}$/;
export function canonicalCompassBillFileRoute(path) {
  const m = /^\/(?:b|bill)\/([^/?#]+)\/([^/?#]+)\/?$/i.exec(String(path || ""));
  if (!m) return null;
  const sitting = m[1];
  const num = m[2];
  if (!BILL_SITTING_RE.test(sitting) || !BILL_NUMBER_PATH_RE.test(num)) return null;
  // Percent escapes are validated by decoding below: any escape sequence whose
  // decoded text is a safe bill character (letters, digits, dot, hyphen, space,
  // em dash) is accepted, including multi-byte UTF-8 such as %E2%80%94.
  // Encoded slash / backslash / dot (%2F, %5C, %2E), control bytes (%00...), "..",
  // and double-encoded escapes decode to text the checks below reject.
  let decoded;
  try { decoded = decodeURIComponent(num); } catch { return null; }
  if (!BILL_NUMBER_TEXT_RE.test(decoded) || decoded.includes("..") || decoded !== decoded.trim()) return null;
  return "/b/" + sitting + "/" + num;
}

// District boards live at /district/<slug> (rewritten to /district-<slug>.html).
// Server-side verifyCompassDetailRoute verifies the slug against the live
// district-*.html registry.
export const COMPASS_DISTRICT_ROUTE_RE = /^\/district\/([a-z]{2}-[a-z0-9_-]{1,60})(?:\.html)?\/?$/i;
export function canonicalCompassDistrictRoute(path) {
  const m = COMPASS_DISTRICT_ROUTE_RE.exec(String(path || ""));
  if (!m) return null;
  return "/district/" + m[1].toLowerCase();
}

// Roll-call vote pages live at /vote/:congress/:chamber/:session/:roll
// (rewritten to /api/vote-page/:congress/:chamber/:session/:roll).
export const COMPASS_VOTE_ROUTE_RE = /^\/vote\/(\d{1,3})\/(house|senate)\/(\d{1,2})\/(?!0+$)(\d{1,5})\/?$/i;
export function canonicalCompassVoteRoute(path) {
  const m = COMPASS_VOTE_ROUTE_RE.exec(String(path || ""));
  if (!m) return null;
  const congress = Number(m[1]);
  const chamber = m[2].toLowerCase();
  const session = Number(m[3]);
  const roll = Number(m[4]);
  if (congress < 1 || congress > 125) return null;
  if (session !== 1 && session !== 2) return null;
  if (roll < 1 || roll > 2000) return null;
  return "/vote/" + congress + "/" + chamber + "/" + session + "/" + roll;
}

// Committee pages live at /committee/:code (rewritten to /api/committee-page/:code).
// Codes are upper-case (e.g. SSJU00, WM00). Server-side verifyCompassDetailRoute
// verifies the code against db/person-committees.json.
export const COMPASS_COMMITTEE_ROUTE_RE = /^\/committee\/([A-Za-z]{2,6}[0-9]{2})\/?$/;
export function canonicalCompassCommitteeRoute(path) {
  const m = COMPASS_COMMITTEE_ROUTE_RE.exec(String(path || ""));
  if (!m) return null;
  return "/committee/" + m[1].toUpperCase();
}

import { compassInpageActionPromptLines } from "./compass-inpage-actions.mjs";

const SAFE_QUERY_RE = /^\?[a-z0-9_=&%.,+-]*$/i;
const SAFE_HASH_RE = /^#[a-z0-9_-]{1,80}$/i;

function splitRoute(route) {
  let s = String(route || "").trim();
  let hash = "";
  let query = "";
  const h = s.indexOf("#");
  if (h >= 0) { hash = s.slice(h); s = s.slice(0, h); }
  const q = s.indexOf("?");
  if (q >= 0) { query = s.slice(q); s = s.slice(0, q); }
  return { path: s, query, hash };
}

/**
 * Resolve a model-proposed navigation route to a verified same-origin PolitiDex
 * route, or null. Never returns off-origin, protocol-relative, scheme, or
 * unknown paths.
 */
export function resolveCompassSiteRoute(route) {
  if (typeof route !== "string") return null;
  const raw = route.trim();
  if (!raw || raw.length > 200) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  if (/[\\\s<>"'\x60]/.test(raw)) return null;
  const { path, query, hash } = splitRoute(raw);
  if (query && !SAFE_QUERY_RE.test(query)) return null;
  if (hash && !SAFE_HASH_RE.test(hash)) return null;
  if (path.includes("//") || path.includes("..") || /%2f|%5c|%2e/i.test(path)) return null;
  const billFile = canonicalCompassBillFileRoute(path);
  if (billFile) return billFile + query + hash;
  const committeeRoute = canonicalCompassCommitteeRoute(path);
  if (committeeRoute) return committeeRoute + query + hash;
  const voteRoute = canonicalCompassVoteRoute(path);
  if (voteRoute) return voteRoute + query + hash;
  const districtRoute = canonicalCompassDistrictRoute(path);
  if (districtRoute) return districtRoute + query + hash;
  let p = path.toLowerCase();
  if (p.length > 1) p = p.replace(/\/+$/, "") || "/";
  if (p.endsWith(".html") && p !== "/compass.html" && p !== "/index.html") {
    const pretty = p.slice(0, -5);
    if (COMPASS_SITE_MAP.some((e) => e.route.split(/[?#]/)[0] === pretty)) p = pretty;
  }
  for (const [from, to] of Object.entries(DETAIL_PREFIX_ALIASES)) {
    if (p.startsWith(from)) p = to + p.slice(from.length);
  }
  let aliasQuery = "";
  if (Object.prototype.hasOwnProperty.call(COMPASS_ROUTE_ALIASES, p)) {
    const a = splitRoute(COMPASS_ROUTE_ALIASES[p]);
    p = a.path;
    aliasQuery = a.query;
  }
  if (COMPASS_DETAIL_ROUTE_RE.test(p) || COMPASS_BALLOT_SUBPAGES.includes(p)) return p + query + hash;
  const entries = COMPASS_SITE_MAP.filter((e) => splitRoute(e.route).path === p);
  if (!entries.length) return null;
  if (query) return p + query + hash;
  const exact = entries.find((e) => !splitRoute(e.route).query) || entries[0];
  const b = splitRoute(exact.route);
  return b.path + (b.query || aliasQuery) + (hash || b.hash);
}

export function compassSiteMapLabel(route) {
  const r = resolveCompassSiteRoute(route);
  if (!r) return "";
  const hit = COMPASS_SITE_MAP.find((e) => e.route === r);
  if (hit) return hit.label;
  if (/^\/p\//.test(r)) return "Politician Profile";
  if (/^\/b\//.test(r)) return "Bill File";
  if (/^\/district\//.test(r)) return "District Board";
  if (/^\/vote\//.test(r)) return "Roll Call Vote";
  if (/^\/committee\//.test(r)) return "Committee";
  return "";
}

export function compassSiteMapPromptLines() {
  const lines = [
    "POLITIDEX SITE MAP (verified live pages; use ONLY these routes for navigation):",
  ];
  for (const e of COMPASS_SITE_MAP) lines.push("- " + e.route + " — " + e.label + ": " + e.about);
  lines.push(
    "- /p/<slug> — a politician's profile (for example /p/bmoore); /b/<sitting>/<number> — a bill file (for example /b/118/H.R.%208035). Only use a profile or bill route that appears in PolitiDex data or on the page; never guess a slug.",
    "- /district/<slug> — a district board (for example /district/ut-cd-1, /district/tx-cd-21, /district/ut-hd-16, /district/ut-sd-3); /vote/<congress>/<chamber>/<session>/<roll> — a published congressional roll-call vote (for example /vote/119/senate/1/42 or /vote/119/house/1/150); /committee/<code> — a congressional committee page (for example /committee/SSJU00 or /committee/WM00). Never invent a district slug, roll call number, or committee code."
  );
  lines.push(
    "NAVIGATION REQUESTS:",
    '- When the visitor asks to go somewhere on PolitiDex ("take me to where I can set my stances", "open District Voice", "show me the bills page", "take me to Sunlight pharma", "let me compare two reps", "open my ballot", "open the education hub", "open terms of service", "show me the privacy policy"), add "stage_directions": { "navigate": { "route": "<exact route from the site map>", "label": "<its label>" } } and make "reply" a brief, friendly spoken confirmation (for example "Taking you to District Voice now.").',
    "- Setting stances: /me (Join the People) or /my-stances. Bills: /library?mode=legislation. Compare reps: /tracker. Education hub: /academy. Ballot workshop: /ballot. Search / Say vs Do: /#say-vs-do. Legal: /terms and /privacy.",
    "- Never invent a route and never use an outside URL. If you are not sure which page they mean, ask one short question instead of navigating.",
    "- Do not navigate for ordinary questions about an issue or a politician; only when the visitor asks to go, open, or be taken somewhere.",
    '- Navigation never saves anything: user stances are still only saved by the visitor\'s own "Confirm & Save" click.',

    "",
    ...compassInpageActionPromptLines()
  );
  return lines;
}
