#!/usr/bin/env node
// test-south-dakota-state-record.mjs — South Dakota roster check, official id
// matching, no-weights mappings and the separate State record (South Dakota Legislature).
//   node scripts/test-south-dakota-state-record.mjs   (no database, no network)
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

const dir = mkdtempSync(join(tmpdir(), "sd-sr-"));
async function bundle(entry, name) {
  const out = join(dir, name + ".mjs");
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
}
const L = await bundle("netlify/lib/sd-legislature-votes.ts", "sd");
const S = await bundle("netlify/lib/vote-actions-states.ts", "lane");
rmSync(dir, { recursive: true, force: true });
const Bld = await import(pathToFileURL(join(ROOT, "scripts/sd-legislature-votes-build.mjs")).href);

const ctx = { window: {} };
vm.runInNewContext(read("cmp-data.js"), ctx);
const D = ctx.window.CMP_DATA;
const sitting = Object.entries(D).filter(([, r]) => r.state === "South Dakota" && /^South Dakota State (Representative|Senator)$/.test(r.office || ""));
const isHouse = (o) => /Representative/.test(o);
const dist = (s) => { const m = /(\d+)\s*([AB]?)\s*$/i.exec(String(s || "")); return m ? String(+m[1]) + m[2].toUpperCase() : String(s); };

// ── 1. roster: all 105 seats match the official 2026 session roster ──────────
section("1. South Dakota roster (Dec. 2026, 101st Legislature)");
eq(sitting.length, 105, "105 sitting South Dakota legislators");
eq(sitting.filter(([, r]) => isHouse(r.office)).length, 70, "70 House members");
eq(sitting.filter(([, r]) => !isHouse(r.office)).length, 35, "35 Senators");
const seats = {};
for (const [, r] of sitting) { const k = (isHouse(r.office) ? "H" : "S") + dist(r.district); seats[k] = (seats[k] || 0) + 1; }
eq(Object.keys(seats).filter((k) => k.startsWith("S")).length, 35, "35 Senate districts"); eq(Object.keys(seats).filter((k) => k.startsWith("H")).length, 37, "35 House districts, two of them split into A and B");
ok(Object.entries(seats).every(([k, n]) => (k.startsWith("S") || /[AB]$/.test(k) ? n === 1 : n === 2)), "each Senate seat and split House seat has one member, each other House district has two");
ok(!sitting.some(([, r]) => r.candidate), "no incoming 2027 candidate is seated");
const ids = Bld.SD_PERSON_IDS;
eq(Object.keys(ids).length, 105, "105 reviewed PersonIds");
eq(new Set(Object.values(ids)).size, 105, "each PersonId maps to its own profile");
ok(Object.values(ids).every((pid) => sitting.some(([k]) => k === pid)), "every mapped PersonId is a sitting South Dakota legislator");
ok(Object.keys(Bld.SD_DEPARTED).every((id) => !(id in ids)), "members who left in 2025 are not mapped");

// ── 2. Open States lane: South Dakota bill numbers ──────────────────────────
section("2. Open States lane");
eq(S.stateBillKey("sd", "2025", "HB 1052"), "sd-2025-hb1052", "South Dakota bill number 'HB 1052' keys cleanly");
ok(S.stateBillKey("sd", "2025", "SB 190") !== S.stateBillKey("sd", "2026", "SB 190"), "SB 190 in 2025 and 2026 are different bills");

