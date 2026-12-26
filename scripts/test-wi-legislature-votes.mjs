#!/usr/bin/env node
// Sequential test suite for State 49: Wisconsin Legislature voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const wiVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/wi-legislature-votes.json"), "utf8"));
const wiBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-wisconsin-bills.json"), "utf8"));
const wiAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/wi-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeWi = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Wisconsin" &&
    !v.former &&
    v.status !== "former" &&
    /^(Wisconsin State Senator|Wisconsin State Representative|State Assembly Speaker|State Assembly Minority Leader|State Senate President|State Senate Majority Leader|State Senate Minority Leader)$/i.test(
      v.office || ""
    )
);
const ACTIVE_WI_IDS = new Set(activeWi.map(([id]) => id));

const ACTIVE_WI_SENATE = new Set([
  "mary_felzkowski",
  "devin_lemahieu",
  "dianne_hesselbein",
  "marklein_wi",
  "smith_wi",
  ...activeWi.filter(([, v]) => v.office === "Wisconsin State Senator").map(([id]) => id),
]);

const ACTIVE_WI_ASSEMBLY = new Set([
  "robin_vos",
  "greta_neubauer",
  "sheehan_wi",
  "zimmerman_wi",
  "jacobson_wi",
  "novak_wi",
  "donovan_wi",
  "snyder_wi",
  "franklin_wi",
  "spaude_wi",
  "emerson_wi",
  "moses_wi",
  "doyle_wi",
  ...activeWi.filter(([, v]) => v.office === "Wisconsin State Representative").map(([id]) => id),
]);

const tmpOut = path.join(os.tmpdir(), "wi-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/wi-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const {
  wiLopsided,
  wiMappingOk,
  wiCountingRolls,
  wiStateRecordFrom,
  wiAttachStateRecord,
} = await import(pathToFileURL(tmpOut).href);
fs.unlinkSync(tmpOut);

const VOTE_URL = /^https:\/\/docs\.legis\.wisconsin\.gov\/document\/votes\/2025\/[sa]v\d{4}$/;
const PROP_URL = /^https:\/\/docs\.legis\.wisconsin\.gov\/2025\/proposals\/reg\/(sen|asm)\/bill\/(sb|ab)\d+$/;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok -", name);
}

test("1. Curated bills file has 20 valid bills with canonical issue keys and 0 weights", () => {
  assert.equal(wiBills.bills.length, 20);
  const seen = new Set();
  for (const b of wiBills.bills) {
    assert.ok(wiMappingOk(b), "invalid mapping: " + b.bill);
    assert.ok(PROP_URL.test(b.sourceUrl), "bad sourceUrl: " + b.sourceUrl);
    assert.ok(!seen.has(b.bill), "duplicate bill: " + b.bill);
    seen.add(b.bill);
    assert.equal(b.weight, undefined, "bill weight forbidden: " + b.bill);
    for (const iss of b.issues) {
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey: " + iss.issueKey);
      assert.equal(iss.weight, undefined, "issue weight forbidden: " + b.bill);
    }
  }
  assert.equal(wiAudit.enactedActs, 7);
  assert.equal(wiAudit.vetoedBills, 13);
});

test("2. Active WI roster matches 132 profiled state legislators (33 Senate + 99 Assembly)", () => {
  assert.equal(ACTIVE_WI_IDS.size, 132);
  assert.equal(ACTIVE_WI_SENATE.size, 33);
  assert.equal(ACTIVE_WI_ASSEMBLY.size, 99);
  assert.equal(ACTIVE_WI_SENATE.size + ACTIVE_WI_ASSEMBLY.size, 132);
  for (const id of ACTIVE_WI_IDS) {
    assert.ok(ACTIVE_WI_SENATE.has(id) || ACTIVE_WI_ASSEMBLY.has(id), "unmatched active WI legislator: " + id);
  }
});

