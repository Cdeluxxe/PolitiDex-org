#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// gen-rep-contacts.mjs — OFFLINE builder for /rep-contacts.js
// (window.PDX_REP_CONTACTS), the "official door" the Write Your Rep composer
// (ballot-actions.js) opens after the reader taps "Use this letter".
//
// PolitiDex sends nothing. This file only tells the composer WHERE the reader
// can send a letter themselves:
//
//   U.S. senators       the official web contact form   congress-legislators
//   U.S. House members  the member's own official site  congress-legislators
//                       (the composer adds house.gov Find Your Representative)
//   State legislators   the official email on file      Open States (CC0)
//
// SOURCES (public, keyless, read from the box only — the site never fetches
// them live, and nothing here writes to a database or a blob):
//   https://unitedstates.github.io/congress-legislators/legislators-current.json  (public domain)
//   https://data.openstates.org/people/current/<st>.csv                            (CC0)
//
// IDENTITY. A record is keyed by roster politician id, and only through tables
// the repo already trusts — never by a printed name:
//   · Congress: bioguide → pid from db/vr-member-map.json (canonicalized by
//     db/vr-pid-aliases.json);
//   · state legislators: ocd-person id → pid from
//     db/openstates-person-map-2026-12.json.
// A record that does not resolve is dropped and counted.
//
// WHAT IS KEPT. Only an office's public contact route: a form URL, a site URL,
// an official email and the office phone. Party, address and photo are never
// copied.
//
//   node scripts/gen-rep-contacts.mjs [--dir <cache dir>] [--check]
//   --dir    read/write the downloaded sources in <dir> (offline re-run)
//   --check  build in memory and fail if the committed file differs
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { parseCsv, CSV_BASE } from "./build-raw-ingest-openstates-member-pages-2026-12.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const OUT = path.join(root, "rep-contacts.js");
export const CL_URL = "https://unitedstates.github.io/congress-legislators/legislators-current.json";
const UA = { "user-agent": "PolitiDex rep-contacts builder (+https://politidex.fyi/crawler)" };
const STATE_CODES = ["al","ak","az","ar","ca","co","ct","de","fl","ga","hi","id","il","in","ia","ks","ky","la","me","md","ma","mi","mn","ms","mo","mt","ne","nv","nh","nj","nm","ny","nc","nd","oh","ok","or","pa","ri","sc","sd","tn","tx","ut","vt","va","wa","wv","wi","wy"];

const readJson = (p) => JSON.parse(readFileSync(path.join(root, p), "utf8"));

