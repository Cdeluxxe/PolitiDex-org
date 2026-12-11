// ─────────────────────────────────────────────────────────────────────────────
// aipac-fec-core.mjs — AIPAC PAC and United Democracy Project, from the FEC
// ─────────────────────────────────────────────────────────────────────────────
// The committee-side view of the two AIPAC-run committees, pulled from the
// official OpenFEC API (api.open.fec.gov) and kept as ONE record:
//
//   C00797670  AIPAC PAC (American Israel Public Affairs Committee Political
//              Action Committee) — a qualified PAC. Its own gifts to candidate
//              committees are Schedule A line 11C receipts on the candidate's
//              side (contributor_id = C00797670).
//   C00799031  United Democracy Project ('UDP') — a super PAC, independent-
//              expenditure only. Its rows are Schedule E, support or oppose.
//
// Both IDs were read off each committee's own page on fec.gov and the API's
// /committee/{id}/ record (see COMMITTEES below for the links).
//
// WHAT COUNTS (the same rules scripts/fec-core.mjs and the per-person engine
// state, plus the earmark receipt types):
//   direct      AIPAC PAC's own line-11C gifts. Memo rows (memo_code X), rows
//               whose memo text names an EARMARK / ERMK, and rows whose receipt
//               type is an earmark are an individual's donation passed through
//               a conduit — that person's money, not the PAC's — and are left
//               out (and counted in `excluded` so the omission is visible).
//               A candidate committee whose net is not above zero is not listed.
//   outside     Schedule E, support / oppose exactly as filed. A transaction
//               filed on a 24/48-hour notice (F24) and again on the periodic
//               report (F3X) carries the same transaction_id; it is counted
//               once, from the periodic report when both are on file. Memo
//               rows are left out.
// Amounts are summed as filed, never estimated.
//
// MATCHING. A row meets a PolitiDex profile ONLY by FEC candidate id, through
// db/person-fec-ids.json (scripts/gen-fec-ids.mjs). No name is ever compared.
// A row with no id on that map, or an id that maps to two profiles, is kept in
// `unmatched` with the reason, so nothing is dropped silently.
//
// Pure apart from the injected `get`, `ids` and `store`: nothing here opens
// the network or Blobs by itself, so scripts/test-aipac-fec.mjs runs it on
// canned FEC rows.
//
// FAILURE NEVER WIPES. The cron writes the record only after every stream
// finished; a failed or cut-off run leaves the previous record as it was.
// ─────────────────────────────────────────────────────────────────────────────
import { currentCycle, isoDate, RATE_FLOOR } from "./fec-engine-core.mjs";

export const AIPAC_FEC_VERSION = 1;
export const AIPAC_FEC_STORE = "aipac-fec";
export const AIPAC_FEC_KEY = "latest.json";

export const AIPAC_PAC_ID = "C00797670";
export const UDP_ID = "C00799031";
export const COMMITTEES = [
  { id: AIPAC_PAC_ID, name: "AIPAC PAC", fecName: "AMERICAN ISRAEL PUBLIC AFFAIRS COMMITTEE POLITICAL ACTION COMMITTEE", kind: "PAC", pulls: "direct gifts to candidate committees and independent expenditures", url: `https://www.fec.gov/data/committee/${AIPAC_PAC_ID}/` },
  { id: UDP_ID, name: "United Democracy Project", fecName: "UNITED DEMOCRACY PROJECT ('UDP')", kind: "Super PAC", pulls: "independent expenditures", url: `https://www.fec.gov/data/committee/${UDP_ID}/` },
];

export const PAGE_SIZE = 100;
// A stream that would need more pages than this is not read to the end; the
// run then fails instead of writing a partial record.
export const MAX_PAGES = 40;
export const RUN_BUDGET_MS = 24000;

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? 0 : round(v));
const titleCase = (s) => String(s || "").toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\bPac\b/g, "PAC");
const isCandId = (c) => /^[HSP][0-9A-Z]{8}$/.test(String(c || ""));

/** A rate-limit stop (our own floor check, or an HTTP 429 from OpenFEC): wait and retry, never count as a failure. */
export function isRateLimit(message) { return /rate limit|HTTP 429/i.test(String(message || "")); }

/** The two cycles the AIPAC chip treats as current: the one just ended and the one under way. */
export function cyclesFor(now = new Date()) {
  const c = currentCycle(now);
  return [c - 2, c];
}

