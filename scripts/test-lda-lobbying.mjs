#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-lda-lobbying.mjs — the scheduled LDA lobbying job and the "Lobbying"
// glance line it feeds
// ─────────────────────────────────────────────────────────────────────────────
//   1. MATCHING. A covered position counts only when it names the member: first
//      + last name as consecutive words, a state tag (when present) that is the
//      member's, a required tag for homonyms. Bare "Sen. Lee" is not counted.
//   2. THE RUN. runLda() against real lda.gov pages (scripts/fixtures/lda)
//      writes Jordan's record (60 reports, top clients by reported amount),
//      Tlaib's (1 report) and Kennedy's empty record. Registrations are not
//      reports; an amendment replaces its report; no amounts → by reports.
//   3. LIMITS. A crawl cut by the call cap or an HTTP 429 is saved and resumed;
//      the finished record equals a one-run read. A failed page leaves the last
//      good record byte-identical. A refresh only reads the recent window.
//   4. GLANCE. "Lobbying: N reports · top client · top issue", source line
//      "Lobbying Disclosure Act filings, as of …", the always-on empty state;
//      after Trades in office, before Trackers; every other line and the chip
//      unchanged.
//   5. WIRING. A schedule and no route; person-coverage serves `lobbying` on
//      the routes it already had; the names file covers the roster.
//
//   node scripts/test-lda-lobbying.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import {
  runLda, buildRecord, compactFiling, namesMember, nameQueries, queueOrder, servedLobbying, isLobbyingRecord,
  dedupeReports, cycleOf, pageUrl, summaryLine, API, SEARCH,
  namesSignature, nextWorkAt, shouldSkipDue, REFRESH_MS,
} from "../netlify/lib/lda-core.mjs";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  ✗ " + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n      got  ${JSON.stringify(a)}\n      want ${JSON.stringify(b)}`);
const section = (t) => console.log("── " + t);

const NAMES_ALL = JSON.parse(R("db/person-lda-names.json")).people;
const NAMES = Object.fromEntries(["jim_jordan", "tlaib", "kennedy"].map((p) => [p, NAMES_ALL[p]]));
const { pages: PAGES } = JSON.parse(R("scripts/fixtures/lda/pages.json"));
const NOW = Date.parse("2026-11-30T12:00:00Z");

// ── 1. matching ─────────────────────────────────────────────────────────────
section("1. matching covered positions");
const LEE = NAMES_ALL.lee, JORDAN = NAMES_ALL.jim_jordan, SCHUMER = NAMES_ALL.schumer, CARSON = NAMES_ALL.andre_carson;
ok(namesMember("Special Assistant, Law Clerk- Sen. Mike Lee Staff Assistant- Sen. Dean Heller", LEE), "'Sen. Mike Lee' names Lee");
ok(namesMember("LC, Senator Mike Lee (R-UT); LD, Rep. X", LEE), "a matching state tag is accepted");
ok(!namesMember("Leg. Dir., Rep. Mike Lee (D-NV)", LEE), "a different state tag is rejected");
ok(!namesMember("Sen. Lee- Special Assistant, Senate Judiciary Committee", LEE), "a bare 'Sen. Lee' (no first name) is not counted");
ok(!namesMember("Staff, Rep. Mike Leeds", LEE), "a longer surname is a different person");
ok(!namesMember("Counsel, Sen. Mike Crapo; Rep. Barbara Lee", LEE), "first and last name must be consecutive");
ok(namesMember("Chief Counsel, Rep. Jim Jordan. Deputy Chief of Staff, Rep. Darrell Issa", JORDAN), "'Rep. Jim Jordan' names Jordan");
ok(namesMember("Staffer, Rep. Jim Jordan in 2019", JORDAN), "a bare two-letter word after the name is not a state tag");
ok(namesMember("Leg. Asst., Sen. Charles E. Schumer", SCHUMER) && namesMember("Scheduler, Senator Chuck Schumer (D-NY)", SCHUMER), "middle initial and nickname");
ok(namesMember("Sr. Leg. Asst, Rep. André Carson (D-IN)", CARSON) && namesMember("Sr. Leg. Asst, Rep. Andre Carson (D-Ind.)", CARSON), "accents folded; abbreviated state tag");
eq(nameQueries(CARSON), ["Andre Carson"], "API queries fold accents");
eq(nameQueries(SCHUMER), ["Charles Schumer", "Chuck Schumer"], "one query per first name / nickname");
const ROGERS = NAMES_ALL.mike_rogers_al;
ok(ROGERS && ROGERS.homonym, "Rep. Mike Rogers (AL) is flagged: a former Rep. Mike Rogers (MI) shares the name");
ok(!namesMember("Staff Director, Rep. Mike Rogers", ROGERS) && namesMember("Staff Director, Rep. Mike Rogers (R-AL)", ROGERS) && !namesMember("Staff Director, Rep. Mike Rogers (R-MI)", ROGERS), "a homonym needs a state tag that is the member's");

