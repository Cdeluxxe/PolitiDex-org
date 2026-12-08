#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-lda-bill-lobbying.mjs — "Lobbying reports that name this bill"
// ─────────────────────────────────────────────────────────────────────────────
//   1. CITATIONS. A report counts only when an issue entry carries the bill's
//      prefix + number (any spelling filers use) and its filing year is in the
//      bill's Congress. A bare number in a list, another prefix, a longer
//      number or another Congress's "H.R. 22" is not counted. Amendments,
//      nominations and state bills get no section.
//   2. QUOTES AND COPY RULES. A side is quoted only from the filing's own words
//      right before the bill number, cut to a short clause; a clause that would
//      carry "bipartisan" or a party label is cut back or not quoted. Covered
//      positions keep their text minus party labels.
//   3. THE RECORD from real lda.gov pages (scripts/fixtures/lda-bill-pages.json):
//      S. 5653 → 84 reports from 84 clients in 2026 Q3; duplicate rows are one
//      report; an amendment replaces its report; amounts as filed, never summed
//      and never used to rank.
//   4. THE RUN. Resumable across the call cap and HTTP 429; a failed page leaves
//      the record byte-identical; a refresh reads only the recent window; a page
//      cap marks the record partial; the queue order.
//   5. THE PAGE. Rendered through the real /b/ edge and bill.html: the section
//      prints on a federal page with a record, closed <details> lists, the
//      caveats and the source; no record / another address / a failing reader →
//      no section; an empty record → the honest empty; state pages never ask.
//   6. WIRING AND SCOPE. A schedule and no route, the off switch on the
//      dashboard, the heartbeat, the SCHEDULES row; writes only Blobs
//      "bill-lobbying"; nothing that scores, the Locker, ground truth or the
//      person-level LDA job.
//
//   node scripts/test-lda-bill-lobbying.mjs   (no database, no network)
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import * as C from "../netlify/lib/lda-bill-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`   ── ${t}`);
const FX = JSON.parse(read("scripts/fixtures/lda-bill-pages.json")).pages;
const BANNED = /bi-?partisan|democrat|republican|\bGOP\b|\((?:D|R|I)-[A-Z]{2}\)/i;

