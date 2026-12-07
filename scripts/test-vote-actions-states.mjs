#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vote-actions-states.mjs — the state legislature votes lane (Open States)
// ─────────────────────────────────────────────────────────────────────────────
// Bundles netlify/lib/vote-actions-states.ts with esbuild and runs it against
// fixture Open States responses, an in-memory doc store and repo. Pins:
//   1. parsing: floor votes only, ids not names, vote words, kinds, row keys
//   2. the run: request reservation before every fetch, daily budget, pacing,
//      rotation, 429 handling, a lost reservation sends nothing, no key = no-op
//   3. federal isolation: every federal read in vote-actions-db.ts filters
//      jurisdiction = 'us'; no pdx_action_bills write; no vr_* / Locker / stance import
//   4. dashboard: default-off enable switch, daily request switch, the card,
//      the summary part, the cron is scheduled and off unless switched on
//   node scripts/test-vote-actions-states.mjs   (no database, no network)
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; console.log(`  ✓ ${m}`); } else { failed++; console.log(`  ✗ ${m}`); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? m : `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (s) => console.log(`\n${s}`);

const dir = mkdtempSync(join(tmpdir(), "va-states-"));
const out = join(dir, "s.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vote-actions-states.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
const S = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const A = "ocd-person/11111111-1111-1111-1111-111111111111", B = "ocd-person/22222222-2222-2222-2222-222222222222", X = "ocd-person/33333333-3333-3333-3333-333333333333";
const MAP = { [A]: { pid: "alice_ga", state: "GA", chamber: "house" }, [B]: { pid: "bob_ga", state: "GA", chamber: "house" }, [X]: { pid: "xena_pa", state: "PA", chamber: "house" } };
const vote = (id, org, extra = {}) => ({
  id, organization: { classification: org }, start_date: "2025-03-04", motion_text: "Third Reading", motion_classification: ["passage"], result: "pass",
  sources: [{ url: "https://www.legis.ga.gov/api/vote/1" }],
  votes: [
    { option: "yes", voter_name: "Alice", voter: { id: A, name: "Alice A", party: "Republican" } },
    { option: "no", voter_name: "Bob", voter: { id: B, name: "Bob B", party: "Democratic" } },
    { option: "excused", voter_name: "Carol", voter: null },
    { option: "other", voter_name: "Dan", voter: null },
    { option: "yes", voter_name: "Xena", voter: { id: X, name: "Xena", party: "Republican" } },
  ], ...extra,
});
const BILL = { id: "ocd-bill/x", session: "2025_26", identifier: "HB 123", title: "Relating to public school funding", classification: ["bill"], subject: ["Education"], openstates_url: "https://openstates.org/ga/bills/2025_26/HB123/",
  votes: [vote("ocd-vote/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", "lower"), vote("ocd-vote/aaaaaaaa-bbbb-cccc-dddd-ffffffffffff", "committee")] };

section("parsing");
const p = S.rollsFromBill(BILL, "ga", MAP, (u) => `openstates/ga/${u}/t.json`);
eq(p.rolls.length, 1, "committee vote skipped, floor vote kept");
ok(p.skipped["not a floor vote (committee or other body)"] === 1, "committee skip is counted by reason");
const rows = p.rolls[0].rows;
eq(rows.map((r) => r.vote), ["yes", "no", "not_voting", "yes"], "yes / no / excused→not_voting; 'other' row skipped, not flattened");
eq(rows.map((r) => r.politicianId), ["alice_ga", "bob_ga", null, null], "mapped by Open States id; no id → no politician; a map row from another state is never used");
eq(rows[2].memberIdScheme + "|" + rows[2].memberId, "openstates-name|house:carol", "unmatched voter kept by name under its own scheme");
ok(rows.every((r) => r.jurisdiction === "ga" && r.chamber === "house" && r.congress === 2025 && r.state === "GA"), "jurisdiction = state code, chamber, year in congress (never a Congress number)");
const k = S.voteKeyParts("ocd-vote/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
ok(rows.every((r) => r.session === k.session && r.rollNumber === k.roll) && k.session < 2 ** 31 && k.roll < 2 ** 31 && k.session > 0, "session / roll from the vote UUID, positive int4");
eq(S.voteKeyParts("not-a-vote"), null, "a bad vote id gives no key");
eq(rows[0].billKey, "ga-2025_26-hb123", "bill key carries state + session + identifier");
eq(rows[0].voteKind + "|" + rows[0].isProcedural, "passage|false", "Open States 'passage' classification → passage");
eq(rows[0].rawRef, "openstates/ga/aaaaaaaabbbbccccddddeeeeeeeeeeee/t.json", "raw_ref points at the stored payload");
ok(rows[0].topicTags.length >= 0 && typeof rows[0].taggerVersion === "string", "tags come from the shared tagger");
eq(S.stateVoteKind({ motion_text: "Second Reading", motion_classification: [] }).voteKind, "unknown", "unnamed state motion stays unknown (not the federal passage catch-all)");
eq(S.stateVoteKind({ motion_classification: ["amendment-passage"] }).voteKind, "amendment", "amendment classification");
eq(S.floorChamber({ classification: "legislature" }, "ne"), "senate", "Nebraska unicameral counts as senate");
eq(S.floorChamber({ classification: "legislature" }, "ga"), null, "'legislature' elsewhere is not a floor chamber");
eq(S.pickSessions([{ identifier: "2024", start_date: "2024-01-08" }, { identifier: "2026", start_date: "2026-01-12" }, { identifier: "2025", start_date: "2025-01-13" }], new Date("2025-12-02T00:00:00Z")), ["2025", "2024"], "newest started sessions first; a future session is not worked");
eq(S.statesFromEnv("ga, pa,zz,ga"), ["ga", "pa"], "state allowlist: known codes, no repeats");
eq(S.statesFromEnv("").length, 50, "default is all 50 states");
eq([S.dailyLimitFromEnv("150"), S.dailyLimitFromEnv("0"), S.dailyLimitFromEnv("x")], [150, 200, 200], "daily limit parse");

section("the run");
function memDocs() {
  let doc = null, etag = 0, steal = false;
  return {
    get doc() { return doc; },
    stealNext() { steal = true; },
    load: async () => ({ doc, etag: doc ? String(etag) : null }),
    save: async (d, e) => {
      if (steal) { steal = false; etag++; return { ok: false, etag: e }; }
      if ((doc ? String(etag) : null) !== e) return { ok: false, etag: e };
      doc = JSON.parse(JSON.stringify(d)); etag++; return { ok: true, etag: String(etag) };
    },
  };
}
function fakeApi(log) {
  return async (url, opts) => {
    log.push({ url, key: opts?.headers?.["X-API-KEY"] });
    if (url.includes("/jurisdictions/")) return new Response(JSON.stringify({ legislative_sessions: [{ identifier: "2025_26", start_date: "2025-01-13" }] }), { status: 200 });
    return new Response(JSON.stringify({ results: [BILL], pagination: { max_page: 1 } }), { status: 200 });
  };
}
let clock = Date.parse("2026-12-03T01:00:00Z");
const now = () => new Date(clock);
const sleeps = [];
const sleep = async (ms) => { sleeps.push(ms); clock += ms; };
const docs = memDocs(); const calls = []; const written = []; const raw = {};
const base = { apiKey: "k", fetch: fakeApi(calls), docs, upsertVotes: async (r) => { written.push(r); return { inserted: r.length, revised: 0 }; }, rawStore: { setJSON: async (key, v) => { raw[key] = v; } }, personMap: MAP, states: ["ga", "pa"], now, sleep };
let r = await S.runStatesLane({ ...base });
eq(r.summary.requests, 3, "three requests per run");
ok(calls[0].url.includes("/jurisdictions/") && calls[1].url.includes("/bills?") && calls[1].url.includes("include=votes") && calls[1].url.includes("session=2025_26"), "sessions first, then bills with votes for the newest session");
ok(calls.every((c) => c.key === "k" && !c.url.includes("apikey")), "key sent in the X-API-KEY header, never in the URL");
ok(sleeps.length >= 2 && sleeps.every((s) => s >= 6000), "requests at least 6.5 s apart (free key: 10 a minute)");
eq(docs.doc.budget.used, 3, "every request reserved in the ledger");
ok(written.length >= 1 && written.flat().every((x) => x.jurisdiction === "ga" || x.jurisdiction === "pa"), "rows written through the shared upsert");
ok(Object.keys(raw).length >= 1 && Object.values(raw)[0].vote.id.startsWith("ocd-vote/"), "raw payload keeps the Open States vote id");
ok(docs.doc.states.ga.pids.includes("alice_ga"), "legislators found are tracked per state for the dashboard");

// budget
const d2 = memDocs(); const c2 = [];
await S.runStatesLane({ ...base, docs: d2, fetch: fakeApi(c2), dailyLimit: 2 });
eq(c2.length, 2, "daily limit stops the run");
const c2b = [];
r = await S.runStatesLane({ ...base, docs: d2, fetch: fakeApi(c2b), dailyLimit: 2 });
eq([c2b.length, r.summary.stopped_by], [0, "daily request budget used"], "no request once today's budget is used");
clock += 24 * 3600_000;
const c2c = [];
await S.runStatesLane({ ...base, docs: d2, fetch: fakeApi(c2c), dailyLimit: 2 });
eq(c2c.length, 2, "budget resets on the next UTC day");

// lost reservation → nothing sent
const d3 = memDocs(); const c3 = [];
d3.stealNext();
r = await S.runStatesLane({ ...base, docs: d3, fetch: fakeApi(c3) });
eq([c3.length, r.summary.stopped_by], [0, "could not reserve a request"], "another run holds the doc → no request sent (fail closed)");

// 429
const d4 = memDocs(); const c4 = [];
r = await S.runStatesLane({ ...base, docs: d4, fetch: async (u) => { c4.push(u); return new Response("exceeded daily limit", { status: 429 }); } });
eq([c4.length, r.summary.stopped_by], [1, "Open States daily limit"], "a daily 429 stops the run");
eq(d4.doc.budget.used, 200, "and marks today's budget used");

// 4xx on one state moves on
const d5 = memDocs(); const c5 = [];
r = await S.runStatesLane({ ...base, docs: d5, fetch: async (u) => { c5.push(u); return new Response("nope", { status: 404 }); } });
eq(c5.length, 3, "a 404 on one state does not stall the run");
ok(d5.doc.idx !== 0 || c5.some((u) => u.includes("state:pa")), "rotation moves to the next state");

// rejected key stops at once
const d7 = memDocs(); const c7 = [];
r = await S.runStatesLane({ ...base, docs: d7, fetch: async (u) => { c7.push(u); return new Response("bad key", { status: 403 }); } });
eq([c7.length, /rejected the key/.test(r.summary.stopped_by)], [1, true], "a rejected key (403) stops the run instead of burning the budget");
ok(S.sessionsUrl("nc").endsWith("/jurisdictions/ocd-jurisdiction/country:us/state:nc/government?include=legislative_sessions"), "sessions URL uses the documented unencoded path");

// no key
const c6 = [];
r = await S.runStatesLane({ ...base, apiKey: "", fetch: fakeApi(c6) });
eq([c6.length, r.summary.stopped_by], [0, "no OPENSTATES_API_KEY"], "no key → no request");

section("federal isolation");
const dbSrc = read("netlify/lib/vote-actions-db.ts");
const fnBody = (name) => { const i = dbSrc.indexOf(`export async function ${name}`); return dbSrc.slice(i, dbSrc.indexOf("\nexport ", i + 10)); };
for (const fn of ["voteActionsForPolitician", "voteActionsForBill", "billKeyForRoll", "recentRolls", "rollPublishStats", "billPublishStats"]) ok(/jurisdiction(\s*=\s*'us'|, "us")/.test(fnBody(fn)), `${fn} reads jurisdiction = 'us' only`);
const st = fnBody("voteActionsStatus");
ok((st.match(/jurisdiction = 'us'/g) || []).length >= 2, "status counts and the unmapped-member list are federal only");
ok(/jurisdiction = 'us'/.test(read("netlify/lib/vr-derive-db.ts")) && /jurisdiction = 'us'/.test(read("netlify/lib/vr-vote-source-db.ts")), "vr-derive and the vr overlay / reconcile were already federal only");
const core = read("netlify/lib/vote-actions-states.ts");
ok(!/from ["'][^"']*(db\/(index|schema)|@netlify\/blobs)/.test(core), "lane core touches no database or Blobs itself");
ok(!/upsertBill|pdx_action_bills\s*\(|pdxActionBills/.test(core.replace(/^\/\/.*$/gm, "")), "lane writes no pdx_action_bills row (publish gate holds state rolls off public pages)");
const cron = read("netlify/functions/vote-actions-states-cron.mts");
const importsOf = (src) => [...src.matchAll(/^import[^;]*from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
ok(![...importsOf(core), ...importsOf(cron)].some((x) => /raw-ingest|stance|evidence-locker|stated-positions|vr-(derive|ingest|pack|axis)/.test(x)), "lane imports nothing from scoring, the Locker, promotion or vr_*");
ok(!/\bvr_|vrMember|vrRollcalls/.test((core + cron).replace(/^\/\/.*$/gm, "")), "lane never names a vr_* table");

section("dashboard");
const RS = await import(pathToFileURL(join(ROOT, "netlify/lib/runtime-switches.mjs")).href);
const en = RS.SWITCH_BY_NAME.PDX_STATE_VOTES_ENABLED;
ok(en && en.kind === "enable" && en.engine === "state-votes", "enable switch on the state-votes engine");
eq(RS.switchState(en, null, {}).on, false, "default OFF");
eq(RS.switchState(en, { switches: { PDX_STATE_VOTES_ENABLED: { value: "1" } } }, {}).on, true, "'1' in the blob turns it on");
eq(RS.overlayEnv({ switches: { PDX_STATE_VOTES_ENABLED: { value: "1" } } }, {}).PDX_STATE_VOTES_ENABLED, "1", "the cron sees '1' through switchedEnv");
eq([RS.validateChange("PDX_STATE_VOTES_ENABLED", "1").ok, RS.validateChange("PDX_STATE_VOTES_ENABLED", "true").ok], [true, false], "only '1' or clear accepted");
const ch = RS.applyChange(null, { name: "PDX_STATE_VOTES_ENABLED", value: "1", by: "c@x", env: {} });
eq([ch.entry.old_effective, ch.entry.new_effective], ["off", "on"], "change log reads off → on");
eq(RS.applyChange(null, { name: "PDX_STATE_VOTES_ENABLED", value: "1", env: { PDX_STATE_VOTES_ENABLED: "1" } }).status, 409, "a Netlify env var locks it");
const lim = RS.SWITCH_BY_NAME.PDX_STATE_VOTES_DAILY_REQUESTS;
eq([lim.kind, lim.default, RS.switchState(lim, null, {}).number], ["number", 200, 200], "daily requests switch, default 200");
ok(RS.ENGINES.some((e) => e.key === "state-votes" && e.schedule === "13,33,53 * * * *") && !RS.RUN_NOW["state-votes"], "engine listed with its schedule; no Run now (it writes the vote table)");
ok(/PDX_STATE_VOTES_ENABLED !== "1"/.test(cron) && /schedule:\s*"13,33,53 \* \* \* \*"/.test(cron) && !/path:\s*"/.test(cron), "cron is scheduled, no route, and a no-op unless switched on");
ok(/budget_used: doc && doc\.budget\?\.day === dayKey/.test(cron), "run record counts only today's requests");

const SS = await import(pathToFileURL(join(ROOT, "netlify/lib/system-summary.mjs")).href);
const nowMs = Date.parse("2026-12-03T02:00:00Z");
const hb = (o) => ({ last_finished: "2026-12-03T01:55:00Z", ok: true, counts: { legislators_found: 900, budget_used: 40, budget_limit: 200, states_visited: 12 }, ...o });
eq(SS.stateVotesJobPart({ has_key: false, hb: null }, nowMs).tone, "red", "missing key → red");
eq(SS.stateVotesJobPart({ has_key: true, hb: null }, nowMs).tone, "none", "no run yet → no status");
const g = SS.stateVotesJobPart({ has_key: true, hb: hb() }, nowMs);
eq([g.tone, g.budget], ["green", { used: 40, limit: 200 }], "recent clean run → green with the requests-today gauge");
eq(SS.stateVotesJobPart({ has_key: true, hb: hb({ last_finished: "2026-12-02T20:00:00Z" }) }, nowMs).tone, "red", "stopped for hours → red");
eq(SS.stateVotesJobPart({ has_key: true, hb: hb({ ok: false, error: "x", consecutive_failures: 1 }) }, nowMs).tone, "yellow", "a failed run → yellow");
eq(SS.engineJobsStatus({ stateVotes: { has_key: true, hb: hb() } }, nowMs).state_votes.tone, "green", "engine_jobs carries state_votes");

globalThis.window = {};
await import(pathToFileURL(join(ROOT, "admin-engines.js")).href + "?t=1");
const E = globalThis.window.pdxEngines;
const swState = (on) => RS.allSwitchStates(on ? { switches: { PDX_STATE_VOTES_ENABLED: { value: "1" } } } : null, {});
const engines = (on) => ({ switches: swState(on), engines: RS.ENGINES.map((e) => ({ key: e.key, label: e.label, switches: swState(on).filter((s) => s.engine === e.key).map((s) => s.name) })), log: [] });
const summary = (sv) => ({ engine_jobs: { state_votes: sv } });
let card = E.cards({ summary: summary(SS.stateVotesJobPart({ has_key: false, hb: null }, nowMs)), engines: engines(false) }, nowMs).find((c) => c.key === "state-votes");
ok(card && card.tone === "off" && /OPENSTATES_API_KEY/.test(card.status), "off by default; the card says to add the key first");
eq(card.switches.map((s) => s.name), ["PDX_STATE_VOTES_ENABLED", "PDX_STATE_VOTES_DAILY_REQUESTS"], "both switches sit on the card");
card = E.cards({ summary: summary(g), engines: engines(true) }, nowMs).find((c) => c.key === "state-votes");
ok(card.tone === "green" && card.gauges.length === 1 && card.gauges[0].used === 40 && card.gauges[0].limit === 200, "on: green with the requests-today gauge");
ok(E.banner(E.cards({ summary: summary(SS.stateVotesJobPart({ has_key: false, hb: null }, nowMs)), engines: engines(false) }, nowMs)).need.every((c) => c.key !== "state-votes"), "switched off does not raise the banner");
const html = E.render({ summary: summary(g), engines: engines(true) }, nowMs);
ok(/data-engine-card="state-votes"/.test(html) && /data-eng-gauge="openstates"/.test(html) && /data-eng-toggle="PDX_STATE_VOTES_ENABLED"/.test(html), "renders the card, gauge and toggle");

console.log(`\n${failed ? "✗" : "✓"} vote-actions states: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
