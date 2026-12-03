#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vr-clerk-legis.mjs — a House vote records the bill it was on
// ─────────────────────────────────────────────────────────────────────────────
// The Congress.gov house-vote feed attaches a roll call's bill some time after it
// lists the vote. The daily ingest read each roll call once, so votes read early were
// stored with number = NULL and a measure titled by the vote question ("On Passage"),
// all sharing one measure row. This pins the fix, against the REAL Clerk roll-call XML
// shape (scripts/fixtures/clerk/*.xml — trimmed copies of clerk.house.gov/evs/2026):
//   1. the parser reads <legis-num> and <vote-desc>, and only those
//   2. "H R 5267" / "S 162" / "H RES 1679" become canonical citations; QUORUM does not
//   3. applyClerkLegis fills bill type, number, congress, short title and source URL,
//      keeps the vote QUESTION, totals and member votes, and refuses to guess (no bill,
//      an amendment, a different question, a different congress, already numbered)
//   4. the real House fetcher fills a number-less feed row from the Clerk XML
//   5. a Clerk label never replaces a better title already stored on the measure
//   6. the repair pass (the backfill) fixes stored number-less roll calls through the
//      normal ingest, remembers no-bill votes, retries failed fetches, is idempotent,
//      and is wired into the scheduled cron with its own headroom check
//   7. the digest card reads "voted yes on H.R. 5267 — American Franchise Act"
//
//   node scripts/test-vr-clerk-legis.mjs   (no database, no network)

import { mkdtempSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const fixture = (n) => readFileSync(join(ROOT, "scripts/fixtures/clerk", `roll${String(n).padStart(3, "0")}.xml`), "utf8");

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
const dir = mkdtempSync(join(tmpdir(), "vr-clerk-test-"));
const build = async (entry, name) => {
  const out = join(dir, `${name}.mjs`);
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent", plugins: [stubs] });
  return import(pathToFileURL(out).href);
};
const CL = await build("netlify/lib/vr-clerk-legis.ts", "cl");
const VR = await build("netlify/lib/vr-ingest.ts", "vr");
const RUN = await build("netlify/lib/vr-ingest-run.ts", "run");
const DR = await import(pathToFileURL(join(ROOT, "netlify/lib/digest-record-core.mjs")).href);

// A vote as the OLD ingest stored it: no number, the question as the title.
const numberless = (roll, question, extra = {}) => ({
  chamber: "house", congress: 119, session: 2, rollNumber: roll,
  voteDate: "2026-12-02T21:08:00.000Z", question, actionType: "passage", result: "Passed",
  requiredMajority: "simple", totals: { yea: 231, nay: 187, present: 0, notVoting: 15 },
  sourceUrl: `https://api.congress.gov/v3/house-vote/119/2/${roll}`, sourceLabel: "U.S. House Clerk",
  measure: {
    measureType: "bill", number: null, title: question, congress: 119, chamber: "house",
    sourceUrl: `https://www.congress.gov/roll-call-vote/119/house/${roll}`, sourceLabel: "Congress.gov", externalIds: {},
  },
  memberVotes: [{ bioguideId: "M001228", position: "yea", party: "R" }],
  ...extra,
});

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the Clerk XML parser reads the bill and its short title");
const c337 = CL.parseClerkRollXml(fixture(337));
eq(c337.legisNum, "H R 5267", "roll 337 names H R 5267");
eq(c337.desc, "American Franchise Act", "and its short title");
eq(c337.question, "On Passage", "and the question");
eq(c337.congress, 119, "and the congress");
eq(c337.amendmentNum, "", "and no amendment");
eq(CL.parseClerkRollXml(fixture(334)).legisNum, "S 162", "roll 334 is a Senate bill the House took up");
eq(CL.parseClerkRollXml(fixture(336)).legisNum, "H RES 1679", "roll 336 is a rule");
eq(CL.parseClerkRollXml(fixture(338)).desc, "America’s Olympic and Paralympic Games Commemorative Coins Act", "an apostrophe survives");
eq(CL.parseClerkRollXml("<html>not xml</html>"), null, "a non-roll-call document is null");
eq(CL.parseClerkRollXml(""), null, "so is nothing");
eq(CL.clerkRollUrl(2026, 7), "https://clerk.house.gov/evs/2026/roll007.xml", "roll numbers are zero-padded to three digits");
eq(CL.clerkYearOf({ congress: 119, session: 2 }), 2026, "119th Congress session 2 sat in 2026");
eq(CL.clerkYearOf({ congress: 119, session: 1 }), 2025, "and session 1 in 2025");

section("2 · citations");
eq(CL.clerkLegisCitation("H R 5267").number, "H.R. 5267", "H R → H.R.");
eq(CL.clerkLegisCitation("S 162").number, "S. 162", "S → S.");
eq(CL.clerkLegisCitation("H RES 1679").number, "H.Res. 1679", "H RES → H.Res.");
eq(CL.clerkLegisCitation("H J RES 12").number, "H.J.Res. 12", "H J RES → H.J.Res.");
eq(CL.clerkLegisCitation("H CON RES 14").number, "H.Con.Res. 14", "H CON RES → H.Con.Res.");
eq(CL.clerkLegisCitation("S J RES 4").number, "S.J.Res. 4", "S J RES → S.J.Res.");
eq(CL.clerkLegisCitation("QUORUM"), null, "QUORUM is not a bill");
eq(CL.clerkLegisCitation("JOURNAL"), null, "JOURNAL is not a bill");
eq(CL.clerkLegisCitation(""), null, "blank is not a bill");
eq(CL.clerkLegisCitation("H R"), null, "no number is not a bill");

section("3 · applyClerkLegis fills the bill and nothing else");
const v337 = numberless(337, "On Passage");
const f337 = CL.applyClerkLegis(v337, c337);
eq(f337.measure.number, "H.R. 5267", "number");
eq(f337.measure.measureType, "bill", "type");
eq(f337.measure.congress, 119, "congress");
eq(f337.measure.chamber, "house", "originating chamber");
eq(f337.measure.title, "American Franchise Act", "short title replaces the question");
eq(f337.measure.sourceUrl, "https://www.congress.gov/bill/119th-congress/house-bill/5267", "congress.gov bill page");
eq(f337.measure.titleFromClerk, true, "title is flagged as the Clerk's label");
eq(f337.question, "On Passage", "the vote QUESTION is kept");
eq(f337.actionType, v337.actionType, "action type untouched");
eq(f337.result, "Passed", "result untouched");
eq(f337.totals, v337.totals, "totals untouched");
eq(f337.memberVotes, v337.memberVotes, "member votes untouched");
eq(f337.sourceUrl, v337.sourceUrl, "roll-call source untouched");
eq(v337.measure.number, null, "the input is not mutated");

const f334 = CL.applyClerkLegis(numberless(334, "On Motion to Suspend the Rules and Pass"), CL.parseClerkRollXml(fixture(334)));
eq([f334.measure.number, f334.measure.chamber, f334.measure.title], ["S. 162", "senate", "Recruiting Families Using Data Act"], "a Senate bill voted in the House keeps its originating chamber");
eq(f334.measure.sourceUrl, "https://www.congress.gov/bill/119th-congress/senate-bill/162", "and its senate-bill page");
const f336 = CL.applyClerkLegis(numberless(336, "On Agreeing to the Resolution"), CL.parseClerkRollXml(fixture(336)));
eq([f336.measure.number, f336.measure.measureType], ["H.Res. 1679", "resolution"], "a rule is a resolution");
eq(f336.measure.sourceUrl, "https://www.congress.gov/bill/119th-congress/house-resolution/1679", "with the house-resolution page");
const f338 = CL.applyClerkLegis(numberless(338, "On Motion to Suspend the Rules and Pass"), CL.parseClerkRollXml(fixture(338)));
eq(f338.measure.number, "H.R. 4382", "roll 338 is H.R. 4382");

const q = numberless(1, "Call of the House");
ok(CL.applyClerkLegis(q, CL.parseClerkRollXml(fixture(1))) === q, "a quorum call is returned untouched");
const am = numberless(150, "On Agreeing to the Amendment, as Modified");
ok(CL.applyClerkLegis(am, CL.parseClerkRollXml(fixture(150))) === am, "an amendment vote is never guessed at");
ok(CL.applyClerkLegis(v337, null) === v337, "no Clerk record, no change");
const wrongQ = numberless(337, "On Motion to Recommit");
ok(CL.applyClerkLegis(wrongQ, c337) === wrongQ, "a Clerk record for a different question is refused");
const wrongC = numberless(337, "On Passage", { congress: 118 });
ok(CL.applyClerkLegis(wrongC, c337) === wrongC, "a different congress is refused");
const have = numberless(337, "On Passage");
have.measure = { ...have.measure, number: "H.R. 5267", title: "American Franchise Act" };
ok(CL.applyClerkLegis(have, c337) === have, "a vote that already has its bill is left alone");
const senate = numberless(7, "On Passage", { chamber: "senate" });
ok(CL.applyClerkLegis(senate, c337) === senate, "the Clerk fallback is for House votes only");

section("4 · the House fetcher fills a number-less feed row from the Clerk");
const API = "https://api.congress.gov/v3";
const FEED = [
  { congress: 119, rollCallNumber: 337, sessionNumber: 2, startDate: "2026-12-02T16:08:00-05:00", result: "Passed", url: `${API}/house-vote/119/2/337` },
  { congress: 119, rollCallNumber: 1, sessionNumber: 2, startDate: "2026-12-02T10:00:00-05:00", result: "Passed", url: `${API}/house-vote/119/2/1` },
  { congress: 119, rollCallNumber: 300, sessionNumber: 2, startDate: "2026-12-01T10:00:00-05:00", legislationType: "HR", legislationNumber: "5000", result: "Passed", url: `${API}/house-vote/119/2/300` },
];
const members = (q, extra = {}) => ({ houseRollCallVoteMemberVotes: { voteQuestion: q, ...extra, results: [
  { bioguideID: "M001228", firstName: "Celeste", lastName: "Maloy", voteCast: "Yea", voteParty: "R", voteState: "UT" } ] } });
const calls = [];
const realFetch = globalThis.fetch;
const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
globalThis.fetch = async (url) => {
  const u = String(url); calls.push(u);
  if (u.startsWith(`${API}/house-vote/119?`)) return json({ houseRollCallVotes: FEED, pagination: { count: FEED.length } });
  let m = u.match(/house-vote\/119\/2\/(\d+)\/members/);
  if (m) return json(members(m[1] === "337" ? "On Passage" : m[1] === "1" ? "Call of the House" : "On Passage"));
  m = u.match(/clerk\.house\.gov\/evs\/2026\/roll(\d+)\.xml/);
  if (m) return new Response(fixture(Number(m[1])), { status: 200 });
  return new Response("nf", { status: 404 });
};
process.env.CONGRESS_GOV_API_KEY = "test-key";
let votes;
try { votes = await VR.fetchRollcallsFromCongress({ congress: 119, chamber: "house", limit: 20, rawStore: null }); }
finally { globalThis.fetch = realFetch; }
const by = Object.fromEntries(votes.map((v) => [v.rollNumber, v]));
eq(by[337].measure.number, "H.R. 5267", "roll 337 now carries H.R. 5267");
eq(by[337].measure.title, "American Franchise Act", "and its short title");
eq(by[337].question, "On Passage", "with the question kept");
eq(by[337].memberVotes.length, 1, "and its member vote");
eq(by[1].measure.number, null, "the quorum call still has no bill");
eq(by[300].measure.number, "H.R. 5000", "a row the feed numbered is not re-read from the Clerk");
eq(calls.filter((u) => /clerk\.house\.gov/.test(u)).sort(), [
  "https://clerk.house.gov/evs/2026/roll001.xml", "https://clerk.house.gov/evs/2026/roll337.xml",
], "the Clerk is asked only about votes that lack a bill");

// …and the scheduled (cursor-driven) path reads the same Clerk record.
{
  const seen = [];
  const fetchStub = async (url) => {
    const u = String(url);
    if (u.startsWith(`${API}/house-vote/119?`)) return json({ houseRollCallVotes: FEED.slice(0, 2), pagination: { count: 2 } });
    const m = u.match(/house-vote\/119\/2\/(\d+)\/members/);
    if (m) return json(members(m[1] === "337" ? "On Passage" : "Call of the House"));
    const c = u.match(/roll(\d+)\.xml/);
    if (c) return new Response(fixture(Number(c[1])), { status: 200 });
    return new Response("nf", { status: 404 });
  };
  const { report } = await VR.runIncrementalIngest(
    { congress: 119, chamber: "house", limit: 10, state: null },
    { fetch: fetchStub, apiKey: "k", rawStore: null, overlay: async (v) => v,
      ingest: async (vs) => { seen.push(...vs); return { errors: [], rollsDone: vs.map((v) => `${v.session}:${v.rollNumber}`), rollsFailed: [], stoppedEarly: false }; } });
  const m = Object.fromEntries(seen.map((v) => [v.rollNumber, v.measure]));
  eq([m[337]?.number, m[337]?.title], ["H.R. 5267", "American Franchise Act"], "the daily ingest loads roll 337 with its bill");
  eq(m[1]?.number, null, "and a quorum call without one");
  ok(report.batchSize === 2, "both rolls were in the batch");
}

section("5 · a Clerk label never replaces a better stored title");
const stored = { title: "American Franchise Act of 2026", sourceUrl: "https://www.congress.gov/bill/119th-congress/house-bill/5267", sourceLabel: "Congress.gov" };
const incoming = { ...f337.measure };
eq(VR.measureUpdatePatch(stored, incoming), null, "a real stored title survives the Clerk label");
const prov = { ...stored, title: "H.R. 5267" };
eq(VR.measureUpdatePatch(prov, incoming).title, "American Franchise Act", "a provisional stored title (the bare citation) is replaced");
eq(VR.measureUpdatePatch({ ...stored, title: "Roll call 337" }, incoming).title, "American Franchise Act", "so is a 'Roll call N' placeholder");
eq(VR.measureUpdatePatch(stored, { ...incoming, titleFromClerk: undefined, title: "Another title" }).title, "Another title", "a non-Clerk title still updates as before");

section("6 · the repair pass (the backfill)");
const cands = () => [
  { rollcallId: 11, vote: numberless(337, "On Passage") },
  { rollcallId: 12, vote: numberless(1, "Call of the House") },
  { rollcallId: 13, vote: numberless(999, "On Passage") },        // Clerk has not posted it
  { rollcallId: 14, vote: numberless(334, "On Motion to Suspend the Rules and Pass") },
];
const clerkOnly = async (url) => {
  const m = String(url).match(/roll(\d+)\.xml/);
  const f = m && [337, 1, 334].includes(Number(m[1]));
  return f ? new Response(fixture(Number(m[1])), { status: 200 }) : new Response("nf", { status: 404 });
};
const ingested = [], packs = [];
const deps = (extra = {}) => ({
  fetch: clerkOnly, candidates: async () => cands(),
  ingest: async (vs) => { ingested.push(...vs); return { errors: [], rollsDone: vs.map((v) => `${v.session}:${v.rollNumber}`), rollsFailed: [] }; },
  voters: async () => ["maloy", "owens"], writePack: async (p) => { packs.push(p); },
  ...extra,
});
const r1 = await VR.repairNumberlessHouseVotes({ congress: 119, limit: 10 }, deps());
eq([r1.report.candidates, r1.report.checked, r1.report.repaired, r1.report.noBill, r1.report.fetchFailed], [4, 4, 2, 1, 1], "two repaired, one no-bill, one not yet posted");
eq(ingested.map((v) => v.measure.number).sort(), ["H.R. 5267", "S. 162"], "the repaired votes go through the normal ingest with their bill");
eq(ingested.every((v) => v.question && v.memberVotes.length === 1), true, "with the question and (untouched) member votes");
eq(r1.report.rollsRepaired.sort(), ["2:334", "2:337"], "the report names what it repaired");
eq(r1.checked, ["2:1"], "only the no-bill roll call is remembered (the failed fetch is retried)");
eq(packs.sort(), ["maloy", "owens"], "the voters' packs are rewritten");

ingested.length = 0;
const r2 = await VR.repairNumberlessHouseVotes({ congress: 119, limit: 10, checked: r1.checked }, deps({ candidates: async () => cands().filter((c) => c.rollcallId !== 11 && c.rollcallId !== 14) }));
eq([r2.report.repaired, r2.report.skippedKnown, r2.report.fetchFailed, ingested.length], [0, 1, 1, 0], "a second run re-fetches only what could not be read, and loads nothing");
const r3 = await VR.repairNumberlessHouseVotes({ congress: 119, limit: 10 }, deps({ candidates: async () => [] }));
eq([r3.report.candidates, r3.report.repaired, ingested.length], [0, 0, 0], "once nothing is number-less there is nothing to do");
const r4 = await VR.repairNumberlessHouseVotes({ congress: 119, limit: 1 }, deps());
eq(r4.report.checked, 1, "the per-run limit bounds the Clerk fetches");
const r5 = await VR.repairNumberlessHouseVotes({ congress: 119 }, deps({ candidates: async () => { throw new Error("db down"); } }));
ok(r5.report.errors[0].includes("db down") && r5.report.repaired === 0, "an unreadable table is reported, not thrown");
const r6 = await VR.repairNumberlessHouseVotes({ congress: 119, limit: 10, deadline: 1000 }, deps({ now: () => 999 }));
eq([r6.report.stoppedEarly, r6.report.checked], [true, 0], "it stops cleanly when the time budget is gone");

// Wired into the scheduled cron, with a headroom check.
let repairArg = null;
const cronDeps = (now) => ({
  store: null, ingest: async () => ({ report: { mode: "none", configured: true, errors: [], rollsDone: [], rollsFailed: [], gaveUp: [], cursorAfter: null, cursorBefore: null, newestListed: null }, state: null }),
  reconcile: async () => ({}), repair: async (d) => { repairArg = d; return { repaired: 2 }; },
  hasKey: true, congress: 119, limit: 40, budgetMs: 20000, now, log: () => {},
});
let t = 1_000_000;
const s1 = await RUN.runCron(cronDeps(() => t));
eq(s1.repair, { repaired: 2 }, "the cron runs the repair and reports it");
ok(repairArg > t, "with a deadline beyond the run's start");
t = 1_000_000; let tick = 0;
const s2 = await RUN.runCron(cronDeps(() => (tick++ === 0 ? 1_000_000 : 1_000_000 + 19_500)));
ok(s2.repair && s2.repair.skipped, "with no headroom the repair waits for the next run");
const s3 = await RUN.runCron({ ...cronDeps(() => 5), repair: undefined });
ok(!("repair" in s3), "and a cron without a repair step reports none");

section("7 · the digest card names the bill");
eq(DR.voteHeadline({ name: "Celeste Maloy", position: "yea", number: f337.measure.number, shortTitle: null,
  title: f337.measure.title, question: f337.question }),
  "Celeste Maloy voted yes on H.R. 5267 — American Franchise Act", "name + vote + bill");
eq(DR.voteHeadline({ name: "Celeste Maloy", position: "yea", number: null, title: "On Passage", question: "On Passage" }),
  "Celeste Maloy voted yes", "and before the repair it stops at the vote");

console.log("");
if (failures.length) {
  failures.forEach((f) => console.error(`   ✗ ${f}`));
  console.error(`\n✗ vr-clerk-legis: ${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`✓ vr-clerk-legis: all ${passed} assertions passed`);
