#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-public-read-limits.mjs — per-visitor ceiling on the public read APIs
// ─────────────────────────────────────────────────────────────────────────────
// The write limiter already meters anonymous POSTs. The public read surfaces
// (voting record, stance cards, published vote actions, the changes feed,
// coverage pages, Evidence Locker GETs, digest builds) now share one per-IP
// bucket: 120/minute and 5,000/day. This file checks the policy itself, the
// 429 shape, the exemptions, fail-open, and that each confirmed endpoint is
// wired — without touching Postgres.
//
//   node scripts/test-public-read-limits.mjs

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  READ_LIMIT_ENDPOINT,
  READ_LIMIT_MINUTE,
  READ_LIMIT_DAY,
  READ_LIMIT_ERROR,
  readLimitError,
  wantsHtml,
  isInternalReadRequest,
  enforcePublicReadLimits,
} from "../netlify/lib/public-read-limits.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) =>
  ok(a === b, `${msg} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) =>
  ok(hay.includes(needle), msg);
const section = (t) => console.log(`\n── ${t}`);

function req(url, headers = {}) {
  return new Request(url, { headers });
}

function json429(retryAfter, body) {
  return new Response(JSON.stringify(body), {
    status: 429,
    headers: { "content-type": "application/json", "retry-after": String(retryAfter) },
  });
}

async function run(reqOrUrl, deps) {
  const r = typeof reqOrUrl === "string" ? req(reqOrUrl) : reqOrUrl;
  return enforcePublicReadLimits(r, {
    tooManyRequests: (retryAfter, opts) => json429(retryAfter, { error: opts.error, retryAfter, html: !!opts.html }),
    ...deps,
  });
}

// ═════════════════════════════════════════════════════════════════════════════
section("1 · ceilings");

eq(READ_LIMIT_ENDPOINT, "public-read", "one shared bucket across the wired read APIs");
eq(READ_LIMIT_MINUTE.max, 120, "120 requests per minute");
eq(READ_LIMIT_MINUTE.windowSeconds, 60, "the short window is one minute");
eq(READ_LIMIT_DAY.max, 5000, "5,000 requests per day");
eq(READ_LIMIT_DAY.windowSeconds, 86400, "the long window is one day");
eq(readLimitError(1), READ_LIMIT_ERROR, "a short wait uses the minute-scale message");
eq(readLimitError(60), READ_LIMIT_ERROR, "exactly a minute still uses that message");
ok(readLimitError(300).includes("few minutes"), "a longer wait does not say 'in a minute'");
ok(readLimitError(4000).includes("later"), "a daily-cap wait says to try later");

// ═════════════════════════════════════════════════════════════════════════════
section("2 · under the limit passes; over the limit is 429 with Retry-After");

let seen = null;
const under = await run("https://politidex.fyi/api/stated-positions", {
  clientIp: () => "203.0.113.9",
  checkLimits: async (endpoint, actors) => {
    seen = { endpoint, actors };
    return { ok: true, retryAfter: 1 };
  },
});
eq(under, null, "a request under the ceiling is allowed");
eq(seen.endpoint, "public-read", "the counter is the shared public-read bucket");
eq(seen.actors.length, 2, "both the minute and the day ceilings are checked");
eq(seen.actors[0].cls, "ip", "the minute actor is classed 'ip'");
eq(seen.actors[0].id, "203.0.113.9", "the minute actor is the client IP");
eq(seen.actors[0].limit.max, 120, "the minute actor uses the 120/min ceiling");
eq(seen.actors[1].cls, "ip-day", "the day actor is a distinct class, so the buckets cannot collide");
eq(seen.actors[1].limit.max, 5000, "the day actor uses the 5,000/day ceiling");

const over = await run(req("https://politidex.fyi/api/stated-positions", {
  "x-nf-client-connection-ip": "198.51.100.4",
}), {
  clientIp: (r) => r.headers.get("x-nf-client-connection-ip") || "",
  checkLimits: async () => ({ ok: false, retryAfter: 42 }),
});
ok(over instanceof Response, "a tripped limit returns a Response");
eq(over.status, 429, "the status is 429");
eq(over.headers.get("retry-after"), "42", "Retry-After carries the remaining window");
const overBody = await over.json();
eq(overBody.error, READ_LIMIT_ERROR, "the JSON body uses the friendly read message");
eq(overBody.retryAfter, 42, "the body also names the wait");
eq(overBody.html, false, "a JSON API is not answered as HTML");

const htmlOver = await run("https://politidex.fyi/changes", {
  clientIp: () => "198.51.100.4",
  checkLimits: async () => ({ ok: false, retryAfter: 12 }),
  tooManyRequests: (retryAfter, opts) => json429(retryAfter, { error: opts.error, html: !!opts.html }),
});
const htmlBody = await htmlOver.json();
eq(htmlBody.html, true, "/changes is answered as an HTML 429, not a raw JSON page");
ok(wantsHtml(req("https://politidex.fyi/api/committee-page/hsag00")), "/api/committee-page is an HTML document");
ok(wantsHtml(req("https://politidex.fyi/committee/hsag00")), "/committee/<code> is an HTML document");
ok(!wantsHtml(req("https://politidex.fyi/api/changes")), "/api/changes stays JSON");

// ═════════════════════════════════════════════════════════════════════════════
section("3 · admin and internal requests are exempt");

let checked = 0;
const admin = await run(req("https://politidex.fyi/api/voting-record/member/x"), {
  clientIp: () => "203.0.113.9",
  isAdmin: async () => true,
  checkLimits: async () => { checked++; return { ok: false, retryAfter: 9 }; },
});
eq(admin, null, "a curator request is not limited");
eq(checked, 0, "the counter is not touched for a curator request");

checked = 0;
const internal = await run(req("https://politidex.fyi/api/stated-positions", {
  "x-nf-event": "schedule",
}), {
  clientIp: () => "203.0.113.9",
  checkLimits: async () => { checked++; return { ok: false, retryAfter: 9 }; },
});
eq(internal, null, "a scheduled-function invoke is not limited");
eq(checked, 0, "the counter is not touched for an internal invoke");
ok(isInternalReadRequest(req("https://x/", { "x-netlify-event": "schedule" })), "x-netlify-event is also treated as internal");
ok(!isInternalReadRequest(req("https://x/")), "a bare visitor request is not internal");

const visitor = await run(req("https://politidex.fyi/api/stated-positions", {
  authorization: "Bearer not-an-admin",
}), {
  clientIp: () => "203.0.113.9",
  isAdmin: async () => false,
  checkLimits: async () => ({ ok: false, retryAfter: 8 }),
});
eq(visitor.status, 429, "a non-admin bearer token is still limited");

// ═════════════════════════════════════════════════════════════════════════════
section("4 · fail open");

const thrown = await run("https://politidex.fyi/api/stated-positions", {
  clientIp: () => "203.0.113.9",
  checkLimits: async () => { throw new Error("counter table unreachable"); },
});
eq(thrown, null, "an unreachable counter allows the request");

const adminThrows = await run("https://politidex.fyi/api/stated-positions", {
  clientIp: () => "203.0.113.9",
  isAdmin: async () => { throw new Error("certs down"); },
  checkLimits: async () => { throw new Error("also down"); },
});
eq(adminThrows, null, "a thrown helper still fails open rather than 500ing the page");

// ═════════════════════════════════════════════════════════════════════════════
section("5 · IP is read the same way the write limiter does");

const rl = R("netlify/lib/rate-limit.ts");
has(rl, 'req.headers.get("x-nf-client-connection-ip")', "clientIp prefers x-nf-client-connection-ip");
has(rl, 'req.headers.get("x-forwarded-for")', "clientIp falls back to x-forwarded-for");
has(rl, "export async function limitPublicRead", "rate-limit.ts exposes limitPublicRead");
has(rl, "enforcePublicReadLimits", "limitPublicRead reuses the shared policy");
has(rl, "public-read limiter unavailable, allowing", "limitPublicRead fails open in writing");
has(R("netlify/lib/public-read-limits.mjs"), "we do not add another",
  "checkLimits has no burst parameter and we do not invent one");

// ═════════════════════════════════════════════════════════════════════════════
section("6 · each confirmed endpoint is wired");

const wired = [
  ["netlify/functions/voting-record.mts", "limitPublicRead", "/api/voting-record/*"],
  ["netlify/functions/stated-positions.mts", "limitPublicRead", "/api/stated-positions"],
  ["netlify/functions/vote-actions-published.mts", "limitPublicRead", "/api/vote-actions/published"],
  ["netlify/functions/vote-actions-bill.mts", "limitPublicRead", "/api/vote-actions/bill"],
  ["netlify/functions/changes-feed.mts", "limitPublicRead", "/changes and /api/changes"],
  ["netlify/functions/person-coverage.mts", "limitPublicRead", "/api/person-coverage and /api/bill-cosponsors"],
  ["netlify/functions/committee-page.mts", "limitPublicRead", "/api/committee-page/:code"],
  ["netlify/functions/evidence-locker-items.mts", "limitPublicRead", "Evidence Locker GET"],
  ["netlify/functions/pdx-digest.mts", "limitPublicRead", "digest builds (POST /)"],
];
for (const [file, needle, label] of wired) {
  const src = R(file);
  has(src, needle, `${label} calls ${needle}`);
  has(src, "if (limited) return limited", `${label} returns the 429 when the limiter trips`);
}

const locker = R("netlify/functions/evidence-locker-items.mts");
const flagStart = locker.indexOf("async function flag");
const flagFn = locker.slice(flagStart, locker.indexOf("export default", flagStart));
has(flagFn, 'checkLimits("dirkey-flag"', "Locker POST keeps its own tighter dirkey-flag limit");
ok(!flagFn.includes("limitPublicRead"), "Locker POST is not remetered by the public-read ceiling");
ok(locker.indexOf("limitPublicRead") > locker.indexOf('req.method !== "GET"'), "Locker GET is the path that calls limitPublicRead");

const digest = R("netlify/functions/pdx-digest.mts");
ok(!/if \(path === "\/prefs"\)[\s\S]{0,200}limitPublicRead/.test(digest), "prefs is not on the public-read meter");
ok(!/if \(path === "\/seen"\)[\s\S]{0,200}limitPublicRead/.test(digest), "the seen watermark is not on the public-read meter");
ok(!/path === "\/unsubscribe"[\s\S]{0,400}limitPublicRead/.test(digest), "one-click unsubscribe is not on the public-read meter");
ok(/if \(path === "" \|\| path === "\/"\)[\s\S]{0,400}limitPublicRead/.test(digest), "digest builds are metered");

const committee = R("netlify/functions/committee-page.mts");
ok(!/vote-actions-db|getDatabase|fetch\(/.test(committee),
  "the committee page still has no static database or fetch( in its own file");
has(committee, "await import(", "the committee page loads the limiter dynamically so a counter outage cannot break the module");

const provisions = R("netlify/functions/bill-provisions.mts");
ok(!provisions.includes("limitPublicRead"),
  "bill-provisions is a background worker, not a public read API, and is not wired");

// Existing write 429 copy is unchanged when no opts are passed.
const tmr = rl.slice(rl.indexOf("export function tooManyRequests"));
has(tmr, "Too many requests. Give it a moment and try again.", "the write-route 429 message is unchanged");

console.log(`\n${failures.length ? "✗" : "✓"} ${passed} passed, ${failures.length} failed`);
for (const f of failures) console.log(`   ✗ ${f}`);
process.exit(failures.length ? 1 : 0);
