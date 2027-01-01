#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-ptr-trades.mjs — the scheduled STOCK Act trades job and the
// "Trades in office" glance line it feeds
// ─────────────────────────────────────────────────────────────────────────────
//   1. PARSERS. Real House PTR PDFs (one with a row cut by a page break) and
//      real Senate eFD PTR pages read cell by cell; ranges kept as printed.
//   2. THE RUN. runPtr() against the real House Clerk index rows and the real
//      eFD search pages (scripts/fixtures/ptr) writes the records the hand
//      check found: Kennedy (BRK.B buy), Jordan (CBSI sell, spouse), Curtis
//      (25 bond trades, 20 stored), Lee (none), and lists a scanned paper PTR
//      as unread. One OK / FAIL line per person and a summary.
//   3. CACHE. A second run reads no filing twice.
//   4. FAILURES WRITE NOTHING. A House index, Senate session or filing outage
//      leaves each affected person's last good record byte-identical.
//   5. BUDGET. Filings left unread are PENDING; no partial record is written.
//   6. GLANCE. The job's records drive the same line wording as the
//      hand-checked table; once checked, no "not yet checked" note; the other
//      lines and the chip are unchanged.
//   7. WIRING. Every-2-hours schedule, no route; person-coverage serves `trades` on
//      the routes it already had; the roster file is current.
//
//   node scripts/test-ptr-trades.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import {
  runPtr, summaryLine, buildRecord, parseHousePtr, parseSenatePtr, parseHouseIndex, unzip, amountText,
  matchHouse, isTradesRecord, servedTrades, SINCE, STORE_MAX, CLERK, EFD,
} from "../netlify/lib/ptr-core.mjs";
import { pdfItems } from "../netlify/lib/ptr-pdf.mjs";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const FX = (f) => readFileSync(join(ROOT, "scripts/fixtures/ptr", f));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  ✗ " + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n      got  ${JSON.stringify(a)}\n      want ${JSON.stringify(b)}`);
const section = (t) => console.log("── " + t);

const CURTIS_NEW = "96d0794e-fb53-495f-9137-fff88d0885e6";
const CURTIS_OLD = "000e724b-fb9a-4922-9011-ca8925a047f3";
const ROSTER_ALL = JSON.parse(R("db/person-ptr-roster.json")).people;
const ROSTER = Object.fromEntries(["kennedy", "jim_jordan", "tom_cole", "curtis", "lee"].map((p) => [p, ROSTER_ALL[p]]));

// ── A canned network: the real responses, routed by URL ─────────────────────
function fakeNet({ down = {} } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    const method = (init.method || "GET").toUpperCase();
    calls.push(`${method} ${url}`);
    for (const [pat, status] of Object.entries(down)) if (url.includes(pat)) return new Response("down", { status });
    const m = /financial-pdfs\/(\d{4})FD\.zip$/.exec(url);
    if (m) return new Response(FX(`${m[1]}FD.zip`), { status: 200 });
    const p = /ptr-pdfs\/\d{4}\/(\d+)\.pdf$/.exec(url);
    if (p) {
      try { return new Response(FX(`${p[1]}.pdf`), { status: 200 }); } catch (e) { return new Response("nf", { status: 404 }); }
    }
    if (url === `${EFD}/search/home/` && method === "GET")
      return new Response(FX("efd-home.html"), { status: 200, headers: { "set-cookie": "csrftoken=FIXTURE-CSRF; Path=/" } });
    if (url === `${EFD}/search/home/` && method === "POST") {
      ok(/prohibition_agreement=1/.test(String(init.body)) && /csrftoken=FIXTURE-CSRF/.test(init.headers.cookie), "eFD: the agreement posts the form token with the session cookie");
      return new Response(null, { status: 302, headers: { location: "/search/", "set-cookie": "sessionid=FIXTURE-SESSION; Path=/" } });
    }
    if (url === `${EFD}/search/report/data/`) {
      const b = new URLSearchParams(String(init.body));
      ok(b.get("report_types") === "[11]" && b.get("submitted_start_date") === "01/01/2025 00:00:00" && /sessionid=FIXTURE-SESSION/.test(init.headers.cookie),
        "eFD search: PTRs only, since the window opens, inside the agreed session");
      return new Response(FX(`efd-search-${b.get("start")}.json`), { status: 200, headers: { "content-type": "application/json" } });
    }
    const v = /\/search\/view\/ptr\/([0-9a-f-]+)\/$/.exec(url);
    if (v) { try { return new Response(FX(`efd-ptr-${v[1]}.html`), { status: 200 }); } catch (e) { return new Response("nf", { status: 404 }); } }
    return new Response("unexpected " + url, { status: 599 });
  };
  return { fetch, calls };
}
function memRepo() {
  const filings = new Map(), records = new Map(), attempts = [];
  return {
    filings, records, attempts,
    async getFilings(keys) { return new Map(keys.filter((k) => filings.has(k)).map((k) => [k, JSON.parse(JSON.stringify(filings.get(k)))])); },
    async saveFiling(f) { filings.set(f.key, JSON.parse(JSON.stringify(f))); },
    async saveRecord(pid, rec) { records.set(pid, JSON.parse(JSON.stringify(rec))); },
    async saveAttempt(pid, status, error) { attempts.push({ pid, status, error }); },
  };
}
const NOW = Date.parse("2026-11-30T12:00:00Z");
async function run(repo, net, extra = {}) {
  const log = [];
  const report = await runPtr({ roster: ROSTER, fetch: net.fetch, repo, pdfItems, log: (l) => log.push(l), now: () => NOW, years: [2025, 2026], ...extra });
  return { report, log };
}