// ── 2. the run ──────────────────────────────────────────────────────────────
section("2. the run: Jordan, Tlaib, Kennedy");
function fakeNet({ down = {}, limitAfter = Infinity } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push(url);
    if (calls.length > limitAfter) return new Response("slow down", { status: 429 });
    for (const [pat, status] of Object.entries(down)) if (url.includes(pat)) return new Response("down", { status });
    const u = new URL(url);
    const k = `${u.searchParams.get("lobbyist_covered_position")}|${u.searchParams.get("page")}`;
    return PAGES[k] ? new Response(JSON.stringify(PAGES[k]), { status: 200 }) : new Response("not found", { status: 404 });
  };
  return { fetch, calls };
}
function memRepo() {
  const rows = new Map();
  const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
  return {
    rows,
    async listState() { return [...rows].map(([pid, r]) => ({ pid, asOf: r.asOf || null, scanning: !!r.scan, lastStatus: r.lastStatus, lastAttemptAt: r.lastAttemptAt || null })); },
    async getRow(pid) { return clone(rows.get(pid) || null); },
    async saveScan(pid, scan) { const r = rows.get(pid) || {}; rows.set(pid, { ...r, scan: clone(scan), lastStatus: "pending" }); },
    async saveRecord(pid, record, filings) { rows.set(pid, { record: clone(record), filings: clone(filings), scan: null, asOf: record.asOf, lastStatus: "ok" }); },
    async saveAttempt(pid, status, error) { const r = rows.get(pid) || {}; rows.set(pid, { ...r, lastStatus: status, lastError: error, lastAttemptAt: new Date(NOW).toISOString() }); },
  };
}
const fast = { now: () => NOW, gapMs: 0, sleep: async () => {}, maxCalls: 99 };
const repo = memRepo();
const net = fakeNet();
const logs = [];
const rep = await runLda({ names: NAMES, repo, fetch: net.fetch, log: (l) => logs.push(l), ...fast });
eq([rep.attempted, rep.ok, rep.failed, rep.pending, rep.calls], [3, 3, 0, 0, 11], "three people read in 11 calls (Jordan's 9 pages, one each for Tlaib and Kennedy)");
const first = new URL(net.calls[0]);
eq([first.origin + first.pathname, first.searchParams.get("filing_dt_posted_after"), first.searchParams.get("ordering"), first.searchParams.get("page_size")], [API, "2025-01-01", "dt_posted", "25"], "the query: filings posted since the cycle opened, oldest first, 25 a page");
ok(/^lda-lobbying: OK jim_jordan — 60 report\(s\) 2025–26, top client KOCH GOVERNMENT AFFAIRS, LLC$/.test(logs.find((l) => /jim_jordan/.test(l))), "one OK line per person");
ok(/^lda-lobbying: attempted 3 · ok 3 · failed 0 · pending 0 · 11 API call\(s\)/.test(summaryLine(rep)), "a summary line");
const JR = repo.rows.get("jim_jordan").record;
ok(isLobbyingRecord(JR) && servedLobbying(JR) === JR, "Jordan: a served record");
eq([JR.reports, JR.cycle, JR.amounts, JR.asOf], [60, "2025–26", true, "2026-11-30T12:00:00.000Z"], "Jordan: 60 reports in 2025–26, with dollar figures");
eq(JR.clients.map((c) => [c.name, c.firm, c.reports, c.amount]), [
  ["KOCH GOVERNMENT AFFAIRS, LLC", "MILLER STRATEGIES, LLC", 3, 350000],
  ["RTW INVESTMENTS, LP", "MILLER STRATEGIES, LLC", 3, 310000],
  ["MORGAN STANLEY", "MILLER STRATEGIES, LLC", 1, 300000],
  ["AMERICAN HOTEL AND LODGING ASSOCIATION", "MILLER STRATEGIES, LLC", 2, 250000],
  ["CINTAS", "MILLER STRATEGIES, LLC", 1, 250000],
], "Jordan: top five clients by reported amount, with the firm and the figures as filed");
eq(JR.issues.slice(0, 3), [{ label: "Labor Issues/Antitrust/Workplace", reports: 23 }, { label: "Taxation/Internal Revenue Code", reports: 9 }, { label: "Trade (domestic/foreign)", reports: 7 }], "Jordan: the issues most often listed");
eq(JR.search, `${SEARCH}?lobbyist_covered_position=Jim%20Jordan&search=search`, "Jordan: the LDA search link");
ok(/^https:\/\/lda\.gov\/filings\/public\/filing\/[0-9a-f-]+\/print\/$/.test(JR.latest.url) && JR.latest.posted === "2026-10-20", "Jordan: the latest report and its filing link");
const raw = Object.entries(PAGES).filter(([k]) => k.startsWith("Jim Jordan|")).flatMap(([, p]) => p.results);
eq(raw.length, 207, "Jordan: the API returned 207 filings for the name");
ok(raw.some((f) => f.filing_type === "RR") && repo.rows.get("jim_jordan").filings.every((f) => !/^R/.test(f.type)), "registrations are read but not counted as reports");
const TL = repo.rows.get("tlaib").record;
eq([TL.reports, TL.clients.map((c) => [c.name, c.firm, c.amount])], [1, [["AMERICAN CLEAN POWER ASSOCIATION", "", 380000]]], "Tlaib: one report, a self-filer (no firm)");
const KN = repo.rows.get("kennedy").record;
eq([KN.reports, KN.clients, KN.issues, KN.latest, KN.amounts], [0, [], [], null, false], "Kennedy: no reports — an empty record, not a missing one");
// Every client and issue on a record comes from a filing that named the member.
const seenClients = new Set(raw.map((f) => f.client.name));
ok(JR.clients.every((c) => seenClients.has(c.name)), "no client invented");

