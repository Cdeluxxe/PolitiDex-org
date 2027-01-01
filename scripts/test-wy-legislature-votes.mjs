#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-wy-legislature-votes.mjs — Wyoming Legislature roll calls (display only)
// ─────────────────────────────────────────────────────────────────────────────
// Pins:
//   1. name matching (scripts/wy-legislature-votes-ingest.mjs): a printed name
//      reaches a profile only when exactly one member of that year's chamber
//      prints that way AND exactly one profile is seated in that district under
//      that surname; every other case is refused, never guessed
//   2. the Legislature's action lines read into motion + result
//   3. the read (netlify/lib/wy-legislature-votes.ts): the existing page shape,
//      newest first, paging, every row labelled as a Wyoming Legislature roll
//      call and linked to the official wyoleg.gov bill page, null when not on file
//   4. isolation: the roll calls never feed scores, Direction Match, the Evidence
//      Locker, conflicts or alignment — only the ?view=state-votes read uses them
//   5. the committed file: every pid is a seated Wyoming legislator, no member is
//      credited with more votes than the roll call's own tally
//   node scripts/test-wy-legislature-votes.mjs   (no database, no network)
import { readFileSync, readdirSync, lstatSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; console.log(`  ✓ ${m}`); } else { failed++; console.log(`  ✗ ${m}`); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? m : `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (s) => console.log(`\n${s}`);

const I = await import(pathToFileURL(join(ROOT, "scripts/wy-legislature-votes-ingest.mjs")).href);
const dir = mkdtempSync(join(tmpdir(), "wy-read-"));
const out = join(dir, "r.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/wy-legislature-votes.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
const W = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

// ── 1. name matching ────────────────────────────────────────────────────────
section("1. printed names → profiles (refuse, never guess)");
eq(I.splitPrintedList("Allemand, Brown, G, Brown, L, Campbell, E, Rodriguez-Williams").map((p) => [p.surname, p.initial || null]),
  [["Allemand", null], ["Brown", "G"], ["Brown", "L"], ["Campbell", "E"], ["Rodriguez-Williams", null]],
  "a trailing initial belongs to the surname before it");
eq(I.splitPrintedList(""), [], "an empty list is empty");

const roster = [
  { firstName: "Steve", lastName: "Harshman", district: "H37" },
  { firstName: "Gary", lastName: "Brown", district: "H41" },
  { firstName: "Landon", lastName: "Brown", district: "H09" },
  { firstName: "Jane", lastName: "Doe", district: "H05" },       // seat's profile is someone else now
  { firstName: "Ann", lastName: "Twin", district: "H06" },
  { firstName: "Bob", lastName: "Twin", district: "H07" },
  { firstName: "Gail", lastName: "Gee", district: "H08" },
  { firstName: "Greg", lastName: "Gee", district: "H10" },
];
const pool = [
  { pid: "harshman_wy", name: "Steve Harshman", district: 37 },
  { pid: "gary_brown_wy", name: "Gary Brown", district: 41 },
  { pid: "landon_brown_wy", name: "Landon Brown", district: 9 },
  { pid: "new_member_wy", name: "Pat Newcomer", district: 5 },
  { pid: "ann_twin_wy", name: "Ann Twin", district: 6 },
  { pid: "gail_gee_wy", name: "Gail Gee", district: 8 },
];
const m = (s, i) => I.matchPrinted({ surname: s, initial: i, printed: s }, roster, pool);
eq(m("Harshman").pid, "harshman_wy", "a unique surname matches its member's seated profile");
eq(m("HARSHMAN").pid, "harshman_wy", "case does not matter");
eq(m("Brown", "G").pid, "gary_brown_wy", "a printed initial picks the one member it fits");
eq(m("Brown", "L").pid, "landon_brown_wy", "…and the other");
eq(m("Brown").pid, null, "a bare surname two members share is refused");
ok(/ambiguous/.test(m("Brown").reason), "…and says it is ambiguous");
eq(m("Twin").pid, null, "two members, one profile: still refused (never handed to the one with a profile)");
eq(m("Gee", "G").pid, null, "an initial two members share is refused");
eq(m("Doe").pid, null, "a member whose seat's profile is someone else now is refused (no plausible strangers)");
ok(/no PolitiDex profile/.test(m("Doe").reason), "…and says why");
eq(m("Nobody").pid, null, "a name not on that year's member list is refused");
eq(I.matchPrinted({ surname: "Harshman", printed: "Harshman" }, roster, [...pool, { pid: "dup", name: "S. Harshman", district: 37 }]).pid, null,
  "two profiles that both fit are refused");
eq(I.profileSurname("Bob Smith Jr."), "smith", "a suffix is not a surname");
// A member the Legislature lists under one surname but prints under another (Pearson / Taliaferro, one legID).
const sRoster25 = [{ firstName: "Laura", lastName: "Taliaferro", voteName: "Pearson", district: "S14", legID: 2138 }];
const sRoster26 = [{ firstName: "Laura", lastName: "Taliaferro", voteName: "Taliaferro", district: "S14", legID: 2138 }];
const sPool = [{ pid: "pearson_wy", name: "Laura Taliaferro", district: 14 }];
const names = new Map([[2138, new Set(["taliaferro", "pearson"])]]);
eq(I.matchPrinted({ surname: "Pearson", printed: "Pearson" }, sRoster25, sPool, names).pid, "pearson_wy", "2025: printed 'Pearson' = the member the Legislature's list prints as Pearson (voteName)");
eq(I.matchPrinted({ surname: "Taliaferro", printed: "Taliaferro" }, sRoster26, sPool, names).pid, "pearson_wy", "2026: printed 'Taliaferro', same legID, same district → same profile");
eq(I.matchPrinted({ surname: "Taliaferro", printed: "Taliaferro" }, sRoster26, sPool).pid, "pearson_wy", "printed 'Taliaferro' matches the official profile name even without the extra legID set");
eq(I.matchPrinted({ surname: "Pearson", printed: "Pearson" }, sRoster26, sPool, names).pid, "pearson_wy", "2026 votes still print 'Pearson': found through the same legID's other listed name");
eq(I.matchPrinted({ surname: "Pearson", printed: "Pearson" }, sRoster26, sPool).pid, null, "…but never without that legID evidence");
eq(I.matchPrinted({ surname: "Larson", initial: "JT", printed: "Larson, JT" }, [{ firstName: "J.T.", lastName: "Larson", voteName: "Larson", district: "H17", legID: 2096 }], [{ pid: "jt_larson_wy", name: "J.T. Larson", district: 17 }]).pid, "jt_larson_wy", "initials 'JT' fit first name 'J.T.'");
eq(I.matchPrinted({ surname: "Pearson", printed: "Pearson" }, sRoster25, [{ pid: "x", name: "Someone Else", district: 14 }], names).pid, null, "a different person seated in that district is still refused");

// ── 2. action lines ─────────────────────────────────────────────────────────
section("2. the Legislature's action line → motion + result");
eq(I.parseAction("S 3rd Reading:Passed 29-2-0-0-0"), { motion: "3rd Reading", result: "Passed" }, "3rd reading");
eq(I.parseAction("H COW:Failed 20-40-2-0-0"), { motion: "Committee of the Whole", result: "Failed" }, "committee of the whole");
eq(I.parseAction("Amendment failed 20-40-2-0-0", "SF0110H3001"), { motion: "Amendment SF0110H3001", result: "Failed" }, "amendment");
eq(I.parseAction("H Introduced and Referred to H06 - Travel 44-17-1-0-0"), { motion: "Introduction, referred to H06 - Travel", result: "Passed" }, "introduction vote");
eq(I.parseAction("S Failed Introduction 13-18-0-0-0"), { motion: "Introduction", result: "Failed" }, "failed introduction");
eq(I.parseAction("Did Not Override Line Item Veto 30-30-2-0-0"), { motion: "Line item veto override", result: "Failed" }, "line item veto");
eq(I.parseAction("H Concur:Passed 50-10-2-0-0"), { motion: "Concur", result: "Passed" }, "concurrence");

// ── 3. the read ─────────────────────────────────────────────────────────────
section("3. the read: shape, order, labels, official links");
const data = {
  bills: { "2025/SF0110": "Inclusion of crossing guards for governmental claims act.", "2026/HB0001": "General government appropriations-2." },
  rolls: [
    { b: "2025/SF0110", v: 234, c: "S", d: "2025-02-03", m: "3rd Reading", r: "Passed", t: [29, 2, 0, 0, 0] },
    { b: "2025/SF0110", v: 1372, c: "H", d: "2025-02-25", m: "3rd Reading", r: "Passed", t: [58, 3, 1, 0, 0] },
    { b: "2026/HB0001", v: 50, c: "H", d: "2026-02-20", m: "Amendment HB0001H3001", r: "Failed", t: [20, 40, 2, 0, 0] },
    { b: "2026/HB0001", v: 60, c: "H", d: "2026-02-21", m: "3rd Reading", r: "Passed", t: [50, 10, 2, 0, 0] },
  ],
  votes: { harshman_wy: { c: "H", s: "YN-" }, smith_wy: { c: "H", s: "--E" } },
};
data.billTitles = { "2025/SF0110": "AN ACT relating to governmental claims; including crossing guards." };
const p1 = W.wyStateVotesPageFrom(data, "harshman_wy", { page: 1, pageSize: 10 });
eq(p1.items.map((x) => x.key), ["WY-2026-50-H", "WY-2025-1372-H"], "newest first; a '-' (not printed for them) is not a row");
const it = p1.items[1];
eq([it.vote, it.voteWord, it.bill, it.chamberLabel, it.resultLabel, it.date], ["yes", "Yes", "SF 110", "Wyoming House", "Passed", "2025-02-25"], "fields");
eq(it.longTitle, "AN ACT relating to governmental claims; including crossing guards.", "the official long title rides on the row, word for word");
eq(p1.items[0].longTitle, null, "no long title on file → null");
eq(it.tally, { yes: 58, no: 3, other: 1 }, "tally: excused + absent + conflict count as other");
eq(it.sourceUrl, "https://wyoleg.gov/Legislation/2025/SF0110", "links the official bill page on wyoleg.gov");
ok(it.sourceName === "Wyoming Legislature roll call" && /^Wyoming Legislature roll call · 3rd Reading$/.test(it.motion), "every row is labelled a Wyoming Legislature roll call");
eq([p1.source, p1.states, p1.kind, p1.total, p1.hiddenAsCurated], ["Wyoming Legislature roll calls (wyoleg.gov)", [{ code: "WY", name: "Wyoming" }], "state-legislature-votes", 2, 0], "page header fields");
eq([p1.through, p1.asOf], [p1.items[0].date, null], "through is the newest vote date; no ingest stamp is invented");
eq(W.wyStateVotesPageFrom(data, "smith_wy", { page: 1, pageSize: 10 }).items.map((x) => [x.vote, x.voteWord]), [["other", "Excused"]], "excused prints as Excused (other bucket)");
const pg = W.wyStateVotesPageFrom(data, "harshman_wy", { page: 2, pageSize: 1 });
eq([pg.items.length, pg.items[0].key, pg.hasMore], [1, "WY-2025-1372-H", false], "paging");
eq(W.wyStateVotesPageFrom(data, "nobody_wy", { page: 1, pageSize: 10 }), null, "not on file → null (the Open States read answers instead)");

// ── 4. isolation ────────────────────────────────────────────────────────────
section("4. isolation: never scores, Direction Match, the Locker, conflicts or alignment");
const lib = read("netlify/lib/wy-legislature-votes.ts");
const imports = [...lib.matchAll(/^import\s.*?from\s+"([^"]+)"/gm)].map((x) => x[1]);
// db/vr-wyoming-bills.json: the reviewed bill mapping for the separate State
// record (Wyoming pilot), pinned in scripts/test-wy-state-record.mjs.
eq(imports.sort(), ["../../db/vr-wyoming-bills.json", "../../db/wy-legislature-votes.json", "./state-votes-read.js", "./state-votes-read.js"].sort(), "the read imports only its data files and the state-votes shape helpers");
ok(!/\b(db|getStore|insert|update)\s*\(/.test(lib.replace(/\/\/.*$/gm, "")), "the read writes nothing and opens no database or Blobs store");
const allowed = new Set([
  "netlify/lib/wy-legislature-votes.ts", "netlify/functions/voting-record.mts",
  "scripts/wy-legislature-votes-ingest.mjs", "scripts/test-wy-legislature-votes.mjs", "db/wy-legislature-votes.json",
  // State record (Wyoming pilot): the reviewed mapping names the feed it is applied to, and its test.
  "db/vr-wyoming-bills.json", "scripts/test-wy-state-record.mjs",
  // The profile draws the separate State record from ?view=state-votes (this module's output).
  "voting-record.js",
  // Topic tagging (display only): reads the bill and long titles to file each bill under a topic.
  "scripts/gen-state-bill-topics.mjs", "scripts/test-state-vote-topics.mjs",
  // Focus-list test: uses the file only to skip people who already have Wyoming floor votes.
  "scripts/test-priority-people.mjs",
  // Held-seat / Taliaferro rename assertions, not a scoring path.
  "scripts/test-wy-barlow-held-seat.mjs",
  // Crawler sources for Wyoming legislators: these modules only mention this
  // file in comments; they attach legislator pages and never read the roll calls.
  "netlify/lib/raw-ingest-core.mjs", "netlify/lib/raw-ingest-source-types.mjs",
  // Crawler-source coverage test: uses only the legislator ids to check that
  // each legislator has an official member page.
  "scripts/test-wy-legislator-sources.mjs",
]);
const hits = [];
const walk = (d) => {
  for (const n of readdirSync(join(ROOT, d))) {
    if (n === "node_modules" || n.startsWith(".")) continue;
    const rel = d ? `${d}/${n}` : n;
    const st = lstatSync(join(ROOT, rel));
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) { walk(rel); continue; }
    if (!/\.(m?js|ts|mts|json|toml|html|sql)$/.test(n) || st.size > 30e6) continue;
    if (/wy-legislature-votes/.test(readFileSync(join(ROOT, rel), "utf8")) && !allowed.has(rel)) hits.push(rel);
  }
};
walk("");
eq(hits, [], "nothing else in the repo reads the Wyoming roll calls (no scoring, Locker, conflict or alignment path)");
for (const f of ["netlify/lib/raw-ingest-core.mjs", "netlify/lib/raw-ingest-source-types.mjs"]) {
  const mentions = read(f).split("\n").filter((line) => /wy-legislature-votes/.test(line));
  ok(mentions.every((line) => /^\s*\/\//.test(line)), f + " only mentions the Wyoming roll calls in comments");
}
const sourceUses = read("scripts/test-wy-legislator-sources.mjs").split("\n")
  .filter((line) => !/^\s*\/\//.test(line) && /\bvotes\b|wy-legislature-votes/.test(line))
  .map((line) => line.trim());
eq(sourceUses, [
  'const votes = JSON.parse(readFileSync(path.join(root, "db/wy-legislature-votes.json"), "utf8"));',
  'const PIDS = Object.keys(votes.votes || {}).sort();',
], "the legislator-source test reads only legislator ids, not the votes themselves");
const vr = read("netlify/functions/voting-record.mts");
const uses = [...vr.matchAll(/wyStateVotesPage\(/g)].length;
eq(uses, 1, "voting-record.mts calls it once…");
ok(/async function getMemberStateVotes[\s\S]{0,200}wyStateVotesPage\(politicianId/.test(vr), "…inside getMemberStateVotes, the ?view=state-votes read only");
ok(/if \(url\.searchParams\.get\("view"\) === "state-votes"\) return await getMemberStateVotes\(id, url\);/.test(vr), "and that view still returns before the scored member payload is built");

// ── 5. the committed file ───────────────────────────────────────────────────
section("5. db/wy-legislature-votes.json");
const F = JSON.parse(read("db/wy-legislature-votes.json"));
const src = read("cmp-data.js"); const w = {}; w.window = w; new Function("window", src)(w);
const D = w.CMP_DATA;
const seatOffice = (p) => String((D[p] && (D[p].heldOffice || D[p].office)) || "");
const legs = Object.keys(D).filter((p) => /^wyoming$/i.test(D[p].state || "") && /^Wyoming State (Representative|Senator)$/.test(seatOffice(p)));
const bad = Object.keys(F.votes).filter((p) => !legs.includes(p));
eq(bad, [], "every pid with votes is a seated Wyoming legislator in cmp-data.js");
const wrongCh = Object.entries(F.votes).filter(([p, v]) => (v.c === "S") !== /Senator/.test(seatOffice(p)));
eq(wrongCh.map(([p]) => p), [], "each member's votes are in their own chamber");
const per = F.rolls.map(() => ({ Y: 0, N: 0, E: 0, A: 0, C: 0 }));
for (const v of Object.values(F.votes)) {
  let k = 0;
  F.rolls.forEach((r, i) => { if (r.c !== v.c) return; const c = v.s.charAt(k++); if (per[i][c] !== undefined) per[i][c]++; });
  if (k !== v.s.length) { failed++; console.log("  ✗ vote string length does not match its chamber's roll calls"); }
}
const over = F.rolls.filter((r, i) => per[i].Y > r.t[0] || per[i].N > r.t[1] || per[i].E > r.t[2] || per[i].A > r.t[3] || per[i].C > r.t[4]);
eq(over.length, 0, "no roll call credits more yes/no/excused/absent/conflict votes than its own tally");
eq(new Set(F.rolls.map((r) => `${r.b}|${r.v}|${r.c}`)).size, F.rolls.length, "no roll call is listed twice");
ok(F.stats.rollCallsSkippedChamberMismatch >= 0, "mislabeled-chamber roll calls are counted, not used");
ok(F.rolls.every((r) => /^20(25|26)\/(HB|SF|HJ|SJ)\d{4}$/.test(r.b) && /^\d{4}-\d{2}-\d{2}$/.test(r.d) && (r.c === "H" || r.c === "S")), "rolls are 2025/2026 floor votes with a bill, a date and a chamber");
ok(!/"(score|stance|issue|issueKey|direction|locker|weight)"\s*:/i.test(read("db/wy-legislature-votes.json")), "the file carries no score, stance, issue, direction or Locker field");
ok(Array.isArray(F.unmatched) && typeof F.stats.memberVotesUnmatched === "number", `unmatched names are listed (${F.unmatched.length} printed names, ${F.stats.memberVotesUnmatched} votes)`);

eq(D.eric_barlow && D.eric_barlow.office, "Governor-elect", "Eric Barlow's display office stays Governor-elect");
eq(D.eric_barlow && D.eric_barlow.heldOffice, "Wyoming State Senator", "…and heldOffice names the Senate seat he holds until Jan 4, 2027");
ok(!!F.votes.eric_barlow, "his 2025 and 2026 floor votes are attached to eric_barlow");
ok(F.votes.eric_barlow && F.votes.eric_barlow.c === "S", "those votes are in the Senate file");
ok(!F.unmatched.some((u) => /Barlow/i.test(u.printed) || /Barlow/i.test(u.member || "")), "Barlow is no longer an unmatched printed name");
eq(D.pearson_wy && D.pearson_wy.name, "Laura Taliaferro", "pearson_wy display name is the Legislature's Laura Taliaferro");
eq(D.pearson_wy && D.pearson_wy.office, "Wyoming State Senator", "pearson_wy pid and seat are unchanged");

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
