#!/usr/bin/env node
// test-nebraska-state-record.mjs — Nebraska roster check, official name
// matching, Tier 2 audit check, no-weights mappings and the separate State
// record (Nebraska Legislature).
//   node scripts/test-nebraska-state-record.mjs   (no database, no network)
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; console.log("  ✓ " + m); } else { failed++; console.log("  ✗ " + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? m : m + " — expected " + JSON.stringify(b) + ", got " + JSON.stringify(a));
const section = (s) => console.log("\n" + s);

const dir = mkdtempSync(join(tmpdir(), "ne-sr-"));
async function bundle(entry, name) {
  const out = join(dir, name + ".mjs");
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
}
const L = await bundle("netlify/lib/ne-legislature-votes.ts", "ne");
const S = await bundle("netlify/lib/vote-actions-states.ts", "lane");
rmSync(dir, { recursive: true, force: true });
const Bld = await import(pathToFileURL(join(ROOT, "scripts/ne-legislature-votes-build.mjs")).href);

const ctx = { window: {} };
vm.runInNewContext(read("cmp-data.js"), ctx);
const D = ctx.window.CMP_DATA;
const sitting = Object.entries(D).filter(([, r]) => r.state === "Nebraska" && r.office === "Nebraska State Senator");
const dist = (s) => { const m = /(\d+)\s*$/.exec(String(s || "")); return m ? +m[1] : 0; };

// ── 1. roster: all 49 unicameral seats match the official 2026 roster ────────
section("1. Nebraska roster (Dec. 2026, 109th Legislature)");
eq(sitting.length, 49, "49 sitting Nebraska State Senators");
const seats = new Set(sitting.map(([, r]) => dist(r.district)));
eq(seats.size, 49, "49 unique legislative districts (LD 1 through LD 49)");
ok(Array.from({ length: 49 }, (_, i) => i + 1).every((d) => seats.has(d)), "every district 1..49 has a sitting senator");
ok(!sitting.some(([, r]) => r.candidate), "no incoming 2027 candidate is seated");
const ids = Bld.NE_NAME_IDS;
eq(Object.keys(ids).length, 49, "49 reviewed roll-call sheet names");
eq(new Set(Object.values(ids)).size, 49, "each roll-call name maps to its own profile");
ok(Object.values(ids).every((pid) => sitting.some(([k]) => k === pid)), "every mapped roll-call name is a sitting Nebraska State Senator");
ok(Object.keys(Bld.NE_DEPARTED).every((nm) => !(nm in ids)), "departed member (McKeon) is not in sitting map");
eq(Bld.neResolveName("Meyer", 2025), "meyer_ne", "unqualified 'Meyer' on 2025 sheets resolves to Glen Meyer (LD 17)");
eq(Bld.neResolveName("Meyer", 2026), null, "unqualified 'Meyer' on 2026 sheets is never guessed");
eq(Bld.neResolveName("Meyer, G.*", 2026), "meyer_ne", "'Meyer, G.*' resolves to Glen Meyer");
eq(Bld.neResolveName("Meyer, F.*", 2026), "fred_meyer_ne", "'Meyer, F.*' resolves to Fred Meyer");
eq(Bld.neResolveName("Cavanaugh, J.", 2025), "john_cavanaugh_ne", "'Cavanaugh, J.' resolves to John Cavanaugh");
eq(Bld.neResolveName("Cavanaugh, M.*", 2025), "machaela_cavanaugh", "'Cavanaugh, M.*' resolves to Machaela Cavanaugh");
eq(Bld.neResolveName("McKeon", 2025), null, "departed Dan McKeon resolves to null (listed as unmatched)");

// ── 2. Open States lane: Nebraska bill numbers ───────────────────────────────
section("2. Open States lane");
eq(S.stateBillKey("ne", "2025", "LB 89"), "ne-2025-lb89", "Nebraska bill number 'LB 89' keys cleanly");
eq(S.stateBillKey("ne", "2026", "LB 1261"), "ne-2026-lb1261", "Nebraska bill number 'LB 1261' keys cleanly");

// ── 3. db/vr-nebraska-bills.json — no weights, one idea per row ──────────────
section("3. db/vr-nebraska-bills.json — no weights, one idea per row");
const F = JSON.parse(read("db/vr-nebraska-bills.json"));
const raw = read("db/vr-nebraska-bills.json");
ok(!/"(weight|weightLevel|level|primary|isPrimary)"\s*:/.test(raw), "no weight, level or primary field anywhere in the file");
eq(F.bills.length, 38, "38 mapped bills");
eq(F.bills.reduce((a, b) => a + b.issues.length, 0), 39, "39 idea rows");
eq(F.bills.filter((b) => b.year === 2025).length, 24, "24 mapped 2025 bills");
eq(F.bills.filter((b) => b.year === 2026).length, 14, "14 mapped 2026 bills");
ok(F.bills.every(L.neMappingOk), "every mapping passes the gate");
const KJ = JSON.parse(read("db/issue-keys.json")).keys;
const keys = new Set(Array.isArray(KJ) ? KJ.map((x) => (typeof x === "string" ? x : x.key)) : Object.keys(KJ));
ok(F.bills.every((b) => b.issues.every((x) => keys.has(x.issueKey))), "every issue key exists in db/issue-keys.json");
ok(new Set(F.bills.map((b) => b.year + " " + b.bill)).size === F.bills.length, "no bill listed twice");
ok(F.bills.every((b) => b.sourceUrl === L.neBillUrl(b.year + " " + b.bill)), "every source link is the bill's official nebraskalegislature.gov page");
ok(Array.isArray(F._refused) && F._refused.every((x) => x.bill && x.year && x.why), "refused bills are listed with year and reasons");
ok(!F._refused.some((x) => F.bills.some((b) => b.bill === x.bill && b.year === x.year)), "no bill is both mapped and refused");
ok(!L.neMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], weight: 2 }] }), "a mapping that carries a weight is refused");
ok(!L.neMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], isPrimary: true }] }), "a mapping that carries isPrimary is refused");
ok(!L.neMappingOk({ ...F.bills[0], sourceUrl: "https://example.com/x" }), "a mapping without an official nebraskalegislature.gov source is refused");
ok(!L.neMappingOk({ ...F.bills[0], year: 2024 }), "a mapping outside the 2025 and 2026 sessions is refused");
const banned = /\b(Republican|Democrat|Democratic|GOP|bipartisan|partisan|equity|Utah-first)\b/i;
ok(F.bills.every((b) => b.issues.every((x) => !banned.test(x.rationale))), "rationales carry no party labels or banned words");

