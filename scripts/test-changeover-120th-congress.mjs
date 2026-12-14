#!/usr/bin/env node
// test-changeover-120th-congress.mjs — Jan. 3, 2027 federal flip (120th Congress).
//
// Every seat change in this branch is checked against the verified list below.
// Source for every row: Office of the Clerk, U.S. House of Representatives,
// "Nominees for the Offices of U.S. Senator and U.S. Representative in the
// 120th Congress, from official sources for the election of November 3, 2026"
// (published Oct. 8, 2026; clerk.house.gov/member_info/electionInfo/2026/120-nominations.pdf).
// Each listed incumbent is footnoted there as "not a candidate" or "defeated in
// primary", so their term ends at noon ET on Jan. 3, 2027 (U.S. Const. amend. XX).
//
// Deliberately NOT in this flip (seats stay as they are until an official
// source confirms them): incoming members (no official members-elect list was
// published yet), incumbents who lost in November, members who ran in a
// different district, House members who were Senate nominees, Wyoming
// (Jan. 4 PR), and the LA-5/LA-6 runoffs.
import fs from "node:fs";
import assert from "node:assert/strict";

const VERIFIED_LEAVERS = [
 {
  "pid": "tommy_tuberville",
  "chamber": "senate",
  "state": "Alabama",
  "clerk": "Tommy Tuberville not a candidate for re-election; nominated for Governor."
 },
 {
  "pid": "dusty_johnson",
  "chamber": "house",
  "state": "South Dakota",
  "clerk": "Dusty Johnson not a candidate for re-election; unsuccessful candidate for nomination for Governor."
 },
 {
  "pid": "david_schweikert",
  "chamber": "house",
  "state": "Arizona",
  "clerk": "David Schweikert not a candidate for re-election; unsuccessful candidate for nomination for Governor."
 },
 {
  "pid": "andy_biggs",
  "chamber": "house",
  "state": "Arizona",
  "clerk": "Andy Biggs not a candidate for re-election; nominated for Governor."
 },
 {
  "pid": "nancy_pelosi",
  "chamber": "house",
  "state": "California",
  "clerk": "Nancy Pelosi not a candidate."
 },
 {
  "pid": "julia_brownley",
  "chamber": "house",
  "state": "California",
  "clerk": "Julia Brownley not a candidate."
 },
 {
  "pid": "darrell_issa",
  "chamber": "house",
  "state": "California",
  "clerk": "Darrell Issa not a candidate."
 },
 {
  "pid": "diana_degette",
  "chamber": "house",
  "state": "Colorado",
  "clerk": "Diana DeGette defeated in primary."
 },
 {
  "pid": "john_larson",
  "chamber": "house",
  "state": "Connecticut",
  "clerk": "John B. Larson defeated in primary."
 },
 {
  "pid": "neal_dunn",
  "chamber": "house",
  "state": "Florida",
  "clerk": "Neal P. Dunn not a candidate."
 },
 {
  "pid": "cory_mills",
  "chamber": "house",
  "state": "Florida",
  "clerk": "Cory Mills defeated in primary."
 },
 {
  "pid": "daniel_webster",
  "chamber": "house",
  "state": "Florida",
  "clerk": "Daniel Webster not a candidate."
 },
 {
  "pid": "vern_buchanan",
  "chamber": "house",
  "state": "Florida",
  "clerk": "Vern Buchanan not a candidate."
 },
 {
  "pid": "donalds",
  "chamber": "house",
  "state": "Florida",
  "clerk": "Byron Donalds not a candidate for re-election; nominated for Governor."
 },
 {
  "pid": "frederica_wilson",
  "chamber": "house",
  "state": "Florida",
  "clerk": "Frederica S. Wilson not a candidate."
 },
 {
  "pid": "buddy_carter",
  "chamber": "house",
  "state": "Georgia",
  "clerk": "Earl L. \"Buddy\" Carter not a candidate for re-election; unsuccessful candidate for nomination for Senator."
 },
 {
  "pid": "barry_loudermilk",
  "chamber": "house",
  "state": "Georgia",
  "clerk": "Barry Loudermilk not a candidate."
 },
 {
  "pid": "durbin",
  "chamber": "senate",
  "state": "Illinois",
  "clerk": "Richard J. Durbin not a candidate."
 },
 {
  "pid": "robin_kelly",
  "chamber": "house",
  "state": "Illinois",
  "clerk": "Robin L. Kelly not a candidate for re-election; unsuccessful candidate for nomination for Senator."
 },
 {
  "pid": "chuy_garcia",
  "chamber": "house",
  "state": "Illinois",
  "clerk": "Jesús G. \"Chuy\" García not a candidate."
 },
 {
  "pid": "danny_davis",
  "chamber": "house",
  "state": "Illinois",
  "clerk": "Danny K. Davis not a candidate."
 },
 {
  "pid": "raja_krishnamoorthi",
  "chamber": "house",
  "state": "Illinois",
  "clerk": "Raja Krishnamoorthi not a candidate for re-election; unsuccessful candidate for nomination for Senator."
 },
 {
  "pid": "jan_schakowsky",
  "chamber": "house",
  "state": "Illinois",
  "clerk": "Janice D. Schakowsky not a candidate."
 },
 {
  "pid": "ernst",
  "chamber": "senate",
  "state": "Iowa",
  "clerk": "Joni Ernst not a candidate."
 },
 {
  "pid": "randy_feenstra",
  "chamber": "house",
  "state": "Iowa",
  "clerk": "Randy Feenstra not a candidate for re-election; unsuccessful candidate for nomination for Governor."
 },
 {
  "pid": "mcconnell",
  "chamber": "senate",
  "state": "Kentucky",
  "clerk": "Mitch McConnell not a candidate."
 },
 {
  "pid": "massie",
  "chamber": "house",
  "state": "Kentucky",
  "clerk": "Thomas Massie defeated in primary."
 },
 {
  "pid": "cassidy",
  "chamber": "senate",
  "state": "Louisiana",
  "clerk": "Bill Cassidy defeated in primary."
 },
 {
  "pid": "cleo_fields",
  "chamber": "house",
  "state": "Louisiana",
  "clerk": "Cleo Fields not a candidate."
 },
 {
  "pid": "jared_golden",
  "chamber": "house",
  "state": "Maine",
  "clerk": "Jared F. Golden not a candidate."
 },
 {
  "pid": "steny_hoyer",
  "chamber": "house",
  "state": "Maryland",
  "clerk": "Steny H. Hoyer not a candidate."
 },
 {
  "pid": "seth_moulton",
  "chamber": "house",
  "state": "Massachusetts",
  "clerk": "Seth Moulton not a candidate for re-election; unsuccessful candidate for nomination for Senator."
 },
 {
  "pid": "peters",
  "chamber": "senate",
  "state": "Michigan",
  "clerk": "Gary C. Peters not a candidate."
 },
 {
  "pid": "john_james",
  "chamber": "house",
  "state": "Michigan",
  "clerk": "John James not a candidate for re-election; nominated for Governor."
 },
 {
  "pid": "haley_stevens",
  "chamber": "house",
  "state": "Michigan",
  "clerk": "Haley M. Stevens not a candidate for re-election; unsuccessful candidate for nomination for Senator."
 },
 {
  "pid": "shri_thanedar",
  "chamber": "house",
  "state": "Michigan",
  "clerk": "Shri Thanedar defeated in primary."
 },
 {
  "pid": "tina_smith",
  "chamber": "senate",
  "state": "Minnesota",
  "clerk": "Tina Smith not a candidate."
 },
 {
  "pid": "angie_craig",
  "chamber": "house",
  "state": "Minnesota",
  "clerk": "Angie Craig not a candidate for re-election; unsuccessful candidate for nomination for Senator."
 },
 {
  "pid": "sam_graves",
  "chamber": "house",
  "state": "Missouri",
  "clerk": "Sam Graves not a candidate."
 },
 {
  "pid": "daines",
  "chamber": "senate",
  "state": "Montana",
  "clerk": "Steve Daines not a candidate."
 },
 {
  "pid": "ryan_zinke",
  "chamber": "house",
  "state": "Montana",
  "clerk": "Ryan K. Zinke not a candidate."
 },
 {
  "pid": "don_bacon",
  "chamber": "house",
  "state": "Nebraska",
  "clerk": "Don Bacon not a candidate."
 },
 {
  "pid": "mark_amodei",
  "chamber": "house",
  "state": "Nevada",
  "clerk": "Mark E. Amodei not a candidate."
 },
 {
  "pid": "shaheen",
  "chamber": "senate",
  "state": "New Hampshire",
  "clerk": "Jeanne Shaheen not a candidate."
 },
 {
  "pid": "bonnie_watson_coleman",
  "chamber": "house",
  "state": "New Jersey",
  "clerk": "Bonnie Watson Coleman not a candidate."
 },
 {
  "pid": "nydia_velazquez",
  "chamber": "house",
  "state": "New York",
  "clerk": "Nydia M. Velázquez not a candidate."
 },
 {
  "pid": "dan_goldman",
  "chamber": "house",
  "state": "New York",
  "clerk": "Daniel S. Goldman defeated in primary."
 },
 {
  "pid": "nadler",
  "chamber": "house",
  "state": "New York",
  "clerk": "Jerrold Nadler not a candidate."
 },
 {
  "pid": "adriano_espaillat",
  "chamber": "house",
  "state": "New York",
  "clerk": "Adriano Espaillat defeated in primary."
 },
 {
  "pid": "stefanik",
  "chamber": "house",
  "state": "New York",
  "clerk": "Elise M. Stefanik not a candidate."
 },
 {
  "pid": "tillis",
  "chamber": "senate",
  "state": "North Carolina",
  "clerk": "Thom Tillis not a candidate."
 },
 {
  "pid": "charles_chuck_edwards",
  "chamber": "house",
  "state": "North Carolina",
  "clerk": "Chuck Edwards not a candidate."
 },
 {
  "pid": "dwight_evans",
  "chamber": "house",
  "state": "Pennsylvania",
  "clerk": "Dwight Evans not a candidate."
 },
 {
  "pid": "nancy_mace",
  "chamber": "house",
  "state": "South Carolina",
  "clerk": "Nancy Mace not a candidate for re-election; unsuccessful candidate for nomination for Governor."
 },
 {
  "pid": "ralph_norman",
  "chamber": "house",
  "state": "South Carolina",
  "clerk": "Ralph Norman not a candidate for re-election; unsuccessful candidate for nomination for Governor."
 },
 {
  "pid": "andrew_ogles",
  "chamber": "house",
  "state": "Tennessee",
  "clerk": "Andrew Ogles defeated in primary."
 },
 {
  "pid": "john_rose",
  "chamber": "house",
  "state": "Tennessee",
  "clerk": "John W. Rose not a candidate for re-election; unsuccessful candidate for nomination for Governor."
 },
 {
  "pid": "steve_cohen",
  "chamber": "house",
  "state": "Tennessee",
  "clerk": "Steve Cohen not a candidate."
 },
 {
  "pid": "john_cornyn",
  "chamber": "senate",
  "state": "Texas",
  "clerk": "John Cornyn defeated in primary."
 },
 {
  "pid": "dan_crenshaw",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Dan Crenshaw defeated in primary."
 },
 {
  "pid": "morgan_luttrell",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Morgan Luttrell not a candidate."
 },
 {
  "pid": "al_green",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Al Green defeated in primary."
 },
 {
  "pid": "michael_mccaul",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Michael T. McCaul not a candidate."
 },
 {
  "pid": "arrington",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Jodey C. Arrington not a candidate."
 },
 {
  "pid": "chip_roy",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Chip Roy not a candidate for re-election; unsuccessful candidate for nomination for Attorney General."
 },
 {
  "pid": "troy_nehls",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Troy E. Nehls not a candidate."
 },
 {
  "pid": "crockett",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Jasmine Crockett not a candidate for re-election; unsuccessful candidate for nomination for Senator."
 },
 {
  "pid": "julie_johnson",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Julie Johnson defeated in primary."
 },
 {
  "pid": "marc_veasey",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Marc A. Veasey not a candidate."
 },
 {
  "pid": "lloyd_doggett",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Lloyd Doggett not a candidate."
 },
 {
  "pid": "wesley_hunt",
  "chamber": "house",
  "state": "Texas",
  "clerk": "Wesley Hunt not a candidate for re-election; unsuccessful candidate for nomination for Senator."
 },
 {
  "pid": "dan_newhouse",
  "chamber": "house",
  "state": "Washington",
  "clerk": "Dan Newhouse not a candidate."
 },
 {
  "pid": "thomas_tiffany",
  "chamber": "house",
  "state": "Wisconsin",
  "clerk": "Thomas P. Tiffany not a candidate for re-election; nominated for Governor."
 }
];
const NOT_FLIPPED = ["harriet_hageman", "lummis", "barry_moore", "mike_collins", "ashley_hinson", "andy_barr", "julia_letlow", "chris_pappas", "kevin_hern", "klobuchar", "blackburn"];

