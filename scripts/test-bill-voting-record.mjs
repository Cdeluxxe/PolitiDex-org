#!/usr/bin/env node
// test-bill-voting-record.mjs — the bill page's Voting Record breakdown (bill-voting-record.js)
//   1. bill.html loads bill-voting-record.js after bill-roll-calls.js.
//   2. Bill keys and paths parse like the roll-call section's.
//   3. Merge: published rolls keep their names; a curated roll the published list lacks
//      (Senate vote 316) is added; a curated roll already published is not duplicated.
//   4. Curated members are named from bill-rollcall-people.js; a member with no entry is
//      counted as unlisted, never guessed.
//   5. Default filter: Nay when the Nays are the smaller side, Yea when the Yeas are, else All.
//   6. The generated people file is current, and H.R. 185's Senate nay (tommy_tuberville) is in it.
//   node scripts/test-bill-voting-record.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

const HTML = R("bill.html");
const iRoll = HTML.indexOf('src="/bill-roll-calls.js"'), iVR = HTML.indexOf('src="/bill-voting-record.js"');
ok(iRoll > 0 && iVR > iRoll, "bill.html loads bill-voting-record.js after bill-roll-calls.js");

const win = {};
const ctx = vm.createContext({ window: win });
vm.runInContext(R("bill-voting-record.js"), ctx);
vm.runInContext(R("bill-rollcall-people.js"), ctx);
const V = win.PDXBillVotingRecord, P = win.PDX_BILL_ROLLCALL_PEOPLE;
ok(V && P, "both scripts expose their API");

eq(V.billKey("119", "H.R. 185"), "us-119-hr-185", "bill key for H.R. 185");
eq(V.billKey("119", "S. 5"), "us-119-s-5", "bill key for S. 5");
eq(V.billKey("2025GS", "H.B. 1"), null, "a state sitting has no federal key");
eq(V.parsePath("/b/119/H.R.%20185"), { sitting: "119", number: "H.R. 185" }, "path parse");
eq(V.parseTally("415–5"), [415, 5], "pill tally parse");

const published = [
  { chamber: "house", congress: 119, session: 2, roll: 333, date: "2026-12-01T23:00:00.000Z", totals: { yes: 419, no: 4, present: 0, not_voting: 10 }, unlisted: 1,
    members: [{ pid: "clay_higgins", name: "Clay Higgins", party: "R", state: "LA", vote: "no" }, { pid: "massie", name: "Thomas Massie", party: "R", state: "KY", vote: "yes" }] },
  { chamber: "house", congress: 119, session: 2, roll: 379, date: "2026-12-17T15:46:00.000Z", totals: { yes: 415, no: 5, present: 0, not_voting: 12 }, unlisted: 1,
    members: [{ pid: "andrew_ogles", name: "Andrew Ogles", party: "R", state: "TN", vote: "no" }] },
];
const curated = [
  { chamber: "senate", congress: 119, session: 2, rollNumber: 316, voteDate: "2026-12-17T17:00:00.000Z", totals: { yea: 98, nay: 1, present: 0, notVoting: 1 },
    votes: [{ politicianId: "tommy_tuberville", position: "nay" }, { politicianId: "chris_murphy", position: "not_voting" }, { politicianId: "tammy_baldwin", position: "yea" }, { politicianId: "nobody_here", position: "yea" }] },
  { chamber: "house", congress: 119, session: 2, rollNumber: 379, voteDate: "2026-12-17T17:00:00.000Z", totals: { yea: 415, nay: 5 }, votes: [{ politicianId: "andrew_ogles", position: "nay" }] },
];
const merged = V.mergeRolls(published, curated);
eq(merged.map((r) => r.chamber + r.roll), ["senate316", "house379", "house333"], "merged rolls newest first, curated House 379 not duplicated");
const sen = merged.find((r) => r.chamber === "senate");
eq(sen.totals, { yes: 98, no: 1, present: 0, not_voting: 1 }, "curated totals mapped");
V.nameCurated(sen, P);
eq(sen.members.find((m) => m.pid === "tommy_tuberville"), { pid: "tommy_tuberville", name: "Tommy Tuberville", party: "R", state: "AL", district: "", vote: "no" }, "Senate nay named from the lookup");
ok(!sen.members.some((m) => m.pid === "nobody_here") && sen.unlisted === 1, "unknown roster id is counted as unlisted, not named");
ok(merged.find((r) => r.roll === 379 && r.chamber === "house").members[0].name === "Andrew Ogles", "published members keep their names");

eq(V.defaultFilter({ totals: { yes: 415, no: 5 } }), "no", "lopsided yea → open on Nay");
eq(V.defaultFilter({ totals: { yes: 3, no: 90 } }), "yes", "lopsided nay → open on Yea");
eq(V.defaultFilter({ totals: { yes: 50, no: 50 } }), "all", "tie → All");
eq(V.defaultFilter({ totals: { yes: 98, no: 1 } }), "no", "Senate 98–1 → open on Nay");

let current = true;
try { execFileSync(process.execPath, [join(ROOT, "scripts/gen-bill-rollcall-people.mjs"), "--check"], { stdio: "pipe" }); } catch { current = false; }
ok(current, "bill-rollcall-people.js is current (scripts/gen-bill-rollcall-people.mjs --check)");
ok(Object.keys(P).length < 800 && Object.keys(P).length > 500, "people lookup holds the federal roster only (" + Object.keys(P).length + ")");
ok(!Object.values(P).some((x) => !Array.isArray(x) || x.length !== 4), "every lookup row is [name, party, state, district]");

if (failures.length) { console.error(`✗ ${failures.length} failed, ${passed} passed`); for (const f of failures) console.error("  - " + f); process.exit(1); }
console.log(`✓ test-bill-voting-record: ${passed} passed`);
