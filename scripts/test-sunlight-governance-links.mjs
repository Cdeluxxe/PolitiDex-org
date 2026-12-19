#!/usr/bin/env node
/**
 * test-sunlight-governance-links.mjs — Sunlight Governance is reachable from the
 * front door, District Voice, and the three topic files (and their bills) it
 * speaks to.
 *
 *   · index.html: a quiet /sunlight link in #pdx-take-action and in the bottom
 *     footer strip, after People's Mandate.
 *   · voice.html: a compact /sunlight link at the end of .pdxvr-wrap, and the
 *     document stays under its 16 KB gzip ceiling.
 *   · issue-file.js: a sibling card AFTER #pdx-issue-bills, painted only for
 *     econ_corp_account, health_drug_prices and pharma_liability; the ledger
 *     host is untouched.
 *   · bill-detail.js: relatedSection links /sunlight only when the act maps to
 *     one of those three keys.
 *   · Every link points at /sunlight, the canonical address (/sunlight-governance
 *     is an alias that forwards there), and that document exists.
 *
 *   node scripts/test-sunlight-governance-links.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const KEYS = ["econ_corp_account", "health_drug_prices", "pharma_liability"];

// 0 · canonical route
ok(existsSync(join(ROOT, "sunlight.html")), "sunlight.html (the /sunlight document) is missing");
ok(/<link rel="canonical" href="https:\/\/politidex\.fyi\/sunlight"/.test(R("sunlight.html")), "/sunlight is not the canonical Sunlight Governance address");
ok(/rel="canonical" href="https:\/\/politidex\.fyi\/sunlight"/.test(R("sunlight-governance.html")), "/sunlight-governance no longer names /sunlight as canonical");
const keys = R("db/issue-keys.json");
for (const k of KEYS) ok(keys.includes(`"${k}"`), `issue key ${k} is not in db/issue-keys.json`);

// 1 · homepage
{
  const h = R("index.html");
  const ta = h.slice(h.indexOf('<div id="pdx-take-action"'), h.indexOf('<footer id="pdx-home-footer"'));
  ok(/<a href="\/sunlight"[^>]*>[^<]*Sunlight Governance[^<]*<\/a>/.test(ta), "homepage: #pdx-take-action has no /sunlight Sunlight Governance link");
  const foot = h.slice(h.indexOf('<footer id="pdx-home-footer"'));
  const strip = foot.slice(foot.indexOf("border-t border-white/5 pt-4"));
  const order = [...strip.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => m[2].trim());
  const want = ["Your Ballot", "Follow the Money", "Dig Deeper", "People's Mandate", "Sunlight Governance"];
  ok(JSON.stringify(order.slice(0, 5)) === JSON.stringify(want), `homepage: footer strip order is ${JSON.stringify(order.slice(0, 5))}`);
  ok(/<a href="\/sunlight"[^>]*>Sunlight Governance<\/a>/.test(strip), "homepage: footer strip Sunlight link does not point at /sunlight");
  ok(!/href="\/sunlight-governance"/.test(h), "homepage links the /sunlight-governance alias instead of /sunlight");
}

// 2 · District Voice
{
  const v = R("voice.html");
  const wrapStart = v.indexOf('<div class="pdxvr-wrap">');
  const panels = v.indexOf('<div id="pdx-talk-panels">');
  const link = v.indexOf('data-pdx-sunlight-door="1"');
  const wrapEnd = v.indexOf("</main>");
  ok(link > panels && panels > wrapStart && link < wrapEnd, "voice: the Sunlight link is not after #pdx-talk-panels inside .pdxvr-wrap");
  ok(/<a href="\/sunlight" data-pdx-sunlight-link[^>]*>Sunlight Governance<\/a>/.test(v), "voice: the Sunlight link does not point at /sunlight");
  ok(!/sunlight_governance/.test(v), "voice: the sunlight_governance tag leaked into voice.html");
  const gz = gzipSync(Buffer.from(v, "utf8")).length;
  ok(gz < 16 * 1024, `voice: voice.html is ${gz} bytes gzipped, over the 16 KB ceiling`);
  console.log(`  voice.html gzip: ${gz} bytes (ceiling ${16 * 1024})`);
}

// 3 · topic files
{
  const js = R("issue-file.js");
  ok(/body\.appendChild\(topics\); body\.appendChild\(sunlight\)/.test(js), "issue-file: the Sunlight host is not a sibling right after the topic bills host");
  ok(/sunlight\.id = ID_SUNLIGHT/.test(js), "issue-file: the Sunlight host is not created");
  ok(existsSync(join(ROOT, "issue-file.css")) && /\.pdxif-sunlight \{/.test(R("issue-file.css")), "issue-file.css has no .pdxif-sunlight style");
  // Evaluate the pure builder out of the module source.
  const m = js.match(/var SUNLIGHT_KEYS = [\s\S]*?function paintSunlight/);
  ok(m, "issue-file: could not find the Sunlight builder");
  if (m) {
    const src = m[0].replace(/function paintSunlight$/, "");
    const ctx = { esc: (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])) };
    vm.createContext(ctx);
    vm.runInContext(src + "\nthis.sunlightHtml = sunlightHtml;", ctx);
    for (const k of KEYS) {
      const h = ctx.sunlightHtml(k);
      ok(h.includes('href="/sunlight"') && h.includes("Sunlight Governance"), `issue-file: ${k} does not get a /sunlight link`);
      ok(h.includes(`data-pdx-sunlight-crosslink="${k}"`), `issue-file: ${k} card is not tagged with its key`);
    }
    for (const k of ["housing", "strong_defense", "healthcare_costs", "", "econ_corp_account_x"]) {
      ok(ctx.sunlightHtml(k) === "", `issue-file: unrelated key ${JSON.stringify(k)} got a Sunlight card`);
    }
  }
  ok(!/sunlight_governance/.test(js), "issue-file: the sunlight_governance tag leaked into issue-file.js");
}

// 4 · bill pages
{
  const js = R("bill-detail.js");
  const start = js.indexOf("function relatedSection(m, issues)");
  const end = js.indexOf("🔗 Related &amp; explore", start);
  const body = js.slice(start, end);
  ok(start > 0 && body.includes('data-pdx-sunlight-crosslink="1"'), "bill-detail: relatedSection has no Sunlight cross-link");
  ok(/href="\/sunlight" data-pdx-sunlight-link/.test(body), "bill-detail: the Sunlight cross-link does not point at /sunlight");
  for (const k of KEYS) ok(body.includes(k + ": 1"), `bill-detail: relatedSection does not check ${k}`);
  ok(/\(issues \|\| \[\]\)\.some\(/.test(body), "bill-detail: the cross-link is not gated on the act's mapped issues");
  ok(!/data-issue="[^"]*sunlight/.test(body), "bill-detail: the Sunlight link is wired as an issue jump");
}

if (failures.length) {
  console.error(`✗ sunlight governance links: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`✓ sunlight governance links: ${passed} checks passed`);
