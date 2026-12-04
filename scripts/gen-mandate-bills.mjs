#!/usr/bin/env node
// Builds mandate-bills.json — the "Bills shaping this" lists on /mandate — from
// the hand-reviewed db/mandate-bills-source.json.
//
// The source file is the judgement: which bills go on which People's Mandate
// card, "direct" or "affects", and the one-line reason. This script adds only the
// facts: each bill's title, status, latest action and date, read from GovInfo's
// BILLSTATUS records (the Congress.gov data, public, no key), and whether
// PolitiDex has its own /b/ page for it (bill-pages.js). The output carries an
// asOf date, and the page prints it, so a stale status is labelled as such.
//
//   node scripts/gen-mandate-bills.mjs            fetch BILLSTATUS and write
//   node scripts/gen-mandate-bills.mjs --check    exit 1 if the json is missing a
//                                                  source bill (no network)
//
// Official CRS summaries (db/crs-bill-summaries.json, written by
// scripts/fetch-crs-summaries.mjs) are folded onto a bill as summary / summaryMore
// / summarySource / summaryUrl when one exists. A bill CRS has not written up is
// left with its title only. The wording is not rewritten.
//
//   node scripts/gen-mandate-bills.mjs --fold-summaries   attach summaries to the
//                                                         existing json (no network)
//
// No score, no direction: this links bills to cards and rates nothing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lookup as crsLookup, sourceLabel as crsSourceLabel } from './crs-summary-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'db/mandate-bills-source.json');
const OUT = path.join(ROOT, 'mandate-bills.json');

const TYPES = {
  'H.R.': ['hr', 'house-bill'], 'S.': ['s', 'senate-bill'],
  'H.J.Res.': ['hjres', 'house-joint-resolution'], 'S.J.Res.': ['sjres', 'senate-joint-resolution'],
  'H.Res.': ['hres', 'house-resolution'], 'S.Res.': ['sres', 'senate-resolution'],
  'H.Con.Res.': ['hconres', 'house-concurrent-resolution'], 'S.Con.Res.': ['sconres', 'senate-concurrent-resolution'],
};
export function parseCitation(cit) {
  const m = /^(H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.|H\.Res\.|S\.Res\.|H\.Con\.Res\.|S\.Con\.Res\.)\s*(\d+)$/.exec(String(cit).trim());
  if (!m) throw new Error('bad citation: ' + cit);
  return { type: m[1], num: m[2], code: TYPES[m[1]][0], slug: TYPES[m[1]][1] };
}
export function congressGovUrl(cit, congress) {
  const p = parseCitation(cit);
  return `https://www.congress.gov/bill/${congress}th-congress/${p.slug}/${p.num}`;
}
const ord = (c) => c + 'th';

