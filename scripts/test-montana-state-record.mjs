#!/usr/bin/env node
// test-montana-state-record.mjs — Montana roster check, official id matching,
// no-weights mappings and the separate State record (Montana Legislature).
//   node scripts/test-montana-state-record.mjs   (no database, no network)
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

const dir = mkdtempSync(join(tmpdir(), "mt-sr-"));
async function bundle(entry, name) {
  const out = join(dir, name + ".mjs");
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
}
const L = await bundle("netlify/lib/mt-legislature-votes.ts", "mt");
const S = await bundle("netlify/lib/vote-actions-states.ts", "lane");
rmSync(dir, { recursive: true, force: true });
const Bld = await import(pathToFileURL(join(ROOT, "scripts/mt-legislature-votes-build.mjs")).href);

const ctx = { window: {} };
vm.runInNewContext(read("cmp-data.js"), ctx);
const D = ctx.window.CMP_DATA;
const sitting = Object.entries(D).filter(([, r]) => r.state === "Montana" && /^Montana State (Representative|Senator)$/.test(r.office || ""));
const isHouse = (o) => /Representative/.test(o);

// ── 1. roster: all 150 seats match the official 2025 session roster ──────────
section("1. Montana roster (150 seats; 69th Legislature until Jan. 4, 2027, then the 70th)");
eq(sitting.length, 150, "150 sitting Montana legislators");
eq(sitting.filter(([, r]) => isHouse(r.office)).length, 100, "100 House members");
eq(sitting.filter(([, r]) => !isHouse(r.office)).length, 50, "50 Senators");
const seats = new Set(sitting.map(([, r]) => (isHouse(r.office) ? "H" : "S") + Number(String(r.district).replace(/\D/g, ""))));
eq(seats.size, 150, "every seat held by exactly one member");
ok(!sitting.some(([, r]) => r.candidate), "no incoming 2027 candidate is seated");
const ids = Bld.MT_LEGISLATOR_IDS;
eq(Object.keys(ids).length, 150, "150 reviewed legislator ids");
eq(new Set(Object.values(ids)).size, 150, "each legislator id maps to its own profile");
// Jan. 4, 2027 changeover (70th Legislature): a mapped 2025-session voter who left
// office keeps the profile as "Former Montana State ...", so the 2025 votes still
// attribute. Every mapped id must be sitting, or Former with termEnd 2027-01-03.
const formerJan4 = (pid) => D[pid] && /^Former Montana State (Representative|Senator)$/.test(D[pid].office || "") && D[pid].termEnd === "2027-01-03";
ok(Object.values(ids).every((pid) => sitting.some(([k]) => k === pid) || formerJan4(pid)), "every mapped id is a sitting Montana legislator, or a Former one who left on Jan. 4, 2027");
ok(Object.keys(Bld.MT_DEPARTED).every((id) => !(id in ids)), "members who left in 2025 are not mapped");

// ── 2. Open States lane: Montana bill numbers and voters ─────────────────────
section("2. Open States lane");
eq(S.NAME_ONLY_ALIASES.MT, undefined, "Montana needs no name-only aliases (every Montana voter in the dump has an id)");
eq(S.stateBillKey("mt", "2025", "HB 809"), "mt-2025-hb809", "Montana bill number 'HB 809' keys cleanly");

