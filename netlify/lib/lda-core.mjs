// ─────────────────────────────────────────────────────────────────────────────
// lda-core.mjs — the scheduled LDA lobbying job, without the database
// ─────────────────────────────────────────────────────────────────────────────
// Reads the public Lobbying Disclosure Act database (lda.gov/api/v1, the
// Senate Office of Public Records' filings, the same records the House Clerk
// receives) and folds it into ONE record per sitting federal member: the
// record the "Lobbying" glance line reads (finance-lane.js).
//
// WHAT "A REPORT THAT NAMES THIS OFFICE" MEANS. An LD-2 quarterly report lists
// each lobbyist on each issue, and for each lobbyist the "covered position" they
// held in government ("Leg. Dir., Rep. Susie Lee (D-NV)"). The government
// entities a report lists are only whole bodies ("SENATE", "HOUSE OF
// REPRESENTATIVES"), never a member's office, so the covered position is the
// one place an LD-2 names a member's office. A report counts for a member when
// a lobbyist on it lists a covered position naming that member:
//   · the member's first name (or nickname) and last name as consecutive words,
//     accents folded, an initial allowed in between ("Charles E. Schumer");
//   · when a party/state tag follows the name ("(R-AL)", "R-Utah"), it must be
//     the member's state;
//   · when a former or fellow member of Congress shares the name
//     (db/person-lda-names.json `homonym`), the tag is required.
// The issues counted are the ones on the activities that lobbyist worked.
// Registrations (LD-1) are not reports and are not counted. An amendment
// replaces the report it amends (same firm, client, year and quarter).
//
// Amounts: an LD-2's income (a firm reporting for a client) or expenses (an
// organisation lobbying for itself), exactly as filed, for that client's whole
// engagement that quarter. Summed per client; never estimated, never presented
// as money to the member. A report with no figure ("less than $5,000") adds
// nothing.
//
// Limits. Without a key the API answers about 15 requests a minute and 25
// filings a page. The run spaces its requests, stops at a small per-run call
// cap, and stops at once on HTTP 429. A crawl that does not finish in one run
// is saved as it stands (the `scan`, never the record) and resumed next run.
// After the first full read, a refresh only asks for filings posted since the
// last read (minus a 14-day overlap) and merges them in.
//
// Failures write nothing to the record. A failed page leaves the person's last
// good record exactly as it was; the crawl resumes at that page next time.
// ─────────────────────────────────────────────────────────────────────────────

export const API = "https://lda.gov/api/v1/filings/";
export const SEARCH = "https://lda.gov/filings/public/filing/search/";
export const PAGE_SIZE = 25;
export const KEEP = 5;                       // top clients / issues kept on the record
export const OVERLAP_DAYS = 14;              // a refresh re-reads this much of the last window
export const REFRESH_MS = 20 * 3600 * 1000;  // a record is refreshed about once a day
const UA = "PolitiDex LDA reader (public records)";

// The cycle: 2025–26 from Jan 1, 2025 through Dec 31, 2026.
export function cycleOf(ms) {
  // Washington's calendar date, not UTC's: see cycleYear in fec-engine-core.mjs.
  const y = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric" }).format(new Date(ms)));
  const start = y % 2 ? y : y - 1;
  return { years: [start, start + 1], label: `${start}–${String(start + 1).slice(2)}`, since: `${start}-01-01` };
}

// ── names ───────────────────────────────────────────────────────────────────
export const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
const ascii = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
const words = (s) => (fold(s) ? fold(s).split(" ") : []);

/** The API queries for one person: "First Last" for each first name / nickname, accents folded. */
export function nameQueries(p) {
  const out = [];
  for (const f of p.first || []) {
    const q = `${ascii(f)} ${ascii(p.last)}`.trim();
    if (f && p.last && !out.includes(q)) out.push(q);
  }
  return out;
}