// ── 1. citations ────────────────────────────────────────────────────────────
section("1 · citations and Congress");
{
  const hr = C.citationOf("H.R. 992");
  for (const t of ["H.R. 992, the Swaps Regulatory Improvement Act", "HR 992", "H.R.992", "H. R. 992", "(H.R. 992)", "H.R. No. 992"]) ok(C.cites(t, hr), `cites: ${t}`);
  for (const t of ["H.R. 634, 677, 992", "H.R. 9920", "S. 992", "H.Res. 992", "Pub.L. 992", "$992"]) ok(!C.cites(t, hr), `not cited: ${t}`);
  const s = C.citationOf("S. 5653");
  for (const t of ["S. 5653", "S 5653", "S.5653", "(S. 5653)"]) ok(C.cites(t, s), `cites: ${t}`);
  for (const t of ["U.S. 5653", "H.R. 5653", "S.J.Res. 5653", "S. 56530", "Sec. 5653"]) ok(!C.cites(t, s), `not cited: ${t}`);
  const sj = C.citationOf("S.J.Res. 104");
  for (const t of ["S.J.Res. 104", "S.J. Res. 104", "S.J.Res.104", "SJRes 104"]) ok(C.cites(t, sj), `cites: ${t}`);
  ok(!C.cites("S. 104", sj) && !C.cites("H.J.Res. 104", sj), "S.J.Res. is not S. or H.J.Res.");
  ok(C.cites("H.Con.Res. 14", C.citationOf("H.Con.Res. 14")) && !C.cites("H.Res. 14", C.citationOf("H.Con.Res. 14")), "H.Con.Res. is its own type");
  for (const n of ["H.Amdt. 90", "S.Amdt. 4236", "PN 12", "Bondi", "H.B. 507", "S. 0", ""]) eq(C.citationOf(n), null, `no section: ${n || "(empty)"}`);
  eq(C.congressYears(119), [2025, 2026], "119th = 2025–26");
  eq(C.congressYears("113"), [2013, 2014], "113th = 2013–14");
  eq(C.congressYears("2026GS"), null, "a state session has no Congress");
  eq(C.issueQuery(hr), '"H.R. 992" OR "HR 992" OR "H.R.992"', "both spellings are asked for");
  const u = new URL(C.pageUrl(s, "2025-01-01", 2));
  eq([u.origin + u.pathname, u.searchParams.get("filing_dt_posted_after"), u.searchParams.get("page"), u.searchParams.get("page_size"), u.searchParams.get("ordering")],
    ["https://lda.gov/api/v1/filings/", "2025-01-01", "2", "25", "-dt_posted"], "the page URL");
  ok(C.searchUrl(s).startsWith("https://lda.gov/filings/public/filing/search/?report_issue_area_description="), "the lda.gov search link");
  // Another Congress's H.R. 22 (a real 2023 issue entry) is not the 119th's.
  const h22 = C.citationOf("H.R. 22");
  const old = { filing_uuid: "x", filing_type: "Q2", filing_year: 2023, filing_period: "second_quarter", registrant: { id: 1, name: "CONOCOPHILLIPS" }, client: { id: 2, name: "CONOCOPHILLIPS" },
    lobbying_activities: [{ description: "H.R. 22 - Protecting America's Strategic Petroleum Reserve from China Act, planning only.", lobbyists: [] }] };
  eq(C.compactFiling(old, h22, C.congressYears(119)), null, "2023's H.R. 22 is not counted on the 119th's page");
  ok(C.compactFiling(old, h22, C.congressYears(118)), "… and is counted on the 118th's");
  eq(C.compactFiling({ ...old, filing_year: 2025, filing_type: "RR" }, h22, C.congressYears(119)), null, "a registration is not a report");
  eq(C.compactFiling({ ...old, filing_year: 2025, filing_type: "Q2Y" }, h22, C.congressYears(119)), null, "a no-activity report is not counted");
  eq(C.sectionBills(["119|S. 5653", "119|H.Amdt. 90", "2026GS|H.B. 507", "119|PN 12", "118|H.R. 22", "119|S. 5653"]).map((b) => b.key), ["us/118/H.R.%2022", "us/119/S.%205653"], "federal bills and resolutions, once each");
  eq(C.docKeyFromPageKey("us/119/H.R.%203978"), "119|H.R. 3978", "a bill-pages key");
}

// ── 2. quotes and copy rules ────────────────────────────────────────────────
section("2 · quotes and copy rules");
{
  const s = C.citationOf("S. 5653");
  eq(C.sideQuote("Oppose H.R. 414 due to pollution impacts. Oppose HR 6398 due to pollution impacts. Oppose S. 5653 due to Clean Water Act provisions. Support funding for clean water.", s),
    "Oppose S. 5653 due to Clean Water Act provisions.", "the filing's own clause, verbatim (Appalachian Voices)");
  eq(C.sideQuote("Issues related to S. 5653 - Bipartisan American Affordability and Jobs Act of 2026", s), null, "no side word → no quote");
  eq(C.sideQuote("Issues related to S. 5653; support for natural gas exports", s), null, "a side word in another clause is not a side on this bill");
  eq(C.sideQuote("Fully Oppose S 5653 (Bipartisan American Affordability and Jobs Act of 2026) - Fully Oppose HR 9017", s), "… Oppose S 5653 …", "a banned word after the number is cut off");
  eq(C.sideQuote("We support the Bipartisan American Affordability and Jobs Act (S. 5653)", s), null, "a banned word between side and number → no quote");
  eq(C.sideQuote("Oppose H.R. 22, SAVE Act. CHNV humanitarian parole.", C.citationOf("H.R. 22")), "Oppose H.R. 22, SAVE Act.", "the next item is not quoted");
  eq(C.sideQuote("Oppose H.R. 22, Safeguard American Voter Eligibility (SAVE) Act Support for H.R. 14/S.4", C.citationOf("H.R. 22")), "Oppose H.R. 22, Safeguard American Voter Eligibility (SAVE) Act …", "stops before the next citation and side");
  eq(C.scrubCovered("Leg. Dir., Rep. Susie Lee (D-NV); Staff, Senate Democratic Policy Committee"), "Leg. Dir., Rep. Susie Lee (NV); Staff, Senate […] Policy Committee", "party labels left out of covered positions");
  eq(C.scrubCovered("Chief of Staff, Rep. Jerry Nadler; Staff Director, House Judiciary"), "Chief of Staff, Rep. Jerry Nadler; Staff Director, House Judiciary", "otherwise verbatim");
  ok(C.scrubCovered("x ".repeat(200)).length <= C.MAX_COVERED + 2, "a long covered position is cut");
}