// ── 3. no weights anywhere in the Montana mapping ────────────────────────────
section("3. db/vr-montana-bills.json — no weights, one idea per row");
const F = JSON.parse(read("db/vr-montana-bills.json"));
const raw = read("db/vr-montana-bills.json");
ok(!/"(weight|weightLevel|level|primary|isPrimary)"\s*:/.test(raw), "no weight, level or primary field anywhere in the file");
eq(F.bills.length, 33, "33 mapped bills");
eq(F.bills.reduce((a, b) => a + b.issues.length, 0), 33, "33 idea rows");
ok(F.bills.every(L.mtMappingOk), "every mapping passes the gate");
const KJ = JSON.parse(read("db/issue-keys.json")).keys;
const keys = new Set(Array.isArray(KJ) ? KJ.map((x) => (typeof x === "string" ? x : x.key)) : Object.keys(KJ));
ok(F.bills.every((b) => b.issues.every((x) => keys.has(x.issueKey))), "every issue key exists in db/issue-keys.json");
ok(new Set(F.bills.map((b) => b.bill)).size === F.bills.length, "no bill listed twice");
ok(F.bills.every((b) => b.sourceUrl === L.mtBillUrl(b.bill)), "every source link is the bill's official bills.legmt.gov page");
ok(Array.isArray(F._refused) && F._refused.every((x) => x.bill && x.why), "refused bills are listed with reasons");
ok(!F._refused.some((x) => F.bills.some((b) => b.bill === x.bill)), "no bill is both mapped and refused");
ok(!L.mtMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], weight: 2 }] }), "a mapping that carries a weight is refused");
ok(!L.mtMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], isPrimary: true }] }), "a mapping that carries isPrimary is refused");
ok(!L.mtMappingOk({ ...F.bills[0], sourceUrl: "https://example.com/x" }), "a mapping without an official bills.legmt.gov source is refused");
const banned = /\b(Republican|Democrat|Democratic|GOP|bipartisan|partisan|equity|Utah-first)\b/i;
ok(F.bills.every((b) => b.issues.every((x) => !banned.test(x.rationale))), "rationales carry no party labels or banned words");

