#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Compass Mission 2: safe in-page ZIP, click & filter actions
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import http from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import * as inpage from "../netlify/lib/compass-inpage-actions.mjs";
import * as resolver from "../netlify/lib/compass-entity-resolver.mjs";
import * as core from "../netlify/lib/stance-guide-agent-core.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.error("  ✗ " + name + (detail !== undefined ? " — " + detail : "")); }
}
const J = (x) => JSON.stringify(x);

function loadOverlay() {
  const src = read("compass-overlay.js");
  const noop = () => {};
  const sandbox = {
    console, setTimeout, clearTimeout, URL, URLSearchParams, Event, Date, Math, JSON, Promise,
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    location: { href: "https://politidex.fyi/", origin: "https://politidex.fyi", pathname: "/", search: "", hash: "", assign: noop },
    navigator: { userAgent: "test" },
    document: {
      readyState: "loading",
      body: { appendChild: noop, classList: { add: noop, remove: noop, contains: () => false } },
      head: { appendChild: noop },
      documentElement: { classList: { add: noop, remove: noop } },
      querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
      createElement: () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, setAttribute: noop, appendChild: noop, addEventListener: noop }),
      createTextNode: (t) => ({ nodeValue: t }),
      addEventListener: noop,
    },
    addEventListener: noop, removeEventListener: noop,
    matchMedia: () => ({ matches: false, addEventListener: noop }),
  };
  sandbox.window = sandbox; sandbox.self = sandbox;
  vm.runInNewContext(src, sandbox, { filename: "compass-overlay.js" });
  return sandbox.PDXCompassOverlay;
}
const O = loadOverlay();
const KEYS = new Set(["healthcare"]);
const navOf = (t) => { const r = resolver.resolveCompassEntityNavigation(t); return r && r.stage_directions ? r.stage_directions : null; };

console.log("1. ZIP lookup → /find?zip=XXXXX (deterministic, strict 5 digits)");
for (const [t, zip] of [
  ["look up my reps for 84095", "84095"],
  ["find my districts in ZIP 90210", "90210"],
  ["check ZIP 84101 on reps", "84101"],
  ["look up 84095-1234", "84095"],
  ["who are my reps in 84095?", "84095"],
]) {
  const sd = navOf(t);
  check('"' + t + '" → /find?zip=' + zip + " + zip_lookup", sd && sd.navigate && sd.navigate.route === "/find?zip=" + zip && sd.action && sd.action.id === "zip_lookup" && sd.action.value === zip, J(sd));
  check('client nav does not swallow "' + t + '"', O.detectClientNavigationIntent(t) === null, J(O.detectClientNavigationIntent(t)));
}
for (const t of ["check zip 8410", "look up zip code 841015", "find my reps for zip 9021"]) {
  const r = resolver.resolveCompassEntityNavigation(t);
  // Who Reps Me handoff: an invalid ZIP no longer asks for a 5-digit ZIP in chat;
  // it opens Who Reps Me (/find) and points to the full street address lookup.
  const sdBad = r && r.stage_directions;
  check('invalid ZIP handed to Who Reps Me without asking for a 5-digit ZIP: "' + t + '"', r && sdBad && sdBad.navigate && sdBad.navigate.route === "/find" && !sdBad.action && r.entity_jump && r.entity_jump.status === "invalid" && !/5-digit ZIP/i.test(r.reply) && /full street address/.test(r.reply), J(r && { reply: r.reply, sd: r.stage_directions, ej: r.entity_jump }));
}
for (const t of ["what is my zip code", "where does Mike Lee stand on healthcare?", "take me to H.R. 8035"]) {
  const r = inpage.resolveCompassZipLookup(t);
  check('not a ZIP lookup: "' + t + '"', r === null, J(r));
}

