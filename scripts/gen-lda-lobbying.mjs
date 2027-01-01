#!/usr/bin/env node
// Builds lda-lobbying.json: unscored lobbying context from the Senate
// Lobbying Disclosure Act database (https://lda.gov/api/v1/filings/, the
// successor of lda.senate.gov). Reusable across topics: each topic in
// db/lda-lobbying-seed.json names a text search, a match pattern, an optional
// issue code, and rules that place a client on a side only when the filing
// text says so.
//   node scripts/gen-lda-lobbying.mjs                 fetch and rebuild
//   node scripts/gen-lda-lobbying.mjs --from-cache D  rebuild from raw pulls saved in dir D
//   node scripts/gen-lda-lobbying.mjs --check         print the stored topics
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SEED = "db/lda-lobbying-seed.json", OUT = "lda-lobbying.json";
const API = "https://lda.gov/api/v1/filings/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Quarterly reports, terminations and their amendments carry the money.
// Registrations (RR, RA) do not.
const REPORT = /^(Q[1-4]|[1-4]T|[1-4]A|[1-4]@|MM|MT|MA|M@|YY|YT|YA|Y@)$/;
const AMEND = /A|@/;

async function getJson(url) {
  for (let i = 0; i < 8; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "PolitiDex research (politidex.fyi)" } });
      if (res.status === 429) { await sleep(15000 * (i + 1)); continue; }
      if (!res.ok) throw new Error("LDA HTTP " + res.status);
      return await res.json();
    } catch (e) { if (i === 7) throw e; await sleep(4000 * (i + 1)); }
  }
  throw new Error("LDA throttled: " + url);
}
export async function pullTopic(topic, fromYear, toYear) {
  const seen = new Map();
  for (let y = fromYear; y <= toYear; y++) {
    let url = API + "?" + new URLSearchParams({ filing_year: String(y), filing_specific_lobbying_issues: topic.search, page_size: "25" });
    while (url) {
      const d = await getJson(url);
      for (const x of d.results) seen.set(x.filing_uuid, x);
      url = d.next;
      await sleep(4200); // anonymous limit is 15 requests a minute
    }
  }
  return [...seen.values()];
}
const slim = (x) => ({
  uuid: x.filing_uuid, url: x.filing_document_url, type: x.filing_type, typeLabel: x.filing_type_display,
  year: x.filing_year, period: x.filing_period, posted: x.dt_posted,
  income: x.income == null ? null : Number(x.income), expenses: x.expenses == null ? null : Number(x.expenses),
  registrant: x.registrant && x.registrant.name, registrantId: x.registrant && x.registrant.id,
  client: x.client && x.client.name, clientId: x.client && x.client.id, clientDesc: (x.client && x.client.general_description) || "",
  activities: (x.lobbying_activities || []).map((a) => ({ code: a.general_issue_code, text: a.description || "" })),
});

