import { primarySourceRejection } from "./primary-source-gate.mjs";
// ─────────────────────────────────────────────────────────────────────────────
// page-ownership.mjs — is this item THEIRS? (locker-own-v1 + locker-attrib-v1)
// ─────────────────────────────────────────────────────────────────────────────
// Evidence is what a politician said or did, correctly attributed to them. It
// does not have to sit on their own page. This module decides, from a page's
// address and the item's own text, whether an item may be stored, served or
// promoted as theirs. It is applied:
//   · when the cron is about to store a Locker item (lockerDecision);
//   · when the Locker is served and promoted (ownEvidenceRows) — so an item
//     already stored that is not correctly tied to them stops counting at once;
//   · by the re-score pass, which retires those items to the retired store.
//
// THEIR OWN PAGE (locker-own-v1, unchanged): accepted by address, as before.
// ATTRIBUTED EVIDENCE (locker-attrib-v1): a page that is not theirs counts
// when the item itself names them and quotes their words or cites a vote or
// bill of theirs, and the line confirms it is this person (office, state,
// district, or a federal host for a federal official). A line that points at
// a different person is refused (identity_mismatch).
//   TIER 1  official pages that are not theirs (caucus / leadership sites,
//           legislature archives, committee / agency / other members' sites,
//           government sites): a quote attributed to them by name, or a line
//           naming them on a specific vote or bill.
//   TIER 2  any other host (newsrooms, interviews, outside sites): the same
//           two tests. The item rests on that quote or vote; the article is
//           kept as the source link.
//   TIER 3  never evidence: opinion / op-ed / editorial / letters, advocacy
//           scorecards, ratings, endorsements and voter guides, and reference
//           pages ABOUT them (encyclopedias, profile and money-tracking sites).
//           Discovery may still use them to find sources.
//
// ACCEPTED (own: true)
//   member_site    a House / Senate office site whose name is the politician's
//                  (benniethompson.house.gov, blakemoore.house.gov,
//                  ocasio-cortez.house.gov, leaderarchive-hoyer.house.gov).
//   campaign_site  a non-government site whose address names the politician
//                  (jamestalarico.com, ginafortexas.com, flintformontana.com),
//                  or a site the curated data cites for this politician and no
//                  one else.
//   legislature_member_page  a state legislature page whose own address names
//                  the member (nyassembly.gov/mem/Jane-Doe/…), or a legislature
//                  host that names them.
//   office_site    a state executive office site (governor, attorney general,
//                  secretary of state, …) of the office this politician holds,
//                  in their state; whitehouse.gov for the President.
//   record         the politician's own turns in the Congressional Record or a
//                  GPO hearing transcript (the speech pipeline keeps only their
//                  own words), and Congress.gov pages of their own record.
//   video          own-channel video (the video pipeline is out of scope here
//                  and keeps its own rules).
//   agency_head    a federal agency's own site, when they are the CURRENT head of that
//                  agency (office title in the roster) and the page names them.
//   named_speaker  a committee or agency site, accepted because the quote is
//                  attributed to this politician ("…,” said Rep. X). Under
//                  locker-attrib-v1 the line must not point at someone else.
//   attributed_quote  a page that is not theirs, accepted because it carries
//                  a quote attributed to them by name, with an identity check.
//   cited_action   a page that is not theirs, accepted because it names them
//                  on a specific vote or sponsored / introduced bill.
//   discovery_match  a campaign-pages URL the discovery job already matched
//                  to them as their own site.
//   official_bio_site  a site their official state legislature member page
//                  links as their own web page (db/official-bio-sites.json,
//                  built offline by scripts/gen-official-bio-sites.mjs). The
//                  legislature published the link, so the site is theirs even
//                  when its address does not name them (repstephanie.com).
//                  Only pages on that host, or on the host the link redirects
//                  to (a04.asmdc.org → aguiar-curry.asmdc.org). The
//                  boilerplate, third-party and quote rules for what a page
//                  SAYS are unchanged.
//
// REJECTED (own: false) — never scored into, stored in or served from the Locker
//   clerk          clerk.house.gov (disclosure menus, not anyone's statement).
//   white_house    whitehouse.gov for anyone but the President (issue headings
//                  are the administration's, not a staff member's).
//   committee      a committee / caucus / leadership site, unless the quote is
//                  attributed to this politician (named_speaker above).
//   other_member   a House / Senate site that names someone else
//                  (mikethompson.house.gov for Bennie Thompson).
//   legislature_other  a legislature page that is not this member's own
//                  (bill pages, other members, chamber news).
//   agency         a federal agency site, unless the quote names them (or agency_head).
//   foreign_site   any other site that neither names the politician nor is on
//                  file as theirs, and has no attributed quote or cited act.
//   not_evidence   a tier-3 page (opinion, scorecard, endorsement, reference).
//   identity_mismatch  the line names someone else (another first name with
//                  their surname, another office, or another state's tag).
//
// Pure apart from the read-only data imports below. Nothing here writes.

import SHARE_INDEX from "../../db/share-index.json" with { type: "json" };
import BIO_SITES from "../../db/official-bio-sites.json" with { type: "json" };
import OFFICIAL_CITED from "../../db/raw-ingest-official-cited-2026-11.json" with { type: "json" };
import DIRECT_CITED from "../../db/raw-ingest-direct-cited-2026-11.json" with { type: "json" };
import CONFIRMED_CAMPAIGN_HOSTS from "../../db/own-campaign-hosts.json" with { type: "json" };
// The campaign-pages file (the discovery job's matches, folded in at build time)
// — read only by the discovery-match rule below, for cp- pages.
import DISCOVERED from "../../db/raw-ingest-discovered-2026-11.json" with { type: "json" };
import { quotedSpeakerOf } from "./stance-score-core.mjs";

export const OWNERSHIP_VERSION = "locker-own-v2";

const PEOPLE = (SHARE_INDEX && SHARE_INDEX.people) || {};
// Roster aliases (alias → canonical id) both ways, so "celeste_maloy" / "maloy" find one name.
const ALIASES = (SHARE_INDEX && SHARE_INDEX.personAliases) || {};
const ALIAS_OF = Object.fromEntries(Object.entries(ALIASES).map(([a, c]) => [c, a]));

const hostOf = (link) => { try { return new URL(String(link)).hostname.toLowerCase().replace(/^www\d?\./, ""); } catch { return ""; } };
const pathOf = (link) => { try { return decodeURIComponent(new URL(String(link)).pathname).toLowerCase(); } catch { return ""; } };
const squash = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

// ── Trusted citations: hosts the curated data already cites for ONE politician ──
function citedHosts() {
  const byPid = new Map();
  const pidsByHost = new Map();
  const add = (pid, url) => {
    const h = hostOf(url);
    if (!h) return;
    if (!byPid.has(pid)) byPid.set(pid, new Set());
    byPid.get(pid).add(h);
    if (!pidsByHost.has(h)) pidsByHost.set(h, new Set());
    pidsByHost.get(h).add(pid);
  };
  for (const src of [OFFICIAL_CITED, DIRECT_CITED]) {
    for (const [pid, list] of Object.entries((src && src.politicians) || {})) for (const x of list || []) add(pid, x.url);
  }
  const shared = new Set([...((OFFICIAL_CITED && OFFICIAL_CITED.shared_hosts) || []), ...((DIRECT_CITED && DIRECT_CITED.shared_hosts) || [])].map((h) => String(h).replace(/^www\./, "")));
  for (const [h, s] of pidsByHost) if (s.size > 1) shared.add(h);
  return { byPid, shared };
}
const CITED = citedHosts();
const CONFIRMED = new Map();
for (const [pid, list] of Object.entries((CONFIRMED_CAMPAIGN_HOSTS && CONFIRMED_CAMPAIGN_HOSTS.hosts) || {})) {
  for (const x of list || []) {
    const h = String((x && x.host) || "").toLowerCase().replace(/^www\d?\./, "");
    if (!h) continue;
    if (!CONFIRMED.has(h)) CONFIRMED.set(h, new Set());
    CONFIRMED.get(h).add(ALIASES[pid] || pid);
  }
}
const confirmedOnlyFor = (host, pid) => {
  const owners = CONFIRMED.get(host);
  return Boolean(owners && owners.size === 1 && owners.has(ALIASES[pid] || pid) && !CITED.shared.has(host));
};
/** Is `host` cited in the curated data for this politician and nobody else? */
export const citedOnlyFor = (host, pid) => Boolean(CITED.byPid.get(pid)?.has(host)) && !CITED.shared.has(host);