// ── 4. official votes file: parse, match ─────────────────────────────────────
section("4. db/mt-legislature-votes.json — official votes, ids never guessed");
const V = JSON.parse(read("db/mt-legislature-votes.json"));
ok(!/"(weight|weightLevel|primary|isPrimary)"\s*:/.test(read("db/mt-legislature-votes.json")), "no weight fields in the votes file");
eq(V.rolls.length, 74, "74 official 3rd-reading passage roll calls");
ok(V.rolls.every((r) => /^\d{4}-\d\d-\d\d$/.test(r.d) && Array.isArray(r.t) && r.t.length === 3), "every roll has a date and a yes-no-other tally");
ok(V.rolls.every((r) => r.t[0] + r.t[1] + r.t[2] === (r.c === "H" ? 100 : 50)), "every member list is a full chamber (100 House, 50 Senate)");
ok(V.rolls.every((r) => Object.keys(r.v).length + (r.unmatched || []).length === r.t[0] + r.t[1] + r.t[2]), "every listed member is either matched or listed unmatched");
ok(V.rolls.every((r) => Object.values(r.v).filter((x) => x === "Y").length + (r.unmatched || []).filter((u) => u.vote === "Y").length === r.t[0]), "yes counts add up to the tally");
ok(V.rolls.every((r) => Object.values(r.v).filter((x) => x === "N").length + (r.unmatched || []).filter((u) => u.vote === "N").length === r.t[1]), "no counts add up to the tally");
ok(F.bills.every((b) => V.rolls.some((r) => r.b === b.bill)), "every mapped bill has at least one official floor vote");
ok(V.rolls.every((r, i) => i === 0 || V.rolls[i - 1].ts <= r.ts), "rolls are in time order");
ok(V.rolls.every((r) => /^3rd Reading(?: (?:Senate|House) Amendments| (?:Free )?Conference Committee Report)?(?: · (?:Do Pass|Do Pass As Amended|Do Concur|Do Concur As Amended|Do Adopt))?$/.test(r.m)), "only 3rd-reading floor votes on passage are kept");
ok(!V.rolls.some((r) => /Not Concur|2nd Reading|AMD|Cloture|Rerefer/i.test(r.m)), "no 2nd-reading, amendment, Do Not Concur or procedural votes");
const un = {};
for (const r of V.rolls) for (const u of r.unmatched || []) un[u.name.split(" (")[0]] = (un[u.name.split(" (")[0]] || 0) + 1;
eq(Object.keys(un).sort(), ["Bill Mercer", "Ed Stafman", "Marta Bertoglio", "Ron Marshall"], "unmatched votes are only the 4 members who left in 2025 and have no profile");
ok(Object.values(V.bills).every((b) => ["Became law.", "Did not pass.", "Vetoed by the Governor."].includes(b.outcome)), "every mapped bill has an outcome");
const stages = [
  ["(H) 3rd Reading", "Do Pass", true], ["(S) 3rd Reading House Amendments", "Do Pass", true], ["(H) 3rd Reading Senate Amendments", "Do Concur", true],
  ["(S) 3rd Reading Conference Committee Report", "Do Adopt", true], ["(H) 3rd Reading Free Conference Committee Report", "Do Adopt", true], ["(H) 3rd Reading", null, true],
  ["(H) 2nd Reading", "Do Pass", false], ["(H) 2nd Reading Senate Amendments", "Do Not Concur", false], ["(S) 2nd Reading", "Do Concur", false],
  ["(S) 3rd Reading", "Do Not Concur", false],
];
for (const [stage, motion, keep] of stages) {
  const got = Bld.passageVotes([{ billStatus: { billStatusCode: { name: stage } }, motion, legislatorVotes: [] }]).length === 1;
  eq(got, keep, (keep ? "kept: " : "dropped: ") + stage + (motion ? " · " + motion : " · (no motion)"));
}
eq(Bld.passageVotes([{ billStatus: null, motion: "Do Pass", legislatorVotes: [] }]).length, 0, "dropped: a vote with no stage (cloture, 2nd reading without a status)");
const mkVote = (n, dup = false) => ({ id: 1, legislatorVotes: Array.from({ length: n }, (_, i) => ({ legislatorId: dup && i === 1 ? 1 : i + 1, voteType: "YES" })) });
let threw = false; try { Bld.readRecord(mkVote(100, true), "H", "x"); } catch { threw = true; }
ok(threw, "a legislator id listed twice stops the build");
threw = false; try { Bld.readRecord(mkVote(99), "H", "x"); } catch { threw = true; }
ok(threw, "a House list that is not 100 rows stops the build");
eq(Bld.readRecord(mkVote(50), "S", "x").yes, 50, "a clean 50-row Senate list is read");

