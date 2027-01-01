#!/usr/bin/env node
// Sequential test suite for the Massachusetts General Court voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const maBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-massachusetts-bills.json"), "utf8"));
const maVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ma-legislature-votes.json"), "utf8"));
const maAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ma-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const CMP = cmpSb.window.CMP_DATA || {};
const activeMa = Object.entries(CMP).filter(
  ([id, v]) =>
    v &&
    v.state === "Massachusetts" &&
    !v.former &&
    v.status !== "former" &&
    /^(Massachusetts State Senator|Massachusetts State Representative|State Senate President|State House Speaker)$/i.test(v.office || "")
);
const ACTIVE_MA_IDS = new Set(activeMa.map(([id]) => id));
const SENATE_IDS = new Set(activeMa.filter(([, v]) => /Senator|Senate President/i.test(v.office || "")).map(([id]) => id));
const BILL_URL = /^https:\/\/malegislature\.gov\/Bills\/194\/[HS]\d+$/;
const VOTE_URL = /^https:\/\/malegislature\.gov\/RollCall\/194\/(House|Senate)RollCall\d+\.pdf$/;

const tmpOut = path.join(os.tmpdir(), "ma-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ma-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const maMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Massachusetts General Court voting record...");

test("vr-massachusetts-bills.json has 20 curated enacted Acts (10 from 2025, 10 from 2026), no H.5595, zero bill weights, canonical issue keys", () => {
  assert.equal(maBills.state, "MA");
  assert.equal(maBills.stateName, "Massachusetts");
  assert.equal(maBills.legislature, "Massachusetts General Court");
  assert.equal(maBills.bills.length, 20);
  assert.equal(maBills.bills.filter((b) => b.session === "2025").length, 10);
  assert.equal(maBills.bills.filter((b) => b.session === "2026").length, 10);
  assert.ok(!maBills.bills.some((b) => b.bill.replace(/\s/g, "") === "H.5595"), "H.5595 dropped");
  assert.ok(maBills.bills.some((b) => b.session === "2026" && b.bill === "H. 5620"));
  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seen = new Set();
  for (const b of maBills.bills) {
    assert.ok(maMod.maMappingOk(b), "maMappingOk failed for " + b.session + " " + b.bill);
    assert.ok(BILL_URL.test(b.sourceUrl));
    assert.match(b.outcome, /^Enacted \((signed by the Governor|approved in part by the Governor) [A-Z][a-z]+ \d{1,2}, 202[56]; Chapter \d+ of the Acts of 202[56]\)$/);
    const key = b.session + "|" + b.bill;
    assert.ok(!seen.has(key), "duplicate " + key);
    seen.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden " + k);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical " + iss.issueKey);
      assert.match(iss.supportMeaning, /^(yea_supports|yea_opposes)$/);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(maBills)));
  const expected = {
    "2025|H. 58": ["gov_services"], "2025|H. 4227": ["gov_services"], "2025|H. 4237": ["gov_services"], "2025|H. 4240": ["gov_services"],
    "2025|S. 2575": ["gov_services"], "2025|S. 2543": ["pro_choice", "lgbtq_rights"], "2025|H. 4307": ["infrastructure"],
    "2025|H. 4530": ["gov_services"], "2025|H. 4761": ["gov_services"], "2025|H. 4645": ["tough_on_crime"],
    "2026|H. 5350": ["cannabis_reform"], "2026|H. 5470": ["gov_services"], "2026|S. 2565": ["disability_services"],
    "2026|H. 5511": ["public_schools"], "2026|H. 5555": ["gov_services"], "2026|S. 3106": ["food_drug_safety"],
    "2026|H. 5620": ["sanctuary_cities"], "2026|H. 5629": ["family_support"], "2026|H. 5627": ["long_term_care"],
    "2026|S. 2726": ["school_library_books"],
  };
  for (const b of maBills.bills) assert.deepEqual(b.issues.map((i) => i.issueKey), expected[b.session + "|" + b.bill], "issues " + b.bill);
  assert.equal(maBills.bills.find((b) => b.bill === "H. 5620").issues[0].supportMeaning, "yea_opposes");
  assert.equal(maBills.bills.find((b) => b.bill === "S. 2726").issues[0].supportMeaning, "yea_opposes");
});

