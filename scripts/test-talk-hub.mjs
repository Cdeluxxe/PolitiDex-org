#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-talk-hub.mjs — THE TALK HUB ON /voice (talk-hub.js)
// ─────────────────────────────────────────────────────────────────────────────
// /voice is one hub with five rooms: My District (the hallway, default), USA
// Voice, Open Forum, Evidence Leads and Proposals. This suite pins:
//   1 · the tab strip: five real links, in order, district current by default
//   2 · the lazy loader: talk-hub.js is NOT a <script src> (voice.html's request
//       budget), and the inline room table equals talk-hub.js's
//   3 · addresses: ?room= and the legacy fragments pick the right tab
//   4 · each room keeps its own words — leads unverified and outside the
//       Locker, the forum unverified, proposals momentum-only
//   5 · nothing new: no endpoint, no route, no function, no storage
//   6 · /community and /usa still serve their boards as pages
//   7 · the menu's one Talk door and the lead link; community-link.js → hub
//   8 · the worker moved, with an entry
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  ✗ " + m); } };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log("── " + t);
const stripComments = (s) => s.replace(/<!--[\s\S]*?-->/g, " ");
const stripJsComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");

const VOICE = R("voice.html");
const VB = stripComments(VOICE);
const HUB = R("talk-hub.js");
const HUB_CODE = stripJsComments(HUB);

// A tiny window for evaluating the modules without a DOM.
function sandbox(search = "", hash = "") {
  const store = {};
  const w = {
    location: { search, hash, pathname: "/voice", assign() {}, replace() {} },
    sessionStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    document: { querySelector: () => null, getElementById: () => null, readyState: "complete", addEventListener() {}, documentElement: { setAttribute() {} } },
    addEventListener() {}, history: { replaceState() {} },
    fetch: () => Promise.reject(new Error("no network in the suite")),
    setTimeout, clearTimeout, Promise, encodeURIComponent, decodeURIComponent, JSON, RegExp, Object, String,
  };
  w.window = w;
  return w;
}
function load(file, w) { vm.runInNewContext(R(file), w, { filename: file }); return w; }