// ── 5. State record scoring ──────────────────────────────────────────────────
section("5. State record (Montana Legislature)");
const counting = L.mtCountingRolls(V, F);
eq(counting.size, 55, "55 counting roll calls");
ok([...counting.keys()].every((i) => !L.mtLopsided(V.rolls[i].t)), "no counting vote has a losing side under 10%");
const perBillChamber = new Set([...counting.keys()].map((i) => V.rolls[i].b + "|" + V.rolls[i].c));
eq(perBillChamber.size, counting.size, "at most one counting vote per bill per chamber");
eq(L.mtLopsided([63, 7, 0]), false, "63-7 (exactly 10%) is not lopsided");
eq(L.mtLopsided([62, 5, 3]), true, "62-5 is lopsided");
const sample = Object.values(ids).find((pid) => L.mtStateRecordFrom(V, F, pid)?.votes.length > 10);
const rec = L.mtStateRecordFrom(V, F, sample);
ok(rec && rec.label === "State record (Montana Legislature)" && rec.state === "MT" && rec.votes.length > 10, sample + " has a State record");
ok(rec.votes.every((v) => v.position === "yea" || v.position === "nay"), "only Yes or No counts");
ok(rec.votes.every((v) => v.issues.every((x) => Object.keys(x).sort().join() === "issueKey,rationale,supportMeaning")), "record issues carry no weight fields");
ok(rec.votes.every((v) => /^https:\/\/bills\.legmt\.gov\/#\/laws\/bill\/2\/LC\d+\?open_tab=sum$/.test(v.sourceUrl)), "every vote links to its official bills.legmt.gov page");
let covered = 0, yn = 0;
for (const pid of Object.values(ids)) { const r = L.mtStateRecordFrom(V, F, pid); if (r) { covered++; yn += r.votes.length; } }
eq(covered, 147, "147 profiles have a State record");
eq(yn, 4101, "4101 counting Yes/No votes");
for (const pid of ["zinn_mt", "fire_thunder_mt", "reinschmidt_mt"]) eq(L.mtStateRecordFrom(V, F, pid), null, pid + " was appointed after the 2025 session and has no record yet");
eq(L.mtStateRecordFrom(V, F, "garcia_co"), null, "a non-Montana profile has no Montana record");
const one = rec.votes[0];
const page = { politicianId: sample, kind: "state-legislature-votes", total: 1, hiddenAsCurated: 0, capped: false, page: 1, pageSize: 10, hasMore: false, states: [{ code: "MT", name: "Montana" }], source: "Open States", issue: null, topics: {},
  items: [{ key: "MT-1", state: "MT", stateName: "Montana", chamber: one.chamber, chamberLabel: one.chamberLabel, bill: one.billRef, title: null, motion: null, date: one.date, vote: one.position === "yea" ? "yes" : "no", voteWord: one.voteWord, result: null, resultLabel: null, tally: null, sourceUrl: "https://openstates.org/", sourceName: "x", billKey: "mt-x", subjects: [], topics: [] }] };
const att = L.mtAttachStateRecordFrom(V, F, page, sample, { page: 1, pageSize: 10 });
ok(att.stateRecord && att.items[0].counted === true && att.items[0].countsToward.includes(one.issues[0].issueKey), "Open States row on a counting vote is marked counted; record rides on page 1");
ok(!L.mtAttachStateRecordFrom(V, F, page, sample, { page: 2, pageSize: 10 }).stateRecord, "no record on page 2");
const empty = L.mtAttachStateRecordFrom(V, F, { ...page, total: 0, items: [] }, sample, { page: 1, pageSize: 10 });
ok(empty.total > 0 && empty.items.every((x) => x.counted) && empty.stateRecord, "no Open States rows yet → page built from the official votes");
eq(L.mtAttachStateRecordFrom(V, F, page, "nobody", { page: 1, pageSize: 10 }), page, "a member with no Montana record gets the page unchanged");
// SB 437 Senate 3rd reading, March 6, 2025, 6:23 PM local = March 7 in UTC (Open States date).
const sb437 = [...counting.keys()].map((i) => V.rolls[i]).find((r) => r.b === "SB 437" && r.c === "S");
if (sb437) {
  const who = Object.keys(sb437.v).find((p) => sb437.v[p] === "Y" || sb437.v[p] === "N");
  const pg = { ...page, politicianId: who, items: [{ ...page.items[0], state: "MT", chamber: "senate", bill: "SB 437", date: "2025-03-07", vote: sb437.v[who] === "Y" ? "yes" : "no" }] };
  ok(L.mtAttachStateRecordFrom(V, F, pg, who, { page: 1, pageSize: 10 }).items[0].counted === true, "SB 437 Senate vote dated March 7 in UTC by Open States is still marked counted");
} else ok(false, "SB 437 Senate counting vote exists");

// ── 6. wiring ────────────────────────────────────────────────────────────────
section("6. wiring");
const fn = read("netlify/functions/voting-record.mts");
ok(/mtAttachStateRecord\(\s*coAttachStateRecord\(\s*idAttachStateRecord\(await readStateVotes/.test(fn), "voting-record.mts adds the Montana record after the Colorado record");
const vr = read("voting-record.js");
ok(!/only Wyoming floor votes/.test(vr) && /srInfoHtml\(r\.stateName\)/.test(vr), "the State record note names the member's own state");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
