#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-hero-election-day.mjs — the stale Election Day line is gone
// ─────────────────────────────────────────────────────────────────────────────
// The hero once carried one line, "Election Day is tomorrow — Tuesday,
// November 3." A script hid it after the day, but crawlers read the served
// HTML, not the script. The line is now removed from the served markup. What
// this pins:
//
//   1. index.html no longer serves the line, its markers, its id or its script.
//   2. The hero still has its two ranked doors, with the location button first.
//   3. The District Voice card stays off the homepage; /voice stands.
//   4. No new /district/* routes or district pages.
//
//   node scripts/test-hero-election-day.mjs
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const must = (c, m) => { if (!c) { console.error(`FATAL: ${m}`); process.exit(1); } };

const INDEX = R("index.html");
const heroAt = INDEX.indexOf('<section id="hero"');
must(heroAt > 0, "index.html no longer opens a #hero section");
const heroEnd = INDEX.indexOf("</section>", heroAt);
const HERO = INDEX.slice(heroAt, heroEnd);

// ── 1. The stale line is not in the served HTML ─────────────────────────────
ok(!/Election Day is/i.test(INDEX), "the served index.html still says \"Election Day is …\"");
ok(!/Tuesday, November 3/.test(INDEX), "the served index.html still names Tuesday, November 3");
ok(!INDEX.includes("pdx:hero-election-day"), "the Election Day markers are still in index.html");
ok(!INDEX.includes('id="hero-election-day"'), "the hero-election-day element is still in index.html");
ok(!INDEX.includes("data-pdx-election-date"), "the election-date attribute is still in index.html");

// ── 2. The hero's doors are unchanged ───────────────────────────────────────
ok(HERO.indexOf("</h1>") > 0 && HERO.indexOf("</h1>") < HERO.indexOf('<div id="hero-showcase"'),
  "the record carousel still sits below the headline");
const ctaCount = (HERO.match(/data-pdx-firstrun-cta=/g) || []).length;
ok(ctaCount === 2, `the hero still has exactly the two ranked doors (found ${ctaCount})`);
const btn = (HERO.match(/<button[^>]*id="hero-first-run"[^>]*>/) || [""])[0];
ok(btn.includes('data-pdx-firstrun-cta="A"'), "the primary button is still Path A");
ok(/PDXFirstRun\.pathA\(\)/.test(btn) && /pdxFindMyReps\(\)/.test(btn) && /location\.assign\('\/reps'\)/.test(btn),
  "the primary button still runs Path A, falling back to the finder");
ok(HERO.indexOf('id="hero-first-run"') < HERO.indexOf('id="hero-path-b"'),
  "the location button is still first");

// ── 3. The District Voice card stays off the homepage ───────────────────────
ok(!INDEX.includes("<!-- pdx:home-voice-gate:begin -->") && !INDEX.includes('class="pdxhv-card"'),
  "the deleted District Voice card is back on the homepage");
ok(/<main[^>]*id="voice-room"/.test(R("voice.html")), "the /voice room still carries its rooms");

// ── 4. No new /district/* routes ────────────────────────────────────────────
{
  let base = null;
  try { base = execSync("git ls-tree --name-only HEAD", { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch {}
  if (base) {
    const before = new Set(base.split("\n").filter((f) => /^district-.*\.html$/.test(f)));
    const now = readdirSync(ROOT).filter((f) => /^district-.*\.html$/.test(f));
    const added = now.filter((f) => !before.has(f));
    ok(added.length === 0, `no new district pages (added: ${added.join(", ")})`);
    let toml0 = null;
    try { toml0 = execSync("git show HEAD:netlify.toml", { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch {}
    if (toml0) {
      const routes = (t) => (t.match(/\/district\/[\w*:-]+/g) || []).length;
      ok(routes(R("netlify.toml")) === routes(toml0), "netlify.toml carries no new /district/* routes");
    }
  }
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.error(`  ✗ ${f}`); process.exit(1); }
