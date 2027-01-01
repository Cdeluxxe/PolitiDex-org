#!/usr/bin/env node
// Builds lda-lobbying.json: unscored lobbying context from the Senate
// Lobbying Disclosure Act database (https://lda.gov/api/v1/filings/, the
// successor of lda.senate.gov).
//
// Generic on purpose. Nothing in this file names a topic. Each topic in
// db/lda-lobbying-seed.json supplies:
//   search      the filing_specific_lobbying_issues query sent to the API
//   match       a regex the specific-issue text must match (applied locally)
//   issueCode   optional general issue code the matching activity must carry
//   positions   display groups; "unclear" is the fallback, shown as position not stated
//   textRules   [{ position, pattern }] applied only to the matching activity text
//   industryChecks optional [{ key, label, pattern }] matched against the client's
//               name and the client's general description as filed
//   record      optional unscored context copied through to the output (bill, votes)
//   placements  optional pages that show the topic
// A client is placed on a side only when a text rule matches its own filing
// text. Otherwise the client is "unclear".
//
//   node scripts/gen-lda-lobbying.mjs                  fetch and rebuild
//   node scripts/gen-lda-lobbying.mjs --from-cache D  rebuild from D/lda-<topic>.json
//   node scripts/gen-lda-lobbying.mjs --pull-only D   fetch each topic into D and stop
//   node scripts/gen-lda-lobbying.mjs --check         fail if the output is missing a seed topic
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SEED = "db/lda-lobbying-seed.json", OUT = "lda-lobbying.json";
export const API = "https://lda.gov/api/v1/filings/";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Quarterly reports, terminations and their amendments carry the money.
// Registrations (RR, RA) do not.
const REPORT = /^(Q[1-4]|[1-4]T|[1-4]A|[1-4]@|MM|MT|MA|M@|YY|YT|YA|Y@)$/;
const AMEND = /A|@/;

export async function getJson(url) {
  for (let i = 0; i < 8; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "PolitiDex research (politidex.fyi)" } });
      if (res.status === 429) { await sleep(20000 * (i + 1)); continue; }
      if (!res.ok) throw new Error("LDA HTTP " + res.status);
      return await res.json();
    } catch (e) { if (i === 7) throw e; await sleep(4000 * (i + 1)); }
  }
  throw new Error("LDA throttled: " + url);
}

// Pull every filing the topic search returns, for each year, deduped by
// filing_uuid. The API repeats a filing once per matching activity, so the
// result count is larger than the number of filings. Pages already saved in
// cacheFile are reused, so an interrupted pull can resume.
export async function pullTopic(topic, fromYear, toYear, cacheFile) {
  const state = cacheFile && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf8")) : { done: {}, filings: {} };
  for (let y = fromYear; y <= toYear; y++) {
    let page = 1;
    let url = API + "?" + new URLSearchParams({ filing_year: String(y), filing_specific_lobbying_issues: topic.search, page_size: "25" });
    while (url) {
      const key = y + ":" + page;
      let d;
      if (state.done[key]) d = state.done[key];
      else {
        d = await getJson(url);
        state.done[key] = { next: d.next, results: d.results };
        for (const x of d.results) state.filings[x.filing_uuid] = x;
        if (cacheFile) fs.writeFileSync(cacheFile, JSON.stringify(state));
        await sleep(4200); // anonymous limit is 15 requests a minute
      }
      for (const x of d.results) state.filings[x.filing_uuid] = x;
      url = d.next;
      page++;
    }
  }
  return Object.values(state.filings);
}

