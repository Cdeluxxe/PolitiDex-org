#!/usr/bin/env node
// test-idaho-state-record.mjs — Idaho roster changeover, surname-only voters,
// no-weights mappings and the separate State record (Idaho Legislature).
//   node scripts/test-idaho-state-record.mjs   (no database, no network)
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

const dir = mkdtempSync(join(tmpdir(), "id-sr-"));
async function bundle(entry, name) {
  const out = join(dir, name + ".mjs");
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
}
const L = await bundle("netlify/lib/id-legislature-votes.ts", "id");
const S = await bundle("netlify/lib/vote-actions-states.ts", "lane");
rmSync(dir, { recursive: true, force: true });
const Bld = await import(pathToFileURL(join(ROOT, "scripts/id-legislature-votes-build.mjs")).href);

const ctx = { window: {} };
vm.runInNewContext(read("cmp-data.js"), ctx);
const D = ctx.window.CMP_DATA, C = ctx.window.CMP_CANDIDACIES || {};
const sitting = Object.entries(D).filter(([, r]) => r.state === "Idaho" && /^Idaho State (Representative|Senator)$/.test(r.office || ""));

// ── 1. roster: the 19 certified changes (journals of Dec. 3, 2026) ───────────
section("1. Idaho roster changeover (Dec. 1, 2026)");
eq(sitting.length, 105, "105 sitting Idaho legislators");
eq(sitting.filter(([, r]) => /Representative/.test(r.office)).length, 70, "70 House members");
const seat = (office, ld, pos) => sitting.filter(([, r]) => r.office === office && r.district === "LD " + ld && (pos == null || r.position === pos)).map(([k]) => k);
const SEATS = [
  ["H", 6, 1, "colton_bennett", "mccann_id"], ["H", 8, 2, "brian_beckley", "thompson_id"], ["H", 9, 1, "royer_id", "shirts_id"],
  ["H", 11, 2, "debbie_geyer", "cayler_id"], ["H", 15, 2, "jae_etchart", "healey_id"], ["H", 16, 1, "megan_woller", null],
  ["H", 22, 1, "kelly_walton", "vander_woude_id"], ["H", 24, 2, "chance_requa", "miller_id"], ["H", 25, 1, "grayson_stone", "hall_id"],
  ["H", 25, 2, "cherie_vollmer", "leavitt_id"], ["H", 26, 1, "anita_janis", "pohanka_id"], ["H", 26, 2, "kevin_marsh", "nelsen_id"],
  ["H", 29, 1, "mary_shea", "manwaring_id"], ["H", 29, 2, "nate_roberts", "burgoyne_id"],
  ["S", 1, null, "scott_herndon", "woodward_id"], ["S", 15, null, "nancy_gregory", "galloway_id"], ["S", 16, null, "galaviz_id", "rabe_id"],
  ["S", 24, null, "brent_reinke", "zuiderveld_id"], ["S", 25, null, "casey_swensen", "kohl_id"],
];
eq(SEATS.length, 19, "19 certified seat changes");
for (const [ch, ld, pos, now, was] of SEATS) {
  const office = ch === "H" ? "Idaho State Representative" : "Idaho State Senator";
  eq(seat(office, ld, pos), [now], (ch === "H" ? "House" : "Senate") + " LD " + ld + (pos ? " seat " + "AB"[pos - 1] : "") + " → " + now);
  ok(D[now].termStart === "2026-12-01" && D[now].candidate === false && !D[now].candidacyStatus, now + " is a sitting row (termStart, no candidate flags)");
  if (was) ok(D[was] && /^Former Idaho State /.test(D[was].office) && D[was].termEnd === "2026-11-30", was + " is Former with termEnd (pid kept)");
}
ok(!C.galaviz_id, "Galaviz's Senate candidacy overlay is gone (she holds the seat)");
ok(D.galaviz_id.position === undefined, "Galaviz's Senate row carries no House position");

// ── 2. surname-only voters attach (Open States lane) ─────────────────────────
section("2. the 5 surname-only Idaho voters attach by reviewed alias only");
eq(S.NAME_ONLY_ALIASES.ID, { "house:crane(12)": "crane_id", "house:crane(13)": "brent_crane_id", "house:tanner(13)": "tanner_id", "house:tanner(14)": "josh_tanner_id", "house:haws": "henderson_haws_id" }, "alias table is exactly the 5 reviewed members");
for (const pid of Object.values(S.NAME_ONLY_ALIASES.ID)) ok(D[pid] && /^Idaho State Representative$/.test(D[pid].office), pid + " is a sitting Idaho representative");
const bill = { id: "b", identifier: "H 1", session: "2026", title: "T", votes: [{ id: "ocd-vote/12345678-1234-1234-1234-123456789abc", organization: { classification: "lower" }, start_date: "2026-03-01", motion_text: "Third reading", result: "pass",
  votes: [{ option: "yes", voter_name: "Crane(13)", voter: null }, { option: "no", voter_name: "Haws", voter: null }, { option: "yes", voter_name: "Woller", voter: null }, { option: "yes", voter_name: "Crane(13)", voter: null }] }] };
