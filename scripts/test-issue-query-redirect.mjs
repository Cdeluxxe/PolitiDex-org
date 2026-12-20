#!/usr/bin/env node
/**
 * test-issue-query-redirect.mjs — issue.html?i=<key> forwards to /i/<key>.
 *
 * Runs the inline forwarder from issue.html in a sandbox for several addresses:
 *   · /issue.html?i=<safe key>  → location.replace('/i/<key>'), keeping other
 *     query params and the hash;
 *   · unsafe keys (slashes, dots, encoded traversal, markup, over-long) never
 *     redirect;
 *   · no key → no redirect, and a friendly note is shown;
 *   · /i/<key> (served by this same document) is never touched.
 * Also checks every key in db/issue-keys.json passes the safe-key rule.
 *
 *   node scripts/test-issue-query-redirect.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(ROOT, "issue.html"), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
const scripts = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const src = scripts.find((s) => s.includes("__pdxIssueQueryFallback"));
ok(src, "issue.html has no inline ?i= forwarder in <head>");
ok(html.indexOf("__pdxIssueQueryFallback") < html.indexOf("<body"), "the ?i= forwarder is not before <body>");

function run(pathname, search, hash = "") {
  const replaced = [];
  const inserted = [];
  const listeners = {};
  const body = { firstChild: null, insertBefore(n) { inserted.push(n); } };
  const document = {
    body,
    getElementById: () => null,
    addEventListener: (t, f) => { listeners[t] = f; },
    createElement: () => ({ children: [], attrs: {}, style: {}, textContent: "", setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); } }),
    createTextNode: (t) => ({ text: t }),
  };
  const window = {};
  const location = { pathname, search, hash, replace: (u) => replaced.push(u) };
  vm.runInNewContext(src || "", { location, document, window, decodeURIComponent, encodeURIComponent });
  if (listeners.DOMContentLoaded) listeners.DOMContentLoaded();
  return { replaced, inserted, window };
}

if (src) {
  let r = run("/issue.html", "?i=gun_rights");
  ok(r.replaced[0] === "/i/gun_rights", "?i=gun_rights → " + JSON.stringify(r.replaced));
  r = run("/issue.html", "?x=1&i=Health_Drug_Prices&y=2", "#votes");
  ok(r.replaced[0] === "/i/health_drug_prices?x=1&y=2#votes", "keeps other params and hash → " + JSON.stringify(r.replaced));
  r = run("/issue.html", "?i=%67un_rights");
  ok(r.replaced[0] === "/i/gun_rights", "encoded safe key → " + JSON.stringify(r.replaced));

  for (const bad of ["?i=", "?i=../admin", "?i=%2e%2e%2f", "?i=a/b", "?i=%3Cscript%3E", "?i=javascript:alert(1)", "?i=" + "a".repeat(81), "?i=a.b", "?i=%E0%A4%A"]) {
    r = run("/issue.html", bad);
    ok(r.replaced.length === 0, "unsafe key redirected: " + bad + " → " + JSON.stringify(r.replaced));
    ok(r.inserted.length === 1 && r.inserted[0].attrs["data-issue-query-fallback"] === "bad", "unsafe key shows no friendly note: " + bad);
  }
  r = run("/issue.html", "");
  ok(r.replaced.length === 0, "bare /issue.html redirected");
  ok(r.inserted.length === 1 && r.inserted[0].attrs["data-issue-query-fallback"] === "none", "bare /issue.html shows no friendly note");
  ok(r.inserted[0] && /No topic was named/.test(r.inserted[0].children[0].textContent), "no-key note text");

  for (const p of ["/i/gun_rights", "/i/gun_rights/", "/issue/guns"]) {
    r = run(p, "?i=aca_subsidies");
    ok(r.replaced.length === 0 && r.inserted.length === 0, p + " was touched by the forwarder");
  }
}

const keys = JSON.parse(readFileSync(join(ROOT, "db/issue-keys.json"), "utf8")).keys;
ok(keys.length > 0 && keys.every((k) => /^[a-z0-9_-]{1,80}$/.test(k)), "a canonical issue key fails the safe-key rule");

if (failures.length) {
  console.error("✗ issue query redirect: " + failures.length + " failure(s), " + passed + " passed");
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log("✓ issue query redirect: " + passed + " checks passed");