// Amendments and amounts.
const P = NAMES_ALL.lee;
const mk = (id, type, posted, extra = {}) => ({
  filing_uuid: id, filing_type: type, filing_year: 2025, filing_period: "first_quarter", dt_posted: posted, income: null, expenses: null,
  filing_document_url: `https://lda.gov/filings/public/filing/${id}/print/`, registrant: { id: 1, name: "FIRM LLC" }, client: { id: 9, name: "ACME CORP" },
  lobbying_activities: [{ general_issue_code_display: "Health Issues", lobbyists: [{ covered_position: "LC, Sen. Mike Lee" }] }], ...extra,
});
const orig = compactFiling(mk("a", "Q1", "2025-04-18T10:00:00-04:00", { income: "20000.00" }), P, [2025, 2026]);
const amend = compactFiling(mk("b", "1A", "2025-05-02T10:00:00-04:00", { income: "30000.00" }), P, [2025, 2026]);
eq(dedupeReports([orig, amend]).map((f) => f.id), ["b"], "an amendment replaces the report it amends");
ok(compactFiling(mk("c", "RR", "2025-02-01T10:00:00-04:00"), P, [2025, 2026]) === null, "a registration is not a report");
ok(compactFiling(mk("d", "Q4", "2025-01-15T10:00:00-04:00", { filing_year: 2024 }), P, [2025, 2026]) === null, "a 2024 report posted in 2025 is outside the cycle");
ok(compactFiling(mk("e", "Q1Y", "2025-04-18T10:00:00-04:00"), P, [2025, 2026]) === null, "a no-activity report is not counted");
const noAmt = buildRecord("lee", P, [
  compactFiling(mk("f", "Q1", "2025-04-18T10:00:00-04:00", { client: { id: 1, name: "SMALL CO" } }), P, [2025]),
  compactFiling(mk("g", "Q1", "2025-04-18T10:00:00-04:00", { client: { id: 2, name: "OTHER CO" }, registrant: { id: 3, name: "OTHER FIRM" } }), P, [2025]),
  compactFiling(mk("h", "Q2", "2025-07-18T10:00:00-04:00", { filing_period: "second_quarter", client: { id: 2, name: "OTHER CO" }, registrant: { id: 3, name: "OTHER FIRM" } }), P, [2025]),
], new Date(NOW).toISOString());
eq([noAmt.amounts, noAmt.clients.map((c) => [c.name, c.reports, c.amount])], [false, [["OTHER CO", 2, null], ["SMALL CO", 1, null]]], "no dollar figures: ranked by reports, no amount invented");