// ── 1. parsers ──────────────────────────────────────────────────────────────
section("1. parsers");
eq([amountText("$1,001 - $15,000"), amountText("$50,001 -\n$100,000"), amountText("Over $50,000,000"), amountText("$2,761.57"), amountText("$15,001 -"), amountText("")],
  ["$1,001–$15,000", "$50,001–$100,000", "Over $50,000,000", "$2,761.57", "", ""], "amounts: ranges as printed, exact figures as printed, a cut-off range is not an amount");
const idx = parseHouseIndex(unzip(FX("2025FD.zip"))["2025FD.txt"].toString("utf8"));
ok(idx.length && idx.every((r) => /^\d+$/.test(r.id)), "House index: only PTR rows (FilingType P)");
eq(idx.find((r) => r.last === "Kennedy"), { last: "Kennedy", first: "Mike", seat: "UT03", year: "2025", filed: "2025-06-20", id: "20030542" }, "House index: Kennedy's PTR row");
const hm = matchHouse([...idx, { last: "Merrill", first: "Steven", seat: "UT03", year: "2025", filed: "2025-12-02", id: "99" }], ROSTER);
eq((hm.get("kennedy") || []).map((r) => r.id), ["20030542"], "House match: seat + last name; another filer in the seat is not Kennedy");
const brk = parseHousePtr(await pdfItems(new Uint8Array(FX("20030542.pdf"))), { url: "U", filed: "F" });
eq(brk, [{ ticker: "BRK.B", asset: "Berkshire Hathaway Inc. New Common Stock", type: "buy", amount: "$1,001–$15,000", date: "2025-05-09", filed: "F", owner: "", url: "U" }], "House PDF: Kennedy's one row");
const pb = parseHousePtr(await pdfItems(new Uint8Array(FX("20030826.pdf"))), { url: "U", filed: "F" });
eq(pb.length, 20, "House PDF: every row of a three-page filing");
eq(pb.find((t) => /^Wisconsin/.test(t.asset)), { ticker: "", asset: "Wisconsin ST Go BDS Ser. 2025 A 5.00% Due May 1, 2036", type: "sell", amount: "$15,001–$50,000", date: "2025-07-16", filed: "F", owner: "joint", url: "U" },
  "House PDF: a row cut by a page break is joined, asset and amount");
const cn = parseSenatePtr(FX(`efd-ptr-${CURTIS_NEW}.html`).toString("utf8"), { url: "U", filed: "F" });
eq(cn.length, 25, "Senate page: all 25 rows");
eq(cn[0], { ticker: "", asset: "UBS AG LONDON BRH TRIGGER CONTIN CYN", type: "buy", amount: "$100,001–$250,000", date: "2026-06-02", filed: "F", owner: "joint", url: "U" }, "Senate page: a bond row, the coupon note left off the name");
eq(parseSenatePtr("<html><body>Please agree</body></html>", {}), null, "Senate page without a transaction table: unreadable, not empty");

