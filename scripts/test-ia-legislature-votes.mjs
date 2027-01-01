#!/usr/bin/env node
// Sequential test suite for State 41: Iowa General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const iaBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-iowa-bills.json"), "utf8"));
const iaVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ia-legislature-votes.json"), "utf8"));
const iaAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ia-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeIa = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Iowa" &&
    !v.former &&
    v.status !== "former" &&
    (/^(Iowa State Senator|Iowa State Representative)$/i.test(v.heldOffice || v.office || "") || (id === "pat_grassley" && /^State House Speaker$/i.test(v.office || "")))
);
const ACTIVE_IA_IDS = new Set(activeIa.map(([id]) => id));
const ACTIVE_IA_SENATE = activeIa.filter(([id, v]) => /^Iowa State Senator$/i.test(v.heldOffice || v.office || ""));
const ACTIVE_IA_HOUSE = activeIa.filter(([id, v]) => !/^Iowa State Senator$/i.test(v.heldOffice || v.office || ""));

// Jan. 1, 2027 changeover. These records are the 2025-2026 session, so the roster
// they are checked against is the membership of that session, not the members seated
// on January 1, 2027. Rebuild it from the current roster: drop members whose term began
// 2027-01-01 and who cast no vote in these records (newly elected members), keep those
// who did (sitting legislators who moved seats), and add back the legislators whose
// terms ended 2026-12-31 and whose rows now read "Former ...".
{
  const sessionText = fs.readFileSync(path.join(ROOT, "db/ia-legislature-votes.json"), "utf8") + fs.readFileSync(path.join(ROOT, "db/ia-legislature-audit.json"), "utf8");
  const inSession = (id) => sessionText.includes(JSON.stringify(id));
  const newlyElected = (id) => cmpSb.window.CMP_DATA[id].termStart === "2027-01-01" && !inSession(id);
  for (let i = activeIa.length - 1; i >= 0; i--) if (newlyElected(activeIa[i][0])) activeIa.splice(i, 1);
  for (const [id, v] of Object.entries(cmpSb.window.CMP_DATA || {})) {
    if (!v || v.state !== "Iowa" || v.termEnd !== "2026-12-31" || !/^Former /.test(v.office || "")) continue;
    const office = v.office.replace(/^Former /, "");
    const held = String(v.heldOffice || "").replace(/^Former /, "");
    if (/^(Iowa State Senator|Iowa State Representative)$/i.test(held || office) || (id === "pat_grassley" && /^State House Speaker$/i.test(office))) { if (!activeIa.some(([x]) => x === id)) activeIa.push([id, Object.assign({}, v, { office: held || office })]); }
  }
  ACTIVE_IA_IDS.clear();
  for (const [id] of activeIa) ACTIVE_IA_IDS.add(id);
  ACTIVE_IA_SENATE.length = 0;
  ACTIVE_IA_HOUSE.length = 0;
  // A sitting representative who won a Senate seat is a senator now but voted in
  // the House during this session, so the chamber comes from the rolls they voted in.
  const iaRolls = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ia-legislature-votes.json"), "utf8")).rolls;
  const chamberOf = (id) => { const c = new Set(iaRolls.filter((r) => id in (r.v || {})).map((r) => r.c)); return c.size === 1 ? [...c][0] : null; };
  for (const e of activeIa) {
    const c = chamberOf(e[0]);
    const senate = c ? c === "S" : /^Iowa State Senator$/i.test(e[1].heldOffice || e[1].office || "");
    (senate ? ACTIVE_IA_SENATE : ACTIVE_IA_HOUSE).push(e);
  }
}
const CROSSOVER_IA = { sarah_trone_garriott: ["S", "Trone Garriott", "Iowa State Senator", "SD 14"], josh_turek: ["H", "Turek", "Iowa State Representative", "HD 20"], lindsay_james: ["H", "James", "Iowa State Representative", "HD 71"] };
const BILL_URL = /^https:\/\/www\.legis\.iowa\.gov\/legislation\/billTracking\/billHistory\?billName=[HS]F%20\d+&ga=91$/;
const VOTE_URL = /^https:\/\/www\.legis\.iowa\.gov\/legislation\/findLegislation\/floorVotes\?action=result&calendarItemID=\d+&useFile=true&chamberID=[HS]$/;
const SESSIONS = new Set(["2025R", "2026R"]);
const SESSION_LABEL = "91st General Assembly (2025 Regular Session and 2026 Regular Session)";

