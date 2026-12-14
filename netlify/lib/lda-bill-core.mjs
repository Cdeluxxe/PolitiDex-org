// ─────────────────────────────────────────────────────────────────────────────
// lda-bill-core.mjs — lobbying filings that name a federal bill, for its page
// ─────────────────────────────────────────────────────────────────────────────
// Reads the public Lobbying Disclosure Act database (lda.gov/api/v1, the Senate
// Office of Public Records' LD-2 quarterly reports) and folds it into ONE
// record per federal bill page: the "Lobbying reports that name this bill"
// section the /b/ page prints (share-preview.ts billLobbyingBlock).
// Pure: no Blobs and no network of its own. The scheduled job
// (netlify/functions/lda-bill-lobbying-cron.mts) passes in a store and fetch.
// The person-level LDA job (lda-core.mjs) is separate and unchanged.
//
// WHAT "NAMES THIS BILL" MEANS. An LD-2 lists each issue the client was lobbied
// on, in free text ("Issues related to S. 5653 - …"). There is no bill-number
// field. A report counts for a bill when one of its issue entries carries the
// bill's own citation — prefix and number, in any of the spellings filers use
// ("H.R. 992", "HR 992", "H.R.992", "S. 5653", "S 5653", "S.J.Res. 104",
// "S.J. Res. 104") — and its filing year falls in the bill's Congress (the
// 119th is 2025–26). Descriptions almost never say the Congress; the year does:
// "H.R. 22" in 2023 is a different bill from "H.R. 22" in 2025. A bare number
// in a list ("H.R. 634, 677, 992") is NOT counted: precision over recall.
// Amendments (H.Amdt., S.Amdt.) and nominations have no section.
//
// WHAT THE RECORD HOLDS. Per client + firm: the quarters, the number of
// reports, each report's amount exactly as filed (income when a firm reports
// for a client, expenses when an organisation lobbies for itself — the
// client's WHOLE quarter on ALL issues, never a figure for this bill, and never
// summed into one), the lobbyists listed on the issue entries that name the
// bill with any covered (past government) position as the filing lists it,
// and, only when the filing's own words state a side right before the bill
// number ("Oppose S. 5653 due to …"), that short clause quoted verbatim. No
// side is ever inferred or labelled by PolitiDex.
//
// Party labels and the word "bipartisan" are PolitiDex copy rules. Quoted
// filing text is cut to the short clause around the bill number; a clause that
// would still carry such a word is not quoted. In covered-position text a
// party tag ("(D-NV)") keeps only its state ("(NV)") and a party word becomes
// "[…]". Client and firm names are printed as filed.
//
// An amendment replaces the report it amends (same firm, client, year and
// quarter: the latest posted wins). Registrations and "no activity" reports are
// not counted.
//
// Limits. Without a key the API answers about 15 requests a minute and 25 rows
// a page (a report is returned once per matching issue entry, so rows are
// de-duplicated by filing id). A run spaces its requests, stops at a small
// call cap, and stops at once on HTTP 429. A read that does not finish in one
// run is saved and resumed. A bill named in more than MAX_PAGES pages of rows
// keeps the newest ones and says the list is partial. After the first full
// read a refresh asks only for filings posted since the last read (minus a
// 14-day overlap). Failures write nothing to the record.
// ─────────────────────────────────────────────────────────────────────────────

import { isReportType } from "./lda-core.mjs";

export const API = "https://lda.gov/api/v1/filings/";
export const SEARCH = "https://lda.gov/filings/public/filing/search/";
export const STORE_NAME = "bill-lobbying";
export const INDEX_KEY = "state/index.json";
export const VERSION = "bl-v1";
export const PAGE_SIZE = 25;
export const MAX_PAGES = 40;           // rows read per bill per full read: 1,000
export const MAX_ROWS = 60;            // client + firm rows kept on the record
export const MAX_LOBBYISTS = 8;        // per row
export const MAX_QUOTES = 2;           // per row
export const MAX_COVERED = 220;        // characters of one covered position
export const OVERLAP_DAYS = 14;
export const ERROR_RETRY_MS = 60 * 60 * 1000;
export const UA = "PolitiDex LDA bill reader (public records; +https://politidex.fyi)";
const DAY = 86400000;

