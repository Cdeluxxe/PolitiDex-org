#!/usr/bin/env node
// Sequential test suite for State 43: Kentucky General Assembly voting record
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const kyBills = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-kentucky-bills.json"), "utf8"));
const kyVotes = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ky-legislature-votes.json"), "utf8"));
const kyAudit = JSON.parse(fs.readFileSync(path.join(ROOT, "db/ky-legislature-audit.json"), "utf8"));

const imapSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "issue-map.js"), "utf8"), imapSb);
const CANONICAL_ISSUES = new Set(Object.keys(imapSb.window.ISSUE_MAP || {}));

const cmpSb = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), cmpSb);
const activeKy = Object.entries(cmpSb.window.CMP_DATA || {}).filter(
  ([id, v]) =>
    v &&
    v.state === "Kentucky" &&
    !v.former &&
    v.status !== "former" &&
    /^(Kentucky State Senator|Kentucky State Representative|State Senate President|State House Speaker)$/i.test(v.office || "")
);
const ACTIVE_KY_IDS = new Set(activeKy.map(([id]) => id));

// Jan. 1, 2027 changeover. These records are the 2025-2026 session, so the roster
// they are checked against is the membership of that session, not the members seated
// on January 1, 2027. Rebuild it from the current roster: drop members whose term began
// 2027-01-01 and who cast no vote in these records (newly elected members), keep those
// who did (sitting legislators who moved seats), and add back the legislators whose
// terms ended 2026-12-31 and whose rows now read "Former ...".
{
  const sessionText = fs.readFileSync(path.join(ROOT, "db/ky-legislature-votes.json"), "utf8") + fs.readFileSync(path.join(ROOT, "db/ky-legislature-audit.json"), "utf8");
  const inSession = (id) => sessionText.includes(JSON.stringify(id));
  const newlyElected = (id) => cmpSb.window.CMP_DATA[id].termStart === "2027-01-01" && !inSession(id);
  for (const id of [...ACTIVE_KY_IDS]) if (newlyElected(id)) ACTIVE_KY_IDS.delete(id);
  for (const [id, v] of Object.entries(cmpSb.window.CMP_DATA || {})) {
    if (v && v.state === "Kentucky" && v.termEnd === "2026-12-31" && /^Former (Kentucky State Senator|Kentucky State Representative|State Senate President|State House Speaker)$/i.test(v.office || "")) ACTIVE_KY_IDS.add(id);
  }
}
// Full sitting Kentucky General Assembly roster: 38 Senate + 100 House.
const PROFILED = [...ACTIVE_KY_IDS].sort();
const ROLL_KEY_OF = {"howell_ky": "S:Howell", "carroll_ky": "S:Carroll", "richardson_ky": "S:Richardson", "mills_ky": "S:Mills", "steve_meredith_ky": "S:Meredith", "tichenor_ky": "S:Tichenor", "reed_ky": "S:Reed", "boswell_ky": "S:Boswell", "givens_ky": "S:Givens", "deneen_ky": "S:Deneen", "rawlings_ky": "S:Rawlings", "bledsoe_ky": "S:Mays Bledsoe", "reggie_thomas_ky": "S:Thomas", "higdon_ky": "S:Higdon", "girdler_ky": "S:Girdler", "max_wise": "S:Wise", "nunn_ky": "S:Nunn", "webb_ky": "S:Webb", "armstrong_ky": "S:ChambersArmstrong", "gex_williams_ky": "S:Williams", "storm_ky": "S:Storm", "douglas_ky": "S:Douglas", "mcdaniel_ky": "S:McDaniel", "frommeyer_ky": "S:Funke Frommeyer", "robert_stivers": "S:Stivers", "berg_ky": "S:Berg", "west_ky": "S:West", "elkins_ky": "S:Elkins", "madon_ky": "S:Madon", "brandon_smith_ky": "S:Smith", "wheeler_ky": "S:Wheeler", "mike_wilson_ky": "S:Wilson", "gerald_neal": "S:Neal", "carpenter_ky": "S:Carpenter", "herron_ky": "S:Herron", "adams_ky": "S:Raque Adams", "clemons_ky": "S:Clemons", "mike_nemes_ky": "S:Nemes", "rudy_ky": "H:Rudy", "holloway_ky": "H:Holloway", "bridges_ky": "H:Bridges", "wade_williams_ky": "H:Williams", "imes_ky": "H:Imes", "freeland_ky": "H:Freeland", "miles_ky": "H:Miles", "walker_thomas_ky": "H:Thomas", "dossett_ky": "H:Dossett", "calloway_ky": "H:Calloway", "payne_ky": "H:Payne", "gooch_ky": "H:Gooch", "johnson_ky": "H:Johnson", "scott_lewis_ky": "H:Lewis S", "raymer_ky": "H:Raymer", "petrie_ky": "H:Petrie", "duvall_ky": "H:Duvall", "heavrin_ky": "H:Heavrin", "michael_meredith_ky": "H:Meredith", "jackson_ky": "H:Jackson", "neighbors_ky": "H:Neighbors", "mcpherson_ky": "H:McPherson", "riley_ky": "H:Riley", "bivens_ky": "H:Bivens", "bratcher_ky": "H:Bratcher S.", "griffee_ky": "H:Griffee", "tate_ky": "H:Tate", "bauman_ky": "H:Bauman", "chris_lewis_ky": "H:Lewis C", "grossberg_ky": "H:Grossberg", "witten_ky": "H:Witten", "bojanowski_ky": "H:Bojanowski", "jason_nemes_ky": "H:Nemes", "stalker_ky": "H:Stalker", "willner_ky": "H:Willner", "hodgson_ky": "H:Hodgson", "callaway_ky": "H:Callaway", "roarx_ky": "H:Roarx", "lockett_ky": "H:Lockett", "kulkarni_ky": "H:Kulkarni", "marzian_ky": "H:Marzian", "watkins_ky": "H:Watkins", "stevenson_ky": "H:Stevenson P", "chesterburton_ky": "H:Chester-Burton", "moore_ky": "H:Moore", "gentry_ky": "H:Gentry", "rabourn_ky": "H:Rabourn", "fleming_ky": "H:Fleming", "huff_ky": "H:Huff T", "massaroni_ky": "H:Massaroni", "pollock_ky": "H:Pollock", "upchurch_ky": "H:Upchurch", "tipton_ky": "H:Tipton", "elliott_ky": "H:Elliott", "king_ky": "H:King", "fister_ky": "H:Fister", "hancock_ky": "H:Hancock", "decker_ky": "H:Decker", "osborne_ky": "H:Osborne", "proctor_ky": "H:Proctor", "maddox_ky": "H:Maddox", "hampton_ky": "H:Hampton", "banta_ky": "H:Banta", "moser_ky": "H:Moser", "dietz_ky": "H:Dietz", "roberts_ky": "H:Roberts", "lehman_ky": "H:Lehman", "clines_ky": "H:Clines", "doan_ky": "H:Doan", "william_lawrence_ky": "H:Lawrence", "bray_ky": "H:Bray", "koch_ky": "H:Koch", "dotson_ky": "H:Dotson", "hale_ky": "H:Hale", "burke_ky": "H:Burke", "donworth_ky": "H:Donworth", "brown_ky": "H:Brown", "hart_ky": "H:Hart", "aull_ky": "H:Aull", "meade_ky": "H:Meade", "gordon_ky": "H:Gordon", "nick_wilson_ky": "H:Wilson", "branscum_ky": "H:Branscum", "fugate_ky": "H:Fugate", "baker_ky": "H:Baker", "tom_smith_ky": "H:Smith", "bowling_ky": "H:Bowling", "grossl_ky": "H:Grossl", "truett_ky": "H:Truett", "derek_lewis_ky": "H:Lewis D", "wesley_ky": "H:Wesley", "blanton_ky": "H:Blanton", "camuel_ky": "H:Camuel", "whitaker_ky": "H:Whitaker", "laferty_ky": "H:Tackett Laferty", "flannery_ky": "H:Flannery", "mccool_ky": "H:McCool", "thompson_ky": "H:Thompson", "white_ky": "H:White", "sharp_ky": "H:Sharp"};
const ORIGINAL_PROFILED = ["gerald_neal", "max_wise", "robert_stivers"];
const BILL_URL = /^https:\/\/apps\.legislature\.ky\.gov\/record\/2[56]rs\/[hs]b\d+\.html$/;
const VOTE_URL = /^https:\/\/apps\.legislature\.ky\.gov\/record\/2[56]rs\/[hs]b\d+\/vote_history\.pdf$/;
const ACTS_URL = /^https:\/\/apps\.legislature\.ky\.gov\/law\/acts\/2[56]RS\/documents\/\d{4}\.pdf$/;
const SESSIONS = new Set(["2025", "2026"]);
const SESSION_LABEL = "2025 Regular Session and 2026 Regular Session";

