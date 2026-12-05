#!/usr/bin/env node
// aipac-fec-dryrun.mjs — run the AIPAC PAC / UDP pull against the live OpenFEC
// API from a laptop, READ-ONLY. Writes nothing to Blobs or the database; the
// record goes to --out (a local JSON file) and a summary is printed.
//
//   FEC_API_KEY=<key> node scripts/aipac-fec-dryrun.mjs [--out record.json] [--cache <dir>]
//
// With no FEC_API_KEY it falls back to the public DEMO_KEY (heavily rate
// limited), reads one stream at a time, waits out HTTP 429 and keeps every
// response in --cache so a rerun resumes instead of starting over.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { makeGetter } from "../netlify/lib/fec-engine-core.mjs";
import { cyclesFor, pullAipacFec, summaryLine } from "../netlify/lib/aipac-fec-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const one = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const out = one("--out", "aipac-fec-record.json");
const cacheDir = one("--cache", "");
const key = process.env.FEC_API_KEY || "";
const demo = !key;
if (cacheDir) mkdirSync(cacheDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// A cached, throttle-tolerant fetch with the same shape as the global one.
async function cachedFetch(url, init) {
  const id = createHash("sha1").update(url.replace(/api_key=[^&]*/, "")).digest("hex");
  const file = cacheDir ? join(cacheDir, id + ".json") : "";
  if (file && existsSync(file)) return new Response(readFileSync(file, "utf8"), { status: 200, headers: { "content-type": "application/json" } });
  for (let tries = 0; ; tries++) {
    const res = await fetch(url, init);
    if (res.status === 429 && demo && tries < 12) { console.error("429 from OpenFEC (DEMO_KEY limit) — waiting 5 minutes"); await sleep(300000); continue; }
    if (res.ok && file) { const body = await res.text(); writeFileSync(file, body); return new Response(body, { status: 200, headers: res.headers }); }
    return res;
  }
}

const ids = JSON.parse(readFileSync(join(ROOT, "db/person-fec-ids.json"), "utf8")).people;
const meter = { calls: 0, remaining: null };
const get = makeGetter(cachedFetch, key || "DEMO_KEY", meter);
const record = await pullAipacFec({ get, ids, cycles: cyclesFor(), meter, budgetMs: demo ? 6 * 3600_000 : 24000, sequential: demo, rateFloor: demo ? -1 : undefined, log: (l) => console.error(l) });
writeFileSync(out, JSON.stringify(record, null, 1));
console.log(summaryLine(record) + ` · ${meter.calls} API calls (cached responses not counted)`);
console.log("totals:", JSON.stringify(record.totals));
console.log("excluded (earmarks / memo):", JSON.stringify(record.excluded));
console.log(`wrote ${out}`);