// ── citations ───────────────────────────────────────────────────────────────
// Each federal measure type: how a page spells it, the pattern a filing may
// use, and the API phrase queries (the API's phrase search treats "S 5653" and
// "S. 5653" alike, but "HR 992" and "H.R. 992" as different words).
const TYPES = [
  { pre: "H.R.", pat: "H\\.?\\s?R\\.?", q: (n) => [`H.R. ${n}`, `HR ${n}`, `H.R.${n}`] },
  { pre: "S.", pat: "S\\.?", q: (n) => [`S. ${n}`] },
  { pre: "H.J.Res.", pat: "H\\.?\\s?J\\.?\\s?Res\\.?", q: (n) => [`H.J.Res. ${n}`, `H.J. Res. ${n}`] },
  { pre: "S.J.Res.", pat: "S\\.?\\s?J\\.?\\s?Res\\.?", q: (n) => [`S.J.Res. ${n}`, `S.J. Res. ${n}`] },
  { pre: "H.Con.Res.", pat: "H\\.?\\s?Con\\.?\\s?Res\\.?", q: (n) => [`H.Con.Res. ${n}`, `H. Con. Res. ${n}`] },
  { pre: "S.Con.Res.", pat: "S\\.?\\s?Con\\.?\\s?Res\\.?", q: (n) => [`S.Con.Res. ${n}`, `S. Con. Res. ${n}`] },
  { pre: "H.Res.", pat: "H\\.?\\s?Res\\.?", q: (n) => [`H.Res. ${n}`, `H. Res. ${n}`] },
  { pre: "S.Res.", pat: "S\\.?\\s?Res\\.?", q: (n) => [`S.Res. ${n}`, `S. Res. ${n}`] },
];

/**
 * A page's federal citation → { pre, n, re, queries } or null for anything that
 * has no section (amendments, nominations, state bills, malformed numbers).
 */
export function citationOf(number) {
  const m = String(number || "").replace(/\s+/g, " ").trim().match(/^([A-Za-z.]+) (\d{1,5})$/);
  if (!m) return null;
  const t = TYPES.find((x) => x.pre === m[1]);
  if (!t) return null;
  const n = String(Number(m[2]));
  if (n === "0") return null;
  // Not after a letter or a dot ("U.S. 5", "H.J.Res." is not "S."), and the
  // number must end there ("S. 56530" is not "S. 5653").
  const re = new RegExp(`(?<![A-Za-z.])${t.pat}\\s{0,2}(?:No\\.?\\s?)?0*${n}(?![\\d])`, "g");
  return { pre: t.pre, n, re, queries: t.q(n) };
}

/** Does this text cite the bill? */
export function cites(text, cit) {
  if (!cit || !text) return false;
  cit.re.lastIndex = 0;
  return cit.re.test(String(text));
}

/** The filing years of a Congress: the 119th is [2025, 2026]. */
export function congressYears(congress) {
  const c = Number(congress);
  if (!Number.isInteger(c) || c < 100 || c > 200) return null;
  return [2 * c + 1787, 2 * c + 1788];
}

/** The API's phrase query for a citation: `"H.R. 992" OR "HR 992" OR …`. */
export const issueQuery = (cit) => cit.queries.map((q) => `"${q}"`).join(" OR ");

export function pageUrl(cit, since, page) {
  const q = new URLSearchParams({
    filing_specific_lobbying_issues: issueQuery(cit),
    filing_dt_posted_after: since,
    ordering: "-dt_posted",
    page_size: String(PAGE_SIZE),
    page: String(page),
  });
  return `${API}?${q}`;
}

/** lda.gov's own public search for the same words, for "see every filing". */
export const searchUrl = (cit) => `${SEARCH}?${new URLSearchParams({ report_issue_area_description: issueQuery(cit), search: "search" })}`;

// ── copy rules on quoted text ───────────────────────────────────────────────
const BANNED_RE = /\b(?:bi-?partisan\w*|democrat\w*|republican\w*|GOP|DNC|RNC|NRCC|DCCC|NRSC|DSCC)\b|\((?:D|R|I)\s?-\s?[A-Za-z. ]{2,20}\)|\b(?:Dem|Rep)\.\s?Party\b/i;
export const hasBanned = (s) => BANNED_RE.test(String(s || ""));