// ── Reading rows ─────────────────────────────────────────────────────────────
const isEarmark = (r) => /EARMARK|ERMK/i.test(String(r.memo_text || "")) || /EARMARK/i.test(String(r.receipt_type_full || ""));

/**
 * Schedule A rows (contributor = AIPAC PAC, line 11C) → one entry per candidate
 * committee: net gifts, count, last date. Returns { rows, excluded }.
 */
export function directFrom(rows, cycle) {
  const by = new Map();
  const excluded = { rows: 0, amount: 0 };
  for (const r of rows || []) {
    if (!r || String(r.contributor_id || "").toUpperCase() !== AIPAC_PAC_ID) continue;
    const line = String(r.line_number || "").replace(/^F3P?-/, "");
    if (line && line !== "11C") continue;
    if (r.entity_type === "IND") continue;
    const amt = num(r.contribution_receipt_amount);
    if (r.memo_code === "X" || isEarmark(r)) { excluded.rows++; excluded.amount = round(excluded.amount + amt); continue; }
    const cmte = String(r.committee_id || "").toUpperCase();
    if (!/^C\d{8}$/.test(cmte)) continue;
    const c = r.committee || {};
    const had = by.get(cmte) || {
      committeeId: AIPAC_PAC_ID, cycle, kind: "direct", side: null,
      recipientCommitteeId: cmte, recipientName: titleCase(c.name || ""),
      candidateIds: [...new Set((c.candidate_ids || []).map((x) => String(x).toUpperCase()).filter(isCandId))],
      amount: 0, count: 0, lastDate: "", filings: [],
    };
    had.amount = round(had.amount + amt);
    had.count++;
    const d = isoDate(r.contribution_receipt_date);
    if (d && d > had.lastDate) had.lastDate = d;
    if (r.pdf_url && amt > 0 && had.filings.length < 3 && !had.filings.includes(r.pdf_url)) had.filings.push(r.pdf_url);
    by.set(cmte, had);
  }
  return { rows: [...by.values()].filter((g) => g.amount > 0), excluded };
}

/**
 * Schedule E rows (one committee, one cycle) → one entry per candidate and
 * side. One transaction_id counts once (the periodic report over the notice).
 * Returns { rows, skipped } — `skipped` counts rows with no support / oppose
 * indicator or no candidate id.
 */
export function outsideFrom(rows, committeeId, cycle) {
  const tx = new Map();
  let skipped = 0;
  for (const r of rows || []) {
    if (!r || r.memo_code === "X") continue;
    if (String(r.committee_id || "").toUpperCase() !== committeeId) continue;
    const key = r.transaction_id ? `${committeeId}|${r.transaction_id}` : `sub|${r.sub_id}`;
    const have = tx.get(key);
    // Prefer the periodic report (not a notice); otherwise keep the first seen.
    if (!have || (have.is_notice && !r.is_notice)) tx.set(key, r);
  }
  const by = new Map();
  for (const r of tx.values()) {
    const side = r.support_oppose_indicator === "S" ? "support" : r.support_oppose_indicator === "O" ? "oppose" : "";
    const cand = String(r.candidate_id || "").toUpperCase();
    if (!side || !isCandId(cand)) { skipped++; continue; }
    const key = `${cand}|${side}`;
    const had = by.get(key) || {
      committeeId, cycle, kind: "outside", side, candidateId: cand,
      candidateName: titleCase(String(r.candidate_name || "").split(",").reverse().map((s) => s.trim()).join(" ")),
      office: r.candidate_office || "", state: r.candidate_office_state || "", district: r.candidate_office_district || "", party: r.candidate_party || "",
      amount: 0, count: 0, lastDate: "", filings: [],
    };
    had.amount = round(had.amount + num(r.expenditure_amount));
    had.count++;
    const d = isoDate(r.expenditure_date);
    if (d && d > had.lastDate) had.lastDate = d;
    if (r.pdf_url && had.filings.length < 3 && !had.filings.includes(r.pdf_url)) had.filings.push(r.pdf_url);
    by.set(key, had);
  }
  return { rows: [...by.values()].filter((g) => g.amount !== 0), skipped };
}

// ── Matching by FEC candidate id ─────────────────────────────────────────────
/** db/person-fec-ids.json `people` → Map candidate id → [pid, ...]. */
export function idIndex(people) {
  const m = new Map();
  for (const [pid, p] of Object.entries(people || {})) {
    for (const c of (p && p.fec) || []) {
      const id = String(c).toUpperCase();
      const had = m.get(id) || [];
      if (!had.includes(pid)) had.push(pid);
      m.set(id, had);
    }
  }
  return m;
}

