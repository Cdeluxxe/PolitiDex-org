#!/usr/bin/env node
// SEO phase 3: direct-answer pages, head-to-head comparisons, person and bill
// structured data, lighter profile scripts, and reserved space on topic pages.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const ORIGIN = "https://politidex.fyi";
let checks = 0;
const check = (fn) => { fn(); checks++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "seo-phase3-"));
const out = path.join(tmp, "edge.mjs");
execFileSync(path.join(ROOT, "node_modules/.bin/esbuild"), [
  path.join(ROOT, "netlify/edge-functions/share-preview.ts"),
  "--bundle", "--platform=node", "--format=esm", "--outfile=" + out, "--log-level=error",
  "--metafile=" + path.join(tmp, "meta.json"),
], { stdio: "inherit" });
const edge = await import(pathToFileURL(out).href);
globalThis.fetch = async (u) => {
  const url = new URL(String(u && u.url ? u.url : u), ORIGIN);
  const file = path.join(ROOT, decodeURIComponent(url.pathname));
  if ((url.pathname.startsWith("/db/") || /\.(json|js)$/.test(url.pathname)) && file.startsWith(ROOT + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    return new Response(fs.readFileSync(file), { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response("{}", { status: 503 });
};
async function serve(p, file) {
  const html = read(file);
  const res = await edge.default(new Request(ORIGIN + p), {
    next: async () => new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }),
  });
  return res ? { status: res.status, html: await res.text() } : { status: 200, html, pass: true };
}
function ld(html) {
  const all = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const j = JSON.parse(m[1]);
    assert.ok(!/aggregateRating|reviewRating/.test(m[1]), "no ratings");
    all.push(...(j["@graph"] || [j]));
  }
  return all;
}
const find = (html, type) => ld(html).find((x) => x["@type"] === type);

const manifest = JSON.parse(read("db/seo-answer-pages.json")).urls;
const sitemap = read("sitemap.xml");
const toml = read("netlify.toml");
check(() => {
  for (const u of ["/does-my-senator-vote-the-way-they-talk", "/does-my-representative-vote-the-way-they-talk", "/compare", "/compare/john-curtis-vs-mike-lee"]) {
    assert.ok(manifest.includes(u), u + " missing from manifest");
  }
  assert.equal(new Set(manifest).size, manifest.length);
  assert.ok(!toml.includes('from = "/compare/:slug/"'), "no self-redirecting comparison rule");
  assert.ok(!toml.includes('from = "/compare/:slug"'), "unknown comparisons must return 404");
  for (const u of manifest.filter((x) => x.startsWith("/compare/"))) assert.ok(read(u.slice(1) + ".html").includes("<h1"), u);
  assert.ok(read("issue-file.js").includes("data-pdx-loading"));
  for (const u of ["/does-my-senator-vote-the-way-they-talk", "/does-my-representative-vote-the-way-they-talk", "/compare"]) {
    assert.ok(toml.includes('from = "' + u + '"'), u + " route");
    assert.ok(read("index.html").includes('href="' + u + '"'), "homepage links " + u);
    assert.ok(read("utah.html").includes(u.replace(/"/g, "")), "Utah hub links " + u);
  }
});

const titles = new Set();
for (const u of manifest) {
  check(() => {
    const file = u.slice(1) + ".html";
    const html = read(file);
    assert.ok(sitemap.includes("<loc>" + ORIGIN + u + "</loc>"), u + " in sitemap");
    assert.ok(html.includes('<link rel="canonical" href="' + ORIGIN + u + '">'), u + " canonical");
    assert.equal((html.match(/<h1>/g) || []).length, 1, u + " one h1");
    const title = (html.match(/<title>(.*?)<\/title>/) || [])[1];
    assert.ok(title && !titles.has(title), u + " unique title");
    titles.add(title);
    assert.ok(!/noindex/i.test(html), u + " indexable");
    assert.ok(!/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*<p\b/i.test(html), u + " nested paragraphs");
    assert.ok(!/\b(undefined|NaN)\b/.test(html.replace(/<style>[\s\S]*?<\/style>/, "")), u + " undefined content");
    assert.ok(find(html, "WebPage") && find(html, "BreadcrumbList"), u + " structured data");
    if (u.startsWith("/compare/")) assert.equal(ld(html).filter((x) => x["@type"] === "Person").length, 2, u + " people");
    for (const m of html.matchAll(/href="(\/(?:compare|does-my-(?:senator|representative)-vote-the-way-they-talk)(?:\/[a-z0-9-]+)?)(?:#[^"]*)?"/g)) {
      assert.ok(manifest.includes(m[1]), u + " broken link " + m[1]);
    }
  });
}
check(() => {
  const senators = read("does-my-senator-vote-the-way-they-talk.html");
  const roster = JSON.parse(read("db/federal-reps-by-district.json")).members.filter((m) => m.role === "senator");
  for (const m of roster) assert.ok(senators.includes('href="/p/' + encodeURIComponent(m.id) + '"'), m.name);
  const cmp = read("compare/john-curtis-vs-mike-lee.html");
  const wva = JSON.parse(read("db/compass-wva-scores.json"));
  const p = wva.people.lee;
  assert.ok(cmp.includes("<strong>" + Math.round(p.lenses[p.def || "focused"][0]) + "%</strong>"));
});

const lee = await serve("/p/lee", "person.html");
check(() => {
  const p = find(lee.html, "Person");
  assert.ok(p && p.sameAs.includes("https://bioguide.congress.gov/search/bio/L000577"));
  assert.equal(p["@id"], ORIGIN + "/p/lee#person");
  assert.equal(find(lee.html, "ProfilePage").mainEntity["@id"], p["@id"]);
  assert.ok(lee.html.includes('href="/does-my-senator-vote-the-way-they-talk#ut"'));
});

const billKey = "117|H.R. 1";
const bill = await serve("/b/117/" + encodeURIComponent("H.R. 1"), "bill.html");
check(() => {
  const b = find(bill.html, "Legislation");
  assert.ok(b, "federal bill Legislation schema");
  assert.equal(b.alternateName, "H.R. 1");
  assert.equal(b.url, ORIGIN + "/b/117/" + encodeURIComponent(billKey.split("|")[1]));
  assert.equal(b.legislationJurisdiction, "US");
  assert.equal(b.legislationIdentifier, "H.R. 1");
  assert.ok(find(bill.html, "BreadcrumbList"));
});
const docs = JSON.parse(read("db/bill-docs.json")).docs;
const utahKey = Object.keys(docs).find((k) => /^utah/i.test(docs[k].c));
check(() => assert.ok(utahKey));
{
  const [s, n] = utahKey.split("|");
  const u = await serve("/b/" + encodeURIComponent(s) + "/" + encodeURIComponent(n), "bill.html");
  check(() => {
    const b = find(u.html, "Legislation");
    assert.ok(b, "Utah bill Legislation schema");
    assert.equal(b.legislationJurisdiction, "US-UT");
  });
}
const missing = await serve("/b/117/" + encodeURIComponent("H.R. 999999"), "bill.html");
check(() => assert.ok(!find(missing.html, "Legislation"), "unknown bill has no Legislation schema"));

const issue = await serve("/i/ai_regulation", "issue.html");
check(() => {
  const t = issue.html.match(/<template id="pdx-issue-nav" data-key="ai_regulation">([\s\S]*?)<\/template>/);
  assert.ok(t, "topic navigation ships in initial HTML");
  assert.ok(t[1].includes('id="pdx-issue-subtopic-core"'));
  assert.ok(find(issue.html, "CollectionPage"));
  assert.match(issue.html, /id="pdx-issue-stability"/);
  assert.match(issue.html, /#pdx-compass-dockctl\{position:fixed/);
  assert.match(read("issue-file.js"), /mountInitialTopicNav\(k\)/);
  assert.match(read("issue-file.css"), /#pdx-issue-file-ledger \{ min-height: 250px/);
});

check(() => {
  const meta = JSON.parse(fs.readFileSync(path.join(tmp, "meta.json"), "utf8"));
  for (const input of Object.keys(meta.inputs)) {
    assert.ok(!input.includes("db/seo-crawl/") && !input.endsWith("db/seo-answer-pages.json"), "edge bundled " + input);
  }
  const person = read("person.html");
  assert.ok(person.includes('src="/district-board-links.js"'));
  assert.ok(!person.includes('src="/district-board.js"'));
  assert.ok(fs.statSync(path.join(ROOT, "district-board-links.js")).size < fs.statSync(path.join(ROOT, "district-board.js")).size);

  const boot = (f) => {
    const win = makeSandbox();
    const ctx = vm.createContext(win);
    vm.runInContext(read("seated-member.js"), ctx);
    vm.runInContext(read(f), ctx);
    return win.PDXDistrictBoard;
  };
  const full = boot("district-board.js"), lite = boot("district-board-links.js");
  const ids = new Set(["", "lee", "mitt_romney"]);
  for (const b of Object.values(full.BOARDS)) if (b.pid) ids.add(b.pid);
  for (let n = 1; n <= 4; n++) ids.add(String(n));
  for (const id of ids) {
    assert.equal(lite.personLinkHtml(id), full.personLinkHtml(id), "board link " + id);
    assert.equal(lite.generalLinksHtml(id), full.generalLinksHtml(id), "general links " + id);
  }
});

let pwaTemp;
check(() => {
  // Every public document must be accepted by the build step that minifies assets.
  const t = fs.mkdtempSync(path.join(os.tmpdir(), "seo-phase3-pwa-"));
  const files = ["utah.html", "compare.html", "compare/john-curtis-vs-mike-lee.html"].map((f, i) => {
    const d = path.join(t, i + ".html");
    fs.writeFileSync(d, read(f));
    return d;
  });
  pwaTemp = { t, files };
});
{
  const { addPwa } = await import(pathToFileURL(path.join(ROOT, "scripts/pwa-build.mjs")).href);
  check(() => {
    addPwa(pwaTemp.t, pwaTemp.files);
    for (const f of pwaTemp.files) assert.ok(fs.readFileSync(f, "utf8").includes('rel="manifest"'));
  });
  fs.rmSync(pwaTemp.t, { recursive: true, force: true });
}
check(() => {
  for (const g of ["gen-seo-crawl.mjs", "gen-seo-answers.mjs", "gen-district-board-links.mjs"]) {
    assert.ok(read("scripts/generators.mjs").includes('"' + g + '"'), g + " registered");
    execFileSync(process.execPath, [path.join(ROOT, "scripts", g), "--check"], { stdio: "pipe" });
  }
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log("seo phase 3: " + checks + " checks passed");
