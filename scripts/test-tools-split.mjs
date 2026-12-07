/* ═══════════════════════════════════════════════════════════════════════════
   test-tools-split.mjs — the three tools are no longer homepage-only
   ────────────────────────────────────────────────────────────────────────────
   Who Represents Me, the Promise Tracker (browse, alignment, the saved slate)
   and Submit Evidence used to be closed sections of index.html, because their
   scripts ran only there. Each now lives in a document that carries its own
   scripts:

       Who Represents Me   /reps              reps.html
       Politician Tracker  /tracker           tracker.html  (was the Promise Tracker)
       Alignment Tool      /align             align.html    (its own page, Dec 2026)
       Submit Evidence     /evidence#submit   evidence.html

   This suite pins:
     1. index.html no longer carries the tools, their sheet or their scripts,
        and it still answers every old way in (fragments, ?team=, openers).
     2. Each room carries its tool OPEN, with the scripts that drive it, and
        none of them needs the homepage document (no index-only markers).
     3. The copied blocks in tracker.html are byte-identical to index.html.
     4. Every entry point names the room: the ~2,500 district boards, the
        board generator, the shared shells, the nav, the destinations grid,
        the coach's guided path, PDXReturn and the slate share link.
     5. pdx-tools.js maps every id to its room and opens by navigation.
     6. netlify.toml serves both rooms; the sitemap lists them; the worker
        moved once for the changed precached '/'.
     7. No new wording from the banned list in what this pass added.
   ═══════════════════════════════════════════════════════════════════════════ */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

const INDEX = read("index.html");
const REPS = read("reps.html");
const TRACKER = read("tracker.html");
const EVIDENCE = read("evidence.html");
const TOOLS = read("pdx-tools.js");
const COACH = read("first-visit-coach.js");

// ── 1. The homepage no longer carries the tools ────────────────────────────
for (const id of ["who-represents-me", "compare-hub", "submit", "verify-overlay", "myteam-browse-panel", "alignment-panel", "myteam-import-banner", "chat-messages-container", "wrm-reps"]) {
  ok(!INDEX.includes(`id="${id}"`), `index: #${id} is still in the homepage document`);
}
ok(!/data-pdx-tool-surface=/.test(INDEX), "index: a closed tool surface is still in the homepage document");
ok(!INDEX.includes('src="/who-represents-me.js"'), "index: who-represents-me.js is still loaded by the homepage");
ok(!INDEX.includes("window.openMultiAIVerify = function"), "index: the claim-check logic is still inline in the homepage");
ok(INDEX.includes('src="/pdx-tools.js"'), "index: pdx-tools.js is not loaded, so pdxFindMyReps/pdxShowTool have no answer");
ok(!read("like-dislike.js").includes("function initChatSystem"), "like-dislike.js still carries the chat, which opens a Firestore listener on a page with no chat");

// The <head> forwarder: every old fragment and ?team= link lands in its room.
const head = INDEX.slice(0, INDEX.indexOf("<!-- ── Primary Meta"));
const FORWARD = {
  "who-represents-me": "/reps", "wrm-reps": "/reps", "wrm-locbar": "/reps",
  "compare-hub": "/tracker", "tracker": "/tracker",
  // The Alignment Tool is its own page (/align) and a shared slate's import
  // banner lives on the ballot (Dec 2026).
  "myteam-import-banner": "/ballot", "alignment-panel": "/align",
  "myteam-browse-panel": "/tracker#myteam-browse-panel",
  "submit": "/evidence#submit",
};
for (const [frag, to] of Object.entries(FORWARD)) ok(head.includes(`'${frag}': '${to}'`), `index head: #${frag} is not forwarded to ${to}`);

