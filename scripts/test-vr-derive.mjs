#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vr-derive.mjs — vr_member_votes derived from pdx_vote_actions × mapping
// ─────────────────────────────────────────────────────────────────────────────
// Runs netlify/lib/vr-derive.ts against an in-memory repo shaped like the four
// tables it touches, and pins:
//   1. a NEW roll call vote-actions stores on a mapped measure produces its
//      vr_rollcalls row and exactly the expected vr_member_votes cells
//      (yes→yea, no→nay, present, not_voting; party-crossover flag; unmapped and
//      unidentified members skipped, never guessed) — no seed migration involved
//   2. only HUMAN-set directions count: a measure mapped only by a 'proposed',
//      'rejected' or auto-promoted ('reviewed' by 'auto') row is not derived
//   3. the deriver never writes vr_measure_issues, never changes a stored cell or
//      roll call, and a second run changes nothing (idempotent)
//   4. a late-posted member on an existing roll call is filled via the cursor lane,
//      and the cursor advances
//   5. a bill key two measures claim gets no new roll call (never guess)
//   6. pack queue: affected members are queued and drained within the budget
//   7. wiring: the cron runs at least hourly, needs no API key, and no source
//      file of the deriver writes vr_measure_issues or calls a proposal/approval path
//
//   node scripts/test-vr-derive.mjs   (no database, no network)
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

