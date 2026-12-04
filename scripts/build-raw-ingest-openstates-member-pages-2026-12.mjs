#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// build-raw-ingest-openstates-member-pages-2026-12.mjs — OFFLINE builder for
// db/raw-ingest-openstates-member-pages-2026-12.json, the input of the URL
// resolver's step 6 (netlify/lib/raw-ingest-resolve.mjs resolveOpenStates).
//
// SOURCE. Open States' public, keyless bulk export of CURRENT state
// legislators, one CSV per state: https://data.openstates.org/people/current/<st>.csv
// (generated from github.com/openstates/people, CC0 open data). Each record's
// `links` column lists the person's own pages; the official legislature member
// page is one of them (e.g. https://www.legis.ga.gov/members/house/5089).
//
// WHAT IS KEPT. For every tier-3 roster row whose site office is a SITTING state
// legislator (not a candidate / former / -elect):
//   · exactly one Open States record in the same state and chamber whose name
//     is the same person (raw-ingest-resolve sameName — surname + compatible
//     first name), and no other roster row matching that same record;
//   · exactly one URL in that record's `links` on a state legislature / state
//     government host (never a federal, news, reference or social host). The
//     URL is used EXACTLY as Open States lists it — no address is built or
//     guessed — except Maine, where a House Details path is rewritten to the
//     official /house/MemberProfiles/Details/{id} form and a Senate district
//     path to /District{n}, and only when db/raw-ingest-maine-official-member-pages-2026-12.json
//     still lists that id or district as the same person (a leftover Open States
//     House id now redirects to the member list; a leftover Senate district
//     page now names a different senator);
//   · the page passes the Locker's own ownership rule (page-ownership.mjs
//     pageOwnership) as this politician's legislature member page, so anything
//     scored from it can be kept by the existing Locker / promotion checks.
// Everything else is counted under `refused` with a reason. Nothing is fetched
// except the CSVs; no page is pulled, scored or written anywhere but this file.
//
//   node scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs [--dir <csv dir>] [--check]
//   --dir    read <dir>/<st>.csv instead of downloading (offline re-run)
//   --check  build in memory and fail if the committed file differs
// Run with PDX_RAW_INGEST_NO_OPENSTATES unset or set — the builder reads the
// roster and office data only, never the resolver's step-6 output.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import os from "node:os";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
export const OUT = path.join(root, "db/raw-ingest-openstates-member-pages-2026-12.json");
export const MAINE_OFFICIAL = path.join(root, "db/raw-ingest-maine-official-member-pages-2026-12.json");
export const CSV_BASE = "https://data.openstates.org/people/current/";
export const SOURCE_TYPE = "official state legislature member page (Open States)";
const STATE_CODES = ["al","ak","az","ar","ca","co","ct","de","fl","ga","hi","id","il","in","ia","ks","ky","la","me","md","ma","mi","mn","ms","mo","mt","ne","nv","nh","nj","nm","ny","nc","nd","oh","ok","or","pa","ri","sc","sd","tn","tx","ut","vt","va","wa","wv","wi","wy"];