function decodeEntities(s) {
  return String(s || "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/[\u200b\u200c\u200d]/g, "").replace(/â€‹/g, "").trim();
}
export const slim = (x) => x.uuid ? x : ({
  uuid: x.filing_uuid, url: x.filing_document_url, type: x.filing_type, typeLabel: x.filing_type_display,
  year: x.filing_year, period: x.filing_period, posted: x.dt_posted,
  income: x.income == null ? null : Number(x.income), expenses: x.expenses == null ? null : Number(x.expenses),
  registrant: x.registrant && x.registrant.name, registrantId: x.registrant && x.registrant.id,
  client: x.client && x.client.name, clientId: x.client && x.client.id, clientDesc: decodeEntities((x.client && x.client.general_description) || ""),
  activities: (x.lobbying_activities || []).map((a) => ({ code: a.general_issue_code, text: a.description || "" })),
});

export function matchingActivities(f, topic) {
  const re = new RegExp(topic.match, "i");
  return (f.activities || []).filter((a) => (!topic.issueCode || a.code === topic.issueCode) && re.test(a.text || ""));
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

export function positionOf(clientFilings, topic) {
  const hits = [];
  for (const rule of topic.textRules || []) {
    const re = new RegExp(rule.pattern, "i");
    for (const f of clientFilings) for (const a of matchingActivities(f, topic)) {
      if (re.test(a.text)) hits.push({ position: rule.position, text: a.text.replace(/\s+/g, " ").trim(), url: f.url });
    }
  }
  const sides = [...new Set(hits.map((h) => h.position))];
  if (sides.length !== 1) return { position: "unclear" };
  const h = hits[0];
  return { position: h.position, basis: "Filing text: “" + h.text.slice(0, 280) + "”", basisUrl: h.url };
}

function industryOf(client, checks) {
  const hay = (client.name + " " + (client.desc || "")).toLowerCase();
  return (checks || []).filter((c) => new RegExp(c.pattern, "i").test(hay)).map((c) => c.key);
}

export function buildTopic(topic, raw) {
  const all = raw.map(slim);
  const hits = all.filter((f) => matchingActivities(f, topic).length);
  const reports = dedupeReports(hits);
  const byClient = new Map();
  const allByClient = new Map();
  for (const f of hits) {
    const k = f.client || "(no client)";
    if (!allByClient.has(k)) allByClient.set(k, []);
    allByClient.get(k).push(f);
  }
  for (const f of reports) {
    const k = f.client || "(no client)";
    if (!byClient.has(k)) byClient.set(k, []);
    byClient.get(k).push(f);
  }
  // A client that filed only a registration still lobbied, so keep it with no reported amount.
  for (const k of allByClient.keys()) if (!byClient.has(k)) byClient.set(k, []);
  const clients = [...byClient.entries()].map(([name, fs_]) => {
    fs_.sort((a, b) => (a.year - b.year) || String(a.period).localeCompare(String(b.period)));
    const amount = fs_.reduce((s, f) => s + (f.income != null ? f.income : f.expenses != null ? f.expenses : 0), 0);
    const texts = [];
    for (const f of fs_) for (const a of matchingActivities(f, topic)) { const t = a.text.replace(/\s+/g, " ").trim(); if (!texts.includes(t)) texts.push(t); }
    const row = { name, desc: (fs_[0] || (allByClient.get(name) || [])[0] || {}).clientDesc || "", amount: Math.round(amount), reports: fs_.length,
      ...positionOf(allByClient.get(name) || fs_, topic),
      excerpts: texts.slice(0, 3).map((t) => t.slice(0, 300)),
      filings: [...fs_, ...(allByClient.get(name) || []).filter((f) => !fs_.includes(f))].map((f) => ({ url: f.url, year: f.year, period: f.period, type: f.typeLabel, registrant: f.registrant,
        amount: f.income != null ? f.income : f.expenses, amountKind: f.income != null ? "income" : f.expenses != null ? "expenses" : null })) };
    const ind = industryOf(row, topic.industryChecks);
    if (ind.length) row.industries = ind;
    return row;
  }).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

  // Industry checks also look at matched filings that are not quarterly reports
  // (registrations), because the question is whether such a client lobbied at all.
  const industryChecks = (topic.industryChecks || []).map((c) => {
    const re = new RegExp(c.pattern, "i");
    const seen = new Map();
    for (const f of hits) {
      const hay = ((f.client || "") + " " + (f.clientDesc || ""));
      if (!re.test(hay)) continue;
      const k = f.client || "(no client)";
      if (!seen.has(k)) seen.set(k, { name: k, desc: f.clientDesc || "", filings: [] });
      seen.get(k).filings.push({ url: f.url, year: f.year, period: f.period, type: f.typeLabel, registrant: f.registrant });
    }
    const found = [...seen.values()];
    return { key: c.key, label: c.label, found: found.length > 0, clients: found };
  });

  const periods = [...new Set(reports.map((f) => f.year + " " + f.period))].sort();
  const out = { key: topic.key, title: topic.title, note: topic.note, issueCode: topic.issueCode || null, search: topic.search,
    positions: topic.positions, placements: topic.placements || [], filingsPulled: all.length, filingsMatched: hits.length, reportsCounted: reports.length,
    periods, totalAmount: clients.reduce((s, c) => s + c.amount, 0), clients };
  if (industryChecks.length) out.industryChecks = industryChecks;
  if (topic.record) out.record = topic.record;
  return out;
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
    const missing = seed.topics.filter((t) => !(doc.topics || []).some((x) => x.key === t.key)).map((t) => t.key);
    if (missing.length) { console.error("lda-lobbying.json missing topics: " + missing.join(", ")); process.exit(1); }
    console.log("lda lobbying topics: " + doc.topics.map((t) => t.key + " (" + t.clients.length + " clients)").join(", "));
    return;
  }
  const cacheDir = args.includes("--from-cache") || args.includes("--pull-only")
    ? args[args.indexOf(args.includes("--from-cache") ? "--from-cache" : "--pull-only") + 1] : null;
  if (cacheDir) fs.mkdirSync(cacheDir, { recursive: true });
  const raw = {};
  for (const t of seed.topics) {
    const file = cacheDir ? path.join(cacheDir, "lda-" + t.key + ".json") : null;
    if (args.includes("--from-cache")) {
      const saved = JSON.parse(fs.readFileSync(file, "utf8"));
      raw[t.key] = (Array.isArray(saved) ? saved : Object.values(saved.filings || {})).map(slim);
    } else {
      const list = await pullTopic(t, t.fromYear || seed.fromYear, t.toYear || seed.toYear, file || path.join("/tmp", "lda-" + t.key + ".json"));
      raw[t.key] = list.map(slim);
      if (file) fs.writeFileSync(path.join(cacheDir, "lda-" + t.key + ".slim.json"), JSON.stringify(raw[t.key]));
    }
  }
  if (args.includes("--pull-only")) {
    for (const t of seed.topics) console.log(t.key, "pulled", raw[t.key].length);
    return;
  }
  const doc = build(seed, raw, new Date().toISOString().slice(0, 10));
  fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify(doc) + "\n");
  for (const t of doc.topics) console.log(t.key, "pulled", t.filingsPulled, "matched", t.filingsMatched, "reports", t.reportsCounted, "clients", t.clients.length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
