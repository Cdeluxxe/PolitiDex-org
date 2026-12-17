#!/usr/bin/env node
// test-colorado-state-record.mjs — Colorado roster check, name-only voters,
// no-weights mappings and the separate State record (Colorado General Assembly).
//   node scripts/test-colorado-state-record.mjs   (no database, no network)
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

const dir = mkdtempSync(join(tmpdir(), "co-sr-"));
async function bundle(entry, name) {
  const out = join(dir, name + ".mjs");
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
}
const L = await bundle("netlify/lib/co-legislature-votes.ts", "co");
const S = await bundle("netlify/lib/vote-actions-states.ts", "lane");
rmSync(dir, { recursive: true, force: true });
const Bld = await import(pathToFileURL(join(ROOT, "scripts/co-legislature-votes-build.mjs")).href);

const ctx = { window: {} };
vm.runInNewContext(read("cmp-data.js"), ctx);
const D = ctx.window.CMP_DATA;
const sitting = Object.entries(D).filter(([, r]) => r.state === "Colorado" && /^(Colorado State (Representative|Senator)|State House Speaker|State Senate President)$/.test(r.office || ""));
const isHouse = (o) => /Representative|Speaker/.test(o);

// ── 1. roster: all 100 seats match the official 2026 roster ──────────────────
section("1. Colorado roster (Dec. 2026)");
eq(sitting.length, 100, "100 sitting Colorado legislators (Speaker and Senate President included)");
eq(sitting.filter(([, r]) => isHouse(r.office)).length, 65, "65 House members");
eq(sitting.filter(([, r]) => !isHouse(r.office)).length, 35, "35 Senators");
const seats = new Set(sitting.map(([, r]) => (isHouse(r.office) ? "H" : "S") + Number(String(r.district).replace(/\D/g, ""))));
eq(seats.size, 100, "every seat held by exactly one member");
eq([D.julie_mccluskie?.office, D.julie_mccluskie?.district], ["State House Speaker", "HD 13"], "Speaker McCluskie holds House HD 13");
eq([D.james_coleman?.office, D.james_coleman?.district], ["State Senate President", "SD 33"], "Senate President Coleman holds Senate SD 33");
ok(!sitting.some(([, r]) => r.candidate), "no incoming 2027 candidate is seated");

// ── 2. name-only voters attach (Open States lane) ────────────────────────────
section("2. the 2 name-only Colorado voters attach by reviewed alias only");
eq(S.NAME_ONLY_ALIASES.CO, { "house:garcia": "garcia_co", "senate:president": "james_coleman" }, "alias table is exactly the 2 reviewed members");
for (const pid of Object.values(S.NAME_ONLY_ALIASES.CO)) ok(D[pid] && sitting.some(([k]) => k === pid), pid + " is a sitting Colorado legislator");
const mk = (cls, votes) => ({ id: "b", identifier: "HB 1", session: "2026A", title: "T", votes: [{ id: "ocd-vote/12345678-1234-1234-1234-123456789abc", organization: { classification: cls }, start_date: "2026-03-01", motion_text: "BILL", result: "pass", votes }] });
const hb = mk("lower", [{ option: "yes", voter_name: "Garcia", voter: null }, { option: "no", voter_name: "Garcia Sander", voter: null }, { option: "yes", voter_name: "President", voter: null }]);
eq(S.rollsFromBill(hb, "co", {}).rolls[0].rows.map((r) => [r.memberId, r.politicianId]), [["house:garcia", "garcia_co"], ["house:garcia sander", null], ["house:president", null]], "House 'Garcia' → Lorena García; 'Garcia Sander' and House 'President' stay unattached");
const sb = mk("upper", [{ option: "yes", voter_name: "President", voter: null }, { option: "yes", voter_name: "Garcia", voter: null }]);
eq(S.rollsFromBill(sb, "co", {}).rolls[0].rows.map((r) => [r.memberId, r.politicianId]), [["senate:president", "james_coleman"], ["senate:garcia", null]], "Senate 'President' → James Coleman; Senate 'Garcia' stays unattached");
eq(S.rollsFromBill(hb, "nm", {}).rolls[0].rows.map((r) => r.politicianId), [null, null, null], "aliases never apply in another state");
eq(Object.keys(S.NAME_ONLY_ALIASES.ID).length, 5, "the 5 Idaho aliases are unchanged");