/** A row's FEC candidate ids → { pid, candidateId } or { pid: null, reason }. Never compares a name. */
export function matchRow(candidateIds, index) {
  const ids = (candidateIds || []).filter(Boolean);
  if (!ids.length) return { pid: null, candidateId: "", reason: "no candidate id on the filing" };
  const pids = new Map();
  for (const id of ids) for (const p of index.get(id) || []) if (!pids.has(p)) pids.set(p, id);
  if (pids.size === 1) { const [[pid, candidateId]] = [...pids]; return { pid, candidateId }; }
  if (pids.size > 1) return { pid: null, candidateId: ids[0], reason: `candidate id maps to more than one profile (${[...pids.keys()].join(", ")})` };
  return { pid: null, candidateId: ids[0], reason: "candidate id not on the PolitiDex roster map" };
}

export function sourceLinks(row) {
  const cmte = encodeURIComponent(row.committeeId);
  const out = { committee: `https://www.fec.gov/data/committee/${cmte}/` };
  if (row.kind === "outside") {
    out.filings = `https://www.fec.gov/data/independent-expenditures/?committee_id=${cmte}&candidate_id=${encodeURIComponent(row.candidateId)}&two_year_transaction_period=${row.cycle}`;
  } else {
    out.filings = `https://www.fec.gov/data/receipts/?contributor_id=${cmte}&committee_id=${encodeURIComponent(row.recipientCommitteeId)}&two_year_transaction_period=${row.cycle}`;
  }
  if (row.candidateId) out.candidate = `https://www.fec.gov/data/candidate/${encodeURIComponent(row.candidateId)}/?cycle=${row.cycle}`;
  return out;
}

// ── Pulling ──────────────────────────────────────────────────────────────────
/** Every page of one keyset-paged OpenFEC endpoint. Throws past MAX_PAGES. */
export async function pageAll(get, path, params, { meter, deadline = Infinity, rateFloor = RATE_FLOOR } = {}) {
  const out = [];
  let cursor = {};
  for (let page = 0; page < MAX_PAGES; page++) {
    if (Date.now() > deadline) throw new Error(`${path} not finished inside the time budget`);
    if (meter && meter.remaining !== null && meter.remaining < rateFloor) throw new Error(`rate limit (${meter.remaining} left)`);
    const body = await get(path, { ...params, per_page: PAGE_SIZE, ...cursor });
    out.push(...body.results);
    const last = body.pagination && body.pagination.last_indexes;
    if (!body.results.length || body.results.length < PAGE_SIZE || !last || !last.last_index) return out;
    cursor = last;
  }
  throw new Error(`${path} needs more than ${MAX_PAGES} pages`);
}

/**
 * Pull both committees for the given cycles and fold them into the record.
 * `get` is makeGetter(...); `ids` is db/person-fec-ids.json `people`.
 * `sequential` reads one stream at a time (a throttled key, the local dry run).
 */
export async function pullAipacFec({ get, ids, cycles, now = new Date(), meter, budgetMs = RUN_BUDGET_MS, sequential = false, rateFloor = RATE_FLOOR, log = () => {} }) {
  const deadline = Date.now() + budgetMs;
  const jobs = [];
  for (const cycle of cycles) {
    jobs.push({ cycle, committeeId: AIPAC_PAC_ID, kind: "direct" });
    jobs.push({ cycle, committeeId: AIPAC_PAC_ID, kind: "outside" });
    jobs.push({ cycle, committeeId: UDP_ID, kind: "outside" });
  }
  const run = async (j) => {
    const raw = j.kind === "direct"
      ? await pageAll(get, "/schedules/schedule_a/", { contributor_id: j.committeeId, two_year_transaction_period: j.cycle, line_number: "F3-11C", sort: "-contribution_receipt_amount" }, { meter, deadline, rateFloor })
      : await pageAll(get, "/schedules/schedule_e/", { committee_id: j.committeeId, cycle: j.cycle, most_recent: "true", sort: "-expenditure_amount" }, { meter, deadline, rateFloor });
    log(`aipac-fec: ${j.committeeId} ${j.kind} ${j.cycle} — ${raw.length} filed rows`);
    return { ...j, raw };
  };
  let pulled;
  if (sequential) { pulled = []; for (const j of jobs) pulled.push(await run(j)); }
  else pulled = await Promise.all(jobs.map(run));
  return buildRecord({ pulled, ids, cycles, now });
}

