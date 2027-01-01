// ─────────────────────────────────────────────────────────────────────────────
// ptr-core.mjs — the scheduled STOCK Act trades job, without the database
// ─────────────────────────────────────────────────────────────────────────────
// Reads the two official sources for sitting federal members' periodic
// transaction reports (PTRs) and folds them into ONE record per person, the
// record the "Trades in office" glance line reads (finance-lane.js):
//
//   House   disclosures-clerk.house.gov/public_disc/financial-pdfs/<year>FD.zip
//           — the Clerk's yearly filing index (tab-separated, FilingType "P"
//           is a PTR), matched to the roster by state/district + last name;
//           each electronic PTR is a PDF at public_disc/ptr-pdfs/<year>/<id>.pdf,
//           read cell by cell from its text layer (x/y positions).
//           Scanned paper PTRs (ids not starting with 2) have no text layer:
//           they are listed as unread with their link, never guessed at.
//   Senate  efdsearch.senate.gov — the accept-terms session, then the search
//           endpoint for every senator's Periodic Transaction Reports since the
//           window opens, matched by last + first name; each electronic PTR is
//           an HTML table at /search/view/ptr/<uuid>/. Paper PTRs
//           (/search/view/paper/…) are images: listed as unread.
//
// What a trade is: { ticker, asset, type: buy | sell | exchange, amount (the
// range exactly as printed, hyphen shown as an en dash), date, filed, owner:
// "" (self) | spouse | joint | dependent, url (the filing) }. Ranges are never
// turned into a figure; a row that cannot be read whole is not a trade.
//
// Failures write nothing. A source that cannot be read (an index, the eFD
// session or a search page) fails every person on it; a filing that cannot be
// fetched fails its person. Either way the person's last good record is left
// exactly as it was. A filing that was read is cached by its id (filings are
// immutable), so a run only fetches filings it has not read before.
// ─────────────────────────────────────────────────────────────────────────────
import { inflateRawSync } from "node:zlib";

export const SINCE = "2025-01-01";
export const STORE_MAX = 20;
export const CLERK = "https://disclosures-clerk.house.gov/public_disc/";
export const EFD = "https://efdsearch.senate.gov";
const UA = "PolitiDex STOCK Act reader (public records)";

