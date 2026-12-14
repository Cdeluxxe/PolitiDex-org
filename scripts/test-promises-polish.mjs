#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-promises-polish.mjs — "Promises" label, neutral promise text, the open
// cover on /align and /tracker, and the slower flag ripple
// ─────────────────────────────────────────────────────────────────────────────
//   1. The profile's promise section is titled "Promises" (not "Promise Tracker");
//      the separate Politician Tracker at /tracker keeps its name.
//   2. Promise detail text in the repo's seed scripts and in cmp-data.js names no
//      party, party split or "bipartisan" (titles are live in production and are
//      left alone; see the PR notes).
//   3. A politician tap on /align and /tracker raises the same PDXBoot.cover()
//      the front page uses, before it navigates, and never waits for it.
//   4. The loading logo's flag ripple is ~25–35% slower than the old .7s; the
//      color cycle (2.1s) is unchanged.
//
//   node scripts/test-promises-polish.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const section = (t) => console.log("   ── " + t);

// ── 1. The label ────────────────────────────────────────────────────────────
section("the separate Promises section is folded into Word vs Action");
const FULL = read("profiles-full.js");
ok(!/<div class="modal-section-title">📊 Promises<\/div>/.test(FULL) && /Statements checked against the record/.test(FULL), "profiles-full.js: the Promises section is back, or the statements fold lost its name");
ok(!/modal-section-title">📊 Promise Tracker/.test(FULL), "profiles-full.js still titles the section 'Promise Tracker'");
ok(!/<div class="pdxc-gate-h">[^`]*Promise Tracker/.test(read("consistency.js")), "consistency.js gateway still reads 'Promise Tracker'");
ok(!/eyebrow: '⚖️ Promise tracker'/.test(read("pdx-learn.js")), "pdx-learn.js eyebrow still reads 'Promise tracker'");
ok(/Politician Tracker/.test(read("tracker.html")), "tracker.html lost the Politician Tracker name");

// ── 2. Neutral promise text ─────────────────────────────────────────────────
section("promise details name no party, split or 'bipartisan'");
const BAD = /\b(Republicans?|Democrats?|Democratic|GOP|bipartisan|aisle|against his party|against her party|party lines|same-party)\b/i;
function promiseDetails(t) {
  // brace-match, ignoring strings and comments; keep objects that carry verdict: 'kept|broken|pending'
  const stack = [], objs = []; let i = 0, q = null;
  while (i < t.length) {
    const c = t[i];
    if (q) { if (c === "\\") { i += 2; continue; } if (c === q) q = null; i++; continue; }
    if (c === "/" && t[i + 1] === "/") { while (i < t.length && t[i] !== "\n") i++; continue; }
    if (c === "/" && t[i + 1] === "*") { i = t.indexOf("*/", i + 2) + 2; continue; }
    if (c === "'" || c === '"' || c === "`") { q = c; i++; continue; }
    if (c === "{") stack.push({ s: i, v: false });
    else if (c === "}") { const o = stack.pop(); if (o && o.v) objs.push(t.slice(o.s, i + 1)); }
    else if (c === "v" && /^verdict:\s*['"](kept|broken|pending)/.test(t.slice(i, i + 30)) && stack.length) stack[stack.length - 1].v = true;
    i++;
  }
  const out = [], re = /\bdetail\s*:\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g;
  for (const o of objs) { let m; while ((m = re.exec(o))) out.push(m[1]); }
  return out;
}
let seen = 0;
for (const f of readdirSync(join(ROOT, "scripts")).filter((f) => /\.mjs$/.test(f) && !/^test-/.test(f))) {
  const t = read("scripts/" + f);
  if (!/verdict:\s*['"](kept|broken|pending)/.test(t)) continue;
  for (const d of promiseDetails(t)) { seen++; ok(!BAD.test(d), `scripts/${f}: promise detail names a party or 'bipartisan': ${d.slice(0, 90)}`); }
}
ok(seen > 100, "the seed scan found too few promise details (" + seen + ") — the harness is stale");
{
  const ctx = { window: { CMP_DATA: {} } }; vm.createContext(ctx);
  vm.runInContext(read("cmp-data.js"), ctx);
  let n = 0;
  for (const [k, v] of Object.entries(ctx.window.CMP_DATA)) {
    for (const p of (Array.isArray(v.promises) ? v.promises : [])) {
      if (typeof p.detail !== "string") continue; n++;
      ok(!BAD.test(p.detail), `cmp-data.js ${k}: promise detail names a party or 'bipartisan'`);
    }
  }
  ok(n > 20, "cmp-data.js promise scan found too few details");
}

// ── 3. /align and /tracker cover a politician tap ───────────────────────────
section("/align and /tracker raise the boot mark before they navigate");
for (const f of ["align.html", "tracker.html"]) {
  const H = read(f);
  const i = H.indexOf("function coverNav()");
  ok(i > -1, f + " has no coverNav");
  const away = H.slice(H.indexOf("function away(to)"), H.indexOf("// ── SEAM 1"));
  ok(away.indexOf("coverNav()") > -1 && away.indexOf("coverNav()") < away.indexOf("location.assign"), f + ": away() does not cover before it navigates");
  ok(/s\.src = '\/boot-splash\.js'/.test(H) && /addEventListener\('load'/.test(H), f + " does not fetch boot-splash.js after load");
  ok(!/<script[^>]*src="\/boot-splash\.js"/.test(H), f + " loads boot-splash.js on the critical path");
  ok(!/pdx-boot-splash/.test(H.replace(/\/\/.*$/gm, "")), f + " carries its own splash markup");
  // runtime: run the SEAM 1 block against a fake page
  const a = H.indexOf("function away(to)"); const start = H.lastIndexOf("(function () {", a);
  const end = H.indexOf("})();", a) + 5;
  const run = (withBoot) => {
    const calls = [], appended = []; const loads = [];
    const win = { PDXBoot: withBoot ? { cover() { calls.push("cover"); } } : undefined,
      addEventListener(ev, fn) { if (ev === "load") loads.push(fn); } };
    const ctx = { window: win, document: { createElement: () => ({}), head: { appendChild: (e) => appended.push(e) } },
      location: { assign: (to) => calls.push("assign:" + to) } };
    vm.createContext(ctx);
    vm.runInContext(H.slice(start, end), ctx);
    const r = win.openMediumModal("massie");
    return { calls, appended, loadFn: () => loads.forEach((fn) => fn()), r, win };
  };
  const a1 = run(true);
  ok(a1.calls.join() === "cover,assign:/p/massie" && a1.r === true, f + ": tap did not cover, then navigate (" + a1.calls.join() + ")");
  const a2 = run(false);
  ok(a2.calls.join() === "assign:/p/massie", f + ": a tap before boot-splash.js is here must still navigate at once");
  a2.loadFn();
  ok(a2.appended.length === 1 && a2.appended[0].src === "/boot-splash.js", f + ": load did not add boot-splash.js once");
  const a3 = run(true); a3.loadFn();
  ok(a3.appended.length === 0, f + ": load re-added boot-splash.js though PDXBoot exists");
}

// ── 4. Slower ripple ────────────────────────────────────────────────────────
section("the flag ripple is ~25–35% slower; the color cycle is unchanged");
const sheets = ["boot-splash.js", "index.html", "person.html", "issue.html", "bill.html"];
for (const f of sheets) {
  const t = read(f);
  const m = t.match(/animation:pdx-boot-ripple \.(\d+)s ease-in-out infinite/);
  const s = m ? Number("0." + m[1]) : 0;
  ok(s >= 0.7 * 1.25 && s <= 0.7 * 1.35, f + ": ripple period " + s + "s is not 25–35% slower than .7s");
  ok(/var CYCLE = 2\.1;/.test(t), f + ": the color cycle changed");
  ok(/delay = \(i \* 0\.1 - 0\.9\)\.toFixed\(2\)/.test(t), f + ": slice delays were not scaled with the period");
}

if (failures.length) {
  console.error("\n✗ promises-polish: " + failures.length + " failure(s)\n" + failures.map((f) => "  - " + f).join("\n"));
  process.exit(1);
}
console.log(`✓ promises-polish: ${passed} checks passed`);
