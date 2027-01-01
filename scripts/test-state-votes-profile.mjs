#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-votes-profile.mjs — state legislature votes on profiles (display only)
// ─────────────────────────────────────────────────────────────────────────────
// Pins:
//   1. the state read path (netlify/lib/state-votes-read.ts): state rows only
//      (a 'us' row never prints, even if a loader hands one over), newest first,
//      paging, Yes/No/Other, chamber names, result, title + tally from the raw
//      Open States payload, Utah's curated roll calls not repeated
//   2. isolation both ways, in source: the state reads filter jurisdiction <> 'us'
//      and write nothing; every federal reader still filters jurisdiction = 'us'
//      and none imports the state read path; nothing scores or maps state votes
//   3. the endpoint: ?view=state-votes on the existing member read, no new route,
//      the plain member payload unchanged
//   4. rendering (voting-record.js PDXStateVotes): chips, official-source link,
//      Show more, labelled as state votes with the source named, office gate
//   node scripts/test-state-votes-profile.mjs   (no database, no network)
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; console.log(`  ✓ ${m}`); } else { failed++; console.log(`  ✗ ${m}`); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? m : `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (s) => console.log(`\n${s}`);

const dir = mkdtempSync(join(tmpdir(), "sv-read-"));
const out = join(dir, "r.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/state-votes-read.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
const R = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

// ── fixtures ────────────────────────────────────────────────────────────────
let nid = 0;
const row = (o) => ({
  id: ++nid, jurisdiction: "ga", chamber: "house", voteDate: "2025-03-04T12:00:00.000Z", billKey: "ga-2025_26-hb1",
  measureNumber: "HB 1", vote: "yes", voteRaw: "yes", question: "Third Reading", result: "pass",
  sourceUrl: "https://www.legis.ga.gov/api/vote/1", sourceLabel: "Open States (GA Legislature record)", rawRef: "openstates/ga/a/1.json", ...o,
});
const RAW = {
  "openstates/ga/a/1.json": { bill: { title: "Teacher pay raise" }, vote: { counts: [{ option: "yes", value: 120 }, { option: "no", value: 50 }, { option: "absent", value: 9 }] } },
  "openstates/ga/b/1.json": { bill: { title: "Water rights" }, vote: { counts: [] } },
};
const depsFor = (rows, curated = [], raw = RAW) => {
  const calls = { raw: [] };
  return {
    calls,
    loadRows: async () => rows.slice(),
    loadCurated: async () => curated,
    loadRaw: async (ref) => { calls.raw.push(ref); if (ref === "boom") throw new Error("blob down"); return raw[ref] ?? null; },
  };
};

section("1. state read path");
{
  const rows = [
    row({ voteDate: "2025-03-04T12:00:00Z" }),
    row({ voteDate: "2025-03-06T12:00:00Z", billKey: "ga-2025_26-hb2", measureNumber: "HB 2", vote: "no", voteRaw: "no", result: "fail", rawRef: "openstates/ga/b/1.json" }),
    row({ voteDate: "2025-03-05T12:00:00Z", vote: "not_voting", voteRaw: "excused", rawRef: null, sourceUrl: "javascript:alert(1)" }),
    row({ jurisdiction: "us", voteDate: "2026-01-01T12:00:00Z", measureNumber: "H.R. 1", billKey: "119-hr-1" }),
  ];
  const d = depsFor(rows);
  const pg = await R.readStateVotes(d, "alice_ga", { page: 1, pageSize: 10 });
  eq(pg.total, 3, "a federal ('us') row handed over by the loader is dropped — never shown as a state vote");
  ok(!pg.items.some((i) => /H\.R\./.test(i.bill || "")), "no Congress bill appears in the state list");
  eq(pg.items.map((i) => i.bill), ["HB 2", "HB 1", "HB 1"], "newest first");
  eq(pg.items.map((i) => i.vote), ["no", "other", "yes"], "Yes / No / Other buckets");
  eq(pg.items[1].voteWord, "Excused", "an Other vote keeps the source's own word");
  eq(pg.items[2].title, "Teacher pay raise", "bill title comes from the raw Open States payload");
  eq(pg.items[1].title, "Teacher pay raise", "a row with no raw_ref borrows its bill's title from another row on the page");
  eq(pg.items[2].tally, { yes: 120, no: 50, other: 9 }, "chamber tally from the raw vote counts");
  eq(pg.items[0].tally, null, "no counts → no tally");
  eq([pg.items[0].resultLabel, pg.items[2].resultLabel], ["Failed", "Passed"], "chamber result labels");
  eq(pg.items[2].chamberLabel, "Georgia House", "chamber named with the state");
  eq(pg.items[2].sourceName, "Open States / Georgia Legislature", "source named per row");
  eq(pg.through, "2025-03-06", "through is the newest state vote day (federal row dropped)");
  eq(pg.asOf, null, "no ingest stamp on the fixture rows → no asOf invented");
  const stamped = await R.readStateVotes(depsFor([
    row({ voteDate: "2025-03-04T12:00:00Z", ingestedAt: "2026-11-20T18:00:00Z" }),
    row({ voteDate: "2025-03-06T12:00:00Z", ingestedAt: "2026-12-01T09:00:00Z", billKey: "ga-2025_26-hb2", measureNumber: "HB 2" }),
  ]), "alice_ga", { page: 1, pageSize: 10 });
  eq([stamped.through, stamped.asOf], ["2025-03-06", "2026-12-01"], "asOf is the latest ingested_at day; through is the newest vote day");
  eq(pg.source, "Open States / Georgia Legislature", "source named for the block");
  eq(pg.items[1].sourceUrl, "https://openstates.org/", "a non-http source URL is replaced, never emitted");
  eq(pg.items[2].sourceUrl, "https://www.legis.ga.gov/api/vote/1", "the stored official source URL is the link");
  eq(pg.items[2].date, "2025-03-04T12:00:00Z", "date retains its timestamp for the shared official-date formatter");
  eq(pg.kind, "state-legislature-votes", "payload says what it is");
  ok(d.calls.raw.length === 2, `one raw read per distinct raw_ref on the page (${d.calls.raw.length})`);

  const many = Array.from({ length: 23 }, (_, i) => row({ voteDate: new Date(Date.UTC(2025, 0, 1 + i, 12)).toISOString(), billKey: `ga-x-hb${i}`, measureNumber: `HB ${i}`, rawRef: null }));
  const p1 = await R.readStateVotes(depsFor(many), "a", { page: 1, pageSize: 10 });
  const p3 = await R.readStateVotes(depsFor(many), "a", { page: 3, pageSize: 10 });
  eq([p1.items.length, p1.hasMore, p1.items[0].bill], [10, true, "HB 22"], "page 1: 10 rows, more to come, newest first");
  eq([p3.items.length, p3.hasMore, p3.total], [3, false, 23], "last page: the remainder, no more");
  eq(R.pageParams(new URL("https://x/?page=0&pageSize=999")), { page: 1, pageSize: 25, issue: null }, "page params are clamped");
  eq(R.pageParams(new URL("https://x/?issue=Water")).issue, "water", "issue param is read lower-case");
  eq(R.pageParams(new URL("https://x/?issue=%3Cscript%3E")).issue, null, "a malformed issue param is dropped");

  const failing = await R.readStateVotes({ ...depsFor([row({ rawRef: "boom" })]), loadCurated: async () => { throw new Error("vr down"); } }, "a", { page: 1, pageSize: 5 });
  eq([failing.total, failing.items[0].title, failing.items[0].bill], [1, null, "HB 1"], "an unreadable raw payload or curated record still shows the vote, identifier only");

  eq([R.stateChamberLabel("CA", "house"), R.stateChamberLabel("VA", "house"), R.stateChamberLabel("NE", "senate"), R.stateChamberLabel("OH", "senate")],
    ["California Assembly", "Virginia House of Delegates", "Nebraska Legislature", "Ohio Senate"], "each legislature's own chamber names");
  eq([R.isStateJurisdiction("ga"), R.isStateJurisdiction("us"), R.isStateJurisdiction("US"), R.isStateJurisdiction("")], [true, false, false, false], "isStateJurisdiction");
  eq([R.normBillNumber("H.B. 77"), R.normBillNumber("HB 0077"), R.normBillNumber("S.B. 1a")], ["hb77", "hb77", "sb1a"], "bill numbers normalise across sources");
}

section("1b. Utah: curated roll calls are not repeated");
{
  const ut = [
    row({ jurisdiction: "ut", measureNumber: "HB 77", billKey: "ut-2025-hb77", voteDate: "2025-02-20T12:00:00Z" }),
    row({ jurisdiction: "ut", measureNumber: "HB 77", billKey: "ut-2025-hb77", voteDate: "2025-01-30T12:00:00Z", question: "Second Reading" }),
    row({ jurisdiction: "ut", chamber: "senate", measureNumber: "HB 77", billKey: "ut-2025-hb77", voteDate: "2025-02-20T12:00:00Z" }),
    row({ jurisdiction: "ut", measureNumber: "HB 12", billKey: "ut-2025-hb12", voteDate: "2025-02-21T12:00:00Z" }),
  ];
  const curated = [
    { chamber: "utah house", number: "H.B. 77", voteDate: "2025-02-21T02:00:00Z" },   // within a day
    { chamber: "utah house", number: "H.B. 999", voteDate: "2025-02-21T00:00:00Z" },
    { chamber: "house", number: "H.R. 77", voteDate: "2025-02-20T00:00:00Z" },        // federal: never a curated state key
  ];
  const pg = await R.readStateVotes(depsFor(ut, curated, {}), "u", { page: 1, pageSize: 10 });
  eq(pg.hiddenAsCurated, 1, "the House HB 77 final vote already in the curated record is left out");
  eq(pg.total, 3, "other votes (other dates, the other chamber, other bills) stay");
  eq(pg.source, "Open States / Utah Legislature", "Utah rows are labelled the same way as every state");
  eq(R.curatedRollKey({ chamber: "house", number: "H.R. 1", voteDate: "2025-01-01" }), null, "a federal roll call is never a curated state key");
}

section("2. isolation in source, both ways");
{
  const svdb = read("netlify/lib/state-votes-db.ts");
  ok(/ne\(pdxVoteActions\.jurisdiction,\s*"us"\)/.test(svdb) && /eq\(pdxVoteActions\.politicianId,\s*politicianId\)/.test(svdb), "the state read filters politician + jurisdiction <> 'us'");
  ok(!/\b(db|tx)\.(insert|update|delete)\(|\.(insert|update)\(/.test(svdb) && !/db\.execute/.test(svdb), "the state reads write nothing");
  ok(/RAW_STORE = "raw-state-votes"/.test(svdb) && /RAW_STATE_VOTES_STORE_NAME = "raw-state-votes"/.test(read("netlify/lib/vote-actions-states.ts")), "raw store name matches the lane's");
  const vadb = read("netlify/lib/vote-actions-db.ts");
  ok((vadb.match(/jurisdiction(\s*=\s*'us'|,\s*"us"\))/g) || []).length >= 8, "federal reads in vote-actions-db.ts still filter jurisdiction = 'us'");
  for (const f of ["netlify/lib/vote-actions-db.ts", "netlify/lib/vote-actions-publish.ts", "netlify/functions/vote-page.mts", "netlify/functions/vote-actions-bill.mts",
    "netlify/functions/vote-actions-published.mts", "netlify/functions/vote-actions-cross-links.mts", "netlify/lib/vr-derive.ts", "word-action.js"]) {
    ok(!/state-votes-(read|db)|PDXStateVotes|view=state-votes/.test(read(f)), `${f} does not touch the state read path`);
  }
  // consistency.js reaches state votes in exactly one place: the drawer's
  // display-only block (_gapStateVotesHtml → PDXStateVotes.drawerHtml).
  {
    const cs = read("consistency.js");
    ok(!/state-votes-(read|db)|view=state-votes/.test(cs), "consistency.js never reads the state endpoint itself");
    ok((cs.match(/PDXStateVotes/g) || []).length === 1 && /var SV = window\.PDXStateVotes;/.test(cs), "consistency.js names PDXStateVotes once, in the drawer hook");
  }
  const lib = read("netlify/lib/state-votes-read.ts");
  const imports = lib.match(/^import\s.*$/gm) || [];
  ok(imports.length === 1 && /from "\.\.\/\.\.\/db\/state-bill-topics\.json"/.test(imports[0]), "the read module imports only the static topic file (no scoring, stance, Locker or issue map)");
  ok(!/\b(topicTags|topic_tags|stances?|scores?|locker|verdict|direction)\b/i.test(lib.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), "the read module emits no tag column, stance, score, Locker item or direction");
}

section("3. endpoint");
{
  const fn = read("netlify/functions/voting-record.mts");
  const i1 = fn.indexOf('url.searchParams.get("view") === "state-votes"'), i2 = fn.indexOf("return await getMember(id, url, req)");
  ok(i1 > 0 && i2 > i1, "?view=state-votes branches on the existing /member/:id route, before the plain member read");
  ok(/path:\s*\["\/api\/voting-record",\s*"\/api\/voting-record\/\*"\]/.test(fn), "function paths unchanged (no new public route)");
  const asm = fn.slice(fn.indexOf("async function assembleMemberPayload"), fn.indexOf("// ── GET /member/:politicianId/pack"));
  ok(asm.length > 100 && !/state/i.test(asm.replace(/\/\/.*$/gm, "")), "the plain member payload (vr_* record) carries no state votes");
}

section("4. rendering");
{
  const src = read("voting-record.js");
  const store = {};
  const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, classList: { add() {}, remove() {}, contains() { return false; } } });
  const win = { location: { pathname: "/", search: "", hash: "" }, addEventListener() {}, matchMedia: () => ({ matches: false }), sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} } };
  const doc = { getElementById: () => null, createElement: el, head: el(), documentElement: el(), body: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, readyState: "complete" };
  win.window = win; win.document = doc;
  const ctx = vm.createContext({ window: win, document: doc, console, setTimeout, clearTimeout, Promise, fetch: async () => ({ ok: false }), navigator: {}, history: { replaceState() {} }, location: win.location, sessionStorage: win.sessionStorage, localStorage: win.localStorage });
  let loaded = true;
  try { vm.runInContext(read("official-date.js"), ctx); vm.runInContext(src, ctx); } catch (e) { loaded = false; console.log("    load error:", e.message); }
  const S = win.PDXStateVotes;
  ok(loaded && S && typeof S.rowHtml === "function", "voting-record.js exposes PDXStateVotes");
  if (S) {
    const it = (o) => ({ key: "GA-1", vote: "yes", voteWord: "Yes", bill: "HB 1", title: "Teacher <pay> raise", date: "2025-03-04", motion: "Third Reading",
      chamberLabel: "Georgia House", resultLabel: "Passed", tally: { yes: 120, no: 50, other: 9 }, sourceUrl: "https://www.legis.ga.gov/api/vote/1", sourceName: "Open States / Georgia Legislature", ...o });
    const y = S.rowHtml(it()), n = S.rowHtml(it({ vote: "no", voteWord: "No", resultLabel: "Failed" })), o = S.rowHtml(it({ vote: "other", voteWord: "Excused" }));
    ok(/pdx-sv-chip is-yes[^>]*>Yes</.test(y) && /data-vote="yes"/.test(y), "Yes chip is the green yes chip");
    ok(/pdx-sv-chip is-no[^>]*>No</.test(n) && /is-failed/.test(n), "No chip is the red no chip; failed result tinted");
    ok(/pdx-sv-chip is-other[^>]*>Excused</.test(o), "Other chip prints the source's word");
    ok(/href="https:\/\/www\.legis\.ga\.gov\/api\/vote\/1" target="_blank" rel="noopener noreferrer"/.test(y) && /Official source/.test(y), "official source link opens safely");
    ok(/Teacher &lt;pay&gt; raise/.test(y), "titles are escaped");
    ok(/Passed 120–50/.test(y) && /Georgia House/.test(y) && /Third Reading/.test(y) && /Mar 4, 2025/.test(y), "result + tally, chamber, motion and date");
    ok(/href="https:\/\/openstates\.org\/"/.test(S.rowHtml(it({ sourceUrl: "javascript:alert(1)" }))), "a non-http link is never rendered");
    const items = Array.from({ length: 10 }, (_, i) => it({ key: "k" + i }));
    const b5 = S.bodyHtml({ items, shown: 5, total: 23, hasMore: true, hiddenAsCurated: 0 });
    ok((b5.match(/class="pdx-sv-row"/g) || []).length === 5 && /data-sv-more="1">Show more \(5 of 18 left\)/.test(b5), "five rows first, then Show more");
    const bAll = S.bodyHtml({ items: items.slice(0, 3), shown: 5, total: 3, hasMore: false, hiddenAsCurated: 2 });
    ok(!/data-sv-more/.test(bAll) && /2 votes are already in the curated state record/.test(bAll), "no Show more when all shown; Utah note when votes were left out");
    const h = S.headHtml({ total: 23, states: [{ code: "GA", name: "Georgia" }], source: "Open States / Georgia Legislature" });
    ok(/State legislature votes/.test(h) && /Georgia Legislature/.test(h) && /not votes in Congress/.test(h) && /Source: <b>Open States \/ Georgia Legislature<\/b>/.test(h), "header says state legislature, not Congress, and names the source");
    const hDated = S.headHtml({ total: 23, states: [{ code: "GA", name: "Georgia" }], source: "Open States / Georgia Legislature", asOf: "2026-12-01", through: "2025-03-06" });
    ok(/Updated Dec 1, 2026/.test(hDated) && /votes through Mar 6, 2025/.test(hDated), "header dates the pull and the newest vote from real stamps");
    const hThrough = S.headHtml({ total: 3, states: [{ code: "GA", name: "Georgia" }], source: "Open States / Georgia Legislature", items: [{ date: "2025-03-06" }] });
    ok(/Votes through Mar 6, 2025/.test(hThrough) && !/Updated/.test(hThrough), "with no ingest stamp, the header still names the newest vote day");
    ok(!/utah-first|equity/i.test(src.slice(src.indexOf("State legislature votes — display only"))), "no banned wording");
    eq(["Georgia State Representative", "New York State Assembly Member", "Virginia State House Delegate", "UT State Representative", "Nebraska State Senator"].map(S.isStateSeat), [true, true, true, true, true], "state legislature offices pass the gate");
    eq(["U.S. Senator", "U.S. Representative", "Governor of Utah", "Former U.S. Senator", "Former Governor of Utah", "Former Candidate for State Senate", "Candidate for State Senate", "Mayor of Atlanta"].map(S.isStateSeat), [false, false, false, false, false, false, false, false], "federal and other offices do not");
    eq(["Former Georgia State Representative", "Former Delaware State Senator", "Former Oklahoma State Senator"].map(S.isStateSeat), [true, true, true], "former state legislators keep their state voting record");
  }
  const blk = src.slice(src.indexOf("State legislature votes — display only"));
  ok(/SV_RETRY_MS\s*=\s*\[700,\s*2000\]/.test(blk) && /r\.status >= 500 \? again\(\)/.test(blk), "a dropped request or a 5xx is retried twice; a 4xx is not");
  ok(!/IntersectionObserver|requestIdleCallback|addEventListener\('(scroll|touchstart|pointerdown|click)'/.test(blk.slice(0, blk.indexOf("window.PDXStateVotes = {"))
    .replace(/addEventListener\('click', function \(ev\) \{[\s\S]*?\n        \}\);/, "")), "hydration needs no IntersectionObserver, idle callback, scroll or touch");
  const pf = readFileSync(join(ROOT, "profiles-full.js")).toString("latin1");
  ok(pf.indexOf("window._renderStateVotes(id, p)") > pf.indexOf("officialRecordSectionHtml(id)"), "the block mounts after the Official Record");
  ok(pf.indexOf("window._pdxInitStateVotes()") > pf.indexOf("window._pdxInitVotingRecord();"), "and hydrates after the voting record");
}

console.log(`\n${failed ? "✗" : "✓"} state votes on profiles: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