test("maMappingOk rejects non-official URLs, other-style refs and extra issue fields", () => {
  const sample = structuredClone(maBills.bills[0]);
  assert.equal(maMod.maMappingOk(sample), true);
  assert.equal(maMod.maMappingOk({ ...sample, sourceUrl: "https://example.com/H58" }), false);
  assert.equal(maMod.maMappingOk({ ...sample, bill: "HB 58" }), false);
  assert.equal(maMod.maMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(maMod.maMappingOk({ ...sample, issues: [] }), false);
});

test("5% contested tagging: losing side at least 5% of Yea + Nay votes cast is contested", () => {
  assert.equal(maMod.MA_CONTESTED_AT, 0.05);
  assert.equal(maMod.maContested([38, 2, 0]), true, "2/40 = 5% is contested");
  assert.equal(maMod.maContested([37, 3, 0]), true);
  assert.equal(maMod.maContested([39, 1, 0]), false, "1/40 = 2.5% is not contested");
  assert.equal(maMod.maContested([139, 6, 14]), false, "6/145 = 4.1% is not contested");
  assert.equal(maMod.maContested([149, 9, 2]), true, "9/158 = 5.7% is contested");
  assert.equal(maMod.maContested([40, 0, 0]), false);
  assert.equal(maMod.maContested([0, 0, 0]), false);
  for (const r of maVotes.rolls) {
    const y = r.t[0], n = r.t[1];
    const share = y + n ? Math.min(y, n) / (y + n) : 0;
    assert.equal(r.contested, share >= 0.05 - 1e-9, r.vk + " contested flag");
    assert.equal(r.contested, maMod.maContested(r.t));
    assert.equal(typeof r.contested, "boolean");
  }
  assert.equal(maVotes.contestedAt, 0.05);
});

test("every stored final roll call is kept, including those under 5%, with official tallies reconciled member by member", () => {
  assert.equal(maVotes.rolls.length, 37);
  assert.equal(maVotes.rolls.filter((r) => r.c === "H").length, 20);
  assert.equal(maVotes.rolls.filter((r) => r.c === "S").length, 17);
  assert.equal(maVotes.rolls.filter((r) => r.contested).length, 11);
  assert.equal(maVotes.rolls.filter((r) => !r.contested).length, 26);
  assert.equal(maAudit.allTalliesVerified, true);
  let rows = 0;
  for (const r of maVotes.rolls) {
    assert.ok(VOTE_URL.test(r.u), r.u);
    assert.equal(r.u.includes(r.c === "H" ? "HouseRollCall" : "SenateRollCall"), true);
    const cnt = { Y: 0, N: 0, A: 0 };
    for (const code of Object.values(r.members)) { assert.ok(code in cnt); cnt[code]++; }
    assert.deepEqual([cnt.Y, cnt.N, cnt.A], r.t, "members reconcile " + r.vk + " " + r.b);
    rows += Object.keys(r.members).length;
    for (const k of Object.keys(r.members)) assert.ok(k in maVotes.memberNames, "memberNames " + k);
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(ACTIVE_MA_IDS.has(pid), "non-active voter " + pid);
      assert.equal(SENATE_IDS.has(pid), r.c === "S", "chamber mismatch " + pid);
      assert.ok(["Y", "N", "A"].includes(code));
    }
  }
  assert.equal(rows, 3847);
  assert.equal(maAudit.counts.memberRowsStored, rows);
  // House leaders printed between dashes are counted.
  const house = maVotes.rolls.filter((r) => r.c === "H");
  assert.ok(house.every((r) => "H:Jones" in r.members && "H:Whipps" in r.members));
  assert.equal(house[0].v.jones_ma, house[0].members["H:Jones"]);
  assert.equal(house[0].v.ron_mariano, house[0].members["H:Mr. Speaker"]);
});

