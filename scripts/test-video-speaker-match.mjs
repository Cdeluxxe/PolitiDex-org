#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-video-speaker-match.mjs — floor / hearing speaker matching
//
// The raw-ingest speech path used to keep every "Mr. SURNAME." turn. Shared
// surnames (Thompson, Wilson, Garcia, Joyce, Carter) and witnesses (Cody
// Harris) were credited to the wrong politician. These fixtures follow the
// Congressional Record and GPO hearing layouts.
//
//   node scripts/test-video-speaker-match.mjs
// ═══════════════════════════════════════════════════════════════════════════
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vs = await import(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-video.mjs")).href);

let pass = 0; const fails = [];
async function t(name, fn) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e).split("\n").join("\n     ")}`); }
}

const who = (pid) => vs.speakerIdentity({ pid });
const turns = (html, pid, kind) => vs.ownSpeakingTurns(html, who(pid), { kind });
const detailed = (html, pid, kind) => vs.ownSpeakingTurnsDetailed(html, who(pid), { kind });
const has = (html, pid, kind, snippet) => turns(html, pid, kind).some((x) => x.includes(snippet));
const floor = (body) => `<html><body><pre>\n${body}\n</pre></body></html>`;
// Record / hearing speaker labels need at least two leading spaces and "Name. ".
const line = (label, text) => `  ${label}. ${text}`;

console.log("video speaker matcher (surname + state / hearing roster)");

await t("parseSpeakerLabel reads a state-qualified Record label", () => {
  assert.deepEqual(vs.parseSpeakerLabel("Mr. THOMPSON of Pennsylvania"), { title: "Mr", surname: "thompson", state: "pennsylvania" });
  assert.deepEqual(vs.parseSpeakerLabel("Mr. WILSON of South Carolina"), { title: "Mr", surname: "wilson", state: "south carolina" });
  assert.deepEqual(vs.parseSpeakerLabel("Mr. Harris"), { title: "Mr", surname: "harris", state: "" });
});

await t("surnameKey drops a generational suffix (Conaway, Jr.)", () => {
  assert.equal(vs.surnameKey("Herbert C. Conaway, Jr."), "conaway");
  assert.equal(vs.surnameKey("Frederica S. Wilson"), "wilson");
});

await t("speakerIdentity flags a shared House surname and the member's state", () => {
  const glenn = who("glenn_thompson");
  const mike = who("mike_thompson");
  assert.equal(glenn.state, "pennsylvania");
  assert.equal(mike.state, "california");
  assert.equal(glenn.shared, true);
  assert.equal(mike.shared, true);
  assert.equal(who("mark_harris").state, "north carolina");
  assert.equal(who("buddy_carter").state, "georgia");
  assert.equal(who("troy_carter").state, "louisiana");
});

// ── Floor: Glenn / Mike Thompson ──────────────────────────────────────────
const THOMPSON_FLOOR = floor([
  line("Mr. THOMPSON of Pennsylvania", "I credit Tim with actually putting me on the pathway to become chairman of the Agriculture Committee."),
  line("Mr. THOMPSON of California", "I rise to support wine grape growers in Napa and Sonoma."),
  line("Mr. THOMPSON of Mississippi", "I rise today to honor the life and legacy of Dr. William Crockett of Mound Bayou."),
].join("\n"));

await t("Glenn vs Mike Thompson: a 'of Pennsylvania' turn is Glenn's, not Mike's", () => {
  assert.ok(has(THOMPSON_FLOOR, "glenn_thompson", "floor", "I credit Tim"));
  assert.ok(!has(THOMPSON_FLOOR, "mike_thompson", "floor", "I credit Tim"));
  assert.ok(has(THOMPSON_FLOOR, "mike_thompson", "floor", "wine grape growers"));
  assert.ok(!has(THOMPSON_FLOOR, "glenn_thompson", "floor", "wine grape growers"));
  assert.equal(detailed(THOMPSON_FLOOR, "mike_thompson", "floor").dropped.other_state, 2);
});

await t("a floor label without a state is dropped when the surname is shared", () => {
  const html = floor(line("Mr. THOMPSON", "I rise to speak on this bill."));
  assert.deepEqual(turns(html, "glenn_thompson", "floor"), []);
  assert.deepEqual(turns(html, "mike_thompson", "floor"), []);
  assert.ok(detailed(html, "glenn_thompson", "floor").dropped.ambiguous >= 1);
});

// ── Floor: Joe / Frederica Wilson ─────────────────────────────────────────
const WILSON_FLOOR = floor([
  line("Mr. WILSON of South Carolina", "Mr. Speaker, under the leadership of President Donald Trump and House Republicans, jobs are growing."),
  line("Ms. WILSON of Florida", "I rise to honor students in Miami Gardens."),
].join("\n"));

await t("Joe vs Frederica Wilson: a 'of South Carolina' turn is Joe's, not Frederica's", () => {
  assert.ok(has(WILSON_FLOOR, "joe_wilson", "floor", "jobs are growing"));
  assert.ok(!has(WILSON_FLOOR, "frederica_wilson", "floor", "jobs are growing"));
  assert.ok(has(WILSON_FLOOR, "frederica_wilson", "floor", "Miami Gardens"));
  assert.ok(!has(WILSON_FLOOR, "joe_wilson", "floor", "Miami Gardens"));
});

// ── Floor: Chuy / Sylvia Garcia vs Robert Garcia ──────────────────────────
const GARCIA_FLOOR = floor([
  line("Mr. GARCIA of California", "I am proud that we secured $1.5 million to build affordable housing for low-income and unhoused neighbors in Long Beach."),
  line("Ms. GARCIA of Texas", "I rise for families in Houston."),
  line("Mr. GARCIA of Illinois", "I rise for families on the Southwest Side of Chicago."),
].join("\n"));

await t("Chuy and Sylvia Garcia do not get Robert Garcia of California's turns", () => {
  assert.ok(has(GARCIA_FLOOR, "robert_garcia", "floor", "affordable housing"));
  assert.ok(!has(GARCIA_FLOOR, "chuy_garcia", "floor", "affordable housing"));
  assert.ok(!has(GARCIA_FLOOR, "sylvia_garcia", "floor", "affordable housing"));
  assert.ok(has(GARCIA_FLOOR, "sylvia_garcia", "floor", "Houston"));
  assert.ok(has(GARCIA_FLOOR, "chuy_garcia", "floor", "Southwest Side"));
});

// ── Floor: David / John Joyce ─────────────────────────────────────────────
const JOYCE_FLOOR = floor([
  line("Mr. JOYCE of Pennsylvania", "During Dr. Reider's tenure with Conemaugh, meaningful progress was made in strengthening health care in Johnstown."),
  line("Mr. JOYCE of Ohio", "I rise for families in northeast Ohio."),
].join("\n"));

await t("David vs John Joyce: a 'of Pennsylvania' turn is John's, not David's", () => {
  assert.ok(has(JOYCE_FLOOR, "john_joyce", "floor", "Conemaugh"));
  assert.ok(!has(JOYCE_FLOOR, "david_joyce", "floor", "Conemaugh"));
  assert.ok(has(JOYCE_FLOOR, "david_joyce", "floor", "northeast Ohio"));
  assert.ok(!has(JOYCE_FLOOR, "john_joyce", "floor", "northeast Ohio"));
});

// ── Floor: Buddy / Troy Carter ────────────────────────────────────────────
const CARTER_FLOOR = floor([
  line("Mr. CARTER of Georgia", "As he grew older, Mike pumped gas to save money for flying lessons."),
  line("Mr. CARTER of Louisiana", "I rise for families in New Orleans."),
].join("\n"));

await t("Buddy vs Troy Carter: a 'of Georgia' turn is Buddy's, not Troy's", () => {
  assert.ok(has(CARTER_FLOOR, "buddy_carter", "floor", "pumped gas"));
  assert.ok(!has(CARTER_FLOOR, "troy_carter", "floor", "pumped gas"));
  assert.ok(has(CARTER_FLOOR, "troy_carter", "floor", "New Orleans"));
  assert.ok(!has(CARTER_FLOOR, "buddy_carter", "floor", "New Orleans"));
});

// ── Hearing: Mark Harris vs witness Cody Harris ───────────────────────────
const HARRIS_HEARING = `<html><body><pre>
          MARK HARRIS, North Carolina, Chairman
          MIKE COLLINS, Georgia

                              CONTENTS

                               WITNESSES

