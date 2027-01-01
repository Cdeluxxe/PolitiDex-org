#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-money-glance.mjs — the scheduled OpenFEC engine, the `fec` field it
// serves, and the "Money at a glance" layout it feeds
// ─────────────────────────────────────────────────────────────────────────────
//   1. ENGINE RECORD SHAPE. runEngine() against canned OpenFEC responses writes
//      ONE record per person with exactly the audited keys (totals,
//      topCommittees, outside, proIsrael, spending, coverageEnd, asOf, …), the
//      figures folded the way the record promises (earmarks and memo rows out,
//      own-committee transfers out, support / oppose split).
//   2. FAILURES NEVER WIPE. A failing run (HTTP 500, 429, a no-totals reply)
//      writes only the attempt; the good record stays byte-identical.
//   3. LIMITS. A run stops at RUN_MAX_PEOPLE, at its time budget and at the
//      rate-limit floor; the queue goes never-tried first, then oldest.
//   4. SERVED. servedFec() passes an engine record through untouched and turns
//      anything else into null; /api/person-coverage carries it as `fec` next
//      to `funding`, on the routes it already had, and the cron is scheduled.
//   5. GLANCE RENDERING. PDXMoneyGlance (finance-lane.js) in a vm: ten lines in a fixed order,
//      plain verbs, every number line with its source and date.
//   6. EMPTY STATES. No record, a failed read and a loading read each say so in
//      words on every line; "No campaign money file on hand" and "No in-office
//      disclosure on hand" are always visible; never "$0" for missing.
//   6d. STOCK ACT TRADES. The "Trades in office" line: a person with trades,
//      a checked person with none, an unchecked person; the other lines unchanged.
//   7. ONE CHIP. The letterhead mounts the one FEC chip and none of the three
//      pills it replaced; the Money stage opens on the glance with the old
//      blocks under "Full breakdown".
//
//   node scripts/test-money-glance.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import {
  runEngine, buildRecord, servedFec, isRecord, currentCycle, queueOrder, summaryLine,
  RUN_MAX_PEOPLE, PRO_ISRAEL_DIRECT,
} from "../netlify/lib/fec-engine-core.mjs";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
// PDXMoneyGlance ships at the end of finance-lane.js (no new script tag on the
// person shell); this is that block on its own.
const LANE = R("finance-lane.js");
const GLANCE_SRC = LANE.slice(LANE.lastIndexOf("/*", LANE.indexOf("PDXMoneyGlance — the person file's money")));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  ✗ " + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}\n      got  ${JSON.stringify(a)}\n      want ${JSON.stringify(b)}`);
const section = (t) => console.log("── " + t);

// ── Canned OpenFEC ───────────────────────────────────────────────────────────
const CAND = "H2XX00001", CMTE = "C00000001";
const TOTALS = {
  candidate_id: CAND, cycle: 2026, receipts: 2682266.58, disbursements: 2579023.86,
  last_cash_on_hand_end_period: 577963.71, last_debts_owed_by_committee: 0,
  individual_contributions: 1073231.6, other_political_committee_contributions: 1426900.01,
  political_party_committee_contributions: 200, candidate_contribution: 0, loans_made_by_candidate: 5000,
  coverage_end_date: "2026-10-14T00:00:00",
};
const SCHED_A = [
  { contributor_id: "C00525063", contributor_name: "ALKERMES INC. POLITICAL ACTION COMMITTEE", contribution_receipt_amount: 5000, line_number: "11C" },
  { contributor_id: "C00525063", contributor_name: "ALKERMES INC. POLITICAL ACTION COMMITTEE", contribution_receipt_amount: 5000, line_number: "11C" },
  { contributor_id: "C00797670", contributor_name: "AMERICAN ISRAEL PUBLIC AFFAIRS COMMITTEE POLITICAL ACTION COMMITTEE", contribution_receipt_amount: 7500, line_number: "11C" },
  { contributor_id: "C00111111", contributor_name: "SMALL PAC", contribution_receipt_amount: 1000, line_number: "11C" },
  { contributor_id: "C00222222", contributor_name: "MEMO PAC", contribution_receipt_amount: 99999, line_number: "11C", memo_code: "X" },
  { contributor_id: CMTE, contributor_name: "OWN COMMITTEE", contribution_receipt_amount: 88888, line_number: "11C" },
];
const PI_A = [
  { contributor_id: "C00797670", contribution_receipt_amount: 5000, line_number: "11C", entity_type: "PAC" },
  { contributor_id: "C00797670", contribution_receipt_amount: 2500, line_number: "11C", entity_type: "PAC" },
  { contributor_id: "C00797670", contribution_receipt_amount: 1000, line_number: "11AI", entity_type: "IND", receipt_type: "15E" },
  { contributor_id: "C00797670", contribution_receipt_amount: 1000, line_number: "11C", memo_code: "X", entity_type: "PAC" },
  { contributor_id: "C00247403", contribution_receipt_amount: 2000, line_number: "11C", entity_type: "PAC", memo_text: "EARMARK" },
];
const SCHED_E = [
  { committee_id: "C00799031", committee_name: "UNITED DEMOCRACY PROJECT ('UDP')", support_oppose_indicator: "S", total: 1500000 },
  { committee_id: "C00541433", committee_name: "HUNTER ACTION FUND", support_oppose_indicator: "S", total: 275.3 },
  { committee_id: "C00333333", committee_name: "OPPO SUPER PAC", support_oppose_indicator: "O", total: 40000 },
];
const SCHED_B = [
  { purpose: "ADVERTISING", total: 900000 }, { purpose: "ADMINISTRATIVE", total: 193489.46 },
  { purpose: "TRAVEL", total: 14887.66 }, { purpose: "FUNDRAISING", total: 3000 }, { purpose: "REFUNDS", total: 1000 }, { purpose: "OTHER", total: 0 },
];

function fakeFetch({ status = 200, noTotals = false, remaining = 900, log = [] } = {}) {
  return async (url) => {
    const u = new URL(url);
    log.push(u.pathname.replace(/^\/v1/, "") + "?" + [...u.searchParams].filter(([k]) => k !== "api_key").map(([k, v]) => `${k}=${v}`).join("&"));
    const headers = { get: (h) => (h.toLowerCase() === "x-ratelimit-remaining" ? String(remaining) : null) };
    if (status !== 200) return { ok: false, status, headers, json: async () => ({}) };
    const p = u.pathname.replace(/^\/v1/, "");
    let results = [];
    if (p === "/candidates/totals/") results = u.searchParams.getAll("candidate_id").map((c, i) => ({ candidate_id: c, receipts: i ? 10 : 5, name: "X", office: "H" }));
    else if (/\/candidate\/[^/]+\/totals\/$/.test(p)) results = noTotals ? [] : [{ ...TOTALS, candidate_id: p.split("/")[2] }];
    else if (/\/candidate\/[^/]+\/committees\/$/.test(p)) results = [{ committee_id: CMTE, name: "TEST FOR CONGRESS", last_file_date: "2026-10-20" }];
    else if (p === "/schedules/schedule_a/") results = u.searchParams.getAll("contributor_id").length ? PI_A : SCHED_A;
    else if (p === "/schedules/schedule_e/by_candidate/") results = SCHED_E;
    else if (p === "/schedules/schedule_b/by_purpose/") results = SCHED_B;
    return { ok: true, status: 200, headers, json: async () => ({ results, pagination: { count: results.length } }) };
  };
}
function memRepo(seed = {}) {
  const rows = new Map(Object.entries(seed).map(([pid, r]) => [pid, { ...r }]));
  return {
    rows,
    listState: async () => [...rows].map(([pid, r]) => ({ pid, lastAttemptAt: r.lastAttemptAt || null })),
    getRecords: async (pids) => new Map(pids.filter((p) => rows.get(p) && rows.get(p).record).map((p) => [p, rows.get(p).record])),
    saveRecord: async (pid, record) => rows.set(pid, { ...(rows.get(pid) || {}), record, status: "ok", error: null, lastAttemptAt: new Date() }),
    saveAttempt: async (pid, status, error) => rows.set(pid, { ...(rows.get(pid) || {}), status, error, lastAttemptAt: new Date() }),
  };
}
const NOW = new Date("2026-11-30T05:00:00Z");
const IDS = { test_person: { bioguide: "T000001", fec: [CAND], office: "H", state: "UT" } };