test("H.5620 stores Senate Roll Call #158 on H.5316 with a clear note; chambers without a recorded roll call are noted", () => {
  const s = maVotes.rolls.find((r) => r.s === "2026" && r.b === "H. 5620" && r.c === "S");
  assert.ok(s);
  assert.equal(s.vk, "SenateRollCall158");
  assert.equal(s.votedOn, "H. 5316");
  assert.deepEqual(s.t, [37, 3, 0]);
  assert.equal(s.contested, true);
  assert.match(s.note, /Senate Roll Call #158 on passing H\.5316 to be engrossed/);
  assert.match(s.note, /H\.5620 was reported from the committee of conference on H\.5316/);
  for (const [ses, bill] of [["2025", "H. 4237"], ["2025", "S. 2575"], ["2026", "S. 3106"]]) {
    const rs = maVotes.rolls.filter((r) => r.s === ses && r.b === bill);
    assert.deepEqual(rs.map((r) => r.c), ["H"], bill + " has only a House roll call");
  }
});

test("all 197 active profiled Massachusetts legislators are matched, with no ambiguous names and no candidate crossovers", () => {
  assert.equal(ACTIVE_MA_IDS.size, 197);
  assert.equal(SENATE_IDS.size, 40);
  assert.equal(maAudit.counts.matchedActiveProfiledLegislators, 197);
  assert.equal(maAudit.counts.matchedActiveSenators, 40);
  assert.equal(maAudit.counts.matchedActiveHouse, 157);
  assert.deepEqual(maAudit.unmatchedActiveRoster, { senate: [], house: [] });
  assert.deepEqual(maAudit.ambiguousNames, []);
  assert.deepEqual(Object.keys(maAudit.profiledLegislators).sort(), [...ACTIVE_MA_IDS].sort());
  assert.equal(maAudit.counts.crossoverCandidates, 0);
  assert.ok(maAudit.candidateProfilesOnRollCalls.every((c) => c.crossover === false));
  assert.equal(maAudit.profiledLegislators.ron_mariano.matchedRollCallName, "Mr. Speaker");
  assert.equal(maAudit.profiledLegislators.frank_moran_ma.matchedRollCallName, "Moran, F.");
  assert.equal(maAudit.profiledLegislators.john_moran_ma.matchedRollCallName, "Moran, J.");
  assert.equal(maAudit.profiledLegislators.michael_moran_ma.matchedRollCallName, "Moran, M.");
});

test("State record defaults votes to contested roll calls and sends fullVotes with every stored roll call", () => {
  for (const id of ACTIVE_MA_IDS) {
    const rec = maMod.maStateRecordFrom(maVotes, maBills, id);
    assert.ok(rec, "record for " + id);
    assert.equal(rec.state, "MA");
    assert.equal(rec.label, "State record (Massachusetts General Court)");
    assert.equal(rec.defaultView, "contested");
    assert.equal(rec.contestedAt, 0.05);
    assert.ok(Array.isArray(rec.fullVotes));
    assert.equal(rec.total, rec.votes.length);
    assert.equal(rec.fullTotal, rec.fullVotes.length);
    assert.ok(rec.votes.length >= 1, id + " has a contested vote");
    assert.ok(rec.votes.every((v) => v.contested === true), id + " votes are contested only");
    assert.deepEqual(rec.votes.map((v) => v.key), rec.fullVotes.filter((v) => v.contested).map((v) => v.key));
    assert.ok(rec.fullVotes.length > rec.votes.length, id + " full record is larger");
    for (const v of rec.fullVotes) {
      assert.ok(VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl));
      assert.ok(v.key.startsWith("MA-"));
      assert.ok(v.issues.length >= 1 && v.issues.every((i) => CANONICAL_ISSUES.has(i.issueKey)));
    }
    const yesNo = maVotes.rolls.filter((r) => r.v[id] === "Y" || r.v[id] === "N");
    assert.equal(rec.fullVotes.length, yesNo.length, id + " fullVotes equals stored Yes/No votes");
    assert.equal(rec.votes.length, yesNo.filter((r) => r.contested).length);
  }
  const sp = maMod.maStateRecordFrom(maVotes, maBills, "karen_spilka");
  assert.ok(sp.fullVotes.every((v) => v.chamberLabel === "Massachusetts Senate"));
  const note = maMod.maStateRecordFrom(maVotes, maBills, "karen_spilka").fullVotes.find((v) => v.bill === "H. 5620");
  if (note) assert.match(note.motion, /Senate Roll Call #158 on passing H\.5316/);
});

test("attach builds a page for Massachusetts legislators and leaves non-Massachusetts profiles untouched", () => {
  const page = maMod.maAttachStateRecord(null, "ron_mariano", { page: 1, pageSize: 25 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.stateRecord.state, "MA");
  assert.ok(Array.isArray(page.stateRecord.fullVotes));
  assert.equal(page.total, page.stateRecord.fullTotal);
  const untouched = { kind: "other", total: 0, items: [] };
  for (const id of ["wes_moore", "tina_kotek", "robert_stivers", "michael_walsh", "micah_jones", "john_deaton"]) {
    assert.strictEqual(maMod.maAttachStateRecordFrom(maVotes, maBills, untouched, id, { page: 1, pageSize: 20 }), untouched, id);
    assert.equal(maMod.maStateRecordFrom(maVotes, maBills, id), null, id);
  }
  assert.equal(maMod.maAttachStateRecord(null, "wes_moore", { page: 1, pageSize: 20 }), null);
  const later = { kind: "state-legislature-votes", total: 3, items: [] };
  assert.equal(maMod.maAttachStateRecordFrom(maVotes, maBills, later, "ron_mariano", { page: 2, pageSize: 20 }).stateRecord, undefined);
});

test("voting-record.js draws the Contested / Full record toggle only when stateRecord.fullVotes is present", () => {
  const js = fs.readFileSync(path.join(ROOT, "voting-record.js"), "utf8");
  assert.match(js, /function srHasFull\(rec\) \{ return !!\(rec && Array\.isArray\(rec\.fullVotes\)\); \}/);
  assert.match(js, /if \(!srHasFull\(rec\)\) return '';/);
  assert.match(js, /data-sr-scope="contested"|btn\('contested', 'Contested'/);
  assert.match(js, /'Full record'/);
  assert.match(js, /_sv\.stateRecord && Array\.isArray\(_sv\.stateRecord\.fullVotes\)/);
  assert.match(js, /var _srScope = 'contested';/);
});

test("voting-record function wires the Massachusetts State record exactly once in the state-votes chain", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ maAttachStateRecord \} from "\.\.\/lib\/ma-legislature-votes\.js";/);
  const start = fn.indexOf("async function getMemberStateVotes");
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const attaches = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]).filter((c) => c !== "wyStateVotesPage");
  assert.equal(attaches.filter((c) => c === "maAttachStateRecord").length, 1);
  // Later states were added to the chain afterwards, so this checks that the state is wired
  // exactly once inside the balanced chain, not where it sits in the order.
  assert.ok(attaches.includes("maAttachStateRecord"), "maAttachStateRecord is in the state-votes chain");
});

console.log("\nPassed " + pass + "/" + pass + " Massachusetts General Court voting record tests.");