console.log("2. 3+ politician compare → /tracker?compare=a,b,c[,d] (cap 4)");
for (const [t, route] of [
  ["compare Lee, Romney, and Curtis", "/tracker?compare=lee,mitt_romney,curtis"],
  ["compare Sanders, Warren, and Cruz", "/tracker?compare=sanders,warren,cruz"],
  ["compare Lee vs Romney vs Curtis", "/tracker?compare=lee,mitt_romney,curtis"],
  ["compare Lee, Romney, Curtis, Owens, and Sanders", "/tracker?compare=lee,mitt_romney,curtis,owens"],
  ["compare Lee and Romney", "/tracker?compare=lee,mitt_romney"],
]) {
  const sd = navOf(t);
  check('"' + t + '" → ' + route, sd && sd.navigate && sd.navigate.route === route, J(sd));
}
{
  const r = resolver.resolveCompassEntityNavigation("compare Lee, Romney, Curtis, Owens, and Sanders");
  check(">4 names → friendly cap notice", r && /up to 4/.test(r.reply) && r.entity_jump.capped === true, r && r.reply);
  check("compare-table.js really caps at 4", /return out\.slice\(0, 4\);/.test(read("compare-table.js")));
  check("non-person list is not a compare", resolver.resolveCompassMultiCompareNavigation("compare the bills, votes, and money") === "skip");
  const nf = resolver.resolveCompassEntityNavigation("compare Lee, Romney and Nobodyxyz");
  check("unknown name in 3+ compare → not_found, no navigation", nf && nf.stage_directions === null && nf.entity_jump.status === "not_found", J(nf && nf.entity_jump));
  check("verified 3-person compare route kept", resolver.verifyCompassDetailRoute("/tracker?compare=lee,mitt_romney,curtis") === "/tracker?compare=lee,mitt_romney,curtis");
}