export function matchingActivities(f, topic) {
  const re = new RegExp(topic.match, "i");
  return f.activities.filter((a) => (!topic.issueCode || a.code === topic.issueCode) && re.test(a.text));
}
// Keep one report per registrant, client, year and quarter: the latest
// amendment replaces the original, so amended reports are not counted twice.
export function dedupeReports(filings) {
  const best = new Map();
  for (const f of filings) {
    if (!REPORT.test(f.type)) continue;
    const k = [f.registrantId, f.clientId, f.year, f.period].join("|");
    const cur = best.get(k);
    if (!cur) { best.set(k, f); continue; }
    const fa = AMEND.test(f.type), ca = AMEND.test(cur.type);
    if ((fa && !ca) || (fa === ca && String(f.posted) > String(cur.posted))) best.set(k, f);
  }
  return [...best.values()];
}
export function positionOf(clientFilings, topic, clientName) {
  const side = (topic.clientSides || {})[clientName];
  if (side) return { position: side.position, basis: side.basis, basisUrl: side.url };
  for (const rule of topic.textRules || []) {
    const re = new RegExp(rule.pattern, "i");
    for (const f of clientFilings) for (const a of matchingActivities(f, topic)) {
      if (re.test(a.text)) return { position: rule.position, basis: "Filing text: “" + a.text.replace(/\s+/g, " ").trim().slice(0, 220) + "”", basisUrl: f.url };
    }
  }
  return { position: "unclear" };
}
export function buildTopic(topic, raw) {
  const all = raw.map((x) => (x.uuid ? x : slim(x)));
  const hits = all.filter((f) => matchingActivities(f, topic).length);
  const reports = dedupeReports(hits);
  const byClient = new Map();
  for (const f of reports) {
    const k = f.client || "(no client)";
    if (!byClient.has(k)) byClient.set(k, []);
    byClient.get(k).push(f);
  }
  const clients = [...byClient.entries()].map(([name, fs_]) => {
    fs_.sort((a, b) => (a.year - b.year) || String(a.period).localeCompare(String(b.period)));
    const amount = fs_.reduce((s, f) => s + (f.income != null ? f.income : f.expenses != null ? f.expenses : 0), 0);
    const texts = [];
    for (const f of fs_) for (const a of matchingActivities(f, topic)) { const t = a.text.replace(/\s+/g, " ").trim(); if (!texts.includes(t)) texts.push(t); }
    return { name, desc: fs_[0].clientDesc, amount: Math.round(amount), reports: fs_.length,
      ...positionOf(fs_, topic, name),
      excerpts: texts.slice(0, 3).map((t) => t.slice(0, 300)),
      filings: fs_.map((f) => ({ url: f.url, year: f.year, period: f.period, type: f.typeLabel, registrant: f.registrant,
        amount: f.income != null ? f.income : f.expenses, amountKind: f.income != null ? "income" : f.expenses != null ? "expenses" : null })) };
  }).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  const periods = [...new Set(reports.map((f) => f.year + " " + f.period))].sort();
  return { key: topic.key, title: topic.title, note: topic.note, issueCode: topic.issueCode || null, search: topic.search,
    positions: topic.positions, filingsPulled: all.length, filingsMatched: hits.length, reportsCounted: reports.length,
    periods, totalAmount: clients.reduce((s, c) => s + c.amount, 0), clients };
}
export function build(seed, rawByTopic, asOf) {
  return { _generatedBy: "scripts/gen-lda-lobbying.mjs from the Senate LDA database (lda.gov). Do not hand-edit.", asOf,
    source: { label: "U.S. Senate Lobbying Disclosure Act database (lda.gov)", url: "https://lda.gov/filings/public/filing/search/" },
    topics: seed.topics.map((t) => buildTopic(t, rawByTopic[t.key] || [])) };
}

async function main() {
  const R = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
  const seed = JSON.parse(R(SEED));
  const args = process.argv.slice(2);
  if (args.includes("--check")) {
    const doc = JSON.parse(R(OUT));
    console.log("lda lobbying topics: " + doc.topics.map((t) => t.key + " (" + t.clients.length + " clients)").join(", "));
    return;
  }
  const cacheDir = args.includes("--from-cache") ? args[args.indexOf("--from-cache") + 1] : null;
  const raw = {};
  for (const t of seed.topics) {
    const list = cacheDir ? JSON.parse(fs.readFileSync(path.join(cacheDir, "lda-" + t.key + ".json"), "utf8")) : await pullTopic(t, seed.fromYear, seed.toYear);
    raw[t.key] = list.map(slim);
  }
  const doc = build(seed, raw, new Date().toISOString().slice(0, 10));
  doc.filings = raw;
  fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify(doc, null, 1) + "\n");
  for (const t of doc.topics) console.log(t.key, "pulled", t.filingsPulled, "matched", t.filingsMatched, "reports", t.reportsCounted, "clients", t.clients.length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