// ── 2. the run ──────────────────────────────────────────────────────────────
section("2. the run: Kennedy, Jordan, Curtis, Lee");
const repo = memRepo();
const net1 = fakeNet();
const { report: r1, log: log1 } = await run(repo, net1);
const K = repo.records.get("kennedy"), J = repo.records.get("jim_jordan"), C = repo.records.get("curtis"), L = repo.records.get("lee"), TC = repo.records.get("tom_cole");
const AS_OF = "2026-11-30T12:00:00.000Z";
eq(K, { v: 1, pid: "kennedy", chamber: "H", checked: "House Clerk", since: SINCE, asOf: AS_OF, filings: 1, total: 1,
  trades: [{ ticker: "BRK.B", asset: "Berkshire Hathaway Inc. New Common Stock", type: "buy", amount: "$1,001–$15,000", date: "2025-05-09", filed: "2025-06-20", owner: "", url: CLERK + "ptr-pdfs/2025/20030542.pdf" }],
  unread: [] }, "Kennedy: the BRK.B buy, as filed");
eq(J && J.trades, [{ ticker: "CBSI", asset: "Central Bancshares, Inc. New", type: "sell", amount: "$50,001–$100,000", date: "2025-10-27", filed: "2026-01-14", owner: "spouse", url: CLERK + "ptr-pdfs/2026/20033803.pdf" }], "Jordan: the CBSI sell, marked spouse");
eq([C && C.checked, C && C.total, C && C.trades.length, C && C.filings], ["Senate eFD", 25, STORE_MAX, 2], "Curtis: 25 trades in the window from two filings, 20 stored");
const CURL = `${EFD}/search/view/ptr/${CURTIS_NEW}/`;
eq(C && C.trades.slice(0, 5).map((t) => [t.asset, t.type, t.amount, t.date, t.filed, t.owner, t.url]), [
  ["UBS AG LONDON BRH TRIGGER CONTIN CYN", "buy", "$100,001–$250,000", "2026-06-02", "2026-06-30", "joint", CURL],
  ["JPMORGAN CHASE FINL CO CONTIN INT", "buy", "$100,001–$250,000", "2026-06-02", "2026-06-30", "joint", CURL],
  ["CITIGROUP GLBL MKTS HLDG CONTIN EQTY SECS", "buy", "$250,001–$500,000", "2026-06-02", "2026-06-30", "joint", CURL],
  ["WEST CENTRAL IN SCH BLDG AD VALOREM PPTY", "sell", "$1,001–$15,000", "2026-06-02", "2026-06-30", "joint", CURL],
  ["UTAH CNTY UT TRANSN SALES TAX RFDG", "sell", "$1,001–$15,000", "2026-06-02", "2026-06-30", "joint", CURL],
], "Curtis: the five newest match the hand check, row for row");
ok(C && C.trades.every((t) => t.date >= SINCE), "Curtis: the Aug 2025 filing's 2024 trades are outside the window");
eq(L, { v: 1, pid: "lee", chamber: "S", checked: "Senate eFD", since: SINCE, asOf: AS_OF, filings: 0, total: 0, trades: [], unread: [] }, "Lee: checked, no PTR filed since the window opened");
eq(TC && [TC.total, TC.unread], [0, [{ url: CLERK + "ptr-pdfs/2026/9116249.pdf", filed: "2026-07-21", reason: "paper" }]], "Cole: a scanned paper PTR is listed unread with its link, never guessed at");
ok(!net1.calls.some((c) => c.includes("9116249")), "a paper filing is not fetched");
ok([K, J, C, L, TC].every(isTradesRecord), "every record has the served shape");
for (const pid of Object.keys(ROSTER)) ok(log1.some((l) => l.startsWith(`ptr-trades: OK ${pid} — `)), `one OK line for ${pid}`);
eq(log1.find((l) => l.startsWith("ptr-trades: OK curtis")), "ptr-trades: OK curtis — 25 trade(s) since 2025-01-01 from 2 filing(s)", "the OK line says what was found");
eq([r1.checked, r1.ok, r1.failed, r1.pending, r1.trades, r1.filingsRead], [5, 5, 0, 0, 27, 4], "the report counts");
ok(/^ptr-trades: checked 5 · ok 5 · failed 0 · pending 0 · 27 trades on file · 4 filings read this run · \d+ ms$/.test(summaryLine(r1)), `the summary line (${summaryLine(r1)})`);
ok(!JSON.stringify([...repo.records.values()]).match(/"amount":\s*\d/), "no amount is ever a number");