// Only an http(s) URL with a host survives; anything else is dropped.
export function cleanUrl(u) {
  const s = String(u == null ? "" : u).trim();
  if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(s)) return "";
  return s.replace(/^http:\/\//i, "https://");
}
export function cleanEmail(e) {
  const s = String(e == null ? "" : e).trim().split(/[;,\s]+/)[0] || "";
  return /^[^@\s<>"']+@[^@\s<>"']+\.[a-z]{2,}$/i.test(s) ? s.toLowerCase() : "";
}
export function cleanPhone(p) {
  const s = String(p == null ? "" : p).trim().split(/[;,]/)[0] || "";
  const digits = s.replace(/[^0-9]/g, "");
  return digits.length >= 10 && digits.length <= 11 ? s.trim() : "";
}

/** Pure. Builds { contacts, summary } from parsed sources. */
export function buildContacts({ legislators, memberMap, aliases, personMap, stateRows }) {
  const canon = (pid) => (pid && aliases[pid]) || pid;
  const contacts = {};
  const summary = {
    senate: { total: 0, mapped: 0, withForm: 0 },
    house: { total: 0, mapped: 0, withSite: 0, withForm: 0 },
    state: { total: 0, mapped: 0, withEmail: 0 },
  };
  for (const L of legislators || []) {
    const t = (L.terms || [])[L.terms.length - 1] || {};
    const kind = t.type === "sen" ? "senate" : t.type === "rep" ? "house" : "";
    if (!kind) continue;
    summary[kind].total++;
    const pid = canon(memberMap[(L.id || {}).bioguide]);
    if (!pid) continue;
    summary[kind].mapped++;
    const rec = { kind: kind === "senate" ? "us-senate" : "us-house" };
    const form = cleanUrl(t.contact_form);
    const site = cleanUrl(t.url);
    const phone = cleanPhone(t.phone);
    if (form) rec.contactUrl = form;
    if (site) rec.site = site;
    if (phone) rec.phone = phone;
    if (kind === "senate" && form) summary.senate.withForm++;
    if (kind === "house" && site) summary.house.withSite++;
    if (kind === "house" && form) summary.house.withForm++;
    contacts[pid] = rec;
  }
  for (const row of stateRows || []) {
    summary.state.total++;
    const hit = personMap[row.id];
    if (!hit || !hit.pid) continue;
    summary.state.mapped++;
    const pid = canon(hit.pid);
    const rec = { kind: "state-leg" };
    const email = cleanEmail(row.email);
    const phone = cleanPhone(row.capitol_voice) || cleanPhone(row.district_voice);
    if (email) { rec.email = email; summary.state.withEmail++; }
    if (phone) rec.phone = phone;
    if (!contacts[pid]) contacts[pid] = rec;
  }
  const sorted = Object.fromEntries(Object.keys(contacts).sort().map((k) => [k, contacts[k]]));
  return { contacts: sorted, summary };
}

export function render({ contacts, summary, fetchedOn }) {
  const lines = Object.entries(contacts).map(([pid, rec]) => `  ${JSON.stringify(pid)}: ${JSON.stringify(rec)},`);
  return [
    "// @generated by scripts/gen-rep-contacts.mjs — do not edit by hand; re-run it to refresh.",
    "// Official contact routes for the Write Your Rep composer (ballot-actions.js reads",
    "// window.PDX_REP_CONTACTS). Sources: congress-legislators (public domain) and Open States (CC0).",
    "// PolitiDex sends nothing: these are the doors the reader opens to send a letter themselves.",
    `// Fetched ${fetchedOn}. Coverage: ${JSON.stringify(summary)}`,
    "(function () {",
    "  'use strict';",
    "  if (window.PDX_REP_CONTACTS && window.PDX_REP_CONTACTS.__generated) return;",
    "  var C = {",
    ...lines,
    "  };",
    "  try { Object.defineProperty(C, '__generated', { value: " + JSON.stringify(fetchedOn) + " }); } catch (e) {}",
    "  window.PDX_REP_CONTACTS = C;",
    "  try { window.dispatchEvent(new CustomEvent('pdx-rep-contacts-ready')); } catch (e) {}",
    "})();",
    "",
  ].join("\n");
}

async function getText(url, file) {
  if (file && existsSync(file)) return readFileSync(file, "utf8");
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const text = await res.text();
  if (file) { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, text); }
  return text;
}

async function main() {
  const args = process.argv.slice(2);
  const dirIdx = args.indexOf("--dir");
  const dir = dirIdx >= 0 ? args[dirIdx + 1] : "";
  const check = args.includes("--check");
  const legislators = JSON.parse(await getText(CL_URL, dir ? path.join(dir, "legislators-current.json") : ""));
  const stateRows = [];
  for (const st of STATE_CODES) {
    const text = await getText(`${CSV_BASE}${st}.csv`, dir ? path.join(dir, `${st}.csv`) : "");
    for (const o of parseCsv(text)) if (o && o.id) stateRows.push(o);
  }
  const memberMap = readJson("db/vr-member-map.json").map || {};
  const aliases = readJson("db/vr-pid-aliases.json").aliases || {};
  const personMap = readJson("db/openstates-person-map-2026-12.json").people || {};
  const built = buildContacts({ legislators, memberMap, aliases, personMap, stateRows });
  const prevMatch = existsSync(OUT) ? /Fetched (\d{4}-\d{2}-\d{2})/.exec(readFileSync(OUT, "utf8")) : null;
  const fetchedOn = check && prevMatch ? prevMatch[1] : new Date().toISOString().slice(0, 10);
  const out = render({ ...built, fetchedOn });
  if (check) {
    const cur = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
    if (cur !== out) { console.error("rep-contacts.js is stale — re-run scripts/gen-rep-contacts.mjs"); process.exit(1); }
    console.log("rep-contacts.js is current");
    return;
  }
  writeFileSync(OUT, out);
  console.log(JSON.stringify(built.summary, null, 2));
  console.log(`wrote ${path.relative(root, OUT)} (${Object.keys(built.contacts).length} offices, ${out.length} bytes)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
