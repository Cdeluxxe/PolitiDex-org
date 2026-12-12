#!/usr/bin/env node
// test-family-landing-shelf.mjs — /i/<family> on issue.html is not a dead end
//
// /i/* is served by issue.html, which ships the desk's builder but not its mount.
// A family key (/i/healthcare and the other twelve cores) used to land there with
// a header, a "See all bills" jump to an anchor a family has no file to hold, and
// a fixed notice promising chips "below" — and nothing below. This pins the fix:
// with no desk mounted, the arrival draws the family's child keys as links.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const FILES = ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js", "issue-map.js",
  "pdx-issue-family.js", "door1-workspace.js", "issue-file.js", "pdx-issue-profile.js"];
const CORES = ["economy_cost_of_living", "immigration_border", "healthcare", "spending_debt_waste",
  "abortion_repro", "guns", "climate_energy", "crime_safety", "election_integrity",
  "checks_and_balances", "education_parental", "civil_rights_culture", "foreign_policy_defense"];

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

function boot(path, opts = {}) {
  const byId = {};
  const mk = (id) => {
    const n = { id: id || "", innerHTML: "", textContent: "", style: {}, attrs: {}, children: [], parentNode: null,
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
      addEventListener() {},
      appendChild(c) { this.children.push(c); c.parentNode = this; if (c.id) byId[c.id] = c; return c; },
      insertBefore(c, ref) { const i = this.children.indexOf(ref); if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); c.parentNode = this; if (c.id) byId[c.id] = c; return c; },
      removeChild(c) { this.children = this.children.filter((x) => x !== c); if (c.id) delete byId[c.id]; },
      querySelector() { return null; }, querySelectorAll() { return []; }, scrollIntoView() {} };
    if (id) byId[id] = n;
    return n;
  };
  const body = mk("body");
  const document = { readyState: "complete", body, head: mk("head"), documentElement: mk("html"), title: "",
    createElement: () => mk(""), getElementById: (id) => byId[id] || null,
    querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} };
  const win = { document, console, navigator: { userAgent: "node" },
    location: { href: "https://politidex.fyi" + path, pathname: path, search: "", hash: "", origin: "https://politidex.fyi" },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {}, removeEventListener() {}, history: { replaceState() {}, pushState() {} },
    fetch: () => Promise.reject(new Error("no network in this test")) };
  win.window = win; win.self = win;
  win.__notices = [];
  win.PDXShareLinks = { notice(id, kicker, message) { win.__notices.push({ id, kicker, message }); return true; } };
  const ctx = vm.createContext(win);
  for (const f of FILES) { try { vm.runInContext(R(f), ctx, { filename: f }); } catch (e) { /* reported by the asserts */ } }
  if (opts.deskMounted && win.PDXDoor1) win.PDXDoor1._deskNode = () => ({ id: "fake-desk" });
  win.__byId = byId;
  return win;
}
const settle = () => new Promise((r) => setTimeout(r, 1500));

for (const core of CORES) {
  const w = boot("/i/" + core);
  await settle();
  const sec = w.__byId["pdx-family-keys"];
  ok(!!sec, "/i/" + core + ": no chip section was drawn on a document with no desk");
  if (!sec) continue;
  ok(sec.getAttribute("data-pdx-family") === core, "/i/" + core + ": the section is stamped for another family");
  const hrefs = [...String(sec.innerHTML).matchAll(/<a class="pdx-family-chip" href="([^"]+)"/g)].map((m) => m[1]);
  const kids = (w.PDXIssueFamily.childrenOf(core) || []).filter((k) => k !== core);
  ok(hrefs.length === kids.length && kids.length > 0,
    "/i/" + core + ": expected " + kids.length + " chips, found " + hrefs.length);
  ok(hrefs.every((h, i) => h === w.PDXIssueFamily.profileUrl(kids[i])),
    "/i/" + core + ": a chip does not point at its child key's own /i/ address");
  ok(!hrefs.includes("/i/" + core), "/i/" + core + ": a chip links back to the family itself");
  ok(!w.__notices.some((n) => n.id === "pdx-issue-family"),
    "/i/" + core + ": the fixed family notice was raised over the chips");
}

// A child key is a file, not a family: no shelf.
{
  const w = boot("/i/healthcare_costs");
  await settle();
  ok(!w.__byId["pdx-family-keys"], "/i/healthcare_costs is a child key and must not draw a family shelf");
}

// Where the desk IS mounted (index.html), its own shelf answers and nothing here runs.
{
  const w = boot("/i/healthcare", { deskMounted: true });
  await settle();
  ok(!w.__byId["pdx-family-keys"], "a document with the desk mounted drew the standalone shelf too");
}

if (failures.length) {
  console.error("✗ family landing shelf: " + failures.length + " failure(s), " + passed + " passed");
  for (const f of failures) console.error("  · " + f);
  process.exit(1);
}
console.log("✓ family landing shelf: " + passed + " checks passed");
