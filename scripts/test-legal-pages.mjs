#!/usr/bin/env node
/**
 * test-legal-pages.mjs — Terms of Use, Privacy, footer links, robots AI opt-out
 * ─────────────────────────────────────────────────────────────────────────────
 * Pins:
 *   1. terms.html and privacy.html exist as public documents with canonicals,
 *      an h1, and the chrome used by about.html.
 *   2. The homepage footer Share column links /terms and /privacy, and still
 *      carries the existing copyright line.
 *   3. netlify.toml rewrites /terms and /privacy (and their trailing slashes)
 *      to the documents.
 *   4. robots.txt still allows ordinary crawlers and still names one sitemap,
 *      and it disallows the listed AI-training / bulk-collection bots
 *      while leaving AI answer and user-fetch bots allowed.
 *   5. No banned wording on the legal pages.
 *
 *   node scripts/test-legal-pages.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

// One shared address: legal-contact.js is the source of truth. Change it there
// when the mailbox moves; this suite fails if the pages drift.
const EMAIL = (R("legal-contact.js").match(/window\.PDX_LEGAL_EMAIL\s*=\s*["']([^"']+)["']/) || [])[1] || "";

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const section = (t) => console.log(`   ── ${t}`);
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ")
  .replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();

const BANNED = /utah-first|equity language|\bequity\b|\bdei\b|underserved/i;
// Training and bulk-collection bots: must stay blocked.
const AI_BOTS = [
  "GPTBot", "CCBot", "Google-Extended",
  "Google-CloudVertexBot", "ClaudeBot", "anthropic-ai", "Claude-Web",
  "Bytespider", "Applebot-Extended", "meta-externalagent",
  "cohere-ai", "Diffbot", "Omgilibot", "Omgili", "Amazonbot", "Ai2Bot",
  "Ai2Bot-Dolma", "YouBot", "ImagesiftBot", "Timpibot",
  "Webzio-Extended",
];
// AI answer and user-fetch bots (middle ground, owner decision Dec 14, 2026):
// must NOT be blocked, so AI answers can quote and link the site.
const ANSWER_BOTS = [
  "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User", "DuckAssistBot", "meta-externalfetcher",
];

section("one shared contact address");
{
  ok(EMAIL, "legal-contact.js does not declare window.PDX_LEGAL_EMAIL");
  ok(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(EMAIL), `legal-contact.js email looks wrong: "${EMAIL}"`);
}

section("terms and privacy are public documents");
{
  for (const [file, slug, heading] of [
    ["terms.html", "terms", "TERMS OF"],
    ["privacy.html", "privacy", "PRIVACY"],
  ]) {
    ok(existsSync(join(ROOT, file)), `${file} is missing`);
    const html = R(file);
    ok(html.includes(`<link rel="canonical" href="https://politidex.fyi/${slug}" />`),
      `${file} canonical is not /${slug}`);
    ok(html.includes('class="pdx-sh-bar"'), `${file} is missing the shell chrome bar`);
    ok(html.includes("/shell-chrome.css"), `${file} does not load shell-chrome.css`);
    ok(html.includes("/css/tailwind.css"), `${file} does not load tailwind`);
    ok(new RegExp(`<h1[^>]*>[\\s\\S]*${heading}`).test(html), `${file} has no ${heading} heading`);
    const text = strip(html);
    ok(!BANNED.test(text), `${file} contains banned wording`);
    ok(!/\[contact email\]/.test(html), `${file} still has the contact-email placeholder`);
    ok(html.includes('src="/legal-contact.js"'), `${file} does not load legal-contact.js`);
    const mailtos = [...html.matchAll(/href="mailto:([^"]+)"/g)].map((m) => m[1]);
    ok(mailtos.length > 0, `${file} has no mailto contact link`);
    ok(mailtos.every((e) => e === EMAIL), `${file} mailto does not match the shared contact address`);
    ok(html.includes(">" + EMAIL + "<"), `${file} does not show the shared contact address`);
  }

  const terms = strip(R("terms.html"));
  ok(/personal/.test(terms) && /educational/.test(terms) && /journalistic/.test(terms),
    "terms do not allow personal, educational and journalistic use");
  ok(/research/.test(terms) && /civic/.test(terms), "terms do not allow research and civic use");
  ok(/attribution|credit/.test(terms) && /link/.test(terms), "terms do not require attribution and a link");
  ok(/scraping/.test(terms), "terms do not forbid bulk scraping");
  // The data and PolitiDex's own summaries are open under CC BY 4.0 (#data-license), so reselling
  // and AI training of that licensed material are no longer forbidden. What stays closed is pinned here.
  const lic = R("terms.html");
  ok(/id="data-license"/.test(lic) && /CC BY 4\.0/.test(terms) && /creativecommons\.org\/licenses\/by\/4\.0/.test(lic),
    "terms have no CC BY 4.0 data license section");
  ok(/Suggested credit line/.test(terms), "terms give no suggested credit line");
  ok(/code/i.test(terms) && /All rights are reserved/.test(terms), "terms do not reserve the site's code");
  ok(/name and logo/.test(terms) && /endorses/.test(terms), "terms do not exclude the name and logo or the endorsement line");
  ok(/private test set/.test(terms), "terms do not keep the held-out test set private");
  ok(/belong to others/.test(terms), "terms do not exclude other people's text and images");
  ok(/User accounts and private data/.test(terms), "terms do not exclude accounts and private data");
  ok(!/Reselling or redistributing/.test(terms), "terms still ban reselling the licensed data");
  const about = R("about.html");
  ok(/id="how-we-score"/.test(about) && /\/terms#data-license/.test(about), "about has no How We Score section linking the data license");
  ok(/href="\/terms#data-license"[^>]*>Data License</.test(R("index.html")), "footer has no Data License link");
  ok(/as your own/.test(terms), "terms do not forbid presenting the work as your own");
  ok(/public domain|public/.test(terms) && /analysis/.test(terms) && /scoring/.test(terms),
    "terms do not separate public records from PolitiDex's work");
  ok(/as is/i.test(terms) && /warrant/.test(terms), "terms have no as-is / no-warranty line");
  ok(/Corrections/.test(R("terms.html")) && /\/evidence#submit/.test(R("terms.html")),
    "terms have no corrections path to Submit Evidence");
  ok(/takedown|copyright/i.test(terms), "terms have no copyright / takedown path");

  const privacy = strip(R("privacy.html"));
  ok(/do not sell/.test(privacy), "privacy does not say we do not sell data");
  ok(/Netlify/.test(R("privacy.html")) && /Firebase/.test(R("privacy.html")),
    "privacy does not name Netlify and Firebase");
  ok(/Stripe/.test(R("privacy.html")) && /Didit/.test(R("privacy.html")) && /Resend/.test(R("privacy.html")),
    "privacy does not name Stripe, Didit and Resend");
  ok(/localStorage|on your device|on-device|this device/.test(privacy),
    "privacy does not describe on-device storage");
  ok(/opt in|opt-in|turn them on/.test(privacy), "privacy does not say the digest is opt-in");
  ok(/delete/.test(privacy), "privacy has no deletion path");
}

section("footer links and copyright");
{
  const index = R("index.html");
  ok(/href="\/terms"[^>]*>Terms of Use</.test(index), "footer Terms of Use is not /terms");
  ok(/href="\/privacy"[^>]*>Privacy</.test(index), "footer Privacy is not /privacy");
  ok(!/href="#"[^>]*>Terms of Use</.test(index), "footer Terms of Use is still a dead hash");
  ok(!/href="#"[^>]*>Privacy</.test(index), "footer Privacy is still a dead hash");
  ok(/PolitiDex LLC 2026/.test(index) && /All Rights Reserved/.test(index),
    "footer is missing the existing copyright line");
}

section("routes");
{
  const toml = R("netlify.toml");
  for (const [from, to] of [
    ["/terms", "/terms.html"],
    ["/terms/", "/terms.html"],
    ["/privacy", "/privacy.html"],
    ["/privacy/", "/privacy.html"],
  ]) {
    const block = new RegExp(
      `from = "${from.replace("/", "\\/")}"\\s+to = "${to.replace("/", "\\/")}"\\s+status = 200`
    );
    ok(block.test(toml), `netlify.toml is missing the ${from} → ${to} rewrite`);
  }
  ok(/X-Robots-Tag = "noimageai"/.test(toml), "netlify.toml lost the site-wide noimageai header");
  ok(!/X-Robots-Tag = "[^"]*\bnoai\b/.test(toml), "netlify.toml sends noai again, which also covers AI answers");
  ok(existsSync(join(ROOT, "ai.txt")), "ai.txt is missing");
  const ai = R("ai.txt");
  ok(/train/.test(ai) && /permission/.test(ai), "ai.txt does not state the training opt-out");
  ok(!/User-Agent: \*\s*\nDisallow: \//.test(ai), "ai.txt disallows every agent, including AI answer bots");
  for (const bot of ["GPTBot", "CCBot", "ClaudeBot", "Google-Extended"]) {
    ok(new RegExp(`User-Agent: ${bot}\\b`).test(ai), `ai.txt does not name training bot ${bot}`);
  }
}

section("robots.txt keeps search, blocks AI crawlers");
{
  const robots = R("robots.txt");
  ok(robots.includes("Sitemap: https://politidex.fyi/sitemap.xml"), "robots.txt lost the sitemap line");
  ok((robots.match(/^Sitemap:/gim) || []).length === 1, "robots.txt no longer has exactly one Sitemap line");
  ok(/^User-agent: \*$/m.test(robots) && /^Allow: \/$/m.test(robots), "robots.txt no longer allows ordinary crawlers");
  ok(/^Disallow:\s*\/api\//m.test(robots), "robots.txt no longer keeps crawlers out of /api/");
  ok(!/^Disallow:\s*\/p\//m.test(robots), "robots.txt disallows person files");
  for (const bot of AI_BOTS) {
    const re = new RegExp(`User-agent:\\s*${bot}\\s*\\nDisallow:\\s*/`, "i");
    ok(re.test(robots), `robots.txt does not disallow ${bot}`);
  }
  for (const bot of ANSWER_BOTS) {
    ok(!new RegExp(`User-agent:\\s*${bot}\\s*\\n`, "i").test(robots),
      `robots.txt names AI answer bot ${bot}; it should fall under User-agent: * and be allowed`);
  }
  // Search engines must remain allowed under the * group, not listed as disallowed.
  for (const bot of ["Googlebot", "Bingbot", "DuckDuckBot"]) {
    ok(!new RegExp(`User-agent:\\s*${bot}\\s*\\nDisallow:\\s*/`, "i").test(robots),
      `robots.txt disallows ${bot}`);
  }
}

if (failures.length) {
  console.error(`✗ legal pages: ${failures.length} failure(s), ${passed} passed\n`);
  failures.forEach((f) => console.error(`   · ${f}`));
  process.exit(1);
}
console.log(`✓ legal pages: terms, privacy, footer, robots — ${passed} assertions passed\n`);