export const STATES = {
  AL: "alabama", AK: "alaska", AZ: "arizona", AR: "arkansas", CA: "california", CO: "colorado", CT: "connecticut",
  DE: "delaware", FL: "florida", GA: "georgia", HI: "hawaii", ID: "idaho", IL: "illinois", IN: "indiana", IA: "iowa",
  KS: "kansas", KY: "kentucky", LA: "louisiana", ME: "maine", MD: "maryland", MA: "massachusetts", MI: "michigan",
  MN: "minnesota", MS: "mississippi", MO: "missouri", MT: "montana", NE: "nebraska", NV: "nevada", NH: "new hampshire",
  NJ: "new jersey", NM: "new mexico", NY: "new york", NC: "north carolina", ND: "north dakota", OH: "ohio", OK: "oklahoma",
  OR: "oregon", PA: "pennsylvania", RI: "rhode island", SC: "south carolina", SD: "south dakota", TN: "tennessee",
  TX: "texas", UT: "utah", VT: "vermont", VA: "virginia", WA: "washington", WV: "west virginia", WI: "wisconsin",
  WY: "wyoming", DC: "district of columbia", PR: "puerto rico", GU: "guam", VI: "virgin islands", AS: "american samoa",
  MP: "northern mariana islands",
};
const NAME_STATE = Object.fromEntries(Object.entries(STATES).map(([k, v]) => [v, k]));

// The state a party/state tag right after a name gives, or "" when there is none.
// "(R-AL)" → r al; "(D-Utah)" → d utah; "R-New York" → r new york. A bare
// two-letter word is not read as a state ("…Jordan in 2019"); a full state name is.
function tagState(t, j) {
  let k = j;
  const party = /^(r|d|i)$/.test(t[k] || "");
  if (party) k++;
  const two = (t[k] || "") + " " + (t[k + 1] || "");
  if (NAME_STATE[two]) return NAME_STATE[two];
  if (NAME_STATE[t[k]]) return NAME_STATE[t[k]];
  if (party && /^[a-z]{2}$/.test(t[k] || "") && STATES[t[k].toUpperCase()]) return t[k].toUpperCase();
  // Common abbreviations: "Ala.", "Calif.", "Tenn.", "Mich." …
  if (party && ABBR[t[k]]) return ABBR[t[k]];
  return "";
}
const ABBR = {
  ala: "AL", ariz: "AZ", ark: "AR", calif: "CA", cal: "CA", colo: "CO", conn: "CT", del: "DE", fla: "FL", ill: "IL",
  ind: "IN", kan: "KS", kans: "KS", ky: "KY", md: "MD", mass: "MA", mich: "MI", minn: "MN", miss: "MS", mo: "MO",
  mont: "MT", neb: "NE", nebr: "NE", nev: "NV", okla: "OK", ore: "OR", oreg: "OR", penn: "PA", penna: "PA",
  tenn: "TN", tex: "TX", wash: "WA", wis: "WI", wisc: "WI", wyo: "WY", vt: "VT", va: "VA",
};

/**
 * Does this covered-position text name this member's office?
 * p: { first: [...], last, state, homonym? }. Returns true only on a
 * consecutive first + last name match whose state tag (when present) is the
 * member's; for a homonym the tag is required.
 */
export function namesMember(text, p) {
  const t = words(text);
  if (!t.length) return false;
  const last = words(p.last);
  if (!last.length) return false;
  for (const f of p.first || []) {
    const fw = words(f);
    if (!fw.length) continue;
    for (let i = 0; i + fw.length + last.length <= t.length; i++) {
      if (!fw.every((w, k) => t[i + k] === w)) continue;
      let j = i + fw.length;
      // Up to two middle initials ("Charles E. Schumer", "J. D.").
      for (let m = 0; m < 2 && /^[a-z]$/.test(t[j] || "") && !last.every((w, k) => t[j + k] === w); m++) j++;
      if (!last.every((w, k) => t[j + k] === w)) continue;
      const end = j + last.length;
      // "Mike Leeds" is not "Mike Lee": the word must end there (words() splits on
      // non-letters, so a longer surname is a different token and never matches).
      const st = tagState(t, end);
      if (st && st !== p.state) continue;
      if (!st && p.homonym) continue;
      return true;
    }
  }
  return false;
}