const tmpOut = path.join(os.tmpdir(), "ky-legislature-votes-test-" + process.pid + ".mjs");
buildSync({
  entryPoints: [path.join(ROOT, "netlify/lib/ky-legislature-votes.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: tmpOut,
});
const kyMod = await import(pathToFileURL(tmpOut).href);
fs.rmSync(tmpOut, { force: true });

let pass = 0;
function test(name, fn) {
  fn();
  pass++;
  console.log("  ✓ " + name);
}

console.log("Testing Kentucky General Assembly voting record (State 43)...");

test("vr-kentucky-bills.json has 20 curated enacted 2025-2026 Kentucky Acts with zero bill weights and canonical issue keys", () => {
  assert.equal(kyBills.state, "KY");
  assert.equal(kyBills.stateName, "Kentucky");
  assert.equal(kyBills.legislature, "Kentucky General Assembly");
  assert.equal(kyBills.session, SESSION_LABEL);
  assert.equal(kyBills.bills.length, 20);
  assert.equal(ACTIVE_KY_IDS.size, 138);
  assert.ok(ORIGINAL_PROFILED.every((id) => ACTIVE_KY_IDS.has(id)), "the 3 originally profiled Kentucky senators stay on the roster");
  assert.deepEqual([...ACTIVE_KY_IDS].sort(), PROFILED);

  const forbidden = new Set(["weight", "weightLevel", "isPrimary", "primary"]);
  const seenBills = new Set();
  for (const b of kyBills.bills) {
    assert.ok(kyMod.kyMappingOk(b), "kyMappingOk failed for " + b.session + " " + b.bill);
    assert.match(b.bill, /^[HS]B \d+$/);
    assert.ok(SESSIONS.has(b.session), "bad session " + b.session);
    assert.equal(b.year, Number(b.session));
    assert.equal(b.billNumber, Number(b.bill.split(" ")[1]));
    assert.match(b.outcome, new RegExp("^Enacted \\((signed by Governor|Governor's veto overridden by the General Assembly|became law without Governor's signature) [A-Z][a-z]+ \\d{1,2}, " + b.year + "; " + b.year + " Acts Chapter \\d+\\)$"));
    assert.match(b.sourceUrl, BILL_URL);
    assert.ok(b.sourceUrl.endsWith("/" + b.session.slice(2) + "rs/" + b.bill.replace(" ", "").toLowerCase() + ".html"), "sourceUrl bill " + b.bill);
    assert.match(b.officialTitle, /^AN ACT /);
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
  assert.ok(!/"(weight|weightLevel|isPrimary)"\s*:/.test(JSON.stringify(kyBills)));
  const bySession = {};
  for (const b of kyBills.bills) bySession[b.session] = (bySession[b.session] || 0) + 1;
  assert.deepEqual(bySession, { "2025": 10, "2026": 10 });
  assert.equal(kyBills.bills.filter((b) => /veto overridden/.test(b.outcome)).length, 14);
  assert.equal(kyBills.bills.filter((b) => /became law without/.test(b.outcome)).length, 5);
  assert.equal(kyBills.bills.filter((b) => /signed by Governor/.test(b.outcome)).length, 1);
  // HB 424 (2025, public university faculty employment) has no accurate canonical issue key, so it is not curated.
  assert.ok(!kyBills.bills.some((b) => b.session === "2025" && b.bill === "HB 424"));
  assert.ok(kyBills.bills.some((b) => b.session === "2025" && b.bill === "HB 137"));
});

test("kyMappingOk rejects non-official URLs, other-style refs and extra issue fields (including weights)", () => {
  const sample = structuredClone(kyBills.bills[0]);
  assert.equal(kyMod.kyMappingOk(sample), true);
  assert.equal(kyMod.kyMappingOk({ ...sample, sourceUrl: "https://example.com/hb4" }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, sourceUrl: "https://www.kslegislature.gov/b2025_26/bills/SB63/" }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, sourceUrl: "https://apps.legislature.ky.gov/record/24rs/hb4.html" }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, bill: "HF 4" }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, issues: [{ ...sample.issues[0], weight: 2 }] }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, issues: [{ ...sample.issues[0], isPrimary: true }] }), false);
  assert.equal(kyMod.kyMappingOk({ ...sample, issues: [] }), false);
  const votes = "https://apps.legislature.ky.gov/record/26rs/hb1/vote_history.pdf";
  assert.equal(kyMod.kyVotesUrl(votes, sample.sourceUrl), votes);
  assert.equal(kyMod.kyVotesUrl(sample.sourceUrl, "x"), sample.sourceUrl);
  assert.equal(kyMod.kyVotesUrl("https://example.com/vote", sample.sourceUrl), sample.sourceUrl);
});