/** The pulled streams → the one record. Pure. */
export function buildRecord({ pulled, ids, cycles, now = new Date() }) {
  const index = idIndex(ids);
  const rows = [];
  const excluded = { rows: 0, amount: 0 };
  let skipped = 0;
  for (const p of pulled) {
    if (p.kind === "direct") {
      const d = directFrom(p.raw, p.cycle);
      excluded.rows += d.excluded.rows; excluded.amount = round(excluded.amount + d.excluded.amount);
      for (const r of d.rows) {
        const m = matchRow(r.candidateIds, index);
        rows.push({ ...r, candidateId: m.candidateId, pid: m.pid, ...(m.pid ? {} : { unmatchedReason: m.reason }) });
      }
    } else {
      const o = outsideFrom(p.raw, p.committeeId, p.cycle);
      skipped += o.skipped;
      for (const r of o.rows) {
        const m = matchRow([r.candidateId], index);
        rows.push({ ...r, pid: m.pid, ...(m.pid ? {} : { unmatchedReason: m.reason }) });
      }
    }
  }
  for (const r of rows) r.links = sourceLinks(r);
  rows.sort((a, b) => a.committeeId.localeCompare(b.committeeId) || b.cycle - a.cycle || a.kind.localeCompare(b.kind) || b.amount - a.amount);
  const totals = {};
  for (const r of rows) {
    const t = ((totals[r.committeeId] ||= {})[r.cycle] ||= { direct: 0, support: 0, oppose: 0, rows: 0, matched: 0, unmatched: 0 });
    if (r.kind === "direct") t.direct = round(t.direct + r.amount); else t[r.side] = round(t[r.side] + r.amount);
    t.rows++;
    if (r.pid) t.matched++; else t.unmatched++;
  }
  return {
    version: AIPAC_FEC_VERSION,
    asOf: now.toISOString(),
    cycles,
    source: "OpenFEC API (api.open.fec.gov/v1): Schedule A line 11C for AIPAC PAC gifts; Schedule E for independent expenditures",
    committees: COMMITTEES,
    totals,
    counts: { rows: rows.length, matched: rows.filter((r) => r.pid).length, unmatched: rows.filter((r) => !r.pid).length, people: new Set(rows.filter((r) => r.pid).map((r) => r.pid)).size, scheduleESkipped: skipped },
    excluded: { ...excluded, note: "Earmarked and memo rows on AIPAC PAC's gifts are not counted: an earmark is an individual's donation passed through a conduit." },
    rows,
  };
}

export function isRecord(r) {
  return !!r && typeof r === "object" && r.version === AIPAC_FEC_VERSION && typeof r.asOf === "string" && Array.isArray(r.rows) && Array.isArray(r.cycles);
}

// ── Serving ──────────────────────────────────────────────────────────────────
/** The slice /api/person-coverage serves for one profile, or null when the record holds none. */
export function servedFor(record, pid) {
  if (!isRecord(record) || !pid) return null;
  const mine = record.rows.filter((r) => r.pid === pid);
  if (!mine.length) return null;
  return {
    asOf: record.asOf,
    cycles: record.cycles,
    committees: record.committees.map((c) => ({ id: c.id, name: c.name, kind: c.kind, url: c.url })),
    rows: mine.map((r) => ({
      committeeId: r.committeeId, cycle: r.cycle, kind: r.kind, side: r.side, candidateId: r.candidateId,
      amount: r.amount, count: r.count, lastDate: r.lastDate, links: r.links, filings: r.filings,
    })),
  };
}

/** The admin summary of the record: counts, as-of, and the unmatched list (capped). */
export function summaryOf(record, { unmatchedLimit = 50 } = {}) {
  if (!isRecord(record)) return null;
  return { asOf: record.asOf, cycles: record.cycles, totals: record.totals, counts: record.counts, excluded: record.excluded, unmatched: record.rows.filter((r) => !r.pid).slice(0, unmatchedLimit) };
}

export async function readRecord(store) {
  if (!store || typeof store.get !== "function") return null;
  let d = await store.get(AIPAC_FEC_KEY, { type: "json" });
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  return isRecord(d) ? d : null;
}

export function summaryLine(r) {
  const c = r.counts;
  return `aipac-fec: cycles ${r.cycles.join("+")} · ${c.rows} rows · ${c.matched} matched to ${c.people} profiles · ${c.unmatched} unmatched`;
}