// Drive the forwarder in a sandbox: it must run before anything else parses.
function forwardOf(href) {
  const m = /<script>\s*\(function \(\) \{\s*var LANE = \{[\s\S]*?<\/script>/.exec(head);
  if (!m) return "NO-FORWARDER";
  const u = new URL(href, "https://politidex.fyi");
  let to = null;
  const ctx = { location: { hash: u.hash, search: u.search, replace: (x) => { to = x; } }, window: { addEventListener() {} } };
  vm.runInNewContext(m[0].replace(/^<script>|<\/script>$/g, ""), ctx);
  return to;
}
ok(forwardOf("/#who-represents-me") === "/reps", "forward: /#who-represents-me does not land on /reps");
ok(forwardOf("/#alignment-panel") === "/align", "forward: /#alignment-panel does not land on /align");
ok(forwardOf("/#submit") === "/evidence#submit", "forward: /#submit does not land on /evidence#submit");
ok(forwardOf("/?team=abc#my-politicians") === "/ballot?team=abc", "forward: a shared ?team= link does not reach the ballot with its token");
ok(forwardOf("/?p=lee#tracker") === "/tracker?p=lee", "forward: the query is not carried with a tool fragment");
ok(forwardOf("/#voter-hub") === "/ballot", "forward: an unrelated moved fragment changed (#voter-hub)");
ok(forwardOf("/#say-vs-do") === null, "forward: a fragment the homepage owns is being forwarded (#say-vs-do)");

// The in-page openers route through PDXTools now.
ok(/if \(TOOL_OF\[id\]\) return openTool\(id\);/.test(INDEX), "index: pdxOpenSurface() does not hand a tool id to openTool()");
ok(!/function showTool\(/.test(INDEX), "index: the old in-document showTool() survives");

// ── 2. Each room carries its tool, open, with its own scripts ──────────────
ok(/<section id="who-represents-me" data-pdx-tool-surface="who-represents-me" class="wrm"/.test(REPS), "reps: the band is not there, open");
ok(/<section id="compare-hub" data-pdx-tool-surface="compare-hub"/.test(TRACKER), "tracker: the tracker is not there, open");
ok(/<section id="submit" data-pdx-tool-surface="submit"/.test(EVIDENCE), "evidence: Submit Evidence is not there, open");
ok(EVIDENCE.includes('id="verify-overlay"'), "evidence: the claim-check sheet the section opens is missing");
for (const s of ["/voter-hub-location.js", "/who-represents-me.js", "/compare-hub.js", "/roster-keys.js", "/ballot-breakdown.js", "/race-sheet.js", "/archive-browse.js", "/pdx-tools.js", "/first-visit-coach.js", "/pa-ballot-2026.js", "/wa-ballot-2026.js"]) {
  ok(REPS.includes(`src="${s}"`), `reps: ${s} is not loaded`);
}
for (const s of ["/compare-hub.js", "/alignment-tool.js", "/ballot-breakdown.js", "/compare-table.js", "/profiles-full.js", "/voter-hub-location.js", "/share-links.js", "/pdx-lazy-data.js", "/first-visit-coach.js", "/pdx-tools.js"]) {
  ok(TRACKER.includes(`src="${s}"`), `tracker: ${s} is not loaded`);
}
ok(EVIDENCE.includes('src="/submit-evidence.js"'), "evidence: submit-evidence.js is not loaded");
const SUB = read("submit-evidence.js");
for (const fn of ["function switchChatTab", "function submitChatMessage", "function cancelChatReply", "window.openMultiAIVerify = function", "window.closeVerifyModal = function"]) {
  ok(SUB.includes(fn), `submit-evidence.js: ${fn} is missing`);
}
ok(REPS.includes("window.__PDX_REPS_DOC = true") && TRACKER.includes("window.__PDX_TRACKER_DOC = true"), "rooms: the document flags the coach reads are missing");
// None of the rooms leans on homepage-only machinery.
for (const [name, doc] of [["reps", REPS], ["tracker", TRACKER]]) {
  ok(!doc.includes('id="hero"') && !doc.includes('id="pdx-home-destinations"') && !doc.includes('id="pdx-door-work"'), `${name}: carries homepage markup`);
  ok(!/(src|href)="(?!\/|https?:|#|data:)[^"]+"/.test(doc), `${name}: a relative same-origin path breaks at the trailing-slash address`);
  ok(doc.includes('href="/reps"'), `${name}: the bar does not name /reps`);
  ok(doc.includes("seamPerson"), `${name}: a person tap has no seam, so it would paint into a modal host that is not there`);
}
ok(REPS.includes("sessionStorage.removeItem('pdx_finder_confirm')"), "reps: a finder confirm returned here is not spent, and would replay on the next homepage visit");

// ── 3. Every copied block in tracker.html is still byte-identical ──────────
{
  const re = /<!-- ══ COPIED VERBATIM FROM index\.html: ([^═]+?) ══ -->\n([\s\S]*?)(?=\n\s*<!-- ══ COPIED VERBATIM FROM index\.html:|\n\s*<script defer src="\/pdx-tools\.js">|\n  <link rel="stylesheet" href="\/shell-chrome\.css" \/>|\n\n  <style>\n    \/\* THE FIXED CHROME|\n  <script (?:defer )?(?:src|fetchpriority)|\n\n  <script src="\/person-link\.js">|\n\n  <!-- ══ THE TRACKER'S MODULES)/g;
  let m, n = 0;
  while ((m = re.exec(TRACKER))) {
    n++;
    ok(INDEX.includes(m[2]), `tracker: the copied block "${m[1].trim()}" has drifted from index.html`);
  }
  ok(n >= 14, `tracker: only ${n} copied blocks were found to check`);
}

// ── 4. Every entry point names the room ────────────────────────────────────
const boards = readdirSync(ROOT).filter((f) => /^district-.*\.html$/.test(f));
ok(boards.length > 2400, `boards: only ${boards.length} district boards found`);
let stale = 0, named = 0;
for (const f of boards) {
  const s = read(f);
  if (/href="\/#(who-represents-me|tracker|compare-hub|submit|alignment-panel)"/.test(s)) stale++;
  if (s.includes('href="/reps"')) named++;
}
ok(stale === 0, `boards: ${stale} district board(s) still send "Who Represents Me" through the homepage fragment`);
ok(named === boards.length, `boards: ${boards.length - named} district board(s) do not link /reps`);
ok(!read("scripts/district-board.template.html").includes("/#who-represents-me"), "boards: the template still links the homepage fragment");
ok(!/href="\/#who-represents-me"/.test(read("scripts/gen-district-boards.mjs")), "boards: the generator still writes the homepage fragment");
for (const f of readdirSync(ROOT).filter((f) => f.endsWith(".html") && !f.startsWith("district-"))) {
  ok(!/href="\/?#(who-represents-me|tracker|compare-hub|submit|alignment-panel|myteam-browse-panel)"/.test(read(f)), `${f}: still links a tool by a homepage fragment`);
}
// The homepage's own nav, mobile menu, footer and destinations grid.
ok((INDEX.match(/<a href="\/reps" title="Your seats/g) || []).length === 2, "index: the nav pill and mobile entry do not both name /reps");
ok(INDEX.includes('<a class="pdxdest" href="/reps"'), "index: the destinations grid does not name /reps");
ok((INDEX.match(/href="\/align"/g) || []).length >= 2, "index: the Alignment Tool nav entries do not name /align");
ok(!INDEX.includes('href="/tracker#alignment-panel"'), "index: a nav entry still sends the Alignment Tool to the tracker");
ok((INDEX.match(/href="\/evidence#submit"/g) || []).length >= 3, "index: the Submit entries do not name /evidence#submit");
// The coach's guided path.
ok(COACH.includes("var ALIGN_HREF = '/align';") && COACH.includes("href=\"' + ALIGN_HREF + '\""), "coach: the alignment step does not open /align");
ok(/if \(window\.__PDX_REPS_DOC\) return 'reps';/.test(COACH) && /if \(window\.__PDX_TRACKER_DOC\) return 'tracker';/.test(COACH), "coach: the path does not know the two rooms");
ok(/if \(pg === 'align'\) return st === 'align' \? 'end' : '';/.test(COACH) && /if \(window\.__PDX_ALIGN_DOC\) return 'align';/.test(COACH), "coach: the last step is not shown on /align");
ok(/step === 'see' && page\(\) !== 'reps'/.test(COACH), "coach: step 2 asked for off /reps does not go there");
// PDXReturn: a settled save on /find comes back to /reps.
for (const f of ["voter-hub-location.js", "pdx-return.js"]) {
  const s = read(f);
  ok(s.includes("var BAND = '/reps';") && s.includes("window.location.assign(BAND)"), `${f}: settled() does not return to /reps`);
}
// The slate share link.
// A slate is a ballot: links open /ballot, whose import banner reads the token.
ok(read("share-links.js").includes("origin() + '/ballot?team=' + encodeURIComponent(token)"), "share-links: a slate link is not a /ballot address");
ok(read("ballot-breakdown.js").includes("location.origin + '/ballot?team=' + token"), "ballot-breakdown: the slate link fallback is not a /ballot address");

// ── 5. pdx-tools.js ────────────────────────────────────────────────────────
{
  let assigned = null;
  const doc = { getElementById: () => null, readyState: "complete" };
  const win = { location: { assign: (x) => { assigned = x; }, hash: "" }, addEventListener() {} };
  const ctx = { window: win, document: doc, location: win.location, setTimeout() {} };
  vm.runInNewContext(TOOLS, ctx);
  const T = win.PDXTools;
  ok(T && typeof T.open === "function", "pdx-tools: PDXTools.open is missing");
  for (const [id, to] of Object.entries(FORWARD)) ok(T.href(id) === to, `pdx-tools: ${id} maps to ${T.href(id)}, not ${to}`);
  ok(T.open("#alignment-panel") === true && assigned === "/align", "pdx-tools: open() off the room does not navigate to it");
  assigned = null; win._hasUserLocation = true; win.pdxFindMyReps();
  ok(assigned === "/reps", "pdx-tools: pdxFindMyReps() with a location does not go to /reps");
  assigned = null; win._hasUserLocation = false; win.pdxFindMyReps();
  ok(assigned === "/find", "pdx-tools: pdxFindMyReps() with no location does not go to the finder, as who-represents-me.js does");
  ok(T.open("hero") === false, "pdx-tools: an id that is not a tool is claimed");
}

// ── 6. Routing, sitemap, worker ────────────────────────────────────────────
const TOML = read("netlify.toml");
for (const p of ["/reps", "/reps/", "/tracker", "/tracker/"]) {
  ok(TOML.includes(`from = "${p}"\n  to = "${p.replace(/\/$/, "")}.html"\n  status = 200`), `netlify.toml: ${p} is not served`);
}
const SITEMAP = read("sitemap.xml");
ok(SITEMAP.includes("https://politidex.fyi/tracker<"), "sitemap: /tracker is missing");
ok(!SITEMAP.includes("https://politidex.fyi/reps<"), "sitemap: /reps is advertised, but like /ballot and /me it is one reader's own seats");
const SW = read("sw.js");
const ver = Number((/const CACHE_VERSION = 'v(\d+)';/.exec(SW) || [])[1]);
ok(ver >= 624, `sw: CACHE_VERSION did not move for the changed precached '/' (v${ver})`);
ok(/const SHELL_ASSETS = \[\n  '\/',\n  '\/app\.css',\n  '\/css\/tailwind\.css',\n  '\/firebase-boot\.js'\n\];/.test(SW), "sw: the gateway precache list changed");
ok(existsSync(join(ROOT, "reps.html")) && existsSync(join(ROOT, "tracker.html")), "the two room documents are missing");

// ── 7. No new wording from the banned list in what this pass wrote ─────────
const BANNED = /\b(utah[- ]first|coming (later|soon)|equity|stocks?|shares?\b(?! my seats)|membership|investing|verification|residency)\b/i;
const fresh = [
  TOOLS,
  REPS.slice(0, REPS.indexOf('<section id="who-represents-me"')) + REPS.slice(REPS.indexOf("</main>")),
  TRACKER.slice(0, TRACKER.indexOf("<script>\n(function () {")).replace(/<!--[\s\S]*?-->/g, (c) => c),
];
for (const [i, s] of fresh.entries()) {
  const visible = s.replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
  const hit = BANNED.exec(i === 0 ? "" : visible);
  ok(!hit, `wording: new visible text uses "${hit && hit[0]}"`);
}

if (failures.length) {
  console.error(`\n✗ tools split: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ tools split: ${passed} checks passed`);