const res = S.rollsFromBill(bill, "id", {});
const rows = res.rolls[0]?.rows || [];
eq(rows.map((r) => [r.memberId, r.politicianId]), [["house:crane(13)", "brent_crane_id"], ["house:haws", "henderson_haws_id"], ["house:woller", null]], "aliases attach; a substitute name stays unattached; duplicates skipped");
eq(S.rollsFromBill({ ...bill }, "wy", {}).rolls[0].rows.map((r) => r.politicianId), [null, null, null], "aliases never apply in another state");

// ── 3. no weights anywhere in the Idaho mapping ──────────────────────────────
section("3. db/vr-idaho-bills.json — no weights, one idea per row");
const F = JSON.parse(read("db/vr-idaho-bills.json"));
const raw = read("db/vr-idaho-bills.json");
ok(!/"(weight|weightLevel|level|primary|isPrimary)"\s*:/.test(raw), "no weight, level or primary field anywhere in the file");
eq(F.bills.length, 40, "40 mapped bills");
eq(F.bills.reduce((a, b) => a + b.issues.length, 0), 48, "48 idea rows");
ok(F.bills.every(L.idMappingOk), "every mapping passes the gate");
const KJ = JSON.parse(read("db/issue-keys.json")).keys;
const keys = new Set(Array.isArray(KJ) ? KJ.map((x) => (typeof x === "string" ? x : x.key)) : Object.keys(KJ));
ok(F.bills.every((b) => b.issues.every((x) => keys.has(x.issueKey))), "every issue key exists in db/issue-keys.json");
ok(new Set(F.bills.map((b) => b.bill)).size === F.bills.length, "no bill listed twice");
ok(!L.idMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], weight: 2 }] }), "a mapping that carries a weight is refused");
ok(!L.idMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], isPrimary: true }] }), "a mapping that carries isPrimary is refused");
ok(L.idMappingOk({ ...F.bills[0], issues: [{ issueKey: "union_rights", supportMeaning: "yea_opposes", rationale: "A rationale that is long enough." }] }), "key + direction + rationale is enough");
const banned = /\b(Republican|Democrat|Democratic|GOP|bipartisan|partisan|equity|Utah-first)\b/i;
ok(F.bills.every((b) => b.issues.every((x) => !banned.test(x.rationale))), "rationales carry no party labels or banned words");

// ── 4. official votes file: parse, match, substitutes ────────────────────────
section("4. db/id-legislature-votes.json — official votes, names never guessed");
const V = JSON.parse(read("db/id-legislature-votes.json"));
ok(V.rolls.every((r) => /^\d{4}-\d\d-\d\d$/.test(r.d) && Array.isArray(r.t) && r.t.length === 3), "every roll has a date and a yes-no-absent tally");
ok(V.rolls.every((r) => Object.keys(r.v).length + (r.unmatched || []).length === r.t[0] + r.t[1] + r.t[2]), "every printed name is either matched or listed unmatched");
ok(V.rolls.every((r) => Object.values(r.v).filter((x) => x === "Y").length + (r.unmatched || []).filter((u) => u.vote === "Y").length === r.t[0]), "yes counts add up to the official tally");
ok(F.bills.every((b) => V.rolls.some((r) => r.b === b.bill)), "every mapped bill has at least one official floor vote");
const mem = Bld.idahoMembers(ROOT);
eq(Bld.matchName("Hall(Stone)", "H", "2026-03-16", mem), { why: "substitute" }, "House Member(Substitute) is a substitute vote, not the member's");
eq(Bld.matchName("Woller(Rabe)", "S", "2026-03-16", mem), { why: "substitute" }, "Senate Substitute(Member) is a substitute vote");
eq(Bld.matchName("Crane(12)", "H", "2026-03-16", mem), { pid: "crane_id" }, "Crane(12) → Jaron Crane");
eq(Bld.matchName("Tanner(14)", "H", "2026-03-16", mem), { pid: "josh_tanner_id" }, "Tanner(14) → Josh Tanner");
eq(Bld.matchName("Haws", "H", "2026-03-16", mem), { pid: "henderson_haws_id" }, "Haws → Annie Henderson Haws");
eq(Bld.matchName("Galaviz", "H", "2026-03-16", mem), { pid: "galaviz_id" }, "Galaviz's 2026 House votes stay hers after her move to the Senate");
eq(Bld.matchName("Mr. Speaker", "H", "2026-03-16", mem), { pid: "moyle_id" }, "Mr. Speaker → the Speaker");
ok(!Bld.matchName("Stone", "H", "2026-03-16", mem).pid, "a member seated Dec. 1, 2026 never gets a 2026 session vote");
const subsCredited = V.rolls.some((r) => (r.unmatched || []).some((u) => u.why === "substitute" && /^\w/.test(u.name) && r.v[u.name]));
ok(!subsCredited, "no substitute vote is credited");
for (const pid of ["brent_crane_id", "crane_id", "tanner_id", "josh_tanner_id", "henderson_haws_id"]) ok(V.rolls.some((r) => r.v[pid]), pid + " has official votes attached");

