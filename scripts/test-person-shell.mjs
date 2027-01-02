#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Tests for person.html — THE SECOND SHELL
// ─────────────────────────────────────────────────────────────────────────────
// /p/<pid> used to be index.html: 2.3 MB of markup and ~114 script tags, about
// 11.9 MB of JavaScript, for an address whose entire job is to open one record.
// The homepage civic OS, the account graph, Compare, the Archive, the Evidence
// Locker and both Doors all loaded and all ran on the main thread underneath the
// record a reader had actually asked for. The first split gave that address its
// own document: netlify.toml rewrites /p/* to /person.html, and person.html
// carries the person lane and nothing else.
//
// A second hand-edited shell with no build step has failure modes the first one
// does not, and every one of them ships silently:
//
//   1. IT SILENTLY REGROWS. Nothing stops the next feature from pasting a
//      homepage module back into this document, and the split quietly undoes
//      itself one <script> at a time.
//   2. A RELATIVE PATH BECOMES AN HTML-AS-JS BUG. /p/<pid> is two segments deep
//      and its rewrite returns 200 for anything beneath it, so src="person-file
//      .js" resolves to /p/person-file.js, matches the rewrite, and hands the
//      browser this document to parse as JavaScript.
//   3. THE TWO DOCUMENTS DRIFT. Eight inline blocks here are verbatim copies of
//      index.html, and /issue-map.js is a verbatim copy of a region of
//      alignment-tool.js. A fix applied to one side and not the other is a bug
//      that reproduces on exactly one URL shape.
//   4. THE DOM CONTRACT BREAKS. Four ids are dereferenced with no null check by
//      the shipped modules. Losing one is a thrown TypeError mid-render.
//   5. THE SERVICE WORKER KEEPS SERVING THE OLD SHELL. If /person.html is not
//      precached, an offline person address falls back to a document its own
//      rewrite no longer sends it to.
//
// This harness gates:
//
//   1. THE REWRITE. /p/lee and /p/mike_lee resolve to /person.html at 200, and
//      every other address still resolves to index.html.
//   2. THE DENYLIST. compare-hub.js, alignment-tool.js and the rest of the
//      homepage/account stack are absent from this document.
//   3. WHAT MUST BE PRESENT. The person lane's own modules, in index.html's
//      relative order, each resolving to a file that parses.
//   4. EVERY SAME-ORIGIN PATH IS ROOT-ABSOLUTE — scripts, links and the string
//      literals that feed dynamic loads.
//   5. THE VERBATIM COPIES are byte-identical to their sources.
//   6. THE DOM CONTRACT — the four unguarded ids, and the dropped footer.
//   7. THE CSS BUDGET — three render-blocking sheets, and --pdx-chrome declared.
//   8. THE SERVICE WORKER precaches /person.html and this document's modules.
//   9. THE EDGE ANCHORS share-preview.ts rewrites are all still present.
//
//   node scripts/test-person-shell.mjs
//
// No database, no network, no browser. Exit code is non-zero on any failure.
// ─────────────────────────────────────────────────────────────────────────────

import { checkRetiredProfile } from "./lib-profile-retired-sections.mjs";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { toSpotlightEntry } from "../netlify/lib/evidence-locker-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

const html = read("person.html");
// person.html is heavily commented, and several of those comments quote the exact
// markup and the exact code this harness is checking for — the header comment
// names every denylisted module, the stylesheet comment names issue-view.css,
// and the funding comment quotes the bootstrap that had to be cut. A comment
// cannot satisfy a contract, so every PRESENCE-or-ABSENCE check below runs
// against `bare`: the document with its HTML comments removed. (Verified safe:
// no inline block in person.html contains an HTML comment marker, so stripping
// them cannot cut into executable code.)
const bare = html.replace(/<!--[\s\S]*?-->/g, "");
const index = read("index.html");
const sw = read("sw.js");
const toml = read("netlify.toml");

const failures = [];
let passed = 0;
const ok = (cond, msg) => { cond ? passed++ : failures.push(msg); };

// Budgets. Tripwires, not targets — raise them deliberately, with a reason. The
// whole point of this document is that it is small; a number going red here is
// the split being undone, not a metric needing adjustment.
const MAX_DOC_GZ = 90 * 1024;     // the whole document, gzipped
// 70 → 71 for pdx-aipac.js, the letterhead's AIPAC chip: a lane of its own (an
// AIPAC scorecard table plus a filter over the money lane's public filing door),
// kept out of the money modules so neither one's walls have to stretch to hold it.
// 71 → 72 for related-issues.js, the linked issue pairs on the file: a small
// read-only module of its own so profiles-full.js only gains one guarded call.
// 72 → 75 in v522 for stance-sides.js, my-stances.js and your-file.js: the
// reader's own stances, which the drawer's "Where this conflicts" section reads.
const MAX_SCRIPT_TAGS = 75;       // <script src> count, external SDKs included
const MAX_BLOCKING_CSS = 3;       // render-blocking <link rel=stylesheet>

// Paired match, so a `<script>` written inside a JS comment or a string literal
// (index.html's copied blocks contain three) is body text and not a tag.
const TAGS = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .map((m) => ({ attrs: m[1] || "", body: m[2] }));
const srcs = TAGS
  .map((t) => (t.attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/) || [])[1])
  .filter(Boolean);