// ─────────────────────────────────────────────────────────────────────────────
section("1 · the tab strip");
const strip = (VB.match(/<ul[^>]*data-pdx-talk-tabs="1"[\s\S]*?<\/ul>/) || [""])[0];
ok(!!strip, "voice.html carries the Talk tab strip");
const tabs = [...strip.matchAll(/<a href="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
  href: m[1], attrs: m[2], room: (/data-pdx-room="([a-z]+)"/.exec(m[2]) || [])[1], label: m[3].replace(/<[^>]*>/g, "").replace(/[^\w\s'’]/g, "").trim(),
}));
eq(tabs.map((t) => t.room).join(","), "district,usa,forum,leads,proposals", "five rooms, in the owner's order");
eq(tabs.map((t) => t.label).join("|"), "My District|USA Voice|Open Forum|Evidence Leads|Proposals", "the tab labels (USA Voice keeps its name)");
eq(tabs.map((t) => t.href).join(" "), "/voice /usa /community#open-forum /community#community-exchange /mandate#peoples-proposals",
  "every tab is a real link to its room's own page (no-JS and modified clicks still work)");
ok(/aria-current="page"/.test(tabs[0].attrs) && tabs.slice(1).every((t) => !/aria-current/.test(t.attrs)), "My District is the current tab in the markup");
ok(/data-pdx-board-switcher="1"/.test(strip), "the strip is still the board switcher the USA Voice suite reads");
ok(/<section id="pdx-talk-district" data-pdx-room-panel="district"/.test(VB), "the hallway is the district panel");
const dist = VB.slice(VB.indexOf('id="pdx-talk-district"'), VB.indexOf('id="pdx-talk-panels"'));
ok(dist.includes('id="pdx-voice-standing"') && dist.includes('id="pdx-voice-seats"'), "the hallway's standing and seat hosts sit inside the district panel");
ok(/<div id="pdx-talk-panels"><\/div>/.test(VB), "the other rooms' host is empty in the markup");
eq((VB.match(/<h1/g) || []).length, 1, "one h1 on the document");
ok(/<title>Talk &middot;[^<]*District Voice[^<]*USA Voice/.test(VOICE), "the /voice title names Talk, District Voice and USA Voice");
ok(/<meta name="description" content="Talk —[^"]*District Voice[^"]*USA Voice[^"]*Open Forum[^"]*Evidence Leads/.test(VOICE), "the description names the rooms");
ok(/only verified residents of a seat get a voice that counts/.test(VOICE), "the description keeps the residency rule");
ok(/<link rel="canonical" href="https:\/\/politidex.fyi\/voice" \/>/.test(VOICE), "the canonical is still /voice");
ok(/\.pdxth-tabs \{[^}]*flex-wrap: wrap/.test(VOICE), "the strip wraps instead of scrolling sideways");

// ─────────────────────────────────────────────────────────────────────────────
section("2 · the lazy loader and the request budget");
ok(!/<script[^>]*src="\/talk-hub\.js"/.test(VB), "talk-hub.js is not a <script src> on /voice (the 13-request ceiling stands)");
const inline = (VB.match(/<script>\(function\(\)\{var d=document,A=[\s\S]*?<\/script>/) || [""])[0];
ok(inline.includes("s.src='/talk-hub.js'") && inline.includes("s.async=true"), "the inline loader appends /talk-hub.js, async");
ok(inline.includes("window.__pdxTalkReady=true"), "the loader records DOMContentLoaded for the hub");
ok(VB.indexOf(inline) > VB.indexOf('id="pdx-talk-panels"'), "the loader runs after the panels it hides are parsed");
const inlineCtx = sandbox();
const A = vm.runInNewContext("(" + (/A=(\{[^}]*\})/.exec(inline) || [, "{}"])[1] + ")", inlineCtx);
const H = vm.runInNewContext("(" + (/H=(\{[^}]*\})/.exec(inline) || [, "{}"])[1] + ")", inlineCtx);
const w0 = load("talk-hub.js", sandbox());
const T = w0.PDXTalkHub;
ok(!!T, "talk-hub.js publishes PDXTalkHub");
const nonDistrict = Object.fromEntries(Object.entries(T.ALIAS).filter(([, v]) => v !== "district"));
eq(JSON.stringify(Object.entries(A).sort()), JSON.stringify(Object.entries(nonDistrict).sort()), "the inline room table equals talk-hub.js's (non-district) aliases");
eq(JSON.stringify(Object.entries(H).sort()), JSON.stringify(Object.entries(T.HASH).sort()), "the inline fragment table equals talk-hub.js's");
eq(T.ROOMS.join(","), "district,usa,forum,leads,proposals", "talk-hub.js's rooms");

// ─────────────────────────────────────────────────────────────────────────────
section("3 · addresses pick the room");
const cases = [
  ["", "", "district"], ["?room=usa", "", "usa"], ["?room=forum", "", "forum"], ["?room=leads", "", "leads"],
  ["?room=proposals", "", "proposals"], ["?room=USA", "", "usa"], ["?room=exchange&issue=x", "", "leads"],
  ["?topic=money", "#open-forum", "forum"], ["", "#community-exchange", "leads"], ["", "#peoples-proposals", "proposals"],
  ["?room=nonsense", "", "district"], ["?room=forum", "#community-exchange", "forum"], ["?issue=x", "", "district"],
];
for (const [s, h, want] of cases) eq(T.roomFrom(s, h), want, `roomFrom(${JSON.stringify(s)}, ${JSON.stringify(h)})`);
eq(T.hrefFor("district"), "/voice", "the hallway's address is bare /voice");
eq(T.hrefFor("leads", "&issue=x"), "/voice?room=leads&issue=x", "a room's address is a ?room= address");

// ─────────────────────────────────────────────────────────────────────────────
section("4 · each room keeps its own words");
const C = T.COPY;
ok(/unverified/i.test(C.leads.gate) && /Not part of the curated Evidence Locker/.test(C.leads.gate), "Evidence Leads: community submitted, unverified, not the Locker");
ok(/moderator reviews every lead/.test(C.leads.gate), "Evidence Leads: a moderator reviews before anything is added");
ok(/unverified/i.test(C.forum.gate) && /Nothing here enters the Evidence Locker/.test(C.forum.gate), "Open Forum: unverified, never enters the Locker");
ok(/^Momentum, not evidence/.test(C.proposals.gate) && /feed no score/.test(C.proposals.gate), "Proposals: momentum-only wording");
ok(C.proposals.gate === "Momentum, not evidence: support counts show how many people asked for a reform to be tracked. They are not part of any record and feed no score.",
  "Proposals: the same sentence mandate.html prints");
ok(R("mandate.html").includes(C.proposals.gate), "…which mandate.html still prints verbatim");
ok(/Didit check of a U\.S\. government ID/.test(C.usa.gate), "USA Voice: the U.S. ID rule, as /usa says it");
const allCopy = JSON.stringify(C) + strip;
ok(!/\b(equity|equities|shares?|shareholders?|stake|dividends?|dues)\b/i.test(allCopy), "no equity language in the hub's copy");
ok(!/utah/i.test(allCopy) && !/utah/i.test(HUB_CODE), "no state is named by the hub");
ok(!/\bverified (lead|evidence)\b/i.test(allCopy), "no tab calls a lead verified");

// ─────────────────────────────────────────────────────────────────────────────
section("5 · nothing new");
ok(!/\/api\//.test(HUB_CODE), "talk-hub.js calls no endpoint — each room's own module does");
eq((HUB_CODE.match(/fetch\(/g) || []).length, 1, "talk-hub.js makes one fetch");
ok(/fetch\('\/community'/.test(HUB_CODE), "…and it is the /community document, for the two boards' markup");
ok(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(HUB_CODE), "talk-hub.js stores nothing");
ok(!/canPost\s*=|canVote\s*=|isModerator/.test(HUB_CODE), "talk-hub.js decides no gate");
for (const src of ["/usa-voice.js", "/community-forum.js", "/community-exchange.js"]) ok(HUB.includes(`'${src}'`), `talk-hub.js mounts the room's own module ${src}`);
ok(HUB.includes("'/usa-voice.css'") && HUB.includes("'/community-room.css'"), "talk-hub.js links each room's own sheet");
ok(HUB.includes("PDXUsaVoice.mount"), "USA Voice is mounted through PDXUsaVoice.mount");
const TOML = R("netlify.toml");
ok(!/from = "\/talk/.test(TOML) && !/from = "\/voice\/\*/.test(TOML), "no new route (no /talk, no /voice splat)");
ok(!readdirSync(join(ROOT, "netlify/functions")).some((f) => /talk|hub/i.test(f)), "no new function");
ok(!readdirSync(join(ROOT, "netlify/database/migrations")).some((f) => /talk/i.test(f)), "no new migration");

// ─────────────────────────────────────────────────────────────────────────────
section("6 · /community and /usa still serve their boards");
const COMM = R("community.html");
ok(/<section id="open-forum">/.test(COMM) && /<section id="community-exchange">/.test(COMM), "community.html still holds both sections the hub lifts");
ok(/id="fbd-list"/.test(COMM) && /id="cee-list"/.test(COMM), "…with the lists their controllers fill");
ok(/<script defer src="\/community-exchange\.js"><\/script>/.test(COMM) && /<script defer src="\/community-forum\.js"><\/script>/.test(COMM), "/community still loads both controllers");
ok(/from = "\/community"\n\s*to = "\/community.html"/.test(TOML), "/community still rewrites to community.html");
ok(/from = "\/usa"\n\s*to = "\/usa.html"/.test(TOML), "/usa still rewrites to usa.html");
const USA = R("usa.html");
ok(/<link rel="stylesheet" href="\/usa-voice.css" \/>/.test(USA), "usa.html links usa-voice.css");
ok(!/\.pdxus-[a-z]/.test((USA.match(/<style>[\s\S]*?<\/style>/) || [""])[0]), "usa.html's own <style> no longer carries board rules");
const UCSS = R("usa-voice.css").replace(/\/\*[\s\S]*?\*\//g, "");
const sels = [...UCSS.matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((m) => m[2].trim()).filter(Boolean);
ok(sels.length > 25 && sels.every((s) => s.split(",").every((p) => /^\.pdxus-/.test(p.trim()))), "usa-voice.css holds only .pdxus-* rules");
ok(/usa\?residency=returned/.test(R("netlify/functions/residency-verify.mts")), "the Didit return still lands on /usa (unchanged)");

// ─────────────────────────────────────────────────────────────────────────────
section("7 · the menu and the community callers");
const INDEX = R("index.html");
const dAt = INDEX.indexOf('<div class="mnav-section mnav-section--community">');
const drawer = dAt >= 0 ? INDEX.slice(dAt, INDEX.indexOf('<div class="mnav-section mnav-section--submit">', dAt)) : "";
ok(/<a href="\/voice" data-pdx-talk-door="1"/.test(drawer) && /💬 Talk/.test(drawer), "the drawer's Community section is one Talk door to /voice");
ok(/<a href="\/voice\?room=leads" data-pdx-talk-lead="1"[^>]*>🔎 Submit evidence lead<\/a>/.test(drawer), "…plus the small Submit evidence lead link");
ok(!/mnav-tile/.test(drawer), "…and no Community tiles");
ok(!/href="\/community#open-forum"/.test(INDEX), "no control on the front page jumps to /community#open-forum");
ok(!/>(?:🤝 )?Community Exchange</.test(INDEX.replace(/<!--[\s\S]*?-->/g, "")), "the Community Exchange tile is gone from the front page");
const ddAt = INDEX.indexOf('aria-label="Community menu">');
const dd = ddAt >= 0 ? INDEX.slice(ddAt, INDEX.indexOf("Donate", ddAt)) : "";
ok(/<a href="\/voice" role="menuitem"[^>]*data-pdx-talk-door="1"[\s\S]*?>Talk<\/span><\/a>/.test(dd), "the desktop Community dropdown leads with Talk");
ok(/<a href="\/voice\?room=leads" role="menuitem"[\s\S]*?>Submit evidence lead<\/span>/.test(dd), "…and carries Submit evidence lead");
ok(/data-pdx-talk-door="1"/.test(INDEX) && /pdxdest-lb">Talk</.test(INDEX), "the homepage grid's community tile is the Talk door");
ok(!/<a class="pdxdest"[^>]*pdxdest-lb">District Voice</.test(INDEX), "the destinations grid no longer has a separate District Voice tile");
ok(!/<a class="pdxdest"[^>]*href="\/usa"/.test(INDEX), "the destinations grid no longer has a separate USA Voice tile");
ok(/pdxdest-subs[\s\S]*?href="\/voice">My District<\/a>[\s\S]*?href="\/voice\?room=usa">USA Voice<\/a>/.test(INDEX),
  "the Talk tile carries My District and USA Voice sub-links");
ok(/a\.mnav-lead--talk/.test(R("app.css")) && /a\.mnav-sublink/.test(R("app.css")), "app.css dresses the Talk door and the lead link");
const wl = load("community-link.js", sandbox());
eq(wl.PDXCommunity.href(""), "/voice?room=leads", "PDXCommunity.href() is the hub's Evidence Leads tab");
eq(wl.PDXCommunity.href("healthcare"), "/voice?room=leads&issue=healthcare", "PDXCommunity.href(issue) keeps the ?issue= filter the controller reads");
eq(wl.PDXForum.href(""), "/voice?room=forum", "PDXForum.href() is the hub's Open Forum tab");
eq(wl.PDXForum.href("money"), "/voice?room=forum&topic=money", "PDXForum.href(topic) keeps the ?topic= filter");
for (const u of ["/voice?room=leads&issue=healthcare", "/voice?room=forum&topic=money"]) {
  const q = u.slice(u.indexOf("?"));
  ok(["leads", "forum"].includes(T.roomFrom(q, "")), `the hub opens the right tab for ${u}`);
}
ok(/takeHandoff|queryParam\('issue'\)/.test(R("community-exchange.js")) && /queryParam\('topic'\)/.test(R("community-forum.js")), "the controllers still read the query the hub passes through");

// ─────────────────────────────────────────────────────────────────────────────
section("8 · the worker");
const SW = R("sw.js");
const VER = (/const CACHE_VERSION = 'v(\d+)';/.exec(SW) || [, "0"])[1];
ok(Number(VER) >= 634, `the worker moved past v633 (got v${VER})`);
ok(SW.includes("// v634 - TALK HUB ON /voice."), "the v634 entry names the Talk hub");
ok(existsSync(join(ROOT, "talk-hub.js")) && existsSync(join(ROOT, "usa-voice.css")), "the two new files ship");

console.log("");
if (fail) { console.error(`✗ talk hub: ${fail} failed, ${pass} passed`); process.exit(1); }
console.log(`✓ talk hub: all ${pass} assertions passed`);