// ── 4. official votes file & Tier 2 audit ────────────────────────────────────
section("4. official votes file & Tier 2 audit");
const V = JSON.parse(read("db/ne-legislature-votes.json"));
eq(Object.keys(V.bills).length, F.bills.length, "every mapped bill is present in db/ne-legislature-votes.json");
ok(V.rolls.length >= F.bills.length, "at least one official Final Reading roll call per mapped bill");
ok(V.rolls.every((r) => r.c === "S"), "every roll call uses unicameral chamber code 'S'");
ok(V.rolls.every((r) => Object.keys(r.v).every((pid) => sitting.some(([k]) => k === pid))), "every matched voter id is a sitting Nebraska State Senator");
ok(V.rolls.every((r) => {
  const y = Object.values(r.v).filter((x) => x === "Y").length + (r.unmatched || []).filter((x) => x.vote === "Y").length;
  const n = Object.values(r.v).filter((x) => x === "N").length + (r.unmatched || []).filter((x) => x.vote === "N").length;
  const a = Object.values(r.v).filter((x) => x === "A").length + (r.unmatched || []).filter((x) => x.vote === "A").length;
  return y === r.t[0] && n === r.t[1] && a === r.t[2];
}), "every roll call's matched + departed voter counts equal its official [yes, no, other] tally");

