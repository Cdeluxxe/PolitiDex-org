#!/usr/bin/env node
/**
 * test-sunlight-redesign.mjs — rising-sun hero + guided story on the Sunlight pages.
 *
 *   · /sunlight-pharma and /sunlight (the Sunlight Governance home that
 *     /sunlight-governance forwards to) carry the pure CSS rising sun behind the
 *     hero, a story map, amplified chapter headers for chapters 1–5 and guided
 *     narrative transitions.
 *   · The five pharma ledger sections and their ids/data attributes are intact.
 *   · The Founding Guidelines are framed on /sunlight, with Impact-Scaled Idea
 *     Rewards paired with the Effort & Team Incentive Principle.
 *
 *   node scripts/test-sunlight-redesign.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const count = (s, re) => (s.match(re) || []).length;

const pages = { "sunlight-pharma.html": R("sunlight-pharma.html"), "sunlight.html": R("sunlight.html") };
for (const [f, h] of Object.entries(pages)) {
  ok(/<div class="sl-hero" data-sl-hero>/.test(h), f + ": no hero wrapper");
  ok(/data-sl-rising-sun/.test(h) && /class="sl-sun-rays"/.test(h) && /class="sl-sun-disc"/.test(h), f + ": no rising sun");
  ok(/repeating-conic-gradient/.test(h), f + ": sun rays are not pure CSS");
  ok(h.indexOf("data-sl-rising-sun") < h.indexOf("<h1"), f + ": rising sun is not behind the hero header");
  const hs = h.indexOf('data-sl-hero');
  ok(/<h1[^>]*>/.test(h.slice(hs, hs + 3000)), f + ": hero does not wrap the h1");
  ok(/data-sl-story-map/.test(h), f + ": no story map");
  ok(count(h, /class="sl-chap-k"/g) === 5, f + ": expected 5 amplified chapter headers, got " + count(h, /class="sl-chap-k"/g));
  for (let n = 1; n <= 5; n++) ok(h.includes('<span class="sl-chap-n">' + n + '</span>'), f + ": chapter " + n + " number missing");
  ok(/prefers-reduced-motion/.test(h), f + ": sun motion is not gated on reduced motion");
  ok(!/<img[^>]*sun/i.test(h), f + ": an external sun image was added");
}
const p = pages["sunlight-pharma.html"];
ok(count(p, /data-sl-bridge/g) === 6, "pharma: expected 6 narrative transitions, got " + count(p, /data-sl-bridge/g));
for (const [id, sec] of [["sg-negotiation", "negotiation"], ["sg-payments", "open_payments"], ["sg-patents", "orange_book"], ["sg-margins", "sec_10k"], ["sg-pbm", "pbm_rebates"]]) {
  ok(p.includes('id="' + id + '" data-sg-ledger-section="' + sec + '"'), "pharma: ledger section " + id + " missing or changed");
}
for (const n of [1, 2, 3, 4, 5]) ok(new RegExp(">Ledger " + n + ": ").test(p), "pharma: Ledger " + n + " heading missing");
ok(/<link rel="stylesheet" href="\/shell-chrome\.css" \/>/.test(p), "pharma: shell-chrome.css missing");

const s = pages["sunlight.html"];
ok(count(s, /data-sl-bridge/g) === 4, "sunlight home: expected 4 narrative transitions, got " + count(s, /data-sl-bridge/g));
ok(/data-sl-guidelines>Founding Guidelines for Sunlight Governance</.test(s), "sunlight home: Founding Guidelines label missing");
for (const t of ["Radical Transparency", "all out on the table", "Cost-Anchored Fair Pricing", "Broad Wealth-Sharing", "Impact-Scaled Idea Rewards", "Effort &amp; Team Incentive Principle", "showing up"]) {
  ok(s.includes(t), "sunlight home: guideline text missing: " + t);
}
const pair = /<li class="sl-pair" data-sl-paired>([\s\S]*?)<\/li>/.exec(s);
ok(pair && /data-sh-principle="idea-rewards"/.test(pair[1]) && /data-sh-principle="effort"/.test(pair[1]), "sunlight home: idea rewards and effort principle are not paired");
const alias = R("sunlight-governance.html");
ok(/url=\/sunlight"/.test(alias), "/sunlight-governance no longer forwards to /sunlight");

if (failures.length) {
  console.error("✗ sunlight redesign: " + failures.length + " failure(s), " + passed + " passed");
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log("✓ sunlight redesign: " + passed + " checks passed");