let passed = 0, failed = 0;
const t = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.error("FAIL", name, "\n ", e.message); } };
const R = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

const cmp = R("cmp-data.js");
const rowOf = (pid) => { const m = cmp.match(new RegExp('\\n "' + pid + '": \\{\\n([\\s\\S]*?)\\n \\},')); return m ? m[1] : null; };
const seatFiles = fs.readdirSync(new URL("../roster-seats/", import.meta.url)).map((f) => R("roster-seats/" + f)).join("\n");
const vr = JSON.parse(R("db/vr-member-map.json"));
const vrBySlug = new Map(vr.members.map((m) => [m.slug, m]));

t("verified list: 73 leavers, 11 senators and 62 representatives, no duplicates", () => {
  assert.equal(VERIFIED_LEAVERS.length, 73);
  assert.equal(VERIFIED_LEAVERS.filter((p) => p.chamber === "senate").length, 11);
  assert.equal(new Set(VERIFIED_LEAVERS.map((p) => p.pid)).size, 73);
});
for (const p of VERIFIED_LEAVERS) {
  const want = p.chamber === "senate" ? "Former U.S. Senator" : "Former U.S. Representative";
  t(p.pid + ": cmp-data row says " + want + ", bare state, termEnd 2027-01-03, and cites the Clerk", () => {
    const row = rowOf(p.pid); assert.ok(row, "row missing");
    assert.match(row, new RegExp('"office": "' + want + '"'));
    assert.match(row, new RegExp('"state": "' + p.state + '"'));
    assert.match(row, /"termEnd": "2027-01-03"/);
    const at = cmp.indexOf('\n "' + p.pid + '": {\n');
    assert.ok(cmp.slice(Math.max(0, at - 700), at).includes(p.clerk), "Clerk citation missing above the row");
  });
  t(p.pid + ": off the roster seat files", () => assert.ok(!new RegExp('"' + p.pid + '": \\{"name"').test(seatFiles)));
  t(p.pid + ": serving119 false on the vote map, still mapped so old roll calls attribute", () => {
    const m = vrBySlug.get(p.pid); assert.ok(m, "not on vr map"); assert.equal(m.serving119, false);
    assert.ok(Object.values(vr.map).includes(p.pid));
  });
  t(p.pid + ": score, stances and votes untouched (no score or issues line removed)", () => {
    const row = rowOf(p.pid); assert.match(row, /"score":/); assert.match(row, /"issues":/);
  });
}
t("vote map summary count matches the members list", () => {
  assert.equal(vr.serving119, vr.members.filter((m) => m.serving119).length);
});
t("nobody outside the verified list became Former on Jan. 3, 2027", () => {
  const ids = [...cmp.matchAll(/\n "([^"]+)": \{\n(?:(?!\n \},)[\s\S])*?"termEnd": "2027-01-03"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(ids)].sort(), VERIFIED_LEAVERS.map((p) => p.pid).sort());
});
t("unverified and Jan. 4+ people are not flipped", () => {
  for (const pid of NOT_FLIPPED) { const row = rowOf(pid); if (row) assert.ok(!/termEnd": "2027-01-03"/.test(row), pid); }
});
t("roster-changes logs each House/Senate removal dated 2027-01-03", () => {
  const ch = JSON.parse(R("db/roster-changes.json")).changes.filter((c) => c.date === "2027-01-03");
  const seated = VERIFIED_LEAVERS.filter((p) => p.pid !== "massie");
  for (const p of seated) assert.ok(ch.some((c) => c.pid === p.pid && c.change === "removed"), p.pid);
});
console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