/** RFC-4180-ish CSV → array of objects (quoted fields, doubled quotes, newlines in quotes). */
export function parseCsv(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [head, ...rest] = rows;
  return rest.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

export const chamberOf = (c, st) => (c === "upper" || (c === "legislature" && st === "NE") ? "senate" : c === "lower" ? "house" : null);

/**
 * The one member-page URL of an Open States record, or { why }. Candidates are
 * the record's `links` on a state legislature / state government host (never a
 * federal, news, reference or social host, never a bill / vote / committee
 * page) that ALSO pass `isOwn` (listed by no other Open States record, and the
 * Locker's ownership rule reads it as this person's own page).
 * Open States appends a person's links as sessions go by, so when several
 * remain (older-session copies of the same member page, a page from a chamber
 * they left) the LAST one listed is the current one. Used verbatim (http is
 * upgraded to https); no address is built.
 */
export function memberPageOf(links, R, isOwn = () => true, sources = "") {
  const urls = [...new Set(String(links || "").split(";").map((u) => u.trim()).filter((u) => /^https?:\/\//.test(u)))];
  const official = urls.filter((u) => {
    const h = R.hostOf(u);
    return h && (R.STATE_LEGIS_HOST.test(h) || R.GOV_HOST.test(h)) && !R.GENERAL_GOV.test(h) && !R.MEMBER_OFFICE_HOST.test(h) && !R.CAUCUS_HOST.test(h) && !/(?:houserepublicans|housedemocrats|senaterepublicans|senatedemocrats|senatedems|housedems|gop|democrats)\./i.test(h) && !/\/(?:bills?|legislation|statutes?|introducedbills|votes|committees|contact|housedems|housegop|senatedems|senategop|houserepublicans|senaterepublicans|caucus)\b/i.test(u);
  }).map((u) => u.replace(/^http:\/\//, "https://"))
    // A document (disclosure PDF, résumé) is not their member page.
    .filter((u) => !/\.(?:pdf|docx?|xlsx?|txt)(?:[?#]|$)/i.test(u))
    // A page addressed to a past session or term (/2018-2020/, ?yr=2023) is not the current member page.
    .filter((u) => !/(?:^|[^0-9])20(?:0\d|1\d|2[0-3])(?:[^0-9]|$)/.test(u.replace(/^https:\/\/[^/]+/, "")));
  if (!official.length) return { why: "no legislature / state government link in the Open States record" };
  const own = official.filter((u) => isOwn(u));
  if (!own.length) return { why: "no Open States legislature link is unique to them and passes the Locker ownership rule" };
  if (own.length === 1) return { url: own[0], via: "only", candidates: 1 };
  // Several: the ones Open States also lists as its scrape `sources` (where the
  // current record was read) first, then the last listed.
  const src = new Set(String(sources || "").split(";").map((x) => x.trim()).filter(Boolean).map(R.normUrl));
  const scraped = own.filter((u) => src.has(R.normUrl(u)));
  const pool = scraped.length ? scraped : own;
  return { url: pool[pool.length - 1], via: scraped.length ? "scraped" : "newest", candidates: own.length };
}

/**
 * Confirm a legislature.maine.gov member page against the official 133rd
 * snapshot. Returns { url } with the official canonical address when the
 * Open States record is still that person, { refuse: true } when the id or
 * district is missing, retired, or now names someone else, and null when the
 * URL is not one of these two Maine member-page shapes (leave it alone).
 */
export function maineOfficialPage(url, rec, official, R) {
  let u; try { u = new URL(String(url)); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^www\d?\./, "");
  if (host !== "legislature.maine.gov") return null;
  const at = `${u.pathname}${u.search}`.toLowerCase();
  const house = /^\/house(?:\/house)?\/memberprofiles\/details\/(\d{1,5})$/.exec(at);
  if (house) {
    const row = official && official.houseById && official.houseById.get(house[1]);
    const a = R.nameTokens(rec && rec.name), b = R.nameTokens(row && row.name);
    if (!row || !a.length || !b.length || a[a.length - 1] !== b[b.length - 1]) return { refuse: true };
    if (rec.chamber && rec.chamber !== "house") return { refuse: true };
    return { url: `https://legislature.maine.gov/house/MemberProfiles/Details/${house[1]}` };
  }
  const sen = /^\/district(\d{1,2})\/?$/.exec(at);
  if (sen) {
    const n = String(Number(sen[1]));
    const row = official && official.senateByDistrict && official.senateByDistrict.get(n);
    if (!row || (rec.chamber && rec.chamber !== "senate") || !R.sameName(rec.name, row.name)) return { refuse: true };
    return { url: `https://legislature.maine.gov/District${n}` };
  }
  return null;
}

export function indexMaineOfficial(doc) {
  const house = (doc && doc.house) || [];
  const senate = (doc && doc.senate) || [];
  return {
    houseById: new Map(house.map((r) => [String(r.id), r])),
    senateByDistrict: new Map(senate.map((r) => [String(Number(r.district)), r])),
  };
}

/** Pure. Returns the committed document. */
export function buildDoc({ roster, people, records, R, ownership, fetchedOn, maineOfficial }) {
  const refused = {};
  const refuse = (why) => { refused[why] = (refused[why] || 0) + 1; };
  // A member page belongs to one person: a URL that any two Open States records
  // list (a chamber roster, a district page shared by successive holders, a
  // data error) is never used for anyone.
  const linkOwners = new Map();
  for (const rec of records) for (const u of new Set(String(rec.links || "").split(";").map((x) => x.trim()).filter(Boolean).map(R.normUrl))) linkOwners.set(u, (linkOwners.get(u) || 0) + 1);
  const byState = new Map();
  for (const rec of records) (byState.get(rec.state) || byState.set(rec.state, []).get(rec.state)).push(rec);
  const tries = [];
  let checked = 0;
  for (const r of roster) {
    if (Number(r.tier) !== 3) continue;
    const id = R.identityOf(r.politician_id, people[r.politician_id]);
    const chamber = id && R.legislativeChamber(id.office);
    if (!chamber || !id.state) continue;
    checked++;
    const hits = (byState.get(id.state) || []).filter((x) => x.chamber === chamber && R.sameName(x.name, id.name));
    if (!hits.length) { refuse("no Open States record of that name in that state and chamber"); continue; }
    if (hits.length > 1) { refuse("more than one Open States record matches the name"); continue; }
    tries.push({ id, chamber, rec: hits[0] });
  }
  const claims = new Map();
  for (const t of tries) claims.set(t.rec.id, (claims.get(t.rec.id) || 0) + 1);
  const politicians = {};
  const byStateCount = {};
  for (const t of tries) {
    if (claims.get(t.rec.id) > 1) { refuse("Open States record matched by more than one roster row"); continue; }
    const ownOf = (u) => ownership({ link: u, politicianId: t.id.politician_id, sourceType: SOURCE_TYPE });
    const meOf = (u) => maineOfficialPage(u, t.rec, maineOfficial, R);
    const mp = memberPageOf(t.rec.links, R, (u) => {
      const me = meOf(u);
      if (me && me.refuse) return false;
      return linkOwners.get(R.normUrl(u)) === 1 && ownOf(u).own && (!me || ownOf(me.url).own);
    }, t.rec.sources);
    if (!mp.url) { refuse(mp.why); continue; }
    const me = meOf(mp.url);
    const url = (me && me.url) || mp.url;
    const own = ownOf(url);
    politicians[t.id.politician_id] = {
      url, state: t.id.state, chamber: t.chamber, district: t.rec.district || null,
      openstates_id: t.rec.id, openstates_name: t.rec.name,
      accepted_because: [
        `exactly one current Open States ${t.id.state} ${t.chamber} record named ${t.rec.name} (${t.rec.id})`,
        mp.via === "only" ? "the record's only legislature / state government link that is their own page" : mp.via === "scraped" ? `of the record's ${mp.candidates} legislature links that are their own page, the (last) one Open States also lists as a scrape source` : `the newest of the record's ${mp.candidates} legislature links that are their own page (Open States lists links oldest first)`,
        `page-ownership.mjs reads it as their own page (${own.kind})`,
        ...(me && me.url && me.url !== mp.url ? ["the address is the official legislature.maine.gov member page for that same person"] : []),
      ],
    };
    const k = `${t.id.state} ${t.chamber}`; byStateCount[k] = (byStateCount[k] || 0) + 1;
  }
  const urlCount = new Map();
  for (const v of Object.values(politicians)) urlCount.set(R.normUrl(v.url), (urlCount.get(R.normUrl(v.url)) || 0) + 1);
  for (const [pid, v] of Object.entries(politicians)) if (urlCount.get(R.normUrl(v.url)) > 1) { delete politicians[pid]; refuse("member page listed for more than one person"); }
  const sorted = Object.fromEntries(Object.entries(politicians).sort(([a], [b]) => a.localeCompare(b)));
  return {
    _note: "Official state legislature member pages for the raw-ingest URL resolver's step 6 (netlify/lib/raw-ingest-resolve.mjs resolveOpenStates). Generated by scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs from Open States' current-legislator bulk CSVs (https://data.openstates.org/people/current/<state>.csv, CC0). One exact URL per sitting tier-3 state legislator, taken verbatim from the Open States record (Maine House and Senate pages are rewritten to the official legislature.maine.gov member-page form when db/raw-ingest-maine-official-member-pages-2026-12.json still lists that id or district as the same person); a row is kept only on one clean name + state + chamber match and when the page passes page-ownership.mjs as their own member page. The resolver applies it only to rows still without any page after steps 1–5. Never edited by hand.",
    version: "openstates-member-pages-2026-12-v1",
    source: CSV_BASE,
    fetched_on: fetchedOn,
    summary: { sitting_tier3_legislators_checked: checked, name_matched: tries.length, kept: Object.keys(sorted).length, by_state_chamber: Object.fromEntries(Object.entries(byStateCount).sort()) },
    refused: Object.fromEntries(Object.entries(refused).sort((a, b) => b[1] - a[1])),
    politicians: sorted,
  };
}

async function loadRecords(dir) {
  const out = [];
  for (const st of STATE_CODES) {
    let text;
    const file = dir ? path.join(dir, `${st}.csv`) : null;
    if (file && existsSync(file)) text = readFileSync(file, "utf8");
    else {
      const res = await fetch(`${CSV_BASE}${st}.csv`, { headers: { "user-agent": "PolitiDex raw-ingest builder (+https://politidex.fyi/crawler)" } });
      if (!res.ok) throw new Error(`${st}.csv: HTTP ${res.status}`);
      text = await res.text();
      if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(file, text); }
    }
    for (const r of parseCsv(text)) {
      const state = st.toUpperCase();
      const chamber = chamberOf(r.current_chamber, state);
      if (chamber) out.push({ id: r.id, name: r.name, state, chamber, district: r.current_district, links: r.links, sources: r.sources });
    }
  }
  return out;
}

async function main(argv) {
  process.env.PDX_RAW_INGEST_NO_OPENSTATES = "1";
  const C = await imp("netlify/lib/raw-ingest-core.mjs");
  const R = await imp("netlify/lib/raw-ingest-resolve.mjs");
  if (!existsSync(MAINE_OFFICIAL)) throw new Error(`missing ${MAINE_OFFICIAL}`);
  const maineOfficial = indexMaineOfficial(JSON.parse(readFileSync(MAINE_OFFICIAL, "utf8")));
  const { pageOwnership } = await imp("netlify/lib/page-ownership.mjs");
  const i = argv.indexOf("--dir");
  const dir = i >= 0 ? argv[i + 1] : path.join(os.tmpdir(), "pdx-openstates-current");
  const records = await loadRecords(dir);
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
  const doc = buildDoc({ roster: C.ROSTER, people: C.RESOLVER_PEOPLE, records, R, ownership: pageOwnership, fetchedOn: argv.includes("--check") && prev ? prev.fetched_on : new Date().toISOString().slice(0, 10), maineOfficial });
  // One politician per line: small, and a re-run diffs per person.
  const { politicians, ...head } = doc;
  const json = JSON.stringify(head, null, 1).replace(/\n}$/, `,\n "politicians": {\n${Object.entries(politicians).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n }\n}\n`);
  if (argv.includes("--check")) {
    if (!prev || JSON.stringify(prev.politicians) !== JSON.stringify(doc.politicians)) { console.error("openstates member pages: committed file is out of date"); process.exit(1); }
    console.log("openstates member pages: committed file is up to date"); return;
  }
  writeFileSync(OUT, json);
  console.log(`openstates member pages: ${doc.summary.kept} kept from ${records.length} Open States records · refused ${JSON.stringify(doc.refused)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