// ── filings ─────────────────────────────────────────────────────────────────
// LD-2 report types: Q1–Q4 and their amendments / terminations (not the
// "No Activity" Y variants, which list no lobbying, and not registrations).
export const isReportType = (t) => /^(Q[1-4]|[1-4][TA@])$/.test(String(t || ""));
const quarterOf = (f) => String(f.filing_period || "").replace(/_quarter$/, "") || String(f.filing_type || "").replace(/\D/g, "");
const ldaUrl = (u) => (/^https:\/\/lda(\.senate)?\.gov\/[^\s"<>]*$/.test(String(u || "")) ? String(u) : "");
function amountOf(f) {
  for (const v of [f.income, f.expenses]) {
    if (v == null || v === "") continue;
    const x = Number(v);
    if (isFinite(x) && x >= 0) return x;
  }
  return null;
}

/**
 * One API filing → the compact row the record is built from, or null when it
 * does not name this member (or is not an LD-2 report in the cycle).
 */
export function compactFiling(f, p, years) {
  if (!f || typeof f !== "object" || !isReportType(f.filing_type)) return null;
  if (years && !years.includes(Number(f.filing_year))) return null;
  const issues = [];
  let named = false;
  for (const a of Array.isArray(f.lobbying_activities) ? f.lobbying_activities : []) {
    const hit = (Array.isArray(a && a.lobbyists) ? a.lobbyists : []).some((l) => l && namesMember(l.covered_position, p));
    if (!hit) continue;
    named = true;
    const label = String(a.general_issue_code_display || a.general_issue_code || "").trim();
    if (label && !issues.includes(label)) issues.push(label);
  }
  if (!named) return null;
  const reg = f.registrant || {}, cl = f.client || {};
  return {
    id: String(f.filing_uuid || ""),
    type: String(f.filing_type),
    year: Number(f.filing_year),
    q: quarterOf(f),
    posted: String(f.dt_posted || ""),
    reg: { id: reg.id ?? null, name: String(reg.name || "").trim() },
    client: { id: cl.id ?? cl.client_id ?? null, name: String(cl.name || "").trim() },
    amount: amountOf(f),
    issues,
    url: ldaUrl(f.filing_document_url),
  };
}

// ── the record ──────────────────────────────────────────────────────────────
/** Keeps the latest-posted filing for each firm / client / year / quarter (an amendment replaces its report). */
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

export const searchUrl = (name) => `${SEARCH}?lobbyist_covered_position=${encodeURIComponent(name)}&search=search`;

export function buildRecord(pid, p, filings, asOf) {
  const cyc = cycleOf(Date.parse(asOf));
  const reports = dedupeReports(filings, cyc.years);
  const byClient = new Map();
  const issues = new Map();
  for (const r of reports) {
    const ck = String(r.client.id ?? r.client.name);
    const c = byClient.get(ck) || { name: r.client.name, firms: new Map(), reports: 0, amount: null };
    c.reports++;
    if (r.amount != null) c.amount = (c.amount || 0) + r.amount;
    if (r.reg.name && fold(r.reg.name) !== fold(r.client.name)) c.firms.set(r.reg.name, (c.firms.get(r.reg.name) || 0) + 1);
    byClient.set(ck, c);
    for (const i of r.issues) issues.set(i, (issues.get(i) || 0) + 1);
  }
  const amounts = [...byClient.values()].some((c) => c.amount != null && c.amount > 0);
  // By amount when the filings carry dollar figures, else by activity (reports).
  const clients = [...byClient.values()]
    .sort((a, b) => (amounts ? (b.amount || 0) - (a.amount || 0) : 0) || b.reports - a.reports || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .slice(0, KEEP)
    .map((c) => {
      const firm = [...c.firms].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
      return { name: c.name, firm: firm ? firm[0] : "", reports: c.reports, amount: c.amount };
    });
  const topIssues = [...issues].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, KEEP).map(([label, n]) => ({ label, reports: n }));
  const latest = reports.slice().sort((a, b) => (a.posted < b.posted ? 1 : -1))[0];
  const names = nameQueries(p);
  return {
    v: 1, pid, source: "LDA", cycle: cyc.label, years: cyc.years, asOf,
    names, search: names.length ? searchUrl(names[0]) : SEARCH,
    reports: reports.length, amounts, clients, issues: topIssues,
    latest: latest ? { posted: latest.posted.slice(0, 10), url: latest.url } : null,
  };
}

export function isLobbyingRecord(r) {
  return !!r && typeof r === "object" && r.v === 1 && r.source === "LDA" && typeof r.pid === "string" &&
    typeof r.reports === "number" && Array.isArray(r.clients) && Array.isArray(r.issues) && typeof r.asOf === "string";
}
export const servedLobbying = (r) => (isLobbyingRecord(r) ? r : null);

// ── the queue ───────────────────────────────────────────────────────────────
// state: [{ pid, asOf: Date|null, scanning: bool, lastStatus, lastAttemptAt: Date|null }].
// A crawl in progress first, then never read, then due for refresh (oldest
// first). A person whose last attempt failed waits 30 minutes before retrying.
export function queueOrder(pids, state, nowMs) {
  const st = new Map((state || []).map((s) => [s.pid, s]));
  const t = (d) => (d ? new Date(d).getTime() : 0);
  const rows = [];
  for (const pid of pids) {
    const s = st.get(pid) || {};
    if (s.lastStatus === "error" && nowMs - t(s.lastAttemptAt) < 30 * 60 * 1000) continue;
    let cls;
    if (s.scanning) cls = 0;
    else if (!s.asOf) cls = 1;
    else if (nowMs - t(s.asOf) >= REFRESH_MS) cls = 2;
    else continue;
    rows.push([cls, cls === 2 ? t(s.asOf) : t(s.lastAttemptAt), pid]);
  }
  rows.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : 1));
  return rows.map((r) => r[2]);
}

