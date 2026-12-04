#!/usr/bin/env node
// test-library-academy-split.mjs — /library is the bills room, Voter Academy is
// its own document at /academy, and the menu names each room once.
//   node scripts/test-library-academy-split.mjs
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const count = (s, re) => (s.match(re) || []).length;

const LIB = R("library.html");
const IDX = R("index.html");
const TOML = R("netlify.toml");
ok(existsSync(join(ROOT, "academy.html")), "academy.html is missing");
const AC = existsSync(join(ROOT, "academy.html")) ? R("academy.html") : "";

// 1 · the lessons moved, whole
ok(!LIB.includes('id="voter-academy"'), "library.html still carries the Voter Academy section");
ok(!/va-track-(foundations|documents|money|rights)"/.test(LIB.replace(/'[^']*'/g, "")), "library.html still carries a lesson track");
eq(count(AC, /<section id="voter-academy"/g), 1, "academy.html does not carry exactly one Voter Academy section");
eq(count(AC, /<details class="va-item/g), 10, "academy.html does not carry the 10 lessons");
for (const t of ["foundations", "documents", "money", "rights"]) ok(AC.includes(`id="va-track-${t}"`), `track ${t} is missing on /academy`);
ok(AC.includes("window.vaToggleAll=function(open)") && AC.includes('id="va-progress-fill"'), "expand/collapse or progress is missing on /academy");
ok(AC.includes('href="/css/tailwind.css"') && AC.includes('href="/room-sections.css"'), "academy.html dropped the sheets the lessons are drawn with");
ok(!LIB.includes('href="/room-sections.css"'), "library.html still loads room-sections.css, which only the lessons used");
ok(/<h1[^>]*>VOTER <span[^>]*>ACADEMY<\/span><\/h1>/.test(AC), "academy.html's heading is not VOTER ACADEMY");

// 2 · the route, and old links land on the lesson
ok(/from = "\/academy"\s+to = "\/academy\.html"\s+status = 200/.test(TOML), "netlify.toml has no /academy rewrite");
ok(/from = "\/academy\/"\s+to = "\/academy\.html"\s+status = 200/.test(TOML), "netlify.toml has no /academy/ rewrite");
for (const h of ["voter-academy", "va-track-foundations", "va-track-documents", "va-track-money", "va-track-rights"]) {
  ok(LIB.includes(`'${h}': '/academy#${h}'`), `library.html does not forward #${h} to /academy`);
  ok(IDX.includes(`'${h}': '/academy#${h}'`), `index.html does not forward #${h} to /academy`);
}
ok(!/href="\/library#(voter-academy|va-track-)/.test(IDX), "index.html still links a lesson on /library");

// 3 · /library is the bills room, with doors to the other two
ok(/<h1 class="dlib-title">The Library<\/h1>/.test(LIB), "the Library heading changed");
ok(LIB.includes("Bills &amp; Legislation</div>"), "the Library eyebrow does not say Bills & Legislation");
ok(/<a class="dlib-door" href="\/evidence">/.test(LIB), "the Library has no door to the Evidence Locker");
ok(/<a class="dlib-door" href="\/academy">/.test(LIB), "the Library has no door to Voter Academy");

// 4 · the menu names each room once
eq(count(IDX, /href="\/academy"/g) >= 2, true, "the menus do not link Voter Academy at /academy (desktop + drawer)");
ok(!/>📚 Digital Library<\/a>/.test(IDX) && !/<span class="pdx-navmenu__lb">Digital Library<\/span>/.test(IDX),
  "a Digital Library menu entry is still beside Bills & Legislation");
ok(!/Legislation \/ Bills<\/(a|span)>/.test(IDX), "a Legislation / Bills entry still exists under the old name");
ok(/href="\/library"[^>]*>(?:<span[^>]*>📜<\/span><span class="pdx-navmenu__lb">)?(?:📜 )?Bills &amp; Legislation/.test(IDX), "no menu entry reads Bills & Legislation at /library");

// 5 · no banned wording in new copy
for (const [f, s] of [["academy.html", AC], ["library.html", LIB]]) {
  ok(!/utah-first|\bequity\b/i.test(s), `${f} carries banned wording`);
}

if (failures.length) {
  console.log(`✗ library/academy split: ${failures.length} failure(s), ${passed} passed`);
  failures.forEach((f) => console.log("   · " + f));
  process.exit(1);
}
console.log(`✓ library/academy split: all ${passed} assertions passed`);