test("kyLopsided enforces strict 10% minority threshold", () => {
  assert.equal(kyMod.kyLopsided([91, 9, 0]), true);
  assert.equal(kyMod.kyLopsided([90, 10, 0]), false);
  assert.equal(kyMod.kyLopsided([27, 3, 0]), false);
  assert.equal(kyMod.kyLopsided([18, 17, 1]), false);
  assert.equal(kyMod.kyLopsided([35, 0, 0]), true);
  assert.equal(kyMod.kyLopsided([0, 0, 0]), true);
});

test("ky-legislature-audit.json verifies the 138 active profiled Kentucky legislators, official Acts chapters, enactment notes, and allTalliesVerified", () => {
  assert.equal(kyAudit.state, "KY");
  assert.equal(kyAudit.allTalliesVerified, true);
  assert.deepEqual(kyAudit.unrecognizedNames, []);
  assert.deepEqual(kyAudit.ambiguousNames, []);
  const c = kyAudit.counts;
  assert.equal(c.curatedBills, 20);
  assert.equal(c.enactedByGovernorSignature, 1);
  assert.equal(c.enactedByVetoOverride, 14);
  assert.equal(c.enactedWithoutGovernorSignature, 5);
  assert.equal(c.selectedRolls, 40);
  assert.equal(c.countingRolls, 40);
  assert.equal(c.senateRolls, 20);
  assert.equal(c.houseRolls, 20);
  assert.equal(c.lopsidedRollsSkipped, 0);
  assert.equal(c.totalChamberVoteRows, 2760);
  assert.equal(c.memberRowsStored, 2760);
  assert.equal(c.matchedActiveVoteRows, 2750);
  assert.equal(c.activeSenateRoster, 38);
  assert.equal(c.matchedActiveSenators, 38);
  assert.equal(c.activeHouseRoster, 100);
  assert.equal(c.matchedActiveHouse, 100);
  assert.equal(c.activeProfiledLegislators, 138);
  assert.equal(c.matchedActiveProfiledLegislators, 138);
  const nonRoster = [...kyAudit.nonRosterVoters.senate, ...kyAudit.nonRosterVoters.house];
  const nonRosterRows = nonRoster.reduce((a, x) => a + x.votes, 0);
  assert.equal(c.totalChamberVoteRows, c.matchedActiveVoteRows + nonRosterRows);
  assert.deepEqual(nonRoster.map((x) => x.memberKey), ["S:Yates"], "only former SD 37 Senator Yates (2025 rolls) is left unmatched");
  assert.deepEqual(kyAudit.unmatchedActiveRoster.senate, []);
  assert.deepEqual(kyAudit.unmatchedActiveRoster.house, []);
  assert.deepEqual(Object.keys(kyAudit.profiledLegislators).sort(), PROFILED);
  assert.equal(kyAudit.profiledLegislators.robert_stivers.rollCalls, 20);
  assert.equal(kyAudit.profiledLegislators.robert_stivers.yes, 19);
  assert.equal(kyAudit.profiledLegislators.robert_stivers.notVoting, 1);
  assert.equal(kyAudit.profiledLegislators.max_wise.yes, 20);
  assert.equal(kyAudit.profiledLegislators.gerald_neal.no, 20);
  assert.equal(kyAudit.actVerification.acts.length, 20);
  for (const a of kyAudit.actVerification.acts) {
    const b = kyBills.bills.find((x) => x.bill === a.bill && x.session === a.session);
    assert.ok(b && b.outcome.includes("; " + a.actsChapter + ")"), "Acts chapter mismatch " + a.bill);
    assert.equal(a.actsHeaderChecked, true);
    assert.match(a.actsChapterUrl, ACTS_URL);
    assert.ok(a.actsChapterUrl.includes("/" + a.session.slice(2) + "RS/"));
    assert.ok(a.lastAction.includes("Acts Ch. " + a.actsChapter.split("Chapter ")[1] + ")"));
    if (/veto overridden/.test(b.outcome)) {
      assert.equal(a.enactment, "Governor's veto overridden");
      assert.match(a.actsEnactmentNote, /^Veto Overridden /);
      assert.equal(a.overrideDatesInHistory.length, 2);
      assert.ok(a.vetoedByGovernor && a.governorVetoMessageUrl && a.governorVetoMessageUrl.endsWith("/veto.pdf"));
    } else if (/without/.test(b.outcome)) {
      assert.equal(a.enactment, "Became law without Governor's signature");
      assert.match(a.actsEnactmentNote, /^Became law without Governor's signature /);
    } else {
      assert.equal(a.enactment, "Signed by Governor");
      assert.ok(b.outcome.includes("signed by Governor " + a.actsEnactmentNote.replace("Signed by Governor ", "").replace(/\.$/, "") + ";"));
    }
  }
  assert.equal(kyAudit.rollVerification.length, 40);
  assert.ok(kyAudit.rollVerification.every((r) => r.verified === true && r.lopsided === false && r.historyTallyChecked === true));
  assert.ok(
    kyAudit.rollVerification.every(
      (r) =>
        r.officialTally[0] === r.recomputedTally[0] &&
        r.officialTally[1] === r.recomputedTally[1] &&
        r.officialTally[2] === r.recomputedTally[2] &&
        r.memberRows === r.officialTally[0] + r.officialTally[1] + r.officialTally[2] &&
        (r.chamber === "S" ? r.memberRows === 38 : r.memberRows === 100) &&
        Math.min(r.officialTally[0], r.officialTally[1]) / (r.officialTally[0] + r.officialTally[1]) >= 0.1 &&
        VOTE_URL.test(r.votesUrl) &&
        r.votesUrl.includes("/" + r.session.slice(2) + "rs/" + r.bill.replace(" ", "").toLowerCase() + "/") &&
        /^(Senate|House) roll call #\d+ \((Veto override|.+)\)$/.test(r.motion) &&
        (r.kind !== "override" || r.officialTally[0] >= (r.chamber === "S" ? 20 : 51))
    )
  );
});

test("selected roll calls are each chamber's final binding enactment vote and keep every member row in members", () => {
  const find = (s, b, c) => kyVotes.rolls.find((r) => r.s === s && r.b === b && r.c === c);
  for (const [s, b, c, d, t, rc, override] of [
    ["2025", "HB 4", "S", "2025-03-27", [32, 6, 0], 3664, true],
    ["2025", "HB 4", "H", "2025-03-27", [79, 19, 2], 330, true],
    ["2025", "HB 137", "S", "2025-03-12", [31, 6, 1], 3491, false],
    ["2025", "HB 137", "H", "2025-02-19", [73, 16, 11], 32, false],
    ["2025", "HB 45", "S", "2025-03-11", [29, 6, 3], 3467, false],
    ["2025", "SB 2", "H", "2025-03-14", [73, 12, 15], 309, false],
    ["2026", "HB 1", "H", "2026-03-16", [77, 14, 9], 255, true],
    ["2026", "HB 1", "S", "2026-03-17", [31, 5, 2], 3943, true],
    ["2026", "SB 199", "S", "2026-03-31", [24, 12, 2], 4084, true],
    ["2026", "SB 199", "H", "2026-04-01", [56, 32, 12], 409, true],
    ["2026", "SB 8", "S", "2026-04-01", [32, 5, 1], 4142, false],
  ]) {
    const r = find(s, b, c);
    assert.ok(r, s + " " + b + " " + c);
    assert.equal(r.d, d, b);
    assert.deepEqual(r.t, t, b);
    assert.ok(r.vk.endsWith((c === "S" ? "_rsn" : "_rcs") + rc), b + " " + r.vk);
    assert.equal(r.r, override ? "Veto override prevailed" : "Passed", b);
  }
  assert.equal(kyVotes.rolls.length, 40);
  assert.ok(kyVotes.rolls.every((r) => SESSIONS.has(r.s) && VOTE_URL.test(r.u)));
  assert.equal(Object.keys(kyVotes.bills).length, 20);
  let stored = 0;
  for (const r of kyVotes.rolls) {
    const keys = Object.keys(r.members);
    stored += keys.length;
    assert.equal(keys.length, r.c === "S" ? 38 : 100);
    const cnt = (c) => keys.filter((n) => r.members[n] === c).length;
    assert.deepEqual([cnt("Y"), cnt("N"), cnt("A")], r.t, r.b + " " + r.c + " members tally");
    assert.ok(keys.every((n) => ["Y", "N", "A"].includes(r.members[n])));
    assert.ok(keys.every((n) => n.startsWith(r.c + ":") && kyVotes.memberNames[n]), "member key without printed name");
    for (const [pid, code] of Object.entries(r.v)) {
      assert.ok(ACTIVE_KY_IDS.has(pid), "non-active KY voter ID in roll: " + pid);
      const key = ROLL_KEY_OF[pid];
      assert.ok(key && key.startsWith(r.c + ":"), pid + " matched in the wrong chamber " + r.c);
      assert.equal(r.members[key], code, pid + " v matches members");
    }
  }
  assert.equal(stored, 2760);
  // Printed-name variants of the same House member are normalized to one key.
  assert.equal(kyVotes.memberNames["H:Lewis C"], "Lewis / Lewis C");
  assert.ok(kyVotes.rolls.every((r) => r.c !== "H" || (!("H:Lewis" in r.members) && "H:Lewis C" in r.members)));
  // Profiled senators' rows are stored in members for all 20 Senate roll calls.
  for (const n of ["Stivers", "Wise", "Neal"]) assert.ok(kyVotes.rolls.filter((r) => r.c === "S").every((r) => "S:" + n in r.members));
});

test("kyCountingRolls returns all 40 counting floor roll calls, all contested, and every voter ID is an active Kentucky legislator", () => {
  const counting = kyMod.kyCountingRolls(kyVotes, kyBills);
  assert.equal(counting.size, 40);
  for (const [idx] of counting) {
    const r = kyVotes.rolls[idx];
    assert.equal(kyMod.kyLopsided(r.t), false);
    assert.ok(Object.values(r.v).every((c) => c === "Y" || c === "N" || c === "A"));
    for (const pid of Object.keys(r.v)) assert.ok(ACTIVE_KY_IDS.has(pid), "non-active KY voter ID in roll: " + pid);
  }
  const voters = new Set(kyVotes.rolls.flatMap((r) => Object.keys(r.v)));
  assert.deepEqual([...voters].sort(), PROFILED);
  assert.equal(kyVotes.rolls.reduce((a, r) => a + Object.keys(r.v).length, 0), 2750);
});

test("kyStateRecordFrom builds accurate State records for the profiled Kentucky legislators and nothing for others", () => {
  for (const [pid, total] of [["robert_stivers", 19], ["max_wise", 20], ["gerald_neal", 20]]) {
    const rec = kyMod.kyStateRecordFrom(kyVotes, kyBills, pid);
    assert.ok(rec && rec.total === total, pid + " expected " + total + " Yes/No votes, got " + (rec && rec.total));
    assert.equal(rec.state, "KY");
    assert.equal(rec.stateName, "Kentucky");
    assert.equal(rec.label, "State record (Kentucky General Assembly)");
    assert.ok(rec.votes.every((v) => v.chamber === "senate" && v.chamberLabel === "Kentucky Senate"));
    assert.ok(rec.votes.every((v) => VOTE_URL.test(v.sourceUrl) && BILL_URL.test(v.digestUrl)));
    assert.ok(rec.votes.every((v) => v.key.startsWith("KY-")));
    assert.ok(rec.votes.every((v) => v.issues.length >= 1 && v.issues.every((i) => CANONICAL_ISSUES.has(i.issueKey))));
  }
  assert.ok(kyMod.kyStateRecordFrom(kyVotes, kyBills, "robert_stivers").votes.every((v) => v.position === "yea"));
  assert.ok(kyMod.kyStateRecordFrom(kyVotes, kyBills, "gerald_neal").votes.every((v) => v.position === "nay"));
  assert.equal(kyMod.kyStateRecordFrom(kyVotes, kyBills, "andy_beshear"), null);
  assert.equal(kyMod.kyStateRecordFrom(kyVotes, kyBills, "ty_masterson"), null);
  assert.equal(kyMod.kyStateRecordFrom(kyVotes, kyBills, "chris_welch"), null);
});

test("every active profiled Kentucky legislator has a State record, and every v entry is that member's stored chamber row", () => {
  const rm = {"S": {"Howell": "howell_ky", "Carroll": "carroll_ky", "Richardson": "richardson_ky", "Mills": "mills_ky", "Meredith": "steve_meredith_ky", "Tichenor": "tichenor_ky", "Reed": "reed_ky", "Boswell": "boswell_ky", "Givens": "givens_ky", "Deneen": "deneen_ky", "Rawlings": "rawlings_ky", "Mays Bledsoe": "bledsoe_ky", "Thomas": "reggie_thomas_ky", "Higdon": "higdon_ky", "Girdler": "girdler_ky", "Wise": "max_wise", "Nunn": "nunn_ky", "Webb": "webb_ky", "ChambersArmstrong": "armstrong_ky", "Williams": "gex_williams_ky", "Storm": "storm_ky", "Douglas": "douglas_ky", "McDaniel": "mcdaniel_ky", "Funke Frommeyer": "frommeyer_ky", "Stivers": "robert_stivers", "Berg": "berg_ky", "West": "west_ky", "Elkins": "elkins_ky", "Madon": "madon_ky", "Smith": "brandon_smith_ky", "Wheeler": "wheeler_ky", "Wilson": "mike_wilson_ky", "Neal": "gerald_neal", "Carpenter": "carpenter_ky", "Herron": "herron_ky", "Raque Adams": "adams_ky", "Clemons": "clemons_ky", "Nemes": "mike_nemes_ky"}, "H": {"Rudy": "rudy_ky", "Holloway": "holloway_ky", "Bridges": "bridges_ky", "Williams": "wade_williams_ky", "Imes": "imes_ky", "Freeland": "freeland_ky", "Miles": "miles_ky", "Thomas": "walker_thomas_ky", "Dossett": "dossett_ky", "Calloway": "calloway_ky", "Payne": "payne_ky", "Gooch": "gooch_ky", "Johnson": "johnson_ky", "Lewis S": "scott_lewis_ky", "Raymer": "raymer_ky", "Petrie": "petrie_ky", "Duvall": "duvall_ky", "Heavrin": "heavrin_ky", "Meredith": "michael_meredith_ky", "Jackson": "jackson_ky", "Neighbors": "neighbors_ky", "McPherson": "mcpherson_ky", "Riley": "riley_ky", "Bivens": "bivens_ky", "Bratcher S.": "bratcher_ky", "Griffee": "griffee_ky", "Tate": "tate_ky", "Bauman": "bauman_ky", "Lewis C": "chris_lewis_ky", "Grossberg": "grossberg_ky", "Witten": "witten_ky", "Bojanowski": "bojanowski_ky", "Nemes": "jason_nemes_ky", "Stalker": "stalker_ky", "Willner": "willner_ky", "Hodgson": "hodgson_ky", "Callaway": "callaway_ky", "Roarx": "roarx_ky", "Lockett": "lockett_ky", "Kulkarni": "kulkarni_ky", "Marzian": "marzian_ky", "Watkins": "watkins_ky", "Stevenson P": "stevenson_ky", "Chester-Burton": "chesterburton_ky", "Moore": "moore_ky", "Gentry": "gentry_ky", "Rabourn": "rabourn_ky", "Fleming": "fleming_ky", "Huff T": "huff_ky", "Massaroni": "massaroni_ky", "Pollock": "pollock_ky", "Upchurch": "upchurch_ky", "Tipton": "tipton_ky", "Elliott": "elliott_ky", "King": "king_ky", "Fister": "fister_ky", "Hancock": "hancock_ky", "Decker": "decker_ky", "Osborne": "osborne_ky", "Proctor": "proctor_ky", "Maddox": "maddox_ky", "Hampton": "hampton_ky", "Banta": "banta_ky", "Moser": "moser_ky", "Dietz": "dietz_ky", "Roberts": "roberts_ky", "Lehman": "lehman_ky", "Clines": "clines_ky", "Doan": "doan_ky", "Lawrence": "william_lawrence_ky", "Bray": "bray_ky", "Koch": "koch_ky", "Dotson": "dotson_ky", "Hale": "hale_ky", "Burke": "burke_ky", "Donworth": "donworth_ky", "Brown": "brown_ky", "Hart": "hart_ky", "Aull": "aull_ky", "Meade": "meade_ky", "Gordon": "gordon_ky", "Wilson": "nick_wilson_ky", "Branscum": "branscum_ky", "Fugate": "fugate_ky", "Baker": "baker_ky", "Smith": "tom_smith_ky", "Bowling": "bowling_ky", "Grossl": "grossl_ky", "Truett": "truett_ky", "Lewis D": "derek_lewis_ky", "Wesley": "wesley_ky", "Blanton": "blanton_ky", "Camuel": "camuel_ky", "Whitaker": "whitaker_ky", "Tackett Laferty": "laferty_ky", "Flannery": "flannery_ky", "McCool": "mccool_ky", "Thompson": "thompson_ky", "White": "white_ky", "Sharp": "sharp_ky"}};
  const keyOf = {};
  for (const ch of ["S", "H"]) for (const [n, id] of Object.entries(rm[ch])) keyOf[id] = ch + ":" + n;
  assert.equal(Object.keys(keyOf).length, 138);
  for (const id of PROFILED) {
    const rec = kyMod.kyStateRecordFrom(kyVotes, kyBills, id);
    const rows = kyVotes.rolls.filter((r) => Object.prototype.hasOwnProperty.call(r.v, id));
    const yn = rows.filter((r) => r.v[id] === "Y" || r.v[id] === "N").length;
    assert.ok(rows.length > 0, id + " has no matched rows");
    if (yn > 0) assert.ok(rec && rec.total === yn, id + " expected " + yn + " Yes/No votes, got " + (rec && rec.total));
    for (const r of rows) assert.equal(r.v[id], r.members[keyOf[id]], id + " vote differs from stored member row " + r.vk);
  }
  assert.equal(kyVotes.rolls.filter((r) => r.v.clemons_ky).length, 10);
  assert.equal(kyVotes.rolls.filter((r) => r.c === "H" && r.v.chris_lewis_ky).length, 20);
});

test("kyAttachStateRecordFrom builds full StateVotesPage for Kentucky senators and leaves non-KY untouched", () => {
  const page = kyMod.kyAttachStateRecordFrom(kyVotes, kyBills, null, "max_wise", { page: 1, pageSize: 20 });
  assert.ok(page && page.stateRecord);
  assert.equal(page.kind, "state-legislature-votes");
  assert.equal(page.total, page.stateRecord.total);
  assert.equal(page.items.length, Math.min(20, page.total));
  assert.equal(page.items[0].state, "KY");
  assert.equal(page.items[0].chamberLabel, "Kentucky Senate");
  assert.equal(page.items[0].counted, true);
  assert.ok(page.items[0].countsToward.length >= 1);

  const untouched = { kind: "other", total: 0, items: [] };
  assert.strictEqual(kyMod.kyAttachStateRecordFrom(kyVotes, kyBills, untouched, "chris_welch", { page: 1, pageSize: 20 }), untouched);
  assert.strictEqual(kyMod.kyAttachStateRecordFrom(kyVotes, kyBills, untouched, "ty_masterson", { page: 1, pageSize: 20 }), untouched);
  assert.equal(kyMod.kyAttachStateRecordFrom(kyVotes, kyBills, null, "andy_beshear", { page: 1, pageSize: 20 }), null);
});

test("voting-record function wires the Kentucky State record directly outside Kansas", () => {
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
  assert.match(fn, /import \{ kyAttachStateRecord \} from "\.\.\/lib\/ky-legislature-votes\.js";/);
  assert.match(fn, /kyAttachStateRecord\(\s*(\/\/[^\n]*\n\s*)*ksAttachStateRecord\(/);
  const start = fn.indexOf("wyStateVotesPage(", fn.indexOf("async function getMemberStateVotes"));
  const end = fn.indexOf("return new Response", start);
  const seg = fn.slice(start, end).replace(/\/\/[^\n]*/g, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  let depth = 0;
  for (const ch of seg) { if (ch === "(") depth++; else if (ch === ")") depth--; assert.ok(depth >= 0); }
  assert.equal(depth, 0, "state-votes chain parentheses are balanced");
  assert.match(seg.trim(), /politicianId, params\);$/);
  const calls = [...seg.matchAll(/(\w+AttachStateRecord|\w+StateVotesPage)\(/g)].map((m) => m[1]);
  const attaches = calls.filter((c) => c !== "wyStateVotesPage");
  const ki = attaches.indexOf("kyAttachStateRecord");
  assert.ok(ki >= 0, "kyAttachStateRecord is in the state-votes chain");
  assert.equal(attaches.filter((c) => c === "kyAttachStateRecord").length, 1);
  assert.equal(attaches[ki + 1], "ksAttachStateRecord", "Kentucky wraps Kansas directly: " + attaches[ki + 1]);
});

console.log("\nPassed " + pass + "/" + pass + " Kentucky General Assembly voting record tests.");