const ERROR_RETRY_MS = 30 * 60 * 1000;

/** A short fingerprint of the names file, so a new member is not skipped. */
export function namesSignature(names) {
  const keys = Object.keys(names || {}).sort();
  let h = 2166136261;
  const s = keys.join(",");
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return `${keys.length}:${(h >>> 0).toString(16)}`;
}

/**
 * When work is next due, using the same rules as queueOrder. Returns nowMs if
 * anyone is already due (a crawl in progress, never read, or past REFRESH_MS).
 * A failed attempt is due at lastAttemptAt + 30 minutes.
 */
export function nextWorkAt(pids, state, nowMs) {
  const st = new Map((state || []).map((s) => [s.pid, s]));
  const t = (d) => (d ? new Date(d).getTime() : 0);
  let soonest = Infinity;
  for (const pid of pids) {
    const s = st.get(pid) || {};
    if (s.lastStatus === "error" && nowMs - t(s.lastAttemptAt) < ERROR_RETRY_MS) {
      const retryAt = t(s.lastAttemptAt) + ERROR_RETRY_MS;
      if (retryAt < soonest) soonest = retryAt;
      continue;
    }
    if (s.scanning || !s.asOf) return nowMs;
    const refreshAt = t(s.asOf) + REFRESH_MS;
    if (refreshAt <= nowMs) return nowMs;
    if (refreshAt < soonest) soonest = refreshAt;
  }
  return Number.isFinite(soonest) ? soonest : nowMs;
}

/** Blobs key (rotation store) for the due cursor. Read before opening the database. */
export const LDA_DUE_KEY = "lda-lobbying-due.json";

/** True only when a stored cursor says nothing is due and the names set is unchanged. */
export function shouldSkipDue(cursor, { namesSig, nowMs } = {}) {
  if (!cursor || typeof cursor !== "object") return false;
  if (cursor.namesSig !== namesSig) return false;
  const due = Date.parse(cursor.nextDueAt);
  if (!Number.isFinite(due)) return false;
  return due > nowMs;
}

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
export function pageUrl(name, since, page) {
  const q = new URLSearchParams({ lobbyist_covered_position: name, filing_dt_posted_after: since, ordering: "dt_posted", page_size: String(PAGE_SIZE), page: String(page) });
  return `${API}?${q}`;
}