// ── 3. no weights anywhere in the Colorado mapping ───────────────────────────
section("3. db/vr-colorado-bills.json — no weights, one idea per row");
const F = JSON.parse(read("db/vr-colorado-bills.json"));
const raw = read("db/vr-colorado-bills.json");
ok(!/"(weight|weightLevel|level|primary|isPrimary)"\s*:/.test(raw), "no weight, level or primary field anywhere in the file");
eq(F.bills.length, 35, "35 mapped bills");
eq(F.bills.reduce((a, b) => a + b.issues.length, 0), 35, "35 idea rows");
ok(F.bills.every(L.coMappingOk), "every mapping passes the gate");
const KJ = JSON.parse(read("db/issue-keys.json")).keys;
const keys = new Set(Array.isArray(KJ) ? KJ.map((x) => (typeof x === "string" ? x : x.key)) : Object.keys(KJ));
ok(F.bills.every((b) => b.issues.every((x) => keys.has(x.issueKey))), "every issue key exists in db/issue-keys.json");
ok(new Set(F.bills.map((b) => b.bill)).size === F.bills.length, "no bill listed twice");
ok(Array.isArray(F._refused) && F._refused.every((x) => x.bill && x.why), "refused bills are listed with reasons");
ok(!F._refused.some((x) => F.bills.some((b) => b.bill === x.bill)), "no bill is both mapped and refused");
ok(!L.coMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], weight: 2 }] }), "a mapping that carries a weight is refused");
ok(!L.coMappingOk({ ...F.bills[0], issues: [{ ...F.bills[0].issues[0], isPrimary: true }] }), "a mapping that carries isPrimary is refused");
ok(!L.coMappingOk({ ...F.bills[0], sourceUrl: "https://example.com/x" }), "a mapping without an official leg.colorado.gov source is refused");
const banned = /\b(Republican|Democrat|Democratic|GOP|bipartisan|partisan|equity|Utah-first)\b/i;
ok(F.bills.every((b) => b.issues.every((x) => !banned.test(x.rationale))), "rationales carry no party labels or banned words");

// ── 4. official votes file: parse, match ─────────────────────────────────────
section("4. db/co-legislature-votes.json — official votes, names never guessed");
const V = JSON.parse(read("db/co-legislature-votes.json"));
ok(!/"(weight|weightLevel|primary|isPrimary)"\s*:/.test(read("db/co-legislature-votes.json")), "no weight fields in the votes file");
ok(V.rolls.every((r) => /^\d{4}-\d\d-\d\d$/.test(r.d) && Array.isArray(r.t) && r.t.length === 3), "every roll has a date and a yes-no-other tally");
ok(V.rolls.every((r) => Object.keys(r.v).length + (r.unmatched || []).length === r.t[0] + r.t[1] + r.t[2]), "every printed name is either matched or listed unmatched");
ok(V.rolls.every((r) => Object.values(r.v).filter((x) => x === "Y").length + (r.unmatched || []).filter((u) => u.vote === "Y").length === r.t[0]), "yes counts add up to the official tally");
ok(V.rolls.every((r) => Object.values(r.v).filter((x) => x === "N").length + (r.unmatched || []).filter((u) => u.vote === "N").length === r.t[1]), "no counts add up to the official tally");
ok(V.rolls.every((r) => new Set(Object.keys(r.v)).size === Object.keys(r.v).length), "no member counted twice on one roll call");
ok(F.bills.every((b) => V.rolls.some((r) => r.b === b.bill)), "every mapped bill has at least one official floor vote");
ok(V.rolls.every((r, i) => i === 0 || V.rolls[i - 1].ts <= r.ts), "rolls are in time order");
ok(V.rolls.every((r) => /· (BILL|REPASS|CONCUR|ADOPT CCR|READOPT CCR|RES|RESOLUTION)$/.test(r.m)), "only floor votes on passage are kept");
const un = {};
for (const r of V.rolls) for (const u of r.unmatched || []) un[r.c + " " + u.name] = (un[r.c + " " + u.name] || 0) + 1;
ok(Object.keys(un).every((k) => ["H Armagost", "H Bird", "H Pugliese", "H Rutinel", "S Lundeen", "S Michaelson Jenet", "S Winter F."].includes(k)), "unmatched names are only former members with no profile: " + Object.keys(un).join(", "));
const mem = Bld.coloradoMembers(ROOT);
eq(Bld.matchName("President", "S", "2025-03-28", mem), { pid: "james_coleman" }, "Senate 'President' → James Coleman");
eq(Bld.matchName("Garcia", "H", "2025-03-28", mem), { pid: "garcia_co" }, "House 'Garcia' → Lorena García");
eq(Bld.matchName("Garcia Sander", "H", "2025-03-28", mem), { pid: "garcia_sander_co" }, "House 'Garcia Sander' → Lori Garcia Sander");
eq(Bld.matchName("Stewart K.", "H", "2026-03-02", mem), { pid: "katie_stewart_co" }, "Stewart K. → Katie Stewart");
eq(Bld.matchName("Stewart R.", "H", "2026-03-02", mem), { pid: "stewart_co" }, "Stewart R. → Rebekah Stewart");
eq(Bld.matchName("Pelton B.", "S", "2026-03-02", mem), { pid: "pelton_co" }, "Pelton B. → Byron Pelton");
eq(Bld.matchName("Pelton R.", "S", "2026-03-02", mem), { pid: "rod_pelton_co" }, "Pelton R. → Rod Pelton");
eq(Bld.matchName("Lindstedt", "H", "2025-03-24", mem), { pid: "lindstedt_co" }, "Lindstedt's 2025 House votes stay his after his move to the Senate");
eq(Bld.matchName("Lindstedt", "S", "2026-03-30", mem), { pid: "lindstedt_co" }, "Lindstedt's 2026 Senate votes are his");
ok(!Bld.matchName("Lindstedt", "H", "2026-03-30", mem).pid, "a 2026 House 'Lindstedt' would not be guessed");
ok(!Bld.matchName("McCluskie", "H", "2026-03-02", mem).pid === false, "the Speaker, printed by surname, matches");
eq(Bld.matchName("McCluskie", "H", "2026-03-02", mem), { pid: "julie_mccluskie" }, "McCluskie → Julie McCluskie");
const dup = V.rolls.find((r) => r.u === "28863");
ok(dup && dup.t[0] + dup.t[1] === 35 && Object.keys(dup.v).length + (dup.unmatched || []).length === 35, "HB26-1144 Senate record that prints the President twice counts 35 votes");
ok(dup && dup.v.james_coleman, "…and the President is credited once");