// ── 3. limits, failures, refresh ───────────────────────────────────────────
section("3. resume, rate limit, failures, refresh");
const r2 = memRepo();
let runs = 0, total = 0;
for (; runs < 10; runs++) {
  const x = await runLda({ names: { jim_jordan: NAMES.jim_jordan }, repo: r2, fetch: fakeNet().fetch, ...fast, maxCalls: 4 });
  total += x.calls;
  if (r2.rows.get("jim_jordan").record) break;
  ok(!r2.rows.get("jim_jordan").record && r2.rows.get("jim_jordan").scan, `run ${runs + 1}: crawl saved, no partial record`);
}
eq([runs + 1, total], [3, 9], "a capped crawl resumes where it stopped: 9 pages over 3 runs, none read twice");
eq(r2.rows.get("jim_jordan").record, JR, "the resumed record equals the one-run record");
// HTTP 429: stop at once, save the crawl, write no record.
const r3 = memRepo();
const lim = await runLda({ names: NAMES, repo: r3, fetch: fakeNet({ limitAfter: 2 }).fetch, ...fast });
ok(/429/.test(lim.stoppedBy) && lim.calls === 3 && lim.pending === 1, "HTTP 429 stops the run");
ok([...r3.rows.values()].every((r) => !r.record), "HTTP 429: no record written");
// A failed page leaves the last good record byte-identical.
const before = JSON.stringify(repo.rows.get("jim_jordan").record);
const stale = { ...repo.rows.get("jim_jordan"), asOf: "2026-11-01T00:00:00.000Z" };
stale.record = { ...stale.record, asOf: "2026-11-01T00:00:00.000Z" };
repo.rows.set("jim_jordan", stale);
const keep = JSON.stringify(stale.record);
const bad = await runLda({ names: { jim_jordan: NAMES.jim_jordan }, repo, fetch: fakeNet({ down: { "Jim+Jordan": 500 } }).fetch, ...fast });
eq([bad.failed, repo.rows.get("jim_jordan").lastStatus], [1, "error"], "HTTP 500: FAIL, the attempt logged");
eq(JSON.stringify(repo.rows.get("jim_jordan").record), keep, "HTTP 500: the record is byte-identical");
const garbled = await runLda({ names: { jim_jordan: NAMES.jim_jordan }, repo, fetch: async () => new Response("<html>maintenance</html>", { status: 200 }), ...fast, now: () => NOW + 3600e3 });
eq([garbled.failed, JSON.stringify(repo.rows.get("jim_jordan").record)], [1, keep], "a non-JSON page: FAIL, the record untouched");
ok(queueOrder(["jim_jordan"], await repo.listState(), NOW + 60e3).length === 0, "a failed person waits before retrying");
// Refresh: only filings posted since the last read (minus 14 days), merged in.
const fresh = memRepo();
fresh.rows.set("jim_jordan", stale);
const rnet = fakeNet();
const rr = await runLda({ names: { jim_jordan: NAMES.jim_jordan }, repo: fresh, fetch: async (u, i) => { const x = new URL(u); return x.searchParams.get("filing_dt_posted_after") === "2026-10-18" ? new Response(JSON.stringify({ count: 0, next: null, results: [] })) : rnet.fetch(u, i); }, ...fast });
eq([rr.calls, rr.ok, fresh.rows.get("jim_jordan").record.reports, fresh.rows.get("jim_jordan").record.asOf], [1, 1, 60, new Date(NOW).toISOString()], "a refresh reads one page since Oct 18 and keeps the 60 reports already on file");
eq(cycleOf(Date.parse("2026-06-01")).label, "2025–26", "the cycle is 2025–26");
eq(queueOrder(["a", "b", "c", "d"], [
  { pid: "a", asOf: new Date(NOW - 3600e3) }, { pid: "b", asOf: new Date(NOW - 2 * 86400e3) }, { pid: "c", scanning: true },
], NOW), ["c", "d", "b"], "queue: a crawl in progress, then never read, then due for refresh; fresh records wait");
ok(pageUrl("Jim Jordan", "2025-01-01", 2).startsWith(API + "?lobbyist_covered_position=Jim+Jordan"), "page URL");