// ── 3. no weights anywhere in the South Dakota mapping ───────────────────────
section("3. db/vr-south-dakota-bills.json — no weights, one idea per row");
const F = JSON.parse(read("db/vr-south-dakota-bills.json"));
const raw = read("db/vr-south-dakota-bills.json");
ok(!/"(weight|weightLevel|level|primary|isPrimary)"\s*:/.test(raw), "no weight, level or primary field anywhere in the file");
eq(F.bills.length, 40, "40 mapped bills");
eq(F.bills.reduce((a, b) => a + b.issues.length, 0), 41, "41 idea rows");
eq(F.bills.filter((b) => b.year === 2025).length, 26, "26 mapped 2025 bills");
eq(F.bills.filter((b) => b.year === 2026).length, 14, "14 mapped 2026 bills");
ok(F.bills.every(L.sdMappingOk), "every mapping passes the gate");
const KJ = JSON.parse(read("db/issue-keys.json")).keys;
const keys = new Set(Array.isArray(KJ) ? KJ.map((x) => (typeof x === "string" ? x : x.key)) : Object.keys(KJ));
ok(F.bills.every((b) => b.issues.every((x) => keys.has(x.issueKey))), "every issue key exists in db/issue-keys.json");
ok(new Set(F.bills.map((b) => b.year + " " + b.bill)).size === F.bills.length, "no bill listed twice in the same session");
ok(F.bills.some((b) => b.bill === "SB 190" && b.year === 2025) && F.bills.some((b) => b.bill === "SB 190" && b.year === 2026), "SB 190 is mapped in both sessions as two bills");
ok(F.bills.some((b) => b.bill === "HB 1220" && b.year === 2025) && F.bills.some((b) => b.bill === "HB 1220" && b.year === 2026), "HB 1220 is mapped in both sessions as two bills");
ok(F.bills.every((b) => b.sourceUrl === L.sdBillUrl(b.year + " " + b.bill)), "every source link is the bill's official sdlegislature.gov page");
ok(Array.isArray(F._refused) && F._refused.every((x) => x.bill && x.year && x.why), "refused bills are listed with year and reasons");
eq(F._refused.length, 28, "28 refused bills");
ok(!F._refused.some((x) => F.bills.some((b) => b.bill === x.bill && b.year === x.year)), "no bill is both mapped and refused");
ok(!L.sdMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], weight: 2 }] }), "a mapping that carries a weight is refused");
ok(!L.sdMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], isPrimary: true }] }), "a mapping that carries isPrimary is refused");
ok(!L.sdMappingOk({ ...F.bills[0], sourceUrl: "https://example.com/x" }), "a mapping without an official sdlegislature.gov source is refused");
ok(!L.sdMappingOk({ ...F.bills[0], year: 2024 }), "a mapping outside the 2025 and 2026 sessions is refused");
const banned = /\b(Republican|Democrat|Democratic|GOP|bipartisan|partisan|equity|Utah-first)\b/i;
ok(F.bills.every((b) => b.issues.every((x) => !banned.test(x.rationale))), "rationales carry no party labels or banned words");

