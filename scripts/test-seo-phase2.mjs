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
  assert.match(leeSum, /data-verbatim="1"/);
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
  assert.match(coxSum, /data-verbatim="1"/);
});

const issue = await serve("/i/ai_regulation", "issue.html");
const issueSum = summaryOf(issue.html);
check(() => {
  assert.ok(issueSum, "issue summary missing");
  assert.match(issueSum, /href="\/p\//);
  assert.match(issueSum, /data-verbatim="1"/);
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

const format = await import(pathToFileURL(path.join(ROOT, "scripts/seo-crawl-format.mjs")).href);
const renderer = await bundleRenderer();
async function bundleRenderer() {
  const file = path.join(tmp, "renderer.mjs");
  execFileSync(path.join(ROOT, "node_modules/.bin/esbuild"), [
    path.join(ROOT, "netlify/lib/seo-crawl.ts"), "--bundle", "--platform=node", "--format=esm", "--outfile=" + file, "--log-level=error",
  ], { stdio: "inherit" });
  return import(pathToFileURL(file).href);
}

check(() => {
  assert.equal(format.verbatimFrom({ text: "“We will cut taxes.”" }, "text", "Mike Lee"), "We will cut taxes.");
  assert.equal(format.verbatimFrom({ text: "Supports cutting taxes." }, "text", "Mike Lee"), "");
  assert.equal(format.verbatimFrom({ text: 'Called the law a "trick".' }, "text", "Mike Lee"), "");
  assert.equal(format.verbatimFrom({ text: "“Today, Senator Mike Lee introduced the bill.”" }, "text", "Mike Lee"), "");
  assert.equal(format.verbatimFrom({ text: "We will cut taxes.", verbatim: true }, "text", "Mike Lee"), "We will cut taxes.");
  assert.equal(format.verbatimFrom({ text: "“We will cut taxes.”", verbatim: false }, "text", "Mike Lee"), "");

  assert.equal(format.plainDescription('The press release states: "Today, Senator Mike Lee introduced the bill."', "Mike Lee"), "The press release states: Today, Senator Mike Lee introduced the bill.");
  assert.equal(format.plainDescription('Called the law a "trick".', "Mike Lee"), 'Called the law a "trick".');

  const html = renderer.personSummary({
    stances: [
      { k: "a", h: "A", q: "We will cut taxes.", vq: 1 },
      { k: "b", h: "B", q: "Supports cutting taxes." },
    ],
    votes: [
      { d: "2026-01-01", pos: "yea", n: "S. 2", t: "S. 2, As Amended" },
      { d: "2026-01-01", pos: "nay", n: "H.J.Res. 131", t: "H.J. Res. 131" },
    ],
  });
  assert.ok(html.includes("“We will cut taxes.”"));
  assert.ok(html.includes('<span class="pdx-seo-description">Supports cutting taxes.</span>'));
  assert.ok(!html.includes("<q>"));
  assert.ok(html.includes(" on S. 2 · As Amended · <time"));
  assert.ok(html.includes(" on H.J.Res. 131 · <time"));

  const words = "Alpha beta gamma delta epsilon zeta eta theta iota kappa. Lambda mu nu xi omicron pi rho.";
  const clipped = format.clip(words, 30);
  assert.ok(clipped.endsWith("…"));
  assert.ok(clipped.length <= 30);
  assert.ok(words.startsWith(clipped.slice(0, -1)));
  assert.equal(words[clipped.length - 1], " ");
  assert.equal(format.clip(words, 60), "Alpha beta gamma delta epsilon zeta eta theta iota kappa…");
  assert.equal(format.clip("Short text.", 60), "Short text.");

  assert.equal(format.voteTitle("S. 22, As Amended", "S. 2"), "S. 22, As Amended");
  assert.equal(format.voteTitle("On Passage of the Bill S. 2", "S. 2", "Example Act"), "Example Act");
});

check(() => {
  for (const dir of ["person", "issue"]) {
    for (const f of fs.readdirSync(path.join(ROOT, "db/seo-crawl", dir))) {
      const shard = JSON.parse(read("db/seo-crawl/" + dir + "/" + f));
      const html = dir === "person" ? renderer.personSummary(shard) : renderer.issueSummary(f.replace(/\.json$/, ""), shard);
      const cards = shard.stances || shard.cards || [];
      const quotes = (html.match(/data-verbatim="1"/g) || []).length;
      const descriptions = (html.match(/class="pdx-seo-description"/g) || []).length;
      assert.equal(quotes, cards.filter((c) => c.vq === 1).length, f + " quote count");
      assert.equal(descriptions, cards.filter((c) => c.vq !== 1).length, f + " description count");
      for (const c of cards) {
        for (const [key, max] of [["q", 420], ["h", 90], ["s", 160]]) {
          if (c[key]) assert.ok(c[key].length <= max, f + " " + key + " length");
        }
      }
      for (const v of shard.votes || []) {
        assert.ok(v.t.length <= 160 && (!v.q || v.q.length <= 140), f + " vote length");
        if (v.n) assert.ok(!format.mentionsBill(v.t, v.n), f + " repeats " + v.n + ": " + v.t);
      }
    }
  }
});

console.log("seo phase 2: " + checks + " checks passed");