Cody Harris, Texas State Representative, District 8
Derrick Collins, Deputy Administrator, Federal Aviation Administration

    Mr. Harris. Last session I authored House Bill 14, which created the Texas Advanced Nuclear Energy Office.
    Mr. Collins. I thank the chairman and I support this FAA reform.
    Chairman Harris. The gentleman's time has expired.
</pre></body></html>`;

await t("Mark Harris does not get a witness Cody Harris turn, even though the surname matches", () => {
  const parts = vs.hearingParticipants(HARRIS_HEARING);
  assert.ok(parts.members.some((m) => m.surname === "harris" && m.state === "north carolina"));
  assert.ok(parts.witnesses.has("harris"), "Cody Harris is on the witness list");
  assert.ok(!has(HARRIS_HEARING, "mark_harris", "hearing", "House Bill 14"));
  assert.ok(detailed(HARRIS_HEARING, "mark_harris", "hearing").dropped.witness + detailed(HARRIS_HEARING, "mark_harris", "hearing").dropped.ambiguous >= 1);
});

await t("a hearing turn counts when the member is on the roster and no witness shares the surname", () => {
  const html = `<html><body><pre>
          MIKE COLLINS, Georgia

                              CONTENTS

                               WITNESSES

Cody Harris, Texas State Representative, District 8

    Mr. Collins. I thank the chairman and I support this FAA reform.
    Mr. Harris. Last session I authored House Bill 14, which created the Texas Advanced Nuclear Energy Office.
</pre></body></html>`;
  assert.ok(has(html, "mike_collins", "hearing", "FAA reform"));
  assert.deepEqual(turns(html, "mark_harris", "hearing"), []);
});

await t("a hearing surname that is not on the member list is dropped as a witness", () => {
  // mark_harris is not on this roster
  const html = `<html><body><pre>
          MIKE COLLINS, Georgia

                              CONTENTS

                               WITNESSES

Cody Harris, Texas State Representative, District 8

    Mr. Harris. Last session I authored House Bill 14, which created the Texas Advanced Nuclear Energy Office.
</pre></body></html>`;
  assert.deepEqual(turns(html, "mark_harris", "hearing"), []);
  assert.ok(detailed(html, "mark_harris", "hearing").dropped.witness >= 1);
});

await t("a unique-surname floor turn with no state still counts", () => {
  const html = floor(line("Mr. MASSIE", "I oppose warrantless surveillance of Americans."));
  assert.ok(has(html, "massie", "floor", "warrantless surveillance"));
});

if (fails.length) {
  console.log(`\n✗ video speaker matcher: ${fails.length} failing, ${pass} passing`);
  process.exit(1);
}
console.log(`\n✓ video speaker matcher: ${pass} passed, 0 failed`);
