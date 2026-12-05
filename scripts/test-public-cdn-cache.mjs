#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-public-cdn-cache.mjs — CDN headers for anonymous public GET responses
// ─────────────────────────────────────────────────────────────────────────────
//   node scripts/test-public-cdn-cache.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  publicCdnHeaders, looksLikeUsageExceeded, isUncacheableStatus,
  CDN_DEFAULT, CDN_COMMITTEE, CDN_SHORT,
} from "../netlify/lib/public-cdn-cache.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  ✗ " + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n      got  ${JSON.stringify(a)}\n      want ${JSON.stringify(b)}`);
const section = (t) => console.log("── " + t);

section("1. helper");
const ok200 = publicCdnHeaders({ status: 200, cacheControl: "public, max-age=300", varyQuery: true });
eq(ok200["cache-control"], "public, max-age=300", "browser cache-control is unchanged on a 200");
eq(ok200["netlify-cdn-cache-control"], CDN_DEFAULT, "a 200 gets the default CDN header");
eq(ok200["netlify-vary"], "query", "varyQuery keys the CDN by query string");

const noVary = publicCdnHeaders({ status: 200, cacheControl: "public, max-age=600", cdn: CDN_COMMITTEE });
eq(noVary["netlify-cdn-cache-control"], CDN_COMMITTEE, "committee pages can use a longer CDN life");
ok(!("netlify-vary" in noVary), "no Netlify-Vary when the body does not depend on the query");

const swr = publicCdnHeaders({ status: 200, cacheControl: "public, max-age=60, stale-while-revalidate=300", varyQuery: true });
eq(swr["cache-control"], "public, max-age=60, stale-while-revalidate=300", "existing stale-while-revalidate is kept");

const notMod = publicCdnHeaders({ status: 304, cacheControl: "public, max-age=60, stale-while-revalidate=300", varyQuery: true });
eq(notMod["netlify-cdn-cache-control"], CDN_DEFAULT, "a 304 gets the same CDN header");

const err500 = publicCdnHeaders({ status: 500, body: { error: "Server error" }, cacheControl: "public, max-age=60" });
eq(err500, { "cache-control": "no-store", "netlify-cdn-cache-control": "no-store" }, "a 500 is no-store on browser and CDN");

const exceeded = publicCdnHeaders({ status: 200, body: { error: "usage_exceeded" }, cacheControl: "public, max-age=60" });
eq(exceeded, { "cache-control": "no-store", "netlify-cdn-cache-control": "no-store" }, "usage_exceeded is never cached, even on a 200");
ok(looksLikeUsageExceeded({ detail: "compute usage_exceeded" }), "usage_exceeded is detected in a body object");
ok(isUncacheableStatus(503) && isUncacheableStatus(429) && isUncacheableStatus(405) && !isUncacheableStatus(200) && !isUncacheableStatus(404), "5xx, 429 and 405 are uncacheable; 200 and 404 are not");

const nos = publicCdnHeaders({ status: 302, cacheControl: "no-store" });
eq(nos, { "cache-control": "no-store", "netlify-cdn-cache-control": "no-store" }, "an existing no-store stays no-store at the CDN");

const four = publicCdnHeaders({ status: 400, cacheControl: "no-store" });
eq(four["cache-control"], "no-store", "a 400 with no-store stays no-store");
ok(!four["netlify-cdn-cache-control"] || four["netlify-cdn-cache-control"] === "no-store", "a 400 is not stored at the CDN as a success");

const notFound = publicCdnHeaders({ status: 404, cacheControl: "public, max-age=60", varyQuery: true });
eq(notFound["cache-control"], "public, max-age=60", "a 404 keeps its browser cache-control");
ok(!("netlify-cdn-cache-control" in notFound), "a 404 is not stored at the CDN");

const short = publicCdnHeaders({ status: 200, cacheControl: "public, max-age=60", cdn: CDN_SHORT });
eq(short["netlify-cdn-cache-control"], CDN_SHORT, "a partial feed can use a short CDN life");

section("2. wiring — listed public GET endpoints use the helper");
const files = {
  "netlify/functions/voting-record.mts": { vary: true, keep: ["public, max-age=60", "stale-while-revalidate=300", 'versionKnown ? "public, max-age=300" : "no-store"'] },
  "netlify/functions/stated-positions.mts": { vary: true, keep: ['"public, max-age=300"'] },
  "netlify/functions/person-coverage.mts": { vary: true, keep: ['"public, max-age=300"'] },
  "netlify/functions/vote-actions-published.mts": { vary: true, keep: ['"public, max-age=300"'] },
  "netlify/functions/vote-actions-bill.mts": { vary: true, keep: ['"public, max-age=300"'] },
  "netlify/functions/changes-feed.mts": { vary: false, keep: ['"public, max-age=300"', '"public, max-age=60"'] },
  "netlify/functions/committee-page.mts": { vary: false, keep: ['"public, max-age=600"', '"public, max-age=300"'], cdn: "CDN_COMMITTEE" },
};
for (const [f, exp] of Object.entries(files)) {
  const src = R(f);
  ok(/from "\.\.\/lib\/public-cdn-cache\.mjs"/.test(src), `${f} imports the helper`);
  ok(/publicCdnHeaders\(/.test(src), `${f} calls publicCdnHeaders`);
  if (exp.vary) ok(/varyQuery:\s*true/.test(src), `${f} varies by query`);
  for (const s of exp.keep) ok(src.includes(s), `${f} keeps ${s}`);
}
const vr = R("netlify/functions/voting-record.mts");
ok(/cacheControl: packCacheControl/.test(vr), "voting-record pack still uses packCacheControl");
ok(/status: 302[\s\S]*cacheControl: "no-store"/.test(vr), "the pack redirect stays no-store");
ok(/status: 503[\s\S]*cacheControl: "no-store"/.test(R("netlify/functions/stated-positions.mts")) || /status: 503[\s\S]*publicCdnHeaders\(\{ status: 503/.test(R("netlify/functions/stated-positions.mts")), "stated-positions 503 is no-store");

const rl = R("netlify/lib/rate-limit.ts");
ok(/"netlify-cdn-cache-control": "no-store"/.test(rl) && /"cache-control": "no-store"/.test(rl), "a 429 is no-store in the browser and at the CDN");

ok(!/CACHE_NAME|sw\.js/.test(R("netlify/lib/public-cdn-cache.mjs")), "the helper does not touch the service worker");

console.log(`\n${fail ? "FAIL" : "OK"} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
