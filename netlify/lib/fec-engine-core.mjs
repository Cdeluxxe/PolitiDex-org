// ─────────────────────────────────────────────────────────────────────────────
// fec-engine-core.mjs — the scheduled OpenFEC engine, minus the database
// ─────────────────────────────────────────────────────────────────────────────
// For each roster person the fec-core.mjs mapping gives FEC candidate ids
// (db/person-fec-ids.json, scripts/gen-fec-ids.mjs), this pulls the current
// cycle from the OpenFEC API and folds it into ONE record:
//
//   totals         /candidate/{id}/totals          raised, spent, cash on hand,
//                                                  and where the money came from
//   topCommittees  /schedules/schedule_a           the committees (PACs, party)
//                                                  that gave the most directly
//   outside        /schedules/schedule_e/by_candidate  independent expenditures
//                                                  to support / oppose
//   proIsrael      schedule_a filtered to the pro-Israel PACs below (direct),
//                  plus the pro-Israel spenders' rows of the Schedule E pull
//   spending       /schedules/schedule_b/by_purpose  spending categories
//   coverageEnd    the last report's coverage end date
//   asOf           when this pull ran
//
// Pure apart from the injected `fetch` and `repo`: nothing here opens the
// database, so scripts/test-fec-engine.mjs runs it against canned responses.
//
// FAILURE NEVER WIPES. A person whose pull fails (HTTP error, rate limit, a
// response with no totals when a good record is already on hand) keeps the
// record they had; only the attempt time, status and error are written.
// ─────────────────────────────────────────────────────────────────────────────

export const FEC_API = "https://api.open.fec.gov/v1";
export const RECORD_VERSION = 1;

// The committees the Pro-Israel line counts, by FEC committee id (looked up by
// name on the FEC; the first three are gen-aipac-pac.mjs's own list).
export const PRO_ISRAEL_DIRECT = {
  C00797670: "AIPAC PAC",
  C00247403: "NORPAC",
  C00699470: "Pro-Israel America PAC",
  C00710848: "DMFI PAC",
};
export const PRO_ISRAEL_OUTSIDE = {
  C00799031: "United Democracy Project",
  C00797670: "AIPAC PAC",
  C00710848: "DMFI PAC",
  C90022864: "Democratic Majority for Israel",
  C00687657: "American Pro-Israel PAC",
  C00740936: "Pro-Israel America Action Fund",
};

export const TOP_COMMITTEES = 5;
export const TOP_SPENDING = 5;
// Per run: people pulled, wall-clock budget, and the rate-limit floor below
// which the run stops starting new people. Each person costs 5–7 calls.
export const RUN_MAX_PEOPLE = 8;
export const RUN_BUDGET_MS = 20000;
export const RATE_FLOOR = 10;

const round = (n) => Math.round((Number(n) || 0) * 100) / 100;
const cashOrNull = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : round(v));
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? 0 : round(v));

/** The two-year FEC cycle a date falls in (2025 and 2026 → 2026). */
// The cycle turns over on Jan 1 in Washington, not at UTC midnight (6 PM
// Central on Dec 31). Counting the UTC year moved every pull to the next,
// still-empty cycle for those hours.
export function cycleYear(now = new Date()) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric" }).format(now));
}

export function currentCycle(now = new Date()) {
  const y = cycleYear(now);
  return y % 2 ? y + 1 : y;
}

/** "2026-10-14T00:00:00" → "2026-10-14"; anything else → "". */
export function isoDate(v) {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v || ""));
  return m ? m[1] : "";
}

const titleCase = (s) => String(s || "").toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\bPac\b/g, "PAC");

// ── HTTP ─────────────────────────────────────────────────────────────────────
/** A GET against the OpenFEC API. Throws on a non-2xx status or a non-JSON body. */
export function makeGetter(fetchFn, apiKey, meter = { calls: 0, remaining: null }) {
  return async function get(path, params = {}) {
    const u = new URL(FEC_API + path);
    for (const [k, v] of Object.entries(params)) {
      for (const one of Array.isArray(v) ? v : [v]) if (one !== undefined && one !== null && one !== "") u.searchParams.append(k, String(one));
    }
    u.searchParams.set("api_key", apiKey);
    meter.calls++;
    const res = await fetchFn(u.toString(), { headers: { accept: "application/json" } });
    const rem = res.headers && typeof res.headers.get === "function" ? res.headers.get("x-ratelimit-remaining") : null;
    if (rem !== null && rem !== undefined && rem !== "" && Number.isFinite(Number(rem))) meter.remaining = Number(rem);
    if (!res.ok) throw new Error(`OpenFEC ${path} HTTP ${res.status}`);
    const body = await res.json();
    if (!body || !Array.isArray(body.results)) throw new Error(`OpenFEC ${path} returned no results array`);
    return body;
  };
}