// ── small helpers ───────────────────────────────────────────────────────────
export const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
// "6/20/2025" or "06/20/2025" → "2025-06-20"; else "".
export function isoDate(s) {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(String(s || ""));
  return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : "";
}
// "$1,001 - $15,000" → "$1,001–$15,000"; "Over $50,000,000" stays. Text, never a number.
export function amountText(s) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  const m = /^(\$[\d,]+)\s*-\s*(\$[\d,]+)$/.exec(t);
  if (m) return `${m[1]}–${m[2]}`;
  // "Over $50,000,000", "Spouse/DC Over $1,000,000"; a cut-off "$15,001 -" is not an amount.
  // An exact amount, when the filer gave one ("$2,761.57"), is shown as printed.
  return /^(?:Spouse\/DC )?Over \$[\d,]+$/i.test(t) || /^\$[\d,]+(?:\.\d{2})?$/.test(t) ? t : "";
}
const decode = (s) => String(s || "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#x27;/g, "'");
const cellText = (h) => decode(String(h || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// ── zip (the Clerk's index): stored or deflated entries ─────────────────────
export function unzip(buf) {
  const b = Buffer.from(buf);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("not a zip file");
  const count = b.readUInt16LE(eocd + 10);
  let p = b.readUInt32LE(eocd + 16);
  const out = {};
  for (let k = 0; k < count; k++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error("bad zip directory");
    const method = b.readUInt16LE(p + 10), csize = b.readUInt32LE(p + 20);
    const nlen = b.readUInt16LE(p + 28), xlen = b.readUInt16LE(p + 30), clen = b.readUInt16LE(p + 32);
    const lho = b.readUInt32LE(p + 42);
    const name = b.slice(p + 46, p + 46 + nlen).toString("utf8");
    const start = lho + 30 + b.readUInt16LE(lho + 26) + b.readUInt16LE(lho + 28);
    const data = b.slice(start, start + csize);
    out[name] = method === 0 ? data : method === 8 ? inflateRawSync(data) : null;
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

// ── House: the index ────────────────────────────────────────────────────────
// TSV: Prefix Last First Suffix FilingType StateDst Year FilingDate DocID.
export function parseHouseIndex(text) {
  const rows = [];
  for (const line of String(text || "").split(/\r?\n/).slice(1)) {
    const f = line.split("\t");
    if (f.length < 9 || f[4] !== "P") continue;
    const id = String(f[8] || "").trim();
    if (!/^\d{5,10}$/.test(id)) continue;
    rows.push({ last: f[1].trim(), first: f[2].trim(), seat: f[5].trim(), year: String(f[6]).trim(), filed: isoDate(f[7]), id });
  }
  return rows;
}
export const housePtrUrl = (r) => `${CLERK}ptr-pdfs/${r.year}/${r.id}.pdf`;
export const isElectronicHouse = (id) => /^2\d{7}$/.test(String(id));

// Index rows → pid. Same seat, and the last name agrees (exactly, or one
// contains the other: "FitzGerald" / "Fitzgerald", hyphenated names).
export function matchHouse(rows, roster) {
  const bySeat = new Map();
  for (const [pid, p] of Object.entries(roster)) if (p.chamber === "H" && p.district) {
    (bySeat.get(p.district) || bySeat.set(p.district, []).get(p.district)).push([pid, norm(p.last)]);
  }
  const out = new Map();
  for (const r of rows) {
    const cands = bySeat.get(r.seat) || [];
    const l = norm(r.last);
    const hit = cands.find(([, pl]) => pl === l) || cands.find(([, pl]) => pl && l && (pl.includes(l) || l.includes(pl)));
    if (!hit) continue;
    (out.get(hit[0]) || out.set(hit[0], []).get(hit[0])).push(r);
  }
  return out;
}

// ── House: one PTR PDF, from its text items ─────────────────────────────────
// items: [{ page, x, y, str }] in PDF points. The Clerk's form is a fixed
// table: owner ≈ x 66, asset ≈ x 105, transaction type ≈ x 262, date ≈ x 327,
// notification date ≈ x 382, amount ≈ x 446. A row starts where a type cell
// sits; its asset is the asset-column lines from that y down to the one that
// ends in the asset-type code ("[ST]"); its amount may wrap onto a second line.
const COL = { owner: [50, 98], asset: [98, 255], type: [255, 320], date: [320, 376], amount: [438, 520] };
const inCol = (it, c) => it.x >= COL[c][0] && it.x < COL[c][1];
const HOUSE_TYPE = { P: "buy", S: "sell", "S (partial)": "sell", E: "exchange" };
const HOUSE_OWNER = { SP: "spouse", JT: "joint", DC: "dependent" };
export function parseHousePtr(items, { url, filed }) {
  const trades = [];
  const clean = (items || []).map((it) => ({ page: it.page || 1, x: it.x, y: it.y, str: String(it.str || "").replace(/\u0000/g, "").trim(), raw: String(it.str || "") }))
    .filter((it) => it.str);
  const pages = [...new Set(clean.map((i) => i.page))].sort((a, b) => a - b);
  const isRow = (i) => inCol(i, "type") && Object.prototype.hasOwnProperty.call(HOUSE_TYPE, i.str);
  const typeEnd = (str) => /\[[A-Z]{2}\]\s*$/.test(str);
  // A row cut by a page break carries on just under the next page's table
  // header, above that page's first row.
  const carry = (pg, c) => {
    const nx = clean.filter((i) => i.page === pg + 1);
    const head = nx.find((i) => inCol(i, "asset") && i.str === "Asset");
    if (!head) return [];
    const firstRow = nx.filter(isRow).sort((a, b) => b.y - a.y)[0];
    return nx.filter((i) => inCol(i, c) && i.y < head.y - 25 && (!firstRow || i.y > firstRow.y + 1)).sort((a, b) => b.y - a.y);
  };
  for (const pg of pages) {
    const on = clean.filter((i) => i.page === pg);
    const rowsAt = on.filter(isRow).sort((a, b) => b.y - a.y);
    rowsAt.forEach((t, ri) => {
      const last = ri === rowsAt.length - 1;
      const near = (c, dy) => on.filter((i) => inCol(i, c) && i.y <= t.y + 1 && i.y >= t.y - dy).sort((a, b) => b.y - a.y);
      const date = isoDate((near("date", 1)[0] || {}).str);
      const amtItems = near("amount", 14);
      let amount = amountText(amtItems.map((i) => i.str).join(" "));
      if (!amount && last) amount = amountText(amtItems.concat(carry(pg, "amount")).map((i) => i.str).join(" "));
      const ownerCode = (near("owner", 1)[0] || {}).str || "";
      // asset lines: top-down from the row, stopping after the "[XX]" line or
      // at a small-caps label line ("Filing Status:", "Subholding Of:"…).
      const assetLines = [];
      let done = false;
      for (const i of on.filter((i) => inCol(i, "asset") && i.y <= t.y + 1).sort((a, b) => b.y - a.y)) {
        if (/\u0000/.test(i.raw) || i.y < t.y - 60) break;
        assetLines.push(i.str);
        if (typeEnd(i.str)) { done = true; break; }
      }
      if (!done && last) for (const i of carry(pg, "asset")) {
        if (/\u0000/.test(i.raw)) break;
        assetLines.push(i.str);
        if (typeEnd(i.str)) break;
      }
      const assetRaw = assetLines.join(" ").replace(/\s+/g, " ").trim();
      if (!date || !amount || !typeEnd(assetRaw)) return; // not readable whole: not a trade
      const tk = /\(([A-Z][A-Z0-9.\-/]{0,9})\)\s*\[[A-Z]{2}\]\s*$/.exec(assetRaw);
      const asset = assetRaw.replace(/\s*\[[A-Z]{2}\]\s*$/, "").replace(/\s*\([A-Z][A-Z0-9.\-/]{0,9}\)\s*$/, "").trim();
      trades.push({ ticker: tk ? tk[1] : "", asset, type: HOUSE_TYPE[t.str], amount, date, filed, owner: HOUSE_OWNER[ownerCode] || "", url });
    });
  }
  return trades;
}

// ── Senate: search results and one PTR page ─────────────────────────────────
// Search row: [first, last, "Last, First (Senator)", '<a href="/search/view/ptr/<uuid>/">…', "MM/DD/YYYY"].
export function parseSenateRows(data) {
  return (data || []).map((r) => {
    const m = /href="(\/search\/view\/(ptr|paper)\/([0-9a-f-]{20,})\/)"/i.exec(String(r[3] || ""));
    // Electronic rows show "Last, First (Senator)"; paper rows only "Senator".
    if (!m || !/\bSenator\b/.test(String(r[2] || "")) || /\bFormer\b|\bCandidate\b/i.test(String(r[2] || ""))) return null;
    const display = String(r[2]).replace(/\s*\(?Senator\)?\s*$/, "");
    return { first: String(r[0] || "").trim(), last: String(r[1] || "").split(",")[0].trim(), shownFirst: (display.split(",")[1] || "").trim(), kind: m[2].toLowerCase() === "ptr" ? "electronic" : "paper",
      id: m[3], url: EFD + m[1], filed: isoDate(r[4]) };
  }).filter(Boolean);
}
// Rows → pid: last name agrees, and a first name agrees (legal first, or the
// name shown); when only one roster senator has that last name, a matching
// first initial is enough ("Robert" / "Bob").
export function matchSenate(rows, roster) {
  const sens = Object.entries(roster).filter(([, p]) => p.chamber === "S");
  const out = new Map();
  for (const r of rows) {
    const l = norm(r.last);
    const same = sens.filter(([, p]) => norm(p.last) === l);
    // Every given-name token on the row ("A. Mitchell" → a, mitchell), and a
    // roster first name agrees when equal or one is the other's start
    // ("Mitch" / "Mitchell").
    const firsts = (r.first + " " + r.shownFirst).split(/[\s,]+/).map(norm).filter((f) => f && !/^(jr|sr|ii|iii|iv)$/.test(f));
    const agrees = (pf) => firsts.some((f) => f === pf || (f.length >= 3 && pf.length >= 3 && (f.startsWith(pf) || pf.startsWith(f))));
    let hit = same.find(([, p]) => (p.first || []).some((f) => agrees(norm(f))));
    if (!hit && same.length === 1 && firsts.length && (same[0][1].first || []).some((pf) => norm(pf)[0] === firsts[0][0])) hit = same[0];
    if (!hit) continue;
    (out.get(hit[0]) || out.set(hit[0], []).get(hit[0])).push(r);
  }
  return out;
}
const SEN_TYPE = (s) => /^purchase/i.test(s) ? "buy" : /^sale/i.test(s) ? "sell" : /^exchange/i.test(s) ? "exchange" : "";
const SEN_OWNER = (s) => /spouse/i.test(s) ? "spouse" : /joint/i.test(s) ? "joint" : /child|dependent/i.test(s) ? "dependent" : "";
// Columns: # · Transaction Date · Owner · Ticker · Asset Name · Asset Type · Type · Amount · Comment.
export function parseSenatePtr(html, { url, filed }) {
  const body = /<tbody>([\s\S]*?)<\/tbody>/i.exec(String(html || ""));
  if (!body) return null; // not a PTR table: unreadable, not "no trades"
  const trades = [];
  for (const row of body[1].match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (cells.length < 8) continue;
    const date = isoDate(cellText(cells[1]));
    const tick = cellText(cells[3]);
    const asset = cellText(String(cells[4]).split(/<div/i)[0]);
    const type = SEN_TYPE(cellText(cells[6]));
    const amount = amountText(cellText(cells[7]));
    if (!date || !type || !amount || !(asset || (tick && tick !== "--"))) continue;
    trades.push({ ticker: tick && tick !== "--" ? tick : "", asset, type, amount, date, filed, owner: SEN_OWNER(cellText(cells[2])), url });
  }
  return trades;
}

// ── the record ──────────────────────────────────────────────────────────────
// filings: [{ url, filed, kind, trades | null }] for one person, all read.
export function buildRecord(pid, chamber, filings, asOf) {
  const seen = new Set(), all = [], unread = [];
  const ordered = filings.slice().sort((a, b) => (a.filed < b.filed ? 1 : a.filed > b.filed ? -1 : 0));
  for (const f of ordered) {
    if (f.kind === "paper" || !Array.isArray(f.trades)) { unread.push({ url: f.url, filed: f.filed, reason: f.kind === "paper" ? "paper" : "unreadable" }); continue; }
    const inFiling = new Set();
    for (const t of f.trades) {
      if (!(String(t.date) >= SINCE)) continue;
      // An amendment restates the trades of the report it amends: a trade
      // already taken from a later filing is not counted twice.
      const k = [t.ticker, t.asset, t.type, t.amount, t.date, t.owner].join("|");
      if (seen.has(k) && !inFiling.has(k)) continue;
      inFiling.add(k);
      all.push(t);
    }
    for (const k of inFiling) seen.add(k);
  }
  // Newest trade first; ties keep filing order (newest filing, then row order).
  const trades = all.map((t, i) => [t, i]).sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : a[1] - b[1])).map((x) => x[0]);
  return {
    v: 1, pid, chamber, checked: chamber === "S" ? "Senate eFD" : "House Clerk", since: SINCE, asOf,
    filings: filings.length, total: trades.length, trades: trades.slice(0, STORE_MAX), unread,
  };
}
export function isTradesRecord(r) {
  return !!r && typeof r === "object" && r.v === 1 && typeof r.pid === "string" && Array.isArray(r.trades) &&
    typeof r.total === "number" && typeof r.asOf === "string" && typeof r.checked === "string";
}
export const servedTrades = (r) => (isTradesRecord(r) ? r : null);

// ── fetching ────────────────────────────────────────────────────────────────
class Jar {
  constructor() { this.c = new Map(); }
  take(res) {
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
    for (const s of list) { const m = /^([^=;\s]+)=([^;]*)/.exec(s); if (m) this.c.set(m[1], m[2]); }
  }
  get header() { return [...this.c].map(([k, v]) => `${k}=${v}`).join("; "); }
}
// Every request carries a deadline: a fetch that never answers would hold the
// run past the platform's 30 s and the function would be killed before it
// writes a single record.
export const SOURCE_TIMEOUT_MS = 12000;
const deadline = (ms) => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(Math.max(500, ms)) : undefined);
async function ok(res, what) {
  if (!res || !res.ok) throw new Error(`${what}: HTTP ${res ? res.status : "no response"}`);
  return res;
}

// The Senate's accept-terms session, then every senator PTR since SINCE.
export async function senateSearch(fetch) {
  const jar = new Jar();
  const home = await ok(await fetch(`${EFD}/search/home/`, { headers: { "user-agent": UA }, signal: deadline(SOURCE_TIMEOUT_MS) }), "eFD home");
  jar.take(home);
  const tok = /name="csrfmiddlewaretoken" value="([^"]+)"/.exec(await home.text());
  if (!tok) throw new Error("eFD home: no form token");
  const agree = await fetch(`${EFD}/search/home/`, { method: "POST", redirect: "manual", signal: deadline(SOURCE_TIMEOUT_MS),
    headers: { "user-agent": UA, cookie: jar.header, referer: `${EFD}/search/home/`, "content-type": "application/x-www-form-urlencoded" },
    body: `csrfmiddlewaretoken=${encodeURIComponent(tok[1])}&prohibition_agreement=1` });
  if (!agree || (agree.status !== 302 && !agree.ok)) throw new Error(`eFD agreement: HTTP ${agree ? agree.status : "no response"}`);
  jar.take(agree);
  const csrf = jar.c.get("csrftoken") || tok[1];
  const [y, m, d] = SINCE.split("-");
  const rows = [];
  for (let start = 0, total = Infinity, pages = 0; start < total && pages < 40; start += 100, pages++) {
    const body = new URLSearchParams({ start: String(start), length: "100", report_types: "[11]", filer_types: "[]",
      submitted_start_date: `${m}/${d}/${y} 00:00:00`, submitted_end_date: "", candidate_state: "", senator_state: "",
      office_id: "", first_name: "", last_name: "", csrfmiddlewaretoken: csrf }).toString();
    const res = await ok(await fetch(`${EFD}/search/report/data/`, { method: "POST", signal: deadline(SOURCE_TIMEOUT_MS),
      headers: { "user-agent": UA, cookie: jar.header, referer: `${EFD}/search/`, "x-csrftoken": csrf, "content-type": "application/x-www-form-urlencoded" }, body }), "eFD search");
    const j = await res.json();
    if (!j || j.result !== "ok" || !Array.isArray(j.data)) throw new Error("eFD search: unexpected reply");
    total = Number(j.recordsFiltered) || 0;
    rows.push(...j.data);
    if (!j.data.length) break;
  }
  return { rows: parseSenateRows(rows), jar };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); }));
}