// ── 4. official votes file: parse, match ─────────────────────────────────────
section("4. db/sd-legislature-votes.json — official votes, ids never guessed");
const V = JSON.parse(read("db/sd-legislature-votes.json"));
ok(!/"(weight|weightLevel|primary|isPrimary)"\s*:/.test(read("db/sd-legislature-votes.json")), "no weight fields in the votes file");
eq(V.rolls.length, 76, "76 official floor roll calls on passage");
ok(V.rolls.every((r) => /^\d{4}-\d\d-\d\d$/.test(r.d) && Array.isArray(r.t) && r.t.length === 3), "every roll has a date and a yes-no-other tally");
ok(V.rolls.every((r) => r.t[0] + r.t[1] === Object.values(r.v).filter((x) => x !== "A").length + (r.unmatched || []).filter((u) => u.vote !== "A").length), "yes and no counts add up to the listed Yes/No votes");
ok(V.rolls.every((r) => Object.keys(r.v).length + (r.unmatched || []).length === r.t[0] + r.t[1] + r.t[2]), "every listed member is either matched or listed unmatched");
ok(V.rolls.every((r) => Object.values(r.v).filter((x) => x === "Y").length + (r.unmatched || []).filter((u) => u.vote === "Y").length === r.t[0]), "yes counts add up to the tally");
ok(V.rolls.every((r) => Object.values(r.v).filter((x) => x === "N").length + (r.unmatched || []).filter((u) => u.vote === "N").length === r.t[1]), "no counts add up to the tally");
ok(V.rolls.every((r) => r.t[0] + r.t[1] + r.t[2] <= (r.c === "H" ? 70 : 35)), "no member list is larger than its chamber");
ok(F.bills.every((b) => V.rolls.some((r) => r.b === b.bill && r.y === b.year)), "every mapped bill has at least one official floor vote");
ok(V.rolls.every((r) => V.bills[r.y + " " + r.b]), "every roll names a mapped bill and session");
ok(V.rolls.every((r, i) => i === 0 || Date.parse(V.rolls[i - 1].ts) <= Date.parse(r.ts)), "rolls are in time order");
ok(V.rolls.every((r) => /[+-]\d\d:\d\d$/.test(r.ts)), "every roll keeps its official Central offset");
ok(V.rolls.every((r) => ["Do Pass", "Do Pass as amended", "Concur in amendments", "Conference Committee report adopted", "Veto override"].includes(r.m)), "only floor votes on passage are kept");
ok(!V.rolls.some((r) => /Reconsider|Amend$|Table|Calendar|Not Adopted|Do Not Concur|Smoke/i.test(r.m)), "no reconsider, amendment, table, calendar, smoke-out or rejected conference votes");
ok(V.rolls.some((r) => r.m === "Veto override" && r.b === "HB 1132" && r.y === 2025), "the HB 1132 (2025) veto override is kept as a vote on passage");
eq(V.stats.openStatesChecked, 76, "all 76 rolls cross-checked against Open States");
const un = {};
for (const r of V.rolls) for (const u of r.unmatched || []) un[u.name.split(" (")[0]] = (un[u.name.split(" (")[0]] || 0) + 1;
eq(Object.keys(un).sort(), ["Christopher Reder", "David Wheeler", "Richard Vasgaard", "Tony Venhuizen"], "unmatched votes are only the 4 members who left in 2025 and have no profile");
ok(Object.values(V.bills).every((b) => ["Became law.", "Did not pass.", "Vetoed by the Governor."].includes(b.outcome)), "every mapped bill has an outcome");
eq(V.bills["2025 HB 1132"].outcome, "Vetoed by the Governor.", "HB 1132 (2025) is listed as vetoed");
const full = (desc, body = "H") => ({ Description: desc, Vote: { VoteId: 1, Yeas: 1, Nays: 0 }, ActionCommittee: { FullBody: true, Body: body } });
for (const [d, keep] of [["Do Pass", true], ["Do Pass as amended", true], ["Concur in amendments", true], ["Conference Committee report adopted", true], ["Veto override", true],
  ["Reconsider (vote by which passed/lost)", false], ["Amend", false], ["Table", false], ["Place on Calendar (JR 6F-6)", false],
  ["Conference Committee Report Do Not Concur/Appoint", false], ["Conference Committee Report Not Adopted/Do Not Appoint", false]]) {
  eq(Bld.passageActions([full(d)]).length === 1, keep, (keep ? "kept: " : "dropped: ") + d);
}
eq(Bld.passageActions([{ ...full("Do Pass"), ActionCommittee: { FullBody: false, Body: "H" } }]).length, 0, "dropped: a committee vote");
const members = new Map(Array.from({ length: 70 }, (_, i) => [i + 1, { personId: 1000 + i, name: "M" + i }]));
const mkVote = (n, opt = {}) => ({ PresidentVote: null, Bill: [{ BillType: "HB", BillNumberOnly: 1052 }], Yeas: n, Nays: 0, Excused: 0, Absent: 0, Present: 0, NotVoting: 0,
  RollCalls: Array.from({ length: n }, (_, i) => ({ SessionMemberId: opt.dup && i === 1 ? 1 : i + 1, Vote1: "Yea" })), ...opt.over });
let threw = false; try { Bld.readRecord(mkVote(69, { dup: true }), null, members, "x"); } catch { threw = true; }
ok(threw, "a SessionMemberId listed twice stops the build");
threw = false; try { Bld.readRecord(mkVote(69, { over: { Yeas: 68, Nays: 1 } }), null, members, "x"); } catch { threw = true; }
ok(threw, "rows that do not match the official Yeas/Nays stop the build");
threw = false; try { Bld.readRecord(mkVote(69, { over: { Excused: 2 } }), null, members, "x"); } catch { threw = true; }
ok(threw, "a member list that does not add up to the official totals stops the build");
eq(Bld.readRecord(mkVote(69), null, members, "x", { bill: "HB 1052" }).yes, 69, "a clean 69-row House list (one vacancy) is read");
eq(Bld.utcDay("2025-03-12T19:30:00-05:00"), "2025-03-13", "an evening Central vote falls on the next UTC day");
eq(L.sdUtcDay("2026-01-29T19:30:00-06:00"), "2026-01-30", "a winter evening Central vote falls on the next UTC day");