console.log("3. /voice rooms, /ballot seats, District Voice seat boards");
for (const [t, route] of [
  ["open the open forum", "/voice?room=forum"],
  ["take me to evidence leads", "/voice?room=leads"],
  ["open usa voice", "/voice?room=usa"],
  ["show the people's proposals room", "/voice?room=proposals"],
  ["open /voice?room=national", "/voice?room=usa"],
  ["show the governor seat on my ballot", "/ballot?seat=governor"],
  ["open the state senate seat on my ballot", "/ballot?seat=statesenate"],
  ["open district voice room for ut-hd-16", "/district/ut-hd-16"],
]) {
  const sd = navOf(t);
  check('"' + t + '" → ' + route, sd && sd.navigate && sd.navigate.route === route, J(sd));
}
check('"take me to district voice" still → /voice', inpage.resolveCompassRoomNavigation("take me to district voice") === null);
check("talk-hub.js aliases all allowlisted", (() => {
  const src = read("talk-hub.js");
  const block = /var ALIAS = \{([\s\S]*?)\};/.exec(src)[1];
  const keys = Array.from(block.matchAll(/(?:^|[\s,{])'?([a-z-]+)'?\s*:/g)).map((m) => m[1]);
  return keys.length >= 15 && keys.every((k) => inpage.compassVoiceRoomRoute(k));
})());
check("ballot seat keys match ballot-workspace.js", (() => {
  const src = read("ballot-workspace.js");
  return Object.keys(inpage.COMPASS_BALLOT_SEATS).every((k) => src.includes("{ key: '" + k + "'"));
})());
check("unknown district board refused", (() => { const r = resolver.resolveCompassEntityNavigation("open district voice room for ut-hd-999"); return r && r.stage_directions === null; })());

console.log("4. Safe in-page filters / tabs / modes (deterministic)");
for (const [t, id, value] of [
  ["filter the tracker to republicans", "tracker_party", "R"],
  ["show only senators on the tracker", "tracker_office", "senator"],
  ["filter tracker by Utah", "tracker_state", "Utah"],
  ["reset the tracker filters", "tracker_reset", undefined],
  ["show enacted bills in the library", "library_phase", "enacted"],
  ["switch the library to explore", "library_mode", "library"],
  ["show immigration bills in the library", "library_topic", "immigration"],
  ["show senate bills in the library", "library_chamber", "senate"],
  ["rank everyone on alignment", "align_scope", "all"],
  ["sort the mandate by newest", "mandate_sort", "new"],
  ["show my saved items on join the people", "me_tab", "saved"],
  ["show before and after on sunlight", "sunlight_section", "sh-before-after"],
]) {
  const sd = navOf(t);
  check('"' + t + '" → action ' + id + (value !== undefined ? "=" + value : ""), sd && sd.action && sd.action.id === id && sd.action.value === value, J(sd));
}
check("save/confirm wording never becomes an action", inpage.resolveCompassInpageActionIntent("save my positions on join the people") === null && inpage.resolveCompassInpageActionIntent("confirm and save my stances") === null);

console.log("5. Allowlist validation (server + client parity) & security negatives");
const goodActions = [
  { id: "zip_lookup", value: "84095" }, { id: "tracker_party", value: "d" }, { id: "tracker_office", value: "senator" },
  { id: "tracker_status", value: "candidate" }, { id: "tracker_state", value: "ut" }, { id: "tracker_reset" },
  { id: "library_mode", value: "library" }, { id: "library_phase", value: "enacted" }, { id: "library_topic", value: "health" },
  { id: "library_chamber", value: "senate" }, { id: "library_status", value: "passed_house" }, { id: "align_scope", value: "all" },
  { id: "mandate_sort", value: "new" }, { id: "mandate_team" }, { id: "me_tab", value: "saved" }, { id: "sunlight_section", value: "sh-aim" },
];
for (const a of goodActions) {
  const s = inpage.validateCompassInpageAction(a), c = O.validateCompassInpageAction(a);
  check("allowlisted " + J(a) + " accepted identically on server & client", s && c && J(s) === J(c), J([s, c]));
}
const badActions = [
  { id: "confirm_save" }, { id: "me_confirm_save" }, { id: "save_stance" }, { id: "submit_form" }, { id: "delete_account" },
  { id: "click", selector: "#confirm-save" }, { id: "tracker_party", value: "R", selector: "button.save" },
  { id: "zip_lookup", value: "8409" }, { id: "zip_lookup", value: "840955" }, { id: "zip_lookup", value: "8409a" }, { id: "zip_lookup", value: "<script>" },
  { id: "tracker_party", value: "X" }, { id: "tracker_state", value: "Atlantis" }, { id: "library_topic", value: "javascript:alert(1)" },
  { id: "me_tab", value: "save" }, { id: "sunlight_section", value: "../x" }, { id: "library_mode", value: "https://evil.com" },
  { id: "__proto__" }, "document.querySelector('body')", ["zip_lookup"], null, 42,
];
for (const a of badActions) {
  const s = inpage.validateCompassInpageAction(a), c = O.validateCompassInpageAction(a);
  check("rejected on server & client: " + J(a), s === null && c === null, J([s, c]));
}
for (const [route, want] of [
  ["/find?zip=84095", "/find?zip=84095"], ["/find?zip=8409", null], ["/find?zip=84095&next=https://evil.com", null],
  ["/voice?room=forum", "/voice?room=forum"], ["/voice?room=open-forum", "/voice?room=forum"], ["/voice?room=evil", null],
  ["/ballot?seat=house", "/ballot?seat=house"], ["/ballot?seat=president", null],
  ["/me?tab=positions", "/me?tab=positions"], ["/me?tab=logout", null],
]) {
  const s = resolver.verifyCompassDetailRoute(route);
  const c = O.safeCompassNavHref(route);
  check("route " + route + " → " + want, s === want && c === (want || ""), J([s, c]));
}
for (const u of ["javascript:alert(1)", "https://evil.com/find?zip=84095", "//evil.com/voice?room=usa", "/find?zip=84095\"onload=alert(1)"]) {
  check("unsafe URL rejected by client: " + u, O.safeCompassNavHref(u) === "", O.safeCompassNavHref(u));
}
{
  const P = (sd) => core.parseModelTurnOutput(J({ reply: "ok", stage_directions: sd }), "u", KEYS);
  check("parseModelTurnOutput keeps allowlisted action", J(P({ action: { id: "mandate_sort", value: "new" } }).stage_directions) === J({ action: { id: "mandate_sort", page: "/mandate", value: "new" } }));
  check("parseModelTurnOutput strips Confirm & Save action", P({ action: { id: "confirm_save" } }).stage_directions === null);
  check("parseModelTurnOutput strips selector action", P({ action: { id: "tracker_party", value: "R", selector: "#x" } }).stage_directions === null);
  check("parseModelTurnOutput strips invalid ZIP route + action", P({ navigate: { route: "/find?zip=abc" }, action: { id: "zip_lookup", value: "abc" } }).stage_directions === null);
  check("parseModelTurnOutput strips XSS action value", P({ action: { id: "library_topic", value: "<img src=x onerror=alert(1)>" } }).stage_directions === null);
  const prompt = core.buildThinkingSystemPrompt(["healthcare"]);
  check("prompt lists safe in-page actions", prompt.includes("SAFE IN-PAGE ACTIONS"));
  check("prompt states never clicks Confirm & Save", /NEVER clicks "Confirm & Save"/.test(prompt));
}

console.log("6. data-compass-action hooks exist on the real pages");
for (const [file, hook] of [
  ["find.html", 'data-compass-action="zip_lookup"'],
  ["tracker.html", 'data-compass-action="tracker_office"'], ["tracker.html", 'data-compass-action="tracker_status"'],
  ["tracker.html", 'data-compass-action="tracker_party"'], ["tracker.html", 'data-compass-action="tracker_state"'],
  ["tracker.html", 'data-compass-action="tracker_reset"'],
  ["digital-library.js", 'data-compass-action="library_mode:'], ["digital-library.js", 'data-compass-action="library_phase:'],
  ["digital-library.js", 'data-compass-action="library_topic:'], ["digital-library.js", 'data-compass-action="library_chamber"'],
  ["digital-library.js", 'data-compass-action="library_status"'],
  ["align-page.js", 'data-compass-action="align_scope:'], ["mandate.html", 'data-compass-action="mandate_sort:top"'],
  ["mandate.html", 'data-compass-action="mandate_sort:new"'], ["mandate.html", 'data-compass-action="mandate_team"'],
  ["me-desk.js", 'data-compass-action="me_tab"'], ["sunlight.html", 'data-compass-action="sunlight_section"'],
]) check(file + " has " + hook, read(file).includes(hook));
check("overlay never evaluates strings (no eval / new Function)", !/\beval\(|new Function\(/.test(read("compass-overlay.js").slice(read("compass-overlay.js").indexOf("Mission 2: safe in-page"), read("compass-overlay.js").indexOf("function resumeCompassInpageAction"))));

console.log("7. 0-model-call deterministic paths");
{
  let calls = 0;
  const fake = async () => { calls++; return J({ reply: "Fallback" }); };
  for (const [t, want] of [
    ["look up my reps for 84095", "/find?zip=84095"],
    ["compare Lee, Romney, and Curtis", "/tracker?compare=lee,mitt_romney,curtis"],
    ["open the open forum", "/voice?room=forum"],
    ["filter the tracker to democrats", "/tracker"],
  ]) {
    const before = calls;
    const r = await core.handleAgentRequest({ message: t }, { issueKeys: ["healthcare"], callThinkingModel: fake });
    check('handleAgentRequest("' + t + '") → ' + want + " with 0 model calls", calls === before && r.stage_directions && r.stage_directions.navigate.route === want && r.saved === false, J(r && r.stage_directions));
  }
}

// ── 8. Browser: real pages, real controls ───────────────────────────────────
console.log("8. Browser execution on the real pages");
let chromium = null;
for (const p of ["playwright-core", "/tmp/pw/node_modules/playwright-core", "playwright"]) {
  try { chromium = require(p).chromium; break; } catch {}
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => fs.existsSync(p));
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".mp3": "audio/mpeg" };
const REWRITE = { "/find": "/find.html", "/tracker": "/tracker.html", "/library": "/library.html", "/align": "/align.html", "/mandate": "/mandate.html", "/me": "/me.html", "/sunlight": "/sunlight.html", "/voice": "/voice.html", "/ballot": "/ballot.html", "/reps": "/reps.html" };
const srv = await new Promise((resolve) => {
  const s = http.createServer((rq, rs) => {
    let p = decodeURIComponent((rq.url || "/").split("?")[0]);
    if (p === "/") p = "/index.html";
    if (REWRITE[p]) p = REWRITE[p];
    let f = path.join(ROOT, p);
    if (p.startsWith("/p/")) f = path.join(ROOT, "person.html");
    else if (!fs.existsSync(f) && fs.existsSync(f + ".html")) f = f + ".html";
    if (p.startsWith("/api/") || p.startsWith("/.netlify/")) { rs.writeHead(404); rs.end("{}"); return; }
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rs.writeHead(404); rs.end("nope"); return; }
    rs.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(rs);
  });
  s.listen(0, "127.0.0.1", () => resolve(s));
});
const base = "http://127.0.0.1:" + srv.address().port;

if (!chromium || !exe) {
  check("browser checks available (playwright-core + Chrome)", false);
} else {
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route(/https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  const open = async (p) => {
    const pg = await ctx.newPage();
    pg.on("pageerror", () => {});
    await pg.goto(base + p, { waitUntil: "domcontentloaded" });
    await pg.waitForFunction(() => window.PDXCompassOverlay && typeof window.PDXCompassOverlay.runCompassInpageAction === "function", null, { timeout: 20000 });
    return pg;
  };
  const run = (pg, action) => pg.evaluate((a) => window.PDXCompassOverlay.runCompassInpageAction(a), action);
  const stage = (pg, dirs) => pg.evaluate((d) => window.PDXCompassOverlay.executeStageDirections(d), dirs);

  // /find ZIP lookup in place
  {
    const pg = await open("/find");
    await pg.evaluate(() => { window.__zipCalls = 0; const orig = window.pdxMapSearchAddress; window.pdxMapSearchAddress = function () { window.__zipCalls++; return orig && orig.apply(this, arguments); }; });
    await pg.waitForSelector("#pdx-map-search-input", { timeout: 15000 }).catch(() => {});
    await stage(pg, { action: { id: "zip_lookup", page: "/find", value: "84095" } });
    await pg.waitForFunction(() => { const i = document.getElementById("pdx-map-search-input"); return i && i.value === "84095" && window.__zipCalls >= 1; }, null, { timeout: 10000 }).catch(() => {});
    await pg.waitForTimeout(300);
    const st = await pg.evaluate(() => ({ v: (document.getElementById("pdx-map-search-input") || {}).value, calls: window.__zipCalls, path: location.pathname }));
    check("/find: zip_lookup fills #pdx-map-search-input with 84095", st.v === "84095", J(st));
    check("/find: zip_lookup triggers pdxMapSearchAddress()", st.calls >= 1, J(st));
    check("/find: zip_lookup stays on /find (no reload)", /\/find/.test(st.path));
    const bad = await run(pg, { id: "zip_lookup", value: "8409" });
    check("/find: invalid ZIP action refused", bad === false);
    await pg.close();
  }
  // /find?zip= from URL (cross-page arrival)
  {
    const pg = await open("/find?zip=90210");
    await pg.waitForFunction(() => { const i = document.getElementById("pdx-map-search-input"); return i && i.value === "90210"; }, null, { timeout: 15000 }).catch(() => {});
    const v = await pg.evaluate(() => (document.getElementById("pdx-map-search-input") || {}).value);
    check("/find?zip=90210 arrival fills the ZIP box (zipFromQuery)", v === "90210", v);
    await pg.close();
  }
  // /tracker filters + 3-person compare
  {
    const pg = await open("/tracker");
    await pg.waitForSelector("#myteam-browse-party", { timeout: 20000 }).catch(() => {});
    await pg.waitForTimeout(1500);
    check("/tracker: party filter → D", (await run(pg, { id: "tracker_party", value: "D" })) === true && (await pg.evaluate(() => document.getElementById("myteam-browse-party").value)) === "D");
    check("/tracker: office filter → senator", (await run(pg, { id: "tracker_office", value: "senator" })) === true && (await pg.evaluate(() => document.getElementById("myteam-browse-office").value)) === "senator");
    check("/tracker: status filter → candidate", (await run(pg, { id: "tracker_status", value: "candidate" })) === true && (await pg.evaluate(() => document.getElementById("myteam-browse-status").value)) === "candidate");
    await pg.waitForFunction(() => { const s = document.getElementById("myteam-browse-state"); return s && Array.from(s.options).some((o) => o.value === "Utah"); }, null, { timeout: 20000 }).catch(() => {});
    check("/tracker: state filter → Utah", (await run(pg, { id: "tracker_state", value: "Utah" })) === true && (await pg.evaluate(() => document.getElementById("myteam-browse-state").value)) === "Utah");
    check("/tracker: reset clears filters", (await run(pg, { id: "tracker_reset" })) === true && (await pg.evaluate(() => document.getElementById("myteam-browse-party").value === "" && document.getElementById("myteam-browse-state").value === "")));
    check("/tracker: unknown party refused", (await run(pg, { id: "tracker_party", value: "Z" })) === false);
    await pg.close();

    const pc = await open("/tracker?compare=lee,mitt_romney,curtis");
    await pc.waitForFunction(() => (window._cmpSelected && window._cmpSelected.size >= 3), null, { timeout: 25000 }).catch(() => {});
    const sel = await pc.evaluate(() => Array.from(window._cmpSelected || []));
    check("/tracker?compare=lee,mitt_romney,curtis selects all 3", ["lee", "mitt_romney", "curtis"].every((p) => sel.includes(p)), J(sel));
    await pc.close();
  }
  // /library
  {
    const pg = await open("/library");
    await pg.waitForSelector('#dlib-modes [data-mode="library"]', { timeout: 20000 }).catch(() => {});
    await pg.waitForTimeout(1500);
    check("/library: mode → library (Explore)", (await run(pg, { id: "library_mode", value: "library" })) === true && (await pg.evaluate(() => document.querySelector('#dlib-modes [data-mode="library"]').getAttribute("aria-selected"))) === "true");
    check("/library: mode → legislation", (await run(pg, { id: "library_mode", value: "legislation" })) === true && (await pg.evaluate(() => document.querySelector('#dlib-modes [data-mode="legislation"]').getAttribute("aria-selected"))) === "true");
    await pg.waitForSelector('#dlib-bill-facets [data-jump="enacted"]', { timeout: 25000 }).catch(() => {});
    const ph = await run(pg, { id: "library_phase", value: "enacted" });
    await pg.waitForTimeout(500);
    check("/library: phase → enacted", ph === true && (await pg.evaluate(() => { const b = document.querySelector('#dlib-bill-facets [data-jump="enacted"]'); return b && b.getAttribute("aria-pressed") === "true"; })));
    const tp = await run(pg, { id: "library_topic", value: "immigration" });
    await pg.waitForTimeout(500);
    check("/library: topic → immigration", tp === true && (await pg.evaluate(() => { const b = document.querySelector('#dlib-bill-facets [data-topic="immigration"]'); return b && b.classList.contains("is-on"); })));
    const ch = await run(pg, { id: "library_chamber", value: "senate" });
    check("/library: chamber → senate", ch === true && (await pg.evaluate(() => { const s = document.querySelector('#dlib-bill-facets select[data-bf="chamber"]'); return s && s.value === "senate"; })));
    await pg.close();
  }
  // /align
  {
    const pg = await open("/align");
    await pg.waitForSelector('#ap-scope [data-compass-action="align_scope:all"]', { timeout: 20000 }).catch(() => {});
    const ok = await run(pg, { id: "align_scope", value: "all" });
    await pg.waitForTimeout(400);
    // The scope buttons only paint once the visitor has stances; without them the
    // page setter still runs (returns true) and there is no button to inspect.
    const alignOk = await pg.evaluate(() => { const b = document.querySelector('#ap-scope [data-compass-action="align_scope:all"]'); return !b || b.getAttribute("aria-pressed") === "true"; });
    check("/align: scope → all", ok === true && alignOk);
    await pg.close();
  }
  // /mandate
  {
    const pg = await open("/mandate");
    await pg.waitForSelector('.pp-sort-btn[data-sort="new"]', { timeout: 20000 }).catch(() => {});
    const ok = await run(pg, { id: "mandate_sort", value: "new" });
    await pg.waitForTimeout(400);
    check("/mandate: sort → newest", ok === true && (await pg.evaluate(() => document.querySelector('.pp-sort-btn[data-sort="new"]').classList.contains("is-active"))));
    await pg.close();
  }
  // /sunlight
  {
    const pg = await open("/sunlight");
    const ok = await run(pg, { id: "sunlight_section", value: "sh-before-after" });
    check("/sunlight: chapter → sh-before-after (scroll only)", ok === true);
    check("/sunlight: unknown chapter refused", (await run(pg, { id: "sunlight_section", value: "sh-evil" })) === false);
    await pg.close();
  }
  // /me — safe section jumps only, never save/confirm
  {
    const pg = await open("/me");
    await pg.waitForTimeout(2500);
    await pg.evaluate(() => {
      window.__unsafeClicks = [];
      document.addEventListener("click", (e) => {
        const el = e.target && e.target.closest && e.target.closest("button, a, input");
        if (!el) return;
        const blob = [el.textContent || "", el.id || "", el.getAttribute("aria-label") || ""].join(" ");
        if (/save|confirm|submit|delete|sign out|log out/i.test(blob)) window.__unsafeClicks.push(blob.trim().slice(0, 60));
      }, true);
      window.__submits = 0;
      document.addEventListener("submit", () => { window.__submits++; }, true);
    });
    for (const tab of ["saved", "ballot", "stars", "positions"]) {
      const ok = await run(pg, { id: "me_tab", value: tab });
      await pg.waitForTimeout(300);
      check("/me: section jump → " + tab, ok === true);
    }
    for (const a of [{ id: "confirm_save" }, { id: "me_save" }, { id: "me_tab", value: "confirm" }, { id: "click", selector: "button" }]) {
      check("/me: unsafe action refused " + J(a), (await run(pg, a)) === false);
    }
    await stage(pg, { action: { id: "confirm_save" } });
    await pg.waitForTimeout(300);
    const unsafe = await pg.evaluate(() => ({ clicks: window.__unsafeClicks, submits: window.__submits }));
    check("/me: Compass never clicked a save/confirm/submit/delete control", unsafe.clicks.length === 0 && unsafe.submits === 0, J(unsafe));
    await pg.close();
  }
  // /voice rooms
  {
    const pg = await open("/voice?room=forum");
    await pg.waitForTimeout(2500);
    const talk = await pg.evaluate(() => document.documentElement.getAttribute("data-pdx-talk"));
    check("/voice?room=forum opens the Open Forum room", talk === "forum", talk);
    await pg.close();
    const pu = await open("/voice?room=usa");
    await pu.waitForTimeout(1500);
    check("/voice?room=usa opens USA Voice", (await pu.evaluate(() => document.documentElement.getAttribute("data-pdx-talk"))) === "usa");
    await pu.close();
  }
  // Cross-page handoff: from / about → tracker filter via sessionStorage
  {
    const pg = await open("/about");
    await pg.evaluate(() => window.PDXCompassOverlay.executeStageDirections({ navigate: { route: "/tracker", label: "Politician Tracker" }, action: { id: "tracker_party", page: "/tracker", value: "R" } }));
    await pg.waitForTimeout(200);
    const stored = await pg.evaluate(() => sessionStorage.getItem("pdx_compass_inpage_action_v1"));
    check("cross-page: handoff stored in sessionStorage before navigating", !!stored && /tracker_party/.test(stored), stored);
    await pg.waitForURL(/\/tracker/, { timeout: 20000 }).catch(() => {});
    await pg.waitForFunction(() => { const s = document.getElementById("myteam-browse-party"); return s && s.value === "R"; }, null, { timeout: 25000 }).catch(() => {});
    const st = await pg.evaluate(() => ({ path: location.pathname, party: (document.getElementById("myteam-browse-party") || {}).value, left: sessionStorage.getItem("pdx_compass_inpage_action_v1") }));
    check("cross-page: /tracker runs handed-off party=R on load", /tracker/.test(st.path) && st.party === "R", J(st));
    check("cross-page: handoff consumed once", st.left === null, J(st));
    await pg.close();
  }
  // Cross-page handoff to /find ZIP
  {
    const pg = await open("/about");
    await pg.evaluate(() => window.PDXCompassOverlay.executeStageDirections({ navigate: { route: "/find?zip=84101", label: "Find" }, action: { id: "zip_lookup", page: "/find", value: "84101" } }));
    await pg.waitForURL(/\/find\?zip=84101/, { timeout: 20000 }).catch(() => {});
    await pg.waitForFunction(() => { const i = document.getElementById("pdx-map-search-input"); return i && i.value === "84101"; }, null, { timeout: 15000 }).catch(() => {});
    const st = await pg.evaluate(() => ({ url: location.pathname + location.search, v: (document.getElementById("pdx-map-search-input") || {}).value }));
    check("cross-page: ZIP lookup lands on /find?zip=84101 and fills the box", /\/find\?zip=84101/.test(st.url) && st.v === "84101", J(st));
    await pg.close();
  }
  // Tampered handoff is ignored
  {
    const pg = await open("/about");
    await pg.evaluate(() => sessionStorage.setItem("pdx_compass_inpage_action_v1", JSON.stringify({ action: { id: "confirm_save" }, at: Date.now() })));
    const t = await open("/me");
    await t.waitForTimeout(1500);
    check("tampered handoff (confirm_save) ignored on /me", (await t.evaluate(() => sessionStorage.getItem("pdx_compass_inpage_action_v1"))) === null);
    await t.close();
    await pg.close();
  }
  await browser.close();
}
srv.close();

console.log("\nSUMMARY: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
