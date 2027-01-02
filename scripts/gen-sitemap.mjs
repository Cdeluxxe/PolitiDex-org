#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-sitemap.mjs — publish an address for every record that earns one
// ─────────────────────────────────────────────────────────────────────────────
// WHAT THIS WRITES
//
//   sitemap.xml   the front door, the Issue Spotlights, one /p/<pid> entry per
//                 person file that clears the publication floor, one
//                 /b/<sitting>/<number> entry per bill that has an address the
//                 app can actually open, and one /i/<key> entry per issue key
//                 that has something on file to read, and one
//                 /committee/<code> entry per committee page
//                 (db/person-committees.json, members on file)
//   db/sitemap-floor-pending.json
//                 the person files below the floor that pipeline positions
//                 would publish, and how many each needs — the edge reads it
//                 to add them when /sitemap.xml is served (PIPELINE_PENDING)
//   robots.txt    points crawlers at that sitemap and at nothing else — one
//                 Sitemap: line, which is why the bills ride in this file rather
//                 than in a second one nothing links to
//
// WHY A GENERATOR AND NOT A HAND-WRITTEN FILE
//
// Because the floor has to be the app's floor. A sitemap written by hand — or
// generated from "every id in the roster" — would have advertised all 757
// records, including the 148 that carry no cited position at all, and the app
// would then have greeted those arrivals with the "still being built" notice
// profiles-full.js prints for a thin profile. An index entry that lands on
// "still being built" is the same silent lie as a /vote/ link that quietly
// shows the front page.
//
// So this script does not implement a floor. It LOADS the app's floor —
// publication-floor.js, the same file the person-file kicker reads in the
// browser — in a VM alongside the same three data sources the app reads, and asks
// it. If the floor changes, the sitemap changes with it, and there is no second
// copy of the rule to drift.
//
// THE BILLS, AND WHY THEY CAN BE LISTED NOW
//
// This file used to say that no measure page could be advertised, because the
// measure set lives in the database behind /api/voting-record rather than in a
// data file. That was half right. The rows are in the database — and every one of
// them got there through an `INSERT INTO vr_measures` in netlify/database/
// migrations/*.sql, which IS in the repo. scripts/vr-measure-addresses.mjs reads
// those migrations in applied order and rebuilds the identity half of the table,
// then keeps only the rows that can carry an address and open onto something:
// a printed number, a sitting, a citable source_url, and a real title, an issue
// mapping or a formal act on file. Same shape of promise the person floor makes,
// against the same kind of evidence.
//
// The address it publishes is /b/<sitting>/<number> with the number spelled
// exactly as the row prints it — /b/119/H.R.%206644, not /b/119/hr-6644. That is
// not a style preference: getMeasureRef() in netlify/functions/voting-record.mts
// matches `number` exactly, so a slug resolves to nothing, and a sitemap of
// slugs would be a file of addresses that answer 404 at the edge and post "that
// link didn’t resolve to a measure we could load" in the browser.
//
// WHAT IS DELIBERATELY NOT IN HERE
//
//   · No roll-call pages. /vote/<congress>/<chamber>/<roll> is a real,
//     server-visible address, and unlike a bill it cannot be enumerated from the
//     repo: the rolls the ingest cron pulls in arrive without a migration, so any
//     list of them would be a guess dressed as a promise. A roll call is also
//     reachable from the bill it belongs to, which IS now listed, so nothing in
//     the archive is left without a path in.
//   · No measure the migrations do not carry. Rows the live ingest added at
//     runtime are missing from the bill list, and that is the honest cost of not
//     reading the database at build time: it loses a crawl, not the truth.
//     The bill pages the scheduled bill job GENERATES at runtime are the one
//     exception, and they are not added here: they live in Blobs "bill-pages",
//     which this script cannot read, so the edge adds them to this file when
//     /sitemap.xml is served (netlify/edge-functions/sitemap-bill-pages.ts),
//     at the same /b/<congress>/<number> address and leaving every line
//     written here unchanged.
//   · No /me and no /ballot. Both resolve and both are one page, but they are
//     workspaces over the reader's own localStorage, not records, and this file
//     lists records — a crawler that followed either would index an empty desk.
//     /locker is not listed for a different reason: it is now a 301 to /evidence,
//     and a sitemap that lists a redirect hands every crawler a hop it did not
//     need. The evidence locker itself IS listed, at /evidence, with /stances
//     and /courts — see the note beside those three literals below for why a
//     browse room over the record set is not the same thing as a workspace.
//   · No per-judge address. /courts is listed; the judges on it are not. A judge
//     is a person, so their address is /p/<pid> and it is gated by the same floor
//     as everybody else's; /courts/<judge> is not a document this repo serves.
//   · No /district/<seat> boards. Decided, not missed. There are ~2,500 board
//     documents, rendered from one template (scripts/gen-district-boards.mjs),
//     and everything that tells one from another — the sitting member, the room
//     count, the poll, the residents' comments — is painted at runtime from the
//     API. A crawler reads ~2,500 copies of the same shell under different
//     titles, which is exactly the duplicate-document failure the /p/ crawl
//     block was built to undo, and listing them would invite the search engine
//     to treat the whole site as template. The records a board is about are
//     already here: the seated member at /p/<pid>, through the floor, and the
//     district file at /d/<seat> where one ships. A board's address still works
//     and still carries its own canonical; it is simply not recommended until
//     its document carries something of its own for a crawler to read.
//   · No lastmod dates. This script has no honest source for when a record last
//     changed — the roster carries no timestamp — and a lastmod that is really
//     "when the generator last ran" is a fabricated freshness signal.
//   · No priority or changefreq. Both are advisory, widely ignored, and would
//     amount to this repo ranking its own records, which is not a thing it does.
//
// USAGE
//   node scripts/gen-sitemap.mjs            # write sitemap.xml + robots.txt
//   node scripts/gen-sitemap.mjs --check    # exit 1 if either is stale
//   node scripts/gen-sitemap.mjs --report   # what cleared, what did not, why
//
// To confirm the bill addresses actually resolve against the live resolver, run
// scripts/vr-audit-bill-addresses.mjs. That check is a separate script on purpose:
// this generator must stay offline and deterministic so --check means "the
// committed file matches the repo" and nothing else.
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import vm from "node:vm";
import { measureAddresses, billPath } from "./vr-measure-addresses.mjs";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { STANCE_FILES } from "./stance-bundle-files.mjs";
import { committeeCodes, committeePath } from "../netlify/lib/committee-index.mjs";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const REPORT = process.argv.includes("--report");