// ── 3. cache ────────────────────────────────────────────────────────────────
section("3. a filing is read once");
const net2 = fakeNet();
const { report: r2 } = await run(repo, net2);
ok(!net2.calls.some((c) => /ptr-pdfs|search\/view\/ptr/.test(c)), "second run: no filing fetched again");
eq([r2.ok, r2.filingsRead], [5, 0], "second run: every person re-checked from the cache");
eq(repo.records.get("curtis").trades, C.trades, "second run: the same trades");

// ── 4. failures write nothing ───────────────────────────────────────────────
section("4. a failed source leaves the last good record untouched");
const snap = () => JSON.stringify([...repo.records.entries()]);
const before = snap();
const { report: r3, log: log3 } = await run(repo, fakeNet({ down: { "/search/home/": 503 } }), { now: () => NOW + 86400000 });
ok(log3.some((l) => /^ptr-trades: FAIL curtis — Senate eFD search unavailable/.test(l)) && log3.some((l) => /^ptr-trades: FAIL lee — /.test(l)), "Senate down: Curtis and Lee FAIL");
eq(JSON.stringify(repo.records.get("curtis")), JSON.stringify(JSON.parse(before).find(([p]) => p === "curtis")[1]), "Senate down: Curtis's 25 trades are byte-identical");
eq(repo.records.get("lee").asOf, AS_OF, "Senate down: Lee's record keeps its date");
eq(repo.records.get("kennedy").asOf, new Date(NOW + 86400000).toISOString(), "Senate down: the House side still refreshes");
eq([r3.failed, r3.ok], [2, 3], "Senate down: counted");
ok(repo.attempts.some((a) => a.pid === "curtis" && a.status === "error"), "Senate down: only the attempt is written");

const before4 = snap();
const { log: log4 } = await run(repo, fakeNet({ down: { "2026FD.zip": 500 } }), { now: () => NOW + 2 * 86400000 });
ok(["kennedy", "jim_jordan", "tom_cole"].every((p) => log4.some((l) => l.startsWith(`ptr-trades: FAIL ${p} — House Clerk index unavailable`))), "House index down: every House member FAILs");
for (const p of ["kennedy", "jim_jordan", "tom_cole"]) eq(JSON.stringify(repo.records.get(p)), JSON.stringify(JSON.parse(before4).find(([x]) => x === p)[1]), `House index down: ${p}'s record untouched`);

// One filing unreachable: only its person fails; nothing partial is written.
repo.filings.delete("H:20033803");
const before5 = snap();
const { log: log5 } = await run(repo, fakeNet({ down: { "20033803.pdf": 502 } }), { now: () => NOW + 3 * 86400000 });
ok(log5.some((l) => /^ptr-trades: FAIL jim_jordan — PTR H:20033803: HTTP 502/.test(l)), "one filing down: Jordan FAILs, naming the filing");
eq(JSON.stringify(repo.records.get("jim_jordan")), JSON.stringify(JSON.parse(before5).find(([p]) => p === "jim_jordan")[1]), "one filing down: Jordan's CBSI trade is still there");
ok(log5.some((l) => l.startsWith("ptr-trades: OK kennedy")), "one filing down: everyone else is OK");
ok(!repo.filings.has("H:20033803"), "a failed filing is not cached");

