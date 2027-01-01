#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// fetch-bill-record.mjs — who wrote each bill, and what happened to it, as filed
// ─────────────────────────────────────────────────────────────────────────────
// WHAT THIS WRITES
//
//   db/bill-record.json   one entry per bill document (the same "<sitting>|<number>"
//                         keys db/bill-docs.json carries), holding ONLY what the
//                         official record says:
//
//                           src   the record page a reader can check it against
//                           ch    the chamber of origin ("house" | "senate")
//                           in    the date it was introduced (or submitted, for
//                                 an amendment; received, for a nomination)
//                           sp    sponsors, in the record's own order:
//                                 { r: "sponsor" | "floor_sponsor" | "cosponsor",
//                                   id: bioguide id or Utah legislator code,
//                                   n: the name exactly as the record prints it,
//                                   h: "H" | "S" — the chamber the person sat in }
//                           a     the key actions, oldest first:
//                                 { d: "YYYY-MM-DD", s: stage, c: chamber,
//                                   x: the action text as the record prints it }
//
// WHERE IT READS FROM — the record keepers, nowhere else.
//
//   · Federal bills, resolutions, amendments and nominations: the Congress.gov
//     API (the Library of Congress's own feed; CONGRESS_GOV_API_KEY). For a bill
//     only the Library of Congress's coded actions are read (sourceSystem 9) —
//     the same action appears again from the House clerk's system, and reading
//     both would print every step twice.
//   · Utah bills: le.utah.gov's own bill file, /data/<session>/<bill>.json, the
//     JSON its bill pages are drawn from.
//
// WHICH ACTIONS ARE "KEY". Introduced; reported (or recommended) from committee;
// passed or failed in a chamber; a floor motion that stopped it; both chambers
// agreeing to one text; presented to the President or sent to the Governor;
// signed, became law, vetoed, an override; filed without passage (Utah's own
// last action for a bill that died). Readings, referrals, calendars, holds and
// fiscal notes are not printed. Nothing is paraphrased: `x` is the record's text,
// with whitespace collapsed and a leading "Passed/agreed to in House:" tag
// removed where the stage already says it.
//
// WHAT IT DOES NOT DO. No roster id is assigned here (gen-bill-docs.mjs does
// that, against the roster tables the voting record already uses). No status is
// decided here either — gen-bill-docs.mjs derives it from these actions, so a
// test can re-derive it from the same file.
//
// USAGE
//   node scripts/fetch-bill-record.mjs                 # every bill document
//   node scripts/fetch-bill-record.mjs --cache <dir>   # reuse raw responses
//   node scripts/fetch-bill-record.mjs --only "2026GS|H.B. 585"
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { measureAddresses } from "./vr-measure-addresses.mjs";
// The action classifiers are shared with the vote-actions job, which builds the
// same record for bill pages it generates (netlify/lib/vote-actions-pages.ts).
import { utahBillId, utahRecordFromData, utahPageSponsors } from "./utah-bill-record.mjs";
export { utahPageSponsors };
import { NOMINATION_PN, federalReader, renderBillRecord } from "../netlify/lib/bill-record-federal.mjs";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "db", "bill-record.json");
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i === -1 ? "" : argv[i + 1] || ""; };
const CACHE = opt("--cache");
const ONLY = opt("--only");
const KEY = process.env.CONGRESS_GOV_API_KEY || "";
const API = "https://api.congress.gov/v3";

// The federal reads (bills, resolutions, amendments, nominations) live in
// netlify/lib/bill-record-federal.mjs, shared with the scheduled bill-record
// job (netlify/functions/congress-sync-bill-record.mts).
export { NOMINATION_PN };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(u, cacheName) {
  const cp = CACHE && cacheName ? path.join(CACHE, cacheName.replace(/[^A-Za-z0-9._-]+/g, "_") + ".json") : "";
  if (cp && fs.existsSync(cp)) return JSON.parse(fs.readFileSync(cp, "utf8"));
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(u, { headers: { accept: "application/json" } }).catch(() => null);
    if (res && res.ok) {
      const j = await res.json();
      if (cp) { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(cp, JSON.stringify(j)); }
      return j;
    }
    if (res && res.status === 404) return null;
    await sleep(1500 * (attempt + 1));
  }
  throw new Error(`could not read ${u.replace(/api_key=[^&]+/, "api_key=…")}`);
}

// api.congress.gov/v3 `path` → JSON | null (404); the shared federal reader
// pages through lists by handing in `&offset=`.
const readFederal = federalReader((p, cacheName, extra) => getJson(`${API}/${p}?format=json&limit=250${extra || ""}&api_key=${KEY}`, cacheName));

// The bill page itself, for the two older sessions: their /data/ file names each
// sponsor by legislator code only, and the static page prints the name.
async function getText(u, cacheName) {
  const cp = CACHE ? path.join(CACHE, cacheName.replace(/[^A-Za-z0-9._-]+/g, "_") + ".html") : "";
  if (cp && fs.existsSync(cp)) return fs.readFileSync(cp, "utf8");
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(u).catch(() => null);
    const t = res && res.ok ? await res.text() : "";
    // le.utah.gov's firewall answers a burst with a 200 "Request Rejected" page.
    if (t && !/<title>Request Rejected<\/title>/i.test(t)) {
      if (cp) { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(cp, t); }
      return t;
    }
    if (res && res.status === 404) return "";
    await sleep(4000 * (attempt + 1));
  }
  throw new Error(`could not read ${u}`);
}

async function utahBill(sitting, number) {
  const code = utahBillId(sitting, number);
  if (!code) return null;
  const j = await getJson("https://le.utah.gov/data/" + sitting + "/" + code + ".json", "utah-" + sitting + "-" + code);
  if (!j) return null;
  return utahRecordFromData(sitting, number, j, (src) => getText(src, "utahpage-" + sitting + "-" + code));
}

// ── The bill documents to read ──────────────────────────────────────────────
export function recordTargets(root) {
  return measureAddresses(root || ROOT).published.map((a) => ({ sitting: a.sitting, number: a.number, type: a.measureType }));
}

async function one(t) {
  if (/^\d{4}(?:GS|S\d+)$/i.test(t.sitting)) return utahBill(t.sitting, t.number);
  return readFederal(t);
}

if (import.meta.url === url.pathToFileURL(process.argv[1]).href) {
  const prior = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")).records || {} : {};
  // Never fewer records: every committed record is kept unless this run reads
  // a fresh one for the same measure (keyed by measure, as the scheduled job).
  const records = { ...prior };
  const targets = recordTargets(ROOT).filter((t) => !ONLY || `${t.sitting}|${t.number}` === ONLY);

  // Utah bills are read from le.utah.gov and need no Congress.gov key.
  // Require the key only when this run will read a federal bill.
  if (!KEY && targets.some((t) => !/^\d{4}(?:GS|S\d+)$/i.test(t.sitting))) {
    console.error("CONGRESS_GOV_API_KEY is not set");
    process.exit(1);
  }
  const missing = [];
  let i = 0;
  for (const t of targets) {
    const k = `${t.sitting}|${t.number}`;
    const r = await one(t);
    if (r) records[k] = r; else missing.push(k);
    if (++i % 25 === 0) console.log(`  … ${i}/${targets.length}`);
  }
  fs.writeFileSync(OUT, renderBillRecord(records, new Date().toISOString().slice(0, 10)));
  const sorted = records;
  console.log(`wrote db/bill-record.json (${Object.keys(sorted).length} records${missing.length ? `; no record for ${missing.length}: ${missing.join(", ")}` : ""})`);
}