// The single public origin: THE APEX ON HTTPS. Every other spelling — the apex
// on http, and www on either scheme — 301s here in one hop, by the three rules
// at the top of netlify.toml. Neither the www form nor any http form is a second
// address this file may emit: a sitemap listing a host that redirects hands every
// crawler a hop it did not need and invites the two forms to compete as
// duplicates of each other.
//
// THIS CONSTANT USED TO BE THE www HOST, and moving it is the point of the pass
// that changed this line. A tap from inside the Facebook in-app browser opened
// https://politidex.fyi/?fbclid=… and Xfinity Advanced Security painted an
// interstitial over it — not because of anything on the page, but because a
// cleartext first hop to a second hostname on a young .fyi is the shape those
// filters score. The site had two public spellings and advertised the longer one.
// It has one now, and this is where every generated address gets it.
//
// Hardcoded rather than read from an env var: a sitemap is a published claim about
// one site, and a sitemap that changes hostname with the environment is a sitemap
// that can ship a preview URL to a search engine.
//
// ONE HOST, ONE FILE. This constant also builds the single `Sitemap:` line in
// robots.txt below, so the crawl entry point and the addresses inside it cannot
// drift onto different hosts, and there is still exactly one sitemap host.
export const ORIGIN = "https://politidex.fyi";

const SITEMAP = path.join(ROOT, "sitemap.xml");
const ROBOTS = path.join(ROOT, "robots.txt");

// ── The limits the sitemap protocol sets on one file ────────────────────────
// 50,000 URLs and 50 MB uncompressed. Today this file holds ~1,160 URLs in ~75
// KB, so it is two orders of magnitude clear on both counts and a single
// sitemap.xml is the honest shape: one file, one Sitemap: line in robots.txt,
// nothing indirected through an index that exists only in case.
//
// What happens at the limit is a decision, so it is written down rather than
// left to whoever hits it. Splitting into sitemap-people.xml + sitemap-bills.xml
// behind a sitemap index is the correct remedy, and it is not built yet, because
// untested split machinery that has never emitted a file is a worse guarantee
// than a build that stops and says which half to cut. So the generator refuses
// to write an over-limit file: an invalid sitemap is silently ignored by
// crawlers wholesale, which would cost every address in it, including the /p/
// entries that work today.
const MAX_URLS = 50000;
const MAX_BYTES = 50 * 1024 * 1024;

// ── Load the app's own modules and data, in a browser-shaped sandbox ─────────
// Same technique the audit scripts in this directory use. The sandbox is a bare
// `window` because that is all these five files touch: publication-floor.js is
// pure logic over three globals, and the data files are `Object.assign(window.X,
// {...})` blobs or a single IIFE that registers one.
//
// formal-index.js is in the list because the floor's third door reads it. Leave
// it out and this generator would silently publish a smaller sitemap than the
// app's own kicker believes in — the exact drift the shared-module arrangement
// exists to make impossible. It is generated by scripts/gen-formal-index.mjs and
// its own --check runs in the same suite, so a stale count fails loudly there
// rather than quietly here.
//
// state-senate-stances.js is in the list for the same reason. It is the third
// stance chunk the app loads (deferred, after core and ext), and it only ADDS
// entries to the same ISSUE_STANCE_DATA object. Without it, the state senators
// whose cited positions live only in that file cleared the floor in the browser
// but were missing here, so the sitemap was smaller than the kicker's view.
// It is pure data with no DOM, so the bare `window` below is enough to load it.
//
// AND SO ARE THE FIFTEEN WAVE FILES AFTER IT (state-senate-stances-w2…w16.js).
// The note above fixed one chunk and left fifteen: person.html loads all
// eighteen, so 118 state senators cleared the floor on the page and were still
// missing here. The list is now scripts/stance-bundle-files.mjs, the one the
// share index reads too, so the sitemap cannot read fewer stances than the page.
//
// PIPELINE POSITIONS ARE NOT IN THIS SANDBOX, because they are not in the repo:
// the raw-ingest cron promotes them into the database at runtime. The floor
// counts them (see publication-floor.js), so for every file it turns away here
// this script writes how many pipeline positions would carry it over, and the
// edge that serves /sitemap.xml adds the ones that now have them. See
// PIPELINE_PENDING below.
function loadApp() {
  const sandbox = { window: {}, console };
  sandbox.window.window = sandbox.window;
  const ctx = vm.createContext(sandbox);
  for (const f of [
    "cmp-data.js",
    ...STANCE_FILES,
    "formal-index.js",
    "publication-floor.js",
  ]) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) throw new Error(`gen-sitemap: missing ${f}`);
    new vm.Script(fs.readFileSync(p, "utf8"), { filename: f }).runInContext(ctx);
  }
  const F = sandbox.window.PDXPublicationFloor;
  if (!F) throw new Error("gen-sitemap: publication-floor.js did not export PDXPublicationFloor");
  return { floor: F, roster: sandbox.window.CMP_DATA || {}, stances: sandbox.window.ISSUE_STANCE_DATA || {}, aliases: stanceAliases() };
}