// ── Folding responses into the record ────────────────────────────────────────
/** One totals row → the record's `totals`, or null when it carries no receipts figure. */
export function totalsFrom(row) {
  if (!row || typeof row !== "object" || row.receipts === undefined || row.receipts === null) return null;
  return {
    raised: num(row.receipts),
    spent: num(row.disbursements),
    // Missing cash is kept as null ("not reported"), never turned into 0. A
    // negative figure is kept as filed; the display flags it.
    cashOnHand: cashOrNull(row.last_cash_on_hand_end_period ?? row.cash_on_hand_end_period),
    debts: num(row.last_debts_owed_by_committee ?? row.debts_owed_by_committee),
    from: {
      individuals: num(row.individual_contributions),
      pacs: num(row.other_political_committee_contributions),
      party: num(row.political_party_committee_contributions),
      self: num(row.candidate_contribution),
      selfLoans: num(row.loans_made_by_candidate),
    },
  };
}

// A row counts unless it is a memo row or an earmark: an earmark is an
// individual's donation passed through a conduit, which is that person's money,
// not the committee's. FEC marks one by its memo text OR by its receipt type
// ("EARMARKED CONTRIBUTION(S)", "EARMARKED THROUGH ..."), and some rows carry
// only the receipt type — the same rule netlify/lib/aipac-fec-core.mjs reads.
const counted = (r) => r && r.memo_code !== "X" && !/EARMARK|ERMK/i.test(String(r.memo_text || "")) && !/EARMARK/i.test(String(r.receipt_type_full || ""));

/**
 * Schedule A committee rows → the largest committee givers, summed per committee.
 * The pull asks for line 11C (contributions from other political committees —
 * PACs); OpenFEC honours one line_number per request, and party money is on the
 * `from.party` total already. Transfers from the candidate's own committees
 * (line 12) and memo / earmark rows never count.
 */
export function topCommitteesFrom(rows, { exclude = [], n = TOP_COMMITTEES } = {}) {
  const by = new Map();
  for (const r of rows || []) {
    if (!counted(r)) continue;
    const line = String(r.line_number || "").replace(/^F3P?-/, "");
    if (line && line !== "11B" && line !== "11C") continue;
    const id = String(r.contributor_id || "").toUpperCase();
    if (exclude.includes(id)) continue;
    const key = id || String(r.contributor_name || "").trim().toUpperCase();
    if (!key) continue;
    const had = by.get(key) || { id: /^C\d{8}$/.test(id) ? id : "", name: titleCase(r.contributor_name), amount: 0, gifts: 0 };
    had.amount = round(had.amount + num(r.contribution_receipt_amount));
    had.gifts++;
    by.set(key, had);
  }
  return [...by.values()].filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)).slice(0, n);
}

export const TOP_OUTSIDE_GROUPS = 3;

/**
 * Schedule E by-candidate rows → support / oppose totals, the largest spender,
 * and `groups`: the top TOP_OUTSIDE_GROUPS outside groups by amount, one entry
 * per committee and side (a group that spent both ways is two entries), each
 * amount the FEC's own total summed, never estimated.
 */
export function outsideFrom(rows) {
  let support = 0, oppose = 0, largest = null;
  const spenders = new Set();
  const by = new Map();
  for (const r of rows || []) {
    const side = r.support_oppose_indicator === "S" ? "support" : r.support_oppose_indicator === "O" ? "oppose" : "";
    const amt = num(r.total);
    if (!side || !(amt > 0)) continue;
    if (side === "support") support = round(support + amt); else oppose = round(oppose + amt);
    spenders.add(r.committee_id || r.committee_name);
    if (!largest || amt > largest.amount) largest = { id: String(r.committee_id || ""), name: titleCase(r.committee_name), amount: amt, side };
    const id = String(r.committee_id || "").toUpperCase();
    const key = (id || String(r.committee_name || "").trim().toUpperCase()) + "|" + side;
    const had = by.get(key) || { id, name: titleCase(r.committee_name), amount: 0, side };
    had.amount = round(had.amount + amt);
    by.set(key, had);
  }
  const groups = [...by.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name)).slice(0, TOP_OUTSIDE_GROUPS);
  return { support, oppose, spenders: spenders.size, largest, groups };
}

