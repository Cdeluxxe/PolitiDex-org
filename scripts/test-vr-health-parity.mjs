#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vr-health-parity.mjs — engine health: parity sample + failure visibility
// ─────────────────────────────────────────────────────────────────────────────
// Runs the REAL parity runner (runParitySample in netlify/lib/vr-health-run.ts,
// bundled with the database and Blobs stubbed) against fixture Congress.gov and
// Federal Register responses. Pins:
//   1. a known roll call whose stored row agrees with the live record MATCHES
//   2. a deliberately altered stored roll call (result + one member position) is
//      reported as a MISMATCH naming those fields, and logged
//   3. the same for an executive order (deliberately wrong signing date)
//   4. every sampled item's raw responses are kept in the raw store, with the
//      Congress.gov api_key redacted; the summary lands in vr-config
//   5. nothing touches the database (the stub throws if it is used)
//   6. evaluateHealth flags a thrown run, a stale cursor (and not a caught-up one)
//   7. the re-ingest endpoint's item goes through the insert-only load
//   8. the re-ingest REFRESH repair: reads live (not the stale raw payload), dry run by
//      default and writes nothing, writes only on request, refuses what it should
//
//   node scripts/test-vr-health-parity.mjs   (no database, no network)

import { mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n── ${t}`);

const stubs = {
  name: "stubs",
  setup(b) {
    b.onResolve({ filter: /db\/index\.js$/ }, () => ({ path: "db", namespace: "stub" }));
    b.onResolve({ filter: /^@netlify\/blobs$/ }, () => ({ path: "blobs", namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({
      contents: a.path === "db" ? "export const db = new Proxy({}, { get() { throw new Error('db used in test'); } });"
        : "export const getStore = () => { throw new Error('blobs used in test'); };",
      loader: "js",
    }));
  },
};
const dir = mkdtempSync(join(tmpdir(), "vr-health-test-"));
const build = async (entry, name) => {
  const out = join(dir, `${name}.mjs`);
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", plugins: [stubs] });
  return import(pathToFileURL(out).href);
};
const RUN = await build("netlify/lib/vr-health-run.ts", "run");
const H = await build("netlify/lib/vr-health.ts", "health");
const RE = await build("netlify/lib/vr-reingest.ts", "reingest");

const memStore = () => {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? JSON.parse(m.get(k)) : null; },
    async setJSON(k, v) { m.set(k, JSON.stringify(v)); },
  };
};

// ── fixtures ──────────────────────────────────────────────────────────────────
const API = "https://api.congress.gov/v3";
const voteMeta = (roll) => ({
  congress: 119, sessionNumber: 1, rollCallNumber: roll,
  startDate: "2025-01-16T11:20:00-05:00", result: "Passed", voteQuestion: "On Passage",
  voteType: "Yea-and-Nay", legislationType: "HR", legislationNumber: "23",
  legislationUrl: "https://congress.gov/bill/119/house-bill/23",
});
const members = [
  { bioguideID: "A000001", firstName: "Ann", lastName: "Able", voteCast: "Yea", voteParty: "R", voteState: "TX" },
  { bioguideID: "B000002", firstName: "Bo", lastName: "Baker", voteCast: "Nay", voteParty: "D", voteState: "CA" },
  { bioguideID: "C000003", firstName: "Cy", lastName: "Cole", voteCast: "Yea", voteParty: "R", voteState: "OH" }, // unmapped
];
const memberMap = { A000001: "ann_able", B000002: "bo_baker" };
const frDoc = {
  document_number: "2025-02636", title: "Protecting Second Amendment Rights", type: "Presidential Document",
  presidential_document_type: "executive_order", executive_order_number: 14206,
  signing_date: "2025-02-07", publication_date: "2025-02-12", citation: "90 FR 9503",
};

const calls = [];
const fakeFetch = async (url) => {
  calls.push(String(url));
  const u = new URL(String(url));
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  let m = u.pathname.match(/^\/v3\/house-vote\/119\/1\/(\d+)(\/members)?$/);
  if (u.host === "api.congress.gov" && m) {
    const roll = Number(m[1]);
    if (m[2]) return reply({ houseRollCallVoteMemberVotes: { ...voteMeta(roll), results: members } });
    return reply({ houseRollCallVote: voteMeta(roll) });
  }
  m = u.pathname.match(/^\/api\/v1\/documents\/([\w-]+)\.json$/);
  if (u.host === "www.federalregister.gov" && m) {
    if (m[1] === frDoc.document_number) return reply(frDoc);
    return reply({ errors: ["not found"] }, 404);
  }
  return reply({ error: "unexpected" }, 500);
};

const storedRoll = (roll, patch = {}) => ({
  id: roll, chamber: "house", congress: 119, session: 1, rollNumber: roll,
  voteDate: "2025-01-16T16:20:00.000Z", question: "On Passage", result: "Passed",
  totals: { yea: 2, nay: 1, present: 0, notVoting: 0 }, measureNumber: "H.R. 23",
  memberVotes: { ann_able: "yea", bo_baker: "nay" }, ...patch,
});
const storedExec = (patch = {}) => ({
  id: 900, measureType: "executive_order", number: "Executive Order 14206", title: "Protecting Second Amendment Rights",
  introducedAt: "2025-02-07T00:00:00.000Z",
  sourceUrl: "https://www.federalregister.gov/documents/2025/02/12/2025-02636/protecting-second-amendment-rights",
  externalIds: { executiveOrder: "14206", frCitation: "90 FR 9503", frDocumentNumber: "2025-02636" }, ...patch,
});

// ── 1–5. parity sample ───────────────────────────────────────────────────────
section("parity sample: a known roll call matches, a deliberate mismatch is reported");
const store = memStore();
const rawStore = memStore();
const warnings = [];
const summary = await RUN.runParitySample({
  fetch: fakeFetch,
  apiKey: "SECRET-KEY-123",
  store, rawStore, memberMap,
  sampleRollcalls: async (n) => [
    storedRoll(17),
    // Deliberate mismatch: wrong result and one member's position flipped.
    storedRoll(18, { result: "Failed", memberVotes: { ann_able: "yea", bo_baker: "yea" } }),
  ].slice(0, n),
  sampleExecOrders: async (n) => [
    storedExec(),
    storedExec({ id: 901, introducedAt: "2025-02-08T00:00:00.000Z" }), // deliberate: wrong signing date
  ].slice(0, n),
  rollcalls: 2, execOrders: 2,
  now: () => Date.parse("2026-11-30T08:23:00Z"),
  log: () => {}, warn: (l) => warnings.push(l),
});

const byItem = (kind, item) => summary.results.filter((r) => r.kind === kind && r.item === item);
const good = byItem("rollcall", "house:119:1:17")[0];
const bad = byItem("rollcall", "house:119:1:18")[0];
eq(good?.status, "match", "known roll call 119-1-17 matches the live record");
eq(good?.mismatches, [], "…with no mismatched fields");
eq(bad?.status, "mismatch", "altered roll call 119-1-18 is reported");
eq(bad?.mismatches.map((m) => m.field).sort(), ["memberVotes.position", "result"], "…naming exactly the altered fields");
eq(bad?.mismatches.find((m) => m.field === "result"), { field: "result", stored: "Failed", live: "Passed" }, "…with stored and live values");
eq(bad?.mismatches.find((m) => m.field === "memberVotes.position")?.stored, ["bo_baker: stored yea, live nay"], "…and the member whose position differs");
ok(warnings.some((w) => w.includes("MISMATCH rollcall house:119:1:18") && w.includes("result")), "the roll-call mismatch is logged");
ok(!warnings.some((w) => w.includes("house:119:1:17")), "the matching roll call is not logged as a problem");

const [execGood, execBad] = summary.results.filter((r) => r.kind === "exec");
eq(execGood?.status, "match", "known executive order matches the Federal Register");
eq(execBad?.status, "mismatch", "altered executive order is reported");
eq(execBad?.mismatches, [{ field: "signingDate", stored: "2025-02-08", live: "2025-02-07" }], "…naming the signing date");
ok(warnings.some((w) => w.includes("MISMATCH exec") && w.includes("signingDate")), "the executive-order mismatch is logged");

eq([summary.checked, summary.matched, summary.mismatched, summary.failed], [4, 2, 2, 0], "summary counts");
const latest = await store.get("health/parity/latest");
eq(latest?.mismatched, 2, "summary saved to vr-config / health/parity/latest");
eq((await store.get("health/parity/history"))?.[0]?.results?.length, 2, "history keeps the mismatches");

const rawKeys = [...rawStore.m.keys()];
eq(rawKeys.length, 4, "one raw record per sampled item");
ok(rawKeys.some((k) => k.endsWith("/rollcall/house-119-1-18.json")) && rawKeys.some((k) => k.endsWith("/exec/2025-02636-m900.json")), "raw keys name the item");
ok(summary.results.every((r) => r.rawRef && rawStore.m.has(r.rawRef)), "each result points at its raw record");
const raw18 = JSON.parse(rawStore.m.get(bad.rawRef));
eq(raw18.responses.length, 2, "roll-call raw record keeps both Congress.gov responses (detail + members)");
ok(JSON.parse(raw18.responses[1].body).houseRollCallVoteMemberVotes.results.length === 3, "…with the unmodified body");
ok(![...rawStore.m.values(), ...store.m.values()].some((v) => v.includes("SECRET-KEY-123")), "the API key is never stored");
ok(calls.some((c) => c.includes("api_key=SECRET-KEY-123")), "(the live read did use the key)");

section("parity sample: unreachable live record is an error, not a mismatch");
const s2 = await RUN.runParitySample({
  fetch: fakeFetch, apiKey: "k", store: null, rawStore: null, memberMap,
  sampleRollcalls: async () => [], sampleExecOrders: async () => [storedExec({ externalIds: { frDocumentNumber: "2099-00001" } })],
  rollcalls: 1, execOrders: 1, log: () => {}, warn: () => {},
});
eq(s2.results[0]?.status, "error", "a 404 from the register is reported as an error");
eq(s2.mismatched, 0, "…and not counted as a mismatch");

// ── pure compare edge cases ──
section("compareRollcall details");
ok(H.sameVoteDay("2025-01-16T00:00:00Z", "2025-01-16T11:20:00-05:00"), "seeded midnight-UTC date matches the same vote day");
ok(!H.sameVoteDay("2025-01-14T00:00:00Z", "2025-01-16T11:20:00-05:00"), "a different day does not");
eq(H.redactUrl("https://x/y?format=json&api_key=abc&z=1"), "https://x/y?format=json&api_key=REDACTED&z=1", "redactUrl");

// ── 6. failure visibility ────────────────────────────────────────────────────
section("evaluateHealth");
const NOW = Date.parse("2026-11-30T12:00:00Z");
const hAgo = (h) => new Date(NOW - h * 3600_000).toISOString();
const run = (h, chambers) => ({ ranAt: hAgo(h), finishedAt: hAgo(h), configured: true, stateSaved: true, chambers });
const ch = (before, after, extra = {}) => ({ cursorBefore: before, cursorAfter: after, newestListed: { session: 2, roll: 300 }, caughtUp: false, errors: [], ...extra });
const c = (roll) => ({ session: 2, roll });
// The House cursor last moved 72 h ago; newer roll calls are listed.
const history = [run(0.5, { house: ch(c(250), c(250)), senate: ch(c(90), c(91)) }), run(24, { house: ch(c(250), c(250)), senate: ch(c(89), c(90)) }), run(72, { house: ch(c(240), c(250)), senate: ch(c(88), c(89)) })];
const healthy = { disabled: false, run: { job: "exec-fr-cron", at: hAgo(2), ok: true, errors: [], complete: true, cursorAfter: "2026-11-20", lastAdvancedAt: hAgo(200) }, cursor: null };
let f = H.evaluateHealth({ now: NOW, vr: { latest: history[0], history, run: null }, exec: healthy });
eq(f.map((x) => x.id), ["vr-ingest-cron:cursor_stale:house"], "House cursor stuck 72 h behind newer roll calls → cursor_stale (Senate fine; exec caught up)");
ok(/72 h/.test(f[0].message), "…with a clear message");
const caught = history.map((r) => ({ ...r, chambers: { ...r.chambers, house: { ...r.chambers.house, caughtUp: true } } }));
f = H.evaluateHealth({ now: NOW, vr: { latest: caught[0], history: caught, run: null }, exec: healthy });
eq(f, [], "a cursor caught up with the newest listed roll call is not stale");
f = H.evaluateHealth({ now: NOW, vr: { latest: caught[0], history: caught, run: { job: "vr-ingest-cron", at: hAgo(0.1), ok: false, error: "boom" } }, exec: healthy });
eq(f.map((x) => x.kind), ["run_failed"], "a run that threw after the last summary → run_failed");
f = H.evaluateHealth({ now: NOW, vr: { latest: { ...caught[0], chambers: { house: { ...caught[0].chambers.house, errors: ["vote list request failed at offset 0 — cursor kept, next run retries"] } } }, history: caught, run: null }, exec: healthy });
eq(f.map((x) => x.id), ["vr-ingest-cron:run_failed:house"], "an unreadable vote list → run_failed");
f = H.evaluateHealth({ now: NOW, vr: { latest: caught[0], history: caught, run: null }, exec: { ...healthy, run: { ...healthy.run, complete: false, errors: ["list page 1: HTTP 503"] } } });
eq(f.map((x) => x.id).sort(), ["exec-fr-cron:cursor_stale", "exec-fr-cron:run_failed"], "register unreadable + cursor stuck 200 h → run_failed + cursor_stale");
f = H.evaluateHealth({ now: NOW, vr: { latest: { ...caught[0], ranAt: hAgo(50), finishedAt: hAgo(50) }, history: caught, run: null }, exec: healthy });
eq(f.map((x) => x.kind), ["run_missing"], "no voting-record run in 50 h → run_missing");
const prevF = [{ id: "exec-fr-cron:run_failed", firstDetectedAt: hAgo(30) }];
f = H.evaluateHealth({ now: NOW, previous: prevF, vr: { latest: caught[0], history: caught, run: null }, exec: { ...healthy, run: { ...healthy.run, ok: false, error: "x" } } });
eq(f.find((x) => x.id === "exec-fr-cron:run_failed")?.firstDetectedAt, hAgo(30), "an ongoing failure keeps its first-detected time");

section("checkHealth writes the failure record to vr-config");
const hs = memStore();
await hs.setJSON("ingest-runs/latest", history[0]);
await hs.setJSON("ingest-runs/history", history);
await hs.setJSON("health/runs/exec-fr-cron", healthy.run);
const rec = await RUN.checkHealth({ store: hs, execStateStore: null, now: () => NOW, env: {} });
eq(rec.ok, false, "check is not ok");
eq((await hs.get("health/failures"))?.failures?.map((x) => x.id), ["vr-ingest-cron:cursor_stale:house"], "health/failures holds the record");
eq((await hs.get("health/failure-log"))?.length, 1, "the onset is logged once");
await RUN.checkHealth({ store: hs, execStateStore: null, now: () => NOW + 3600_000, env: {} });
eq((await hs.get("health/failure-log"))?.length, 1, "…and not re-logged while it persists");

section("run records carry the last cursor advance");
const r1 = H.nextRunRecord(null, { job: "exec-fr-cron", at: hAgo(48), ok: true, cursorBefore: null, cursorAfter: "2026-11-01" });
const r2 = H.nextRunRecord(r1, { job: "exec-fr-cron", at: hAgo(24), ok: true, cursorBefore: "2026-11-01", cursorAfter: "2026-11-01" });
const r3 = H.nextRunRecord(r2, { job: "exec-fr-cron", at: hAgo(1), ok: false, error: "x" });
eq([r2.lastAdvancedAt, r3.lastAdvancedAt, r3.cursorAfter], [hAgo(48), hAgo(48), "2026-11-01"], "lastAdvancedAt only moves with the cursor; a throw keeps the cursor");

section("last successful runs + the health section the admin page reads");
eq([r1.lastSuccessAt, r2.lastSuccessAt, r3.lastSuccessAt], [hAgo(48), hAgo(24), hAgo(24)], "lastSuccessAt moves only on a run that succeeded");
const rBudget = H.nextRunRecord(r1, { job: "exec-fr-cron", at: hAgo(12), ok: true, complete: false, errors: [], cursorBefore: "2026-11-01", cursorAfter: "2026-11-10" });
eq(rBudget.lastSuccessAt, hAgo(12), "a clean budget stop (incomplete, no errors) counts as success");
const rFail = H.nextRunRecord(rBudget, { job: "exec-fr-cron", at: hAgo(6), ok: true, complete: false, errors: ["list page 1: HTTP 400"], cursorBefore: "2026-11-10", cursorAfter: "2026-11-10" });
eq(rFail.lastSuccessAt, hAgo(12), "an incomplete run with errors does not move lastSuccessAt");
const failedRun = { ...run(1, { house: { error: "boom" } }), finishedAt: hAgo(1) };
const okRun = { ...run(26, { house: ch(c(1), c(2)) }), finishedAt: hAgo(26) };
const lsr = H.lastSuccessfulRuns({ vrLatest: failedRun, vrHistory: [failedRun, okRun], vrRun: null, execRun: r3, execCursor: { cursor: "2026-11-01", ranAt: hAgo(30) } });
eq(lsr["vr-ingest-cron"], { lastSuccessAt: hAgo(26), lastRunAt: hAgo(1) }, "voting record: last success skips a failed latest run");
eq(lsr["exec-fr-cron"].lastSuccessAt, hAgo(24), "executive actions: from the run record");
eq(H.lastSuccessfulRuns({ vrLatest: null, vrHistory: [], vrRun: null, execRun: null, execCursor: { ranAt: hAgo(30) } })["exec-fr-cron"].lastSuccessAt, hAgo(30), "…falls back to the register cursor's ranAt");
const sec = await RUN.healthSection({ store: hs, execStateStore: null, now: () => NOW });
await hs.setJSON("health/parity/latest", latest);
const sec2 = await RUN.healthSection({ store: hs, execStateStore: null, now: () => NOW });
ok(Array.isArray(sec.failures) && Array.isArray(sec.recentFailures) && sec.lastSuccessfulRuns && "parity" in sec, "health section has failures, onsets, parity, last successful runs");
eq([sec2.parity?.matched, sec2.parity?.mismatched], [2, 2], "…and the latest parity sample");
{
  const { readFileSync } = await import("node:fs");
  const js = readFileSync(join(ROOT, "admin-vr-health.js"), "utf8");
  ok(js.includes("'/api/admin/vr-health'") && !/api\/vr-ingest|VR_INGEST_TOKEN/.test(js), "the admin page calls the curator-gated route, never the bearer route");
  const fn = readFileSync(join(ROOT, "netlify/functions/vr-health-admin.mts"), "utf8");
  ok(/requireAdmin\(req\)/.test(fn) && fn.indexOf("requireAdmin(req)") < fn.indexOf("healthSection()"), "the admin route checks the curator login before reading anything");
  const html = readFileSync(join(ROOT, "admin.html"), "utf8");
  const tpl = html.indexOf('<template id="pdx-admin-tools">'), end = html.indexOf("</template>", tpl), at = html.indexOf('<section id="vr-health"');
  ok(at > tpl && at < end && html.indexOf('src="/admin-vr-health.js"') < end && html.indexOf('src="/admin-vr-health.js"') > at, "the health block and its script are inside the admin template");
  ok(/reported only/i.test(html.slice(at, end)), "the block says parity mismatches are reported only");
}

// ── 7. re-ingest ─────────────────────────────────────────────────────────────
section("re-ingest: one item through the insert-only load");
eq(RE.parseRollcallRef("house:119:1:17"), { chamber: "house", congress: 119, session: 1, roll: 17 }, "chamber:congress:session:roll");
eq(RE.parseRollcallRef("119/senate/2/5"), { chamber: "senate", congress: 119, session: 2, roll: 5 }, "congress/chamber/session/roll");
eq(RE.parseRollcallRef("house:119:17"), null, "too few parts rejected");
eq(RE.recordedVotesFromActions([{ recordedVotes: [{ chamber: "House", congress: 119, sessionNumber: 1, rollNumber: 17 }] }, { recordedVotes: [{ chamber: "House", congress: 119, sessionNumber: 1, rollNumber: 17 }, { chamber: "Senate", congress: 119, sessionNumber: 1, rollNumber: 9 }] }]),
  [{ chamber: "house", congress: 119, session: 1, roll: 17 }, { chamber: "senate", congress: 119, session: 1, roll: 9 }], "bill actions → de-duplicated recorded votes");
let ingestOpts = null, ingested = null;
const fakeIngest = async (votes, opts) => { ingestOpts = opts; ingested = votes; return { fetched: votes.length, skipped: 0, membersUnmapped: 1, actionsUpserted: 0, issuesProposed: 0, packsWritten: 0, measuresInserted: 0, rollcallsInserted: 1, memberVotesInserted: 2, rollsDone: ["1:17"], rollsFailed: [], errors: [] }; };
const re = await RE.reingestRollcall({ chamber: "house", congress: 119, session: 1, roll: 17 }, {
  fetch: fakeFetch, apiKey: "k", rawStore: null, overlay: async (v) => v, ingest: fakeIngest, senate: async () => [],
});
eq(ingestOpts?.insertOnly, true, "loaded insert-only");
eq(ingestOpts?.applyIssueSeed, false, "the curated seed is not run");
eq([ingested?.length, ingested?.[0]?.rollNumber, ingested?.[0]?.memberVotes?.length, ingested?.[0]?.result], [1, 17, 3, "Passed"], "exactly the requested roll call, with its member positions");
eq(re.items?.[0]?.loaded, true, "item reported as loaded");
const reS = await RE.reingestRollcall({ chamber: "senate", congress: 119, session: 1, roll: 999 }, { apiKey: null, rawStore: null, overlay: async (v) => v, ingest: fakeIngest, senate: async () => [] });
eq([reS.items[0].found, reS.report], [false, null], "a Senate roll call the source does not hold is reported, nothing loaded");

// ── 8. refresh repair: a roll call stored from an incomplete read ─────────────
section("re-ingest refresh: live read, dry run by default, write on request");
const staleEnv = { kind: "house_vote", congress: 119, session: 1, roll: 17, http_status: 200,
  body: JSON.stringify({ houseRollCallVoteMemberVotes: { ...voteMeta(17), results: [members[0]] } }) };
const staleRaw = { async list() { return { blobs: [{ key: "house/119/1/roll-00017/2025-01-16T16-30-00.json" }] }; }, async get() { return staleEnv; } };
// What the daily ingest stored while Congress.gov was incomplete: one member missing,
// a short yea total, no bill number.
const partial = storedRoll(17, { totals: { yea: 1, nay: 1, present: 0, notVoting: 0 }, measureNumber: null, memberVotes: { bo_baker: "nay" } });
let ingestCalls = 0; let ingestOpts2 = null;
const countingIngest = async (votes, opts) => { ingestCalls++; ingestOpts2 = opts; return { fetched: votes.length, skipped: 0, membersUnmapped: 1, actionsUpserted: 0, issuesProposed: 0, packsWritten: 0, rollsDone: ["1:17"], rollsFailed: [], errors: [] }; };
const refreshDeps = (extra = {}) => ({ fetch: fakeFetch, apiKey: "k", rawStore: staleRaw, overlay: async (v) => v, ingest: countingIngest, senate: async () => [], readStored: async () => partial, memberMap, refresh: true, ...extra });
calls.length = 0;
const dry = await RE.reingestRollcall({ chamber: "house", congress: 119, session: 1, roll: 17 }, refreshDeps());
ok(calls.some((u) => u.includes("/house-vote/119/1/17/members")), "refresh reads the members live even though a raw payload is stored");
eq([dry.dryRun, dry.wrote, ingestCalls], [true, false, 0], "dry run by default: nothing written, the loader is never called");
eq(dry.mismatches.map((m) => m.field).sort(), ["measureNumber", "memberVotes.missingStored", "totals.yea"], "the dry run names what differs (bill number, yea total, missing member)");
eq([dry.live.totals.yea, dry.live.measureNumber, dry.live.memberPositions, dry.stored.measureNumber], [2, "H.R. 23", 3, null], "live vs stored are both shown");
const wr = await RE.reingestRollcall({ chamber: "house", congress: 119, session: 1, roll: 17 }, refreshDeps({ write: true }));
eq([wr.wrote, wr.loaded, ingestCalls, ingestOpts2?.insertOnly, ingestOpts2?.applyIssueSeed], [true, true, 1, undefined, false], "write: true runs the daily upsert (not insert-only), without the curated seed");
const same = await RE.reingestRollcall({ chamber: "house", congress: 119, session: 1, roll: 17 }, refreshDeps({ write: true, readStored: async () => storedRoll(17) }));
eq([same.status, same.wrote, ingestCalls], ["match", false, 1], "a row that already matches is left alone (idempotent)");
const none = await RE.reingestRollcall({ chamber: "house", congress: 119, session: 1, roll: 17 }, refreshDeps({ write: true, readStored: async () => null }));
eq([none.refused, none.wrote, ingestCalls], [true, false, 1], "a roll call that is not stored is refused (plain re-ingest creates it)");
const emptyFetch = async (url, o) => {
  if (String(url).includes("/members")) return new Response(JSON.stringify({ houseRollCallVoteMemberVotes: { ...voteMeta(17), results: [] } }), { status: 200 });
  return fakeFetch(url, o);
};
const noMembers = await RE.reingestRollcall({ chamber: "house", congress: 119, session: 1, roll: 17 }, refreshDeps({ write: true, fetch: emptyFetch }));
eq([noMembers.refused, noMembers.wrote, ingestCalls], [true, false, 1], "a live read with no member positions is refused — it would zero the stored totals");
const sen = await RE.reingestRollcall({ chamber: "senate", congress: 119, session: 1, roll: 9 }, refreshDeps({ write: true }));
eq([sen.refused, ingestCalls], [true, 1], "refresh is House only");

section("parity sample: all seven records finish when live reads are slow");
{
  let clock = Date.parse("2026-11-30T08:23:00Z");
  let active = 0, peak = 0;
  const slowFetch = async (url, o) => {
    active++; peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 10));
    active--;
    return fakeFetch(url, o);
  };
  const tick = setInterval(() => { clock += 5000; }, 9);
  const samples = [17, 19, 20, 21, 22].map((n) => storedRoll(n));
  let result;
  try {
    result = await RUN.runParitySample({
      fetch: slowFetch, apiKey: "k", store: memStore(), rawStore: memStore(), memberMap,
      sampleRollcalls: async () => samples,
      sampleExecOrders: async () => [storedExec(), storedExec({ id: 901 })],
      rollcalls: 5, execOrders: 2, now: () => clock, deadline: clock + 22000,
      log: () => {}, warn: () => {},
    });
  } finally { clearInterval(tick); }
  eq(result.checked, 7, "all five roll calls and both executive orders are checked");
  eq(result.stoppedEarly, false, "the concurrent check finishes within its budget");
  ok(peak > 1 && peak <= 10, "live reads run concurrently with a bounded number of workers");
  eq(result.results.map((r) => r.kind), ["rollcall", "rollcall", "rollcall", "rollcall", "rollcall", "exec", "exec"], "results keep the original order");
  eq(result.results.slice(0, 5).map((r) => r.item), samples.map((r) => H.rollcallItemId(r)), "roll calls keep their order");

  const start = Date.parse("2026-11-30T08:23:00Z");
  const stopped = await RUN.runParitySample({
    fetch: fakeFetch, apiKey: "k", store: null, rawStore: null, memberMap,
    sampleRollcalls: async () => [storedRoll(17)], sampleExecOrders: async () => [storedExec()],
    rollcalls: 1, execOrders: 1, now: () => start, deadline: start, log: () => {}, warn: () => {},
  });
  eq([stopped.checked, stopped.stoppedEarly], [0, true], "an expired deadline still reports an incomplete check");
}

rmSync(dir, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const m of failures) console.log(`  ✗ ${m}`); process.exit(1); }