// STANCE_ALIASES lives inside stance-helpers.js's DOM-coupled IIFE, so it is read
// as a literal, the way gen-share-index.mjs reads it. Used only to name the other
// ids a pipeline card may be filed under (see pendingTable below).
function stanceAliases() {
  const src = fs.readFileSync(path.join(ROOT, "stance-helpers.js"), "utf8");
  const m = /var\s+STANCE_ALIASES\s*=\s*\{/.exec(src);
  if (!m) return {};
  let depth = 0, i = m.index + m[0].length - 1;
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}" && --depth === 0) {
      try { return new vm.Script("(" + src.slice(i, j + 1) + ")").runInNewContext({}); } catch { return {}; }
    }
  }
  return {};
}

// ── PIPELINE_PENDING — the files a pipeline position would publish ──────────
// db/sitemap-floor-pending.json. One row per roster file that has an identity,
// fails the floor here, and would clear it with pipeline positions:
//
//   n   how many pipeline positions it needs — the floor's own pipelineNeed(),
//       so the edge compares an integer and holds no second copy of the rule
//   k   the issue keys the curated list already carries. A pipeline card on one
//       of these is not shown on the page (curated always wins), so it does not
//       count; the edge drops it the same way the floor does
//   a   the other ids a pipeline card can be filed under, in stance-helpers.js's
//       order (alias, display-name slug), only where they differ from the pid
//
// netlify/edge-functions/sitemap-bill-pages.ts reads it with the live pipeline
// keys (GET /api/stated-positions?view=keys) and adds a /p/<pid> line for each
// row that now has enough. A file below the floor with no identity is not here:
// no number of positions gives an address to nobody.
const PENDING = path.join(ROOT, "db", "sitemap-floor-pending.json");
function slug(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
function pendingTable(floor, roster, aliases, ids) {
  const pending = {};
  for (const pid of ids.slice().sort()) {
    if (!pid || /^(?:null|undefined|nan)$/i.test(pid)) continue;
    const need = floor.pipelineNeed(pid);
    if (!need) continue;
    const keys = [...new Set((floor._stanceList(pid) || []).map((x) => x && x.issueKey).filter(Boolean))].sort();
    const row = { n: need };
    if (keys.length) row.k = keys;
    const alts = [];
    const add = (x) => { if (x && x !== pid && !alts.includes(x)) alts.push(x); };
    add(aliases[pid]);
    const ns = roster[pid] && roster[pid].name && pid !== "stephen_miller_ut" ? slug(roster[pid].name) : "";
    add(ns);
    add(aliases[ns]);
    if (alts.length) row.a = alts;
    pending[pid] = row;
  }
  return pending;
}
function buildPending(pending) {
  return JSON.stringify({
    _comment:
      "GENERATED by scripts/gen-sitemap.mjs — do not edit by hand. Person files that fail the publication floor on the repo's data alone and would clear it with pipeline positions (stance cards promoted from Evidence Locker items, served by /api/stated-positions). n = pipeline positions needed (PDXPublicationFloor.pipelineNeed), k = issue keys the curated list already carries (a pipeline card there does not count), a = other ids a pipeline card may be filed under. Read by netlify/edge-functions/sitemap-bill-pages.ts, which adds /p/<pid> to /sitemap.xml for each row that has enough.",
    count: Object.keys(pending).length,
    pending,
  }) + "\n";
}

// ── The issue keys, and which of them have an address worth advertising ─────
// /i/<key> is the issue file: what the key covers, and who has a formal record
// on it. Two independent things can put content on that page, and a key needs
// only one of them to be worth a crawl:
//
//   · A LOCKED BOUNDARY. issue-scope.js carries the scope the curators argued
//     out for the key — what is in, what is out, what a count on it means —
//     transcribed from the comment block over the key in alignment-tool.js. A
//     key with no argued boundary reads "No definition on file yet.", which is
//     an honest thing for a reader who arrived to see and a thin thing to invite
//     a crawler to. So `defined` is the test, not mere presence in the table.
//   · AT LEAST ONE FORMAL MAPPING. A key that some measure in the migrations is
//     mapped to has a record to show even with no boundary written yet, because
//     the page's second half is the roll of who advanced it and who cut against.
//
// AND THE KEY MUST RESOLVE. Both lists are filtered through the app's own test
// for a shipped issue — present in ISSUE_MAP with a label or a chip, which is
// exactly what door1-workspace.js's shippedIssue() asks before it will open one.
// Two keys the migrations map ('crypto', 'defense') are legacy spellings that no
// longer resolve, and publishing them would be this file recommending a page
// that greets the reader with nothing. Same rule as the person floor: the
// sitemap advertises what opens.
//
// THE ADDRESS IS ASKED, NOT SPELLED. pdx-issue-family.js owns the /i/ string for
// every module in the product, and this generator is not an exception to that —
// it loads the module and calls profileUrl(), so a change to the address shape
// cannot leave the sitemap behind pointing at the old one.
//
// A HEAVIER SANDBOX THAN loadApp()'s, AND ONLY HERE. alignment-tool.js is a UI
// module that touches `document` while it registers ISSUE_MAP, so this list
// borrows makeSandbox() — the same browser-shaped stub the test suite boots the
// app in — rather than teaching loadApp()'s bare `window` to fake a DOM. Still
// offline, still deterministic, still no network: --check keeps meaning "the
// committed file matches the repo".
const ISSUE_FILES = [
  "cmp-data.js",
  "politician-stances-core.js",
  "politician-stances-ext.js",
  "state-senate-stances.js",
  "stance-helpers.js",
  "alignment-tool.js",
  "pdx-issue-family.js",
  "issue-scope.js",
];
function loadIssueWorld() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  for (const f of ISSUE_FILES) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) throw new Error(`gen-sitemap: missing ${f}`);
    new vm.Script(fs.readFileSync(p, "utf8"), { filename: f }).runInContext(ctx);
  }
  const map = win.ISSUE_MAP;
  const scope = win.PDXIssueScope;
  const family = win.PDXIssueFamily;
  if (!map) throw new Error("gen-sitemap: alignment-tool.js did not register ISSUE_MAP");
  if (!scope) throw new Error("gen-sitemap: issue-scope.js did not export PDXIssueScope");
  if (!family || typeof family.profileUrl !== "function") {
    throw new Error("gen-sitemap: pdx-issue-family.js did not export profileUrl");
  }
  return { map, scope, family };
}
function issueAddresses(mappedKeys) {
  const { map, scope, family } = loadIssueWorld();
  const shipped = (k) => !!(map[k] && (map[k].label || map[k].chip));
  const scoped = Object.keys(scope.SCOPE || {})
    .filter((k) => { const r = scope.read(k); return !!(r && r.defined); });
  const mapped = (mappedKeys || []);
  const listed = [];
  const refused = [];
  for (const k of [...new Set([...scoped, ...mapped])].sort()) {
    if (!shipped(k)) { refused.push(k); continue; }
    listed.push({
      key: k,
      url: family.profileUrl(k),
      scope: scoped.indexOf(k) !== -1,
      formal: mapped.indexOf(k) !== -1,
    });
  }
  return { listed, refused, scoped: scoped.length, mapped: mapped.length };
}

