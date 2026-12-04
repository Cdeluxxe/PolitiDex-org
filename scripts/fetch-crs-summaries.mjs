#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// fetch-crs-summaries.mjs — write official CRS summaries for mandate bills
// ─────────────────────────────────────────────────────────────────────────────
//   node scripts/fetch-crs-summaries.mjs
//   node scripts/fetch-crs-summaries.mjs --cache <dir>   reuse BILLSTATUS XML
//   node scripts/fetch-crs-summaries.mjs --check         exit 1 if the committed
//                                                         file is missing a
//                                                         source bill (no network)
//
// Preferred source: Congress.gov GET /v3/bill/{congress}/{type}/{number}/summaries
// when CONGRESS_GOV_API_KEY (or CONGRESS_API_KEY) is set. Otherwise GovInfo
// BILLSTATUS, which already carries the same CRS <summaries> block (public, no
// key) — the same records gen-mandate-bills.mjs fetches. A bill with no summary
// is skipped, not invented. Writes db/crs-bill-summaries.json (canonical) and
// crs-bill-summaries.json (the slimmer public file the bill panel may fetch).
//
// Display only. No score, no mapping, no production writes.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCitation } from "./gen-mandate-bills.mjs";
import {
  apiKey, billKey, billstatusUrl, parseApiSummaries, parseBillstatusSummaries,
  pickLatest, recordOf, renderFile, renderPublic, sourcePageUrl, summariesApiUrl,
  targetKeys,
} from "./crs-summary-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "db/mandate-bills-source.json");
const DOCS = path.join(ROOT, "db/bill-docs.json");
const OUT_DB = path.join(ROOT, "db/crs-bill-summaries.json");
const OUT_PUB = path.join(ROOT, "crs-bill-summaries.json");

const argv = process.argv.slice(2);
const CHECK = argv.includes("--check");
const cacheIdx = argv.indexOf("--cache");
const cacheDir = cacheIdx === -1 ? "" : argv[cacheIdx + 1];

function todayISO() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function keysFromSource() {
  const src = JSON.parse(fs.readFileSync(SRC, "utf8"));
  const docs = fs.existsSync(DOCS) ? JSON.parse(fs.readFileSync(DOCS, "utf8")) : { docs: {} };
  return targetKeys(src, docs);
}

function titleFor(key) {
  // Prefer the generated mandate-bills display title, then the reviewed source
  // has none; bill-docs is the page title.
  const [congress, ...rest] = key.split("|");
  const cit = rest.join("|");
  const mb = path.join(ROOT, "mandate-bills.json");
  if (fs.existsSync(mb)) {
    const data = JSON.parse(fs.readFileSync(mb, "utf8"));
    for (const m of Object.values(data.mandates || {})) {
      for (const b of m.bills || []) {
        if (Number(b.congress) === Number(congress) && String(b.cit).replace(/\s+/g, " ").trim() === cit) {
          return b.title || "";
        }
      }
    }
  }
  const docs = fs.existsSync(DOCS) ? JSON.parse(fs.readFileSync(DOCS, "utf8")).docs || {} : {};
  return (docs[key] && docs[key].t) || "";
}

if (CHECK) {
  const want = new Set(keysFromSource());
  if (!fs.existsSync(OUT_DB)) {
    console.error("✗ db/crs-bill-summaries.json is missing — run node scripts/fetch-crs-summaries.mjs");
    process.exit(1);
  }
  const got = JSON.parse(fs.readFileSync(OUT_DB, "utf8"));
  const have = new Set(Object.keys(got.bills || {}));
  // A bill CRS has not written up is allowed to be missing; --check only
  // fails when the file itself is absent or malformed, or when a stored
  // entry no longer names a mandate / packed-in bill.
  const orphan = [...have].filter((k) => !want.has(k));
  if (!got.bills || typeof got.bills !== "object") {
    console.error("✗ db/crs-bill-summaries.json has no bills map");
    process.exit(1);
  }
  if (orphan.length) {
    console.error(`✗ db/crs-bill-summaries.json has ${orphan.length} bill(s) no longer on a mandate card: ${orphan.slice(0, 5).join(", ")}`);
    process.exit(1);
  }
  console.log(`✓ crs summaries: ${have.size} bills on file, ${want.size - have.size} mandate bills with no CRS summary`);
  process.exit(0);
}

async function readUrl(url, accept) {
  const res = await fetch(url, { headers: { accept: accept || "*/*" } });
  const body = await res.text();
  return { ok: res.ok, status: res.status, body };
}

function cachePath(congress, cit) {
  if (!cacheDir) return "";
  const p = parseCitation(cit);
  return path.join(cacheDir, `BILLSTATUS-${Number(congress)}${p.code}${p.num}.xml`);
}

async function fromApi(congress, cit, key) {
  const url = summariesApiUrl(congress, cit) + `&api_key=${encodeURIComponent(key)}`;
  const r = await readUrl(url, "application/json");
  if (!r.ok) throw new Error(`${cit}: Congress.gov summaries HTTP ${r.status}`);
  let json;
  try { json = JSON.parse(r.body); } catch (e) { throw new Error(`${cit}: Congress.gov summaries were not JSON`); }
  return pickLatest(parseApiSummaries(json));
}

async function fromBillstatus(congress, cit) {
  const cp = cachePath(congress, cit);
  if (cp && fs.existsSync(cp)) {
    return pickLatest(parseBillstatusSummaries(fs.readFileSync(cp, "utf8")));
  }
  const r = await readUrl(billstatusUrl(congress, cit), "application/xml");
  if (!r.ok) throw new Error(`${cit}: BILLSTATUS HTTP ${r.status}`);
  if (cp) {
    fs.mkdirSync(path.dirname(cp), { recursive: true });
    fs.writeFileSync(cp, r.body);
  }
  return pickLatest(parseBillstatusSummaries(r.body));
}

async function main() {
  const key = apiKey();
  const source = key ? "congress.gov-api" : "govinfo-billstatus";
  const keys = keysFromSource();
  const fetchedOn = todayISO();
  const records = {};
  let found = 0, missing = 0, failed = 0;
  for (const k of keys) {
    const [congress, ...rest] = k.split("|");
    const cit = rest.join("|");
    try {
      const cached = !key && !!(cachePath(congress, cit) && fs.existsSync(cachePath(congress, cit)));
      const picked = key ? await fromApi(congress, cit, key) : await fromBillstatus(congress, cit);
      const rec = recordOf({ congress, cit, title: titleFor(k), picked, source, fetchedOn });
      if (rec) { records[rec.key] = rec; found++; process.stdout.write("."); }
      else { missing++; process.stdout.write("x"); }
      if (!cached) await new Promise((r) => setTimeout(r, key ? 200 : 80));
    } catch (e) {
      failed++;
      process.stdout.write("!");
      console.error("\n" + (e && e.message ? e.message : e));
    }
  }
  fs.writeFileSync(OUT_DB, renderFile(records, { fetchedOn, source }));
  fs.writeFileSync(OUT_PUB, renderPublic(records, { fetchedOn, source }));
  console.log(`\nwrote db/crs-bill-summaries.json and crs-bill-summaries.json (${found} with a CRS summary, ${missing} with none, ${failed} failed, as of ${fetchedOn}, via ${source})`);
  if (failed) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