// ── the run ─────────────────────────────────────────────────────────────────
// names: db/person-lda-names.json `people` (pid → { first, last, state, homonym }).
// repo: { listState(), getRow(pid) → { record, filings, scan } | null,
//         saveScan(pid, scan), saveRecord(pid, record, filings), saveAttempt(pid, status, error) }.
export async function runLda({
  names, repo, fetch, apiKey = "", log = () => {}, now = () => Date.now(),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), budgetMs = 18000, maxCalls, gapMs,
}) {
  const t0 = now();
  gapMs = gapMs ?? (apiKey ? 600 : 4100);
  maxCalls = maxCalls ?? (apiKey ? 25 : 5);
  const cyc = cycleOf(t0);
  const report = { attempted: 0, ok: 0, failed: 0, pending: 0, calls: 0, reports: 0, stoppedBy: "", errors: [] };
  const pids = Object.keys(names).sort();
  const queue = queueOrder(pids, await repo.listState(), t0);
  const headers = { "user-agent": UA, accept: "application/json" };
  if (apiKey) headers.authorization = `Token ${apiKey}`;
  let lastCall = 0;
  const out = () => (now() - t0 > budgetMs ? "time budget" : report.calls >= maxCalls ? "call cap" : "");

  for (const pid of queue) {
    if ((report.stoppedBy = out())) break;
    const p = names[pid];
    const qs = nameQueries(p);
    if (!qs.length) continue;
    report.attempted++;
    const row = (await repo.getRow(pid)) || {};
    let scan = row.scan && Array.isArray(row.scan.found) && row.scan.cycle === cyc.label ? row.scan : null;
    if (!scan) {
      const prevStart = row.record && row.record.cycle === cyc.label && Array.isArray(row.filings) ? Date.parse(row.record.asOf) : NaN;
      const since = isFinite(prevStart) ? isoDay(Math.max(Date.parse(cyc.since), prevStart - OVERLAP_DAYS * 86400000)) : cyc.since;
      scan = { cycle: cyc.label, startedAt: new Date(t0).toISOString(), since, q: 0, page: 1, found: [] };
    }
    let failed = "", pending = false;
    while (scan.q < qs.length) {
      if ((report.stoppedBy = out())) { pending = true; break; }
      const wait = lastCall ? gapMs - (now() - lastCall) : 0;
      if (wait > 0) await sleep(wait);
      lastCall = now();
      report.calls++;
      let res;
      try { res = await fetch(pageUrl(qs[scan.q], scan.since, scan.page), { headers, signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined }); }
      catch (e) { failed = `LDA API unreachable (${e.message || e})`; break; }
      if (res.status === 429) { report.stoppedBy = "rate limit (HTTP 429)"; pending = true; break; }
      if (!res.ok) { failed = `LDA API HTTP ${res.status}`; break; }
      let j;
      try { j = await res.json(); } catch (e) { failed = "LDA API: reply is not JSON"; break; }
      if (!j || !Array.isArray(j.results) || typeof j.count !== "number") { failed = "LDA API: unexpected reply"; break; }
      const seen = new Set(scan.found.map((f) => f.id));
      for (const f of j.results) {
        const c = compactFiling(f, p, cyc.years);
        if (c && c.id && !seen.has(c.id)) { scan.found.push(c); seen.add(c.id); }
      }
      if (j.next && j.results.length) scan.page++;
      else { scan.q++; scan.page = 1; }
      if (scan.q < qs.length) {
        try { await repo.saveScan(pid, scan); } catch (e) { failed = `progress not saved (${e.message || e})`; break; }
      }
    }
    if (failed) {
      report.failed++;
      report.errors.push(`${pid}: ${failed}`);
      log(`lda-lobbying: FAIL ${pid} — ${failed}; record left as it was`);
      try { await repo.saveAttempt(pid, "error", failed); } catch (e) {}
      continue;
    }
    if (pending) {
      report.pending++;
      try { await repo.saveScan(pid, scan); } catch (e) {}
      log(`lda-lobbying: PENDING ${pid} — ${report.stoppedBy}; crawl saved at "${qs[scan.q] || ""}" page ${scan.page}, record left as it was`);
      break;
    }
    // Crawl complete: merge with what the last read held (a refresh re-read
    // only the recent window), newest copy of each filing wins.
    const merged = new Map();
    if (scan.since !== cyc.since && Array.isArray(row.filings)) for (const f of row.filings) if (f && f.id) merged.set(f.id, f);
    for (const f of scan.found) merged.set(f.id, f);
    const filings = [...merged.values()].filter((f) => cyc.years.includes(Number(f.year)));
    const rec = buildRecord(pid, p, filings, scan.startedAt);
    try {
      await repo.saveRecord(pid, rec, filings);
      report.ok++; report.reports += rec.reports;
      log(`lda-lobbying: OK ${pid} — ${rec.reports} report(s) ${cyc.label}${rec.clients[0] ? `, top client ${rec.clients[0].name}` : ""}`);
    } catch (e) {
      report.failed++;
      report.errors.push(`${pid}: record not saved (${e.message || e})`);
      log(`lda-lobbying: FAIL ${pid} — record not saved (${e.message || e})`);
    }
  }
  report.ms = now() - t0;
  return report;
}

export function summaryLine(r) {
  return `lda-lobbying: attempted ${r.attempted} · ok ${r.ok} · failed ${r.failed} · pending ${r.pending} · ${r.calls} API call(s)${r.stoppedBy ? ` · stopped by ${r.stoppedBy}` : ""} · ${r.ms} ms`;
}