const tmpOut = path.join(os.tmpdir(), "ia-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ia-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const iaMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Iowa General Assembly voting record (State 41)...");

test("vr-iowa-bills.json has 20 curated enacted 91st GA Iowa Acts with zero bill weights and canonical issue keys", () => {
  assert.equal(iaBills.state, "IA");
  assert.equal(iaBills.stateName, "Iowa");
  assert.equal(iaBills.legislature, "Iowa General Assembly");
  assert.equal(iaBills.session, SESSION_LABEL);
  assert.equal(iaBills.bills.length, 20);
  // Full sitting roster (Dec 2026): 49 senators + 99 representatives; SD 11 and HD 38 vacant.
  assert.equal(ACTIVE_IA_IDS.size, 148);
  assert.ok(ACTIVE_IA_IDS.has("pat_grassley"));
  for (const id of Object.keys(CROSSOVER_IA)) assert.ok(ACTIVE_IA_IDS.has(id), id + " linked by heldOffice");
  assert.equal(ACTIVE_IA_SENATE.length, 49);
  assert.equal(ACTIVE_IA_HOUSE.length, 99);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of iaBills.bills) {
    assert.ok(iaMod.iaMappingOk(b), "iaMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]F \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, b.session === "2025R" ? 2025 : 2026);
    assert.equal(b.billNumber, Number(b.bill.split(" ")[1]));
    assert.match(b.outcome, new RegExp("^Enacted \\(signed by Governor [A-Z][a-z]+ \\d{1,2}, " + b.year + "; " + b.year + " Iowa Acts chapter \\d+\\)$"));
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.includes("billName=" + b.bill.replace(" ", "%20") + "&"), "sourceUrl bill " + b.bill);
    const key = b.session + "|" + b.bill;
    assert.ok(!seenBills.has(key), "duplicate bill " + key);
    seenBills.add(key);
    for (const k of Object.keys(b)) assert.ok(!forbidden.has(k), "forbidden bill field " + k);
    assert.ok(b.issues.length >= 1);
    for (const iss of b.issues) {
      assert.deepEqual(Object.keys(iss).sort(), ["issueKey", "rationale", "supportMeaning"]);
      assert.ok(CANONICAL_ISSUES.has(iss.issueKey), "non-canonical issueKey in ISSUE_MAP: " + iss.issueKey);
      assert.ok(/^(yea_supports|yea_opposes)$/.test(iss.supportMeaning));
      assert.ok(iss.rationale.length >= 20);
    }
  }
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(iaBills)));
  const bySession = {};
  for (const b of iaBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025R": 10, "2026R": 10 });
});