// ── 1. Engine record shape ───────────────────────────────────────────────────
section("1. engine record shape");
const calls = [];
const repo = memRepo();
const rep = await runEngine({ ids: IDS, repo, fetch: fakeFetch({ log: calls }), apiKey: "k", now: NOW });
eq([rep.attempted, rep.ok, rep.failed], [1, 1, 0], "one person attempted, one ok");
const rec = repo.rows.get("test_person").record;
eq(Object.keys(rec), ["v", "pid", "cycle", "candidateId", "candidateName", "office", "committeeId", "committeeName", "totals", "topCommittees", "outside", "proIsrael", "spending", "coverageEnd", "asOf", "sources"], "the record's keys, in order");
eq(rec.totals, { raised: 2682266.58, spent: 2579023.86, cashOnHand: 577963.71, debts: 0, from: { individuals: 1073231.6, pacs: 1426900.01, party: 200, self: 0, selfLoans: 5000 } }, "totals");
eq(rec.topCommittees.map((c) => [c.id, c.amount, c.gifts]), [["C00525063", 10000, 2], ["C00797670", 7500, 1], ["C00111111", 1000, 1]], "top committees: summed per committee, memo rows and own-committee transfers out");
eq(rec.outside, { support: 1500275.3, oppose: 40000, spenders: 3, largest: { id: "C00799031", name: "United Democracy Project ('Udp')", amount: 1500000, side: "support" },
  groups: [{ id: "C00799031", name: "United Democracy Project ('Udp')", amount: 1500000, side: "support" }, { id: "C00333333", name: "Oppo Super PAC", amount: 40000, side: "oppose" }, { id: "C00541433", name: "Hunter Action Fund", amount: 275.3, side: "support" }] }, "outside: support / oppose + largest + top three groups with their side");