/** Covered-position text as filed, minus party labels: "(D-NV)" → "(NV)", "Democratic" → "[…]". */
export function scrubCovered(s) {
  let t = String(s || "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  t = t.replace(/\(\s?(?:D|R|I)\s?-\s?([A-Za-z. ]{2,20})\)/g, "($1)");
  t = t.replace(/\b(?:(?:D|R|I)-(?=[A-Z]{2}\b))/g, "");
  t = t.replace(/\b(?:bi-?partisan\w*|democrat\w*|republican\w*|GOP|DNC|RNC|NRCC|DCCC|NRSC|DSCC)\b/gi, "[…]");
  if (t.length > MAX_COVERED) t = t.slice(0, MAX_COVERED).replace(/\s+\S*$/, "") + " …";
  return t;
}

// A side word, immediately before the citation (a few words at most, nothing
// but an article or "passage of" between them): "Oppose S. 5653",
// "Support passage of H.R. 22", "in support of the S. 5653".
const SIDE_BEFORE = /\b(support(?:s|ed|ing)?|oppos(?:e|es|ed|ing|ition)|in favor of)\b(?:\s+(?:of|to|for|the|passage|enactment|final|bill|legislation|,)){0,4}\s*$/i;

const ANY_CITE = /(?<![A-Za-z.])(?:H\.?\s?R\.?|S\.?|H\.?\s?J\.?\s?Res\.?|S\.?\s?J\.?\s?Res\.?|H\.?\s?Con\.?\s?Res\.?|S\.?\s?Con\.?\s?Res\.?|H\.?\s?Res\.?|S\.?\s?Res\.?|P\.?\s?L\.?)\s{0,2}\d/;
const SIDE_ANY = /\b(?:support(?:s|ed|ing)?|oppos(?:e|es|ed|ing|ition)|in favor of)\b/i;
const AFTER_ACT = /\bAct(?: of \d{4})?(?=\s+[A-Z])/;
function tailStop(tail) {
  let stop = tail.length;
  for (const re of [ANY_CITE, SIDE_ANY]) { const m = tail.slice(1).match(re); if (m) stop = Math.min(stop, m.index + 1); }
  const a = tail.match(AFTER_ACT);
  if (a) stop = Math.min(stop, a.index + a[0].length);
  const e = tail.indexOf(" … ");
  if (e >= 0) stop = Math.min(stop, e);
  return stop;
}

function sentencesOf(desc) {
  // Newlines and semicolons end a clause; so does ". " before a capital
  // letter ("impacts. Oppose …") but not before a number ("S. 5653").
  return String(desc || "").split(/\r?\n+|;\s+|(?<=[.!?])\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
}

/**
 * The filing's own words when they state a side right before the bill number,
 * cut to a short clause; null otherwise. Never paraphrased.
 */
export function sideQuote(desc, cit) {
  for (const s of sentencesOf(desc)) {
    cit.re.lastIndex = 0;
    let m;
    while ((m = cit.re.exec(s))) {
      const before = s.slice(0, m.index);
      const side = before.match(SIDE_BEFORE);
      if (!side) continue;
      const start = side.index;
      const end = m.index + m[0].length;
      let head = s.slice(start, end);
      if (hasBanned(head)) return null;
      // The rest of the clause, up to ~90 characters, ending on a word, and
      // stopping before the next item: another citation, another side word,
      // or a new capitalised item right after a title's "Act".
      let tail = s.slice(end);
      let cut = false;
      const stop = tailStop(tail);
      if (stop < tail.length) { tail = tail.slice(0, stop); cut = true; }
      if (tail.length > 90) { tail = tail.slice(0, 90).replace(/\s+\S*$/, ""); cut = true; }
      if (hasBanned(tail)) { tail = ""; cut = s.length > end; }
      tail = tail.replace(/[\s,;:(–—-]+$/, "");
      let q = (head + tail).trim();
      if (start > 0) q = "… " + q;
      if (cut) q = q.replace(/[.\s]+$/, "") + " …";
      return q;
    }
  }
  return null;
}

// ── filings ─────────────────────────────────────────────────────────────────
const ldaUrl = (u) => (/^https:\/\/lda(\.senate)?\.gov\/[^\s"<>]*$/.test(String(u || "")) ? String(u).replace("://lda.senate.gov/", "://lda.gov/") : "");
const quarterOf = (f) => {
  const p = String(f.filing_period || "");
  const m = p.match(/^(first|second|third|fourth)_quarter$/);
  if (m) return { first: 1, second: 2, third: 3, fourth: 4 }[m[1]];
  const d = String(f.filing_type || "").match(/[1-4]/);
  return d ? Number(d[0]) : 0;
};
const money = (v) => {
  if (v == null || v === "") return null;
  const x = Number(v);
  return Number.isFinite(x) && x >= 0 ? x : null;
};
const middleOf = (m) => { const t = String(m || "").trim().replace(/\.+$/, ""); return !t ? "" : t.length === 1 ? `${t}.` : t; };
const nameOf = (l) => [l.first_name, middleOf(l.middle_name), l.last_name, l.suffix_display || l.suffix || ""]
  .map((x) => String(x || "").trim()).filter(Boolean).join(" ");
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * One API filing → the compact row the record is built from, or null when it is
 * not an LD-2 report in the bill's Congress or no issue entry cites the bill.
 */
export function compactFiling(f, cit, years) {
  if (!f || typeof f !== "object" || !isReportType(f.filing_type)) return null;
  const year = Number(f.filing_year);
  if (!years || !years.includes(year)) return null;
  const q = quarterOf(f);
  if (!q) return null;
  const lob = new Map();
  const quotes = [];
  const issues = [];
  let named = false;
  for (const a of Array.isArray(f.lobbying_activities) ? f.lobbying_activities : []) {
    const desc = a && a.description;
    if (!cites(desc, cit)) continue;
    named = true;
    const label = String(a.general_issue_code_display || a.general_issue_code || "").trim();
    if (label && !issues.includes(label)) issues.push(label);
    const sq = sideQuote(desc, cit);
    if (sq && !quotes.includes(sq)) quotes.push(sq);
    for (const l of Array.isArray(a.lobbyists) ? a.lobbyists : []) {
      const p = l && l.lobbyist;
      if (!p) continue;
      const id = String(p.id ?? nameOf(p));
      const name = nameOf(p);
      if (!name) continue;
      const cp = scrubCovered(l.covered_position);
      const prev = lob.get(id);
      if (!prev) lob.set(id, { id, name, cp });
      else if (!prev.cp && cp) prev.cp = cp;
    }
  }
  if (!named) return null;
  const reg = f.registrant || {}, cl = f.client || {};
  return {
    id: String(f.filing_uuid || ""),
    type: String(f.filing_type),
    year, q,
    posted: String(f.dt_posted || ""),
    reg: { id: reg.id ?? null, name: String(reg.name || "").replace(/\s+/g, " ").trim() },
    client: { id: cl.id ?? cl.client_id ?? null, name: String(cl.name || "").replace(/\s+/g, " ").trim() },
    income: money(f.income),
    expenses: money(f.expenses),
    url: ldaUrl(f.filing_document_url),
    issues,
    lob: [...lob.values()],
    quotes: quotes.slice(0, MAX_QUOTES),
  };
}

/** The latest-posted filing for each firm / client / year / quarter (an amendment replaces its report). */
export function dedupeReports(filings, years) {
  const best = new Map();
  for (const f of filings || []) {
    if (!f || !f.id || (years && !years.includes(Number(f.year)))) continue;
    const k = [f.reg && (f.reg.id ?? f.reg.name), f.client && (f.client.id ?? f.client.name), f.year, f.q].join("|");
    const prev = best.get(k);
    if (!prev || String(f.posted) > String(prev.posted)) best.set(k, f);
  }
  return [...best.values()];
}

// ── the record ──────────────────────────────────────────────────────────────
export const recordKey = (s, n) => `us/${s}/${encodeURIComponent(n)}`;
export const stateKey = (s, n) => `state/${recordKey(s, n)}`;
const qLabel = (f) => `${f.year} Q${f.q}`;

export function buildRecord({ s, n }, filings, asOf, { partial = false, maxRows = MAX_ROWS } = {}) {
  const cit = citationOf(n);
  const years = congressYears(s);
  const reports = dedupeReports(filings, years);
  const rows = new Map();
  const clients = new Set();
  let withPast = 0;
  for (const r of reports) {
    const ck = String(r.client.id ?? fold(r.client.name));
    clients.add(ck);
    const k = `${ck}|${r.reg.id ?? fold(r.reg.name)}`;
    const row = rows.get(k) || { client: r.client.name, firm: fold(r.reg.name) === fold(r.client.name) ? "" : r.reg.name, reports: [], lob: new Map(), quotes: [] };
    row.reports.push(r);
    for (const l of r.lob || []) {
      const prev = row.lob.get(l.id);
      if (!prev) row.lob.set(l.id, { name: l.name, cp: l.cp || "" });
      else if (!prev.cp && l.cp) prev.cp = l.cp;
    }
    for (const qt of r.quotes || []) if (!row.quotes.some((x) => x.t === qt)) row.quotes.push({ t: qt, q: qLabel(r), url: r.url });
    if ((r.lob || []).some((l) => l.cp)) withPast++;
    rows.set(k, row);
  }
  const out = [...rows.values()].map((row) => {
    const reps = row.reports.slice().sort((a, b) => (a.year - b.year) || (a.q - b.q) || (a.posted < b.posted ? -1 : 1));
    const lob = [...row.lob.values()].sort((a, b) => (b.cp ? 1 : 0) - (a.cp ? 1 : 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return {
      client: row.client,
      firm: row.firm,
      reports: reps.length,
      latest: reps[reps.length - 1].posted,
      filings: reps.map((r) => ({
        q: qLabel(r),
        url: r.url,
        amount: r.income != null ? r.income : r.expenses,
        kind: r.income != null ? "income" : r.expenses != null ? "expenses" : "",
      })),
      lobbyists: lob.slice(0, MAX_LOBBYISTS),
      moreLobbyists: Math.max(0, lob.length - MAX_LOBBYISTS),
      quotes: row.quotes.slice(0, MAX_QUOTES),
    };
  });
  // Most reports first, then the most recently filed, then by name. Never by money.
  out.sort((a, b) => b.reports - a.reports || (a.latest < b.latest ? 1 : a.latest > b.latest ? -1 : 0) || (a.client < b.client ? -1 : a.client > b.client ? 1 : 0));
  const quarters = [...new Set(reports.map(qLabel))].sort();
  return {
    v: VERSION, key: recordKey(s, n), s: String(s), n: String(n), asOf, source: "LDA",
    years, reports: reports.length, clients: clients.size, withPast, quarters, partial: !!partial,
    search: cit ? searchUrl(cit) : SEARCH,
    rows: out.slice(0, maxRows),
    moreRows: Math.max(0, out.length - maxRows),
  };
}

export function isBillLobbyingRecord(r) {
  return !!r && typeof r === "object" && r.v === VERSION && r.source === "LDA" && typeof r.s === "string" && typeof r.n === "string" &&
    typeof r.reports === "number" && Array.isArray(r.rows) && typeof r.asOf === "string";
}

/** The record for this page only: a record for another address is never printed. */
export function lobbyingForPage(rec, sitting, number) {
  if (!isBillLobbyingRecord(rec)) return null;
  if (rec.s !== String(sitting) || rec.n !== String(number).replace(/\s+/g, " ").trim()) return null;
  return rec;
}

// ── the queue ───────────────────────────────────────────────────────────────
// How long a bill's record stays fresh. LD-2s are due 20 days after each
// quarter; most arrive in the ~7 weeks after a quarter ends (Jan, Apr, Jul,
// Oct + ~50 days). A Congress whose last reports are in is read monthly
// (amendments only).
export function refreshMs(congress, nowMs) {
  const years = congressYears(congress);
  const d = new Date(nowMs);
  if (years && nowMs > Date.UTC(years[1] + 1, 2, 15)) return 30 * DAY;
  const qStart = Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) * 3, 1);
  return nowMs - qStart < 52 * DAY ? 2 * DAY : 7 * DAY;
}

/** Order: a read in progress, never read, then due (oldest first). Failed reads wait an hour. */
export function queueOrder(bills, index, nowMs) {
  const st = (index && index.bills) || {};
  const t = (d) => (d ? Date.parse(d) || 0 : 0);
  const rows = [];
  for (const b of bills) {
    const s = st[b.key] || {};
    if (s.status === "error" && nowMs - t(s.at) < ERROR_RETRY_MS) continue;
    let cls;
    if (s.scanning) cls = 0;
    else if (!s.asOf) cls = 1;
    else if (nowMs - t(s.asOf) >= refreshMs(b.s, nowMs)) cls = 2;
    else continue;
    rows.push([cls, cls === 2 ? t(s.asOf) : t(s.at), b.key, b]);
  }
  rows.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : 1));
  return rows.map((r) => r[3]);
}

/** The bills that get a section: federal bills and resolutions only, one per key. */
export function sectionBills(keys) {
  const out = new Map();
  for (const k of keys || []) {
    const m = String(k || "").match(/^(\d{1,3})\|(.+)$/);
    if (!m) continue;
    const s = m[1], n = m[2].replace(/\s+/g, " ").trim();
    if (!congressYears(s) || !citationOf(n)) continue;
    const key = recordKey(s, n);
    if (!out.has(key)) out.set(key, { key, s, n });
  }
  return [...out.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** "us/119/H.R.%20992" (a bill-pages Blobs key) → "119|H.R. 992", or null. */
export function docKeyFromPageKey(k) {
  const m = String(k || "").match(/^us\/(\d{1,3})\/([^/]+)$/);
  if (!m) return null;
  try { return `${m[1]}|${decodeURIComponent(m[2])}`; } catch { return null; }
}

// ── the run ─────────────────────────────────────────────────────────────────
// store: { get(key, { type: "json" }), setJSON(key, value) } (Netlify Blobs shape).
export async function runBillLda({
  bills, store, fetch, apiKey = "", log = () => {}, now = () => Date.now(),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), budgetMs = 18000, maxCalls, gapMs, maxPages = MAX_PAGES,
}) {
  const t0 = now();
  gapMs = gapMs ?? (apiKey ? 600 : 4100);
  maxCalls = maxCalls ?? (apiKey ? 25 : 5);
  const report = { bills: bills.length, attempted: 0, ok: 0, failed: 0, pending: 0, calls: 0, reports: 0, stoppedBy: "", errors: [] };
  const index = (await store.get(INDEX_KEY, { type: "json" })) || { v: 1, bills: {} };
  if (!index.bills || typeof index.bills !== "object") index.bills = {};
  const queue = queueOrder(bills, index, t0);
  report.due = queue.length;
  const headers = { "user-agent": UA, accept: "application/json" };
  if (apiKey) headers.authorization = `Token ${apiKey}`;
  let lastCall = 0;
  const out = () => (now() - t0 > budgetMs ? "time budget" : report.calls >= maxCalls ? "call cap" : "");
  const iso = (ms) => new Date(ms).toISOString();

  for (const b of queue) {
    if ((report.stoppedBy = out())) break;
    const cit = citationOf(b.n);
    const years = congressYears(b.s);
    report.attempted++;
    const idx = index.bills[b.key] || {};
    let st = null;
    try { st = await store.get(stateKey(b.s, b.n), { type: "json" }); } catch (e) { st = null; }
    st = st && typeof st === "object" ? st : {};
    let scan = st.scan && Array.isArray(st.scan.found) ? st.scan : null;
    if (!scan) {
      const fullSince = `${years[0]}-01-01`;
      const prev = idx.asOf && Array.isArray(st.filings) ? Date.parse(idx.asOf) : NaN;
      const since = Number.isFinite(prev) ? iso(Math.max(Date.parse(fullSince), prev - OVERLAP_DAYS * DAY)).slice(0, 10) : fullSince;
      scan = { startedAt: iso(t0), since, full: since === fullSince, page: 1, found: [], partial: false };
    }
    let failed = "", pending = false;
    for (;;) {
      if ((report.stoppedBy = out())) { pending = true; break; }
      const wait = lastCall ? gapMs - (now() - lastCall) : 0;
      if (wait > 0) await sleep(wait);
      lastCall = now();
      report.calls++;
      let res;
      try { res = await fetch(pageUrl(cit, scan.since, scan.page), { headers, signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined }); }
      catch (e) { failed = `LDA API unreachable (${e.message || e})`; break; }
      if (res.status === 429) { report.stoppedBy = "rate limit (HTTP 429)"; pending = true; break; }
      if (!res.ok) { failed = `LDA API HTTP ${res.status}`; break; }
      let j;
      try { j = await res.json(); } catch (e) { failed = "LDA API: reply is not JSON"; break; }
      if (!j || !Array.isArray(j.results) || typeof j.count !== "number") { failed = "LDA API: unexpected reply"; break; }
      const seen = new Set(scan.found.map((f) => f.id));
      for (const f of j.results) {
        const c = compactFiling(f, cit, years);
        if (c && c.id && !seen.has(c.id)) { scan.found.push(c); seen.add(c.id); }
      }
      if (!(j.next && j.results.length)) break;
      if (scan.page >= maxPages) { scan.partial = true; break; }
      scan.page++;
      try { await store.setJSON(stateKey(b.s, b.n), { ...st, scan }); }
      catch (e) { failed = `progress not saved (${e.message || e})`; break; }
    }
    const at = iso(now());
    if (failed) {
      report.failed++;
      report.errors.push(`${b.key}: ${failed}`);
      log(`lda-bill-lobbying: FAIL ${b.key} — ${failed}; record left as it was`);
      index.bills[b.key] = { ...idx, status: "error", at, error: failed.slice(0, 200), scanning: !!(st.scan) };
      continue;
    }
    if (pending) {
      report.pending++;
      try { await store.setJSON(stateKey(b.s, b.n), { ...st, scan }); } catch (e) {}
      index.bills[b.key] = { ...idx, status: "pending", at, scanning: true };
      log(`lda-bill-lobbying: PENDING ${b.key} — ${report.stoppedBy}; read saved at page ${scan.page}, record left as it was`);
      break;
    }
    // Read complete. A refresh merges into what the last read held; the newest
    // copy of each filing wins.
    const merged = new Map();
    if (!scan.full && Array.isArray(st.filings)) for (const f of st.filings) if (f && f.id) merged.set(f.id, f);
    for (const f of scan.found) merged.set(f.id, f);
    const filings = [...merged.values()].filter((f) => years.includes(Number(f.year)));
    const partial = scan.full ? scan.partial : !!(st.partial || scan.partial);
    const rec = buildRecord(b, filings, scan.startedAt, { partial });
    try {
      await store.setJSON(recordKey(b.s, b.n), rec);
      await store.setJSON(stateKey(b.s, b.n), { filings, partial, scan: null });
      index.bills[b.key] = { asOf: rec.asOf, status: "ok", at, reports: rec.reports, partial };
      report.ok++; report.reports += rec.reports;
      log(`lda-bill-lobbying: OK ${b.key} — ${rec.reports} report(s), ${rec.clients} client(s)${partial ? " (partial)" : ""}`);
    } catch (e) {
      report.failed++;
      report.errors.push(`${b.key}: record not saved (${e.message || e})`);
      index.bills[b.key] = { ...idx, status: "error", at, error: `record not saved`, scanning: false };
      log(`lda-bill-lobbying: FAIL ${b.key} — record not saved (${e.message || e})`);
    }
  }
  index.updatedAt = iso(now());
  try { await store.setJSON(INDEX_KEY, index); }
  catch (e) { report.errors.push(`index not saved (${e.message || e})`); log(`lda-bill-lobbying: index not saved — ${e.message || e}`); }
  report.ms = now() - t0;
  return report;
}

export function summaryLine(r) {
  return `lda-bill-lobbying: ${r.ok} ok, ${r.failed} failed, ${r.pending} pending of ${r.attempted} attempted (${r.due} due of ${r.bills}); ${r.calls} call(s), ${r.reports} report(s)${r.stoppedBy ? `; stopped by ${r.stoppedBy}` : ""}`;
}
