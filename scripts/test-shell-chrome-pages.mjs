#!/usr/bin/env node
/**
 * test-shell-chrome-pages.mjs — every page that paints the shared top bar
 * (header.pdx-sh-bar) must load /shell-chrome.css, which draws the PDX wordmark
 * and hides the doubled full/short mobile labels. sunlight-pharma.html shipped
 * without it, so its nav showed a plain wordmark and both label sets.
 *
 *   node scripts/test-shell-chrome-pages.mjs
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

function htmlFiles(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) htmlFiles(p, out);
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

ok(existsSync(join(ROOT, "shell-chrome.css")), "shell-chrome.css is missing");
const css = readFileSync(join(ROOT, "shell-chrome.css"), "utf8");
ok(/\.pdx-sh-bar/.test(css) && /\.pdx-sh-wordmark/.test(css), "shell-chrome.css does not style the shared bar and wordmark");

let bars = 0;
for (const f of htmlFiles(ROOT)) {
  const html = readFileSync(f, "utf8");
  if (!/<header[^>]*class="[^"]*\bpdx-sh-bar\b/.test(html)) continue;
  bars++;
  const rel = relative(ROOT, f);
  const head = html.slice(0, html.indexOf("</head>") + 1 || html.length);
  ok(/<link[^>]*rel="stylesheet"[^>]*href="\/shell-chrome\.css"/.test(head), rel + " paints pdx-sh-bar but does not load /shell-chrome.css in <head>");
}
ok(bars > 10, "expected many pages with pdx-sh-bar, found " + bars);
const pharma = readFileSync(join(ROOT, "sunlight-pharma.html"), "utf8");
ok(/<link rel="stylesheet" href="\/shell-chrome\.css" \/>/.test(pharma), "sunlight-pharma.html does not load /shell-chrome.css");

if (failures.length) {
  console.error("✗ shell chrome pages: " + failures.length + " failure(s), " + passed + " passed (" + bars + " pages with the bar)");
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log("✓ shell chrome pages: " + passed + " checks passed (" + bars + " pages with pdx-sh-bar)");