test("iaMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(iaBills.bills[0]);
  assert.equal(iaMod.iaMappingOk(sample), true);
  assert.equal(iaMod.iaMappingOk({ ...sample, sourceUrl: "https://example.com/SF418" }), false);
  assert.equal(iaMod.iaMappingOk({ ...sample, sourceUrl: "https://arkleg.state.ar.us/Bills/Detail?id=SB591&ddBienniumSession=2025%2F2025R" }), false);
  assert.equal(iaMod.iaMappingOk({ ...sample, bill: "SB 418" }), false);
  assert.equal(iaMod.iaMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(iaMod.iaMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  const votes = "https://www.legis.iowa.gov/legislation/findLegislation/floorVotes?action=result&calendarItemID=13896&useFile=true&chamberID=S";
  assert.equal(iaMod.iaVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(iaMod.iaVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(iaMod.iaVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("iaLopsided enforces strict 10% minority threshold", () => {
  assert.equal(iaMod.iaLopsided([91, 9, 0]), true);
  assert.equal(iaMod.iaLopsided([90, 10, 0]), false);
  assert.equal(iaMod.iaLopsided([27, 3, 0]), false);
  assert.equal(iaMod.iaLopsided([18, 17, 1]), false);
  assert.equal(iaMod.iaLopsided([35, 0, 0]), true);
  assert.equal(iaMod.iaLopsided([0, 0, 0]), true);
});

test("ia-legislature-audit.json verifies the 148 active profiled Iowa legislators, official Acts chapters, and allTalliesVerified", () => {
  assert.equal(iaAudit.state, "IA");
  assert.equal(iaAudit.allTalliesVerified, true);
  assert.deepEqual(iaAudit.unrecognizedNames, []);
  assert.deepEqual(iaAudit.ambiguousNames, []);
  assert.equal(iaAudit.counts.curatedBills, 20);
  assert.equal(iaAudit.counts.selectedRolls, 40);
  assert.equal(iaAudit.counts.countingRolls, 40);
  assert.equal(iaAudit.counts.senateRolls, 20);
  assert.equal(iaAudit.counts.houseRolls, 20);
  assert.equal(iaAudit.counts.lopsidedRollsSkipped, 0);
  assert.equal(iaAudit.counts.totalChamberVoteRows, 3000);
  assert.equal(iaAudit.counts.memberRowsStored, 3000);
  assert.equal(iaAudit.counts.matchedActiveVoteRows, 2915);
  assert.equal(iaAudit.counts.activeSenateRoster, 49);
  assert.equal(iaAudit.counts.matchedActiveSenators, 49);
  assert.equal(iaAudit.counts.activeHouseRoster, 99);
  assert.equal(iaAudit.counts.matchedActiveHouse, 99);
  assert.equal(iaAudit.counts.activeProfiledLegislators, 148);
  assert.equal(iaAudit.counts.matchedActiveProfiledLegislators, 148);
  const nonRoster = [...iaAudit.nonRosterVoters.senate, ...iaAudit.nonRosterVoters.house];
  const nonRosterRows = nonRoster.reduce((a, x) => a + x.votes, 0);
  assert.equal(iaAudit.counts.totalChamberVoteRows, iaAudit.counts.matchedActiveVoteRows + nonRosterRows + iaAudit.counts.vacantSeatRows);
  assert.ok(!nonRoster.some((x) => /^Grassley /.test(x.name)), "Speaker Grassley must not be logged as unprofiled");
  assert.deepEqual(iaAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(iaAudit.unmatchedActiveRoster.house, []);
  assert.equal(Object.keys(iaAudit.profiledLegislators).length, 148);
  assert.deepEqual(Object.keys(iaAudit.profiledLegislators).sort(), [...ACTIVE_IA_IDS].sort());
  assert.deepEqual([...iaAudit.nonRosterVoters.senate, ...iaAudit.nonRosterVoters.house].map((x) => x.name).sort(), ["Celsi (Senate)", "De Witt (Senate)", "Dunwell (House)", "Garrett (Senate)", "Scheetz (House)", "Sexton (House)"]);
  assert.equal(iaAudit.profiledLegislators.pat_grassley.rollCalls, 20);
  assert.equal(iaAudit.profiledLegislators.pat_grassley.yes, 20);
  assert.equal(iaAudit.actVerification.acts.length, 20);
  for (const a of iaAudit.actVerification.acts) {
    const b = iaBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.includes("; " + a.actsChapter + ")"), "Acts chapter mismatch " + a.bill);
    assert.equal(a.actsChapterPdfHeaderChecked, true);
    assert.equal(a.governorLetterApproved, true);
    assert.equal(a.itemVeto, null);
  }
  assert.equal(iaAudit.rollVerification.length, 40);
  assert.ok(iaAudit.rollVerification.every((r) => r.verified === true && r.lopsided === false));
  assert.ok(
    iaAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" ? r.memberRows === 50 : r.memberRows === 100) &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        VOTE_URL.test(r.votesUrl) &&
        r.votesUrl.includes("chamberID=" + r.chamber) &&
        /^(Senate|House) roll call \d+ \(Passed/.test(r.motion)
    )
  );
});

test("selected roll calls are each chamber's final binding passage vote and keep every named member row", () => {
  const find = (s, b, c) => iaVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, seq] of [
    ["2025R", "HF 856", "H", "2025-05-13", [59, 32, 9], 347],
    ["2025R", "SF 615", "S", "2025-05-13", [33, 13, 4], 271],
    ["2025R", "SF 167", "H", "2025-04-08", [60, 36, 4], 231],
    ["2026R", "SF 2201", "S", "2026-02-23", [27, 20, 3], 7],
    ["2026R", "SF 2218", "S", "2026-04-28", [37, 10, 3], 253],
    ["2026R", "SF 2218", "H", "2026-04-29", [71, 20, 9], 374],
    ["2026R", "SF 2422", "H", "2026-04-30", [60, 24, 16], 387],
    ["2026R", "SF 472", "S", "2025-03-10", [32, 15, 3], 28],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith("_seq" + seq), b + " " + r.vk);
  }
  assert.match(find("2026R", "SF 2218", "H").m, /conference committee report/);
  assert.equal(iaVotes.rolls.length, 40);
  assert.ok(iaVotes.rolls.every((r) => SESSIONS.has(r.s) && r.r === "Passed" && VOTE_URL.test(r.u) && r.u.includes("chamberID=" + r.c)));
  assert.equal(Object.keys(iaVotes.bills).length, 20);
  let stored = 0;
  for (const r of iaVotes.rolls) {
    const names = Object.keys(r.members);
    stored += names.length;
    assert.equal(names.length, r.c === "S" ? 50 : 100);
    const cnt = (c) => names.filter((n) => r.members[n] === c).length;
    assert.deepEqual([cnt("Y"), cnt("N"), cnt("A")], r.t, r.b + " " + r.c + " members tally");
    assert.ok(names.every((n) => ["Y", "N", "A"].includes(r.members[n])));
  }
  assert.equal(stored, 3000);
  // Federal-candidate crossover profiles are kept in members and, since the Dec 2026 link, matched into v.
  assert.ok(iaVotes.rolls.filter((r) => r.c === "S").every((r) => "Trone Garriott" in r.members));
  assert.ok(iaVotes.rolls.filter((r) => r.c === "H").every((r) => "Turek" in r.members && "James" in r.members));
  assert.deepEqual(iaAudit.candidateProfilesOnRollCalls.map((x) => x.id).sort(), ["josh_turek", "lindsay_james", "sarah_trone_garriott"]);
  for (const x of iaAudit.candidateProfilesOnRollCalls) {
    const [, , heldOffice, heldDistrict] = CROSSOVER_IA[x.id];
    assert.equal(x.linkedInV, true, x.id);
    assert.equal(x.heldOffice, heldOffice, x.id);
    assert.equal(x.heldDistrict, heldDistrict, x.id);
    const p = cmpSb.window.CMP_DATA[x.id];
    // After January 1, 2027 a crossover member whose legislative term ended is
    // still the same candidacy row, with the former legislative office recorded.
    const currentHeld = p.termEnd === "2026-12-31" ? "Former " + heldOffice : heldOffice;
    assert.equal(p.heldOffice, currentHeld, x.id);
    assert.equal(p.heldDistrict, heldDistrict, x.id);
    assert.equal(p.candidate, true, x.id + " display row stays the candidacy");
  }
});

test("iaCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active Iowa legislator", () => {
  const counting = iaMod.iaCountingRolls(iaVotes, iaBills);
  assert.equal(counting.size, 40);
  for (const [idx] of counting) {
    const r = iaVotes.rolls[idx];
    assert.equal(iaMod.iaLopsided(r.t), false);
    assert.ok(Object.values(r.v).every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_IA_IDS.has(pid), "non-active IA voter ID in roll: " + pid);
  }
  const voters = new Set(iaVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.equal(voters.size, 148);
  assert.deepEqual([...voters].sort(), [...ACTIVE_IA_IDS].sort());
  assert.equal(iaVotes.rolls.reduce((a, r) => a + Object.keys(r.v).length, 0), 2915);
  assert.ok(iaVotes.rolls.filter((r) => r.v.pat_grassley).every((r) => r.c === "H" && r.v.pat_grassley === r.members.Grassley));
  // Every matched row equals the member's own printed roll-call row, and departed members are never matched.
  for (const [id, [ch, printed]] of Object.entries(CROSSOVER_IA)) {
    const rolls = iaVotes.rolls.filter((r) => r.c === ch);
    assert.equal(rolls.length, 20);
    assert.ok(rolls.every((r) => r.v[id] === r.members[printed]), id);
    assert.ok(iaVotes.rolls.filter((r) => r.c !== ch).every((r) => !(id in r.v)), id);
  }
  for (const r of iaVotes.rolls) for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_IA_IDS.has(pid), pid);
});

test("iaStateRecordFrom builds accurate StateRecord for House Speaker Pat Grassley", () => {
  const rec = iaMod.iaStateRecordFrom(iaVotes, iaBills, "pat_grassley");
  assert.ok(rec && rec.total === 20, "expected House Speaker Pat Grassley to have 20 House Yes/No votes");
  assert.equal(rec.state, "IA");
  assert.equal(rec.stateName, "Iowa");
  assert.equal(rec.label, "State record (Iowa General Assembly)");
  assert.ok(rec.votes.every((v) => v.chamber === "house" && v.chamberLabel === "Iowa House"));
  assert.ok(rec.votes.every((v) => v.position === "yea"));
  assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)));
  assert.ok(rec.votes.every((v) => v.key.startsWith("IA-")));
  for (const [id, [ch]] of Object.entries(CROSSOVER_IA)) {
    const rec = iaMod.iaStateRecordFrom(iaVotes, iaBills, id);
    assert.ok(rec && rec.total > 0, id + " linked crossover has an Iowa State record");
    assert.ok(rec.votes.every((v) => v.chamber === (ch === "S" ? "senate" : "house")), id);
  }
  for (const id of ACTIVE_IA_IDS) assert.ok(iaMod.iaStateRecordFrom(iaVotes, iaBills, id), id + " has an Iowa State record");
  assert.equal(iaMod.iaStateRecordFrom(iaVotes, iaBills, "chris_welch"), null);
});

test("iaAttachStateRecordFrom builds full StateVotesPage for the Iowa Speaker and leaves non-IA untouched", () => {
  const page = iaMod.iaAttachStateRecordFrom(iaVotes, iaBills, null, "pat_grassley", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "IA");
  assert.equal(page.items[0].chamberLabel, "Iowa House");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(iaMod.iaAttachStateRecordFrom(iaVotes, iaBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
});

test("voting-record function wires the Iowa State record outside the newest state", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ iaAttachStateRecord \} from "\.\.\/lib\/ia-legislature-votes\.js";/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  const attaches = calls.filter((c) => c !== "wyStateVotesPage");
  assert.equal(attaches.filter((c) => c === "iaAttachStateRecord").length, 1);
  const ii = attaches.indexOf("iaAttachStateRecord");
  assert.equal(attaches[ii + 1], "ctAttachStateRecord", "Iowa wraps Connecticut directly: " + attaches[ii + 1]);
});

console.log("\nPassed " + pass + "/" + pass + " Iowa General Assembly voting record tests.");