// A lapsed Senate session (a page with no table) is a failed read, never "no trades".
const repoS = memRepo();
const netS = fakeNet();
const lapsing = async (url, init) => (url.includes(`/view/ptr/${CURTIS_NEW}/`) ? new Response("<html>Please agree</html>", { status: 200 }) : netS.fetch(url, init));
const logS = [];
await runPtr({ roster: ROSTER, fetch: lapsing, repo: repoS, pdfItems, log: (l) => logS.push(l), now: () => NOW, years: [2025, 2026] });
ok(logS.some((l) => /^ptr-trades: FAIL curtis — PTR S:96d0794e.*no transaction table/.test(l)), "lapsed session: Curtis FAILs");
ok(!repoS.records.has("curtis") && !repoS.filings.has(`S:${CURTIS_NEW}`), "lapsed session: no Curtis record, nothing cached");

// ── 5. budget ───────────────────────────────────────────────────────────────
section("5. run budget");
const repoB = memRepo();
let tick = NOW;
const { report: rb, log: logB } = await run(repoB, fakeNet(), { now: () => (tick += 1000), budgetMs: 0 });
ok(logB.some((l) => /^ptr-trades: PENDING curtis — 2 filing\(s\) not read yet/.test(l)) && !repoB.records.has("curtis"), "out of budget: PENDING, no partial record");
ok(repoB.records.has("lee") && repoB.records.get("lee").total === 0, "out of budget: a person with nothing to read is still written");
ok(rb.pending >= 3, "out of budget: counted as pending");

// ── 5b. batched writes, retries and deadlines ──────────────────────────────
section("5b. batched writes, retries, deadlines");
{
  // A repo with the batch methods: every record and attempt goes through them,
  // a handful of statements instead of one per person.
  const repoW = memRepo(); const batches = { rec: 0, att: 0 };
  repoW.saveRecords = async (rows) => { batches.rec++; for (const { pid, record } of rows) repoW.records.set(pid, JSON.parse(JSON.stringify(record))); };
  repoW.saveAttempts = async (rows) => { batches.att++; for (const r of rows) repoW.attempts.push(r); };
  const single = { saveRecord: repoW.saveRecord, saveAttempt: repoW.saveAttempt };
  let singles = 0; repoW.saveRecord = async (...a) => { singles++; return single.saveRecord(...a); }; repoW.saveAttempt = async (...a) => { singles++; return single.saveAttempt(...a); };
  const { report: rw, log: logW } = await run(repoW, fakeNet({ down: { "2026FD.zip": 503 } }));
  ok(batches.rec === 1 && batches.att === 1 && singles === 0, `batch repo: one statement for records, one for attempts (${JSON.stringify(batches)}, ${singles} single)`);
  ok(repoW.records.has("curtis") && repoW.records.has("lee") && !repoW.records.has("kennedy"), "batch repo: Senate records written, failed House people not");
  ok(logW.filter((l) => /^ptr-trades: FAIL /.test(l)).length === 3 && rw.failed === 3 && logW.some((l) => /^ptr-trades: OK curtis — 25 trade\(s\)/.test(l)), "batch repo: the same FAIL / OK lines");
  // A record batch that cannot be written fails its people, nobody is logged OK.
  const repoX = memRepo(); repoX.saveRecords = async () => { throw new Error("db down"); }; repoX.saveAttempts = async () => {};
  const { report: rx, log: logX } = await run(repoX, fakeNet());
  ok(rx.ok === 0 && rx.failed === 5 && logX.every((l) => !/ OK /.test(l)) && logX.some((l) => /^ptr-trades: FAIL lee — record not saved \(db down\)$/.test(l)), "batch write failure: FAIL — record not saved");
  // eFD throttles a page twice: retried, read, Curtis OK.
  const netT = fakeNet(); let throttled = 0;
  const thr = async (url, init) => (url.includes(`/view/ptr/${CURTIS_NEW}/`) && throttled++ < 2 ? new Response("slow down", { status: 403 }) : netT.fetch(url, init));
  const repoT = memRepo(); const logT = [];
  await runPtr({ roster: ROSTER, fetch: thr, repo: repoT, pdfItems, log: (l) => logT.push(l), now: () => NOW, years: [2025, 2026] });
  ok(throttled === 3 && repoT.records.get("curtis") && repoT.records.get("curtis").total === 25, `eFD 403 twice: retried and read (${throttled} tries)`);
  // A House PDF that never answers is cut off by its deadline: the run ends, Kennedy FAILs, the rest are written.
  const netH = fakeNet();
  const hang = async (url, init = {}) => (url.endsWith("20030542.pdf")
    ? new Promise((_, rej) => { ok(!!init.signal, "a filing fetch carries a deadline"); init.signal && init.signal.addEventListener("abort", () => rej(init.signal.reason)); })
    : netH.fetch(url, init));
  // The clock starts 21 s into a 22 s budget: the read starts, its deadline is what is left of the grace.
  const repoH = memRepo(); const logH = []; let first = true;
  const t0 = Date.now();
  const clockH = () => (first ? ((first = false), NOW) : NOW + 21000 + (Date.now() - t0));
  const keep = setInterval(() => {}, 200); // a real fetch's socket keeps Node alive; the fake one does not
  await runPtr({ roster: ROSTER, fetch: hang, repo: repoH, pdfItems, log: (l) => logH.push(l), now: clockH, years: [2025, 2026] });
  clearInterval(keep);
  ok(Date.now() - t0 < 6000 && logH.some((l) => /^ptr-trades: FAIL kennedy — PTR H:20030542: timed out$/.test(l)) && repoH.records.has("lee"), "a hung filing: timed out, the run still writes everyone else");
}