// ── The politician's name, as address-friendly tokens ──
const NAME_SUFFIX = new Set(["jr", "sr", "ii", "iii", "iv", "md", "phd", "esq"]);
const NICKNAMES = {
  robert: ["bob", "bobby", "rob", "robby"], william: ["bill", "billy", "will"], james: ["jim", "jimmy", "jamie"],
  richard: ["rick", "dick", "rich"], thomas: ["tom", "tommy"], michael: ["mike"], charles: ["chuck", "charlie"],
  joseph: ["joe"], john: ["jack", "johnny"], edward: ["ed", "ted", "eddie"], daniel: ["dan", "danny"],
  christopher: ["chris"], steven: ["steve"], stephen: ["steve"], timothy: ["tim"], gregory: ["greg"],
  benjamin: ["ben"], bennie: ["benny"], patrick: ["pat"], kenneth: ["ken"], ronald: ["ron"], donald: ["don"],
  anthony: ["tony"], andrew: ["andy", "drew"], jeffrey: ["jeff"], jonathan: ["jon"], nicholas: ["nick"],
  samuel: ["sam"], katherine: ["kate", "katie", "kathy"], catherine: ["cathy", "kate"], elizabeth: ["liz", "beth", "betsy"],
  margaret: ["maggie", "peggy"], patricia: ["pat", "patty"], deborah: ["deb", "debbie"], susan: ["sue", "susie"],
  rebecca: ["becky"], jennifer: ["jen", "jenny"], kimberly: ["kim"], alexandria: ["alex"], alexander: ["alex"],
  frederick: ["fred"], lawrence: ["larry"], raymond: ["ray"], gerald: ["jerry"], jerrold: ["jerry"], douglas: ["doug"],
  matthew: ["matt"], zachary: ["zach"], joshua: ["josh"], david: ["dave"], gabriel: ["gabe"], abigail: ["abby"],
};