/** The pro-Israel slice: direct gifts from PRO_ISRAEL_DIRECT, outside spending by PRO_ISRAEL_OUTSIDE. */
export function proIsraelFrom(directRows, outsideRows) {
  const direct = new Map();
  for (const r of directRows || []) {
    if (!counted(r)) continue;
    // A committee's own gift only: an individual's earmarked donation passed
    // through one of these PACs (line 11AI, receipt type 15E) is that person's
    // money, by the same rule fec-core.mjs applies to the bulk files.
    const line = String(r.line_number || "").replace(/^F3P?-/, "");
    if (line && line !== "11C") continue;
    if (r.entity_type === "IND") continue;
    const id = String(r.contributor_id || "").toUpperCase();
    if (!PRO_ISRAEL_DIRECT[id]) continue;
    direct.set(id, round((direct.get(id) || 0) + num(r.contribution_receipt_amount)));
  }
  const committees = [...direct].filter(([, a]) => a > 0).map(([id, amount]) => ({ id, name: PRO_ISRAEL_DIRECT[id], amount })).sort((a, b) => b.amount - a.amount);
  const out = [];
  let support = 0, oppose = 0;
  for (const r of outsideRows || []) {
    const id = String(r.committee_id || "").toUpperCase();
    if (!PRO_ISRAEL_OUTSIDE[id]) continue;
    const side = r.support_oppose_indicator === "S" ? "support" : r.support_oppose_indicator === "O" ? "oppose" : "";
    const amt = num(r.total);
    if (!side || !(amt > 0)) continue;
    if (side === "support") support = round(support + amt); else oppose = round(oppose + amt);
    out.push({ id, name: PRO_ISRAEL_OUTSIDE[id], amount: amt, side });
  }
  out.sort((a, b) => b.amount - a.amount);
  return {
    direct: { total: round(committees.reduce((s, c) => s + c.amount, 0)), committees },
    outside: { support, oppose, committees: out },
    counted: { direct: Object.keys(PRO_ISRAEL_DIRECT), outside: Object.keys(PRO_ISRAEL_OUTSIDE) },
  };
}

/** Schedule B by-purpose rows → the top spending categories. */
export function spendingFrom(rows, n = TOP_SPENDING) {
  const by = new Map();
  for (const r of rows || []) {
    const p = String(r.purpose || "").trim().toUpperCase();
    const amt = num(r.total);
    if (!p || !(amt > 0)) continue;
    by.set(p, round((by.get(p) || 0) + amt));
  }
  return [...by].map(([purpose, amount]) => ({ purpose, label: titleCase(purpose), amount })).sort((a, b) => b.amount - a.amount).slice(0, n);
}

export function sourcesFor(cycle, candidateId, committeeId) {
  const c = encodeURIComponent(candidateId);
  const m = committeeId ? encodeURIComponent(committeeId) : "";
  return {
    candidate: `https://www.fec.gov/data/candidate/${c}/?cycle=${cycle}`,
    receipts: m ? `https://www.fec.gov/data/receipts/?committee_id=${m}&two_year_transaction_period=${cycle}` : "",
    outside: `https://www.fec.gov/data/independent-expenditures/?candidate_id=${c}&two_year_transaction_period=${cycle}`,
    spending: m ? `https://www.fec.gov/data/disbursements/?committee_id=${m}&two_year_transaction_period=${cycle}` : "",
  };
}