// ── 5. State record scoring ──────────────────────────────────────────────────
section("5. State record (Idaho Legislature)");
const counting = L.idCountingRolls(V, F);
ok([...counting.keys()].every((i) => !L.idLopsided(V.rolls[i].t)), "no counting vote has a losing side under 10%");
const perBillChamber = new Set([...counting.keys()].map((i) => V.rolls[i].b + "|" + V.rolls[i].c));
eq(perBillChamber.size, counting.size, "at most one counting vote per bill per chamber");
const h516 = V.rolls.map((r, i) => [r, i]).filter(([r]) => r.b === "2026/H0516" && r.c === "H");
ok(h516.length === 2 && counting.has(h516[1][1]) && !counting.has(h516[0][1]), "H 516: the House's last vote (concurrence, Apr 2) counts, not the Feb vote");
const s1430 = V.rolls.findIndex((r) => r.b === "2026/S1430" && r.c === "S");
ok(s1430 >= 0 && !counting.has(s1430), "S 1430 Senate 31-3 is lopsided and skipped");
eq(L.idLopsided([63, 7, 0]), false, "63-7 (exactly 10%) is not lopsided");
eq(L.idLopsided([62, 5, 3]), true, "62-5 is lopsided");
const rec = L.idStateRecordFrom(V, F, "brent_crane_id");
ok(rec && rec.label === "State record (Idaho Legislature)" && rec.state === "ID" && rec.votes.length > 10, "Brent Crane has a State record");
ok(rec.votes.every((v) => v.position === "yea" || v.position === "nay"), "only Yes or No counts");
ok(rec.votes.every((v) => v.issues.every((x) => Object.keys(x).sort().join() === "issueKey,rationale,supportMeaning")), "record issues carry no weight fields");
const h704 = rec.votes.find((v) => v.billRef === "2026/H0704");
ok(h704 && h704.issues.filter((x) => x.issueKey === "e_verify").length === 2, "H 704 counts twice on E-Verify (two separate ideas)");
eq(L.idStateRecordFrom(V, F, "royer_id"), null, "a member seated in Dec. 2026 has no record yet");
eq(L.idStateRecordFrom(V, F, "harshman_wy"), null, "a non-Idaho profile has no Idaho record");
const page = { politicianId: "brent_crane_id", kind: "state-legislature-votes", total: 1, hiddenAsCurated: 0, capped: false, page: 1, pageSize: 10, hasMore: false, states: [{ code: "ID", name: "Idaho" }], source: "Open States", issue: null, topics: {},
  items: [{ key: "ID-1", state: "ID", stateName: "Idaho", chamber: "house", chamberLabel: "House", bill: "H 704", title: null, motion: null, date: "2026-02-27", vote: V.rolls.find((r) => r.b === "2026/H0704").v.brent_crane_id === "Y" ? "yes" : "no", voteWord: "Yes", result: null, resultLabel: null, tally: null, sourceUrl: "https://openstates.org/", sourceName: "x", billKey: "id-2026-h704", subjects: [], topics: [] }] };
const att = L.idAttachStateRecordFrom(V, F, page, "brent_crane_id", { page: 1, pageSize: 10 });
ok(att.stateRecord && att.items[0].counted === true && att.items[0].countsToward.includes("e_verify"), "Open States row on a counting vote is marked counted; record rides on page 1");
ok(!L.idAttachStateRecordFrom(V, F, page, "brent_crane_id", { page: 2, pageSize: 10 }).stateRecord, "no record on page 2");
const empty = L.idAttachStateRecordFrom(V, F, { ...page, total: 0, items: [] }, "brent_crane_id", { page: 1, pageSize: 10 });
ok(empty.total > 0 && empty.items.every((x) => x.counted) && empty.stateRecord, "no Open States rows yet → page built from the official votes");
eq(L.idAttachStateRecordFrom(V, F, page, "nobody", { page: 1, pageSize: 10 }), page, "a member with no Idaho record gets the page unchanged");

// ── 6. wiring ────────────────────────────────────────────────────────────────
section("6. wiring");
ok(/idAttachStateRecord\(await readStateVotes/.test(read("netlify/functions/voting-record.mts")), "voting-record.mts adds the Idaho record to the Open States page");
const vr = read("voting-record.js");
ok(!/only Wyoming floor votes/.test(vr) && /srInfoHtml\(r\.stateName\)/.test(vr), "the State record note names the member's own state");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