eq(rec.proIsrael.direct, { total: 7500, committees: [{ id: "C00797670", name: "AIPAC PAC", amount: 7500 }] }, "pro-Israel direct: committee gifts only — earmarks, memos and individuals out");
eq(rec.proIsrael.outside, { support: 1500000, oppose: 0, committees: [{ id: "C00799031", name: "United Democracy Project", amount: 1500000, side: "support" }] }, "pro-Israel outside: the pro-Israel spenders' Schedule E rows");
eq(rec.proIsrael.counted.direct, Object.keys(PRO_ISRAEL_DIRECT), "the PACs counted are named in the record");
eq(rec.spending.map((s) => [s.label, s.amount]), [["Advertising", 900000], ["Administrative", 193489.46], ["Travel", 14887.66], ["Fundraising", 3000], ["Refunds", 1000]], "spending: top five Schedule B categories, zero rows out");
eq([rec.coverageEnd, rec.asOf, rec.cycle, rec.candidateId, rec.committeeId], ["2026-10-14", NOW.toISOString(), 2026, CAND, CMTE], "coverage end, as-of, cycle and ids");
ok(/^https:\/\/www\.fec\.gov\/data\/candidate\/H2XX00001\//.test(rec.sources.candidate), "sources link to fec.gov");
ok(isRecord(rec), "isRecord accepts what the engine wrote");
ok(calls.every((c) => /cycle=2026|two_year_transaction_period=2026/.test(c)), "every call is for the current cycle");
ok(calls.some((c) => c.startsWith("/schedules/schedule_a/") && c.includes("line_number=F3-11C")), "Schedule A asks for committee gifts (line 11C)");
eq(rep.calls, 6, "a single-id person costs six calls on a first pull");
eq(currentCycle(new Date("2025-03-01T00:00:00Z")), 2026, "odd years belong to the next even cycle");
eq(currentCycle(new Date("2026-11-30T00:00:00Z")), 2026, "even years are their own cycle");
eq(buildRecord({ pid: "x", cycle: 2026, totalsRow: {}, asOf: NOW }), null, "no receipts figure, no record");

// Second pull reuses the principal committee (one call fewer).
const rep2 = await runEngine({ ids: IDS, repo, fetch: fakeFetch(), apiKey: "k", now: NOW });
eq(rep2.calls, 5, "a refresh reuses the stored principal committee");

// Multi-id person: the candidate with the most receipts this cycle wins.
const repoM = memRepo();
await runEngine({ ids: { two: { fec: ["H1AA00001", "S2AA00002"], office: "S" } }, repo: repoM, fetch: fakeFetch(), apiKey: "k", now: NOW });
eq(repoM.rows.get("two").record.candidateId, "S2AA00002", "several FEC ids: the one with the most receipts this cycle");

// ── 2. Failures never wipe ───────────────────────────────────────────────────
section("2. failures never wipe a good record");
const before = JSON.stringify(repo.rows.get("test_person").record);
for (const [label, opts] of [["HTTP 500", { status: 500 }], ["HTTP 429", { status: 429 }], ["no totals", { noTotals: true }]]) {
  const r = await runEngine({ ids: IDS, repo, fetch: fakeFetch(opts), apiKey: "k", now: NOW });
  const row = repo.rows.get("test_person");
  eq(JSON.stringify(row.record), before, `${label}: the stored record is unchanged`);
  ok(row.status === "error" && row.error, `${label}: the attempt is logged as an error (${row.error})`);
  ok(r.ok === 0, `${label}: nothing counted as ok`);
}
const fresh = memRepo();
await runEngine({ ids: IDS, repo: fresh, fetch: fakeFetch({ noTotals: true }), apiKey: "k", now: NOW });
eq([fresh.rows.get("test_person").status, fresh.rows.get("test_person").record], ["no_data", undefined], "no totals and no prior record: no_data, nothing written as a record");
const noKey = await runEngine({ ids: IDS, repo: memRepo(), fetch: fakeFetch(), apiKey: "", now: NOW });
eq([noKey.attempted, noKey.stoppedBy], [0, "no FEC_API_KEY"], "no key, no calls");
ok(/1 attempted · 1 ok · 0 no data · 0 failed/.test(summaryLine(rep)), "the summary line logs successes and failures");

// ── 3. Limits ────────────────────────────────────────────────────────────────
section("3. run limits");
const many = {};
for (let i = 0; i < 20; i++) many["p" + String(i).padStart(2, "0")] = { fec: [CAND] };
const rl = await runEngine({ ids: many, repo: memRepo(), fetch: fakeFetch(), apiKey: "k", now: NOW });
eq(rl.attempted, RUN_MAX_PEOPLE, "a run takes at most RUN_MAX_PEOPLE people");
const low = await runEngine({ ids: many, repo: memRepo(), fetch: fakeFetch({ remaining: 3 }), apiKey: "k", now: NOW });
eq([low.attempted, /rate limit/.test(low.stoppedBy)], [1, true], "the run stops when the rate limit runs low");
const tb = await runEngine({ ids: many, repo: memRepo(), fetch: fakeFetch(), apiKey: "k", now: NOW, budgetMs: -1 });
eq([tb.attempted, tb.stoppedBy], [0, "time budget"], "the run stops at its time budget");
eq(queueOrder(["a", "b", "c"], [{ pid: "a", lastAttemptAt: "2026-11-30T01:00:00Z" }, { pid: "c", lastAttemptAt: "2026-11-29T01:00:00Z" }]), ["b", "c", "a"], "queue: never-tried first, then oldest attempt");

// ── 4. Served ────────────────────────────────────────────────────────────────
section("4. served as `fec` on /api/person-coverage");
ok(servedFec(rec) === rec, "servedFec passes the engine record through untouched");
for (const bad of [null, undefined, {}, { v: 2 }, { ...rec, totals: null }, "x"]) ok(servedFec(bad) === null, `servedFec(${JSON.stringify(bad)?.slice(0, 30)}) is null`);
const PC = R("netlify/functions/person-coverage.mts");
ok(/import \{ fecRecordFor \} from "\.\.\/lib\/fec-engine-db\.js";/.test(PC), "person-coverage imports the engine's reader");
ok(/funding: fundingFor\(pid, fundingFile\),\n\s+fec,\n/.test(PC), "`fec` sits next to `funding` in the response body");
ok(/fec = await fecRecordFor\(pid\);[\s\S]*?catch[\s\S]*?fec record unavailable/.test(PC), "a database failure serves fec: null and the rest of the response");
ok(/path: \["\/api\/person-coverage", "\/api\/bill-cosponsors"\]/.test(PC), "no new route");
const DBL = R("netlify/lib/fec-engine-db.ts");
ok(/return row \? servedFec\(row\.record\) : null;/.test(DBL), "the reader serves through servedFec");
ok(/async saveAttempt[\s\S]*?set: \{ lastAttemptAt: now, lastStatus: status, lastError: error \|\| null, updatedAt: now \}/.test(DBL), "saveAttempt's update never sets `record`");
const CRON = R("netlify/functions/fec-engine-cron.mts");
ok(/schedule: "4-59\/10 \* \* \* \*"/.test(CRON), "the engine runs every 10 minutes");
ok(/person-fec-ids\.json/.test(CRON) && /fecIdsByPid/.test(R("scripts/gen-fec-ids.mjs")), "the engine reads the fec-core.mjs mapping");
const IDMAP = JSON.parse(R("db/person-fec-ids.json")).people;
ok(Object.keys(IDMAP).length > 400 && Object.values(IDMAP).every((p) => p.fec.length && p.fec.every((c) => /^[HSP][0-9A-Z]{8}$/.test(c))), "db/person-fec-ids.json maps the roster to FEC candidate ids");
ok(/CREATE TABLE "pdx_fec_money"/.test(R("netlify/database/migrations/20261219000000_create_pdx_fec_money_tables/migration.sql")), "the table has a migration");

// ── 5–6. Glance rendering + empty states ─────────────────────────────────────
section("5. glance rendering");
function glanceBox({ tracker = null, imeu = null, fd = null, filing = null, pac = null } = {}) {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  win.PDXAipac = {
    TRACKER_AS_OF: "2026-11-05",
    trackerRead: () => tracker || { state: "nodata" },
    readingRead: (pid, key) => (key === "imeu" ? imeu : null),
    AIPAC_PAC: pac || {},
    PACS: { aipac: { name: "AIPAC PAC" }, norpac: { name: "NORPAC" }, proisrael: { name: "Pro-Israel America PAC" } },
  };
  if (filing) { win._pdxFinanceFiling = (pid) => filing[pid] || null; win.FTM_AS_OF = "July 2026"; }
  win.PDXFinanceLane = { wealthRead: () => fd || { state: "empty" }, openSection: () => false };
  vm.runInContext(GLANCE_SRC, ctx, { filename: "finance-lane.js#glance" });
  ok(win.PDXMoneyGlance, "the glance block installs PDXMoneyGlance");
  return win.PDXMoneyGlance;
}
const strip = (h) => String(h).replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replace(/&amp;/g, "&").replace(/&quot;/g, '"');
const G = glanceBox({ tracker: { state: "accepted", amount: 1234567 }, imeu: { state: "notaligned" }, fd: { state: "file", kind: "FD", year: "2025", archive: "House Clerk" } });
const L = G.lines("test_person", rec, {});
eq(L.map((l) => l.label), ["Raised / spent / cash on hand", "From", "Top givers", "Outside", "Pro-Israel", "Spent on", "Trades in office", "Lobbying", "Outside groups", "Trackers", "In office"], "eleven lines, in order");
const T = Object.fromEntries(L.map((l) => [l.key, l.text]));
eq(T.totals, "Raised $2.68M · Spent $2.58M · Cash on hand $578K", "raised / spent / cash");
eq(T.from, "Individuals $1.07M · PACs $1.43M · Party $200 · Self $0 (plus $5,000 lent)", "from");
eq(T.givers, "Gave directly: Alkermes Inc. PAC $10K · American Israel Public Affairs Committee PAC $7,500 · Small PAC $1,000", "top givers");
eq(T.outside, "Outside groups spent $1.5M to support and $40K to oppose · Largest: United Democracy Project $1.5M to support", "outside");
eq(T.proisrael, "Pro-Israel PACs gave directly $7,500 (AIPAC PAC $7,500) · pro-Israel groups spent $1.5M to support and $0 to oppose", "pro-Israel: FEC dollar amounts");
eq(T.spending, "Advertising $900K · Administrative $193K · Travel $14.89K".replace("$14.89K", "$15K"), "spent on");
eq(T.trackers, "AIPAC Tracker: accepted $1,234,567 · IMEU reading: votes mostly on the side IMEU credits", "trackers");
eq(T.office, "FD on file for 2025", "in office");
for (const l of L.slice(0, 6)) ok(/^FEC /.test(l.meta) && /2026 cycle/.test(l.meta) && /(Oct 14, 2026|Nov 30, 2026)/.test(l.meta), `${l.label}: names its FEC source and date (${l.meta})`);
eq(L[0].meta, "FEC candidate totals, 2026 cycle, reports through Oct 14, 2026", "the totals line's source and coverage date");
ok(/^Third-party readings, not FEC filings · AIPAC Tracker as of Nov 5, 2026; IMEU Policy Project/.test(L.find((l) => l.key === "trackers").meta), "trackers are labelled third-party, with their dates");
ok(/not campaign money/.test(L.find((l) => l.key === "office").meta), "in office says it is not campaign money");
const H = G.glanceHtml("test_person", rec, {});
ok(/^<div class="pdx-glance" id="pdx-money-glance" data-pdx-glance="test_person" data-pdx-glance-state="file">/.test(H), "the block's host");
ok(strip(H).startsWith("|Money at a glance|"), "headed “Money at a glance”");
eq((H.match(/data-pdx-glance-line=/g) || []).length, 11, "eleven rendered lines");
ok(/href="https:\/\/www\.fec\.gov\/data\/candidate\/H2XX00001\/\?cycle=2026"/.test(H), "number lines link their FEC source");
ok(!/\bscore\b|\bgrade\b|%/i.test(strip(H)), "no score, grade or percentage");
ok(/^(?!.*(contributions from|expenditures in favor)).*$/s.test(strip(H)), "plain verbs only");

section("6. empty states");
const E = glanceBox();
const none = Object.fromEntries(E.lines("nobody", null, {}).map((l) => [l.key, l.text]));
for (const k of ["totals", "from", "givers", "outside", "proisrael", "spending"]) eq(none[k], "No campaign money file on hand", `no record: ${k} says so`);
eq(none.trackers, "No tracker reading on hand", "no tracker reading");
eq(none.office, "No in-office disclosure on hand", "no in-office disclosure");
const EH = E.glanceHtml("nobody", null, {});
eq((EH.match(/data-pdx-glance-line=/g) || []).length, 11, "every line still renders when empty");
ok(!/\$0\b/.test(strip(EH)), "missing is never $0");
ok(/data-pdx-glance-state="empty"/.test(EH), "the block reports its empty state");
const loading = E.lines("nobody", undefined, {});
ok(loading.slice(0, 6).every((l) => l.text === "Checking the FEC file…" && l.state === "loading"), "while loading, the FEC lines say so");
const failed = E.lines("nobody", "error", {});
ok(failed.slice(0, 6).every((l) => l.text === "The campaign money file could not be loaded right now"), "a failed read is not reported as no file");
const zero = JSON.parse(JSON.stringify(rec));
zero.totals.from = { individuals: 0, pacs: 0, party: 0, self: 0, selfLoans: 0 };
zero.topCommittees = []; zero.outside = { support: 0, oppose: 0, spenders: 0, largest: null };
zero.proIsrael = { direct: { total: 0, committees: [] }, outside: { support: 0, oppose: 0, committees: [] }, counted: rec.proIsrael.counted };
zero.spending = [];
const Z = Object.fromEntries(E.lines("z", zero, {}).map((l) => [l.key, l.text]));
eq([Z.from, Z.givers, Z.outside, Z.proisrael, Z.spending], [
  "No breakdown by source reported to the FEC yet",
  "No PAC gifts reported to the FEC this cycle",
  "No outside spending reported to the FEC this cycle",
  "No pro-Israel PAC gifts or outside spending reported to the FEC this cycle",
  "No spending categories reported to the FEC this cycle",
], "a record with empty parts says which part is empty");

// ── 6b. Engine only / hand only / both ──────────────────────────────────────
section("6b. source: engine only, hand only, both");
const HAND_FILING = {
  hand_person: { id: "hand_person", totalRaised: 2710000, topDonors: [], sectors: {}, funding: null, source: "https://www.fec.gov/data/committee/C00000002/",
    fecSummary: { receipts: 2710000, disbursements: 2400000, cashOnHand: 310000, coverageEnd: "2026-09-30", cycle: 2026, source: "https://www.fec.gov/data/committee/C00000002/" } },
  bucket_person: { id: "bucket_person", totalRaised: 8600000, topDonors: [], sectors: {}, fecSummary: null, source: "https://www.opensecrets.org/x",
    funding: { cycle: "2022", receipts: 8600000, smallDollar: 3270000, largeIndividual: 3440000, pac: 1290000, selfFunded: 0, party: 600000,
      source: "https://www.opensecrets.org/x", outside: { level: "moderate", note: "Backed by outside conservative groups.", source: "https://www.fec.gov/data/candidate/S0UT00089/" } } },
};
HAND_FILING.test_person = { ...HAND_FILING.hand_person, id: "test_person" };
const HAND_PAC = { hand_person: { fec: "H2XX00002", aipac: { "2024": 10000, "2026": 5000 }, norpac: { "2026": 2500 } } };
HAND_PAC.test_person = { fec: "H2XX00001", aipac: { "2024": 10000, "2026": 10000 } };
const HAND_FUNDING = { cycles: ["2024", "2026"], asOf: "2026-11-19", source: "https://www.fec.gov/data/browse-data/?tab=bulk-data", total: 40000, committees: 4,
  top: [{ id: "C00999999", name: "NATIONAL ASSOCIATION OF REALTORS POLITICAL ACTION COMMITTEE", total: 15000 }, { id: "C00525063", name: "ALKERMES INC. POLITICAL ACTION COMMITTEE", total: 10000 }] };
const HG = glanceBox({ filing: HAND_FILING, pac: HAND_PAC });

// Engine only: engine lines, no hand label, no confirmation.
const EO = E.lines("test_person", rec, {}, null);
ok(EO.slice(0, 6).every((l) => !l.check && !/Hand/.test(l.meta) && /^FEC /.test(l.meta)), "engine only: FEC lines, nothing from the hand file");
const EOH = E.glanceHtml("test_person", rec, {}, null);
ok(/data-pdx-glance-state="file"/.test(EOH) && !/data-pdx-glance-note|pdx-glance-check/.test(EOH), "engine only: no hand note, no confirmation lines");
eq(E.modeOf("test_person", rec, null), "file", "engine only: mode is the engine file");

// Hand only: the same lines from the hand file, clearly labelled.
const HO = HG.lines("hand_person", null, {}, HAND_FUNDING);
eq(HO.map((l) => l.label), ["Raised / spent / cash on hand", "From", "Top givers", "Outside", "Pro-Israel", "Spent on", "Trades in office", "Lobbying", "Outside groups", "Trackers", "In office"], "hand only: the same ten lines, in order");
const HT = Object.fromEntries(HO.map((l) => [l.key, l.text]));
eq(HT.totals, "Raised $2.71M · Spent $2.4M · Cash on hand $310K", "hand only: raised / spent / cash from the FEC committee summary");
eq(HT.givers, "Gave directly: National Association Of Realtors PAC $15K · Alkermes Inc. PAC $10K", "hand only: top givers from person-funding.json");
eq(HT.proisrael, "Pro-Israel PACs gave directly $18K (AIPAC PAC $15K, NORPAC $2,500)", "hand only: pro-Israel from the AIPAC PAC table");
eq([HT.from, HT.outside, HT.spending], ["Not in the hand-reviewed file", "Not in the hand-reviewed file", "No spending categories in the hand-reviewed file"], "hand only: parts the hand file lacks say so");
for (const l of HO.slice(0, 6)) ok(/^Hand-reviewed file/.test(l.meta), `hand only: ${l.label} is labelled Hand-reviewed file (${l.meta})`);
eq(HO[0].meta, "Hand-reviewed file · FEC committee summary, 2026 cycle, reports through Sep 30, 2026", "hand only: the totals line's source and date");
ok(/^Hand-reviewed file · FEC bulk files, PAC gifts to the campaign, 2024 \+ 2026 cycles, as of Nov 19, 2026$/.test(HO[2].meta), "hand only: top givers' source and date");
const HOH = HG.glanceHtml("hand_person", null, {}, HAND_FUNDING);
ok(/data-pdx-glance-state="hand"/.test(HOH), "hand only: the block reports the hand state");
ok(strip(HOH).includes("Hand-reviewed file — PolitiDex’s FEC engine holds no record for this person yet"), "hand only: the block says it is the hand-reviewed file");
ok(!/\$0\b/.test(strip(HOH)), "hand only: missing is never $0");
eq((HOH.match(/data-pdx-glance-line=/g) || []).length, 11, "hand only: every line renders");
const BK = Object.fromEntries(HG.lines("bucket_person", null, {}, null).map((l) => [l.key, l.text]));
eq([BK.totals, BK.from, BK.outside], ["Raised $8.6M", "Individuals $6.71M · PACs $1.29M · Party $600K · Self $0",
  "Outside spending level: moderate — Backed by outside conservative groups."], "hand only: FTM_FUNDING buckets fill raised, from and outside");
ok(/^Hand-reviewed file · 2022 cycle filing, reviewed July 2026$/.test(HG.lines("bucket_person", null, {}, null)[0].meta), "hand only: a hand filing names its cycle and review date");
ok(strip(HG.glanceHtml("hand_person", "error", {}, null)).includes("the FEC engine file could not be loaded right now, so these lines come from the hand-reviewed file"), "hand only, failed engine read: the hand file stands in and says why");
eq(HG.modeOf("nobody", null, null), "empty", "neither source: empty");
const NB = Object.fromEntries(HG.lines("nobody", null, {}, null).map((l) => [l.key, l.text]));
for (const k of ["totals", "from", "givers", "outside", "proisrael", "spending"]) eq(NB[k], "No campaign money file on hand", `neither source: ${k} keeps the always-on empty state`);
ok(HG.lines("hand_person", undefined, {}, HAND_FUNDING).slice(0, 6).every((l) => l.state === "loading"), "while the engine read is pending, the lines say loading");

// Both: engine lines lead; a hand figure that differs is named under its line.
const BO = HG.lines("test_person", rec, {}, HAND_FUNDING);
const BT = Object.fromEntries(BO.map((l) => [l.key, l.text]));
eq(BT.totals, T.totals, "both: the engine's numbers are the main line");
eq([BT.givers, BT.proisrael], [T.givers, T.proisrael], "both: engine givers and pro-Israel lines lead");
ok(BO.slice(0, 6).every((l) => /^FEC /.test(l.meta)), "both: every main line cites the FEC engine");
const BC = Object.fromEntries(BO.filter((l) => l.check).map((l) => [l.key, l.check]));
eq(BC.totals, "Hand file: $2.71M raised · $2.4M spent · $310K cash on hand.", "both: the totals confirmation names the differing hand figures");
eq(BC.givers, "Hand file: largest giver National Association Of Realtors PAC $15K (2024 + 2026 cycles).", "both: a different largest giver is named");
eq(BC.proisrael, "Hand file: pro-Israel PACs gave directly $10K in the 2026 cycle.", "both: pro-Israel compares the engine's cycle");
ok(!HG.lines("test_person", rec, {}, null).find((l) => l.key === "givers").check, "both: no hand givers on file, no givers confirmation");
const BH = HG.glanceHtml("test_person", rec, {}, HAND_FUNDING);
ok(/data-pdx-glance-state="file"/.test(BH), "both: the block reports the engine state");
ok(/<span class="pdx-glance-check" data-pdx-glance-check="totals">Hand file: \$2\.71M raised/.test(BH), "both: the confirmation renders under the line");
ok(strip(BH).includes("where it differs, the hand figure is named under the line"), "both: the block says it was cross-checked");
ok(!/data-pdx-glance-note="hand"/.test(BH), "both: not labelled as the hand fallback");
// Agreeing figures: no confirmation, an agreement note instead.
const AGREE = { test_person: { ...HAND_FILING.hand_person, fecSummary: { receipts: 2682266, disbursements: 2579023, cashOnHand: 577963, coverageEnd: "2026-10-14", cycle: 2026 } } };
const AG = glanceBox({ filing: AGREE });
const AGL = AG.lines("test_person", rec, {}, null);
ok(AGL.every((l) => !l.check), "both, agreeing: no confirmation lines");
ok(strip(AG.glanceHtml("test_person", rec, {}, null)).includes("no differences in the figures both carry"), "both, agreeing: the block says the figures agree");

// ── 6c. The chip: engine figure, hand fallback, neither ─────────────────────
section("6c. chip: engine figure, hand fallback, neither");
const CE = HG.chipHtml("test_person", rec);
eq(strip(CE), "|💰|$2.68M raised|·|FEC 2026|", "chip, engine figure: the engine wins even with a hand figure on file");
ok(/data-pdx-mchip-state="file"/.test(CE), "chip, engine figure: state file");
const CH = HG.chipHtml("hand_person", null);
eq(strip(CH), "|💰|$2.71M raised|·|Hand file|", "chip, hand fallback: the hand figure, labelled Hand file");
ok(/data-pdx-mchip-state="hand"/.test(CH), "chip, hand fallback: state hand");
ok(/aria-label="Campaign money: raised \$2,710,000 in the 2026 cycle, from PolitiDex’s hand-reviewed file \(FEC committee summary, 2026 cycle, reports through Sep 30, 2026\)\. The FEC engine holds no record for this person yet\./.test(CH), "chip, hand fallback: the accessible name says hand-reviewed and why");
const CHE = HG.chipHtml("hand_person", "error");
eq(strip(CHE), "|💰|$2.71M raised|·|Hand file|", "chip, failed engine read: the hand figure stands in");
ok(/could not be loaded right now/.test(CHE), "chip, failed engine read: the accessible name says the engine read failed");
eq(strip(HG.chipHtml("bucket_person", null)), "|💰|$8.6M raised|·|Hand file|", "chip, hand fallback: a hand filing's raised total");
eq(strip(HG.chipHtml("nobody", null)), "|💰|No campaign money file on hand|", "chip, neither: the always-on empty state");
ok(!/\$0\b/.test(strip(HG.chipHtml("nobody", null))), "chip, neither: never $0");
const ZERO_HAND = glanceBox({ filing: { zero_person: { id: "zero_person", totalRaised: 0, topDonors: [], sectors: {}, funding: null, fecSummary: { receipts: 0, cycle: 2026 } } } });
eq(strip(ZERO_HAND.chipHtml("zero_person", null)), "|💰|No campaign money file on hand|", "chip, a hand row with no raised total: empty state, not $0");
eq(strip(HG.chipHtml("hand_person", undefined)), "|💰|Checking the FEC file…|", "chip, loading: still checking the FEC file");

// ── 6d. STOCK Act trades ────────────────────────────────────────────────────
section("6d. STOCK Act trades in office");
const TR = glanceBox({ tracker: { state: "accepted", amount: 1234567 }, imeu: { state: "notaligned" }, fd: { state: "file", kind: "FD", year: "2025", archive: "House Clerk" } });
const SOURCE_RE = /^STOCK Act periodic transaction reports, as of Nov 30, 2026\b/;
// A person with trades (fixture: six trades, one outside the window).
TR._setTrades("trader", { total: 6, trades: [
  { ticker: "AAA", asset: "A Co", type: "buy", amount: "$1,001–$15,000", date: "2026-03-01", filed: "2026-03-20", owner: "", url: "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2026/1.pdf" },
  { ticker: "BBB", asset: "B Co", type: "sell", amount: "$15,001–$50,000", date: "2026-09-10", filed: "2026-09-30", owner: "spouse", url: "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2026/2.pdf" },
  { ticker: "", asset: "SOME CNTY BOND", type: "sell", amount: "$1,001–$15,000", date: "2026-01-05", filed: "2026-02-01", owner: "joint", url: "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2026/3.pdf" },
  { ticker: "DDD", asset: "D Co", type: "buy", amount: "$50,001–$100,000", date: "2025-11-11", filed: "2025-12-01", owner: "", url: "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2025/4.pdf" },
  { ticker: "EEE", asset: "E Co", type: "buy", amount: "$1,001–$15,000", date: "2025-06-01", filed: "2025-07-01", owner: "", url: "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2025/5.pdf" },
  { ticker: "FFF", asset: "F Co", type: "sell", amount: "$1,001–$15,000", date: "2025-02-01", filed: "2025-03-01", owner: "", url: "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2025/6.pdf" },
  { ticker: "OLD", asset: "Old Co", type: "buy", amount: "$1,001–$15,000", date: "2024-06-01", filed: "2024-07-01", owner: "", url: "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2024/7.pdf" },
] }, "House Clerk");
const TL = TR.lines("trader", rec, {});
eq(TL.map((l) => l.label), ["Raised / spent / cash on hand", "From", "Top givers", "Outside", "Pro-Israel", "Spent on", "Trades in office", "Lobbying", "Outside groups", "Trackers", "In office"], "trades: the line sits after Spent on, before Lobbying and Trackers");
const tl = TL.find((l) => l.key === "trades");
eq(tl.text, "BBB sell $15,001–$50,000 (spouse) · AAA buy $1,001–$15,000 · SOME CNTY BOND sell $1,001–$15,000 · DDD buy $50,001–$100,000 · EEE buy $1,001–$15,000", "trades: the five most recent, newest first, ranges as filed");
ok(!/OLD|FFF/.test(tl.text), "trades: capped at five, nothing before the window");
ok(SOURCE_RE.test(tl.meta), `trades: source wording (${tl.meta})`);
ok(/latest trade Sep 10, 2026, filed Sep 30, 2026 · 5 most recent of 6 since Jan 1, 2025$/.test(tl.meta), "trades: the source names the latest trade and the cap");
eq(tl.href, "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2026/2.pdf", "trades: the line links the newest trade's filing");
eq(tl.state, "file", "trades: state file");
const TH = TR.glanceHtml("trader", rec, {});
ok(/data-pdx-glance-line="trades" data-pdx-glance-line-state="file"><span class="pdx-glance-k">Trades in office<\/span>/.test(TH), "trades: rendered with its label");
ok(/<a href="https:\/\/disclosures-clerk\.house\.gov\/public_disc\/ptr-pdfs\/2026\/2\.pdf"[^>]*>STOCK Act periodic transaction reports, as of Nov 30, 2026/.test(TH), "trades: the source line links the filing");
// The shipped rows: real filings, rendered as filed.
eq(TR.tradesLine("kennedy").text, "BRK.B buy $1,001–$15,000", "shipped: Rep. Mike Kennedy's PTR");
eq(TR.tradesLine("jim_jordan").text, "CBSI sell $50,001–$100,000 (spouse)", "shipped: Rep. Jim Jordan's PTR, spouse-owned");
ok(/5 most recent of 25/.test(TR.tradesLine("curtis").meta) && /^https:\/\/efdsearch\.senate\.gov\/search\/view\/ptr\//.test(TR.tradesLine("curtis").href), "shipped: Sen. Curtis's Senate eFD PTR, capped at five");
// A person with no trades: always-on empty state.
const NT = TR.tradesLine("lee");
eq(NT.text, "No STOCK Act transactions found", "no trades (checked): the empty state");
ok(SOURCE_RE.test(NT.meta) && /Senate eFD filings checked, none since Jan 1, 2025$/.test(NT.meta), "no trades (checked): source wording says it was checked");
eq(NT.href, "", "no trades: no link");
const UT = TR.tradesLine("nobody");
eq(UT.text, "No STOCK Act transactions found", "never checked: the same always-on empty state");
eq(UT.meta, "STOCK Act periodic transaction reports · not yet checked for this person; missing data on our side, not a finding of zero", "never checked: the source says the data is missing, not zero (no as-of date: nothing was read)");
ok(!/\$0\b/.test(UT.text + UT.meta), "no trades: never $0");
eq((TR.glanceHtml("nobody", null, {}).match(/data-pdx-glance-line="trades"/g) || []).length, 1, "no trades: the line still renders");
// Trades in the record but all before the window → empty state.
TR._setTrades("stale", { total: 1, trades: [{ ticker: "OLD", asset: "Old", type: "buy", amount: "$1,001–$15,000", date: "2024-01-02", filed: "2024-02-01", url: "" }] }, "House Clerk");
eq(TR.tradesLine("stale").text, "No STOCK Act transactions found", "none in the window: the empty state");
// The transactions table: every in-window row behind "more", newest first;
// the empty state shows the words, never an empty table.
const TRH = TR.glanceHtml("trader", rec, {});
const trBlock = (/<details class="pdx-glance-more" data-pdx-glance-more="trades">([\s\S]*?)<\/details>/.exec(TRH) || [])[1] || "";
const trItems = [...trBlock.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
eq(trItems.length, 6, "transactions: all six in-window rows are listed (the line shows five)");
eq(trItems[0], "BBB sell $15,001–$50,000 (spouse) — traded Sep 10, 2026, filed Sep 30, 2026", "transactions: same columns as the line, then the trade and filing dates");
ok(!trItems.some((t) => /^OLD /.test(t)), "transactions: nothing before the window");
ok(/STOCK Act transactions on file — 6, newest first/.test(trBlock), "transactions: titled with the count");
for (const [who, h] of [["checked, none", TR.glanceHtml("lee", null, {})], ["never checked", TR.glanceHtml("nobody", null, {})], ["stale", TR.glanceHtml("stale", null, {})]]) {
  ok(!/data-pdx-glance-more="trades"/.test(h), `${who}: no transactions table`);
  ok(/data-pdx-glance-line="trades"[^>]*>[\s\S]*?<span class="pdx-glance-v">No STOCK Act transactions found<\/span>/.test(h), `${who}: the empty state reads "No STOCK Act transactions found"`);
}
// A job record with no readable row never hides hand-checked trades.
const emptyJob = { v: 1, pid: "kennedy", chamber: "H", checked: "House Clerk", since: "2025-01-01", asOf: "2026-11-30T06:00:00.000Z", filings: 1, total: 0, trades: [], unread: [{ url: "https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2025/1.pdf", filed: "2025-06-20", reason: "unreadable" }] };
const kj = TR.tradesLine("kennedy", emptyJob);
eq([kj.state, kj.text], ["file", "BRK.B buy $1,001–$15,000"], "an empty job record falls back to the hand-checked rows");
eq(kj.more[0].items, ["BRK.B buy $1,001–$15,000 — traded May 9, 2025, filed Jun 20, 2025"], "the fallback rows fill the transactions table");
eq(TR.tradesLine("nobody", emptyJob).text, "No STOCK Act transactions found", "an empty job record with no hand rows: the empty state");
// No other line changes: every other line is identical with or without trades.
const strip9 = (ls) => ls.filter((l) => l.key !== "trades").map((l) => JSON.stringify(l));
eq(strip9(TL), strip9(TR.lines("nobody_else", rec, {})), "trades: the other eight lines are byte-identical (engine)");
eq(strip9(TR.lines("trader", null, {})), strip9(TR.lines("nobody_else", null, {})), "trades: the other eight lines are byte-identical (empty)");
eq(strip9(TR.lines("trader", rec, {})).length, 10, "trades: ten other lines");
eq(TR.chipHtml("trader", rec).replace(/trader/g, "X"), TR.chipHtml("nobody_else", rec).replace(/nobody_else/g, "X"), "trades: the chip is unchanged");

// ── 6e. Outside groups (FEC independent expenditures) ───────────────────────
section("6e. Outside groups");
const OG = glanceBox({ tracker: { state: "accepted", amount: 1234567 }, imeu: { state: "notaligned" }, fd: { state: "file", kind: "FD", year: "2025", archive: "House Clerk" } });
const IE_SRC = /^FEC independent expenditures, as of Nov 30, 2026\b/;
// A person with outside spending: the engine record above.
const OGL = OG.lines("test_person", rec, {});
const og = OGL.find((l) => l.key === "outsidegroups");
eq(OGL.map((l) => l.key).slice(7, 10), ["lobbying", "outsidegroups", "trackers"], "outside groups: after Lobbying, before Trackers");
eq([og.label, og.state], ["Outside groups", "file"], "outside groups: label and state");
eq(og.text, "$1,500,275.30 for · $40,000 against · United Democracy Project $1,500,000 for", "outside groups: '$X for · $Y against · top group', exact figures as the FEC totals them");
eq(og.meta, "FEC independent expenditures, as of Nov 30, 2026 · 2026 cycle, Schedule E · top groups: United Democracy Project ('Udp') $1,500,000 for; Oppo Super PAC $40,000 against; Hunter Action Fund $275.30 for", "outside groups: source wording and the top three groups with their side");
ok(IE_SRC.test(og.meta), "outside groups: source line starts with the FEC wording and date");
eq(og.href, "https://www.fec.gov/data/independent-expenditures/?candidate_id=H2XX00001&two_year_transaction_period=2026", "outside groups: links the FEC independent-expenditure search");
const OGH = OG.glanceHtml("test_person", rec, {});
ok(/data-pdx-glance-line="outsidegroups" data-pdx-glance-line-state="file"><span class="pdx-glance-k">Outside groups<\/span><span class="pdx-glance-v">\$1,500,275\.30 for · \$40,000 against · United Democracy Project \$1,500,000 for<\/span><span class="pdx-glance-src"><a href="https:\/\/www\.fec\.gov\/data\/independent-expenditures\/[^"]*"[^>]*>FEC independent expenditures, as of Nov 30, 2026/.test(OGH), "outside groups: rendered with its label, text and linked source");
// A record from before `groups` existed: the largest spender stands in.
const old = JSON.parse(JSON.stringify(rec)); delete old.outside.groups;
eq(OG.outsideGroupsLine(old).text, og.text, "an older record without `groups`: the largest spender stands in");
ok(/top group: United Democracy Project \('Udp'\) \$1,500,000 for$/.test(OG.outsideGroupsLine(old).meta), "an older record: one group named");
// A person with zero: the empty state.
const ogz = OG.outsideGroupsLine(zero);
eq([ogz.state, ogz.text], ["none", "No independent expenditures reported"], "zero: the empty state");
eq(ogz.meta, "FEC independent expenditures, as of Nov 30, 2026 · 2026 cycle, Schedule E", "zero: the source wording and date");
ok(!/\$0\b/.test(ogz.text), "zero: words, not $0");
// No record, loading, failed.
eq([OG.outsideGroupsLine(null).state, OG.outsideGroupsLine(null).text], ["empty", "No campaign money file on hand"], "no record: says the file is missing, not zero");
eq(OG.outsideGroupsLine(undefined).text, "Checking the FEC file…", "loading");
eq(OG.outsideGroupsLine("error").text, "The campaign money file could not be loaded right now", "failed read");
eq([OG.exactMoney(1500000), OG.exactMoney(275.3), OG.exactMoney(1234.05), OG.exactMoney(0)], ["$1,500,000", "$275.30", "$1,234.05", "$0"], "exact figures, never rounded beyond the source");
// No other line changes: the line is new, every other line reads as before.
const noOG = (ls) => ls.filter((l) => l.key !== "outsidegroups").map((l) => JSON.stringify(l));
eq(noOG(OGL).length, 10, "outside groups: ten other lines");
eq(noOG(OG.lines("test_person", old, {})), noOG(OGL), "outside groups: the other lines are byte-identical with or without `groups`");
eq(noOG(OGL).map((l) => JSON.parse(l).key), ["totals", "from", "givers", "outside", "proisrael", "spending", "trades", "lobbying", "trackers", "office"], "outside groups: every other line is still there, in its order");
eq(T.outside, OGL.find((l) => l.key === "outside").text, "the existing Outside line is unchanged");
eq(OG.chipHtml("test_person", rec), G.chipHtml("test_person", rec), "outside groups: the chip is unchanged");

// ── 6f. "more" expanders ────────────────────────────────────────────────────
section("6f. more expanders");
const MX = glanceBox({ tracker: { state: "accepted", amount: 1234567 }, imeu: { state: "notaligned" }, fd: { state: "file", kind: "FD", year: "2025", archive: "House Clerk" } });
const LDA_REC = { v: 1, source: "LDA", pid: "test_person", cycle: "2025–26", reports: 7, amounts: true, asOf: "2026-11-30T05:00:00Z",
  search: "https://lda.gov/filings/public/filing/search/?lobbyist_covered_position=Test",
  clients: [
    { name: "ALPHA CO", firm: "FIRM ONE", reports: 3, amount: 350000 }, { name: "BETA CO", firm: "", reports: 1, amount: null },
    { name: "GAMMA CO", firm: "FIRM TWO", reports: 1, amount: 20000 }, { name: "DELTA CO", firm: "FIRM ONE", reports: 1, amount: 0 },
    { name: "EPSILON CO", firm: "FIRM THREE", reports: 1, amount: 5000 }],
  issues: [{ label: "Taxation", reports: 4 }] };
MX._setKnown("test_person", rec, null, null, LDA_REC);
const ML = MX.lines("test_person", rec, {});
const MH = MX.glanceHtml("test_person", rec, {});
const moreKeys = [...MH.matchAll(/data-pdx-glance-more="([^"]+)"/g)].map((m) => m[1]);
eq(moreKeys, ["totals", "lobbying", "outsidegroups"], "the control appears on Raised / spent, Lobbying and Outside groups — and nowhere else");
ok(!/<details class="pdx-glance-more"[^>]*\sopen/.test(MH), "collapsed by default");
eq((MH.match(/<summary>more<\/summary>/g) || []).length, 3, "each control is a one-click “more”");
const blockOf = (h, k) => { const m = new RegExp('<details class="pdx-glance-more" data-pdx-glance-more="' + k + '">([\\s\\S]*?)</details>').exec(h); return m ? m[1] : ""; };
const itemsOf = (h) => [...h.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"'));
const titlesOf = (h) => [...h.matchAll(/<div class="pdx-glance-more-h">([\s\S]*?)<\/div>/g)].map((m) => m[1]);
const whole = (v) => "$" + Math.round(v).toLocaleString("en-US");
// Raised / spent: the stored top givers and spending categories, exactly.
const mtb = blockOf(MH, "totals");
eq(titlesOf(mtb), [`Raised — top ${rec.topCommittees.length} committee givers (FEC Schedule A)`, `Spent — top ${rec.spending.length} categories (FEC Schedule B)`], "totals: givers and spending categories, titled by source");
eq(itemsOf(mtb), [
  ...rec.topCommittees.map((c) => `${c.name} ${whole(c.amount)} (${c.gifts} gift${c.gifts === 1 ? "" : "s"})`),
  ...rec.spending.map((c) => `${c.label} ${whole(c.amount)}`),
], "totals: the items match the stored record, in its order");
// Lobbying: the full stored client list.
const mlb = blockOf(MH, "lobbying");
eq(titlesOf(mlb), ["Top 5 clients (LD-2 reports)"], "lobbying: titled");
eq(itemsOf(mlb), ["ALPHA CO (via FIRM ONE) — 3 reports, $350,000 reported", "BETA CO — 1 report", "GAMMA CO (via FIRM TWO) — 1 report, $20,000 reported", "DELTA CO (via FIRM ONE) — 1 report", "EPSILON CO (via FIRM THREE) — 1 report, $5,000 reported"], "lobbying: all five stored clients, as filed");
// Outside groups: the full stored group list.
const mob = blockOf(MH, "outsidegroups");
eq(itemsOf(mob), rec.outside.groups.map((g) => `${g.name} ${MX.exactMoney(g.amount)} ${g.side === "oppose" ? "against" : "for"}`), "outside groups: the three stored groups, exact, with side");
// The closed line is untouched: without the expander, every line renders as it did.
const noMore = (h) => h.replace(/<details class="pdx-glance-more"[\s\S]*?<\/details>/g, "");
const bare = ML.map((l) => { const c = { ...l }; c.more = undefined; return c; });
eq(noMore(ML.map(MX.lineHtml).join("")), bare.map(MX.lineHtml).join(""), "collapsed, every line renders exactly as it does without detail");
eq(ML.map((l) => [l.key, l.label, l.state, l.text, l.meta, l.href, l.check]), bare.map((l) => [l.key, l.label, l.state, l.text, l.meta, l.href, l.check]), "the closed wording, source and link of every line are unchanged");
eq(ML.find((l) => l.key === "totals").text, T.totals, "totals: the closed line reads as before");
eq(ML.find((l) => l.key === "lobbying").text, "7 reports · ALPHA CO · Taxation", "lobbying: the closed line reads as before");
eq(ML.find((l) => l.key === "outsidegroups").text, og.text, "outside groups: the closed line reads as before");
// Empty lines stay empty: no control.
for (const [what, h] of [["no record", MX.glanceHtml("nobody", null, {})], ["loading", MX.glanceHtml("nobody2", undefined, {})], ["failed", MX.glanceHtml("nobody", "error", {})], ["zero", MX.glanceHtml("zeroish", zero, {})]]) {
  ok(!/pdx-glance-more/.test(h), `${what}: no line shows the control`);
}
eq(MX.moreHtml({ key: "x", state: "none", more: [{ title: "t", items: ["a"] }] }), "", "a line without a file never shows the control");
eq(MX.moreHtml({ key: "x", state: "file", more: [{ title: "t", items: [] }] }), "", "a file line with no stored detail shows no control");
ok(!/pdx-glance-more/.test(HG.glanceHtml("hand_person", null, {})), "hand file: no control (the engine holds no detail)");
ok(!/fetch\(/.test(MX.moreHtml.toString()), "opening it fetches nothing");

section("7. the FEC chip, the AIPAC Tracker chip, and the stage layout");
const chip = G.chipHtml("test_person", rec);
eq(strip(chip), "|💰|$2.68M raised|·|FEC 2026|", "the chip: FEC raised total and cycle");
ok(/data-pdx-mchip-lane="fec" data-pdx-mchip-state="file"/.test(chip), "the chip's lane and state");
ok(/aria-label="Campaign money: raised \$2,682,267 in the 2026 cycle, reports through Oct 14, 2026, as filed with the FEC\./.test(chip), "the chip's accessible name carries the full figure and date");
eq(strip(G.chipHtml("nobody", null)), "|💰|No campaign money file on hand|", "the chip's empty state");
eq(strip(G.chipHtml("nobody", undefined)), "|💰|Checking the FEC file…|", "the chip's loading state");
const PFF = R("profiles-full.js");
eq((PFF.match(/PDXMoneyGlance\.chipMount\(id\)/g) || []).length, 1, "the letterhead mounts the FEC chip, once");
ok(/\(window\.PDXMoneyGlance && typeof window\.PDXMoneyGlance\.chipMount === 'function'\) \? window\.PDXMoneyGlance\.chipMount\(id\) : ''/.test(PFF), "the FEC mount is guarded");
eq((PFF.match(/PDXAipac\.trackerChipMount\(id\)/g) || []).length, 1, "the letterhead mounts the AIPAC Tracker chip, once");
ok(/\(window\.PDXAipac && typeof window\.PDXAipac\.trackerChipMount === 'function'\) \? window\.PDXAipac\.trackerChipMount\(id\) : ''/.test(PFF), "the AIPAC Tracker mount is guarded");
for (const gone of ["PDXFinanceLane.letterheadChipMount(id)", "PDXFinanceLane.wealthLetterheadChipMount(id, p)", "PDXAipac.chipMount(id)", "PDXAipac.trackerHtml(id)"]) {
  ok(!PFF.includes(gone), `the letterhead no longer mounts ${gone}`);
}
ok(PFF.indexOf("PDXMoneyGlance.chipMount(id)") < PFF.indexOf("PDXAipac.trackerChipMount(id)"), "the FEC chip sits before the AIPAC Tracker chip");
{
    // Person pages intentionally show no party label. Check containment in the
    // identity block and its pill row, rather than relying on a party pill.
    const identityStart = PFF.indexOf('<div class="profile-hero-id">');
    const rowStart = identityStart < 0 ? -1 : PFF.indexOf('<div class="profile-meta">', identityStart);
    const rowEnd = rowStart < 0 ? -1 : PFF.indexOf('</div>', rowStart);
    const identityEnd = rowEnd < 0 ? -1 : PFF.indexOf('</div>', rowEnd + 6);
    const mgAt = PFF.indexOf('PDXMoneyGlance.chipMount(id)');
    const atAt = PFF.indexOf('PDXAipac.trackerChipMount(id)');
    const nameAt = identityStart < 0 ? -1 : PFF.indexOf('<h2 class="profile-name">', identityStart);
    ok(identityStart >= 0 && nameAt > identityStart && rowStart > nameAt && rowEnd > rowStart && identityEnd > rowEnd
      && PFF.slice(rowEnd + 6, identityEnd).trim() === ''
      && mgAt > rowStart && mgAt < rowEnd && atAt > mgAt && atAt < rowEnd,
      "the AIPAC Tracker chip sits in the pill row, after the FEC chip");
    ok(!/class="[^"\n]*\bprofile-party\b/.test(PFF), "the person page shows no party label (site rule)");
  }

// The Money stage: glance first, every old block under Full breakdown.
const win = makeSandbox();
const ctx = vm.createContext(win);
vm.runInContext(R("cmp-data.js"), ctx, { filename: "cmp-data.js" });
win.PROFILES = win.CMP_DATA;
win._FTM_BY_ID = {};
vm.runInContext(R("pdx-finance.js"), ctx, { filename: "pdx-finance.js" });
vm.runInContext(R("finance-lane.js"), ctx, { filename: "finance-lane.js" });
vm.runInContext(R("ftm-data.js"), ctx, { filename: "ftm-data.js" });
const pid = Object.keys(win.CMP_DATA)[0];
win.PDXMoneyGlance._setKnown(pid, rec);
const sec = String(win._pdxFundingSection(pid, win.CMP_DATA[pid]) || "");
const gAt = sec.indexOf('id="pdx-money-glance"'), dAt = sec.indexOf('<details class="pdx-money-full"');
ok(gAt > 0 && dAt > gAt, "the glance leads the Money stage, the Full breakdown follows");
ok(/<summary>Full breakdown<\/summary>/.test(sec), "the disclosure is labelled “Full breakdown”");
const full = sec.slice(dAt);
ok(full.includes('data-pdx-money-block="filings"') && full.includes('id="pdxsec-wealth"'), "Campaign filings and the disclosures block sit under Full breakdown");
ok(/Raised \$2\.68M/.test(strip(sec.slice(gAt, dAt))), "the stage's glance reads the engine record");
const PCJ = R("person-coverage.js");
ok(/querySelector\('\.pdxsp-stage-money \.pdx-money-full'\)/.test(PCJ), "Committee money is placed under Full breakdown");
ok(!/FTM_FUNDING|FTM_FEC_SUMMARY|_FTM_BY_ID/.test(GLANCE_SRC.replace(/\/\*[\s\S]*?\*\//g, "")), "the glance reaches the hand file only through accessors, never the raw tables");
const SW = R("sw.js");
ok(Number((/const CACHE_VERSION = 'v(\d+)';/.exec(SW) || [, 0])[1]) >= 617 && !SW.includes("money-glance"), "the shell moved; the precache list is unchanged");
ok(R("person.html").includes('<script defer src="/finance-lane.js"></script>'), "person.html loads the money lane that carries the glance");
ok(R("index.html").includes('<script type="text/plain" data-pdx-lazy="money" src="/finance-lane.js"></script>'), "index.html lists the money lane for its lazy loader");
ok(GLANCE_SRC.length > 5000 && GLANCE_SRC.startsWith("/*"), "the glance block is found inside finance-lane.js");

// The cycle turns over on Jan 1 in Washington. From 6 PM Central on Dec 31 the
// UTC date is already Jan 1, but it is still Dec 31 in Washington.
eq(currentCycle(new Date("2027-01-01T01:07:00Z")), 2026, "Dec 31 evening Central (Jan 1 UTC): still the 2026 cycle");
eq(currentCycle(new Date("2027-01-01T04:59:00Z")), 2026, "11:59 PM Eastern Dec 31: still the 2026 cycle");
eq(currentCycle(new Date("2027-01-01T05:00:00Z")), 2028, "midnight Eastern Jan 1: the 2028 cycle begins");

console.log(`\n${fail ? "FAIL" : "OK"} — ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