// ── 3b. due cursor (Blobs-first idle skip) ────────────────────────────────
section("3b. due cursor");
eq(nextWorkAt(["c", "d"], [{ pid: "c", scanning: true }], NOW), NOW, "a crawl in progress is due now");
eq(nextWorkAt(["d"], [], NOW), NOW, "never read is due now");
eq(nextWorkAt(["a"], [{ pid: "a", asOf: new Date(NOW - 3600e3) }], NOW), NOW - 3600e3 + REFRESH_MS, "a fresh record is due at asOf + 20 hours");
eq(nextWorkAt(["b"], [{ pid: "b", asOf: new Date(NOW - 21 * 3600e3) }], NOW), NOW, "past the refresh window is due now");
eq(nextWorkAt(["j"], [{ pid: "j", lastStatus: "error", lastAttemptAt: new Date(NOW - 60e3), asOf: new Date(NOW - 3600e3) }], NOW), NOW - 60e3 + 30 * 60e3, "a failed person retries in 30 minutes");
const sig = namesSignature({ z: 1, a: 1 });
eq(namesSignature({ a: 1, z: 1 }), sig, "the names signature is stable across key order");
ok(sig !== namesSignature({ a: 1, z: 1, n: 1 }), "adding a name changes the signature");
ok(shouldSkipDue({ nextDueAt: new Date(NOW + 3600e3).toISOString(), namesSig: sig }, { namesSig: sig, nowMs: NOW }), "a future cursor with the same names is skipped");
ok(!shouldSkipDue({ nextDueAt: new Date(NOW).toISOString(), namesSig: sig }, { namesSig: sig, nowMs: NOW }), "a cursor due now is not skipped");
ok(!shouldSkipDue({ nextDueAt: new Date(NOW + 3600e3).toISOString(), namesSig: sig }, { namesSig: "other", nowMs: NOW }), "a changed names file is not skipped");
ok(!shouldSkipDue(null, { namesSig: sig, nowMs: NOW }), "a missing cursor is not skipped");
ok(!shouldSkipDue({ nextDueAt: "nope", namesSig: sig }, { namesSig: sig, nowMs: NOW }), "a bad cursor is not skipped");