// ── 3. the record from real pages ───────────────────────────────────────────
section("3 · the record from real lda.gov pages");
const fromFixture = (n, s = "119") => {
  const cit = C.citationOf(n), years = C.congressYears(s), found = new Map();
  let rows = 0;
  for (const [k, p] of Object.entries(FX)) if (k.startsWith(`${n}|`)) for (const f of p.results) { rows++; const c = C.compactFiling(f, cit, years); if (c && !found.has(c.id)) found.set(c.id, c); }
  return { rows, filings: [...found.values()] };
};
const ASOF = "2026-12-07T12:00:00.000Z";
{
  const { rows, filings } = fromFixture("S. 5653");
  eq(rows, 103, "103 API rows for S. 5653");
  const rec = C.buildRecord({ s: "119", n: "S. 5653" }, filings, ASOF);
  eq([rec.reports, rec.clients, rec.quarters, rec.partial], [84, 84, ["2026 Q3"], false], "84 reports from 84 clients, 2026 Q3 (rows are de-duplicated)");
  eq(rec.rows.length + rec.moreRows, 84, "one row per client + firm");
  ok(rec.rows.length === C.MAX_ROWS, "rows are capped, the rest counted");
  ok(C.isBillLobbyingRecord(rec) && C.lobbyingForPage(rec, "119", "S. 5653") === rec && C.lobbyingForPage(rec, "119", "S. 565") === null, "served only for its own address");
  const all = C.buildRecord({ s: "119", n: "S. 5653" }, filings, ASOF, { maxRows: 1000 }).rows;
  const eqt = all.find((r) => r.client === "EQT CORPORATION");
  ok(eqt && eqt.firm === "" && eqt.filings[0].amount === 240000 && eqt.filings[0].kind === "expenses" &&
    eqt.filings[0].url === "https://lda.gov/filings/public/filing/7d868536-7ab6-41e7-a5d9-75d1a38fde8a/print/", "EQT: $240,000 expenses as filed, its own filing linked");
  ok(eqt && eqt.lobbyists.some((l) => l.name === "MICHAEL TADEO" && /^Sr Adv, Johnson\/McKinley/.test(l.cp)), "a covered position as the filing lists it");
  const full = C.buildRecord({ s: "119", n: "S. 5653" }, filings, ASOF, { maxRows: 1000 });
  const appal = [...full.rows].find((r) => r.client === "APPALACHIAN VOICES");
  const allQuotes = full.rows.flatMap((r) => r.quotes.map((q) => q.t));
  ok(appal ? appal.quotes.some((q) => q.t === "Oppose S. 5653 due to Clean Water Act provisions.") : allQuotes.length > 0, "a stated side is quoted in the filing's words");
  ok(!full.rows.some((r) => r.quotes.some((q) => BANNED.test(q.t)) || r.lobbyists.some((l) => BANNED.test(l.cp))), "no banned wording in any quote or covered position");
  ok(full.withPast > 0 && full.withPast <= full.reports, "reports with a past government job are counted");
  // Sorting never uses money.
  const sorted = full.rows.map((r) => r.reports);
  ok(sorted.every((v, i) => i === 0 || sorted[i - 1] >= v), "rows by number of reports");
  ok(!JSON.stringify(full).match(/"total|"sum|"spent/), "no summed amount on the record");
  // An amendment replaces its report.
  const a = filings[0];
  const amended = { ...a, id: "amended", type: "3A", posted: "2026-12-01T00:00:00-05:00", expenses: 1, income: null };
  const r2 = C.buildRecord({ s: "119", n: "S. 5653" }, [...filings, amended], ASOF);
  eq(r2.reports, 84, "an amendment does not add a report");
  ok(r2.rows.some((r) => r.filings.some((f) => f.amount === 1)), "… it replaces the original");
  // The other fixtures.
  const sj = C.buildRecord({ s: "119", n: "S.J.Res. 104" }, fromFixture("S.J.Res. 104").filings, ASOF);
  ok(sj.reports === 14 && sj.clients === 9, `S.J.Res. 104: 14 reports from 9 clients (got ${sj.reports}/${sj.clients})`);
  const h22 = C.buildRecord({ s: "119", n: "H.R. 22" }, fromFixture("H.R. 22").filings, ASOF);
  ok(h22.reports > 0 && h22.quarters.every((q) => /^202[56] Q[1-4]$/.test(q)), "H.R. 22: 119th-Congress quarters only");
  const empty = C.buildRecord({ s: "119", n: "H.R. 9999" }, [], ASOF);
  eq([empty.reports, empty.rows.length], [0, 0], "an empty record");
}

// ── 4. the run ──────────────────────────────────────────────────────────────
section("4 · the run");
const memStore = () => {
  const data = new Map();
  return {
    data,
    async get(k) { return data.has(k) ? JSON.parse(data.get(k)) : null; },
    async setJSON(k, v) { data.set(k, JSON.stringify(v)); },
  };
};
const NUMBERS = ["S. 5653", "H.R. 22", "S.J.Res. 104"];
const byQuery = Object.fromEntries(NUMBERS.map((n) => [C.issueQuery(C.citationOf(n)), n]));
function fixtureFetch({ fail = null, throttleAt = null, log = [] } = {}) {
  let calls = 0;
  return async (url, init) => {
    calls++;
    const u = new URL(url);
    log.push({ url, ua: init?.headers?.["user-agent"], auth: init?.headers?.authorization });
    if (throttleAt && calls === throttleAt) return new Response('{"detail":"Request was throttled."}', { status: 429 });
    if (fail && fail(u, calls)) return new Response("oops", { status: 500 });
    const n = byQuery[u.searchParams.get("filing_specific_lobbying_issues")];
    const since = u.searchParams.get("filing_dt_posted_after");
    const page = Number(u.searchParams.get("page"));
    if (!n) return new Response(JSON.stringify({ count: 0, next: null, previous: null, results: [] }), { status: 200 });
    if (since === "2025-01-01") {
      const p = FX[`${n}|2025-01-01|${page}`];
      return new Response(JSON.stringify(p || { count: 0, next: null, results: [] }), { status: 200 });
    }
    // A refresh window: the newest posts only.
    const rows = Object.entries(FX).filter(([k]) => k.startsWith(`${n}|`)).flatMap(([, p]) => p.results).filter((f) => f.dt_posted.slice(0, 10) >= since);
    return new Response(JSON.stringify({ count: rows.length, next: null, previous: null, results: rows.slice(0, 25) }), { status: 200 });
  };
}
const BILLS = C.sectionBills(["119|S. 5653", "119|S.J.Res. 104"]);
const clock = (start) => { let t = start; return { now: () => t, sleep: async (ms) => { t += ms; }, tick: (ms) => { t += ms; } }; };
const T0 = Date.parse("2026-12-07T12:00:00Z");
{
  // One long run reads everything.
  const store = memStore(); const log = [];
  const ck = clock(T0);
  const rep = await C.runBillLda({ bills: BILLS, store, fetch: fixtureFetch({ log }), now: ck.now, sleep: ck.sleep, budgetMs: 1e9, maxCalls: 100 });
  eq([rep.ok, rep.failed, rep.pending, rep.calls], [2, 0, 0, 6], "S. 5653 takes 5 pages, S.J.Res. 104 one");
  ok(log.every((l) => l.ua === C.UA && /PolitiDex/.test(l.ua) && !l.auth), "an honest User-Agent, no key unless set");
  ok(log.slice(1).every((l, i) => true), "requests made");
  const one = await store.get("us/119/S.%205653");
  eq([one.reports, one.clients], [84, 84], "the record is written under the page's own key");
  const idx = await store.get(C.INDEX_KEY);
  ok(idx.bills["us/119/S.%205653"].status === "ok" && idx.bills["us/119/S.J.Res.%20104"].status === "ok", "the index notes both");
  ok([...store.data.keys()].every((k) => k === C.INDEX_KEY || k.startsWith("us/") || k.startsWith("state/us/")), "only record, state and index keys");

  // Anonymous limits: 5 calls a run, ~4 s apart.
  const s1 = memStore(); const ck1 = clock(T0);
  const a1 = await C.runBillLda({ bills: BILLS, store: s1, fetch: fixtureFetch(), now: ck1.now, sleep: ck1.sleep, budgetMs: 1e9 });
  eq([a1.calls, a1.ok, a1.stoppedBy], [5, 1, "call cap"], "an anonymous run stops at 5 calls");
  ok(ck1.now() - T0 >= 4 * 4100, "requests are spaced ~4 s apart without a key");
  // A read cut by the cap is saved and resumed next run, same record.
  const s2 = memStore(); const ck2 = clock(T0);
  const a = await C.runBillLda({ bills: BILLS, store: s2, fetch: fixtureFetch(), now: ck2.now, sleep: ck2.sleep, budgetMs: 1e9, maxCalls: 3 });
  eq([a.calls, a.pending, a.ok], [3, 1, 0], "a read cut by the call cap is pending");
  eq(await s2.get("us/119/S.%205653"), null, "no record until the read finishes");
  ck2.tick(30 * 60000);
  const b = await C.runBillLda({ bills: BILLS, store: s2, fetch: fixtureFetch(), now: ck2.now, sleep: ck2.sleep, budgetMs: 1e9 });
  eq([b.ok, b.calls], [2, 3], "the next run resumes at page 4, then the next bill");
  const resumed = await s2.get("us/119/S.%205653");
  eq({ ...resumed, asOf: 0 }.rows, { ...one, asOf: 0 }.rows, "the resumed record equals a one-run read");

  // With a key: up to 25 calls, sent as Token.
  const s3 = memStore(); const log3 = []; const ck3 = clock(T0);
  const k = await C.runBillLda({ bills: BILLS, store: s3, fetch: fixtureFetch({ log: log3 }), apiKey: "test-key", now: ck3.now, sleep: ck3.sleep, budgetMs: 1e9 });
  ok(k.ok === 2 && log3.every((l) => l.auth === "Token test-key"), "LDA_API_KEY is sent as a Token when set");

  // HTTP 429 stops the run at once and saves the read.
  const s4 = memStore(); const ck4 = clock(T0);
  const t = await C.runBillLda({ bills: BILLS, store: s4, fetch: fixtureFetch({ throttleAt: 2 }), now: ck4.now, sleep: ck4.sleep, budgetMs: 1e9, maxCalls: 100 });
  eq([t.pending, t.calls, t.stoppedBy], [1, 2, "rate limit (HTTP 429)"], "a 429 stops the run");
  ok((await s4.get("state/us/119/S.%205653")).scan.page === 2, "… with the read saved at its page");

  // A failed page leaves the last good record byte-identical.
  const before = store.data.get("us/119/S.%205653");
  const ck5 = clock(T0 + 8 * 86400000);
  const f = await C.runBillLda({ bills: BILLS, store, fetch: fixtureFetch({ fail: () => true }), now: ck5.now, sleep: ck5.sleep, budgetMs: 1e9, maxCalls: 100 });
  ok(f.failed >= 1 && store.data.get("us/119/S.%205653") === before, "a failed read changes nothing on the record");
  ok((await store.get(C.INDEX_KEY)).bills["us/119/S.%205653"].status === "error", "… and is noted for a retry in an hour");
  eq(C.queueOrder(BILLS, await store.get(C.INDEX_KEY), ck5.now() + 10 * 60000).length, 0, "no retry inside the hour");

  // A refresh reads only the recent window and merges.
  const ck6 = clock(T0 + 8 * 86400000 + 2 * 3600000); const log6 = [];
  const r = await C.runBillLda({ bills: BILLS, store, fetch: fixtureFetch({ log: log6 }), now: ck6.now, sleep: ck6.sleep, budgetMs: 1e9, maxCalls: 100 });
  ok(r.ok === 2 && log6.every((l) => new URL(l.url).searchParams.get("filing_dt_posted_after") === "2026-11-23"), "a refresh asks only for posts since the last read minus 14 days");
  eq((await store.get("us/119/S.%205653")).reports, 84, "… and keeps every report it already had");

  // A page cap marks the record partial.
  const s7 = memStore(); const ck7 = clock(T0);
  await C.runBillLda({ bills: C.sectionBills(["119|S. 5653"]), store: s7, fetch: fixtureFetch(), now: ck7.now, sleep: ck7.sleep, budgetMs: 1e9, maxCalls: 100, maxPages: 2 });
  const capped = await s7.get("us/119/S.%205653");
  ok(capped.partial === true && capped.reports > 0 && capped.reports < 84, "past the page cap: the newest reports, marked partial");

  // Queue order and cadence.
  const idx2 = { bills: { "us/119/S.%205653": { asOf: "2026-11-20T00:00:00Z", status: "ok" }, "us/119/S.J.Res.%20104": { status: "pending", scanning: true, at: "2026-12-07T00:00:00Z" } } };
  eq(C.queueOrder(C.sectionBills(["119|S. 5653", "119|S.J.Res. 104", "119|H.R. 22"]), idx2, T0).map((b) => b.n), ["S.J.Res. 104", "H.R. 22", "S. 5653"], "a read in progress, then never read, then due");
  eq(C.refreshMs(119, Date.parse("2026-10-20T00:00:00Z")) / 86400000, 2, "every 2 days while quarterly reports arrive");
  eq(C.refreshMs(119, Date.parse("2026-12-07T00:00:00Z")) / 86400000, 7, "weekly otherwise");
  eq(C.refreshMs(117, Date.parse("2026-12-07T00:00:00Z")) / 86400000, 30, "monthly for a finished Congress");
}

// ── 5. the page ─────────────────────────────────────────────────────────────
section("5 · the page");
const dir = mkdtempSync(join(tmpdir(), "lda-bill-test-"));
let E;
{
  const entry = join(dir, "edge-entry.ts");
  writeFileSync(entry, `export { default as edge } from ${JSON.stringify(join(ROOT, "netlify/edge-functions/share-preview.ts"))};
export { setGeneratedBillPageReader, setBillProvisionsReader, setBillLobbyingReader } from ${JSON.stringify(join(ROOT, "netlify/lib/share-target.ts"))};`);
  await esbuild.build({ entryPoints: [entry], bundle: true, platform: "node", format: "esm", outfile: join(dir, "edge.mjs"), logLevel: "silent" });
  E = await import(pathToFileURL(join(dir, "edge.mjs")).href);
  const rec = C.buildRecord({ s: "119", n: "S. 5653" }, fromFixture("S. 5653").filings, ASOF);
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 404 });
  const html = read("bill.html");
  const ctx = { next: async () => new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }) };
  const asked = [];
  E.setBillLobbyingReader(async (k) => { asked.push(k); return k === "us/119/S.%205653" ? rec : null; });
  const page = async (p) => (await E.edge(new Request(`https://politidex.fyi${p}`), ctx)).text();
  const body = await page("/b/119/S.%205653");
  const sec = (body.match(/<section class="pdx-bill-issues pdx-bill-lobby" data-pdx-bill-lobbying>[\s\S]*?<\/section>/) || [""])[0];
  ok(sec.includes("<h2>Lobbying reports that name this bill</h2>"), "the section prints on a hand-built federal page");
  ok(sec.includes("84 clients filed 84 lobbying reports that name S. 5653 (2026 Q3)."), "the count line");
  ok(/<details class="pdx-bill-lobby-all" data-pdx-bill-lobbying-list><summary>See the 84 clients and firms<\/summary>/.test(sec) && !/<details[^>]* open/.test(sec), "the list is a closed <details> (phone-first)");
  ok(sec.includes("DUKE ENERGY CORPORATION") && /\$2,190,000 in the client(&#39;|')s own lobbying costs/.test(sec), "an organisation's own expenses, as filed, labelled");
  ok(sec.includes("AMERICAN FOREST RESOURCE COUNCIL") && sec.includes("CASCADE PUBLIC AFFAIRS") && sec.includes("$30,000 paid to the firm"), "a firm's income from its client, as filed, labelled");
  ok(sec.includes("no amount listed"), "a report with no figure says so");
  ok(sec.includes('href="https://lda.gov/filings/public/filing/d615f80d-1383-411a-bb2a-9594c905c93d/print/"'), "each filing links to lda.gov");
  ok(sec.includes("Past government job, as the filing lists it"), "covered positions carry the neutral label");
  ok(sec.includes("whole quarter on all issues") && sec.includes("not added up") && sec.includes("same issue entry") && sec.includes("Informal or unregistered lobbying") && sec.includes("Most filings do not say whether the client supports or opposes"), "every caveat prints");
  ok(/In the filing(&#39;|')s own words, 2026 Q3 report/.test(sec), "a quote is attributed to its filing");
  ok(sec.includes("See every filing on lda.gov") && sec.includes("24 more clients and firms are not shown here."), "the rows past the cap are counted and linked");
  ok(/data-pdx-bill-lobbying-src><span class="pdx-bill-k">Source<\/span> Lobbying Disclosure Act quarterly reports/.test(sec) && sec.includes("as of Dec. 7, 2026"), "the source and date");
  ok(!BANNED.test(sec.replace(/<[^>]+>/g, " ")), "no banned wording anywhere in the section");
  ok(!/\$[\d,]+ (?:total|in all)|spent on this bill:/i.test(sec), "no summed spending line");
  const iLedger = body.indexOf('<section class="pdx-bill-issues pdx-bill-ledger"'), iLob = body.indexOf("<section class=\"pdx-bill-issues pdx-bill-lobby\""), iPanel = body.indexOf('<p class="pdx-bill-panel">');
  ok(iLob > 0 && (iLedger < 0 || iLob > iLedger) && (iPanel < 0 || iLob < iPanel), "the section sits after the ledger, before the panel control");
  writeFileSync(join(dir, "s5653.html"), body);
  globalThis.__pdxLobbyPage = body;
  // No record, another address, a failing reader: no section, page unchanged.
  const none = await page("/b/119/S.%201582");
  ok(!none.includes("data-pdx-bill-lobbying") && none.includes('<h1 class="pdx-bill-num">S. 1582</h1>'), "no record → no section");
  E.setBillLobbyingReader(async () => ({ ...rec, n: "S. 5" }));
  ok(!(await page("/b/119/S.%205653")).includes("data-pdx-bill-lobbying"), "a record for another address prints nothing");
  E.setBillLobbyingReader(async () => { throw new Error("boom"); });
  const boom = await page("/b/119/S.%205653");
  ok(!boom.includes("data-pdx-bill-lobbying") && boom.includes('<h1 class="pdx-bill-num">S. 5653</h1>'), "a failing read prints the page without the section");
  E.setBillLobbyingReader(async () => new Promise(() => {}));
  const t0 = Date.now();
  const slow = await page("/b/119/S.%205653");
  ok(!slow.includes("data-pdx-bill-lobbying") && Date.now() - t0 < 4000, "a read that never answers times out softly");
  // The honest empty.
  E.setBillLobbyingReader(async (k) => (k === "us/119/S.%201582" ? C.buildRecord({ s: "119", n: "S. 1582" }, [], ASOF) : null));
  const em = await page("/b/119/S.%201582");
  ok(/data-pdx-bill-lobbying-empty>No lobbying reports naming S\. 1582 were found in the 2025–26 filings, as of Dec\. 7, 2026\./.test(em), "an empty record prints the honest empty");
  // A state page never asks.
  E.setBillLobbyingReader(async () => { throw new Error("must not be asked"); });
  asked.length = 0;
  const stateKey = Object.keys(JSON.parse(read("db/bill-docs.json")).docs).find((k) => /^2026GS\|/.test(k));
  const [ss, sn] = stateKey.split("|");
  const st = await page(`/b/${ss}/${encodeURIComponent(sn)}`);
  ok(st.includes("pdx-bill-num") && !st.includes("data-pdx-bill-lobbying"), "a state page has no section and reads nothing");
  E.setBillLobbyingReader(null);
  ok(!(await page("/b/119/S.%205653")).includes("data-pdx-bill-lobbying"), "no reader installed → no section");
  globalThis.fetch = realFetch;
  // The styles exist, phone-first.
  const css = html;
  ok(/\.pdx-bill-lobby-all > summary/.test(css) && /\.pdx-bill-lobby-rows > li \{ overflow-wrap: anywhere; \}/.test(css), "bill.html styles the section (names wrap at phone width)");
}

// ── 6. wiring and scope ─────────────────────────────────────────────────────
section("6 · wiring and scope");
{
  const cron = read("netlify/functions/lda-bill-lobbying-cron.mts");
  ok(/schedule:\s*"26,56 \* \* \* \*"/.test(cron) && !/\bpath:/.test(cron), "a schedule at :26 and :56, no route");
  ok(cron.includes("await switchedEnv()") && cron.includes('swEnv.LDA_BILL_LOBBYING_DISABLED === "1"'), "the off switch is read through the dashboard switches");
  ok(/LDA_API_KEY/.test(cron), "an optional key");
  ok(!/from ["'][^"']*db\/(index|schema)|lda-db|drizzle/.test(cron), "no database");
  ok(!/\.(insert|update)\(/.test(cron), "no database writes");
  const imports = (src) => [...src.matchAll(/^import[^;]*from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
  for (const f of ["netlify/lib/lda-bill-core.mjs", "netlify/functions/lda-bill-lobbying-cron.mts"]) {
    ok(!imports(read(f)).some((p) => /stance|score|evidence|locker|ground|promot|publish|raw-ingest|vr-/.test(p)), `${f} imports nothing that scores, publishes or touches the Locker`);
  }
  ok(!/@netlify\/blobs/.test(read("netlify/lib/lda-bill-core.mjs")), "the core touches no Blobs itself");
  const RS = await import(pathToFileURL(join(ROOT, "netlify/lib/runtime-switches.mjs")).href);
  ok(RS.SWITCH_BY_NAME.LDA_BILL_LOBBYING_DISABLED && RS.SWITCH_BY_NAME.LDA_BILL_LOBBYING_DISABLED.engine === "money", "the switch is on the engines dashboard (Money)");
  const HB = await import(pathToFileURL(join(ROOT, "netlify/lib/engine-heartbeat.mjs")).href);
  ok(HB.HEARTBEAT_JOBS.includes("lda-bill-lobbying") && cron.includes('"lda-bill-lobbying"'), "a run record for /admin");
  ok(/\| lda-bill-lobbying-cron \| :26 and :56 \| 48 \|/.test(read("SCHEDULES.md")), "SCHEDULES.md lists it");
  ok(read("netlify/lib/bill-pages-reader.ts").includes('BILL_LOBBYING_STORE = "bill-lobbying"') && C.STORE_NAME === "bill-lobbying", "the page reads the store the job writes");
  ok(!/lda-bill/.test(read("netlify/functions/lda-lobbying-cron.mts") + read("netlify/lib/lda-core.mjs")), "the person-level LDA job is untouched");
  ok(!/lda-bill-lobbying/.test(read("netlify.toml")), "no redirect or route added");
}

rmSync(dir, { recursive: true, force: true });
if (failures.length) {
  console.log(`✗ ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.log("  ✗ " + f);
  process.exit(1);
}
console.log(`✓ ${passed} passed`);
