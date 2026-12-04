#!/usr/bin/env node
// test-whats-changed-bell.mjs — the header bell counts "new since you last looked"
//
//   node scripts/test-whats-changed-bell.mjs
//
// The What Changed module lives inline in index.html (bell, menu pill, digest
// sheet). This file is the fence around the four promises of the bell fix:
//   1. The count is "new since you last looked." A visitor with no last-seen
//      record is seeded to now and starts at a zero badge, not the 14-day backlog.
//   2. The badge CSS fits two digits and "99+" without clipping.
//   3. Tapping the bell opens the existing panel as a sheet, not a scroll jump
//      to a hidden homepage section. No new route is added.
//   4. The header bell and the menu's What Changed pill share the same count.

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

const INDEX = R("index.html");
const SW = R("sw.js");
const TOML = existsSync(join(ROOT, "netlify.toml")) ? R("netlify.toml") : "";
const DIGEST = R("netlify/lib/digest.ts");
const API = R("netlify/functions/pdx-digest.mts");

const WC_START = INDEX.indexOf("WHAT CHANGED — the personal notifications digest module");
const WC_END = INDEX.indexOf("window._pdxCloseWhatsChanged", WC_START);
if (WC_START < 0) {
  console.error("✗ could not locate the What Changed module in index.html");
  process.exit(1);
}
const WC = INDEX.slice(WC_START, INDEX.indexOf("</script>", WC_START));
const strip = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");
const CODE = strip(WC);

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) =>
  ok(a === b, `${msg} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) >= 0, `${msg} — missing ${JSON.stringify(needle)}`);
const lacks = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) < 0, `${msg} — must not contain ${JSON.stringify(needle)}`);
const section = (t) => console.log(`\n   ── ${t}`);

section("1 · first visit starts at zero, not the backlog");
has(CODE, "pdx_digest_last_seen", "keeps the existing last-seen localStorage key");
has(CODE, "seedLastSeenIfNeeded", "seeds last-seen on a first visit");
has(CODE, "writeJSON(LAST_SEEN_KEY, Date.now())", "first visit writes last-seen to now");
ok(/if \(signedIn\(\) && _prefs && _prefs\.lastSeenAt\)/.test(CODE),
  "a signed-in returning reader keeps the server watermark, not a fresh now");
ok(/body\.since = ls/.test(CODE) && /localLastSeen\(\)/.test(CODE),
  "the client sends `since` whenever it has a watermark, so the server cannot fall back to the 14-day window");
has(DIGEST, "DEFAULT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000",
  "the server still has a 14-day default window (used only when since is missing)");
ok(!/if \(!signedIn\(\)\) \{ var ls = readJSON\(LAST_SEEN_KEY, 0\); if \(ls\) body\.since = ls; \}/.test(CODE),
  "the old signed-out-only since gate (which skipped since on first visit) is gone");
ok(/if \(pids\.length\) writeJSON\(PROMISE_SNAP_KEY/.test(CODE),
  "promise snapshots are not seeded empty before interests load");
ok(/if \(pids\.length\) writeJSON\(TEAM_SNAP_KEY/.test(CODE),
  "team snapshots are not seeded empty before interests load");

section("2 · opening marks seen and clears the badge, items stay readable");
has(CODE, "keepVisible", "opening the sheet can mark seen without wiping the list");
has(CODE, "markSeen({ keepVisible: true })", "the open hook keeps items visible");
has(CODE, "_badgeCleared", "a cleared-while-open flag forces the badge to zero");
ok(/el\.textContent = n > 99 \? '99\+' : String\(n\)/.test(CODE),
  "the badge still caps the label at 99+");

section("3 · badge CSS fits two digits and 99+");
const badgeRule = (INDEX.match(/\.wc-badge\{[^}]+\}/) || [""])[0];
ok(badgeRule.length > 0, "found the .wc-badge rule");
has(badgeRule, "white-space:nowrap", "the badge cannot wrap '99+' onto a second line");
has(badgeRule, "overflow:visible", "the badge paint is not clipped by its own box");
has(badgeRule, "box-sizing:border-box", "min-width accounts for padding under the border-box reset");
// Tailwind preflight is border-box. min-width is the one-digit floor (a circle);
// two digits and "99+" grow past it because the rule has no max-width and
// white-space:nowrap, so the label is never forced into a 17px box.
const minW = /min-width:([^;]+)/.exec(badgeRule);
ok(minW && /rem$/.test(minW[1].trim()) && parseFloat(minW[1]) >= 1.2,
  `badge min-width is at least 1.2rem so a single digit stays a circle (got ${minW && minW[1]})`);
lacks(badgeRule, "min-width:17px", "the old 17px min-width (9px of content under border-box) is gone");
lacks(badgeRule, "max-width", "no max-width, so '99+' can grow instead of clipping");
has(INDEX, 'id="wc-bell"', "the header bell is still in the bar");
ok(/id="wc-bell"[^>]*overflow:visible/.test(INDEX) || /#wc-bell\{overflow:visible\}/.test(INDEX),
  "the bell button itself will not clip a hanging badge");

section("4 · tap opens a sheet, not a homepage scroll jump");
has(CODE, "setOverlayOpen", "opening toggles an overlay, not just a hash");
has(CODE, "classList.add('wc-open')", "the existing #whats-changed section becomes the sheet");
lacks(CODE, "go('whats-changed')", "the open hook no longer scroll-jumps to #whats-changed");
ok(/id="whats-changed"[^>]*wc-overlay/.test(INDEX),
  "the section is an overlay host, not a hidden homepage block");
lacks(INDEX, 'id="whats-changed" hidden',
  "the hidden homepage section that the bell used to scroll to is gone");
has(INDEX, 'event.preventDefault();document.getElementById(\'mobileMenu\')',
  "the menu's What Changed link prevents the hash jump");
has(CODE, "close-panel", "the sheet has a close control");
has(CODE, 't.id === \'whats-changed\'', "a backdrop click closes the sheet");

section("5 · no new route; bell and menu share a count");
const pages = ["changes.html", "what-changed.html", "whats-changed.html", "notifications.html"];
for (const f of pages) {
  ok(!existsSync(join(ROOT, f)), `no new standalone page at /${f}`);
}
ok(!/^\s*\[\[redirects\]\][\s\S]{0,200}\/(changes|what-changed|whats-changed|notifications)\b/m.test(TOML),
  "netlify.toml does not add a /changes-style route");
has(CODE, "['wc-bell-badge', 'wc-bell-badge-m']",
  "one updateBadge paints both the header badge and the menu pill");
eq((INDEX.match(/id="wc-bell-badge"/g) || []).length, 1, "exactly one header badge");
eq((INDEX.match(/id="wc-bell-badge-m"/g) || []).length, 1, "exactly one menu pill");

section("6 · compact notice for new items, not a full auto-pop");
has(INDEX, ".wc-toast{", "the compact notice has a .wc-toast rule");
has(CODE, "maybeToast", "the digest decides whether to show a compact notice");
has(CODE, "showToast", "the compact notice is painted by showToast");
has(CODE, "dismissToast", "the compact notice can be dismissed");
has(CODE, "1 new update on people you follow", "the notice uses a short count line");
has(CODE, "new updates on people you follow", "the notice pluralizes the count line");
has(CODE, "TOAST_SEEN_KEY", "the notice is remembered for this visit");
has(CODE, "pdx_wc_notice", "the notice uses a sessionStorage key");
has(CODE, "noticeBusy", "the notice checks for the start menu before showing");
has(CODE, "pdx-first-visit-coach", "the notice will not stack over the start menu");
has(CODE, "PDXCoach.shouldShow", "the notice also holds off if the start menu is about to appear");
has(CODE, "_autoOff", "dismissing the notice or the sheet blocks further auto-opens");
ok(/if \(location\.hash === '#whats-changed' && !_autoOff\)/.test(CODE)
  || /location\.hash === '#whats-changed' && !_autoOff/.test(CODE),
  "a leftover hash does not reopen the sheet after the reader closed it");
has(CODE, "if (_autoOff)", "a hashchange after dismiss clears the hash instead of reopening");
ok(/all caught up/.test(INDEX) && /maybeToast/.test(CODE),
  "the caught-up empty state still exists for the full sheet");
has(CODE, "if (n <= 0) return", "a caught-up digest does not auto-show the notice");
has(CODE, "opts.openFull", "tapping the notice opens the existing full digest");
has(CODE, "window._pdxOpenWhatsChanged", "the full sheet is still the existing open hook");
lacks(CODE, "first-visit-coach.js", "this module does not restyle the start menu");

section("7 · service worker cache");
const ver = (/const CACHE_VERSION = '(v\d+)'/.exec(SW) || [])[1];
ok(ver && Number(ver.slice(1)) >= 629, "CACHE_VERSION is at least v629, the bell's bump");
has(SW, "NOTIFICATION BELL", "the changelog names this bump");

if (failures.length) {
  console.log(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const f of failures) console.log("  - " + f);
  process.exit(1);
}
console.log(`\n✓ ${passed} passed`);
