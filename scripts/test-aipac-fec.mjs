#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-aipac-fec.mjs — the scheduled AIPAC PAC / United Democracy Project pull:
// the parser, the FEC-candidate-id matcher, paging, the record and its wiring.
//
//   · Parser: AIPAC PAC's own line-11C gifts net per candidate committee;
//     earmarks and memo rows are left out and counted; UDP's Schedule E rows
//     count once per transaction_id (the periodic report over the 24/48-hour
//     notice), support / oppose exactly as filed. Fixtures are real OpenFEC
//     pages (scripts/fixtures/aipac-fec/).
//   · Matcher: by FEC candidate id only — a same-name row with another id stays
//     unmatched, an id that maps to two profiles stays unmatched with a reason.
//   · Paging, the time budget, and failure never writing a partial record.
//   · Wiring: the cron, its off switch, its heartbeat, /admin's Money card and
//     the person-coverage field; no scoring or Locker module is touched.
//
//   node scripts/test-aipac-fec.mjs
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import * as C from "../netlify/lib/aipac-fec-core.mjs";
import { makeGetter } from "../netlify/lib/fec-engine-core.mjs";
import { engineJobsStatus } from "../netlify/lib/system-summary.mjs";
import { SWITCH_BY_NAME } from "../netlify/lib/runtime-switches.mjs";
import { HEARTBEAT_JOBS } from "../netlify/lib/engine-heartbeat.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => fs.readFileSync(path.join(root, f), "utf8");
const FX = (f) => JSON.parse(R(`scripts/fixtures/aipac-fec/${f}`)).results;
const SA = FX("schedule-a-aipac-pac-2026-page1.json");
const SE = FX("schedule-e-udp-2026-page1.json");
const IDS = JSON.parse(R("db/person-fec-ids.json")).people;

let passed = 0, failures = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failures++; console.log(`  ✗ ${name}\n    ${e.stack || e.message}`); }
};

console.log("test-aipac-fec");

await t("committee ids are the two verified FEC ids", () => {
  assert.equal(C.AIPAC_PAC_ID, "C00797670");
  assert.equal(C.UDP_ID, "C00799031");
  assert.deepEqual(C.COMMITTEES.map((c) => c.id), ["C00797670", "C00799031"]);
  for (const c of C.COMMITTEES) assert.equal(c.url, `https://www.fec.gov/data/committee/${c.id}/`);
});

await t("cycles: the one just ended and the one under way", () => {
  assert.deepEqual(C.cyclesFor(new Date("2026-12-04T12:00:00Z")), [2024, 2026]);
  assert.deepEqual(C.cyclesFor(new Date("2027-03-01T12:00:00Z")), [2026, 2028]);
});

await t("direct: real page — earmarks and memo rows out, the rest netted per candidate committee", () => {
  const d = C.directFrom(SA, 2026);
  assert.equal(d.excluded.rows, 16);
  assert.equal(d.excluded.amount, 169684);
  assert.equal(d.rows.length, 77);
  assert.equal(d.rows.reduce((s, r) => s + r.count, 0), 84);
  assert.equal(d.rows.reduce((s, r) => s + r.amount, 0), 420000);
  assert.ok(d.rows.every((r) => r.committeeId === "C00797670" && r.kind === "direct" && r.side === null && r.cycle === 2026 && r.amount > 0));
  // The $34,250 row typed "EARMARKED CONTRIBUTIONS" (no memo text) is not the PAC's own gift.
  assert.ok(!d.rows.some((r) => r.amount === 34250));
  const torres = d.rows.find((r) => r.candidateIds.includes("H4CA35031"));
  assert.equal(torres, undefined, "Norma Torres's committee only has earmark rows on this page");
});