// ── 5. State record scoring ──────────────────────────────────────────────────
section("5. State record (Colorado General Assembly)");
const counting = L.coCountingRolls(V, F);
eq(counting.size, 65, "65 counting roll calls");
ok([...counting.keys()].every((i) => !L.coLopsided(V.rolls[i].t)), "no counting vote has a losing side under 10%");
const perBillChamber = new Set([...counting.keys()].map((i) => V.rolls[i].b + "|" + V.rolls[i].c));
eq(perBillChamber.size, counting.size, "at most one counting vote per bill per chamber");
eq(L.coLopsided([63, 7, 0]), false, "63-7 (exactly 10%) is not lopsided");
eq(L.coLopsided([62, 5, 3]), true, "62-5 is lopsided");
const rec = L.coStateRecordFrom(V, F, "garcia_co");
ok(rec && rec.label === "State record (Colorado General Assembly)" && rec.state === "CO" && rec.votes.length > 10, "Lorena García has a State record");
ok(rec.votes.every((v) => v.position === "yea" || v.position === "nay"), "only Yes or No counts");
ok(rec.votes.every((v) => v.issues.every((x) => Object.keys(x).sort().join() === "issueKey,rationale,supportMeaning")), "record issues carry no weight fields");
ok(rec.votes.every((v) => /^https:\/\/leg\.colorado\.gov\//.test(v.sourceUrl)), "every vote links to leg.colorado.gov");
ok(L.coStateRecordFrom(V, F, "james_coleman")?.votes.length > 5, "Senate President Coleman has a State record");
eq(L.coStateRecordFrom(V, F, "gonzalez_co"), null, "a member seated after the 2026 session has no record yet");
eq(L.coStateRecordFrom(V, F, "moyle_id"), null, "a non-Colorado profile has no Colorado record");
const one = rec.votes[0];
const page = { politicianId: "garcia_co", kind: "state-legislature-votes", total: 1, hiddenAsCurated: 0, capped: false, page: 1, pageSize: 10, hasMore: false, states: [{ code: "CO", name: "Colorado" }], source: "Open States", issue: null, topics: {},
  items: [{ key: "CO-1", state: "CO", stateName: "Colorado", chamber: one.chamber, chamberLabel: one.chamberLabel, bill: one.billRef.replace(/^([A-Z]+)\d\d-/, "$1 "), title: null, motion: null, date: one.date, vote: one.position === "yea" ? "yes" : "no", voteWord: one.voteWord, result: null, resultLabel: null, tally: null, sourceUrl: "https://openstates.org/", sourceName: "x", billKey: "co-x", subjects: [], topics: [] }] };
const att = L.coAttachStateRecordFrom(V, F, page, "garcia_co", { page: 1, pageSize: 10 });
ok(att.stateRecord && att.items[0].counted === true && att.items[0].countsToward.includes(one.issues[0].issueKey), "Open States row on a counting vote is marked counted; record rides on page 1");
ok(!L.coAttachStateRecordFrom(V, F, page, "garcia_co", { page: 2, pageSize: 10 }).stateRecord, "no record on page 2");
const empty = L.coAttachStateRecordFrom(V, F, { ...page, total: 0, items: [] }, "garcia_co", { page: 1, pageSize: 10 });
ok(empty.total > 0 && empty.items.every((x) => x.counted) && empty.stateRecord, "no Open States rows yet → page built from the official votes");
eq(L.coAttachStateRecordFrom(V, F, page, "nobody", { page: 1, pageSize: 10 }), page, "a member with no Colorado record gets the page unchanged");

// ── 6. wiring ────────────────────────────────────────────────────────────────
section("6. wiring");
const fn = read("netlify/functions/voting-record.mts");
ok(/coAttachStateRecord\(\s*idAttachStateRecord\(await readStateVotes/.test(fn), "voting-record.mts adds the Colorado record after the Idaho record");
const vr = read("voting-record.js");
ok(!/only Wyoming floor votes/.test(vr) && /srInfoHtml\(r\.stateName\)/.test(vr), "the State record note names the member's own state");

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