// ── the run ─────────────────────────────────────────────────────────────────
// roster: db/person-ptr-roster.json `people`. repo: { getFilings(keys) → Map
// key → filing, saveFiling(f), saveRecord(pid, record), saveAttempt(pid,
// status, error) }. pdfItems(bytes) → [{ page, x, y, str }]. Returns a report.
// budgetMs: no new filing is started after it. A filing read already under way
// gets until budgetMs + READ_GRACE_MS (its fetch deadline), and the records are
// then written in a few batched statements, so the run ends well inside 30 s.
export const READ_GRACE_MS = 3000;
const FILING_TIMEOUT_MS = 8000;
// A busy source (eFD 403 / 429, a 5xx, a timeout or a dropped connection) is
// worth another try; a 404 or an unreadable page is not.
const transient = (res) => !res || res.status === 429 || res.status >= 500 || (res.status === 403);
export async function runPtr({ roster, fetch, repo, pdfItems, log = () => {}, now = () => Date.now(), budgetMs = 22000, years }) {
  const t0 = now();
  const asOf = new Date(t0).toISOString();
  const yearNow = new Date(t0).getUTCFullYear();
  years = years || Array.from({ length: Math.max(1, yearNow - 2025 + 1) }, (_, k) => 2025 + k);
  const report = { checked: 0, ok: 0, failed: 0, pending: 0, trades: 0, filingsRead: 0, errors: [] };
  const fail = {};   // pid → reason
  const need = {};   // pid → [{ key, url, filed, kind, chamber, fetch: () => trades }]

  // House index.
  const house = Object.entries(roster).filter(([, p]) => p.chamber === "H");
  let houseRows = null;
  try {
    houseRows = [];
    let indexYearsRead = 0;
    for (const y of years) {
      const got = await fetch(`${CLERK}financial-pdfs/${y}FD.zip`, { headers: { "user-agent": UA }, signal: deadline(SOURCE_TIMEOUT_MS) });
      // The newest year in the window is the current calendar year. The Clerk
      // publishes <year>FD.zip only once that year has filings, and the year is
      // counted in UTC, so from 6 PM Central on Dec 31 (UTC midnight) until the
      // new year's index appears the newest zip answers 404. That is "not
      // published yet", not an outage: keep the earlier years already read.
      // A 404 on an earlier year, or on the newest year when no earlier year
      // was read, is still a failure.
      if (got && got.status === 404 && y === years[years.length - 1] && indexYearsRead > 0) {
        log(`ptr-trades: House index ${y} not published yet (HTTP 404); using the earlier years' indexes`);
        continue;
      }
      const res = await ok(got, `House index ${y}`);
      const files = unzip(new Uint8Array(await res.arrayBuffer()));
      const txt = Object.keys(files).find((n) => /\.txt$/i.test(n));
      if (!txt || !files[txt]) throw new Error(`House index ${y}: no .txt in zip`);
      houseRows.push(...parseHouseIndex(files[txt].toString("utf8")));
      indexYearsRead++;
    }
  } catch (e) {
    houseRows = null;
    report.errors.push(String(e.message || e));
    for (const [pid] of house) fail[pid] = `House Clerk index unavailable (${e.message || e})`;
  }
  if (houseRows) {
    const byPid = matchHouse(houseRows, roster);
    for (const [pid] of house) need[pid] = (byPid.get(pid) || []).map((r) => ({
      key: `H:${r.id}`, pid, chamber: "H", url: housePtrUrl(r), filed: r.filed, kind: isElectronicHouse(r.id) ? "electronic" : "paper" }));
  }

  // Senate search.
  const senate = Object.entries(roster).filter(([, p]) => p.chamber === "S");
  let sen = null;
  try { sen = await senateSearch(fetch); }
  catch (e) {
    report.errors.push(String(e.message || e));
    for (const [pid] of senate) fail[pid] = `Senate eFD search unavailable (${e.message || e})`;
  }
  if (sen) {
    const byPid = matchSenate(sen.rows, roster);
    for (const [pid] of senate) need[pid] = (byPid.get(pid) || []).map((r) => ({
      key: `S:${r.id}`, pid, chamber: "S", url: r.url, filed: r.filed, kind: r.kind }));
  }

  // Filings already read.
  const keys = Object.values(need).flat().filter((f) => f.kind === "electronic").map((f) => f.key);
  const cache = keys.length ? await repo.getFilings(keys) : new Map();
  const todo = [];
  // People with the fewest unread filings first, so each run completes as many
  // people as it can.
  const order = Object.keys(need).sort((a, b) => need[a].filter((f) => !cache.has(f.key)).length - need[b].filter((f) => !cache.has(f.key)).length);
  for (const pid of order) for (const f of need[pid]) if (f.kind === "electronic" && !cache.has(f.key)) todo.push(f);
  const left = () => budgetMs + READ_GRACE_MS - (now() - t0);
  // One request with its own deadline; on a busy reply, pause and try again
  // while the run still has time (House once, eFD twice — it throttles).
  const getFiling = async (f, init) => {
    const tries = f.chamber === "S" ? 3 : 2;
    let res = null, err = null;
    for (let k = 0; k < tries; k++) {
      if (k) { const wait = f.chamber === "S" ? 1500 * k : 750; if (left() < wait + 1500) break; await sleep(wait); }
      err = null;
      try { res = await fetch(f.url, { ...init, signal: deadline(Math.min(FILING_TIMEOUT_MS, left())) }); }
      catch (e) { res = null; err = e; }
      if (res && !transient(res)) break;
      if (res && f.chamber === "H" && res.status === 403) break; // the Clerk's 403 is not throttling
    }
    if (!res && err) throw new Error(`PTR ${f.key}: ${err.name === "TimeoutError" || err.name === "AbortError" ? "timed out" : err.message || err}`);
    return ok(res, `PTR ${f.key}`);
  };
  const readOne = async (f) => {
    if (fail[f.pid] || now() - t0 > budgetMs) return;
    try {
      let trades;
      if (f.chamber === "H") {
        const res = await getFiling(f, { headers: { "user-agent": UA } });
        const items = await pdfItems(new Uint8Array(await res.arrayBuffer()));
        trades = parseHousePtr(items, f);
        if (!trades.length) trades = null; // a PTR lists at least one trade: unreadable, not empty
      } else {
        // eFD answers 403 / 429 when read too fast: getFiling pauses and retries.
        const res = await getFiling(f, { headers: { "user-agent": UA, cookie: sen.jar.header, referer: `${EFD}/search/` } });
        trades = parseSenatePtr(await res.text(), f);
        // No transaction table is the terms page of a lapsed session, not a
        // finding: fail the read so it is tried again, never cache it.
        if (!trades) throw new Error(`PTR ${f.key}: no transaction table on the page`);
      }
      const row = { key: f.key, pid: f.pid, chamber: f.chamber, url: f.url, filed: f.filed, kind: f.kind, trades };
      await repo.saveFiling(row);
      cache.set(f.key, row);
      report.filingsRead++;
    } catch (e) {
      fail[f.pid] = String(e.message || e);
      report.errors.push(`${f.pid}: ${e.message || e}`);
    }
  };
  // House PDFs from the Clerk's file server in sixes; Senate pages two at a time.
  await Promise.all([pool(todo.filter((f) => f.chamber === "H"), 6, readOne), pool(todo.filter((f) => f.chamber === "S"), 2, readOne)]);

  // One line per person. Records and attempts are collected and written in
  // batches (repo.saveRecords / saveAttempts when the repo has them): one
  // statement per hundred people instead of one round trip per person, which
  // on the first runs left too little of the 30 s to write anything.
  const attempts = [], records = [];
  for (const [pid, p] of Object.entries(roster)) {
    if (p.chamber !== "H" && p.chamber !== "S") continue;
    if (fail[pid]) { attempts.push([pid, fail[pid]]); continue; }
    const fs = need[pid] || [];
    const missing = fs.filter((f) => f.kind === "electronic" && !cache.has(f.key)).length;
    if (missing) {
      report.pending++;
      log(`ptr-trades: PENDING ${pid} — ${missing} filing(s) not read yet (run budget); record left as it was`);
      continue;
    }
    records.push([pid, buildRecord(pid, p.chamber, fs.map((f) => (f.kind === "electronic" ? cache.get(f.key) : f)), asOf), fs.length]);
  }
  for (const [pid, why] of attempts) { report.checked++; report.failed++; log(`ptr-trades: FAIL ${pid} — ${why}`); }
  try {
    if (attempts.length && repo.saveAttempts) await repo.saveAttempts(attempts.map(([pid, why]) => ({ pid, status: "error", error: why })));
    else for (const [pid, why] of attempts) await repo.saveAttempt(pid, "error", why);
  } catch (e) {}
  const saved = new Map(); // pid → error, when its record was not saved
  if (records.length && repo.saveRecords) {
    for (let i = 0; i < records.length; i += 100) {
      const chunk = records.slice(i, i + 100);
      try { await repo.saveRecords(chunk.map(([pid, rec]) => ({ pid, record: rec }))); }
      catch (e) { for (const [pid] of chunk) saved.set(pid, String(e.message || e)); }
    }
  } else {
    for (const [pid, rec] of records) { try { await repo.saveRecord(pid, rec); } catch (e) { saved.set(pid, String(e.message || e)); } }
  }
  for (const [pid, rec, n] of records) {
    report.checked++;
    if (saved.has(pid)) { report.failed++; log(`ptr-trades: FAIL ${pid} — record not saved (${saved.get(pid)})`); continue; }
    report.ok++; report.trades += rec.total;
    log(`ptr-trades: OK ${pid} — ${rec.total} trade(s) since ${SINCE} from ${n} filing(s)${rec.unread.length ? `, ${rec.unread.length} unread` : ""}`);
  }
  report.ms = now() - t0;
  return report;
}

export function summaryLine(r) {
  return `ptr-trades: checked ${r.checked} · ok ${r.ok} · failed ${r.failed} · pending ${r.pending} · ${r.trades} trades on file · ${r.filingsRead} filings read this run · ${r.ms} ms`;
}