await t("direct: refunds net, a net at or below zero is not listed, wrong contributors and individuals are ignored", () => {
  const row = (o) => ({ contributor_id: "C00797670", committee_id: "C00111111", contribution_receipt_amount: 5000, contribution_receipt_date: "2026-03-02T00:00:00", line_number: "11C", entity_type: "COM", memo_code: null, memo_text: null, receipt_type_full: "CONTRIBUTION", committee: { name: "FRIENDS OF A", candidate_ids: ["H0AA00001"] }, ...o });
  const d = C.directFrom([
    row({}), row({ contribution_receipt_amount: -2000, contribution_receipt_date: "2026-04-01" }),
    row({ committee_id: "C00222222", committee: { name: "B FOR SENATE", candidate_ids: ["S0BB00002"] } }),
    row({ committee_id: "C00222222", contribution_receipt_amount: -5000, committee: { name: "B FOR SENATE", candidate_ids: ["S0BB00002"] } }),
    row({ contributor_id: "C00247403", committee_id: "C00333333" }),
    row({ entity_type: "IND", committee_id: "C00444444" }),
    row({ line_number: "11AI", committee_id: "C00555555" }),
    row({ memo_text: "EARMARKED CONDUIT DETAILS", committee_id: "C00666666" }),
    row({ memo_code: "X", committee_id: "C00777777" }),
  ], 2026);
  assert.equal(d.rows.length, 1);
  assert.equal(d.rows[0].amount, 3000);
  assert.equal(d.rows[0].count, 2);
  assert.equal(d.rows[0].lastDate, "2026-04-01");
  assert.deepEqual(d.rows[0].candidateIds, ["H0AA00001"]);
  assert.equal(d.excluded.rows, 2);
});