const localSrcs = srcs.filter((s) => !/^(https?:)?\/\//.test(s));

// ── 1. The rewrite: /p/* serves person.html, everything else serves index ────
// Netlify matches [[redirects]] top to bottom and takes the first hit, so the
// question a test can actually answer is "which rule wins for this path", not
// "does a rule exist". `*` is a trailing wildcard; `:splat` interpolates it.
const RULES = [...toml.matchAll(/^\[\[redirects\]\]\s*\n((?:^[ \t]{2}\S.*\n)+)/gm)].map((m) => {
  const body = m[1];
  const field = (k) => (body.match(new RegExp(`^\\s*${k}\\s*=\\s*"?([^"\\n]+)"?`, "m")) || [])[1];
  return { from: field("from"), to: field("to"), status: field("status") };
});
const resolveAddr = (path) => {
  for (const r of RULES) {
    if (!r.from) continue;
    if (r.from.endsWith("/*")) {
      const prefix = r.from.slice(0, -1);            // "/p/*" → "/p/"
      if (path.startsWith(prefix)) return r;
    } else if (r.from === path) return r;
  }
  return null;
};

ok(RULES.length > 0, "rewrite: netlify.toml declares at least one [[redirects]] rule");
for (const addr of ["/p/lee", "/p/mike_lee", "/p/maloy", "/p/null"]) {
  const hit = resolveAddr(addr);
  ok(hit && hit.to === "/person.html" && String(hit.status) === "200",
    `rewrite: ${addr} is served /person.html at 200 (got ${hit ? hit.to + " " + hit.status : "no matching rule"})`);
}
// ONE ADDRESS PER PERSON. /p/celeste_maloy used to sit in the list above as a
// citable path. It is the slug of the display name of the record filed under
// `maloy`, and a display-name slug is not a second person, so it now 301s to the
// roster address rather than serving a second file (scripts/test-voice-name-slug.mjs).
{
  const hit = resolveAddr("/p/celeste_maloy");
  ok(hit && hit.to === "/p/maloy" && String(hit.status) === "301",
    `rewrite: /p/celeste_maloy does not 301 to /p/maloy (got ${hit ? hit.to + " " + hit.status : "no matching rule"})`);
}
// The whole point of "do one thing": no other address moved off index.html.
// /b/hr1 LEFT THIS LIST when the bill address got its own document: /b/* now
// serves /bill.html (see scripts/test-bill-document.mjs), on the same terms the
// person, issue and Spotlight addresses left it before.
{
  const hit = resolveAddr("/b/hr1");
  ok(hit && hit.to === "/bill.html" && String(hit.status) === "200",
    `rewrite: /b/hr1 is served /bill.html at 200 (got ${hit ? hit.to + " " + hit.status : "no matching rule"})`);
}
for (const addr of ["/vote/hr1", "/d/ut-statehouse-68"]) {
  const hit = resolveAddr(addr);
  ok(hit && hit.to === "/index.html",
    `rewrite: ${addr} still resolves to /index.html (got ${hit ? hit.to : "no matching rule"})`);
}
// /locker LEFT THAT LIST IN THE EIGHTH SPLIT, for the same reason /issue/* and
// /i/* left it before: the room got its own document. /locker was a 200 rewrite
// to index.html, which is what made "the receipts room" a 2.25 MB front page
// that mounted a workspace after it arrived. The room is /evidence now, and the
// old spelling is kept as a 301 into it — never as a second 200, because two
// live addresses for one document splits the canonical in half. Checked here as
// a redirect so this list stays exhaustive.
for (const addr of ["/locker", "/locker/x"]) {
  const hit = resolveAddr(addr);
  ok(hit && hit.to === "/evidence" && String(hit.status) === "301",
    `rewrite: ${addr} is a 301 to /evidence, not a document of its own (got ${hit ? hit.to + " " + hit.status : "no matching rule"})`);
}
// /issue/* LEFT THAT LIST IN THE THIRD SPLIT, for the same reason /i/* left it
// in the second: it got its own document. /issue/<slug> is a Spotlight — one
// long curated writeup out of the 1.2 MB spotlights-data.js — and it now serves
// /spotlight.html, which scripts/test-spotlight-shell.mjs owns. It is checked
// here rather than just deleted, because what THIS harness has a stake in is
// that a third rewrite did not reach back into /p/.
{
  const hit = resolveAddr("/issue/guns");
  ok(hit && hit.to === "/spotlight.html" && String(hit.status) === "200",
    `rewrite: /issue/guns is served /spotlight.html at 200, not this document (got ${hit ? hit.to + " " + hit.status : "no matching rule"})`);
}
// /i/* LEFT THIS LIST IN THE SECOND SPLIT, and it is checked here rather than
// just deleted. /i/<key> — the Issue File address every gap-sheet title, stance
// tree leaf and Word-vs-Action shape row on a person file links to — now serves
// its own document, /issue.html, and scripts/test-issue-shell.mjs owns that
// contract. What THIS harness still has a stake in is that the change did not
// reach back into /p/: a person address must still get person.html, which the
// loop above asserts, and an issue address must not be answered by it.
{
  const hit = resolveAddr("/i/guns");
  ok(hit && hit.to === "/issue.html" && String(hit.status) === "200",
    `rewrite: /i/guns is served /issue.html at 200, not this document (got ${hit ? hit.to + " " + hit.status : "no matching rule"})`);
}

// '/' has no rewrite of its own — it is the published document. A rule that
// started matching it would mean the homepage had been moved by accident.
ok(resolveAddr("/") === null, "rewrite: / is not caught by any rewrite rule");
ok(existsSync(join(ROOT, "person.html")), "rewrite: /person.html exists to be served");

// ── 2. The denylist — what this document exists in order NOT to load ─────────
// Each of these is either a homepage surface, an account/Door surface, or a
// click-through into one. If a module is only used for homepage grids, it does
// not ship here; that is the rule the split is built on, and this is the gate.
const DENY = [
  "compare-hub.js", "compare-table.js", "alignment-tool.js", "like-dislike.js",
  // my-stances.js and your-file.js left this list in v522: they are the two
  // stance stores behind stance-sides.js, loaded so the drawer's "Where this
  // conflicts" section can read the reader's saved stances.
  "ballot-workspace.js", "archive-browse.js", "evidence-locker.js",
  "all-seeing-eye.js", "your-ballot.js", "voter-hub-location.js",
  "my-profile.js", "profile-connect.js", "door1-workspace.js", "door2-spine.js",
  "hero-showcase.js", "hero-showcase-data.js", "hero-receipt.js", "spotlight-hub.js",
  "spotlight-cards-data.js", "relevant-grid.js", "who-represents-me.js",
  "receipt-cards.js", "issue-view.js", "issue-page.js", "issue-file.js",
  "bill-detail.js", "bills.js", "claim-check.js", "journey.js", "support-route.js",
  "support-lane.js", "self-defection.js", "pdx-learn.js", "first-run.js",
  "district-room.js", "district-file.js", "district-voice.js", "district-ballot.js",
  "judicial-ballot.js", "seat-field.js", "ballot-breakdown.js", "ballot-actions.js",
  "impact-tracker.js", "impact-ledger.js", "race-sheet.js", "issue-compare.js",
  "scope-chrome.js", "pdx-issue-profile.js", "digital-library.js", "hr1-showcase.js",
  "gov-contracts.js", "stance-library.js", "data-hygiene-ext.js", "live-proof.js",
];
for (const f of DENY) {
  ok(!localSrcs.some((s) => s === "/" + f),
    `denylist: person.html must not load /${f} — it belongs to the homepage or the account graph`);
}
// The two the request named explicitly, checked against the raw text as well, so
// a preload hint or a dynamic injection cannot smuggle them in past the tag scan.
for (const f of ["compare-hub.js", "alignment-tool.js"]) {
  const refs = [...bare.matchAll(new RegExp(`["'(=]\\s*/?${f.replace(/\./g, "\\.")}`, "g"))];
  ok(refs.length === 0,
    `denylist: /${f} is not referenced anywhere in person.html, not even as a preload or a dynamic src`);
}

// ── 3. What must be present, and in index.html's relative order ──────────────
// These modules register with each other and extend shared objects as they
// execute, so the ORDER is behaviour and not tidiness. The expected order is
// read off index.html rather than written down twice: any module on both
// documents must appear here in the same relative sequence it has there.
const MUST_LOAD = [
  "/pdx-perf.js", "/pdx-lazy-data.js", "/share-links.js", "/cmp-data.js",
  "/firebase-config.js", "/firebase-boot.js",
  "/pdx-stability.js", "/person-link.js", "/data-hygiene.js",
  "/profiles-full.js", "/profile-evidence.js",
  "/politician-stances-core.js", "/politician-stances-ext.js",
  "/state-senate-stances.js",
  "/stance-helpers.js", "/issue-map.js", "/pdx-issue-family.js", "/issue-colors.js",
  "/issue-scope.js", "/formal-index.js", "/publication-floor.js", "/finance-lane.js",
  "/person-file.js", "/voting-record.js", "/say-vs-do.js", "/consistency.js",
  "/stance-tree.js", "/ballot-axes.js", "/profile-card.js", "/share-anywhere.js",
  "/profile-spine.js", "/person-outline.js",
  "/exec-action-data.js", "/exec-record.js", "/exec-record-ui.js", "/controversies.js",
  "/coverage.js", "/gaps.js", "/inventory.js", "/word-action.js", "/record-card.js",
  "/profile-dossier.js",
  "/judicial-data.js", "/judicial-retention.js", "/judge-file.js",
];
for (const m of MUST_LOAD) ok(localSrcs.includes(m), `modules: person.html loads ${m}`);
for (let w = 2; w <= 16; w++) {
  ok(localSrcs.includes(`/state-senate-stances-w${w}.js`),
    `modules: person.html loads /state-senate-stances-w${w}.js (the waves are additive over one object — a partial set is a legislator with no positions)`);
}
// The three Firebase compat bundles, anonymous auth only.
for (const f of ["firebase-app-compat.js", "firebase-auth-compat.js", "firebase-firestore-compat.js"]) {
  ok(srcs.some((s) => s.includes(f)), `modules: person.html loads the Firebase ${f} bundle`);
}
{
  // issue-map.js occupies alignment-tool.js's slot, so compare the two orders
  // with that one substitution applied.
  const idxOrder = [...index.matchAll(/<script\b[^>]*src="(\/[^"]+)"/gi)]
    .map((m) => (m[1] === "/alignment-tool.js" ? "/issue-map.js" : m[1]));
  // ONE DOCUMENTED EXCEPTION: /roster-portrait.js. index.html carries it as a
  // plain synchronous <script> beside all-seeing-eye.js, near the end of the
  // document — and a synchronous script executes during parsing, before EVERY
  // deferred module on the page, person-file.js included. So its tag position on
  // index.html says nothing about its execution order there. person.html loads it
  // `defer` immediately ahead of person-file.js (the comment over that tag says
  // why: the letterhead and the share card read window.pdxPortrait), which is the
  // same "defined before the person lane paints" order index.html gets by being
  // synchronous. It is pinned on its own terms below instead of by tag position.
  const PORTRAIT = "/roster-portrait.js";
  const expected = idxOrder.filter((p) => p !== PORTRAIT && localSrcs.includes(p));
  const actual = localSrcs.filter((p) => expected.includes(p));
  ok(/<script(?![^>]*\b(?:defer|async)\b)[^>]*\bsrc="\/roster-portrait\.js"/i.test(index),
    "order: index.html no longer loads /roster-portrait.js synchronously — the exemption below rests on that; re-check it");
  ok(localSrcs.includes(PORTRAIT) && localSrcs.indexOf(PORTRAIT) < localSrcs.indexOf("/person-file.js"),
    "order: person.html loads /roster-portrait.js before /person-file.js, so the letterhead's portrait reader exists when it paints");
  ok(JSON.stringify(actual) === JSON.stringify(expected),
    `order: person.html loads the shared modules in index.html's relative order\n      expected: ${expected.join(" ")}\n      actual:   ${actual.join(" ")}`);
}

// Every local reference resolves to a file that exists and parses. /firebase-
// config.js is generated per request by an edge function so the API key is never
// committed — it is "resolved" by a route declaring the path, not by a file.
const EDGE_ROUTES = new Set(
  readdirSync(join(ROOT, "netlify/edge-functions"))
    .filter((f) => /\.(ts|js|mjs)$/.test(f))
    .flatMap((f) => [...read(join("netlify/edge-functions", f)).matchAll(/path:\s*["']([^"']+)["']/g)].map((m) => m[1]))
);
for (const src of localSrcs) {
  const rel = src.replace(/^\//, "").split("?")[0];
  if (EDGE_ROUTES.has("/" + rel)) { passed++; continue; }
  if (!existsSync(join(ROOT, rel))) { failures.push(`dangling: <script src="${src}"> is neither a file on disk nor an edge-function route`); continue; }
  passed++;
  try { new vm.Script(read(rel), { filename: rel }); passed++; }
  catch (e) { failures.push(`syntax: ${rel} does not parse as a classic script — ${e.message}`); }
}
// Every inline block has to parse too: one of them is a PARTIAL copy of an
// index.html block (the funding lane, cut before its homepage bootstrap and
// re-closed here), which is exactly the edit that can leave a document with an
// unbalanced brace and no error until a browser loads it.
let inlineBlocks = 0;
for (const t of TAGS) {
  if (/\bsrc\s*=/.test(t.attrs) || /type\s*=\s*["'](?!text\/javascript)/i.test(t.attrs)) continue;
  inlineBlocks++;
  try { new vm.Script(t.body, { filename: `person.html inline #${inlineBlocks}` }); passed++; }
  catch (e) { failures.push(`syntax: person.html inline block #${inlineBlocks} does not parse — ${e.message}`); }
}
ok(inlineBlocks >= 10, `inline: person.html carries its copied inline blocks (found ${inlineBlocks})`);
for (const t of TAGS) {
  const hasSrc = /\bsrc\s*=/.test(t.attrs);
  const isData = /type\s*=\s*["'](?!text\/javascript)/i.test(t.attrs);
  ok(hasSrc || isData || t.body.trim().length > 0, "inline: no empty <script> tags left behind");
}

// ── THE FUNDING LANE IS LOADED, NOT COPIED ───────────────────────────────────
// This document used to carry a DELIBERATELY TRUNCATED paste of index.html's
// funding block. The cut was load-bearing: index.html's copy ended with a
// `DOMContentLoaded → renderFTM` bootstrap, renderFTM() dereferenced #ftm-grid
// and #ftm-count with no null check, and neither id is on this document — so
// copying the block whole would have thrown at boot on every /p/ address. A cut
// that has to be re-made by hand on every edit is a copy with a trap in it.
//
// /ftm-data.js is the one owner now. Its renderer asks for its mount instead of
// assuming one, so there is no cut to maintain and no truncation to verify: this
// document loads the same bytes /money and the front page load. What is still
// asserted is the pair of facts the cut used to buy — no funding literals inline
// here, and no funding-section DOM for the renderer to find.
ok(/<script defer src="\/ftm-data\.js"><\/script>/.test(html),
  "funding: person.html loads the shared filings module rather than pasting it");
ok(!/\bFTM_DATA\b|\bFTM_FUNDING\b|\bFTM_AS_OF\b|\b_FTM_BY_ID\b/.test(html),
  "funding: not one filings literal is left inline on this document — the figures have exactly one owner");
{
  // ORDER IS THE CONTRACT. Both tags are `defer`, deferred scripts run in
  // document order, and finance-lane.js reads the index this module attaches.
  // A tag that lands after the lane is a tag that lands too late.
  const iData = html.indexOf('src="/ftm-data.js"');
  const iLane = html.indexOf('src="/finance-lane.js"');
  ok(iData !== -1 && iLane !== -1 && iData < iLane,
    "funding: /ftm-data.js is loaded BEFORE /finance-lane.js, which is the module that reads it");
}
ok(!/id="ftm-grid"/.test(bare) && !/id="ftm-count"/.test(bare) && !/id="ftm-sec-/.test(bare),
  "funding: the homepage funding section's own DOM is still absent — the shared renderer finds no mount here and paints nothing");

// ── 4. Every same-origin asset reference is root-absolute ────────────────────
// THE HTML-AS-JS BUG. /p/<pid> is served by a rewrite that returns HTTP 200 for
// anything under /p/, so a path-relative src="person-file.js" on this document
// resolves to /p/person-file.js, matches that rewrite, and the browser is handed
// person.html and told to parse it as JavaScript. There is no 404 to notice: the
// request succeeds and the module silently never defines anything. A leading
// slash is correct at every depth, so the rule is absolute, with no exceptions.
const rooted = (v) => /^(\/|https?:|\/\/|data:|#|mailto:)/.test(v);
{
  const relScripts = localSrcs.filter((v) => !rooted(v));
  ok(relScripts.length === 0,
    `assets: ${relScripts.length} <script src> are path-relative and will parse person.html as JavaScript under the /p/* rewrite — write them as "/file.js": ${relScripts.join(", ")}`);

  const linkRefs = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((m) => (m[0].match(/\bhref\s*=\s*["']([^"']+)["']/) || [])[1])
    .filter(Boolean);
  const relLinks = linkRefs.filter((v) => !rooted(v));
  ok(relLinks.length === 0,
    `assets: ${relLinks.length} <link href> are path-relative and break under the /p/* rewrite the same way: ${relLinks.join(", ")}`);

  const dynamic = [
    ...html.matchAll(/\.src\s*=\s*["']([^"'`]+)["']/g),
    ...html.matchAll(/loadScript\(\s*["']([^"'`]+)["']/g),
  ].map((m) => m[1]).filter((v) => /\.(js|mjs|css)(\?|$)/.test(v));
  const relDynamic = dynamic.filter((v) => !rooted(v));
  ok(relDynamic.length === 0,
    `assets: ${relDynamic.length} dynamically loaded script path(s) are path-relative: ${relDynamic.join(", ")}`);

  console.log(`  same-origin asset refs: ${localSrcs.length} script + ${linkRefs.length} link, ` +
    (relScripts.length + relLinks.length + relDynamic.length === 0 ? "all root-absolute" : "PATH-RELATIVE REFS PRESENT"));
}

// ── 5. The verbatim copies ───────────────────────────────────────────────────
// person.html does not re-derive index.html's shared inline blocks, it COPIES
// them, so that a fix applied to the storage seam, the promise ledger, the
// Firebase boot, the funding lane or PDXStance cannot land on one document and
// skip the other. Byte-identity is the only version of that promise a test can
// hold: a paraphrase passes a behavioural test and still drifts.
const idxLines = index.split("\n");
const COPIES = [
  [89, 241, "the cold-open prefetch and PDXPerf"],
  [315, 1299, "PDXStore / PDXTeam / PDXTeamV2"],
  [1300, 1409, "PDXTeamView"],
  [1410, 1925, "the promise ledger and the deferred-event capture"],
  [1944, 2011, "PDXLazy"],
  [2013, 2033, "the Firebase compat bundles, the key injection and the stub"],
  [2255, 2300, "the share furniture share-preview.ts rewrites"],
  [3798, 3861, "the crawl-header guard"],
  [7240, 7274, "the profile modal down to #modal-content"],
  [7335, 7377, "the stance popover and the share sheet"],
  [12917, 13037, "PDXStance"],
  [15531, 15726, "the PWA runtime and the service-worker registration"],
];
//   AND THE STATE-BADGE PASS MOVED THE SAME LOWER FOUR BY 156, ALL OF IT ONE
// EDIT ABOVE THEM: the location card's silhouette stopped being a hardcoded
// Utah rectangle for every reader and became the reader's own state, which put
// fifty-one generalized outlines and their painter into index.html a few lines
// under the badge, plus a note over the Detect button explaining why it now
// stands in the located face too. Nothing inside these four runs changed. Each
// was re-derived by locating its own run verbatim; this time all four agreed on
// one shift, and +156 is also exactly the number of lines the document grew,
// which is the cross-check -- not the derivation.
//   AND THE FEDERAL-LOCATOR PASS MOVED THE LOWER FOUR AND NOTHING ELSE, by
// two different amounts, which is why each one is located rather than shifted
// by a single delta: the profile modal and the stance popover moved by NINE and
// the two blocks below them by TWENTY. The pass added markup above each --
// honest per-row blanks in the "Who Represents You Now" band, and picker
// buttons that walk to /find without a return intent so a confirm lands back on
// the band -- and changed nothing inside any of these four runs. 13171-13205,
// 13266-13312, 19168-19288 and 21778-21976, each re-derived by locating its own
// run verbatim.
//   AND THE FINDER MOVE RE-DERIVED NINE OF THE TWELVE, IN BOTH DIRECTIONS AT
// ONCE AND ONE OF THEM BY CHANGING THE BLOCK ITSELF — which is the one case
// this table's method is really for. The district finder became its own
// document, /find, so index.html lost the location picker's markup, the map
// modal's markup, most of #pdx-district-map-styles and the whole 1,200-line map
// controller. Two of those deletions sit above the profile modal and the
// popovers (−380 each) and the controller sits above PDXStance and the PWA
// runtime (−1385 each).
//   PDXLazy IS THE INTERESTING ONE. Its Leaflet arm had exactly one consumer on
// earth — the picker — so the arm left index.html with the picker, and its
// banner gained two lines saying where the library went. person.html carried a
// byte-identical copy of that arm and no caller for it at all, so the arm came
// out of person.html in the same edit: the copy is still a copy, and a document
// that never mounts a map no longer ships the loader for one. That is why this
// pin is SHORTER than it was (68 lines, not 75) rather than merely moved, and it
// is the only length change in this table that is a real edit instead of a
// boundary correction. The three anchors above the banner came back byte-
// identical at their original numbers, which is the check on the method.
//   THE OTHER LENGTH CHANGES ARE BOUNDARY CORRECTIONS, the same kind the
// vocabulary pin took in test-stances-shell.mjs. Re-deriving each block as its
// longest verbatim run and then trimming the blank lines off both ends named the
// run of SUBSTANCE: the share furniture, the crawl guard, the popovers and
// PDXStance each turned out to have been carrying one boundary blank line, so
// each is a line shorter here while pointing at exactly the same block. Not one
// byte of any copied run changed except PDXLazy's, and that one changed on both
// documents in the same edit.
//   AND DOWN BY TWELVE, for the Voice-hub pass. window.pdxMapConfirm on
// index.html grew the return-intent trigger — one guarded PDXReturn.consume()
// call, plus the note explaining why it runs before the Home Team onboarding
// branch rather than after it — twelve lines at ~18836, above this block like
// every move before it. Everything below moved DOWN, so the last two are now
// 20260-20381 and 22870-23068. Located verbatim by searching a window around the old start
// rather than by adding twelve to it; the arithmetic agreed afterwards.
//   AND DOWN AGAIN, FOR THE HOMEPAGE DISTRICT VOICE GATE. The front page grew a
// hero card pointing a stranger at /voice, its styles and the standing read that
// swaps the verb on it: 116 lines above the two modal blocks, 117 above PDXStance
// and the PWA runtime, and none of them anywhere near any of the four. So the
// lower four are now 13517-13551, 13612-13659, 20377-20498 and 22987-23185 —
// each re-derived by locating in index.html the run person.html actually carries,
// never by adding the delta, and the declared ranges in person.html's own headers
// moved in the same edit.
//   AND DOWN AGAIN, FOR THE FINDER BASEMAP AND THE FREEZE. index.html's
// district-map controller swapped its keyed Carto tile template for
// OpenStreetMap's keyless one, stopped drawing 75 State House polygons just to
// open the modal, and grew the gate that defers the front page's rebuild while
// the finder is open: 9 lines above the two modal blocks (the map canvas's own
// styles) and 139 above PDXStance and the PWA runtime. None of it is anywhere
// near any of the four. So the lower four are now 13526-13560, 13621-13668,
// 20516-20637 and 23126-23324 — each re-derived by locating the run person.html
// actually carries, and person.html's headers moved in the same edit.

// THESE NUMBERS ARE ANCHORS INTO index.html AND THEY MOVE WHEN IT DOES. The
// ones re-based here were re-based by the fourth split, which lifted the ballot
// workspace out of this document: removing the desk's script, stylesheet and
// mount pulled the lower half of the file up, demoting the duplicate ballot panel
// to a door card changed the count again below it, and restoring the journey
// breadcrumb above that door moved the last five by fifteen more. The last two
// moved six further when the curated portrait map was lifted out of
// compare-hub.js: /browse-photos.js takes a script tag and its comment one line
// above the hub's, at index.html line 22389, and everything under that tag slid
// down by six. All five moved again for the /me pass, which demoted the giant My
// Stances wall to a door card: the band's replacement comment, its inline styles
// and the <template id="ms-shell-tpl"> the collection is now parked in added 103
// lines around index.html line 13560, and a later rewrite of the your-file.js
// load note (index.html ~line 23120) added seven more — so the three anchors
// ABOVE that note moved by 103 and the two BELOW it by 110. The homepage pass
// that retired the front page's own ballot builder moved the same five by 97
// more: #pdx-ballot-band and its note went in under Who Represents Me (index.html
// ~line 5660), the in-hub door card it replaced came out below that, and the
// six-chip #pdx-issue-strip went into #hot-topics (~line 10600) — all of it above
// the funding lane, so every one of the five slid down by the same amount. Not one
// byte of any copied block changed — every block above was located verbatim in the
// new index.html and only its line numbers moved. The homepage trim that retired
// the second profile band and collapsed three marketing billboards to one line
// each moved the last six UP rather than down, and by three different amounts,
// because the markup came out at three different heights: the two my-profile.css
// link tags in <head> took two lines off everything below them, the #my-profile
// region and the drawer row that pointed at it took fifty-six more off everything
// under index.html ~line 13650, and collapsing #issue-compare and #stance-library
// (index.html ~line 26400) took five off the last two. So the crawl guard moved by
// −2, the funding lane, the modal and the popovers by −58, and PDXStance and the
// PWA runtime by −63.
//
// THE TWO BROWSE ROOMS moved them again, and by the largest amounts yet, because
// that pass took two whole workspaces out of the front page: #stance-library and
// #all-spotlights became one door apiece (the shelves, the two module <script>
// tags and stance-library.css all left for stances.html) and the Evidence
// Locker's <template id="el-workspace-tpl"> — 388 lines of workspace — left for
// evidence.html along with its quick-jump nav and its density switch. The locker
// half of the People's Mandate style injector went with them, 114 lines out of
// the middle of the file. All of it came out ABOVE the funding lane, so the
// funding lane, the modal and the popovers moved by −391, PDXStance by −609 and
// the PWA runtime by −625; the crawl guard, which sits above the highest of those
// deletions, moved +5 on a note that grew instead. Again not one byte of any
// copied block changed.
//
// THE FUNDING LANE IS NO LONGER ON THIS LIST AT ALL, and that is the point of
// the pass that removed it: the block became /ftm-data.js, loaded by this
// document and by index.html and money.html, so there is nothing left to hold
// byte-identical. Deleting its 931 lines out of index.html moved the four
// remaining anchors, which all sit below it — the modal and the popovers by
// −919, and PDXStance and the PWA runtime by −917 (two lines less, because the
// replacement pointer comment and the new <script> tag both land between them).
// One fewer pin here is one fewer thing that can go stale, which is the whole
// argument for owners over fences. So a failure here means one of
// two very different things, and the two assertions below separate them: an
// "out of range or empty" failure is a stale anchor, and a "NOT byte-identical"
// failure on an in-range slice is real drift between the two documents.
//
// THE ONE-SETTER PASS MOVED THE SAME FIVE BY +79, AND BY THE RE-DERIVED METHOD
// BELOW RATHER THAN BY A SUM. The location setter went into #who-represents-me
// (index.html ~line 5716) as its own card, and the Voter Hub's .pm-location-bar
// came out (~line 7100), leaving a net 79 lines above every one of these five
// blocks and none inside any of them: each run came back the same LENGTH at a
// start 79 lines lower, which is what "the markup above me moved" looks like and
// what drift would not.
//
// AND THEN THE ARITHMETIC RAN OUT. The five anchors above were carried forward
// pass by pass by adding each pass's deletion to the previous number, and the
// chain of sums drifted off the blocks it was pointing at: the last one had run
// PAST THE END of a 29,171-line index.html, so it was reading an empty slice —
// which is exactly the failure the first of the two assertions below exists to
// name, and it named it. They are no longer carried forward by arithmetic. Each
// one was re-derived by locating its copied block verbatim in the CURRENT
// index.html — walk person.html line by line, and for each line take the longest
// run that also appears in index.html from some line onward; every block over
// twenty-five lines comes back as one run with both files' ranges, and the five
// runs below are those ranges. The lengths moved by a line or four where the old
// sums had clipped a block's first or last line (the popovers gained one,
// PDXStance one, the PWA runtime four); not one byte of any copied block changed,
// and the eight anchors above them were re-derived the same way and came back
// unchanged, which is the check on the method. Re-derive rather than add when
// this fails again: the run is a fact about the two files, a sum is a claim about
// a history of passes.
// THE THREE-ROOM SPLIT RE-DERIVED SEVEN OF THEM, THE SAME WAY, AND IN BOTH
// DIRECTIONS AT ONCE — which is the clearest illustration yet of why these are
// facts and not sums. The People's Mandate, District Voice and Follow the Money
// each became their own document (/mandate, /voice, /money), so index.html lost
// the agenda wall, the proposals wall and the submit overlay along with five
// inline <script> blocks and a 55 KB style injector, and gained a door card, a
// one-hop hash table in <head> and a <script src="/mandate-lane.js">. The
// additions sit HIGH in the file and the deletions LOW, so the share furniture
// and the crawl guard moved DOWN by +65 while everything under the agenda wall
// moved UP: the funding lane, the profile modal and the popovers by −1775, and
// PDXStance and the PWA runtime by −2021. Every one of the seven came back as a
// single verbatim run of its declared length (the popovers, PDXStance and the
// PWA runtime kept the lengths the last re-derivation gave them), and the six
// anchors above the <head> additions came back unchanged, which is again the
// check on the method. Not one byte of any copied block changed.
//
// THE COMMUNITY SPLIT AND THE MONEY-DOOR PASS RE-DERIVED SIX OF THEM, AND ONE OF
// THE SIX HAD ALREADY GONE SILENTLY WRONG — which is the best argument in this
// file for re-deriving rather than adding. /community took the Exchange and the
// Open board out of index.html; the pass after it made the front page a DOOR to
// the money lane, deleting #follow-the-money, the Wealth Transparency board and
// the retired #N-by-funding leaderboard (the first two moved to /money, the
// third was deleted outright, because it ranked people by a hand-set 0-100
// grade the money lane exists to refuse). Everything below those cuts came up.
//   The PWA runtime anchor ran past the end of the file and named itself: "out
// of range or empty". The PDXStance anchor did NOT, and that is the interesting
// one. Its stale numbers had drifted far enough down to land INSIDE the PWA
// runtime block — a 122-line window over a run person.html also copies, so the
// byte-identity assertion passed while the anchor pointed at a different block
// entirely. An anchor carried forward by arithmetic can be wrong in a way that
// is GREEN, and only re-derivation finds that. All six were re-derived by the
// method above; the ones that came back unchanged are again the check on it.
//
// THE DIGITAL LIBRARY SPLIT MOVED THE SAME SIX, AND IT MOVED THEM DOWN. Every
// shift before this one ran upward: a room left index.html and everything under
// it came up. This pass took the #digital-library warehouse out of the front
// page and left a longer note where it stood, and added a paragraph to the head
// forwarder above it, so the document GREW by twelve lines in two places — the
// six anchors below the head note gained twelve, and the four below the section
// gained twenty-four. The first six anchors, all of them above line 2113, came
// back byte-identical at their original numbers, which is the check on the
// method one more time. Re-derived by locating each run verbatim in the new
// file, never by adding a diff's line count to an old number.
//
// HOME HYGIENE MOVED THEM BY FOUR DIFFERENT AMOUNTS AT ONCE, which is the
// cleanest argument in this file against arithmetic. Nothing left index.html
// and nothing arrived from it; four unrelated repairs were inserted at four
// depths. Below the head's new admin-gate CSS lock the shift is +13. Below the
// H.R.1 teaching card above Door 1 and the <template> that now wraps the two
// admin expansion sections it is +105. Below the restored <script> tag — the one
// Follow the Money's departure took with it, whose absence was painting raw
// JavaScript under the footer — it is +114. And the six anchors above the head
// lock did not move at all. One number added to all twelve would have been
// wrong eleven times. Each was re-derived by locating its run verbatim.
//   AND THE LAST TWO MOVED BY NINE MORE, for the second letterhead money pill.
// The personal-disclosure chip beside the campaign-receipts one arrived with a
// new module, and `/pdx-finance.js`'s script tag plus its eight-line load-order
// note went into index.html at line 15020 — between the filings index and the
// lane that reads it, and above both PDXStance and the PWA runtime. person.html
// got the same tag, but it sits BELOW every block this table pins, so only the
// index.html anchors moved. Both runs were located verbatim in the new
// index.html; the arithmetic agreed afterwards, which is the order that catches a
// bad pin instead of confirming one.
//   AND THE SAME TWO CAME BACK UP BY THIRTEEN when the person file's Money
// section was cut to its two filed blocks. The fabricated transparency card left
// the profile modal and took the 💰 Follow This Money Trail button with it, which
// left window.toggleFollowMoney in index.html with no caller at all — so the
// function and the paragraph explaining why it had outlived the funding
// leaderboard came out too, thirteen lines at ~16090, above both anchors. Every
// deletion in that pass lives in profiles-full.js, app.css and index.html's
// script block; not a byte of either copied run changed, and both were located
// verbatim in the new index.html before these numbers were written down.
//   AND THE ONE-ROSTER PASS MOVED FOUR OF THEM BY TWO DIFFERENT AMOUNTS, which
// is the same lesson as HOME HYGIENE at a smaller scale. Nothing left index.html
// for another document and nothing arrived from one; two unrelated markup edits
// went in at two depths. The Voter Hub's second copy of the represents-me roster
// — #vh-district-strip and its mount — came out, and a documented note plus one
// link back to the band went in where it stood: net +16 at ~7560, so the profile
// modal and the popovers moved to 13162-13196 and 13257-13303. Below that, the
// homepage flash list was retargeted off the retired host and its comment
// reworded, +1 more at ~17700, so PDXStance and the PWA runtime moved by 17, to
// 19148-19268 and 21758-21956. The eight anchors above ~7560 came back unchanged,
// which is the check on the method again. All four were located verbatim in the
// new index.html, at their declared LENGTHS — the maximal run for three of them
// runs one line longer, because the line after each block is blank in both files
// and a blank line is shared by every document that has one; the declared range
// is the run of substance, as the finder-move correction above established.
// RE-LOCATED AGAIN (Oct 2026 test cleanup), the same way: each run read out of
// person.html right after its COPIED VERBATIM header and found verbatim in
// today's index.html. The modal and the popover moved by 4, PDXStance by 3, and
// the PWA runtime by 8; the runtime is also 196 lines now, not 199, because the
// block itself is three lines shorter in BOTH documents (identical in each), so
// the range is the run of substance from its banner to its </script>.
// person.html's own header comments still quote the old numbers: they are not
// read by this suite, and editing them would edit a precached page.
// RE-LOCATED AGAIN (Phase 2 front-door slim-down), the same way: every block was
// found verbatim, at its declared length, in the slimmed index.html. The head
// script's MOVED forwarding table added 44 lines above the share furniture and
// the crawl-header guard; the sections that left for /ballot, /stances, /library,
// /money and /about took a net 5094 lines out above the lower four (the modal,
// the popover, PDXStance and the PWA runtime alike). The six blocks above ~2185
// are where they were.
// RE-LOCATED AGAIN (the three tools leave the front page), the same way: every
// block was found verbatim, at its declared length, in the new index.html. The
// head forwarder's tool fragments and its ?team= hop added 26 lines above the
// share furniture and the crawl-header guard; Who Represents Me, the Promise
// Tracker, Submit Evidence, the claim-check sheet and its inline logic took a
// net 1039 lines out above the modal and the popover, and 1355 above PDXStance
// and the PWA runtime. The six blocks above ~2185 are where they were.
for (const [a, b, what] of COPIES) {
  const slice = idxLines.slice(a - 1, b).join("\n");
  ok(slice.split("\n").length === b - a + 1 && slice.trim().length > 0,
    `copy: index.html lines ${a}–${b} (${what}) are out of range or empty — the anchors have gone stale, and an empty slice would pass this pin for free`);
  ok(html.includes(slice),
    `copy: ${what} is NOT byte-identical to index.html lines ${a}–${b} — the two documents have drifted, and a fix to one will not reach the other`);
}

// /issue-map.js is the other copy, and the one that is a whole file: the issue
// register (ISSUE_MAP, CORE_NATIONAL_ISSUES, coreIssueForKey and the category
// helpers) lifted verbatim out of alignment-tool.js, because the formal brief
// reads several of those WITHOUT a guard and alignment-tool.js itself is a
// homepage surface this document does not ship. alignment-tool.js and index.html
// were deliberately left untouched — 100+ test files read ISSUE_MAP out of
// alignment-tool.js's own source text — so this is the pin that keeps the copy
// from becoming a fork.
{
  const at = read("alignment-tool.js").split("\n");
  const region = at.slice(109, 1429).join("\n");     // lines 110–1429
  const im = read("issue-map.js");
  ok(im.includes(region),
    "copy: issue-map.js is NOT byte-identical to alignment-tool.js lines 110–1429 — the issue register has forked");
  for (const g of ["ISSUE_MAP", "CORE_NATIONAL_ISSUES", "coreIssueForKey", "_pdxIssueCatOf", "_pdxCategoryOf", "_pdxEvidenceCategories"]) {
    ok(new RegExp(`window\\.${g}\\s*=`).test(im), `copy: issue-map.js publishes window.${g}`);
  }
  try { new vm.Script(im, { filename: "issue-map.js" }); passed++; }
  catch (e) { failures.push(`syntax: issue-map.js does not parse as a classic script — ${e.message}`); }
}

// ── 6. The DOM contract ──────────────────────────────────────────────────────
// Four ids are dereferenced by the shipped modules with NO null check, because
// on index.html they are always present. Losing one is not a missing block, it
// is a thrown TypeError partway through painting the file.
for (const id of ["modal-body", "modal-icon", "modal-name-small", "modal-office-small"]) {
  ok(html.includes(`id="${id}"`),
    `dom: #${id} is present — the shipped modules dereference it with no null check`);
}
for (const id of ["modal-overlay", "modal-panel", "modal-content", "modal-file-kicker",
                  "sag-pop-overlay", "pdx-share-overlay",
                  "pdx-share-name", "pdx-share-artifact", "pdx-share-link", "pdx-share-copy"]) {
  ok(html.includes(`id="${id}"`), `dom: #${id} is present`);
}
// The dropped footer. Its five handlers all live in denylisted modules, so the
// markup would have been five controls that do nothing when tapped. Dropped
// whole rather than left as dead furniture — and nothing shipped reads them.
for (const id of ["modal-footer", "modal-addteam-btn", "modal-addteam-hint", "modal-action-strip",
                  "modal-like-btn", "modal-dislike-btn", "modal-favorite-btn", "modal-comment-btn"]) {
  ok(!bare.includes(`id="${id}"`),
    `dom: #${id} is absent — its handler lives in a denylisted module, so the control would fail on tap`);
}
// Sharing survived the footer being dropped: it moved to the header button.
ok(html.includes('id="modal-share-btn"') && html.includes("pdxSharePolitician"),
  "dom: the header share button is kept — share-anywhere.js and profiles-full.js both define pdxSharePolitician, so it works");
// The homepage card-tap layer is not here: on this document the profile IS the page.
ok(!bare.includes('id="pdx-medium-overlay"'), "dom: the medium/summary modal is absent");
// The crawl header is INJECTED by the edge function, so the id must not be in the
// source — but the inline guard that vets it has to be.
ok(!bare.includes('id="pdx-crawl-person"'),
  "dom: #pdx-crawl-person is not in the source — share-preview.ts injects it after <body>");
ok(html.includes("pdx-crawl-person") && html.includes("data-pdx-crawl-for"),
  "dom: the inline crawl-header guard is present and reads the injected node");
// One <head>, one <body>, and a </head> for the edge function to inject before.
ok((html.match(/<head>/g) || []).length === 1 && (html.match(/<\/head>/g) || []).length === 1,
  "dom: exactly one <head> and one </head>");
ok((html.match(/<body[^>]*>/g) || []).length >= 1 && (html.match(/<\/body>/g) || []).length === 1,
  "dom: exactly one </body>");
ok(/<body class="bg-navy-900 text-white font-body">/.test(html),
  "dom: the body carries index.html's own shell classes, so app.css dresses this document the same way");
ok(html.includes('class="pdx-person-bar"'), "dom: the one-row shell bar is present");
ok(!bare.includes('id="pdx-topnav"'), "dom: index.html's two-row nav is not here");

// ── 7. The CSS budget and the chrome variable ────────────────────────────────
{
  // Render-blocking = a stylesheet link with no media swap and not inside
  // <noscript> (the noscript copies are the JS-disabled fallback and cost
  // nothing when JS is on).
  const noscriptStripped = bare.replace(/<noscript>[\s\S]*?<\/noscript>/gi, "");
  const sheets = [...noscriptStripped.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/gi)].map((m) => m[0]);
  const blocking = sheets.filter((t) => !/media\s*=/.test(t));
  ok(blocking.length <= MAX_BLOCKING_CSS,
    `css: ${blocking.length} render-blocking stylesheets, budget ${MAX_BLOCKING_CSS} (index.html carries 6; this document does not need the homepage chrome)`);
  ok(blocking.length === 3, `css: exactly the three sheets that dress the shell itself block render (got ${blocking.length})`);
  for (const s of ["/css/tailwind.css", "/app.css", "/app-2.css"]) {
    ok(blocking.some((t) => t.includes(`href="${s}"`)), `css: ${s} is render-blocking`);
  }
  // issue-view.css styles nothing on this document — ifd- classes are emitted by
  // no module here — so it must not creep back in with the rest of the sheets.
  ok(!bare.includes("issue-view.css"), "css: issue-view.css is absent — nothing here emits its classes");
  // Every swapped sheet needs its <noscript> twin or the file is unstyled with
  // JS off, and every referenced sheet has to exist.
  const swapped = sheets.filter((t) => /media="print"/.test(t)).map((t) => (t.match(/href="([^"]+)"/) || [])[1]);
  for (const s of swapped) {
    ok(new RegExp(`<noscript><link rel="stylesheet" href="${s.replace(/\./g, "\\.")}"`).test(html),
      `css: ${s} has a <noscript> twin`);
    ok(existsSync(join(ROOT, s.replace(/^\//, ""))), `css: ${s} exists on disk`);
  }
  console.log(`  stylesheets: ${blocking.length} render-blocking, ${swapped.length} low-priority swaps`);

  // THE FIXED CHROME IS MEASURED ONCE. app.css computes scroll-padding-top from
  // calc(var(--pdx-chrome) …) and mobile-polish.css offsets from it; a custom
  // property that is never declared invalidates every calc() that reads it, which
  // silently turns this document's scroll padding into 0. index.html declares
  // 7.125rem for its two-row chrome — this document's bar is one row, so the
  // number is different on purpose and has to match the bar's own height.
  ok(/:root\s*\{\s*--pdx-chrome:\s*3\.25rem;\s*\}/.test(html),
    "chrome: --pdx-chrome is declared, so every calc() that reads it resolves");
  ok(/@supports \(padding-top: env\(safe-area-inset-top\)\)/.test(html),
    "chrome: the env() variant is guarded by @supports, as index.html guards its own");
  const barHeight = (html.match(/\.pdx-person-bar\s*\{[\s\S]*?height:\s*([\d.]+rem)/) || [])[1];
  ok(barHeight === "3.25rem",
    `chrome: --pdx-chrome (3.25rem) matches the bar's declared height (got ${barHeight}) — the variable is a measurement, not a guess`);
  ok(/body\s*\{\s*padding-top:\s*calc\(var\(--pdx-chrome\)/.test(html),
    "chrome: the offset is on <body>, because share-preview.ts injects the crawl header ahead of anything this document could wrap it in");
}

// ── 8. The service worker ────────────────────────────────────────────────────
// SHELL_ASSETS entries are matched line-anchored: the surrounding comments
// contain apostrophes, so a naive quote scan mis-pairs them.
{
  const start = sw.indexOf("const SHELL_ASSETS = [");
  const end = sw.indexOf("\n];", start);
  ok(start > 0 && end > start, "sw: SHELL_ASSETS is present and closed");
  const block = sw.slice(start, end);
  const shellAssets = new Set([...block.matchAll(/^\s*'([^']+)',?\s*$/gm)].map((m) => m[1]));

  // v622: SHELL_ASSETS is the gateway shell only; person.html is kept in the runtime
  // bucket by handleNavigate, and the offline fallback reads either bucket.
  ok(!shellAssets.has("/person.html"), "sw: /person.html is runtime-cached, not on the v622 gateway-only precache");
  ok(/shell\.match\('\/person\.html'\)\) \|\| \(await runtime\.match\('\/person\.html'\)\)/.test(sw),
    "sw: an offline person address falls back to /person.html from either bucket");
  ok(shellAssets.has("/"), "sw: '/' is still precached — the homepage did not move");

  // Every module this document loads, precached with one deliberate exception.
  const EXEMPT = new Set([
    "/your-file.js",                // kept out of the precache on purpose (me-document / mobile-body-lock): a stale copy beside a fresh shell paints an overlay
    "/firebase-config.js",          // generated per request by an edge function
    "/politician-stances-ext.js",   // 1.1 MB of long-tail officials, fetchpriority=low, runtime entry on purpose
  ]);
  const GATEWAY = new Set(["/", "/app.css", "/css/tailwind.css", "/firebase-boot.js"]);
  const extra = [...shellAssets].filter((s) => !GATEWAY.has(s));
  ok(extra.length === 0,
    `sw: the precache is the v622 gateway shell only; person.html's modules are runtime-cached (extra: ${extra.join(", ")})`);
  ok(!shellAssets.has("/politician-stances-ext.js"),
    "sw: /politician-stances-ext.js stays a runtime entry — a 1.1 MB long-tail data file does not belong in a mandatory install");

  // And the CSS the document actually blocks on or swaps in.
  const sheetRefs = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="(\/[^"]+)"/gi)].map((m) => m[1]);
  const extraCss = [...new Set(sheetRefs)].filter((s) => shellAssets.has(s) && !GATEWAY.has(s));
  ok(extraCss.length === 0, `sw: person.html's stylesheets are runtime-cached beyond the v622 gateway shell (extra: ${extraCss.join(", ")})`);

  // Do not make '/' install the Door 2 / account graph. This split removes those
  // modules from the person lane; it must not add them to everyone's install.
  for (const f of ["/door2-spine.js", "/your-file.js", "/my-profile.js", "/profile-connect.js", "/compare-hub.js"]) {
    const wasThere = index.includes(`src="${f}"`);
    ok(!(shellAssets.has(f) && !wasThere), `sw: ${f} was not added to the precache by this split`);
  }

  // The version has to move, or a phone holding the old shell keeps the old
  // fallback while the new rewrite is already live.
  const version = (sw.match(/const CACHE_VERSION = '(v\d+)';/) || [])[1];
  ok(!!version, "sw: CACHE_VERSION is present");
  ok(version && Number(version.slice(1)) >= 184,
    `sw: CACHE_VERSION was bumped for the new shell (got ${version})`);

  // The offline fallback for a person address is /person.html, not '/'.
  ok(/isPerson\s*\)\s*\{[\s\S]{0,400}?shell\.match\('\/person\.html'\)/.test(sw),
    "sw: handleNavigate falls back to /person.html for a person address before reaching for '/'");
  const fbAt = sw.search(/shell\.match\('\/person\.html'\)/);
  const slashAt = sw.search(/const shellDoc = await shell\.match\('\/'\)/);
  ok(fbAt > 0 && slashAt > fbAt, "sw: the /person.html fallback is tried BEFORE the '/' fallback");
  // The person-document keying itself did not move.
  ok(/const PERSON_NAV_RE = \/\^\\\/p\\\/\(\[A-Za-z0-9_\]\+\)\\\/\?\$\//.test(sw),
    "sw: PERSON_NAV_RE still keys a person document to its own /p/<pid> address");
}

// ── 9. The edge anchors ──────────────────────────────────────────────────────
// share-preview.ts already routes /p/*, so after the rewrite it operates on THIS
// document. It rewrites by regex against the served HTML, which means every tag
// below has to keep index.html's exact shape — attribute order included — or a
// shared person link silently falls back to the generic site card with nothing
// in any log to say so.
{
  const edge = read("netlify/edge-functions/share-preview.ts");
  ok(/path:\s*\[[^\]]*"\/p\/\*"/s.test(edge), "edge: share-preview.ts still routes /p/*");
  ok(/<title>[^<]*<\/title>/i.test(html), "edge: <title> matches the pattern share-preview.ts replaces");
  for (const [sel, key] of [["property", "og:title"], ["property", "og:description"], ["property", "og:url"],
                            ["property", "og:image"], ["property", "og:image:alt"],
                            ["name", "twitter:title"], ["name", "twitter:description"], ["name", "twitter:image"],
                            ["name", "description"]]) {
    ok(new RegExp(`(<meta\\s+${sel}="${key}"\\s+content=")[^"]*(")`, "i").test(html),
      `edge: <meta ${sel}="${key}"> matches share-preview.ts's setMeta pattern exactly`);
  }
  ok(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i.test(html),
    "edge: <link rel=\"canonical\"> matches share-preview.ts's setCanonical pattern");
  ok(/<\/head>/i.test(html), "edge: </head> exists for the __PDX_SHARE_TARGET__ boot injection");
  ok(/<body[^>]*>/i.test(html), "edge: <body …> exists for the crawl-header injection");
}

// ── 10. The document stays small ─────────────────────────────────────────────
{
  const gz = gzipSync(Buffer.from(html, "utf8")).length;
  ok(gz <= MAX_DOC_GZ, `size: person.html is ${(gz / 1024).toFixed(1)} KB gzipped, budget ${MAX_DOC_GZ / 1024} KB`);
  ok(srcs.length <= MAX_SCRIPT_TAGS,
    `size: ${srcs.length} <script src> tags, budget ${MAX_SCRIPT_TAGS} (index.html carries ~114 — that is the number this split exists to cut)`);
  const idxGz = gzipSync(Buffer.from(index, "utf8")).length;
  const idxTags = (index.match(/<script\b[^>]*src=/gi) || []).length;
  ok(gz < idxGz && srcs.length < idxTags,
    "size: person.html is smaller than index.html by both measures");
  console.log(`  person.html: ${(html.length / 1024).toFixed(0)} KB raw / ${(gz / 1024).toFixed(1)} KB gz, ${srcs.length} script tags` +
    `  (index.html: ${(index.length / 1024).toFixed(0)} KB raw / ${(idxGz / 1024).toFixed(1)} KB gz, ${idxTags} tags)`);
}

// ── 11. Evidence Locker items on the profile ─────────────────────────────────
// profile-locker.js folds /api/evidence-locker/items into the evidence the
// profile reads and hands the topic tree and Word vs Action their lines. Booted
// in a sandbox over the real engines: a person WITH Locker items shows them in
// the Evidence tab, in 🌳 All Issues by Topic and (on a matching issue) in ⚖️
// Word vs Action; a person WITHOUT renders byte-for-byte what the document
// rendered before the module existed.
{
  ok(!localSrcs.includes("/profile-locker.js") && /__PDX_PERSON_DOC[\s\S]{0,600}?'\/profile-locker\.js'/.test(read("stance-tree.js")),
    "locker: person.html is unchanged — stance-tree.js loads /profile-locker.js on the person document");
  ok(existsSync(join(ROOT, "profile-locker.js")), "locker: /profile-locker.js exists to be loaded");
  ok(!index.includes('src="/profile-locker.js"'),
    "locker: index.html does not load /profile-locker.js — the homepage folds the same items through spotlight-cards-data.js");
  ok(/PDXProfileLocker/.test(read("stance-tree.js")),
    "locker: stance-tree.js calls into PDXProfileLocker for its leaf lines and topic foot");
  ok(!/PDXProfileLocker/.test(read("word-action.js")) && !/PDXProfileLocker/.test(read("profiles-full.js")),
    "locker: word-action.js and profiles-full.js are not edited — their public renderers are wrapped by profile-locker.js");

  const ENGINE = [
    "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js",
    "stance-helpers.js", "alignment-tool.js", "pdx-issue-family.js", "acct-spotlight-data.js", "say-vs-do.js",
    "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "issue-colors.js", "consistency.js",
    "voting-record.js", "word-action.js", "profile-spine.js", "stance-tree.js", "related-issues.js",
    "profile-evidence.js", "profiles-full.js",
  ];
  const SRC = new Map([...ENGINE, "profile-locker.js"].map((f) => [f, read(f)]));
  const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
  const boot = (withLocker) => {
    const win = makeSandbox();
    win.console = quiet;
    const sb = vm.createContext(win);
    win.PROFILES = win.CMP_DATA;
    for (const f of ENGINE) vm.runInContext(SRC.get(f), sb, { filename: f });
    // PDXStance (Key Issue Stances' stance language) is an inline block here.
    for (const t of TAGS) {
      if (!/\bsrc\s*=/.test(t.attrs) && /window\.PDXStance\s*=/.test(t.body)) vm.runInContext(t.body, sb, { filename: "person.html PDXStance" });
    }
    if (withLocker) vm.runInContext(SRC.get("profile-locker.js"), sb, { filename: "profile-locker.js" });
    win.PROFILES = win.CMP_DATA;
    return win;
  };
  const PID = "james_talarico";   // stated: public_schools, healthcare, …; none on water_storage (cost_living became a stance in v541)
  const OTHER = "khanna";
  const raw = (topic, position, extra = {}) => ({
    politician_id: PID, topic, position, confidence: 0.91, source_type: "campaign page",
    excerpt: `Locker excerpt on ${topic}`, attribution: "Source: campaign page",
    link: `https://example.org/${topic}`, date: "2026-11-01", rules_version: "test", ...extra,
  });
  const BODY = {
    items: { [PID]: [
      toSpotlightEntry(raw("public_schools", "support")),    // a leaf + a stated position
      toSpotlightEntry(raw("healthcare_costs", "support")),  // related to stated healthcare
      toSpotlightEntry(raw("water_storage", "oppose")),        // no leaf, not related
    ] },
    count: 3,
  };
  // Render the profile's evidence chip for the person's strong Locker items and
  // follow the control it emits. Weaker items open no separate profile control.
  const lockerItemsView = (win, pid) => {
    const L = win.PDXProfileLocker;
    if (!L) return "";
    const strong = L.items(pid).filter((it) => L.strengthOf(it) === "strong");
    if (!strong.length) return "";
    const went = new Set();
    const original = win.location.assign;
    try {
      win.location.assign = (u) => { went.add(u); };
      for (const it of strong) {
        const chip = win._pdxEvChip(pid, { issueKey: it.issueKey, spotlight: [it] }) || "";
        const m = chip.match(/_pdxJumpEvidence\('([^']+)'\)/);
        if (m) win._pdxJumpEvidence(m[1]);
      }
    } finally {
      if (original === undefined) delete win.location.assign; else win.location.assign = original;
    }
    return strong.length + " pieces of evidence " + [...went].join(" ");
  };
  const views = (win, pid) => {
    const p = win.CMP_DATA[pid];
    return {
      sum: lockerItemsView(win, pid),
      stances: win._renderIssueStances(pid, p) || "",
      tree: win.PDXStanceTree.sectionHtml(pid) || "",
      wa: win.PDXWordAction.sectionHtml(pid, p) || "",
    };
  };

  let before = null, empty = null, withItems = null, otherBefore = null, otherAfter = null;
  try {
    const w0 = boot(false); before = views(w0, PID); otherBefore = views(w0, OTHER);
    const w1 = boot(true);  empty = views(w1, PID);
    const w2 = boot(true);
    checkRetiredProfile(w2, PID, ok);
    const r = w2.PDXProfileLocker.onBody(JSON.parse(JSON.stringify(BODY)));
    ok(r && r.added === 3, `locker: all three fixture items are ingested (got ${r && r.added})`);
    ok(w2.PDXProfileLocker.items(PID).length === 3, "locker: items(pid) returns the person's items");
    withItems = views(w2, PID); otherAfter = views(w2, OTHER);
  } catch (e) {
    failures.push(`locker: the sandboxed profile failed to boot or render — ${e && e.stack || e}`);
  }

  if (before && empty && withItems) {
    // No Locker items → every place is exactly as it was.
    for (const k of Object.keys(before)) {
      ok(empty[k] === before[k], `locker: with no Locker items the ${k} view is byte-identical to the document without the module`);
      ok(otherAfter[k] === otherBefore[k], `locker: a person with no Locker items (${OTHER}) is unchanged in the ${k} view while another person has items`);
    }
    ok(!/data-pdxtree-locker|data-pdxwa-locker|data-evd-locker/.test(Object.values(empty).join("")),
      "locker: no Locker markup appears on a profile the endpoint returned nothing for");

    // Evidence: the retired Connected Evidence section is absent; the Locker banner opens the person's file.
    checkRetiredProfile(null, null, ok, Object.values(withItems).join(""));
    ok(withItems.tree.includes("Locker excerpt on public_schools") && withItems.tree.includes("Locker excerpt on water_storage"),
      "locker: All Issues by Topic shows the Locker items' excerpts");
    ok(withItems.tree.includes("https://example.org/public_schools"),
      "locker: the topic tree carries the Locker item's source link");
    ok(withItems.sum.endsWith("/evidence?pol=" + PID),
      "locker: the evidence control opens /evidence?pol= for this person");
    ok(/3 pieces? of evidence/.test(withItems.sum), "locker: the Evidence Locker banner counts the person's Locker items");

    // Topic / stance sections.
    ok(/data-pdxtree-locker-issue="public_schools"/.test(withItems.tree) && withItems.tree.includes("Locker excerpt on public_schools"),
      "locker: 🌳 All Issues by Topic prints the Locker line under the matching issue leaf");
    // water_storage has no curated leaf, but its strong oppose item promotes a
    // Locker stance, so it is now a leaf of its own (under its topic) carrying
    // its Locker line, and it is not repeated in the Locker foot.
    {
      const at = withItems.tree.indexOf('data-pdxtree-issue="water_storage"');
      const line = withItems.tree.indexOf('data-pdxtree-locker-issue="water_storage"');
      const next = at === -1 ? -1 : withItems.tree.indexOf('data-pdxtree-issue="', at + 1);
      ok(before.tree.indexOf('data-pdxtree-issue="water_storage"') === -1 && at !== -1 &&
         line > at && (next === -1 || line < next) && withItems.tree.includes("Locker excerpt on water_storage") &&
         !/data-pdxtree-locker-grp="water_storage"/.test(withItems.tree),
        "locker: an item on an issue with no curated leaf that promotes a stance gets its own leaf, with its Locker line");
    }
    {
      const leafAt = withItems.tree.indexOf('data-pdxtree-issue="public_schools"');
      const lineAt = withItems.tree.indexOf('data-pdxtree-locker-issue="public_schools"');
      const nextLeaf = withItems.tree.indexOf('data-pdxtree-issue="', leafAt + 1);
      ok(leafAt !== -1 && lineAt > leafAt && (nextLeaf === -1 || lineAt < nextLeaf),
        "locker: the leaf line sits inside its own leaf");
    }
    ok(withItems.stances.includes(`evd-issue-${PID}-public_schools`) && !before.stances.includes(`evd-issue-${PID}-public_schools`),
      "locker: Key Issue Stances links the stated public_schools position to its connected Locker item");

    // Word vs Action: direct and related matches, never the unmatched topic.
    ok(/data-pdxwa-locker-item="public_schools"/.test(withItems.wa),
      "locker: Word vs Action lists the Locker item on a stated position");
    ok(/data-pdxwa-locker-item="healthcare_costs"/.test(withItems.wa) && /Related to/.test(withItems.wa),
      "locker: Word vs Action lists the Locker item on an issue related to a stated position");
    ok(!/data-pdxwa-locker-item="water_storage"/.test(withItems.wa),
      "locker: Word vs Action does not list an item whose topic matches no stated or related issue");
    {
      const num = (h) => (h.match(/class="pdxwa-num-v">([^<]*)</) || [])[1];
      ok(num(withItems.wa) === num(before.wa), "locker: Word vs Action's figure is unchanged by Locker items");
    }
  }

  // ── Where this conflicts: a Locker item against the voting record ──────────
  // The record's way is read through window._pdxRecordDirection (what
  // PDXRelatedIssues.recordOf reads). The stub answers for the keys named and
  // defers to the real index for every other key.
  const withRecord = (ways) => {
    const w = boot(true);
    const real = w._pdxRecordDirection;
    w._pdxRecordDirection = function (pid, key, opts) {
      if (pid === PID && Object.prototype.hasOwnProperty.call(ways, key)) {
        const lead = ways[key];
        return { characterised: true, lead, token: "record_direction", total: 4, judged: 4,
          advances: lead === "advances" ? 4 : 0, opposes: lead === "opposes" ? 4 : 0,
          counted: true, clause: lead === "advances" ? "all 4 advanced it" : "all 4 cut against it" };
      }
      return typeof real === "function" ? real.apply(this, arguments) : null;
    };
    w.PDXProfileLocker.onBody(JSON.parse(JSON.stringify(BODY)));
    return views(w, PID);
  };
  const CF = /data-pdx-locker-conflict="/;
  const cfFor = (h, key) => new RegExp(`data-pdx-locker-conflict="${key}"`).test(h);
  const LINE = /On [^<]+, their voting record runs against this statement\./;
  if (withItems) {
    ok(!CF.test(Object.values(withItems).join("")),
      "conflict: a Locker item with no voting record on its issue (or a related one) shows no conflict line");
    ok(!CF.test(Object.values(empty).join("")), "conflict: a profile with no Locker items shows no conflict line");
  }
  let opp = null, agree = null, rel = null, relAgree = null;
  try {
    opp = withRecord({ public_schools: "opposes" });          // item supports, voting record runs against
    agree = withRecord({ public_schools: "advances" });       // item supports, voting record runs with
    rel = withRecord({ healthcare: "opposes" });              // related issue runs against healthcare_costs item
    relAgree = withRecord({ healthcare: "opposes", healthcare_market: "advances" });
  } catch (e) {
    failures.push(`conflict: the sandboxed profile failed to render with a voting record — ${e && e.stack || e}`);
  }
  if (opp && agree && rel && relAgree) {
    for (const [k, name] of [["tree", "All Issues by Topic"], ["wa", "Word vs Action"]]) {
      ok(cfFor(opp[k], "public_schools") && LINE.test(opp[k]),
        `conflict: an opposing voting record puts the conflict line on the Locker item in ${name}`);
      ok(!CF.test(agree[k]), `conflict: a matching voting record shows no conflict line in ${name}`);
    }
    {
      const m = opp.tree.match(/data-pdx-locker-conflict="public_schools"[^>]*>([\s\S]*?)<\/p>/);
      ok(m && /Where this conflicts/.test(m[1]) && /On [^,]*School[^,]*, their voting record runs against this statement\./i.test(m[1].replace(/<[^>]+>/g, "")),
        `conflict: the line names the issue — "On [issue], their voting record runs against this statement." (got ${m && m[1]})`);
    }
    {
      const at = opp.tree.indexOf('data-pdxtree-locker-issue="public_schools"');
      const cf = opp.tree.indexOf('data-pdx-locker-conflict="public_schools"');
      const next = opp.tree.indexOf('data-pdxtree-locker-issue="', at + 1);
      ok(at !== -1 && cf > at && (next === -1 || cf < next), "conflict: the topic-tree line sits with its own Locker line");
    }
    ok(!cfFor(opp.tree + opp.wa, "water_storage") && !cfFor(opp.tree + opp.wa, "healthcare_costs"),
      "conflict: items on issues with no opposing record carry no conflict line");
    ok(cfFor(rel.wa, "healthcare_costs") && /data-pdx-locker-conflict-on="healthcare"/.test(rel.wa) && cfFor(rel.tree, "healthcare_costs"),
      "conflict: an opposing record on a related issue flags the item, naming the related issue");
    ok(!cfFor(relAgree.tree + relAgree.wa, "healthcare_costs"),
      "conflict: no flag when a related issue's record agrees with the item");
    {
      const num = (h) => (h.match(/class="pdxwa-num-v">([^<]*)</) || [])[1];
      ok(num(opp.wa) === num(agree.wa), "conflict: the line never moves Word vs Action's figure");
    }
    ok((opp.tree.match(/data-pdx-locker-conflict="public_schools"/g) || []).length === 1,
      "conflict: All Issues by Topic prints the line once per Locker item");
  }

  // ── Strength: weak signals and topic mentions ──────────────────────────────
  const WEAK = toSpotlightEntry(raw("public_schools", "support",
    { confidence: 0.4, excerpt: "Weak excerpt on public_schools", link: "https://example.org/weak/public_schools" }));
  const MENTION = toSpotlightEntry(raw("healthcare_costs", "no clear position",
    { confidence: 0.3, excerpt: "Mention excerpt on healthcare_costs", link: "https://example.org/mention/healthcare_costs" }));
  const LOW = toSpotlightEntry(raw("public_schools", "oppose",
    { confidence: 0.2, excerpt: "Low excerpt on public_schools", link: "https://example.org/low/public_schools" }));
  const BARE = toSpotlightEntry(raw("public_schools", "no clear position",
    { confidence: 0, excerpt: "", link: "https://example.org/bare/public_schools" }));
  const bootWith = (list) => {
    const w = boot(true);
    w.PDXProfileLocker.onBody(JSON.parse(JSON.stringify({ items: { [PID]: list }, count: list.length })));
    return { w, v: views(w, PID) };
  };
  let strongOnly = null, mixed = null, wMixed = null, weakOnly = null;
  try {
    strongOnly = bootWith(BODY.items[PID]).v;
    const m = bootWith([...BODY.items[PID], WEAK, MENTION, LOW, BARE]); mixed = m.v; wMixed = m.w;
    weakOnly = bootWith([WEAK, MENTION, LOW]).v;
  } catch (e) {
    failures.push(`strength: the sandboxed profile failed to render weak / mention items — ${e && e.stack || e}`);
  }
  // The element carrying `attr` that holds `needle`: the nearest opening tag
  // with the attribute before the needle, up to its own close.
  const elOf = (h, attr, needle) => {
    const at = h.indexOf(needle);
    if (at === -1) return "";
    // Walk back over opening tags that carry `attr`; keep the first whose
    // balanced element actually contains the needle.
    let from = at;
    while (true) {
      const a = h.lastIndexOf(attr, from);
      if (a === -1) return "";
      const open = h.lastIndexOf("<", a);
      const tag = (h.slice(open + 1).match(/^(div|p)\b/) || [])[1];
      if (tag) {
        const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
        re.lastIndex = open + 1;
        let depth = 1, m, end = -1;
        while ((m = re.exec(h))) {
          depth += m[0][1] === "/" ? -1 : 1;
          if (!depth) { end = m.index + m[0].length; break; }
        }
        if (end > at) return h.slice(open, end);
      }
      from = open - 1;
      if (from < 0) return "";
    }
  };

  if (strongOnly && mixed && weakOnly && withItems) {
    // Strong-only is exactly the behaviour before this pass.
    for (const k of Object.keys(withItems)) {
      ok(strongOnly[k] === withItems[k], `strength: a profile with only strong items is unchanged in the ${k} view`);
    }
    ok(!/data-pdx-locker-strength|data-pdx-locker-mention|data-evd-locker-weak|Weak signal|Mentions this topic/.test(Object.values(strongOnly).join("")),
      "strength: strong-only items carry no weak badge or mention line");
    ok(!/Weak signal|Mentions this topic|data-evd-locker-weak/.test(Object.values(empty).join("")),
      "strength: a profile with no items shows no weak or mention markup");
    ok(wMixed.PDXProfileLocker.strengthOf(WEAK) === "weak" && wMixed.PDXProfileLocker.strengthOf(MENTION) === "mention" &&
       wMixed.PDXProfileLocker.strengthOf(LOW) === "mention" && wMixed.PDXProfileLocker.strengthOf(BODY.items[PID][0]) === "strong" &&
       wMixed.PDXProfileLocker.strengthOf(BARE) === null,
      "strength: ≥0.8 strong, 0.3–0.79 weak, <0.3 or no clear position → mention, nothing to show → dropped");

    // A 0.4 item: weak badge in all three places.
    // Jan 2027: the "weaker signals" block is no longer added to the profile's Evidence view.
    for (const [k, name] of [["tree", "All Issues by Topic"], ["wa", "Word vs Action"]]) {
      const el = elOf(mixed[k], 'data-pdx-locker-strength="weak"', "Weak excerpt on public_schools");
      ok(el && /Weak signal/.test(el), `strength: a 0.4 item shows with the Weak signal badge in ${name}`);
    }
    {
      const leafAt = mixed.tree.indexOf('data-pdxtree-issue="public_schools"');
      const at = mixed.tree.indexOf("Weak excerpt on public_schools");
      const next = mixed.tree.indexOf('data-pdxtree-issue="', leafAt + 1);
      ok(leafAt !== -1 && at > leafAt && (next === -1 || at < next), "strength: the weak line sits inside its own topic leaf");
    }

    // Mentions: "no clear position" and below-0.3 items.
    for (const [needle, what] of [["Mention excerpt on healthcare_costs", "a no-clear-position item"], ["Low excerpt on public_schools", "a 0.2 item"]]) {
      for (const [k, name] of [["tree", "All Issues by Topic"], ["wa", "Word vs Action"]]) {
        const el = elOf(mixed[k], 'data-pdx-locker-mention="1"', needle);
        ok(el && /Mentions this topic/.test(el) && /not a stance/.test(el),
          `strength: ${what} shows a "Mentions this topic" line in ${name}`);
        ok(el && !/Supports|Opposes|Weak signal/.test(el), `strength: ${what} is not presented as a stance in ${name}`);
        ok(/https:\/\/example\.org\/(mention|low)\//.test(el) && /Source: campaign page/.test(el),
          `strength: ${what}'s mention line carries its link and attribution in ${name}`);
      }
    }
    ok(!Object.values(mixed).join("").includes(MENTION.headline) && !Object.values(mixed).join("").includes(LOW.headline),
      "strength: a mention's generated headline (which names a direction) is never printed");
    ok(!/example\.org\/bare\//.test(Object.values(mixed).join("")), "strength: an item with no position and no excerpt shows nothing");

    // Weaker items never reach the evidence the rest of the profile reads.
    ok(mixed.stances === strongOnly.stances && mixed.sum === strongOnly.sum,
      "strength: weak and mention items do not change Key Issue Stances or the Evidence banner counts");
    ok(!/data-evd-locker-weakblock="1"|class="evd-card/.test(Object.values(mixed).join("")),
      "strength: neither Connected Evidence nor a weaker-signals section is printed");
    ok(!(wMixed.SPOTLIGHT_DATA[PID] || []).some((e) => /\/(weak|mention|low)\//.test(e.source.url)),
      "strength: weak and mention items are kept out of SPOTLIGHT_DATA");
    {
      const num = (h) => (h.match(/class="pdxwa-num-v">([^<]*)</) || [])[1];
      ok(num(mixed.wa) === num(strongOnly.wa), "strength: weak and mention items never move Word vs Action's figure");
    }
    ok(!/data-evd-locker-weakblock="1"/.test(Object.values(weakOnly).join("")),
      "strength: the weaker-signals block is no longer printed on the profile (Jan 2027)");
    ok(weakOnly.stances === empty.stances && weakOnly.sum === empty.sum,
      "strength: a profile with only weaker items keeps Key Issue Stances and the banner as before");
  }
}

// ── Report ───────────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(`✖ ${failures.length} failure(s), ${passed} passed\n`);
  for (const f of failures) console.error("  • " + f);
  process.exit(1);
}
console.log(`✓ ${passed} assertions passed — person.html: /p/* is its own document, the homepage stack stays off it`);