// ── Issue Spotlight slugs ───────────────────────────────────────────────────
// These live in the repo, in spotlights-data.js, which is a single
// Object.assign of `'<slug>': { slug: '<slug>', … }` entries. Read by pattern
// rather than by executing the module: it is 1.2 MB and reaches for far more of
// the app than a sandbox should have to fake.
//
// A slug is only accepted when it appears BOTH as a `slug:` value and as a
// registry key — `'<slug>': {`. That double requirement is what keeps a nested
// `slug:` reference (one Spotlight citing another) from being published as an
// address of its own, which is the failure a single pattern would produce.
function spotlightSlugs() {
  const p = path.join(ROOT, "spotlights-data.js");
  if (!fs.existsSync(p)) return [];
  const src = fs.readFileSync(p, "utf8");
  const declared = new Set();
  for (const m of src.matchAll(/\bslug:\s*['"]([a-z0-9][a-z0-9-]{2,})['"]/g)) declared.add(m[1]);
  const keyed = new Set();
  for (const m of src.matchAll(/^\s*['"]([a-z0-9][a-z0-9-]{2,})['"]:\s*\{/gm)) keyed.add(m[1]);
  return [...declared].filter((s) => keyed.has(s)).sort();
}

// ── /d/<seatKey> — the district file, and District Voice on top of it ───────
// ONE address per shipped district, and it is the CANONICAL spelling. The file
// also answers to the short alias (/d/ut-hd-68 normalizes to
// /d/ut-statehouse-68), and the alias is deliberately NOT listed here: two URLs
// reaching one page is this file recommending a place twice, and advertising an
// alias to crawlers is how a second district map gets built by accident. The
// canonical key is the one the app links to everywhere, so it is the one crawled.
//
// AND NOT ONE ADDRESS PER PERSON. District Voice hangs off a seat, so there is no
// /d/ URL for a member and nothing here touches the /p/<pid> list. A member's
// file carries one quiet link INTO the seat's place; the place does not get an
// address of its own for every person who has ever held it.
//
// TWO CONDITIONS, BOTH REQUIRED. A key is published only when:
//
//   1. district-file.js SHIPS a file for it — read out of that module's own
//      SHIPPED allow-list by pattern, so this generator holds no second copy of
//      the list and a district removed there stops being crawled here; and
//   2. THE SEAT ACTUALLY EXISTS as a dd_districts row — read out of the seed
//      migration's INSERT. Every address on the page is a foreign key to that
//      table, so a key with no row is a page with no seat, no poll and no
//      member: an address that resolves to a refusal. It is not advertised.
//
// A district that fails either check has an address that still works and is
// simply not recommended, which is the same standing rule the person half of
// this file applies below the publication floor.
function districtAddresses() {
  const fp = path.join(ROOT, "district-file.js");
  if (!fs.existsSync(fp)) return [];
  const src = fs.readFileSync(fp, "utf8");
  // var SHIPPED = { 'ut-statehouse-68': 1 };
  const m = /var\s+SHIPPED\s*=\s*\{([^}]*)\}/.exec(src);
  if (!m) return [];
  const shipped = [];
  for (const k of m[1].matchAll(/['"]([a-z]{2}-(?:house|statesenate|statehouse)-[1-9][0-9]*)['"]/g)) {
    shipped.push(k[1]);
  }
  if (!shipped.length) return [];

  const mp = path.join(
    ROOT,
    "netlify/database/migrations/20261029000000_create_dd_district_discussion_tables/migration.sql"
  );
  if (!fs.existsSync(mp)) return [];
  const sql = fs.readFileSync(mp, "utf8");
  const seeded = new Set();
  for (const r of sql.matchAll(/\(\s*'([a-z]{2}-(?:house|statesenate|statehouse)-[1-9][0-9]*)'\s*,/g)) {
    seeded.add(r[1]);
  }

  return [...new Set(shipped)].filter((k) => seeded.has(k)).sort().map((k) => `/d/${k}`);
}

function xmlEscape(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

// ── The document ────────────────────────────────────────────────────────────
function buildSitemap(urls) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<!-- Generated by scripts/gen-sitemap.mjs. Do not edit by hand — regenerate.",
    "     Person files appear here only if they clear PDXPublicationFloor: identity",
    "     (name, office, state) plus at least two positions carrying a source URL,",
    "     or one such position and a tracked promise, or two measures with a sourced",
    "     formal act on file (a roll call or a committee vote). A record below that floor has",
    "     an address that works and is deliberately not advertised, because the page",
    "     it opens says so itself: there is not yet enough cited content to arrive at.",
    "",
    "     Bill files appear as /b/<sitting>/<number>, the sitting being a Congress",
    "     (119) or a Utah session (2025GS), and the number spelled exactly as the",
    "     record prints it — the resolver behind /b/ matches it literally, so a",
    "     tidier slug would be an address that 404s. A bill is listed only if the",
    "     migrations that created it give it a number, a sitting, a citable source",
    "     and something to read: a real title, an issue mapping, or a formal act. -->",
    "",
    // A SECOND COMMENT, NOT A LONGER ONE. The paragraph above ended with the
    // closing marker, and moving that marker down to make room here would show up
    // as a REMOVED line in the generated document — which is what the federal
    // waves' sitemap check reads to prove a regeneration only ever adds addresses.
    // The floor below is a new thing to say, so it says it in its own comment.
    "<!-- Issue files appear as /i/<key> for every issue key that has either a",
    "     boundary on file — the scope the curators argued out for it, transcribed",
    "     into issue-scope.js — or at least one measure in the migrations mapped to",
    "     it. A key with neither would open onto a definition that does not exist",
    "     yet and a record of nobody, so it is not advertised. Keys are listed in",
    "     their canonical spelling only; an alias resolves to the same page and is",
    "     not a second address. -->",
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const u of urls) lines.push(`  <url><loc>${xmlEscape(ORIGIN + u)}</loc></url>`);
  lines.push("</urlset>");
  return lines.join("\n") + "\n";
}

// AI training and bulk-collection bots we opt out of. Ordinary search
// engines (Googlebot, Bingbot, DuckDuckBot, Applebot and the rest) still
// follow the User-agent: * rules below and may index the public site.
//
// Middle ground (owner decision, Dec 14, 2026): AI bots that look up pages to
// answer a person's question, or fetch a page a person asked for, are NOT
// listed here, so they follow User-agent: * and may read the public site.
// Those are OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User,
// PerplexityBot, Perplexity-User, DuckAssistBot and meta-externalfetcher.
// Training and bulk-collection bots stay blocked below. The Terms still
// withhold commercial AI training; see /terms and /ai.txt.
// Google-Extended and Applebot-Extended are the AI-training opt-outs;
// Googlebot and Applebot themselves stay allowed under User-agent: *.
const AI_CRAWLERS = [
  "GPTBot",
  "CCBot",
  "Google-Extended",
  "Google-CloudVertexBot",
  "ClaudeBot",
  "anthropic-ai",
  "Claude-Web",
  "Bytespider",
  "Applebot-Extended",
  "meta-externalagent",
  "cohere-ai",
  "Diffbot",
  "Omgilibot",
  "Omgili",
  "Amazonbot",
  "Ai2Bot",
  "Ai2Bot-Dolma",
  "YouBot",
  "ImagesiftBot",
  "Timpibot",
  "Webzio-Extended",
];

function buildRobots() {
  const aiBlocks = [];
  for (const name of AI_CRAWLERS) {
    aiBlocks.push(`User-agent: ${name}`, "Disallow: /", "");
  }
  return [
    "# PolitiDex — crawl rules.",
    "#",
    "# Ordinary search engines may index the public site. The User-agent blocks",
    "# listed first opt out of AI training and bulk-collection crawlers.",
    "# Those agents are asked not to fetch the site at all.",
    "#",
    "# AI bots that look up pages to answer a person's question, or fetch a page",
    "# a person asked for, are not listed here and may read the public site under",
    "# the User-agent: * rules. Using the site to train AI models still needs",
    "# permission; see /terms and /ai.txt.",
    "#",
    "# The two exclusions under User-agent: * are not records and have no reason",
    "# to be indexed: /.netlify/ is the platform's own function and image",
    "# endpoints, and /api/ is JSON the app fetches for itself.",
    "#",
    "# Note what is NOT excluded and also not listed in the sitemap: person files",
    "# below the publication floor. Their /p/<pid> addresses resolve, and a reader",
    "# who has one may follow it. They are simply not advertised — the sitemap is a",
    "# recommendation, and recommending a record that opens onto \"still being",
    "# built\" is the thing the floor exists to prevent. Disallowing them would be a",
    "# different and wronger claim: that the record should not be read at all.",
    "#",
    "# Generated by scripts/gen-sitemap.mjs. Do not edit by hand — regenerate.",
    "",
    ...aiBlocks,
    "User-agent: *",
    "Allow: /",
    "Disallow: /.netlify/",
    "Disallow: /api/",
    "",
    `Sitemap: ${ORIGIN}/sitemap.xml`,
    "",
  ].join("\n");
}

// ── Run ─────────────────────────────────────────────────────────────────────
const { floor, roster, aliases } = loadApp();
const ids = Object.keys(roster);
const publishable = floor.publishable();
const excluded = ids.filter((id) => !floor.clears(id));
const pending = pendingTable(floor, roster, aliases, excluded);
const pendingDoc = buildPending(pending);

const bills = measureAddresses(ROOT);
const issues = issueAddresses(bills.issueKeys);

// THE BILL ROWS ARE THE BILL DOCUMENTS. /b/<sitting>/<number> is served by
// bill.html, and the edge writes a measure into its body only when
// db/bill-docs.json holds it (see scripts/gen-bill-docs.mjs) — every other
// address under /b/ is the empty document. So the sitemap lists exactly the
// documents that exist, read from that file, rather than re-deriving a list of
// addresses that used to open a panel over the homepage. A number the file does
// not hold is never advertised.
const billDocRows = Object.values(
  (JSON.parse(fs.readFileSync(path.join(ROOT, "db", "bill-docs.json"), "utf8")).docs) || {}
).map((d) => ({ sitting: d.s, number: d.n }));

// PERSON URLS ARE UNTOUCHED BY THIS. The issue entries are appended after the
// bills rather than interleaved anywhere, so adding them cannot move, rename or
// drop a single /p/<pid> line — the person half of this file is the same list in
// the same order it was before issue files had an address.
const urls = [
  "/",
  ...spotlightSlugs().map((s) => `/issue/${s}`),
  // A sentinel never reaches the sitemap. encodeURIComponent(null) === "null",
  // so a roster key that went missing upstream fits the pid charset and would be
  // ADVERTISED to search engines as a person file. Filtered rather than thrown
  // on: one bad key must not cost the other several hundred real addresses.
  ...publishable.filter((pid) => pid && !/^(?:null|undefined|nan)$/i.test(String(pid).trim()))
    .map((pid) => `/p/${pid}`),
  ...billDocRows.map(billPath),
  ...issues.listed.map((i) => i.url),
  // Appended last, for the same reason the issue entries are appended after the
  // bills: adding a district address cannot move, rename or drop a single
  // /p/<pid>, /b/ or /i/ line.
  ...districtAddresses(),
  // THE THREE BROWSE ROOMS, appended after the districts on the same convention:
  // every list in this array is added at the end, so a new address can never
  // shift an existing one. Both are public browse surfaces with a real document
  // of their own — /stances is the stance library (search, bundles, shelves, and
  // an issue card per key on record) and /evidence is the evidence locker
  // (filters, the receipt grid, bill-number search). They are listed because
  // they are how a reader without a bookmark FINDS the records this file already
  // advertises: every shelf card opens an /issue/<slug> and every receipt opens a
  // /b/, /i/ or /p/ address that is already a line above.
  //
  // FIXED, NOT ENUMERATED, AND ONE SPELLING EACH. Two literals, because each
  // room is a single address: the filters are query keys (?issue, ?pols,
  // ?search, ?bill), and a sitemap of every filter combination would advertise
  // thousands of views of one document. /stances/ and /evidence/ are served the
  // same document and are NOT listed — one canonical spelling per room, matching
  // the <link rel="canonical"> each one carries. /locker is not listed either:
  // it is a 301 to /evidence, and listing a redirect hands a crawler a hop.
  //
  // /me AND /ballot ARE STILL NOT IN HERE, and this addition is not a precedent
  // for them. They are the reader's own file and their own ballot — private
  // workspaces over localStorage that say nothing to a visitor who has not filled
  // them in. The rule the note above states as "no /locker address … it is a
  // workspace, not a record" is unchanged; what changed is that two of the
  // surfaces it covered became public browse rooms over the record set, which is
  // the one kind of non-record page a sitemap is for.
  "/stances",
  "/evidence",
  // /courts CLEARS THE SAME PUBLICATION RULE, on the same terms, which is the
  // only reason it is here. It is a public browse room over records this file
  // already advertises: the Utah courts archive, every retention record on
  // file, by court. It is one address with a real document (courts.html) and a
  // self-referencing canonical; its reader-specific half — region A, the
  // questions resolved for a saved location — is not in the path at all, so
  // there is one page for a crawler to see and it is the archive.
  //
  // NO PER-JUDGE URL IN THIS PASS, and that is a decision, not an omission. A
  // judge is a person, and a person's address is /p/<pid>, which is gated by
  // PDXPublicationFloor above like every other person on this list. Minting
  // /courts/<judge> would be this file advertising a document that does not
  // exist and a record that has not cleared the floor. A court is not a
  // document either: region B's court headings are sections of one page.
  "/courts",
  "/utah",
  // ── THE THREE ROOMS THE FRONT PAGE GAVE UP ────────────────────────────────
  // /mandate, /voice and /money, appended last on the same convention every list
  // above follows: a new address is added at the end, so it can never move,
  // rename or drop a line that was already here.
  //
  // WHY THEY BELONG IN A FILE THAT LISTS RECORDS. Each of the three was a section
  // of index.html — a scroll position behind a hash — until netlify.toml gave it a
  // document and an address of its own (see the three [[redirects]] blocks under
  // "/mandate -> mandate.html" there). A hash is invisible to a server, so none of
  // them could be crawled, linked to, or indexed as itself; now each is one
  // document at one path, carrying its own <title>, description, canonical and
  // og:url on the ORIGIN above. That is the same standing this file already grants
  // /stances, /evidence and /courts: a public browse surface over the record set,
  // not a workspace over the reader's own localStorage.
  //
  // ONE ADDRESS EACH, AND THE SPELLING WITHOUT THE SLASH. Each room also answers
  // at /mandate/, /voice/ and /money/ — netlify.toml serves the same document to
  // both — and the trailing-slash form is deliberately NOT listed, exactly as
  // /stances/ and /evidence/ are not: one canonical spelling per room, matching
  // the <link rel="canonical"> each document carries. Nor is any query form: the
  // ?p= that /money forwards to a person file is a hop onto an address this file
  // already lists, and #agenda and #follow-the-money are hashes, which are not
  // addresses at all.
  //
  // /me AND /ballot ARE STILL NOT IN HERE and this is not a precedent for them.
  // Both are noindex documents over the reader's own saved state, which is why
  // they have a canonical and no sitemap line.
  "/mandate",
  "/voice",
  "/money",
  // ── THE UTAH 2026 STATEWIDE BALLOT QUESTIONS ──────────────────────────────
  // Two public record pages, one per question on the November 3, 2026 ballot,
  // each its own document with its own canonical. Appended last on the same
  // convention. The slash and .html spellings are not listed: one canonical
  // spelling each.
  "/ballot/ut-amendment-a",
  "/ballot/ut-amendment-b",
  // The Florida 2026 statewide ballot question, on the same terms.
  "/ballot/fl-amendment-3",
  // ── THE COMMITTEE PAGES ───────────────────────────────────────────────────
  // One /committee/<code> per committee and subcommittee in
  // db/person-committees.json that has at least one member with a PolitiDex
  // file (committeeCodes, the same module the page function reads, so the list
  // and the pages cannot disagree). Each is a server-rendered record page with
  // its own canonical (netlify/functions/committee-page.mts), drawn from the
  // official House Clerk and Senate membership files. Appended last on the
  // same convention: no existing line moves.
  ...committeeCodes(JSON.parse(fs.readFileSync(path.join(ROOT, "db", "person-committees.json"), "utf8"))).map(committeePath),
  // ── /about ────────────────────────────────────────────────────────────────
  // How it Works, the mission and the methodology, which the front page gave up
  // to about.html. A public document with its own canonical, on the same terms
  // as /mandate, /voice and /money above. Appended last: no existing line moves.
  "/about",
  // ── /tracker ──────────────────────────────────────────────────────────────
  // The Politician Tracker (once called the Promise Tracker), a public browse of every politician on file, which the
  // front page held closed until it became a document of its own. Appended last.
  "/tracker",
  // ── /terms and /privacy ───────────────────────────────────────────────────
  // Public legal documents with their own canonicals, on the same terms as
  // /about. Appended last: no existing line moves.
  "/terms",
  "/privacy",
  // ── SUNLIGHT GOVERNANCE ──────────────────────────────────────────────────
  // /sunlight is the category home: open ledgers for systems people cannot
  // opt out of. Banking, Concrete and Healthcare each have their own document
  // and canonical, and /sunlight/rocky-mountain-power is the live rate-case
  // example. Appended last: no existing line moves. Trailing-slash and
  // .html spellings are not listed, one canonical spelling each.
  // /sunlight-governance is a forward to /sunlight, so it is not listed.
  "/sunlight",
  "/sunlight-banking",
  "/sunlight-concrete",
  "/sunlight/rocky-mountain-power",
  "/sunlight-healthcare",
  "/sunlight-pharma",
  // ── /align ────────────────────────────────────────────────────────────────
  // The Alignment page: set your stances, see who lines up with you. A public
  // document with its own canonical; what it shows is built on the reader's
  // device from their own stances. Appended last: no existing line moves.
  "/align",
  // ── /find and /reps ───────────────────────────────────────────────────────
  // Public directory pages, each a document with its own canonical: /find is
  // the map that names a reader's districts, and /reps names who holds those
  // seats. Listed together at Colt's request (Jan 1, 2027), which supersedes the
  // earlier decision to leave /reps out. Appended last: no existing line moves.
  "/find",
  "/reps",
];

// Direct-answer and head-to-head comparison pages, written by gen-seo-answers.mjs.
{
  const answerFile = path.join(ROOT, "db", "seo-answer-pages.json");
  if (fs.existsSync(answerFile)) {
    for (const u of JSON.parse(fs.readFileSync(answerFile, "utf8")).urls || []) {
      if (!/^\/(?:compare(?:\/[a-z0-9-]+)?|does-my-(?:senator|representative)-vote-the-way-they-talk)$/.test(u)) {
        throw new Error("gen-sitemap: unexpected SEO answer page " + u);
      }
      urls.push(u);
    }
  }
}

// Two addresses reaching the same page would be this file recommending a record
// twice, and it would mean the enumerator had a collision it did not notice.
const dupes = urls.filter((u, i) => urls.indexOf(u) !== i);
if (dupes.length) throw new Error(`gen-sitemap: duplicate urls: ${[...new Set(dupes)].slice(0, 5).join(", ")}`);

const sitemap = buildSitemap(urls);
const robots = buildRobots();

if (urls.length > MAX_URLS || Buffer.byteLength(sitemap) > MAX_BYTES) {
  console.error(
    `gen-sitemap: ${urls.length} urls / ${Buffer.byteLength(sitemap)} bytes exceeds the ` +
    `single-sitemap limit (${MAX_URLS} urls / ${MAX_BYTES} bytes). A sitemap over the ` +
    `limit is discarded whole by crawlers, so nothing was written. Split into a ` +
    `sitemap index (sitemap-people.xml + sitemap-bills.xml) before adding more.`
  );
  process.exit(1);
}

if (REPORT) {
  const why = {};
  for (const id of excluded) {
    for (const r of floor.read(id).reasons) why[r] = (why[r] || 0) + 1;
  }
  console.log(`roster            ${ids.length}`);
  console.log(`publishable       ${publishable.length}`);
  console.log(`below the floor   ${excluded.length}  ${JSON.stringify(why)}`);
  console.log(`spotlights        ${spotlightSlugs().length}`);
  console.log(`sitemap entries   ${urls.length}`);
  console.log(`floor             >=${floor.MIN_CITED_POSITIONS} cited positions, or 1 + a tracked promise, or >=${floor.MIN_CITED_POSITIONS} measures with a sourced formal act`);
  const byFormal = publishable.filter((pid) => {
    const r = floor.read(pid);
    return r.formal >= floor.MIN_CITED_POSITIONS && r.cited < floor.MIN_CITED_POSITIONS &&
           !(r.cited >= 1 && r.promises > 0);
  });
  console.log(`  via formal only   ${byFormal.length}`);
  const byNeed = {};
  for (const r of Object.values(pending)) byNeed[r.n] = (byNeed[r.n] || 0) + 1;
  console.log(`pipeline pending  ${Object.keys(pending).length}  by positions needed ${JSON.stringify(byNeed)}`);

  const bySitting = {};
  for (const a of bills.published) bySitting[a.sitting] = (bySitting[a.sitting] || 0) + 1;
  const byVia = {};
  for (const a of bills.published) byVia[a.via] = (byVia[a.via] || 0) + 1;
  const byReason = {};
  for (const r of bills.refused) for (const reason of r.reasons) byReason[reason] = (byReason[reason] || 0) + 1;
  console.log("");
  console.log(`bills listed      ${bills.published.length}  ${JSON.stringify(bySitting)}`);
  console.log(`  cleared via       ${JSON.stringify(byVia)}`);
  console.log(`bills refused     ${bills.refused.length}  ${JSON.stringify(byReason)}`);
  console.log(`migrations read   ${bills.stats.files} files, ${bills.stats.inserts} measure inserts, ${bills.stats.unparsed} unparsed`);
  console.log("");
  console.log(`issue files       ${issues.listed.length} listed`);
  console.log(`  boundary on file  ${issues.listed.filter((i) => i.scope).length}`);
  console.log(`  formal mapping    ${issues.listed.filter((i) => i.formal).length}`);
  console.log(`  both              ${issues.listed.filter((i) => i.scope && i.formal).length}`);
  console.log(`  keys refused      ${issues.refused.length}  ${JSON.stringify(issues.refused)}`);
  console.log(`limits            ${urls.length}/${MAX_URLS} urls, ${Buffer.byteLength(sitemap)}/${MAX_BYTES} bytes`);
}

if (CHECK) {
  const stale = [];
  if (!fs.existsSync(SITEMAP) || fs.readFileSync(SITEMAP, "utf8") !== sitemap) stale.push("sitemap.xml");
  if (!fs.existsSync(ROBOTS) || fs.readFileSync(ROBOTS, "utf8") !== robots) stale.push("robots.txt");
  if (!fs.existsSync(PENDING) || fs.readFileSync(PENDING, "utf8") !== pendingDoc) stale.push("db/sitemap-floor-pending.json");
  if (stale.length) {
    console.error(`stale: ${stale.join(", ")} — run: node scripts/gen-sitemap.mjs`);
    process.exit(1);
  }
  console.log(`sitemap.xml, robots.txt and db/sitemap-floor-pending.json are current (${urls.length} urls, ${Object.keys(pending).length} pending)`);
} else if (!REPORT) {
  fs.writeFileSync(SITEMAP, sitemap);
  fs.writeFileSync(ROBOTS, robots);
  fs.writeFileSync(PENDING, pendingDoc);
  console.log(`wrote sitemap.xml (${urls.length} urls), robots.txt and db/sitemap-floor-pending.json (${Object.keys(pending).length} pending)`);
}
