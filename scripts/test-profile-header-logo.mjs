#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-profile-header-logo.mjs — the person-file top bar names PolitiDex
// ─────────────────────────────────────────────────────────────────────────────
// The sticky profile header used to wear a boxed Capitol-building emoji
// (#modal-icon), which JS then overwrote with each politician's office icon.
// The slot is now the site wordmark, so the PolitiDex name is at the top of
// every /p/<slug> file and of the same modal on the homepage.
//
// What must stay true:
//   1. index.html and person.html both put the wordmark in #modal-icon, as a
//      home link, with inline sizes that fit a 470px bar without overflow.
//   2. The two documents stay in lockstep on that markup (the modal is a
//      verbatim copy).
//   3. profiles-full.js and judge-file.js do not write an emoji or a tile
//      colour into #modal-icon — that would wipe the logo when a file opens.
//   4. Content-section 🏛 marks (Official Record, etc.) are left alone.
//   5. sw.js is not bumped in this change.
//
//   node scripts/test-profile-header-logo.mjs
//
// No database, no network, no DOM library. Exit code is non-zero on failure.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const CODE = (f) => R(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) { passed++; return true; } failures.push(m); return false; };
const has = (h, n, m) => ok(String(h).includes(n), `${m} — missing ${JSON.stringify(n)}`);
const lacks = (h, n, m) => ok(!String(h).includes(n), `${m} — found ${JSON.stringify(n)}`);

const index = R("index.html");
const person = R("person.html");
const css = R("person-file.css");
const pfJs = CODE("profiles-full.js");
const judgeJs = CODE("judge-file.js");

function iconMarkup(html, label) {
  const re = /<a\b[^>]*\bid="modal-icon"[^>]*>[\s\S]*?<\/a>|<div\b[^>]*\bid="modal-icon"[^>]*>[\s\S]*?<\/div>/;
  const m = html.match(re);
  ok(!!m, `${label}: #modal-icon element is present`);
  return m ? m[0] : "";
}

const idxIcon = iconMarkup(index, "index.html");
const perIcon = iconMarkup(person, "person.html");

ok(idxIcon === perIcon,
  "index.html and person.html share identical #modal-icon markup");

for (const [label, markup] of [["index.html", idxIcon], ["person.html", perIcon]]) {
  has(markup, 'href="/"', `${label}: wordmark links home`);
  has(markup, 'class="pdx-modal-brand"', `${label}: uses the brand class`);
  has(markup, "/assets/politidex-wordmark-360.png", `${label}: uses the site wordmark`);
  has(markup, 'alt="PolitiDex"', `${label}: names PolitiDex in alt text`);
  has(markup, "aria-label=\"PolitiDex home\"", `${label}: accessible name is PolitiDex home`);
  has(markup, "width:3.5rem", `${label}: inline width is the compact 56px wordmark`);
  has(markup, "max-width:3.5rem", `${label}: inline max-width keeps a 470px bar from overflowing`);
  lacks(markup, "🏛", `${label}: boxed Capitol emoji is gone from #modal-icon`);
  lacks(markup, "bg-crimson", `${label}: crimson tile is gone from #modal-icon`);
}

has(css, "#modal-icon.pdx-modal-brand", "person-file.css styles the wordmark slot");
has(css, "width: 3.5rem", "person-file.css matches the inline 56px wordmark width");
has(css, "max-width: 3.5rem", "person-file.css matches the inline max-width");
has(css, "#modal-office-small", "person-file.css lets the office wrap instead of ellipsizing");
has(css, "flex: 1 1 0", "person-file.css lets the kicker address shrink so the board stays on the first line");

lacks(pfJs, "modal-icon", "profiles-full.js no longer writes #modal-icon (would wipe the wordmark)");
lacks(judgeJs, "modal-icon", "judge-file.js no longer writes #modal-icon (would wipe the wordmark)");
lacks(judgeJs, "textContent = '⚖'", "judge-file.js no longer puts a scales emoji in the header icon");

// The Official Record section icon must still be the building mark. A header
// restyle is not a licence to restyle content icons.
has(R("profile-spine.js"), "ico: '🏛️'", "profile-spine.js still uses 🏛️ on the Official record section");

ok(!failures.length, "no failures accumulated");

if (failures.length) {
  console.error(`\n✗ profile header logo: ${failures.length} failure(s), ${passed} passed`);
  failures.forEach((f) => console.error("  - " + f));
  process.exit(1);
}
console.log(`\n✓ profile header logo: ${passed} passed`);