// ── 5. State record scoring ──────────────────────────────────────────────────
section("5. State record (South Dakota Legislature)");
const counting = L.sdCountingRolls(V, F);
eq(counting.size, 56, "56 counting roll calls");
ok([...counting.keys()].every((i) => !L.sdLopsided(V.rolls[i].t)), "no counting vote has a losing side under 10%");
const perBillChamber = new Set([...counting.keys()].map((i) => V.rolls[i].y + " " + V.rolls[i].b + "|" + V.rolls[i].c));
eq(perBillChamber.size, counting.size, "at most one counting vote per bill per chamber");
eq(L.sdLopsided([63, 7, 0]), false, "63-7 (exactly 10%) is not lopsided");
eq(L.sdLopsided([62, 5, 3]), true, "62-5 is lopsided");
const sample = Object.values(ids).find((pid) => L.sdStateRecordFrom(V, F, pid)?.votes.length > 10);
const rec = L.sdStateRecordFrom(V, F, sample);
ok(rec && rec.label === "State record (South Dakota Legislature)" && rec.state === "SD" && rec.votes.length > 10, sample + " has a State record");
ok(rec.votes.every((v) => v.position === "yea" || v.position === "nay"), "only Yes or No counts");
ok(rec.votes.every((v) => v.issues.every((x) => Object.keys(x).sort().join() === "issueKey,rationale,supportMeaning")), "record issues carry no weight fields");
ok(rec.votes.every((v) => /^https:\/\/sdlegislature\.gov\/Session\/Bill\/\d+$/.test(v.sourceUrl)), "every vote links to its official sdlegislature.gov page");
ok(rec.votes.every((v) => /^[HS]B \d+ \(202[56]\)$/.test(v.bill)), "every vote names its bill with its session year");
let covered = 0, yn = 0;
for (const pid of Object.values(ids)) { const r = L.sdStateRecordFrom(V, F, pid); if (r) { covered++; yn += r.votes.length; } }
eq(covered, 105, "105 profiles have a State record");
eq(yn, 3006, "3006 counting Yes/No votes");
eq(L.sdStateRecordFrom(V, F, "garcia_co"), null, "a non-South Dakota profile has no South Dakota record");
const one = rec.votes[0];
const page = { politicianId: sample, kind: "state-legislature-votes", total: 1, hiddenAsCurated: 0, capped: false, page: 1, pageSize: 10, hasMore: false, states: [{ code: "SD", name: "South Dakota" }], source: "Open States", issue: null, topics: {},
  items: [{ key: "SD-1", state: "SD", stateName: "South Dakota", chamber: one.chamber, chamberLabel: one.chamberLabel, bill: one.billRef, title: null, motion: null, date: one.date, vote: one.position === "yea" ? "yes" : "no", voteWord: one.voteWord, result: null, resultLabel: null, tally: null, sourceUrl: "https://openstates.org/", sourceName: "x", billKey: "sd-x", subjects: [], topics: [] }] };
const att = L.sdAttachStateRecordFrom(V, F, page, sample, { page: 1, pageSize: 10 });
ok(att.stateRecord && att.items[0].counted === true && att.items[0].countsToward.includes(one.issues[0].issueKey), "Open States row on a counting vote is marked counted; record rides on page 1");
ok(!L.sdAttachStateRecordFrom(V, F, page, sample, { page: 2, pageSize: 10 }).stateRecord, "no record on page 2");
const empty = L.sdAttachStateRecordFrom(V, F, { ...page, total: 0, items: [] }, sample, { page: 1, pageSize: 10 });
ok(empty.total > 0 && empty.items.every((x) => x.counted) && empty.stateRecord, "no Open States rows yet → page built from the official votes");
eq(L.sdAttachStateRecordFrom(V, F, page, "nobody", { page: 1, pageSize: 10 }), page, "a member with no South Dakota record gets the page unchanged");
const idx = [...counting.keys()].find((i) => { const r = V.rolls[i]; const u = L.sdUtcDay(r.ts); return u && u !== r.d; });
if (idx !== undefined) {
  const r = V.rolls[idx];
  const who = Object.keys(r.v).find((p) => r.v[p] === "Y" || r.v[p] === "N");
  const pg = { ...page, politicianId: who, items: [{ ...page.items[0], chamber: r.c === "S" ? "senate" : "house", bill: r.b, date: L.sdUtcDay(r.ts), vote: r.v[who] === "Y" ? "yes" : "no" }] };
  ok(L.sdAttachStateRecordFrom(V, F, pg, who, { page: 1, pageSize: 10 }).items[0].counted === true, "a counting vote dated the next day in UTC is still marked counted");
} else ok(true, "no counting South Dakota vote falls on the next UTC day (all votes were daytime)");

// ── 6. wiring ────────────────────────────────────────────────────────────────
section("6. wiring");
const fn = read("netlify/functions/voting-record.mts");
ok(/sdAttachStateRecord\(\s*mtAttachStateRecord\(\s*coAttachStateRecord\(\s*idAttachStateRecord\(await readStateVotes/.test(fn), "voting-record.mts adds the South Dakota record after the Montana record");
const vr = read("voting-record.js");
ok(!/only Wyoming floor votes/.test(vr) && /srInfoHtml\(r\.stateName\)/.test(vr), "the State record note names the member's own state");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