const A = JSON.parse(read("db/ne-legislature-audit.json"));
ok(A.tier2Criteria && A.tier2Criteria.passed === true, "Tier 2 audit report passed");
eq(A.tier2Criteria.sampleSize, 30, "Tier 2 audit checked 30 floor roll calls");
ok(A.tier2Criteria.finalPassageOnly === true, "Tier 2 audit confirmed Final Reading votes only");
ok(A.tier2Criteria.rosterMatchRatePct >= 90, "Tier 2 audit roster match rate >= 90% (" + A.tier2Criteria.rosterMatchRatePct + "%)");

// ── 5. State record & attach behavior ────────────────────────────────────────
section("5. State record & attach behavior");
const counting = L.neCountingRolls(V, F);
eq(counting.size, 38, "38 counting roll calls (one per mapped bill, all >=10% losing side)");
const sample = "john_arch";
const rec = L.neStateRecordFrom(V, F, sample);
ok(rec && rec.state === "NE" && rec.stateName === "Nebraska", "State record built for Speaker John Arch");
eq(rec.label, "State record (Nebraska Legislature)", "State record label names Nebraska Legislature");
ok(rec.votes.length >= 30, "John Arch has " + rec.votes.length + " counting votes");
ok(rec.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Nebraska Legislature"), "every vote carries chamber 'senate' and label 'Nebraska Legislature'");
const fredRec = L.neStateRecordFrom(V, F, "fred_meyer_ne");
ok(fredRec && fredRec.votes.length >= 14 && fredRec.votes.every((v) => v.date >= "2026-01-01"), "Fred Meyer (appointed Jan 2026) has only 2026 votes (" + (fredRec ? fredRec.votes.length : 0) + ")");
const page = { politicianId: sample, kind: "state-legislature-votes", total: 1, hiddenAsCurated: 0, capped: false, page: 1, pageSize: 10, hasMore: false, states: [{ code: "NE", name: "Nebraska" }], source: "openstates", issue: null, topics: {}, items: [{ key: "x", state: "NE", stateName: "Nebraska", chamber: "senate", chamberLabel: "Nebraska Legislature", bill: rec.votes[0].billRef, title: rec.votes[0].title, motion: "Final Reading", date: rec.votes[0].date, vote: rec.votes[0].position === "yea" ? "yes" : "no", voteWord: rec.votes[0].voteWord, result: "Passed", resultLabel: "Passed", tally: rec.votes[0].tally, sourceUrl: rec.votes[0].sourceUrl, sourceName: "Open States", billKey: "ne-x", subjects: [], topics: [] }], through: rec.votes[0].date, asOf: null };
const attached = L.neAttachStateRecordFrom(V, F, page, sample, { page: 1, pageSize: 10 });
ok(attached.stateRecord && attached.items[0].counted === true && attached.items[0].countsToward.length > 0, "existing Open States row on a counting vote is marked counted with its topic keys");
const empty = L.neAttachStateRecordFrom(V, F, { ...page, total: 0, items: [] }, sample, { page: 1, pageSize: 10 });
ok(empty.total > 0 && empty.items.every((x) => x.counted) && empty.stateRecord, "no Open States rows yet -> page built from official votes");
eq(L.neAttachStateRecordFrom(V, F, page, "nobody", { page: 1, pageSize: 10 }), page, "a member with no Nebraska record gets the page unchanged");

// ── 6. wiring ────────────────────────────────────────────────────────────────
section("6. wiring");
const fn = read("netlify/functions/voting-record.mts");
ok(/neAttachStateRecord\(\s*sdAttachStateRecord\(\s*mtAttachStateRecord\(\s*coAttachStateRecord\(\s*idAttachStateRecord\(await readStateVotes/.test(fn), "voting-record.mts adds the Nebraska record after the South Dakota record");
const vr = read("voting-record.js");
ok(!/only Wyoming floor votes/.test(vr) && /srInfoHtml\(r\.stateName\)/.test(vr), "the State record note names the member's own state");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
