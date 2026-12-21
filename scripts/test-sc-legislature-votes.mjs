#!/usr/bin/env node
// Sequential test suite for State 47: South Carolina General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const scBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-south-carolina-bills.json"), "utf8"));
const scVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/sc-legislature-votes.json"), "utf8"));
const scAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/sc-legislature-audit.json"), "utf8"));
const issueCore = JSON.parse(fs.readFileSync(path.join(ROOT, "netlify/lib/issue-core-of.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));
const CORE_ISSUES = new Set(Object.keys(issueCore.coreOf || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeSc = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([, v]) =>
    v &&
    v.state === "South Carolina" &&
    !v.former &&
    v.status !== "former" &&
    /^(South Carolina State Senator|South Carolina State Representative|State Senate President|State House Speaker)$/i.test(
      v.office || ""
    )
);
const ACTIVE_SC_IDS = new Set(activeSc.map(([id]) => id));
const PROFILED = ["margie_bright_matthews", "murrell_smith", "shane_massey", "thomas_alexander"];
const BILL_URL = /^https:\/\/www\.scstatehouse\.gov\/billsearch\.php\?billnumbers=\d+&session=126&summary=B$/;
const VOTE_URL = /^https:\/\/www\.scstatehouse\.gov\/votehistory\.php\?KEY=\d+$/;
const SESSIONS = new Set(["2025", "2026"]);
const SESSION_LABEL = "126th General Assembly (2025-2026)";

const tmpOut = path.join(os.tmpdir(), "sc-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/sc-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const scMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing South Carolina General Assembly voting record (State 47)...");

test("vr-south-carolina-bills.json has 20 curated enacted 2025-2026 SC Acts with zero bill weights and canonical issue keys", () => {
  assert.equal(scBills.state, "SC");
  assert.equal(scBills.stateName, "South Carolina");
  assert.equal(scBills.legislature, "South Carolina General Assembly");
  assert.equal(scBills.session, SESSION_LABEL);
  assert.equal(scBills.bills.length, 20);
  assert.equal(ACTIVE_SC_IDS.size, 4);
  assert.deepEqual([...ACTIVE_SC_IDS].sort(), PROFILED);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of scBills.bills) {
    assert.ok(scMod.scMappingOk(b), "scMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS] \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, Number(b.session));
    assert.equal(b.billNumber, Number(b.bill.split(" ")[1]));
    assert.ok(Number.isInteger(b.actNumber) && b.actNumber > 0);
    assert.match(b.outcome, new RegExp("^Enacted \\((signed by Governor|certain items vetoed by Governor|Governor's veto overridden by the General Assembly) [A-Z][a-z]+ \\d{1,2}, " + b.year + "; " + b.year + " Act No\\. " + b.actNumber + "\\)$"));
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.includes("billnumbers=" + b.billNumber + "&session=126&summary=B"), "sourceUrl bill " + b.bill);
    assert.match(b.officialTitle, /^AN ACT /);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    assert.ok(b.issues.length >= 1);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      assert.ok(CORE_ISSUES.has(iss.issueKey), "non-canonical issueKey in issue-core-of.json: " + iss.issueKey);
      assert.ok(/^(yea_supports|yea_opposes)$/.test(iss.supportMeaning));
      assert.ok(iss.rationale.length >= 20);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(scBills)));
  const bySession = {};
  for (const b of scBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025": 7, "2026": 13 });
});

test("scMappingOk rejects non-official URLs, wrong bill refs, and extra issue fields (including weights)", () => {
  const sample = structuredClone(scBills.bills[0]);
  assert.equal(scMod.scMappingOk(sample), true);
  assert.equal(scMod.scMappingOk({ ...sample, sourceUrl: "https://example.com/s62" }), false);
  assert.equal(scMod.scMappingOk({ ...sample, sourceUrl: "https://www.scstatehouse.gov/billsearch.php?billnumbers=62&session=125&summary=B" }), false);
  assert.equal(scMod.scMappingOk({ ...sample, bill: "SB 62" }), false);
  assert.equal(scMod.scMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(scMod.scMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  assert.equal(scMod.scMappingOk({ ...sample, issues: [] }), false);
  const voteUrl = "https://www.scstatehouse.gov/votehistory.php?KEY=25117";
  assert.equal(scMod.scVotesUrl(voteUrl, sample.sourceUrl), voteUrl);
  assert.equal(scMod.scVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(scMod.scVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("sc-legislature-votes.json & sc-legislature-audit.json reconcile 40 selected rolls (28 counting + 12 lopsided) and store full chamber rows", () => {
  assert.equal(scVotes.state, "SC");
  assert.equal(scAudit.allTalliesVerified, true);
  assert.deepEqual(scAudit.unrecognizedNames, []);
  assert.deepEqual(scAudit.unmatchedActiveRoster, []);
  assert.equal(scAudit.counts.curatedBills, 20);
  assert.equal(scAudit.counts.selectedRolls, 40);
  assert.equal(scAudit.counts.countingRolls, 28);
  assert.equal(scAudit.counts.senateRolls, 8);
  assert.equal(scAudit.counts.houseRolls, 20);
  assert.equal(scAudit.counts.lopsidedRollsSkipped, 12);
  assert.equal(scVotes.rolls.length, 28);

  // Every counting roll is non-lopsided, has official URL, and member rows match its tally identically
  for (const r of scVotes.rolls) {
    assert.ok(!scMod.scLopsided(r.t), "lopsided roll slipped into votes: " + r.b + " " + r.c);
    assert.match(r.u, VOTE_URL);
    const vals = Object.values(r.members || {});
    const y = vals.filter((x) => x === "Y").length;
    const n = vals.filter((x) => x === "N").length;
    const a = vals.filter((x) => x === "A").length;
    assert.deepEqual([y, n, a], r.t, "tally mismatch on " + r.b + " " + r.c + " " + r.vk);
    for (const mk of Object.keys(r.members || {})) {
      assert.ok(scVotes.memberNames[mk], "missing memberNames entry for " + mk);
    }
    // Crossover candidates must NOT be linked in r.v
    assert.equal(r.v.wes_climer, undefined, "wes_climer must stay unlinked");
    assert.equal(r.v.jermaine_johnson, undefined, "jermaine_johnson must stay unlinked");
  }

  // Verify full chamber coverage in memberNames + both crossover candidates captured
  const sKeys = Object.keys(scVotes.memberNames).filter((k) => k.startsWith("S:"));
  const hKeys = Object.keys(scVotes.memberNames).filter((k) => k.startsWith("H:"));
  assert.ok(sKeys.length >= 46, "expected >=46 Senate memberNames, got " + sKeys.length);
  assert.ok(hKeys.length >= 124, "expected >=124 House memberNames, got " + hKeys.length);
  assert.equal(scVotes.memberNames["S:Climer, Wes"], "Climer, Wes");
  assert.equal(scVotes.memberNames["H:Johnson, Jermaine L., Sr."], "Johnson, Jermaine L., Sr.");
});

test("scStateRecordFrom & scAttachStateRecordFrom serve all 4 profiled SC state legislators and leave non-SC / unlinked profiles untouched", () => {
  const expectedCounts = {
    murrell_smith: 20,
    thomas_alexander: 8,
    shane_massey: 7,
    margie_bright_matthews: 7,
  };
  for (const [pid, minTotal] of Object.entries(expectedCounts)) {
    const rec = scMod.scStateRecordFrom(scVotes, scBills, pid);
    assert.ok(rec, "missing record for " + pid);
    assert.equal(rec.state, "SC");
    assert.equal(rec.label, "State record (South Carolina General Assembly)");
    assert.equal(rec.total, minTotal, "unexpected count for " + pid);
    const page = scMod.scAttachStateRecordFrom(scVotes, scBills, null, pid, { page: 1, pageSize: 20 });
    assert.ok(page && page.stateRecord);
    assert.equal(page.total, minTotal);
    assert.equal(page.items.length, minTotal);
    assert.equal(page.items[0].counted, true);
    assert.ok(page.items[0].countsToward.length >= 1);
  }

  // Negative cases: non-SC legislators, SC Governor, and unlinked crossover candidates
  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(scMod.scAttachStateRecordFrom(scVotes, scBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
  assert.strictEqual(scMod.scAttachStateRecordFrom(scVotes, scBills, untouched, "robert_stivers", { page: 1, pageSize: 20 }), untouched);
  assert.strictEqual(scMod.scAttachStateRecordFrom(scVotes, scBills, untouched, "wes_climer", { page: 1, pageSize: 20 }), untouched);
  assert.strictEqual(scMod.scAttachStateRecordFrom(scVotes, scBills, untouched, "jermaine_johnson", { page: 1, pageSize: 20 }), untouched);
  assert.equal(scMod.scAttachStateRecordFrom(scVotes, scBills, null, "henry_mcmaster", { page: 1, pageSize: 20 }), null);
});

test("voting-record function wires South Carolina State record directly outside Kentucky", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ scAttachStateRecord \} from "\.\.\/lib\/sc-legislature-votes\.js";/);
  assert.match(fn, /scAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*kyAttachStateRecord\(/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    assert.ok(depth >= 0);
  }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  const attaches = calls.filter((c) => c !== "wyStateVotesPage");
  const si = attaches.indexOf("scAttachStateRecord");
  assert.ok(si >= 0, "scAttachStateRecord is in the state-votes chain");
  assert.equal(attaches.filter((c) => c === "scAttachStateRecord").length, 1);
  assert.equal(attaches[si + 1], "kyAttachStateRecord", "South Carolina wraps Kentucky directly: " + attaches[si + 1]);
});

console.log("\nPassed " + pass + "/" + pass + " South Carolina General Assembly voting record tests.");