// ── 6. glance ───────────────────────────────────────────────────────────────
section("6. the glance reads the job's records");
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
const hand = Object.fromEntries(["kennedy", "jim_jordan", "curtis", "lee"].map((p) => [p, G.tradesLine(p)]));
const job = Object.fromEntries(["kennedy", "jim_jordan", "curtis", "lee"].map((p) => [p, G.tradesLine(p, servedTrades(repo.records.get(p)))]));
for (const p of ["kennedy", "jim_jordan", "curtis", "lee"]) {
  eq(job[p].text, hand[p].text, `${p}: the job's record reads the same as the hand check`);
  ok(/^STOCK Act periodic transaction reports, as of /.test(job[p].meta) && !/not yet checked/.test(job[p].meta), `${p}: source line, no "not yet checked" (${job[p].meta})`);
}
eq(job.kennedy.text, "BRK.B buy $1,001–$15,000", "Kennedy's line");
eq(job.jim_jordan.text, "CBSI sell $50,001–$100,000 (spouse)", "Jordan's line");
ok(/5 most recent of 25 since Jan 1, 2025/.test(job.curtis.meta) && job.curtis.href === CURL, "Curtis: capped at five of 25, linked to the filing");
eq(job.lee.text, "No STOCK Act transactions found", "Lee: the empty state");
ok(/^STOCK Act periodic transaction reports, as of [A-Z][a-z]{2} \d+, 2026 · Senate eFD filings checked, none since Jan 1, 2025$/.test(job.lee.meta), `Lee: checked, none (${job.lee.meta})`);
const cole = G.tradesLine("tom_cole", servedTrades(repo.records.get("tom_cole")));
eq(cole.text, "No STOCK Act transactions found", "Cole: no readable trade, the same empty-state words");
ok(/House Clerk filings checked, none since Jan 1, 2025 · 1 paper or unreadable filing not transcribed$/.test(cole.meta) && /9116249\.pdf$/.test(cole.href), "Cole: the source line says a paper filing was not transcribed, and links it");
eq(G.tradesLine("nobody", null).meta, "STOCK Act periodic transaction reports · not yet checked for this person; missing data on our side, not a finding of zero", "unchecked: the note stays");
ok(!G.isTradesRecord({ v: 1, pid: "x", trades: "no" }), "a malformed record is ignored");
// Through the response: _setKnown with `trades`; nothing else moves.
const G2 = glance();
G2._setKnown("curtis", null, null, repo.records.get("curtis"));
const withRec = G2.lines("curtis", null, {}), without = glance().lines("curtis", null, {});
eq(withRec.find((l) => l.key === "trades").text, job.curtis.text, "the line reads the record served with the response");
eq(withRec.filter((l) => l.key !== "trades"), without.filter((l) => l.key !== "trades"), "the other eight lines are unchanged");
eq(G2.chipHtml("curtis", null), glance().chipHtml("curtis", null), "the chip is unchanged");