await t("outside: real page — one count per transaction_id, support / oppose as filed", () => {
  assert.equal(SE.length, 100);
  assert.equal(new Set(SE.map((r) => r.transaction_id)).size, 50, "the page holds each transaction twice (F3X and F24)");
  const o = C.outsideFrom(SE, "C00799031", 2026);
  assert.equal(o.rows.length, 10);
  assert.equal(o.skipped, 0);
  assert.equal(o.rows.reduce((s, r) => s + r.count, 0), 50, "every transaction once");
  assert.equal(Math.round(o.rows.reduce((s, r) => s + r.amount, 0) * 100) / 100, 46987709.51);
  const top = o.rows.slice().sort((a, b) => b.amount - a.amount)[0];
  assert.equal(top.candidateId, "S6MI00418");
  assert.equal(top.side, "oppose");
  assert.equal(top.amount, 19571405.77);
  assert.equal(top.count, 12);
  assert.equal(top.candidateName, "Abdul El-Sayed");
  assert.equal(top.state, "MI");
  assert.ok(top.filings.length && top.filings.every((u) => /^https:\/\/docquery\.fec\.gov\//.test(u)));
});

await t("outside: the periodic report wins over its notice; a notice with no report still counts; memo rows and other committees do not", () => {
  const e = (o) => ({ committee_id: "C00799031", candidate_id: "H0AA00001", candidate_name: "DOE, JANE", support_oppose_indicator: "S", expenditure_amount: 1000, expenditure_date: "2026-05-01", is_notice: false, memo_code: null, transaction_id: "T1", ...o });
  const o = C.outsideFrom([
    e({ is_notice: true, expenditure_amount: 999 }), e({}),                      // same transaction: F24 then F3X
    e({ transaction_id: "T2", is_notice: true, expenditure_amount: 250, support_oppose_indicator: "O" }), // notice only
    e({ transaction_id: "T3", memo_code: "X" }),
    e({ transaction_id: "T4", committee_id: "C00000000" }),
    e({ transaction_id: "T5", support_oppose_indicator: null }),
  ], "C00799031", 2026);
  assert.equal(o.skipped, 1);
  const sup = o.rows.find((r) => r.side === "support"), opp = o.rows.find((r) => r.side === "oppose");
  assert.deepEqual([sup.amount, sup.count], [1000, 1]);
  assert.deepEqual([opp.amount, opp.count], [250, 1]);
  assert.equal(o.rows.length, 2);
});

await t("matcher: by FEC candidate id only, never a name", () => {
  const people = { jane_doe: { fec: ["H0AA00001", "S0AA00009"] }, sam_roe: { fec: ["H0BB00002"] }, twin_one: { fec: ["H0CC00003"] }, twin_two: { fec: ["H0CC00003"] } };
  const ix = C.idIndex(people);
  assert.deepEqual(C.matchRow(["S0AA00009"], ix), { pid: "jane_doe", candidateId: "S0AA00009" });
  assert.deepEqual(C.matchRow(["H0XX00000", "H0BB00002"], ix), { pid: "sam_roe", candidateId: "H0BB00002" });
  // Someone with the same name as a roster member but another candidate id is not matched.
  const same = C.matchRow(["H0ZZ99999"], ix);
  assert.equal(same.pid, null);
  assert.match(same.reason, /not on the PolitiDex roster map/);
  const amb = C.matchRow(["H0CC00003"], ix);
  assert.equal(amb.pid, null);
  assert.match(amb.reason, /more than one profile \(twin_one, twin_two\)/);
  assert.equal(C.matchRow([], ix).pid, null);
  assert.ok(!/name/i.test(C.matchRow.toString().replace(/candidateIds|no candidate id|PolitiDex roster map/g, "")), "matchRow reads ids only");
});

await t("record: matched and unmatched are both kept, totals add up, links point at fec.gov", () => {
  const people = { el_sayed_test: { fec: ["S6MI00418"] } };
  const rec = C.buildRecord({
    pulled: [
      { kind: "direct", committeeId: "C00797670", cycle: 2026, raw: SA },
      { kind: "outside", committeeId: "C00799031", cycle: 2026, raw: SE },
    ],
    ids: people, cycles: [2024, 2026], now: new Date("2026-12-04T20:00:00Z"),
  });
  assert.ok(C.isRecord(rec));
  assert.equal(rec.asOf, "2026-12-04T20:00:00.000Z");
  assert.equal(rec.counts.rows, 87);
  assert.equal(rec.counts.matched, 1);
  assert.equal(rec.counts.unmatched, 86);
  assert.equal(rec.counts.people, 1);
  assert.equal(rec.totals.C00797670[2026].direct, 420000);
  assert.equal(Math.round((rec.totals.C00799031[2026].oppose + rec.totals.C00799031[2026].support) * 100) / 100, 46987709.51);
  assert.ok(rec.rows.filter((r) => !r.pid).every((r) => r.unmatchedReason));
  const m = rec.rows.find((r) => r.pid);
  assert.equal(m.pid, "el_sayed_test");
  assert.equal(m.links.candidate, "https://www.fec.gov/data/candidate/S6MI00418/?cycle=2026");
  assert.match(m.links.filings, /^https:\/\/www\.fec\.gov\/data\/independent-expenditures\/\?committee_id=C00799031&candidate_id=S6MI00418/);
  for (const r of rec.rows) assert.match(r.links.committee, /^https:\/\/www\.fec\.gov\/data\/committee\/C\d{8}\/$/);
  // Served slice: only that person's rows, never another person's.
  const s = C.servedFor(rec, "el_sayed_test");
  assert.equal(s.rows.length, 1);
  assert.equal(s.asOf, rec.asOf);
  assert.equal(C.servedFor(rec, "someone_else"), null);
  assert.equal(C.servedFor(null, "el_sayed_test"), null);
  const sum = C.summaryOf(rec, { unmatchedLimit: 5 });
  assert.equal(sum.unmatched.length, 5);
  assert.equal(sum.counts.unmatched, 86);
});

await t("paging: keyset indexes pass through, a short page ends it, and it never loops forever", async () => {
  const calls = [];
  const get = async (p, params) => {
    calls.push(params);
    const n = calls.length;
    return { results: Array.from({ length: n < 3 ? C.PAGE_SIZE : 7 }, (_, i) => ({ i, n })), pagination: { last_indexes: { last_index: `idx${n}`, last_contribution_receipt_amount: 100 - n } } };
  };
  const rows = await C.pageAll(get, "/schedules/schedule_a/", { contributor_id: "C00797670" });
  assert.equal(rows.length, 207);
  assert.equal(calls.length, 3);
  assert.equal(calls[0].last_index, undefined);
  assert.equal(calls[1].last_index, "idx1");
  assert.equal(calls[1].last_contribution_receipt_amount, 99);
  assert.equal(calls[2].last_index, "idx2");
  assert.ok(calls.every((c) => c.per_page === 100 && c.contributor_id === "C00797670"));
  const endless = async () => ({ results: Array.from({ length: C.PAGE_SIZE }, () => ({})), pagination: { last_indexes: { last_index: "x" } } });
  await assert.rejects(() => C.pageAll(endless, "/x", {}), /needs more than/);
  await assert.rejects(() => C.pageAll(endless, "/x", {}, { deadline: Date.now() - 1 }), /time budget/);
  await assert.rejects(() => C.pageAll(endless, "/x", {}, { meter: { remaining: 3 } }), /rate limit/);
});

await t("pull: asks OpenFEC for the right committee, cycle and schedule; any failed stream fails the whole pull", async () => {
  const seen = [];
  const mk = (failOn) => async (p, params) => {
    seen.push({ p, ...params });
    if (failOn && p.includes(failOn)) throw new Error(`OpenFEC ${p} HTTP 429`);
    if (p === "/schedules/schedule_a/") return { results: params.two_year_transaction_period === 2026 ? SA.slice(0, 40) : [], pagination: {} };
    return { results: params.committee_id === "C00799031" && params.cycle === 2026 ? SE.slice(0, 40) : [], pagination: {} };
  };
  const rec = await C.pullAipacFec({ get: mk(), ids: IDS, cycles: [2024, 2026], now: new Date("2026-12-04T20:00:00Z") });
  assert.equal(seen.length, 6);
  const a = seen.filter((s) => s.p === "/schedules/schedule_a/");
  assert.deepEqual(a.map((s) => s.two_year_transaction_period).sort(), [2024, 2026]);
  assert.ok(a.every((s) => s.contributor_id === "C00797670" && s.line_number === "F3-11C"));
  const e = seen.filter((s) => s.p === "/schedules/schedule_e/");
  assert.deepEqual(e.map((s) => `${s.committee_id}:${s.cycle}`).sort(), ["C00797670:2024", "C00797670:2026", "C00799031:2024", "C00799031:2026"]);
  assert.ok(e.every((s) => s.most_recent === "true"));
  assert.ok(C.isRecord(rec) && rec.counts.rows > 0);
  await assert.rejects(() => C.pullAipacFec({ get: mk("schedule_e"), ids: IDS, cycles: [2024, 2026] }), /429/);
  // Sequential mode (the throttled-key dry run) reads the same streams one by one.
  seen.length = 0;
  await C.pullAipacFec({ get: mk(), ids: IDS, cycles: [2026], sequential: true });
  assert.equal(seen.length, 3);
});

await t("getter: the key rides as api_key, never in the record", async () => {
  let url = "";
  const get = makeGetter(async (u) => { url = u; return { ok: true, headers: { get: () => null }, json: async () => ({ results: [] }) }; }, "TESTKEY");
  await get("/schedules/schedule_e/", { committee_id: "C00799031" });
  assert.match(url, /api_key=TESTKEY/);
  assert.match(url, /committee_id=C00799031/);
  const rec = C.buildRecord({ pulled: [], ids: IDS, cycles: [2026] });
  assert.ok(!JSON.stringify(rec).includes("api_key"));
});

await t("record is only written whole: a bad stored value is not a record", async () => {
  assert.ok(!C.isRecord(null) && !C.isRecord({}) && !C.isRecord({ version: 2, asOf: "x", rows: [], cycles: [] }));
  assert.equal(await C.readRecord({ get: async () => "not json" }), null);
  const good = C.buildRecord({ pulled: [], ids: IDS, cycles: [2026] });
  assert.ok(C.isRecord(await C.readRecord({ get: async () => JSON.stringify(good) })));
});

await t("cron: hourly with a 20-hour freshness skip, own key, own switch, heartbeat, and the failure path keeps the old record", () => {
  const src = R("netlify/functions/aipac-fec-cron.mts");
  assert.match(src, /schedule: "37 \* \* \* \*"/);
  assert.ok(src.includes("process.env.FEC_API_KEY"));
  assert.ok(!/DEMO_KEY/.test(src) && !/DEMO_KEY/.test(R("netlify/lib/aipac-fec-core.mjs")), "the demo key is for local dry runs only");
  assert.ok(src.includes('await switchedEnv()') && src.includes('swEnv.AIPAC_FEC_DISABLED === "1"'));
  assert.ok(SWITCH_BY_NAME.AIPAC_FEC_DISABLED && SWITCH_BY_NAME.AIPAC_FEC_DISABLED.engine === "money");
  assert.ok(src.includes('recordEngineHeartbeat(hb, "aipac-fec"'));
  assert.ok(HEARTBEAT_JOBS.includes("aipac-fec"));
  // setJSON comes after pullAipacFec resolves, and the catch only records the failure.
  assert.ok(src.indexOf("pullAipacFec(") < src.indexOf(".setJSON("));
  assert.match(src, /catch \(e: any\) \{[^]*?await fail\(/);
  assert.ok(!/blob.*delete|\.delete\(/i.test(src));
});

await t("cron and core touch no scoring, Locker, stance or ground-truth module", () => {
  for (const f of ["netlify/functions/aipac-fec-cron.mts", "netlify/lib/aipac-fec-core.mjs", "scripts/aipac-fec-dryrun.mjs"]) {
    const imports = [...R(f).matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]).join("\n");
    assert.ok(!/locker|stance|score|ground|publish|promot|raw-ingest/i.test(imports), `${f}: ${imports}`);
  }
});

await t("person-coverage serves aipacFec in both reads", () => {
  const src = R("netlify/functions/person-coverage.mts");
  assert.ok(src.includes("aipacFec,"));
  assert.ok(/fields: "money", funding: fundingFor\(pid, fundingFile\), fec, aipacFec, trades, lobbying/.test(src));
  assert.ok(src.includes('getStore(AIPAC_FEC_STORE)'));
});

await t("/admin Money card: an AIPAC part from the run record — green, stale, failed, never run", () => {
  const now = Date.parse("2026-12-05T12:00:00Z");
  const part = (hb) => engineJobsStatus({ fec: { runs: [] }, aipac: hb ? { hb } : null }, now).money.parts.find((p) => p.key === "aipac");
  const hb = (o) => ({ job: "aipac-fec", last_started: "2026-12-05T11:37:00Z", last_finished: "2026-12-05T11:37:09Z", ok: true, counts: { rows: 300, matched: 120, unmatched: 180 }, error: null, last_ok_at: "2026-12-05T11:37:09Z", consecutive_failures: 0, ...o });
  assert.equal(part(null).tone, "none");
  assert.equal(part(hb({})).tone, "green");
  assert.equal(part(hb({ last_finished: "2026-12-02T11:37:09Z" })).tone, "yellow");
  assert.equal(part(hb({ last_finished: "2026-11-25T11:37:09Z" })).tone, "red");
  const failed = part(hb({ ok: false, error: "FEC_API_KEY is not set in Netlify", consecutive_failures: 1 }));
  assert.equal(failed.tone, "yellow");
  assert.match(failed.status, /FEC_API_KEY is not set/);
  assert.equal(part(hb({ ok: false, consecutive_failures: 3 })).tone, "red");
  assert.match(R("admin-engines.js"), /aipac: 'AIPAC_FEC_DISABLED'/);
});

console.log(`\n${passed} passed, ${failures} failed`);
if (failures) process.exit(1);