// ── 4. glance ───────────────────────────────────────────────────────────────
section("4. the Lobbying line");
const LANE = R("finance-lane.js");
const GLANCE_SRC = LANE.slice(LANE.lastIndexOf("/*", LANE.indexOf("PDXMoneyGlance — the person file's money")));
function glance() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  win.PDXAipac = { trackerRead: () => ({ state: "nodata" }), readingRead: () => null, AIPAC_PAC: {}, PACS: {} };
  win.PDXFinanceLane = { wealthRead: () => ({ state: "empty" }), openSection: () => false };
  vm.runInContext(GLANCE_SRC, ctx, { filename: "finance-lane.js#glance" });
  return win.PDXMoneyGlance;
}
const G = glance();
const jl = G.lobbyingLine("jim_jordan", JR);
eq([jl.label, jl.state, jl.text], ["Lobbying", "file", "60 reports · KOCH GOVERNMENT AFFAIRS, LLC · Labor Issues/Antitrust/Workplace"], "with filings: 'N reports · top client · top issue'");
ok(/^Lobbying Disclosure Act filings, as of Nov 30, 2026 · 2025–26 LD-2 reports listing a lobbyist whose covered position was in this office · top clients: KOCH GOVERNMENT AFFAIRS, LLC \(via MILLER STRATEGIES, LLC\) — 3 reports, \$350,000 reported; /.test(jl.meta), `with filings: source wording (${jl.meta})`);
ok(/issues most often listed: Labor Issues\/Antitrust\/Workplace \(23\), Taxation\/Internal Revenue Code \(9\), Trade \(domestic\/foreign\) \(7\) · amounts are what each report lists as lobbying income or spending for that client, not money to the member$/.test(jl.meta), "with filings: the issues, and what the amounts are");
eq(jl.href, JR.search, "with filings: the source line links the LDA search");
const tl = G.lobbyingLine("tlaib", TL);
eq(tl.text, "1 report · AMERICAN CLEAN POWER ASSOCIATION · Budget/Appropriations", "one report, singular");
const nl = G.lobbyingLine("lee", noAmt);
ok(nl.text === "3 reports · OTHER CO · Health Issues" && !/\$/.test(nl.text + nl.meta) && /OTHER CO \(via OTHER FIRM\) — 2 reports; SMALL CO \(via FIRM LLC\) — 1 report/.test(nl.meta), "no dollar figures on the filings: count and names only, no $");
const kl = G.lobbyingLine("kennedy", KN);
eq([kl.state, kl.text, kl.meta], ["none", "No lobbying reports naming this office", "Lobbying Disclosure Act filings, as of Nov 30, 2026 · 2025–26 reports checked; none lists a lobbyist whose covered position was in this office"], "no filings: the always-on empty state, with the as-of date");
const ul = G.lobbyingLine("nobody", null);
eq([ul.state, ul.text, ul.meta, ul.href], ["empty", "No lobbying reports naming this office", "Lobbying Disclosure Act filings · not yet checked for this person; missing data on our side, not a finding of zero", ""], "not read yet: the same words, no date");
ok(!G.isLobbyingRecord({ v: 1, pid: "x", reports: "many" }) && G.lobbyingLine("x", { v: 1, pid: "x" }).state === "empty", "a malformed record is ignored");
// Through the response, in the block.
const G2 = glance();
G2._setKnown("jim_jordan", null, null, null, JR);
const withRec = G2.lines("jim_jordan", null, {});
const without = glance().lines("jim_jordan", null, {});
eq(withRec.map((l) => l.label), ["Raised / spent / cash on hand", "From", "Top givers", "Outside", "Pro-Israel", "Spent on", "Trades in office", "Lobbying", "Outside groups", "Trackers", "In office"], "the line sits after Trades in office, before Trackers");
eq(withRec.find((l) => l.key === "lobbying").text, jl.text, "the block reads the record served with the response");
eq(withRec.filter((l) => l.key !== "lobbying"), without.filter((l) => l.key !== "lobbying"), "every other line is unchanged");
eq(G2.chipHtml("jim_jordan", null), glance().chipHtml("jim_jordan", null), "the letterhead chip is unchanged");
const H = G2.glanceHtml("jim_jordan", null, {});
ok(/data-pdx-glance-line="lobbying" data-pdx-glance-line-state="file"><span class="pdx-glance-k">Lobbying<\/span><span class="pdx-glance-v">60 reports · KOCH GOVERNMENT AFFAIRS, LLC · Labor Issues\/Antitrust\/Workplace<\/span>/.test(H), "rendered with its label and text");
ok(/<a href="https:\/\/lda\.gov\/filings\/public\/filing\/search\/\?lobbyist_covered_position=Jim%20Jordan&amp;search=search"[^>]*>Lobbying Disclosure Act filings, as of Nov 30, 2026/.test(H), "the source line links the LDA search");
const EH = glance().glanceHtml("nobody", null, {});
ok(/data-pdx-glance-line="lobbying" data-pdx-glance-line-state="empty"><span class="pdx-glance-k">Lobbying<\/span><span class="pdx-glance-v">No lobbying reports naming this office<\/span>/.test(EH), "the empty state always renders");
ok(G.NEVER_FEEDS.includes("directionMatch") && G.scored === false, "the glance still feeds no score");