// ── 7. wiring ───────────────────────────────────────────────────────────────
section("7. wiring");
const CRON = R("netlify/functions/ptr-trades-cron.mts");
ok(/schedule:\s*"18 \*\/2 \* \* \*"/.test(CRON) && !/\bpath\s*:/.test(CRON), "the job runs every 2 hours and has no route");
ok(/PTR_TRADES_DISABLED/.test(CRON), "the job has an off switch");
const PC = R("netlify/functions/person-coverage.mts");
ok(/path: \["\/api\/person-coverage", "\/api\/bill-cosponsors"\]/.test(PC) && /ptrRecordFor\(pid\)/.test(PC) && /\n\s+trades,\n/.test(PC), "person-coverage serves `trades` on its existing routes");
const DBTS = R("netlify/lib/ptr-db.ts");
const attempt = DBTS.slice(DBTS.indexOf("async saveAttempt"), DBTS.indexOf("};", DBTS.indexOf("async saveAttempt")));
ok(attempt && !/record/.test(attempt.replace(/\/\/.*$/gm, "")), "saveAttempt never touches `record`");
const MIG = R("netlify/database/migrations/20261220000000_create_pdx_ptr_trades_tables/migration.sql");
ok(/CREATE TABLE "pdx_ptr_trades"/.test(MIG) && /CREATE TABLE "pdx_ptr_filings"/.test(MIG), "the migration creates both tables");
const RO = JSON.parse(R("db/person-ptr-roster.json"));
ok(Object.keys(RO.people).length > 500 && Object.values(RO.people).every((p) => (p.chamber === "H" && /^[A-Z]{2}\d{2}$/.test(p.district)) || (p.chamber === "S" && !p.district)), "the roster: sitting members, each House seat as the Clerk writes it");
eq([ROSTER_ALL.kennedy.district, ROSTER_ALL.jim_jordan.district, ROSTER_ALL.curtis.chamber, ROSTER_ALL.lee.chamber], ["UT03", "OH04", "S", "S"], "the roster: the four hand-checked members");
ok(JSON.parse(R("package.json")).dependencies.unpdf, "unpdf is a runtime dependency");

// ── 8. the new year before the Clerk publishes its index ────────────────────
// From 6 PM Central on Dec 31 the UTC year is already the next one, and
// <next year>FD.zip answers 404 until that year has filings. The House side
// must keep reading the earlier years instead of failing every House member.
section("8. new-year index not published yet");
{
  const repo8 = memRepo();
  const { report: base } = await run(repo8, fakeNet());
  const strip = (m) => JSON.stringify([...m.entries()].map(([k, v]) => [k, { ...v, asOf: null, checked: null }]));
  const snap8 = strip(repo8.records);
  const NEW_YEAR = Date.parse("2027-01-01T01:07:00Z"); // 7:07 PM Central, Dec 31
  const { report: r8, log: log8 } = await run(repo8, fakeNet({ down: { "2027FD.zip": 404 } }), { now: () => NEW_YEAR, years: undefined });
  ok(log8.some((l) => /House index 2027 not published yet/.test(l)), "new year: the missing 2027 index is logged as not published yet");
  ok(!log8.some((l) => /FAIL (kennedy|jim_jordan|tom_cole)/.test(l)), "new year: no House member fails");
  eq([r8.failed, r8.ok], [0, base.ok], "new year: every person still reads");
  eq(strip(repo8.records), snap8, "new year: the House records keep their trades");

  // A 404 on an earlier year is still an outage.
  const { log: log8b } = await run(memRepo(), fakeNet({ down: { "2025FD.zip": 404 } }), { now: () => NEW_YEAR, years: undefined });
  ok(["kennedy", "jim_jordan", "tom_cole"].every((p) => log8b.some((l) => l.startsWith("ptr-trades: FAIL " + p + " — House Clerk index unavailable (House index 2025: HTTP 404)"))), "an earlier year's index missing: every House member still FAILs");

  // The newest year missing when no earlier year could be read is still an outage.
  const { log: log8c } = await run(memRepo(), fakeNet({ down: { "2025FD.zip": 404 } }), { now: () => NOW, years: [2025] });
  ok(log8c.some((l) => /^ptr-trades: FAIL kennedy — House Clerk index unavailable/.test(l)), "the only year's index missing: House members FAIL");
}

console.log(`\n${fail ? "FAIL" : "OK"} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