export const unx = (s) => String(s || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
export const tag = (xml, t) => { const m = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(xml); return m ? unx(m[1]) : ''; };

// Status from the action history. Order matters: a law outranks everything.
export function statusFrom(xml) {
  const acts = [...xml.matchAll(/<actions>[\s\S]*?<\/actions>/g)].map((m) => m[0]).join(' ');
  const texts = [...acts.matchAll(/<text>([\s\S]*?)<\/text>/g)].map((m) => unx(m[1])).join(' || ');
  const law = /<laws>[\s\S]*?<number>([^<]+)<\/number>/.exec(xml);
  const passedHouse = /Passed\/agreed to in House/.test(texts);
  const passedSenate = /Passed\/agreed to in Senate/.test(texts);
  if (law || /Became Public Law/.test(texts)) return { status: 'law', law: law ? law[1].trim() : '' };
  if (passedHouse && passedSenate) return { status: 'passed_both' };
  if (passedHouse) return { status: 'passed_house' };
  if (passedSenate) return { status: 'passed_senate' };
  if (/(pass|agree to)[^|]{0,80}Failed|Failed of passage|Failed by/.test(texts)) return { status: 'failed' };
  if (/Placed on [^|]{0,40}Calendar/.test(texts)) return { status: 'calendar' };
  if (/[Rr]eported/.test(texts)) return { status: 'reported' };
  if (/[Rr]eferred to/.test(texts)) return { status: 'committee' };
  return { status: 'introduced' };
}

export function displayTitle(xml) {
  const items = [...xml.matchAll(/<item>\s*<titleType>([^<]*)<\/titleType>[\s\S]*?<title>([\s\S]*?)<\/title>/g)].map((m) => [m[1], unx(m[2])]);
  for (const pref of ['Display Title', 'Short Title(s) as Enacted', 'Short Title(s) as Passed', 'Short Title(s) as Reported', 'Short Title(s) as Introduced', 'Short Title']) {
    const hit = items.find(([t]) => t.startsWith(pref));
    if (hit) return hit[1];
  }
  return '';
}

async function fetchStatus(cit, congress) {
  const p = parseCitation(cit);
  const url = `https://www.govinfo.gov/bulkdata/BILLSTATUS/${congress}/${p.code}/BILLSTATUS-${congress}${p.code}${p.num}.xml`;
  const res = await fetch(url, { headers: { accept: 'application/xml' } });
  if (!res.ok) throw new Error(`${cit}: BILLSTATUS ${res.status}`);
  const xml = await res.text();
  const bill = (/<bill>[\s\S]*<\/bill>/.exec(xml) || [xml])[0];
  // The bill's own latestAction is a direct child of <bill>; related bills,
  // amendments and committee reports carry their own, so strip those first.
  let top = bill;
  for (const t of ['relatedBills', 'amendments', 'committees', 'committeeReports', 'cboCostEstimates', 'actions', 'cosponsors', 'sponsors', 'subjects', 'summaries', 'textVersions', 'titles', 'laws', 'notes']) {
    top = top.replace(new RegExp(`<${t}>[\\s\\S]*?</${t}>`, 'g'), '');
  }
  const latest = /<latestAction>([\s\S]*?)<\/latestAction>/.exec(top);
  return {
    title: displayTitle(bill) || tag(bill, 'title'),
    introduced: tag(bill, 'introducedDate'),
    latestDate: latest ? tag(latest[1], 'actionDate') : '',
    latestAction: latest ? tag(latest[1], 'text') : '',
    ...statusFrom(bill),
    record: url,
  };
}

const CRS_FILE = path.join(ROOT, 'db/crs-bill-summaries.json');
function crsBills() {
  if (!fs.existsSync(CRS_FILE)) return {};
  return JSON.parse(fs.readFileSync(CRS_FILE, 'utf8')).bills || {};
}
// Attach the official CRS blurb when we hold one. Leaves the bill unchanged when
// we do not, so the title stays what the page already prints.
export function attachCrsFields(bill, bills) {
  const rec = crsLookup({ bills: bills || {} }, bill.congress, bill.cit);
  if (!rec || !rec.blurb) return bill;
  return {
    ...bill,
    summary: rec.blurb,
    ...(rec.more ? { summaryMore: rec.more } : {}),
    summarySource: crsSourceLabel(rec),
    summaryUrl: rec.url || bill.url,
  };
}

function billPages() {
  const js = fs.readFileSync(path.join(ROOT, 'bill-pages.js'), 'utf8');
  return new Set([...js.matchAll(/^\s*"([^"]+)": 1,?$/gm)].map((m) => m[1]));
}

async function main() {
  const src = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const crs = crsBills();
  if (process.argv.includes('--fold-summaries')) {
    const out = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    let n = 0;
    for (const m of Object.values(out.mandates || {})) {
      m.bills = (m.bills || []).map((b) => {
        const next = attachCrsFields(b, crs);
        if (next.summary) n++;
        return next;
      });
    }
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
    console.log(`folded CRS summaries into ${path.relative(ROOT, OUT)}: ${n} bill entries`);
    return;
  }
  if (process.argv.includes('--check')) {
    const out = JSON.parse(fs.readFileSync(OUT, 'utf8'));
    let bad = 0;
    for (const [id, m] of Object.entries(src.mandates)) for (const b of m.bills) {
      if (!(out.mandates[id]?.bills || []).some((x) => x.cit === b.cit)) { console.error('missing', id, b.cit); bad++; }
    }
    process.exit(bad ? 1 : 0);
  }
  const pages = billPages();
  const cache = new Map();
  const out = {
    _comment: 'GENERATED by scripts/gen-mandate-bills.mjs from db/mandate-bills-source.json — do not edit by hand. The bills shaping each People\'s Mandate card on /mandate. relation: direct = the bill would do what the card asks, or most of it; affects = it moves the same issue without doing what the card asks. status, latestAction and latestDate come from GovInfo BILLSTATUS (Congress.gov data) as of asOf. page = PolitiDex\'s own bill page when one exists, else url = Congress.gov. none = an honest note when no bill does what the card asks. No score, no direction.',
    asOf: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), // local calendar day
    source: 'https://www.govinfo.gov/bulkdata/BILLSTATUS',
    mandates: {},
  };
  for (const [id, m] of Object.entries(src.mandates)) {
    const bills = [];
    for (const b of m.bills) {
      const key = b.congress + '|' + b.cit;
      if (!cache.has(key)) cache.set(key, await fetchStatus(b.cit, b.congress));
      const s = cache.get(key);
      const pageKey = `${b.congress}/${b.cit}`;
      bills.push(attachCrsFields({
        cit: b.cit, congress: b.congress, relation: b.relation,
        title: (src.shortTitles && src.shortTitles[b.cit]) || s.title,
        why: b.why, status: s.status, ...(s.law ? { law: s.law } : {}),
        latestDate: s.latestDate, latestAction: s.latestAction, introduced: s.introduced,
        url: congressGovUrl(b.cit, b.congress),
        ...(pages.has(pageKey) ? { page: '/b/' + encodeURIComponent(String(b.congress)) + '/' + encodeURIComponent(b.cit) } : {}),
      }, crs));
    }
    out.mandates[id] = { title: m.title, bills, ...(m.none ? { none: m.none } : {}) };
  }
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`wrote ${path.relative(ROOT, OUT)}: ${Object.keys(out.mandates).length} cards, ${cache.size} distinct bills`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