// ── 5. wiring ───────────────────────────────────────────────────────────────
section("5. wiring");
const CRON = R("netlify/functions/lda-lobbying-cron.mts");
ok(/schedule:\s*"8,38 \* \* \* \*"/.test(CRON) && !/\bpath\s*:/.test(CRON), "the job is scheduled every 30 minutes and has no route");
ok(/LDA_LOBBYING_DISABLED/.test(CRON) && /LDA_API_KEY/.test(CRON), "an off switch and an optional key");
ok(!/import \{ ldaRepo \}/.test(CRON) && /import\("\.\.\/lib\/lda-db\.js"\)/.test(CRON), "the database is imported only when work is due");
ok(/shouldSkipDue/.test(CRON) && /LDA_DUE_KEY/.test(CRON), "a Blobs due cursor is checked before opening the database");
ok(/switchedEnv/.test(CRON) && /LDA_LOBBYING_DISABLED === "1"/.test(CRON), "the /admin pause and env switch still short-circuit first");
const PC = R("netlify/functions/person-coverage.mts");
ok(/path: \["\/api\/person-coverage", "\/api\/bill-cosponsors"\]/.test(PC) && /ldaRecordFor\(pid\)/.test(PC) && /\n\s+lobbying,\n/.test(PC), "person-coverage serves `lobbying` on its existing routes");
const DBTS = R("netlify/lib/lda-db.ts");
for (const fn of ["saveAttempt", "saveScan"]) {
  const body = DBTS.slice(DBTS.indexOf(`async ${fn}`), DBTS.indexOf("},", DBTS.indexOf(`async ${fn}`)));
  ok(body && !/\brecord\b|\bfilings\b/.test(body.replace(/\/\/.*$/gm, "")), `${fn} never touches the record`);
}
ok(/CREATE TABLE "pdx_lda_lobbying"/.test(R("netlify/database/migrations/20261221000000_create_pdx_lda_lobbying_table/migration.sql")), "the table has a migration");
const ROSTER = JSON.parse(R("db/person-ptr-roster.json")).people;
ok(Object.keys(ROSTER).every((p) => NAMES_ALL[p] && NAMES_ALL[p].last === ROSTER[p].last && NAMES_ALL[p].state === ROSTER[p].state), "the names file covers every sitting member on the roster");

eq(cycleOf(Date.parse("2027-01-01T01:07:00Z")).label, "2025–26", "Dec 31 evening Central (Jan 1 UTC): lobbying is still the 2025–26 cycle");
eq(cycleOf(Date.parse("2027-01-01T05:00:00Z")).label, "2027–28", "midnight Eastern Jan 1: the 2027–28 cycle begins");

console.log(`\n${fail ? "FAIL" : "OK"} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