/** Everything one pull returned → the one record written for the person. */
export function buildRecord({ pid, cycle, candidate = {}, committee = null, totalsRow, scheduleA = [], proIsraelA = [], scheduleE = [], scheduleB = [], asOf }) {
  const totals = totalsFrom(totalsRow);
  if (!totals) return null;
  const committeeId = committee && committee.committee_id ? String(committee.committee_id) : "";
  return {
    v: RECORD_VERSION,
    pid,
    cycle,
    candidateId: String(candidate.candidate_id || totalsRow.candidate_id || ""),
    candidateName: String(candidate.name || ""),
    office: String(candidate.office || ""),
    committeeId,
    committeeName: committee && committee.name ? titleCase(committee.name) : "",
    totals,
    topCommittees: topCommitteesFrom(scheduleA, { exclude: committeeId ? [committeeId] : [] }),
    outside: outsideFrom(scheduleE),
    proIsrael: proIsraelFrom(proIsraelA, scheduleE),
    spending: spendingFrom(scheduleB),
    coverageEnd: isoDate(totalsRow.coverage_end_date),
    asOf: new Date(asOf || Date.now()).toISOString(),
    sources: sourcesFor(cycle, String(candidate.candidate_id || totalsRow.candidate_id || ""), committeeId),
  };
}

/** Whether a stored value is a record this engine wrote (what the API serves). */
export function isRecord(r) {
  return !!r && typeof r === "object" && r.v === RECORD_VERSION && typeof r.pid === "string" &&
    !!r.totals && typeof r.totals.raised === "number" && Array.isArray(r.topCommittees) &&
    !!r.outside && !!r.proIsrael && Array.isArray(r.spending) && typeof r.asOf === "string";
}

/** What /api/person-coverage serves as `fec` for a stored value: the record, or null. */
export function servedFec(stored) {
  return isRecord(stored) ? stored : null;
}

// ── One person ───────────────────────────────────────────────────────────────
/**
 * Pull one person. Returns { status: "ok", record } or { status: "no_data" }
 * (FEC returned no totals for the cycle). Throws on any HTTP failure.
 */
export async function pullPerson({ pid, entry, cycle, prev = null, get, now = Date.now() }) {
  const ids = (entry && entry.fec) || [];
  if (!ids.length) return { status: "no_data", reason: "no FEC candidate id on the roster map" };
  let candidateId = ids[0];
  let candidate = { candidate_id: candidateId, office: (entry && entry.office) || "" };
  if (ids.length > 1) {
    const batch = await get("/candidates/totals/", { candidate_id: ids, cycle, election_full: "false", per_page: 20 });
    const best = batch.results.filter((r) => Number(r.receipts) > 0).sort((a, b) => Number(b.receipts) - Number(a.receipts))[0];
    if (!best) return { status: "no_data", reason: `no ${cycle} totals for ${ids.join(", ")}` };
    candidateId = best.candidate_id;
    candidate = { ...best, office: best.office || (entry && entry.office) || "" };
  }
  const tot = await get(`/candidate/${encodeURIComponent(candidateId)}/totals/`, { cycle, election_full: "false" });
  const totalsRow = tot.results.slice().sort((a, b) => String(b.coverage_end_date || "").localeCompare(String(a.coverage_end_date || "")))[0];
  if (!totalsRow) return { status: "no_data", reason: `no ${cycle} totals for ${candidateId}` };
  if (!candidate.name && totalsRow.candidate_id) candidate = { ...candidate, candidate_id: totalsRow.candidate_id };

  let committee = null;
  if (prev && prev.candidateId === candidateId && prev.cycle === cycle && prev.committeeId) {
    committee = { committee_id: prev.committeeId, name: prev.committeeName || "" };
  } else {
    const cm = await get(`/candidate/${encodeURIComponent(candidateId)}/committees/`, { designation: "P", cycle, per_page: 20 });
    committee = cm.results.slice().sort((a, b) => String(b.last_file_date || "").localeCompare(String(a.last_file_date || "")))[0] || null;
  }
  const cid = committee && committee.committee_id;
  const none = Promise.resolve({ results: [] });
  const [a, pi, e, b] = await Promise.all([
    cid ? get("/schedules/schedule_a/", { committee_id: cid, two_year_transaction_period: cycle, line_number: "F3-11C", sort: "-contribution_receipt_amount", per_page: 100 }) : none,
    cid ? get("/schedules/schedule_a/", { committee_id: cid, two_year_transaction_period: cycle, contributor_id: Object.keys(PRO_ISRAEL_DIRECT), line_number: "F3-11C", per_page: 100 }) : none,
    get("/schedules/schedule_e/by_candidate/", { candidate_id: candidateId, cycle, per_page: 100 }),
    cid ? get("/schedules/schedule_b/by_purpose/", { committee_id: cid, cycle, per_page: 100 }) : none,
  ]);
  const record = buildRecord({
    pid, cycle, candidate, committee, totalsRow,
    scheduleA: a.results, proIsraelA: pi.results, scheduleE: e.results, scheduleB: b.results, asOf: now,
  });
  return record ? { status: "ok", record } : { status: "no_data", reason: "totals carried no receipts figure" };
}