/** { first: [..], middle: [..], last: [..], surname, full } for a politician id, or null. */
export function nameTokens(pid, people = PEOPLE) {
  const rec = people[pid] || people[ALIASES[pid]] || people[ALIAS_OF[pid]];
  const raw = rec && rec.n ? String(rec.n) : String(pid || "").split("_").join(" ");
  const words = raw.replace(/\([^)]*\)|["“”]/g, " ").split(/[\s,]+/).map((w) => w.replace(/\.$/, "")).filter(Boolean);
  const clean = words.filter((w) => !NAME_SUFFIX.has(w.toLowerCase().replace(/\./g, "")));
  if (!clean.length) return null;
  const lastWord = clean[clean.length - 1];
  const lastParts = lastWord.split(/[-’']/).map(squash).filter((x) => x.length > 1);
  const surname = squash(lastWord);
  const first = clean.length > 1 ? squash(clean[0]) : "";
  const middle = clean.slice(1, -1).map(squash).filter((x) => x.length > 0);
  const firsts = new Set([first, ...(NICKNAMES[first] || [])].filter(Boolean));
  for (const [full, nicks] of Object.entries(NICKNAMES)) if (nicks.includes(first)) firsts.add(full);
  if (first) firsts.add(first[0]);
  // Two-word surnames ("Blunt Rochester", "Van Hollen", "Cortez Masto", "Miller-Meeks").
  const surnames = new Set([surname, ...lastParts]);
  // No roster name: every part of the id may be the surname ("david_spencer_utco").
  if (!(rec && rec.n)) for (const w of clean.map(squash)) if (w.length >= 3) surnames.add(w);
  if (clean.length >= 3) surnames.add(squash(clean.slice(-2).join("")));
  return { known: Boolean(rec && rec.n), first: [...firsts], middle, surnames: [...surnames].filter((x) => x.length > 1), surname, full: squash(clean.join("")), office: String(rec?.o || ""), state: String(rec?.s || "") };
}

// ── Kinds of host ──
const CHAMBER_HOST = /\.(house|senate)\.gov$/;
const COMMITTEE_WORD = /^(?:democrats|republicans|dems|gop|majority|minority|committee|caucus|budget|rules|judiciary|homeland|oversight|appropriations|approps|energycommerce|energy|commerce|financialservices|banking|finance|foreign|foreignaffairs|armedservices|armed|edworkforce|edlabor|help|naturalresources|transportation|waysandmeans|science|agriculture|ag|veterans|vets|smallbusiness|sbc|intelligence|ethics|cha|epw|hsgac|indian|aging|rpc|dpcc|dpc|jec|cecc|leader|majorityleader|democraticleader|republicanleader|speaker|whip|majoritywhip|republicanwhip|democraticwhip|clerk|docs|bioguide|history|kids|chaplain|cao|oig|crs|library|disclosures|lobbyingdisclosure|efd|ecfr|sergeantatarms|uscp|aoc)(?:$|-)/;
const MEMBER_PREFIX = new Set(["rep", "sen", "senator", "congressman", "congresswoman", "leaderarchive", "leader", "whip"]);
// The politician's own turns in an official record (speech pipeline) — not a shared page voice.
const RECORD_TYPE = /\b(?:congressional record|hearing transcript|floor speech|extension of remarks)\b/i;
const RECORD_HOST = /^(?:govinfo\.gov|congress\.gov|bioguide\.congress\.gov)$/;
const VIDEO_HOST = /(?:^|\.)(?:youtube\.com|youtu\.be)$/;
const LEGISLATURE_HOST = /(?:^|\.)(?:legis|legislature|leg|assembly|nyassembly|nysenate|capitol|palegis|le|house\.utleg|senate\.utleg|ilga|mgaleg|malegislature|wisleg|azleg|leg\.wa|cga|njleg|flsenate|myfloridahouse|house\.mo|senate\.mo|ncleg|scstatehouse|tn|lis\.virginia|virginiageneralassembly|kslegislature|akleg|capitol\.hawaii|legislature\.mi|house\.mi|senate\.michigan|mnsenate|house\.mn|oregonlegislature|nmlegis|iowalegislature|legis\.iowa|ohiohouse|ohiosenate|indianahousedemocrats|indianasenaterepublicans|kyleg|legislature\.ky|alison|ga|house\.ga|senate\.ga|txhouse|house\.texas|senate\.texas|capitol\.texas)\b/;
const STATE_GOV = /\.(?:gov|us)$/;

// ── Open States member pages on legislature hosts the generic rules refuse ──
// A sitting legislator's own page, as the state's legislature publishes it
// (Open States lists it). Exact hosts only — never a bare .gov / .us — and per
// host: the state the person holds office in, their chamber, and the address
// shape of a single member's page, which always carries the member's own id or
// district. Chamber homepages, roster indexes and bill pages have no such id
// and stay refused; so does any other host, and any link the source type does
// not mark as an Open States member page.
const OPEN_STATES_MEMBER_HOSTS = {
  "legis.state.pa.us": { state: "Pennsylvania", pages: [
    { office: /\bstate representative\b/i, at: /^\/cfdocs\/legis\/home\/member_information\/house_bio\.cfm\?id=\d{1,6}$/ },
    { office: /\bstate senator\b/i, at: /^\/cfdocs\/legis\/home\/member_information\/senate_bio\.cfm\?id=\d{1,6}$/ },
  ] },
  "house.mo.gov": { state: "Missouri", pages: [
    { office: /\bstate representative\b/i, at: /^\/memberdetails\.aspx\?&?district=\d{1,3}$/ },
  ] },
  "assembly.ca.gov": { state: "California", pages: [
    { office: /\bstate assembly member\b/i, at: /^\/assemblymembers\/\d{1,2}$/ },
  ] },
  "senate.la.gov": { state: "Louisiana", pages: [
    { office: /\bstate senator\b/i, at: /^\/smembers(?:\.aspx)?\?id=\d{1,3}$/ },
  ] },
  "legislature.maine.gov": { state: "Maine", pages: [
    { office: /\bstate representative\b/i, at: /^\/house(?:\/house)?\/memberprofiles\/details\/\d{1,5}$/ },
    { office: /\bstate senator\b/i, at: /^\/district\d{1,2}\/?$/ },
  ] },
  // Batch 2 (state-legislator URL seed): West Virginia lawmaker pages name the
  // member in the query (lawmaker.cfm?member=Delegate%20Adkins), and Arizona
  // member pages carry the legislator id (house-member/?legislature=57&...&legislator=2366).
  // Each chamber's path only accepts that chamber's member title / page.
  "wvlegislature.gov": { state: "West Virginia", pages: [
    { office: /\bstate house delegate\b/i, at: /^\/house\/lawmaker\.cfm\?member=(?:delegate|speaker)(?:%20|\+)[a-z][a-z.'-]*(?:(?:%20|\+|,|%2c)[a-z.]*)*$/ },
    { office: /\bstate senator\b/i, at: /^\/senate1\/lawmaker\.cfm\?member=(?:senator|president)(?:%20|\+)[a-z][a-z.'-]*(?:(?:%20|\+|,|%2c)[a-z.]*)*$/ },
  ] },
  "legis.state.wv.us": { state: "West Virginia", pages: [
    { office: /\bstate house delegate\b/i, at: /^\/house\/lawmaker\.cfm\?member=(?:delegate|speaker)(?:%20|\+)[a-z][a-z.'-]*(?:(?:%20|\+|,|%2c)[a-z.]*)*$/ },
    { office: /\bstate senator\b/i, at: /^\/senate1\/lawmaker\.cfm\?member=(?:senator|president)(?:%20|\+)[a-z][a-z.'-]*(?:(?:%20|\+|,|%2c)[a-z.]*)*$/ },
  ] },
  "azleg.gov": { state: "Arizona", pages: [
    { office: /\bstate representative\b/i, at: /^\/(?:house\/)?house-member\/\?legislature=\d{1,3}(?:&session=\d{1,4})?&legislator=\d{1,6}$/ },
    { office: /\bstate senator\b/i, at: /^\/(?:senate\/)?senate-member\/\?legislature=\d{1,3}(?:&session=\d{1,4})?&legislator=\d{1,6}$/ },
  ] },
};
function openStatesMemberPage(host, link, st, t) {
  const h = OPEN_STATES_MEMBER_HOSTS[host];
  if (!h || !/\(open states\)/i.test(st) || !/member page/i.test(st)) return false;
  if (!t || !t.known || !t.office || !new RegExp(`^${h.state}\\b`, "i").test(t.office)) return false;
  let u; try { u = new URL(String(link)); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port || u.hash) return false;
  const at = `${u.pathname}${u.search}`.toLowerCase();
  return h.pages.some((p) => p.office.test(t.office) && p.at.test(at));
}
// Montana Legislator Explorer member pages (final-4 tier-3 cleanup): see ruleOwnership.
function montanaExplorerMemberPage(host, link, t) {
  if (host !== "legislators.legmt.gov") return false;
  if (!t || !t.known) return false;
  if (!/^Montana\b/.test(t.state) || !/^Montana State (?:Representative|Senator)\b/.test(t.office)) return false;
  let u; try { u = new URL(String(link)); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port || u.search) return false;
  if (u.pathname !== "/") return false;
  return /^#\/legislator\/\d{1,6}$/.test(u.hash);
}
const FEDERAL_AGENCY = /^(?:[a-z0-9-]+\.)*(?:cms|hhs|dhs|doj|justice|state|defense|war|treasury|energy|epa|usda|commerce|labor|dol|ed|hud|va|dot|transportation|interior|doi|nasa|sba|ftc|fcc|sec|fda|cdc|nih|opm|gsa|ustr|usaid|fema|ice|cbp|uscis|irs|ssa|nlrb|eeoc|fec|osc|oge|whitehouse|omb)\.gov$/;

const STATE_ABBR = { alabama: "al", alaska: "ak", arizona: "az", arkansas: "ar", california: "ca", colorado: "co", connecticut: "ct", delaware: "de", florida: "fl", georgia: "ga", hawaii: "hi", idaho: "id", illinois: "il", indiana: "in", iowa: "ia", kansas: "ks", kentucky: "ky", louisiana: "la", maine: "me", maryland: "md", massachusetts: "ma", michigan: "mi", minnesota: "mn", mississippi: "ms", missouri: "mo", montana: "mt", nebraska: "ne", nevada: "nv", newhampshire: "nh", newjersey: "nj", newmexico: "nm", newyork: "ny", northcarolina: "nc", northdakota: "nd", ohio: "oh", oklahoma: "ok", oregon: "or", pennsylvania: "pa", rhodeisland: "ri", southcarolina: "sc", southdakota: "sd", tennessee: "tn", texas: "tx", utah: "ut", vermont: "vt", virginia: "va", washington: "wa", westvirginia: "wv", wisconsin: "wi", wyoming: "wy" };
const EXEC_OFFICE = [
  { office: /\bgovernor\b/i, not: /\blieutenant|\blt\.?\s/i, host: /(?:^|\.)(?:gov|governor|[a-z]{2}gov|gov[a-z]{2})\./ },
  { office: /\blieutenant governor|\blt\.? gov/i, host: /(?:^|\.)(?:ltgov|lg|ltg|ltgovernor|lieutenantgovernor)\./ },
  { office: /\battorney general\b/i, host: /(?:^|\.)(?:[a-z]{0,12}(?:ag|oag|ago|attorneygeneral|doj)|atg|law|myfloridalegal|texasattorneygeneral)\./ },
  { office: /\bsecretary of state\b/i, host: /(?:^|\.)(?:sos|sec\.state|secretaryofstate|elections)\b/ },
  { office: /\btreasurer\b/i, host: /(?:^|\.)(?:treasurer|treasury|tre)\b/ },
  { office: /\b(?:auditor|comptroller|controller)\b/i, host: /(?:^|\.)(?:auditor|comptroller|controller|sao)\b/ },
  { office: /\bsuperintendent\b/i, host: /(?:^|\.)(?:schools|education|doe|ode|tea|sde|k12)\b/ },
];

/** The site label (squashed) left of the TLD that carries a name, for a chamber host. */
const chamberLabel = (host) => host.replace(CHAMBER_HOST, "").split(".").pop();

/**
 * Does a site label name this politician? Returns "self", "other" or null:
 *   "self"  — the label is their surname (+ only their own first name /
 *             initials / a member prefix), or their full name;
 *   "other" — the label carries their surname plus SOMEONE ELSE's first name
 *             (mikethompson for Bennie Thompson);
 *   null    — the label does not carry their surname at all.
 */
export function labelNames(label, t) {
  const L = squash(label);
  if (!t || !L) return null;
  if (t.full && L.includes(t.full)) return "self";
  for (const sn of t.surnames.slice().sort((a, b) => b.length - a.length)) {
    if (sn.length < 3 || !L.includes(sn)) continue;
    let rest = L.replace(sn, "");
    // Everything left over must be the politician's own: first name or
    // nickname, middle names / initials, or a member prefix.
    const parts = [...MEMBER_PREFIX, ...t.first, ...t.middle, ...t.middle.map((m) => m[0])].filter(Boolean).sort((a, b) => b.length - a.length);
    let changed = true;
    while (rest && changed) {
      changed = false;
      for (const p of parts) if (rest.startsWith(p) || rest.endsWith(p)) { rest = rest.startsWith(p) ? rest.slice(p.length) : rest.slice(0, -p.length); changed = true; break; }
    }
    if (!rest || /^\d+$/.test(rest)) return "self";
    return "other";
  }
  return null;
}

/** Does a non-chamber host name the politician (surname, full name, or a distinctive first name)? */
function hostNames(host, t) {
  const labels = host.split(".").slice(0, -1).map(squash).join("");
  if (!t) return false;
  if (t.full && labels.includes(t.full)) return true;
  if (t.surnames.some((s) => s.length >= 4 && labels.includes(s))) return true;
  // Campaign addresses often use the first name ("ginafortexas.com") — only a
  // distinctive one (5+ letters) with a campaign word, so "johnforcongress" for
  // any John does not pass on the first name alone.
  // Campaign addresses often use a first name or a short surname
  // ("ginafortexas.com", "zach4texas.com", "joinadrian.com", "coyforohio.com"):
  // the name must sit right before "for" / "4", or right after "join" / "vote" /
  // "elect" / "team" / "friendsof", or be a 4+ letter first name beside the
  // state's name — never a first name on its own.
  const host1 = host.split(".").slice(-2, -1)[0] || "";
  const names = [...new Set([...t.first, ...t.surnames, ...t.first.filter((f) => f.length >= 5).map((f) => f.slice(0, 4))].filter((x) => x.length >= 2))];
  const st = t.state ? squash(String(t.state).split(/[·,]/)[0]) : "";
  const sc = stateCode(t.state);
  for (const nm of names) {
    const i = host1.indexOf(nm);
    if (i < 0) continue;
    const after = host1.slice(i + nm.length).replace(/^[a-z]{0,2}(?=for|4)/, "");
    const before = host1.slice(0, i);
    if (/^(?:for|4)/.test(after)) return true;
    if (/(?:join|vote|elect|reelect|team|friendsof|meet|go|choose|with)(?:4|for)?$/.test(before)) return true;
    if (nm.length >= 4 && st && (after.startsWith(st) || before.endsWith(st) || (sc && after === sc))) return true;
  }
  return false;
}

/** Is a quote attributed, in its own words, to this politician ("…,” said Sen. X)? */
export function namedSpeakerQuote(texts, pid) {
  return (texts || []).some((t) => typeof t === "string" && quotedSpeakerOf(t, pid) === "self");
}

const stateCode = (state) => {
  const s = String(state || "").split(/[·,]/)[0].trim();
  return STATE_ABBR[squash(s)] || (/^[A-Z]{2}$/.test(s) ? s.toLowerCase() : "");
};

/**
 * A state or local executive office site of the office this politician holds:
 * governor / AG / secretary of state … sites in their state, or the city /
 * county site of a mayor or county official. Returns true or false.
 */
function execOfficeSite(host, t) {
  const office = t.office || "";
  const sc = stateCode(t.state);
  const stateName = Object.keys(STATE_ABBR).find((k) => STATE_ABBR[k] === sc) || "";
  const labels = host.split(".");
  const inState = Boolean(sc) && (labels.includes(sc) || (stateName && squash(host).includes(stateName)) || labels.slice(0, -1).some((l) => l.startsWith(sc) || l.endsWith(sc)));
  if (inState && EXEC_OFFICE.some((e) => e.office.test(office) && !(e.not && e.not.test(office)) && e.host.test(host + "."))) return true;
  // Mayor of Phoenix → phoenix.gov; "Mayor, West Jordan" → westjordan.utah.gov;
  // "Carbon County Commission" → carbon.utah.gov / carboncounty…
  const place = /\bmayor(?: of|,)\s+([A-Za-z .'-]+)/i.exec(office) || /\b([A-Z][A-Za-z .'-]+?)\s+(?:County|City|Town)\b/.exec(office);
  if (place) {
    const p = squash(place[1]);
    if (p.length >= 3 && squash(labels.slice(0, -1).join("")).startsWith(p)) return true;
  }
  return false;
}

/**
 * A federal agency's site, when the politician is the CURRENT head of that agency
 * (agency_head). The office title kept for them (db/share-index.json people[pid].o)
 * is looked up, exactly, in the table below; the page host must be that agency's
 * host or one of its subdomains (never a look-alike address or a substring). Titles
 * that say Former, Deputy, Candidate, Acting or -elect never match, and a state's
 * plain "Secretary of State" / "Attorney General" is not in the table. The page must
 * also NAME them (their surname in the address slug, or in the page title / source
 * label / an item line, as long as that text does not point at someone else) — agency sites keep pages from earlier heads, and no
 * start dates are stored.
 */
const AGENCY_HEAD_HOSTS = {
  "secretary of commerce": ["commerce.gov"],
  "u.s. secretary of education": ["ed.gov"],
  "fbi director": ["fbi.gov"],
  "u.s. secretary of the treasury": ["treasury.gov"],
  "u.s. secretary of the interior": ["doi.gov", "interior.gov"],
  "u.s. secretary of labor": ["dol.gov"],
  "u.s. secretary of energy": ["energy.gov"],
  "u.s. secretary of veterans affairs": ["va.gov"],
  "u.s. secretary of transportation": ["transportation.gov", "dot.gov"],
  "secretary of defense": ["defense.gov", "war.gov"],
  "secretary of homeland security": ["dhs.gov"],
  "u.s. secretary of agriculture": ["usda.gov"],
  "u.s. secretary of housing & urban development": ["hud.gov"],
  "u.s. secretary of state": ["state.gov"],
  "u.s. attorney general": ["justice.gov"],
};
const NOT_CURRENT_HEAD = /\b(?:former|deputy|candidate|acting|interim|nominee|designate)\b|-elect\b/i;
const NAME_LEAD_EXTRA = new Set(["director", "fbi", "meet", "about", "from", "bio", "biography", "news", "release", "statement", "remarks", "by", "says"]);
function agencyHeadSite(host, link, quotes, t) {
  const office = String(t?.office || "").trim().replace(/\s+/g, " ");
  if (!t || !t.known || !office || NOT_CURRENT_HEAD.test(office)) return false;
  const hosts = AGENCY_HEAD_HOSTS[office.toLowerCase()];
  if (!hosts || !hosts.some((h) => host === h || host.endsWith("." + h))) return false;
  // The page names them: their surname as a word in the address ("howard-lutnick",
  // "director-patel"; not another person's first name in front of it) ...
  const words = pathOf(link).split(/[^a-z0-9]+/).filter(Boolean);
  const own = new Set([...t.first, ...t.middle]);
  const inPath = words.some((w, i) => t.surnames.includes(w) && w.length >= 3
    && (i === 0 || /^\d+$/.test(words[i - 1]) || words[i - 1].length === 1 || own.has(words[i - 1]) || NAME_LEAD_EXTRA.has(words[i - 1]) || TITLE_WORDS.has(words[i - 1])));
  // ... or in the page title, the source label or a line the item rests on, as long as that text does not point at someone else.
  const inLine = (quotes || []).some((q) => { if (typeof q !== "string") return false; const id = identityOnLine(q, t, host); return id.named && !id.conflict; });
  return inPath || inLine;
}

/**
 * Who owns the page? → { own: boolean, kind, reason }.
 * `page`: { link, politicianId, sourceType?, quotes? } — `quotes` are the
 * verbatim excerpts the item rests on (for the named-speaker exception).
 */
// ── Discovery match (campaign-pages lane only) ──────────────────────────────
// A page pulled by the discovered campaign pages lane (source id "cp-…") whose
// URL the discovery job already matched to this politician as their own site
// (source_class "own_site" in the campaign-pages file: campaign or personal
// site) is their own page, even when the host does not name them and the
// source type does not say "campaign" or "official". The match is by
// politician + URL (scheme, "www." and a trailing slash ignored); the cp- id
// alone proves nothing. Every other source keeps the rules below unchanged.
export const DISCOVERY_SOURCE_PREFIX = "cp-";
const discoveryUrlKey = (u) => {
  try {
    const x = new URL(String(u || ""));
    return `${x.hostname.toLowerCase().replace(/^www\d?\./, "")}${x.pathname.replace(/\/+$/, "").toLowerCase()}${x.search}`;
  } catch { return ""; }
};
const DISCOVERY_INDEXES = new WeakMap();
// The raw-ingest cron reads the campaign-pages list from the discovery Blobs at
// run time (raw-ingest-campaign-pages.mjs) and sets it here, so a page that
// reached the lane without a deploy is matched the same way. null → the file.
let RUNTIME_DISCOVERED = null;
export function setRuntimeDiscovered(doc) { RUNTIME_DISCOVERED = doc && typeof doc === "object" ? doc : null; }
function discoveryIndex(doc) {
  if (!doc || typeof doc !== "object") return new Map();
  let idx = DISCOVERY_INDEXES.get(doc);
  if (idx) return idx;
  idx = new Map();
  for (const [pid, p] of Object.entries(doc.politicians || {})) {
    const m = new Map();
    for (const u of Array.isArray(p?.urls) ? p.urls : []) {
      if (!u || u.source_class !== "own_site") continue;
      const k = discoveryUrlKey(u.url);
      if (k && !m.has(k)) m.set(k, { url: u.url, source_type: u.source_type || "campaign site (the politician's own)", kind: u.kind || "campaign_site" });
    }
    if (m.size) idx.set(pid, m);
  }
  DISCOVERY_INDEXES.set(doc, idx);
  return idx;
}
/**
 * The discovery entry ({ url, source_type, kind }) that links one of `urls` to
 * `politicianId`, for a campaign-pages source id; null otherwise.
 * `discovered` overrides the campaign-pages file (tests).
 */
export function discoveryMatch({ sourceId, politicianId, urls = [] } = {}, { discovered = RUNTIME_DISCOVERED || DISCOVERED } = {}) {
  if (!String(sourceId || "").startsWith(DISCOVERY_SOURCE_PREFIX) || !politicianId) return null;
  const m = discoveryIndex(discovered).get(String(politicianId));
  if (!m) return null;
  for (const u of urls) {
    const hit = m.get(discoveryUrlKey(u));
    if (hit) return hit;
  }
  return null;
}
// ── Official bio link (official_bio_site) ───────────────────────────────────
// db/official-bio-sites.json: per politician, the sites their official state
// legislature member page links as their web page. A page on one of those hosts,
// on the host the link redirects to (final_host), or on a subdomain of either,
// is their own page. Hosts linked (or redirected to) by several members were
// dropped by the generator, so a caucus or party site is never matched.
const BIO_INDEXES = new WeakMap();
function bioIndex(doc) {
  if (!doc || typeof doc !== "object") return new Map();
  let idx = BIO_INDEXES.get(doc);
  if (idx) return idx;
  idx = new Map();
  for (const [pid, p] of Object.entries(doc.politicians || {})) {
    const sites = (Array.isArray(p?.sites) ? p.sites : []).filter((x) => x && x.host).map((x) => {
      const hosts = [...new Set([x.host, x.final_host].filter(Boolean).map((h) => String(h).toLowerCase()))];
      return { host: hosts[0], hosts, url: x.final_url || x.url, bio: p.bio };
    });
    if (sites.length) idx.set(pid, sites);
  }
  BIO_INDEXES.set(doc, idx);
  return idx;
}
const bioHostOf = (u) => { try { return new URL(String(u || "")).hostname.toLowerCase().replace(/^www\d?\./, ""); } catch { return ""; } };
/** The bio-linked site ({ host, url, bio }) that `link` (or one of `urls`) is on, for this politician; null otherwise. */
export function bioSiteMatch({ link, politicianId, urls = [] } = {}, { bioSites = BIO_SITES } = {}) {
  if (!politicianId) return null;
  const sites = bioIndex(bioSites).get(String(politicianId));
  if (!sites) return null;
  for (const u of [link, ...urls]) {
    const h = bioHostOf(u);
    if (!h) continue;
    const hit = sites.find((x) => (x.hosts || [x.host]).some((k) => h === k || h.endsWith(`.${k}`)));
    if (hit) return hit;
  }
  return null;
}

/** Citation label for a discovery-matched page: a personal site is named as one. */
export const discoveryAttribution = (m) => (/\bpersonal\b/i.test(`${m?.source_type || ""} ${m?.kind || ""}`) ? "Source: personal site" : "Source: campaign page");

/**
 * Is this a C-SPAN source? By the source label ("official House proceedings
 * video (C-SPAN)", "Source: C-SPAN video") or the c-span.org host. Only the
 * C-SPAN label and host: other YouTube channels are not touched. Pure.
 * Accepts the pageOwnership args ({ sourceType, link, attribution }).
 */
export function isCspanSource({ sourceType = "", attribution = "", link = "", sourceLabel = "", sourceUrl = "" } = {}) {
  if (/\bc-span\b/i.test(`${sourceType} ${attribution} ${sourceLabel}`)) return true;
  for (const u of [link, sourceUrl]) {
    try { if (/(?:^|\.)c-span\.org$/i.test(new URL(String(u)).hostname)) return true; } catch { /* not a URL */ }
  }
  return false;
}

/**
 * The original address of a Wayback Machine copy, else "". Only an exact
 * https://web.archive.org/web/<timestamp>[<flag>_]/<http(s) original> address
 * qualifies (host checked exactly, so look-alike hosts do not). A copy of a copy
 * is not unwrapped. The caller judges the original with the usual rules, so an
 * archive of a page that is not theirs stays not theirs.
 */
export function archivedOriginal(link) {
  let u;
  try { u = new URL(String(link)); } catch { return ""; }
  if (u.protocol !== "https:" || u.hostname.toLowerCase() !== "web.archive.org") return "";
  const m = /^\/web\/\d{4,14}(?:[a-z]{2}_)?\/(https?:\/\/.+)$/i.exec(u.pathname + u.search);
  if (!m) return "";
  let o;
  try { o = new URL(m[1]); } catch { return ""; }
  if (o.hostname.toLowerCase() === "web.archive.org" || o.hostname.toLowerCase().endsWith(".archive.org")) return "";
  return o.href;
}

/**
 * Is this page the politician's own? The ownership rules below, then — for a
 * campaign-pages source only (`sourceId` "cp-…") — the discovery match: the
 * discovery job linked the page (`link` or one of `urls`) to them.
 */
// Michigan: the official house.mi.gov / senate.michigan.gov directories do not host member pages;
// they link each member's page on the official caucus sites. Those pages count as the member's own
// only on these three hosts, only when the path names this Michigan legislator by surname, and only
// when the path does not name a different Michigan legislator who shares that surname.
const MI_CAUCUS_HOSTS = new Set(["gophouse.org", "housedems.com", "senatedems.com"]);
const MI_CAUCUS_SHARED_PATH = /^\/(?:$|(?:news|press-releases?|media|blog|posts|category|tag|issues?|about|contact|members|representatives|senators|leadership|events|videos?|photos?|search|feed|wp-content|wp-json)(?:\/|$))/i;
function michiganCaucusMemberPage(host, link, t, people) {
  if (!MI_CAUCUS_HOSTS.has(host) || !t || !t.known) return false;
  if (t.state !== "Michigan" && !/^Michigan\b/i.test(t.office || "")) return false;
  let u; try { u = new URL(String(link)); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const rawPath = pathOf(link);
  if (MI_CAUCUS_SHARED_PATH.test(rawPath)) return false;
  const path = squash(rawPath);
  if (!path) return false;
  const mine = t.surnames.filter((s) => s.length >= 3 && path.includes(s));
  if (!mine.length) return false;
  // Another Michigan legislator with the same surname: the path must also carry this member's own first name.
  const firsts = (t.first || []).filter((f) => f.length >= 3);
  for (const [pid2] of Object.entries(people || {})) {
    const o = nameTokens(pid2, people);
    if (!o || !o.known || o.full === t.full) continue;
    if (o.state !== "Michigan" && !/^Michigan\b/i.test(o.office || "")) continue;
    if (!/\b(?:Representative|Senator)\b/i.test(o.office || "") || /^Former\b/.test(o.office || "") || /Candidate/i.test(o.office || "")) continue;
    if (!o.surnames.some((s) => mine.includes(s))) continue;
    const theirFirsts = (o.first || []).filter((f) => f.length >= 3 && !firsts.includes(f));
    if (theirFirsts.some((f) => path.includes(f))) return false;
    if (!firsts.some((f) => path.includes(f))) return false;
  }
  return true;
}
function hawaiiMemberId(link) {
  try { return /^\d{1,6}$/.test(new URL(String(link)).searchParams.get("member") || ""); } catch { return false; }
}

export function pageOwnership(args = {}, opts = {}) {
  const result = pageOwnershipCore(args, opts);
  // primary-source-v1: news, reference pages, "in the news" reposts, letters to
  // the editor, missing URLs and generic indexes are never stance sources,
  // including when an attributed quote would otherwise have accepted them.
  const why = primarySourceRejection({
    link: args.link,
    sourceType: args.sourceType,
    attribution: args.attribution,
    sourceLabel: args.sourceLabel,
    title: args.title,
  }, { ownKind: result.own ? result.kind : "" });
  if (why) return { own: false, kind: "not_primary_source", reason: why };
  return result;
}

function pageOwnershipCore(args = {}, opts = {}) {
  // A Wayback Machine copy is judged as the page it copies (see archivedOriginal).
  const orig = archivedOriginal(args.link);
  if (orig) {
    const r = pageOwnership({ ...args, link: orig, urls: (args.urls || []).map((u) => archivedOriginal(u) || u) }, opts);
    return r.own ? { ...r, reason: r.reason + " (read from an archived copy of that page)" } : r;
  }
  // C-SPAN is not a source (see isCspanSource): never theirs, whatever the page.
  if (isCspanSource(args)) return { own: false, kind: "cspan", reason: "C-SPAN video is not used as a source" };
  const base = ruleOwnership(args, opts);
  // Their own page: accepted exactly as before.
  if (base.own && base.kind !== "named_speaker") return base;
  // A quote attributed to them on an official page that is not theirs: the
  // attribution rule below now also checks who is named (locker-attrib-v1).
  if (base.own) {
    const g = attributedEvidence(base, args, opts);
    if (g.own || !args.sourceId) return g;
  }
  if (args.sourceId) {
    const m = discoveryMatch({ sourceId: args.sourceId, politicianId: args.politicianId, urls: [args.link, ...(args.urls || [])] }, opts);
    if (m) return { own: true, kind: "discovery_match", reason: `discovery matched ${m.url} to them as their own site (${m.source_type})`, discovery: m };
  }
  // A site their official legislature bio links as their web page is theirs.
  // Only where the rules found it "not their site" — a tier-3 reference page,
  // the Clerk and the like stay refused.
  if (base.kind === "foreign_site" && !tierThreeReason(args.link, args.sourceType)) {
    const b = bioSiteMatch({ link: args.link, politicianId: args.politicianId, urls: args.urls }, opts);
    if (b) return { own: true, kind: "official_bio_site", reason: `their official legislature bio (${b.bio}) links ${b.host} as their web page`, bio: b };
  }
  // Not their page: evidence only when it is correctly attributed to them.
  return attributedEvidence(base, args, opts);
}

// ── ATTRIBUTED EVIDENCE FROM ANY HOST (locker-attrib-v1) ────────────────────
// Evidence does not have to sit on the politician's own page. It has to be
// THEIRS — their own words or their own act — and correctly tied to them.
// A page that is not theirs counts only through the item's own text:
//
//   TIER 1  official pages that are not theirs (caucus and leadership sites,
//           legislature archives, committee / agency / other members' sites,
//           state government sites): an official statement, release or
//           transcript line that quotes them by name, or names them casting a
//           vote on / sponsoring / introducing a specific bill.
//   TIER 2  any other host (newsrooms, interviews, outside sites): ONLY a direct
//           quote attributed to them by name, or a line naming them on a
//           specific vote or bill. The item rests on that quote or vote; the
//           article is kept as the source link.
//   TIER 3  never evidence, whatever it quotes: opinion pieces / op-eds /
//           editorials / letters, advocacy scorecards, ratings, report cards,
//           endorsements and voter guides, and reference pages ABOUT them
//           (encyclopedias, profile and money-tracking sites). Discovery may
//           still use them to find sources; the Locker never stores them.
//
// IDENTITY. Every accepted line must name them (surname, not just "he" or
// "she") AND carry something that confirms it is this person: their office
// title ("state Rep.", "Sen."), their state (a "(D-Pa.)" tag, the state's
// name, a host in their state), their district, or — for a federal official —
// a federal host. Anything on the line that points at a different person
// rejects it: another first name with their surname ("Shontel Brown" for Amen
// Brown), another office ("Sen." for a representative, "U.S." for a state
// legislator) or another state's tag. The Clerk stays refused.
//
// Older named-speaker acceptances (an official page quoting them, which could
// already be written before this rule) keep their looser name test — "…,” she
// said" on a committee site — but are now refused when the line points at a
// different person. Pure; nothing here writes.
export const ATTRIBUTION_VERSION = "locker-attrib-v1";
/** Kinds accepted because the item's own text ties it to them, not the page. */
export const ATTRIBUTED_KINDS = new Set(["named_speaker", "attributed_quote", "cited_action"]);
/** The kinds this rule adds (not their page, accepted only by attribution). */
export const ATTRIBUTION_ONLY_KINDS = new Set(["attributed_quote", "cited_action"]);

const TIER3_PATH = /\/(?:opinions?|op-?eds?|editorials?|commentary|columns?|columnists?|letters?(?:-to-(?:the-)?editor)?|perspectives?|viewpoints?|guest-?(?:columns?|essays?|opinions?)|scorecards?|score-cards?|report-?cards?|ratings?|voter-?guides?|endorsements?)(?:[\/._-]|$)/i;
const TIER3_TYPE = /\b(?:editorial|letters? to the editor|scorecards?|score cards?|report cards?|ratings?|voter guides?|endorsements?|advocacy group)\b/i;
const TIER3_HOST = /(?:^|\.)(?:wikipedia\.org|wikiwand\.com|ballotpedia\.org|votesmart\.org|opensecrets\.org|followthemoney\.org|influencewatch\.org|politicalgraveyard\.com)$/;
const OFFICIAL_TYPE = /\b(?:official|caucus|legislat\w*|congressional record|hearing transcript|floor speech)\b/i;

/** Tier 3 reason for a page, or "". */
export function tierThreeReason(link, sourceType = "") {
  const host = hostOf(link);
  if (TIER3_HOST.test(host)) return `${host} is a reference page about them, not their words or act`;
  let p = ""; try { p = new URL(String(link)).pathname; } catch { p = ""; }
  if (TIER3_PATH.test(p)) return `an opinion, scorecard, rating or endorsement page (${p}) is never evidence of their position`;
  if (TIER3_TYPE.test(String(sourceType || ""))) return `an opinion, scorecard, rating or endorsement source ("${sourceType}") is never evidence of their position`;
  return "";
}

const FEDERAL_HOST = (host) => CHAMBER_HOST.test(host) || FEDERAL_AGENCY.test(host) || RECORD_HOST.test(host) || host === "whitehouse.gov" || host.endsWith(".whitehouse.gov");
/** Tier 1 (an official page) or 2 (any other host) for a page that is not theirs. */
export function attributionTier(link, sourceType = "") {
  const host = hostOf(link);
  return FEDERAL_HOST(host) || STATE_GOV.test(host) || LEGISLATURE_HOST.test(host) || OFFICIAL_TYPE.test(String(sourceType || "")) ? 1 : 2;
}

const STATE_NAMES = Object.fromEntries(Object.keys(STATE_ABBR).map((k) => [k, k]));
// AP-style state abbreviations used in party-state tags ("D-Pa.", "R-Calif.").
const AP_STATE = { ala: "al", ariz: "az", ark: "ar", calif: "ca", cal: "ca", colo: "co", conn: "ct", del: "de", fla: "fl", ga: "ga", ill: "il", ind: "in", kan: "ks", kans: "ks", ky: "ky", la: "la", md: "md", mass: "ma", mich: "mi", minn: "mn", miss: "ms", mo: "mo", mont: "mt", neb: "ne", nebr: "ne", nev: "nv", nh: "nh", nj: "nj", nm: "nm", ny: "ny", nc: "nc", nd: "nd", okla: "ok", ore: "or", oreg: "or", pa: "pa", penn: "pa", ri: "ri", sc: "sc", sd: "sd", tenn: "tn", tex: "tx", vt: "vt", va: "va", wash: "wa", wva: "wv", wis: "wi", wisc: "wi", wyo: "wy" };
const ABBR_SET = new Set(Object.values(STATE_ABBR));
/** "Pa." / "Pennsylvania" / "PA" → "pa"; anything else (a city, "Philadelphia") → "". */
function stateOfPlace(place) {
  const q = squash(place);
  if (!q) return "";
  if (STATE_ABBR[q]) return STATE_ABBR[q];
  if (AP_STATE[q]) return AP_STATE[q];
  if (q.length === 2 && ABBR_SET.has(q) && /^[A-Z]{2}$/.test(String(place).trim())) return q;
  return "";
}

const officeClassOf = (o) => {
  const s = String(o || "");
  if (/\blieutenant governor|\blt\.? gov/i.test(s)) return "ltgov";
  if (/\bgovernor\b/i.test(s)) return "gov";
  if (/\battorney general\b/i.test(s)) return "ag";
  if (/\bmayor\b/i.test(s)) return "mayor";
  if (/\bsenat/i.test(s)) return "sen";
  if (/\b(?:representative|assembly|delegate|house)\b/i.test(s)) return "rep";
  return null;
};
const officeLevelOf = (o) => {
  const s = String(o || "");
  if (/^\s*U\.?S\.?\b|\bcongress|\bpresident\b/i.test(s)) return "federal";
  if (/\bstate\b/i.test(s) || /\b(?:governor|attorney general|assembly|delegate)\b/i.test(s)) return "state";
  return null;
};
const HONORIFIC_RE = /((?:U\.\s?S\.|US|State|state)\s+)?(Sens?\.|Senators?|Reps?\.|Representatives?|Congress(?:wo)?man|Congressmember|Assembly\s?(?:[Mm]ember|man|woman)|Del\.|Delegate|Lt\.\s?Gov\.|Lieutenant Governor|Gov\.|Governor|Mayor|Attorney General|Atty\.\s?Gen\.)\s+(?:[A-Z][\p{L}.'’-]*\s+){0,3}$/u;
const honorClass = (h) => /^lt|^lieutenant/i.test(h) ? "ltgov" : /^gov/i.test(h) ? "gov" : /^att/i.test(h) ? "ag" : /^mayor/i.test(h) ? "mayor" : /^sen/i.test(h) ? "sen" : "rep";
const honorLevel = (prefix, h) => /^u\.?\s?s/i.test(prefix || "") || /^congress/i.test(h) ? "federal" : /^state/i.test(prefix || "") || /^(?:assembly|del)/i.test(h) ? "state" : null;
// Words that may stand right before a surname without being another first name.
const TITLE_WORDS = new Set(["rep", "reps", "sen", "sens", "senator", "representative", "congressman", "congresswoman", "congressmember", "assemblymember", "assemblyman", "assemblywoman", "member", "delegate", "del", "gov", "governor", "lt", "lieutenant", "mayor", "attorney", "general", "atty", "gen", "state", "us", "u", "s", "ranking", "chair", "chairman", "chairwoman", "chairs", "vice", "leader", "majority", "minority", "whip", "speaker", "democratic", "republican", "democrat", "independent", "caucus", "president", "pro", "tem", "commissioner", "secretary", "treasurer", "auditor", "comptroller", "dr", "mr", "mrs", "ms", "mx", "hon", "honorable", "the", "and", "but", "when", "while", "as", "if", "then", "today", "said", "says", "told", "according", "to", "by", "with", "from", "for", "of", "in", "on", "at", "that", "since", "after", "before", "freshman", "former", "incumbent", "district"]);

/**
 * Who does this line name? → { named, conflict, anchor } for politician
 * tokens `t`, on `host` (with `sourceType`). `named`: their surname is on the
 * line; `conflict`: a reason the line points at someone else; `anchor`: what
 * confirms it is this person (office, state, district or a federal host).
 */
export function identityOnLine(text, t, host = "", sourceType = "") {
  const out = { named: false, conflict: "", anchor: "" };
  const s = String(text || "");
  if (!t || !t.known || !s) return out;
  const sc = stateCode(t.state);
  const stName = Object.keys(STATE_ABBR).find((k) => STATE_ABBR[k] === sc) || "";
  const cls = officeClassOf(t.office), lvl = officeLevelOf(t.office);
  const toks = [...s.matchAll(/[\p{L}][\p{L}'’.-]*/gu)];
  const words = toks.map((m) => ({ raw: m[0].replace(/[.'’]+$/, ""), sq: squash(m[0].replace(/['’]s$/i, "")), at: m.index }));
  const firstNames = new Set([...t.first, ...t.middle]);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!(w.sq.length >= 3 && t.surnames.includes(w.sq))) continue;
    out.named = true;
    // Another first name right before the surname: a different person.
    let j = i - 1;
    while (j >= 0 && (/^[A-Z]$/.test(words[j].raw) || (t.middle.includes(words[j].sq) && !t.first.includes(words[j].sq)))) j--;
    if (j >= 0 && /^[A-Z]/.test(words[j].raw) && !TITLE_WORDS.has(words[j].sq) && !firstNames.has(words[j].sq) && !t.surnames.includes(words[j].sq) && !STATE_NAMES[words[j].sq] && s.slice(words[j].at + words[j].raw.length, w.at).trim().length <= 3) {
      if (!/(?<!\b(?:Rep|Reps|Sen|Sens|Gov|Lt|Dr|Mr|Mrs|Ms|Mx|Del|Hon|Atty|Gen|S|U))[.!?]\s*$/.test(s.slice(0, words[j].at))) { out.conflict = `names ${words[j].raw} ${w.raw}, not ${t.first[0] ? t.first[0].charAt(0).toUpperCase() + t.first[0].slice(1) + " " : ""}${w.raw}`; return out; }
    }
    // An office title right before the name.
    const h = HONORIFIC_RE.exec(s.slice(Math.max(0, w.at - 60), w.at));
    if (h) {
      const hc = honorClass(h[2]), hl = honorLevel(h[1], h[2]);
      const title = `${h[1] || ""}${h[2]}`.trim();
      if (cls && hc !== cls) { out.conflict = `"${title}" is a different office from ${t.office}`; return out; }
      if (lvl && hl && hl !== lvl) { out.conflict = `"${title}" is a ${hl} office, not ${t.office}`; return out; }
      if (cls && hc === cls && (lvl === "federal" || hl === "state" || (lvl !== "state" && !hl))) out.anchor ||= `office title "${title}"`;
    }
    // A party-state tag right after the name: "(D-Pa.)", ", R-Texas,".
    const tag = /^\s*[,(]\s*([DRI])\s*[-–—]\s*([A-Z][A-Za-z.]*(?:\s[A-Z][A-Za-z.]*)?)/.exec(s.slice(w.at + w.raw.length, w.at + w.raw.length + 40));
    if (tag) {
      const ts = stateOfPlace(tag[2]);
      if (ts && sc && ts !== sc) { out.conflict = `"${tag[1]}-${tag[2]}" is another state's member`; return out; }
      if (ts && ts === sc) out.anchor ||= `state tag "${tag[1]}-${tag[2]}"`;
    }
  }
  if (!out.named) return out;
  // The rest of the line, the host and the source type.
  if (namesState(s, stName)) out.anchor ||= `their state (${t.state.split(/[·,]/)[0].trim()}) is named`;
  const seat = /\bDistrict\s*0*(\d{1,3})\b/i.exec(`${t.state} ${t.office}`);
  const dist = /\b(?:District\s*0*(\d{1,3})|0*(\d{1,3})(?:st|nd|rd|th)\s+(?:Legislative\s+|Senatorial\s+|Congressional\s+|Assembly\s+)?District)\b/i.exec(s);
  if (seat && dist && (dist[1] || dist[2]) === seat[1]) out.anchor ||= `their district (${seat[1]})`;
  if (lvl === "federal" && FEDERAL_HOST(host)) out.anchor ||= `a federal page (${host})`;
  if (lvl !== "federal" && sc) {
    const labels = host.split(".");
    const legish = STATE_GOV.test(host) || LEGISLATURE_HOST.test(host) || OFFICIAL_TYPE.test(String(sourceType || ""));
    const inState = labels.slice(0, -1).includes(sc) || (stName && squash(host).includes(stName)) || OPEN_STATES_MEMBER_HOSTS[host]?.state?.toLowerCase().replace(/\s+/g, "") === stName
      || (legish && labels.slice(0, -1).some((l) => l.startsWith(sc) || l.endsWith(sc)));
    if (inState && legish) out.anchor ||= `a ${t.state.split(/[·,]/)[0].trim()} government or legislature page (${host})`;
  }
  return out;
}

/** Does `text` name the state (squashed key, "northcarolina")? "Virginia" inside "West Virginia" does not count. */
function namesState(text, stName) {
  if (!stName) return false;
  const words = String(text || "").split(/[^\p{L}]+/u).map(squash).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    if (words[i] === stName && !(stName === "virginia" && words[i - 1] === "west")) return true;
    if (i + 1 < words.length && words[i] + words[i + 1] === stName) return true;
  }
  return false;
}

// Who a quoted line says is speaking: the phrase after "…,” said" (up to a
// comma or bracket), before "said" right after the closing quote ("…,” Brown
// said"), or before "said, “…" at the start. ("said state Rep. Jane Doe" is read
// here; the scorer's own speaker reader is left as it is.)
const SAY_WORDS = "(?:said|says|added|adds|stated|states|noted|notes|explained|continued|remarked|declared|urged|wrote|told)";
const TRAIL_SPEAKER = new RegExp(`^\\s*,?\\s*${SAY_WORDS}\\s+([^,(;:]{1,80})`, "i");
const TRAIL_SPEAKER_SAY = new RegExp(`^\\s*,?\\s*([^,;:“”"]{1,80}?)\\s+${SAY_WORDS}\\b`, "i");
const LEAD_SPEAKER = new RegExp(`([^,;:”"]{1,80}?)\\s+${SAY_WORDS}\\s*[,:]?\\s*$`, "i");
export function quoteSpeakerPhrases(text) {
  const s = String(text || "");
  const out = [];
  const close = Math.max(s.lastIndexOf("”"), s.lastIndexOf('"'));
  if (close >= 0) {
    const tail = s.slice(close + 1);
    const a = TRAIL_SPEAKER.exec(tail) || TRAIL_SPEAKER_SAY.exec(tail);
    if (a) out.push(a[1].trim());
  }
  const opens = [s.indexOf("“"), s.indexOf('"')].filter((i) => i > 0);
  if (opens.length) {
    const b = LEAD_SPEAKER.exec(s.slice(0, Math.min(...opens)));
    if (b) out.push(b[1].trim());
  }
  return out;
}

const ACTION_VERB = /\b(?:voted|votes|vote)\s+(?:yes|no|yea|nay|aye|for|against|in favor of|to)\b|\b(?:co-?sponsor(?:ed|s|ing)?|sponsor(?:ed|s|ing)|(?:re)?introduc(?:ed|es|ing)|authored|filed|prime[- ]sponsored)\b/i;
const BILL_REF = /\b(?:H\.\s?R\.?|S\.|H\.\s?B\.?|S\.\s?B\.?|A\.\s?B\.?|HB|SB|AB|HR|LB|House Bill|Senate Bill|Assembly Bill|House Resolution|Senate Resolution)\s?\d{1,5}\b|\b(?:[A-Z][\w'’-]*,?\s+(?:(?:of|for|and|the|to|in|on|&)\s+)*){1,10}Act\b/;

/**
 * Is `text` one line tying this item to the politician, on a page that is not
 * theirs? → { ok, how: "quote" | "action", reason, conflict? }.
 */
export function attributedLine(text, politicianId, { host = "", sourceType = "", people = PEOPLE } = {}) {
  const s = String(text || "");
  const t = nameTokens(politicianId, people);
  const id = identityOnLine(s, t, host, sourceType);
  if (id.conflict) return { ok: false, conflict: id.conflict, reason: `the line points at someone else: ${id.conflict}` };
  if (!t || !t.known) return { ok: false, reason: "no roster name on file to confirm who the line names" };
  // A direct quote whose named speaker is them (their surname in the speaker phrase).
  const quoted = /[“”"]/.test(s) && quoteSpeakerPhrases(s).some((p) => identityOnLine(p, t).named);
  const verb = ACTION_VERB.exec(s);
  const action = !quoted && verb && BILL_REF.test(s) && quotedSpeakerOf(s, politicianId) !== "other" && id.named
    && t.surnames.some((sn) => { const i = squash(s.slice(0, verb.index)).lastIndexOf(sn); return i >= 0; });
  if (!quoted && !action) return { ok: false, reason: "no quote attributed to them by name and no vote or bill of theirs on the line" };
  if (!id.anchor) return { ok: false, reason: "nothing on the line confirms it is them (no office title, state, district or federal page)" };
  return { ok: true, how: quoted ? "quote" : "action", reason: `${quoted ? "a quote attributed to them by name" : "names them on a specific vote or bill"}, confirmed by ${id.anchor}` };
}

/**
 * The attribution rule for a page that is not the politician's own (or an
 * official page's named-speaker acceptance, `base.kind` "named_speaker").
 * → { own, kind, reason, tier? }.
 */
function attributedEvidence(base, { link, politicianId, sourceType = "", quotes = [] } = {}, { people = PEOPLE } = {}) {
  if (base.kind === "clerk") return base;
  const host = hostOf(link);
  if (!host) return base;
  const t3 = tierThreeReason(link, sourceType);
  if (t3) return { own: false, kind: "not_evidence", reason: t3 };
  const tier = attributionTier(link, sourceType);
  // Only an official page's named-speaker acceptance keeps the older name test.
  const legacy = base.own && base.kind === "named_speaker" && tier === 1;
  let conflict = "", why = "";
  for (const q of quotes || []) {
    if (typeof q !== "string" || !q.trim()) continue;
    const a = attributedLine(q, politicianId, { host, sourceType, people });
    if (a.ok) {
      // `attributed`: accepted because the line is correctly attributed to them
      // (the Locker writer then rests the item on that line, evidence-locker-core).
      if (base.own && base.kind === "named_speaker") return { ...base, attributed: true, tier, reason: `${base.reason}; ${a.reason} — tier ${tier}` };
      return { own: true, kind: a.how === "quote" ? "attributed_quote" : "cited_action", attributed: true, tier, reason: `not their page (${base.reason}), but ${a.reason} — tier ${tier}` };
    }
    if (a.conflict && !conflict) conflict = a.conflict;
    if (!why) why = a.reason;
  }
  if (conflict) return { own: false, kind: "identity_mismatch", reason: `${host}: the item names someone else (${conflict})` };
  if (legacy) return base;
  const refused = base.own ? { own: false, kind: "foreign_site", reason: `${host} is not their site` } : base;
  return why ? { ...refused, reason: `${refused.reason}; ${why}` } : refused;
}

function ruleOwnership({ link, politicianId, sourceType = "", quotes = [], title = "" } = {}, { people = PEOPLE } = {}) {
  const host = hostOf(link);
  const pid = String(politicianId || "");
  if (!host) return { own: false, kind: "foreign_site", reason: "the page has no readable address" };
  const t = nameTokens(pid, people);
  const st = String(sourceType || "");
  const named = () => namedSpeakerQuote(quotes, pid);

  if (VIDEO_HOST.test(host)) return { own: true, kind: "video", reason: "own-channel video (video pipeline rules)" };
  if (host === "clerk.house.gov") return { own: false, kind: "clerk", reason: "clerk.house.gov is the House Clerk's site, not the member's" };
  if (host === "whitehouse.gov" || host.endsWith(".whitehouse.gov")) {
    if (/\bpresident\b/i.test(t?.office || "") && !/\bvice\b/i.test(t?.office || "")) return { own: true, kind: "office_site", reason: "whitehouse.gov is the President's office site" };
    if (named()) return { own: true, kind: "named_speaker", reason: "White House page, but the quote is attributed to them" };
    return { own: false, kind: "white_house", reason: "a White House page speaks for the administration, not for an individual staff member" };
  }
  if (RECORD_HOST.test(host)) {
    if (RECORD_TYPE.test(st) || host !== "govinfo.gov") return { own: true, kind: "record", reason: "their own turns in an official record" };
    return { own: false, kind: "foreign_site", reason: "a GovInfo page that is not their own record" };
  }
  if (CHAMBER_HOST.test(host)) {
    const label = chamberLabel(host);
    const n = labelNames(label, t);
    if (n === "self") return { own: true, kind: "member_site", reason: `${host} is their own office site` };
    if (COMMITTEE_WORD.test(label) || label.includes("-")) {
      if (named()) return { own: true, kind: "named_speaker", reason: `committee site ${host}, but the quote is attributed to them` };
      return { own: false, kind: "committee", reason: `${host} is a committee / leadership site, and the quote is not attributed to them` };
    }
    if (n === "other") return { own: false, kind: "other_member", reason: `${host} is another member's office site` };
    if (named()) return { own: true, kind: "named_speaker", reason: `${host} is not their site, but the quote is attributed to them` };
    return { own: false, kind: "other_member", reason: `${host} is not their office site` };
  }
  if (agencyHeadSite(host, link, [...(quotes || []), title, sourceType], t)) return { own: true, kind: "agency_head", reason: host + " is the agency site of the " + t.office + ", and the page names them" };
  if (FEDERAL_AGENCY.test(host)) {
    if (named()) return { own: true, kind: "named_speaker", reason: `agency site ${host}, but the quote is attributed to them` };
    return { own: false, kind: "agency", reason: `${host} speaks for the agency, not for them personally` };
  }
  // Without a roster name (and office) a government page cannot be matched to
  // the person: only the hard rules above apply to it, and it is kept as
  // configured. A non-government site still has to name them (from the id) or
  // be on file as theirs — the campaign rules below.
  if ((!t || !t.known) && (STATE_GOV.test(host) || LEGISLATURE_HOST.test(host))) return { own: true, kind: "unverified_name", reason: "no roster name on file to check this government address against; kept as configured" };
  const execOffice = t && t.known ? execOfficeSite(host, t) : false;
  if (execOffice) return { own: true, kind: "office_site", reason: `${host} is the ${t.office} office site` };
  if (STATE_GOV.test(host) || LEGISLATURE_HOST.test(host)) {
    const path = squash(pathOf(link));
    if (hostNames(host, t)) return { own: true, kind: /legis|assembly|senate|house|capitol/.test(host) ? "legislature_member_page" : "office_site", reason: `${host} names them` };
    const isLeg = LEGISLATURE_HOST.test(host) || /\b(?:legislat\w*|assembly|senate|house)\b/i.test(st) || /\.(?:senate|assembly)\.[a-z]{2}\.gov$/.test(host);
    if (isLeg) {
      if (t.surnames.some((s) => s.length >= 3 && path.includes(s))) return { own: true, kind: "legislature_member_page", reason: "a legislature page whose address names the member" };
      // California-style district sites (sd05.senate.ca.gov, a27.asmdc.org):
      // the district number must be theirs.
      const dm = /^(?:s[dr]|ad?|hd)0*(\d{1,3})\./.exec(host);
      const seat = /(?:\b(?:SD|HD|AD|District)[-\s]*0*)(\d{1,3})\b/i.exec(`${t.state} ${t.office}`);
      if (dm && seat && dm[1] === seat[1]) return { own: true, kind: "legislature_member_page", reason: `${host} is their district office site` };
      // The legislature's own directory resolved this district site for them.
      if (dm && /member page/i.test(st)) return { own: true, kind: "legislature_member_page", reason: `${host} is their district office site (legislature directory)` };
      if (citedOnlyFor(host, pid)) return { own: true, kind: "legislature_member_page", reason: `${host} is on file as their own legislature site` };
      // A member page the legislature's own directory resolved for them
      // (legislature.vermont.gov/people/single/2026/37410) — never a bill page.
      if (/member page/i.test(st) && /\/(?:people|members?|legislators?|senators?|representatives?|mem)\b/i.test(pathOf(link)) && !/\/(?:bills?|legislation|statute)/i.test(pathOf(link))) {
        return { own: true, kind: "legislature_member_page", reason: "their member page in the legislature's own directory" };
      }
      // Hawaii: the Legislature's member pages are /legislature/memberpage.aspx?member=<id> on
      // capitol.hawaii.gov ("memberpage" has no word boundary after "member", so the rule above misses it).
      // Only that exact path, only with a numeric member id, only for a Hawaii legislator, never a bill page.
      if (/member page/i.test(st) && host === "capitol.hawaii.gov" && /^\/legislature\/memberpage\.aspx\/?$/.test(pathOf(link))
        && hawaiiMemberId(link) && t && t.known && /^Hawaii\b/i.test(t.office || "")) {
        return { own: true, kind: "legislature_member_page", reason: "their member page in the Hawaii Legislature's own directory" };
      }
      if (openStatesMemberPage(host, link, st, t)) return { own: true, kind: "legislature_member_page", reason: `their own member page on ${host} (Open States)` };
      // Montana's Legislator Explorer (final-4 tier-3 cleanup): the official member
      // page is a hash route, https://legislators.legmt.gov/#/legislator/<id>.
      // Only that exact host, only the site root path with no query, only that
      // hash route with a numeric id, and only for a sitting Montana state
      // legislator. The root, any other hash route, and anyone else stay refused.
      if (montanaExplorerMemberPage(host, link, t)) return { own: true, kind: "legislature_member_page", reason: "their member page in the Montana Legislature's Legislator Explorer" };
      if (named()) return { own: true, kind: "named_speaker", reason: "legislature page, but the quote is attributed to them" };
      return { own: false, kind: "legislature_other", reason: `a ${host} page that is not the member's own page (bill, chamber, caucus or another member)` };
    }
    if (citedOnlyFor(host, pid)) return { own: true, kind: "office_site", reason: `${host} is on file as their own office site` };
    if (named()) return { own: true, kind: "named_speaker", reason: `${host} is not their site, but the quote is attributed to them` };
    return { own: false, kind: "foreign_site", reason: `${host} is not their office site` };
  }
  // Michigan official caucus member pages (see michiganCaucusMemberPage).
  if (michiganCaucusMemberPage(host, link, t, people)) return { own: true, kind: "legislature_member_page", reason: `${host} is the official Michigan caucus member page naming them` };
  // Campaign / personal site.
  if (hostNames(host, t)) return { own: true, kind: "campaign_site", reason: `${host} names them` };
  if (confirmedOnlyFor(host, pid)) return { own: true, kind: "campaign_site", reason: host + " is on file as their own confirmed campaign site" };
  if (citedOnlyFor(host, pid)) return { own: true, kind: "campaign_site", reason: `${host} is on file as their own site` };
  if (/\bcampaign\b.*\b(?:own|the politician's own)\b|\(the politician's own\)/i.test(st)) return { own: true, kind: "campaign_site", reason: `${host} was verified as their own campaign site when it was added` };
  if (named()) return { own: true, kind: "named_speaker", reason: `${host} is not their site, but the quote is attributed to them` };
  return { own: false, kind: "foreign_site", reason: `${host} neither names them nor is on file as their site` };
}

/**
 * pageOwnership for a stored Locker item (or a spotlight-shape entry).
 *
 * Judged against the discovery file shipped with the deploy ONLY — never the list
 * the raw-ingest cron loads from Blobs at run time (setRuntimeDiscovered, which
 * only that cron sets). The Locker, the rescore, the serve path and the promotion
 * must all reach the same answer for the same item; when the cron alone judged
 * with the wider list it promoted stance cards that every other path then withheld.
 */
export function itemOwnership(doc) {
  const d = doc || {};
  const pl = d.pipeline || {};
  return pageOwnership({
    link: d.link || d.source?.url,
    politicianId: d.politician_id || pl.politician_id,
    sourceType: d.source_type || pl.source_type,
    attribution: d.attribution || pl.attribution,
    // Campaign-pages items only: the discovery match (see discoveryMatch).
    sourceId: d.source_id || pl.source_id,
    urls: [d.discovery_match?.url || pl.discovery_match?.url].filter(Boolean),
    quotes: [...(Array.isArray(d.excerpts) ? d.excerpts : []), d.excerpt || pl.excerpt].filter(Boolean),
    title: d.title || d.source?.title || pl.title || "",
  }, { discovered: DISCOVERED });
}
