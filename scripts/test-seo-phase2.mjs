#!/usr/bin/env node
// SEO phase 2: the initial HTML of profile and issue pages carries a visible
// crawlable summary (Word vs Action score and ladder label, stance quotes with
// date and source, recent votes, internal links), Person and BreadcrumbList
// structured data, and the Utah hub. The summary data is sharded, not bundled.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const ORIGIN = "https://politidex.fyi";
let checks = 0;
const check = (fn) => { fn(); checks++; };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "seo-phase2-"));
const out = path.join(tmp, "edge.mjs");
execFileSync(path.join(ROOT, "node_modules/.bin/esbuild"), [
  path.join(ROOT, "netlify/edge-functions/share-preview.ts"),
  "--bundle", "--platform=node", "--format=esm", "--outfile=" + out, "--log-level=error",
], { stdio: "inherit" });
const edge = await import(pathToFileURL(out).href);

const fetched = [];
globalThis.fetch = async (u) => {
  const url = new URL(String(u && u.url ? u.url : u), ORIGIN);
  fetched.push(url.pathname);
  if (url.pathname.startsWith("/db/seo-crawl/")) {
    const file = path.join(ROOT, url.pathname);
    if (fs.existsSync(file)) return new Response(fs.readFileSync(file), { status: 200, headers: { "content-type": "application/json" } });
    return new Response("missing", { status: 404 });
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

function summaryOf(html) {
  const m = html.match(/<section class="pdx-seo-summary"[\s\S]*?<\/section>/);
  return m ? m[0] : "";
}

function ldTypes(html) {
  const types = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(m[1]);
      types.push(j["@type"]);
      assert.ok(!JSON.stringify(j).includes("aggregateRating"), "no ratings");
      assert.ok(!JSON.stringify(j).includes("reviewRating"), "no ratings");
    } catch (e) {
      if (e instanceof assert.AssertionError) throw e;
    }
  }
  return types;
}

check(() => {
  assert.ok(!fs.existsSync(path.join(ROOT, "db/seo-crawl.json")), "monolithic crawl file must not exist");
  const edgeSrc = read("netlify/edge-functions/share-preview.ts") + read("netlify/lib/seo-crawl.ts");
  assert.ok(!/from ["'].*seo-crawl\.json/.test(edgeSrc), "edge must not import the crawl corpus");
  assert.ok(!edgeSrc.includes("pdx-seo-src"), "summary must not use the hidden-text class");
  assert.ok(!/clip:\s*rect|clip-path:\s*inset/.test(read("netlify/lib/seo-crawl.ts")), "summary must not be visually clipped");
});

const lee = await serve("/p/lee", "person.html");
const leeSum = summaryOf(lee.html);
check(() => {
  assert.ok(leeSum, "lee summary missing");
  assert.match(leeSum, /Word vs Action: 71%/);
  assert.match(leeSum, /Mostly backs it up/);
  assert.match(leeSum, /<q>/);
  assert.match(leeSum, /<time datetime="/);
  assert.match(leeSum, /href="https:\/\//);
  assert.match(leeSum, /Recent key votes/);
  assert.match(leeSum, /href="\/b\//);
  assert.match(leeSum, /href="\/i\//);
  assert.match(leeSum, /href="\/utah"/);
  assert.ok(!/hidden|display:\s*none|aria-hidden/.test(leeSum), "summary is visible");
  const header = lee.html.match(/<header id="pdx-crawl-person"[\s\S]*?<\/header>/);
  assert.ok(header && header[0].includes("pdx-seo-summary"), "summary sits inside the visible crawl header");
});
check(() => {
  const types = ldTypes(lee.html);
  assert.ok(types.includes("Person"), "Person schema");
  assert.ok(types.includes("BreadcrumbList"), "Breadcrumb schema");
});
check(() => assert.ok(fetched.includes("/db/seo-crawl/person/lee.json"), "lee request loads only its shard"));

const cox = await serve("/p/cox", "person.html");
const coxSum = summaryOf(cox.html);
check(() => {
  assert.ok(coxSum, "cox summary missing");
  assert.match(coxSum, /Word vs Action: 88%/);
  assert.match(coxSum, /Backed up/);
  assert.match(coxSum, /Recent key actions/);
  assert.match(coxSum, /Signed/);
  assert.match(coxSum, /<q>/);
});

const issue = await serve("/i/ai_regulation", "issue.html");
const issueSum = summaryOf(issue.html);
check(() => {
  assert.ok(issueSum, "issue summary missing");
  assert.match(issueSum, /href="\/p\//);
  assert.match(issueSum, /<q>/);
  assert.match(issueSum, /href="\/b\//);
  assert.ok(ldTypes(issue.html).includes("BreadcrumbList"));
});

check(() => {
  const hub = read("utah.html");
  assert.match(hub, /<link rel="canonical" href="https:\/\/politidex\.fyi\/utah">/);
  assert.match(hub, /id="delegation"/);
  assert.match(hub, /href="\/p\/lee"/);
  assert.match(hub, /href="\/p\/cox"/);
  assert.match(hub, /id="legislature"/);
  assert.match(hub, /id="judges"/);
  assert.match(hub, /BreadcrumbList/);
  assert.match(read("sitemap.xml"), /<loc>https:\/\/politidex\.fyi\/utah<\/loc>/);
  assert.match(read("netlify.toml"), /from = "\/utah"/);
});

check(() => {
  execFileSync(process.execPath, [path.join(ROOT, "scripts/gen-seo-crawl.mjs"), "--check"], { stdio: "pipe" });
});

console.log("seo phase 2: " + checks + " checks passed");