test("3. All 40 roll calls reconcile member-by-member across all 33 Senators & 99 Assembly Reps", () => {
  assert.equal(wiVotes.rolls.length, 40);
  assert.equal(Object.keys(wiVotes.bills).length, 20);
  assert.equal(wiCountingRolls(wiVotes, wiBills).size, 40);
  let stored = 0;
  for (const r of wiVotes.rolls) {
    assert.equal(r.s, "2025-2026");
    assert.ok(VOTE_URL.test(r.u), "bad vote url: " + r.u);
    assert.ok(!wiLopsided(r.t), "lopsided roll included: " + r.b + " " + r.c);
    const keys = Object.keys(r.members);
    stored += keys.length;
    assert.equal(keys.length, r.c === "S" ? 33 : 99, r.b + " " + r.c + " chamber size");
    const cnt = (c) => keys.filter((k) => r.members[k] === c).length;
    assert.deepEqual([cnt("Y"), cnt("N"), cnt("A")], r.t, r.b + " " + r.c + " tally mismatch");
    assert.ok(keys.every((k) => k.startsWith(r.c + ":") && wiVotes.memberNames[k]));
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(ACTIVE_WI_IDS.has(pid), "unexpected pid: " + pid);
      assert.ok((r.c === "S" ? ACTIVE_WI_SENATE : ACTIVE_WI_ASSEMBLY).has(pid), "wrong chamber for " + pid);
      const printed = wiAudit.profiledLegislators[pid].matchedRollCallName;
      assert.equal(r.members[r.c + ":" + printed], code, pid + " v vs members mismatch");
    }
  }
  assert.equal(stored, 2640);
  assert.equal(Object.keys(wiVotes.memberNames).filter((k) => k.startsWith("S:")).length, 33);
  assert.equal(Object.keys(wiVotes.memberNames).filter((k) => k.startsWith("H:")).length, 99);
  assert.equal(wiVotes.memberNames["H:SPEAKER"], "SPEAKER (Vos)");
});

test("4. All 132 profiled WI state legislators produce valid StateRecord & attached pages", () => {
  for (const pid of ACTIVE_WI_IDS) {
    const rec = wiStateRecordFrom(wiVotes, wiBills, pid);
    assert.ok(rec, "missing record for " + pid);
    assert.equal(rec.state, "WI");
    assert.equal(rec.stateName, "Wisconsin");
    assert.equal(rec.label, "State record (Wisconsin Legislature)");
    assert.equal(rec.total, wiAudit.profiledLegislators[pid].countingVotes, "count mismatch for " + pid);
    assert.ok(rec.total >= 13 && rec.total <= 20, "unexpected vote count for " + pid + ": " + rec.total);
    const page = wiAttachStateRecord(null, pid, { page: 1, pageSize: 25 });
    assert.ok(page && page.stateRecord, "missing attached stateRecord for " + pid);
    assert.equal(page.total, rec.total);
    assert.equal(page.states[0].code, "WI");
  }
});

test("5. Key partisan and bipartisan vote spot checks (Senate & Assembly)", () => {
  const vos = wiStateRecordFrom(wiVotes, wiBills, "robin_vos");
  const neubauer = wiStateRecordFrom(wiVotes, wiBills, "greta_neubauer");
  const lemahieu = wiStateRecordFrom(wiVotes, wiBills, "devin_lemahieu");
  const hesselbein = wiStateRecordFrom(wiVotes, wiBills, "dianne_hesselbein");
  // AB 100 (trans athletes): Republicans Yea, Democrats Nay
  assert.equal(vos.votes.find((v) => v.bill === "AB 100").position, "yea");
  assert.equal(neubauer.votes.find((v) => v.bill === "AB 100").position, "nay");
  assert.equal(lemahieu.votes.find((v) => v.bill === "AB 100").position, "yea");
  assert.equal(hesselbein.votes.find((v) => v.bill === "AB 100").position, "nay");
  // AB 2 (school cell phone ban, Act 42): bipartisan 29-4 in Senate (LeMahieu & Smith Yea; Hesselbein one of 4 Nays)
  const smith = wiStateRecordFrom(wiVotes, wiBills, "smith_wi");
  assert.equal(lemahieu.votes.find((v) => v.bill === "AB 2").position, "yea");
  assert.equal(smith.votes.find((v) => v.bill === "AB 2").position, "yea");
  assert.equal(hesselbein.votes.find((v) => v.bill === "AB 2").position, "nay");
  // Paired votes in AB 39 / AB 168 / AB 308 / AB 461 are recorded as "A", never counting Y/N
  const ab39Asm = wiVotes.rolls.find((r) => r.b === "AB 39" && r.c === "H");
  assert.equal(ab39Asm.members["H:GUNDRUM"], "A");
  assert.equal(ab39Asm.members["H:CRUZ"], "A");
});

test("6. Non-WI and non-legislator profiles return null / unchanged page", () => {
  for (const pid of ["ron_johnson", "tammy_baldwin", "evers", "bryan_steil", "robert_stivers", "nonexistent_person"]) {
    assert.equal(wiStateRecordFrom(wiVotes, wiBills, pid), null, "should be null for " + pid);
    const sentinel = { politicianId: pid, total: 0, items: [] };
    assert.equal(wiAttachStateRecord(sentinel, pid, { page: 1, pageSize: 20 }), sentinel);
  }
});

console.log("\nWisconsin tests passed:", passed + "/" + passed);