// ── One run ──────────────────────────────────────────────────────────────────
/** The people to pull this run: never-tried first, then the oldest attempt. */
export function queueOrder(pids, state) {
  const at = new Map((state || []).map((s) => [s.pid, s.lastAttemptAt ? new Date(s.lastAttemptAt).getTime() : 0]));
  return [...pids].sort((x, y) => (at.get(x) || 0) - (at.get(y) || 0) || x.localeCompare(y));
}

/**
 * One scheduled run. `ids` is db/person-fec-ids.json's `people`; `repo` is
 *   listState()              → [{ pid, lastAttemptAt }]
 *   getRecords(pids)         → Map pid → stored record (or null)
 *   saveRecord(pid, record)  → write a good record (status ok)
 *   saveAttempt(pid, status, error) → write only the attempt; the record stays
 */
export async function runEngine({ ids, repo, fetch: fetchFn, apiKey, now = new Date(), maxPeople = RUN_MAX_PEOPLE, budgetMs = RUN_BUDGET_MS, log = () => {} }) {
  const started = Date.now();
  const cycle = currentCycle(now);
  const meter = { calls: 0, remaining: null };
  const report = { cycle, attempted: 0, ok: 0, noData: 0, failed: 0, calls: 0, stoppedBy: "", errors: [], okPids: [], failedPids: [] };
  if (!apiKey) { report.stoppedBy = "no FEC_API_KEY"; return report; }
  const get = makeGetter(fetchFn, apiKey, meter);
  const pids = Object.keys(ids || {});
  const queue = queueOrder(pids, await repo.listState()).slice(0, maxPeople);
  const prevs = await repo.getRecords(queue);
  for (const pid of queue) {
    if (Date.now() - started > budgetMs) { report.stoppedBy = "time budget"; break; }
    if (meter.remaining !== null && meter.remaining < RATE_FLOOR) { report.stoppedBy = `rate limit (${meter.remaining} left)`; break; }
    report.attempted++;
    const prev = prevs.get(pid) || null;
    try {
      const r = await pullPerson({ pid, entry: ids[pid], cycle, prev, get, now: now.getTime() });
      if (r.status === "ok") {
        await repo.saveRecord(pid, r.record);
        report.ok++;
        report.okPids.push(pid);
        log(`fec-engine: ok ${pid} ${r.record.candidateId} raised ${r.record.totals.raised} through ${r.record.coverageEnd || "?"}`);
      } else {
        // No totals this cycle. A good record already on hand stays as it is.
        await repo.saveAttempt(pid, prev ? "error" : "no_data", r.reason || "no data");
        report.noData++;
        log(`fec-engine: no data ${pid} — ${r.reason}${prev ? " (previous record kept)" : ""}`);
      }
    } catch (e) {
      const msg = String((e && e.message) || e).slice(0, 300);
      report.failed++;
      report.failedPids.push(pid);
      report.errors.push(`${pid}: ${msg}`);
      log(`fec-engine: FAILED ${pid} — ${msg}${prev ? " (previous record kept)" : ""}`);
      try { await repo.saveAttempt(pid, "error", msg); } catch (e2) { log(`fec-engine: attempt not saved for ${pid} — ${(e2 && e2.message) || e2}`); }
    }
  }
  report.calls = meter.calls;
  report.ms = Date.now() - started;
  return report;
}

export function summaryLine(r) {
  return `fec-engine: cycle ${r.cycle} · ${r.attempted} attempted · ${r.ok} ok · ${r.noData} no data · ${r.failed} failed · ${r.calls} calls` +
    (r.stoppedBy ? ` · stopped by ${r.stoppedBy}` : "");
}