const dir = mkdtempSync(join(tmpdir(), "vr-derive-"));
const out = join(dir, "derive.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/vr-derive.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
const D = await import(pathToFileURL(out).href);

// ── In-memory tables ─────────────────────────────────────────────────────────
function makeDb() {
  const t = {
    measures: [
      { id: 1, congress: 119, number: "H.R. 100" },   // curated mapping
      { id: 2, congress: 119, number: "H.R. 200" },   // proposal only
      { id: 3, congress: 119, number: "S. 300" },     // auto-promoted only
      { id: 4, congress: 119, number: "H.R. 400" },   // human-reviewed
      { id: 5, congress: 119, number: "H.R. 500" },   // duplicate identity …
      { id: 6, congress: 119, number: "H.R. 500" },   // … of measure 5
    ],
    issues: [
      { measureId: 1, reviewStatus: "curated", reviewedBy: null },
      { measureId: 2, reviewStatus: "proposed", reviewedBy: null },
      { measureId: 3, reviewStatus: "reviewed", reviewedBy: "auto" },
      { measureId: 3, reviewStatus: "rejected", reviewedBy: "operator" },
      { measureId: 4, reviewStatus: "reviewed", reviewedBy: "operator" },
      { measureId: 5, reviewStatus: "curated", reviewedBy: null },
      { measureId: 6, reviewStatus: "curated", reviewedBy: null },
    ],
    actions: [],   // pdx_vote_actions
    rollcalls: [], // vr_rollcalls
    memberVotes: [], // vr_member_votes
    issueWrites: 0,
  };
  let clock = 0;
  const ts = () => `2026-11-29 12:00:${String(clock++).padStart(2, "0")}.123456+00`;
  const roll = (r) => `${r.chamber}|${r.congress}|${r.session}|${r.rollNumber}`;
  const addVotes = (base, members) => {
    const updatedAt = ts();
    for (const m of members) t.actions.push({ ...base, ...m, updatedAt });
  };
  const group = (filter) => {
    const g = new Map();
    for (const a of t.actions) {
      const k = roll(a);
      const e = g.get(k) || { chamber: a.chamber, congress: a.congress, session: a.session, rollNumber: a.rollNumber, billKey: a.billKey, maxUpdated: "", voteDate: a.voteDate };
      if (a.updatedAt > e.maxUpdated) e.maxUpdated = a.updatedAt;
      g.set(k, e);
    }
    return [...g.values()].filter(filter);
  };
  const hasRc = (r) => t.rollcalls.some((x) => roll(x) === roll(r));
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const tuple = (r) => [r.maxUpdated ?? r.updatedAt, r.chamber, r.congress, r.session, r.rollNumber];
  const tupleCmp = (a, b) => { for (let i = 0; i < a.length; i++) { const c = cmp(a[i], b[i]); if (c) return c; } return 0; };

  const repo = {
    async mappingRows() {
      return t.issues.map((i) => { const m = t.measures.find((x) => x.id === i.measureId); return { measureId: m.id, congress: m.congress, number: m.number, reviewStatus: i.reviewStatus, reviewedBy: i.reviewedBy }; });
    },
    async newRolls(keys, limit) {
      return group((r) => keys.includes(r.billKey) && !hasRc(r)).sort((a, b) => cmp(b.voteDate, a.voteDate)).slice(0, limit);
    },
    async changedRolls(keys, cursor, limit) {
      return group((r) => keys.includes(r.billKey) && hasRc(r) && (!cursor || tupleCmp(tuple(r), tuple(cursor)) > 0))
        .sort((a, b) => tupleCmp(tuple(a), tuple(b))).slice(0, limit);
    },
    async rollRows(r) { return t.actions.filter((a) => roll(a) === roll(r)); },
    async ensureRollcall(rc) {
      const ex = t.rollcalls.find((x) => roll(x) === roll(rc));
      if (ex) return { id: ex.id, created: false };
      const row = { id: 100 + t.rollcalls.length, ...rc };
      t.rollcalls.push(row);
      return { id: row.id, created: true };
    },
    async rollcallId(r) { const ex = t.rollcalls.find((x) => roll(x) === roll(r)); return ex ? ex.id : null; },
    async insertMemberVotes(rows) {
      const out = [];
      for (const r of rows) {
        if (t.memberVotes.some((x) => x.rollcallId === r.rollcallId && x.politicianId === r.politicianId)) continue; // ON CONFLICT DO NOTHING
        t.memberVotes.push({ ...r });
        out.push(r.politicianId);
      }
      return out;
    },
  };
  return { t, repo, addVotes };
}

const memberMap = { B001: "alice_adams", B002: "bob_baker", B003: "cara_cruz", B004: "dan_diaz", B005: "eve_ellis" };
const rollBase = (billKey, rollNumber, extra = {}) => ({
  jurisdiction: "us", chamber: "house", congress: 119, session: 2, rollNumber,
  voteDate: `2026-11-2${rollNumber % 10}T18:00:00Z`, billKey, question: "On Passage", result: "Passed",
  sourceUrl: `https://clerk.house.gov/Votes/2026${rollNumber}`, sourceLabel: "Clerk of the House", ...extra,
});
const member = (bioguideId, party, vote, extra = {}) => ({ bioguideId, memberId: bioguideId, memberIdScheme: "bioguide", party, vote, politicianId: memberMap[bioguideId] || null, ...extra });

// ── 1. A new roll call on a mapped measure ───────────────────────────────────
{
  const { t, repo, addVotes } = makeDb();
  addVotes(rollBase("us-119-hr-100", 301), [
    member("B001", "R", "yes"),
    member("B002", "R", "yes"),
    member("B003", "R", "no"),        // crosses the party
    member("B004", "D", "no"),
    member("B005", "D", "not_voting"),
    member("Z999", "D", "present"),   // identified, not on the roster → skipped
    { memberId: "S999", memberIdScheme: "lis", bioguideId: null, party: "D", vote: "yes", politicianId: null }, // unidentified → skipped
  ]);
  const rep = await D.runDerive(repo, { memberMap });

  eq(t.rollcalls.length, 1, "1: one vr_rollcalls row created");
  const rc = t.rollcalls[0];
  eq(rc.measureId, 1, "1: roll call attached to the mapped measure H.R. 100");
  eq([rc.chamber, rc.congress, rc.session, rc.rollNumber], ["house", 119, 2, 301], "1: roll call identity");
  eq(rc.actionType, "passage", "1: action type derived from the question");
  eq(rc.totals, { yea: 3, nay: 2, present: 1, notVoting: 1 }, "1: chamber tally counts every row");
  eq(rc.sourceUrl, "https://clerk.house.gov/Votes/2026301", "1: roll call carries its source url");

  const cells = t.memberVotes.filter((m) => m.rollcallId === rc.id)
    .map((m) => [m.politicianId, m.position, m.isParty]).sort((a, b) => a[0].localeCompare(b[0]));
  eq(cells, [
    ["alice_adams", "yea", "with_party"],
    ["bob_baker", "yea", "with_party"],
    ["cara_cruz", "nay", "against_party"],
    ["dan_diaz", "nay", "with_party"],
    ["eve_ellis", "not_voting", null],
  ], "1: exactly the expected member votes");
  eq(rep.rollcallsCreated, 1, "1: report — one roll call created");
  eq(rep.memberVotesInserted, 5, "1: report — five member votes inserted");
  eq(rep.membersUnmapped, 1, "1: report — off-roster member counted");
  eq(rep.membersUnidentified, 1, "1: report — unresolved LIS id counted");
  eq(rep.affectedMembers, ["alice_adams", "bob_baker", "cara_cruz", "dan_diaz", "eve_ellis"], "1: affected members queued for packs");

  // ── 3. idempotent, insert-only ──
  t.memberVotes.find((m) => m.politicianId === "cara_cruz").position = "yea"; // a stored (e.g. corrected) cell
  const again = await D.runDerive(repo, { memberMap, cursor: rep.cursorAfter });
  eq(t.rollcalls.length, 1, "3: second run creates no roll call");
  eq(again.memberVotesInserted, 0, "3: second run inserts nothing");
  eq(t.memberVotes.find((m) => m.politicianId === "cara_cruz").position, "yea", "3: a stored cell is never overwritten");
  eq(t.issueWrites, 0, "3: vr_measure_issues never written");

  // ── 4. late-posted member on the existing roll call → cursor lane ──
  const before = again.cursorAfter;
  addVotes(rollBase("us-119-hr-100", 301), [member("B004", "D", "no", { bioguideId: "B004" })].map((m) => ({ ...m })));
  // a newly mapped roster member appears on the roll call
  memberMap.B006 = "fay_ford";
  addVotes(rollBase("us-119-hr-100", 301), [member("B006", "D", "yes")]);
  const late = await D.runDerive(repo, { memberMap, cursor: before });
  ok(late.memberVotesInserted === 1 && t.memberVotes.some((m) => m.politicianId === "fay_ford" && m.position === "yea"), "4: late member filled on the existing roll call");
  ok(late.cursorAfter && (!before || late.cursorAfter.updatedAt > before.updatedAt), "4: cursor advanced past the change");
  const idle = await D.runDerive(repo, { memberMap, cursor: late.cursorAfter });
  eq(idle.changedRolls, 0, "4: nothing after the cursor on the next run");
  delete memberMap.B006;
}

// ── 2. Only human-set directions count ───────────────────────────────────────
{
  const { t, repo, addVotes } = makeDb();
  addVotes(rollBase("us-119-hr-200", 302), [member("B001", "R", "yes")]);               // proposed only
  addVotes({ ...rollBase("us-119-s-300", 12), chamber: "senate" }, [member("B002", "R", "no")]); // auto-promoted only
  addVotes(rollBase("us-119-hr-400", 303), [member("B003", "R", "yes")]);               // human-reviewed
  addVotes(rollBase("us-119-hr-999", 304), [member("B004", "D", "yes")]);               // no vr measure at all
  const rep = await D.runDerive(repo, { memberMap });
  eq(t.rollcalls.map((r) => r.measureId), [4], "2: only the human-reviewed measure is derived");
  eq(t.memberVotes.map((m) => m.politicianId), ["cara_cruz"], "2: no member vote on a proposed / auto-approved / unmapped measure");
  eq(t.issues.filter((i) => i.reviewStatus === "proposed").length, 1, "2: the proposal is still in review");
  ok(D.isHumanDirection({ reviewStatus: "curated", reviewedBy: null }), "2: curated is a human direction");
  ok(D.isHumanDirection({ reviewStatus: "reviewed", reviewedBy: "operator" }), "2: operator-reviewed is a human direction");
  ok(!D.isHumanDirection({ reviewStatus: "reviewed", reviewedBy: "auto" }), "2: auto-approved is not");
  ok(!D.isHumanDirection({ reviewStatus: "reviewed", reviewedBy: " AUTO " }), "2: auto-approved (any case) is not");
  ok(!D.isHumanDirection({ reviewStatus: "proposed", reviewedBy: null }), "2: proposed is not");
  ok(!D.isHumanDirection({ reviewStatus: "rejected", reviewedBy: "operator" }), "2: rejected is not");
  ok(rep.mappedMeasures === 2 && rep.ambiguousBillKeys.includes("us-119-hr-500"), "2: mapped set = H.R. 100, H.R. 400; H.R. 500 ambiguous");
}

// ── 5. Ambiguous bill key: no new roll call ──────────────────────────────────
{
  const { t, repo, addVotes } = makeDb();
  addVotes(rollBase("us-119-hr-500", 305), [member("B001", "R", "yes")]);
  const rep = await D.runDerive(repo, { memberMap });
  eq(t.rollcalls.length, 0, "5: no roll call guessed onto either duplicate measure");
  ok(rep.skipped.some((s) => /not uniquely mapped/.test(s.reason)), "5: skip reported");
}

// ── Amendment keys join the vr citation ──────────────────────────────────────
{
  const keys = D.mappedBillKeys([
    { measureId: 9, congress: 119, number: "H.Amdt. 243", reviewStatus: "curated", reviewedBy: null },
    { measureId: 10, congress: 119, number: "S.J.Res. 7", reviewStatus: "curated", reviewedBy: null },
    { measureId: 11, congress: null, number: "H.B. 208", reviewStatus: "curated", reviewedBy: null },
  ]);
  eq([...keys.byKey.entries()], [["us-119-hamdt-243", 9], ["us-119-sjres-7", 10]], "keys: amendment + joint resolution keys; state measure excluded");
}

// ── Time budget ──────────────────────────────────────────────────────────────
{
  const { t, repo, addVotes } = makeDb();
  addVotes(rollBase("us-119-hr-100", 306), [member("B001", "R", "yes")]);
  const rep = await D.runDerive(repo, { memberMap, deadline: 0, now: () => 1 });
  ok(rep.stoppedEarly && t.rollcalls.length === 0 && rep.cursorAfter === null, "budget: an expired run writes nothing and keeps the cursor");
}

// ── 6. Pack queue ────────────────────────────────────────────────────────────
{
  eq(D.mergePending(["a", "b"], ["b", "c", ""]), ["a", "b", "c"], "6: pending merge dedupes, drops blanks");
  const wrote = [];
  const r1 = await D.drainPacks(["a", "b", "c"], async (p) => { if (p === "b") throw new Error("boom"); wrote.push(p); }, { concurrency: 2 });
  ok(r1.written === 2 && r1.remaining.join() === "b" && r1.errors.length === 1, "6: a failed pack stays queued");
  const r2 = await D.drainPacks(["a", "b"], async () => {}, { deadline: 0, now: () => 1 });
  ok(r2.written === 0 && r2.remaining.length === 2, "6: past the deadline the queue is carried over");
}

// ── 7. Wiring ────────────────────────────────────────────────────────────────
{
  const cron = readFileSync(join(ROOT, "netlify/functions/vr-derive-cron.mts"), "utf8");
  const m = cron.match(/schedule:\s*"([^"]+)"/);
  ok(m && /^(\*\/(1[0-5]|[1-9])|\*) \* \* \* \*$/.test(m[1]), `7: cron runs at least every 15 minutes (${m && m[1]})`);
  ok(!/CONGRESS_GOV_API_KEY/.test(cron.replace(/\/\/.*$/gm, "")), "7: cron needs no Congress.gov key");
  for (const f of ["netlify/lib/vr-derive.ts", "netlify/lib/vr-derive-db.ts", "netlify/functions/vr-derive-cron.mts"]) {
    const src = readFileSync(join(ROOT, f), "utf8").replace(/\/\/.*$/gm, "");
    ok(!/insert\(\s*vrMeasureIssues|update\(\s*vrMeasureIssues|delete\(\s*vrMeasureIssues|vr_measure_issues/.test(src), `7: ${f} never writes vr_measure_issues`);
    ok(!/proposeIssuesForMeasures|proposeForMeasures|reviewProposal|autoApprove/.test(src), `7: ${f} calls no proposal / approval path`);
    ok(!/onConflictDoUpdate|\.update\(/.test(src), `7: ${f} is insert-only`);
  }
}

if (failures.length) {
  console.error(`test-vr-derive: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-vr-derive: all ${passed} checks passed`);
