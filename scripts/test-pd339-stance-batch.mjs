#!/usr/bin/env node
// test-pd339-stance-batch.mjs — PD-339 rep stance batch (migration 20270101001038 or later): the new topic keys,
// the four mapped measures, and the stance cards stay in step across the migration, db/vr-issue-seed.json,
// consistency.js and politician-stances.js, carry no weights, and use no party labels in our own copy.
//
//   node scripts/test-pd339-stance-batch.mjs
import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
import { sides } from "./gen-pd339-migration.mjs";

const D = JSON.parse(fs.readFileSync("scripts/pd339-bills.json", "utf8"));
const migDir = "netlify/database/migrations";
const migFile = fs.readdirSync(migDir).find((f) => /_vr_pd339_stance_batch\.sql$/.test(f));
assert.ok(migFile, "the PD-339 migration exists");
assert.ok(migFile >= "20270101001038", "the PD-339 migration sorts after 001037: " + migFile);
const sameNum = fs.readdirSync(migDir).filter((f) => f.slice(0, 14) === migFile.slice(0, 14));
assert.equal(sameNum.length, 1, "no other migration shares its number: " + sameNum.join(", "));
const sql = fs.readFileSync(migDir + "/" + migFile, "utf8");
const body = sql.replace(/^--.*$/gm, "");
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures;
const cons = fs.readFileSync("consistency.js", "utf8");
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
const w = {}; w.window = w;
vm.runInNewContext(fs.readFileSync("politician-stances.js", "utf8"), w);
const S = w.ISSUE_STANCE_DATA;
let n = 0; const check = (c, m) => { assert.ok(c, m); n++; };

// New keys
for (const k of ["congress_accountability", "prior_auth_reform"]) {
  check(keys.has(k), k + " is an issue key");
  check(body.includes("('" + k + "')"), k + " goes into dd_issue_keys");
  for (const f of ["alignment-tool.js", "issue-map.js", "issue-scope.js", "netlify/lib/stance-topic-vocab.mjs", "related-issues.js"]) check(fs.readFileSync(f, "utf8").includes(k), k + " is in " + f);
}
check(!/bipartisan|Democrat|Republican/i.test(fs.readFileSync("alignment-tool.js", "utf8").split("\n").filter((l) => /congress_accountability: \{|prior_auth_reform: \{/.test(l)).join("\n")), "new key labels carry no party words");

// Measures
const want = { "H.R. 2290": ["health_mental", "prior_auth_reform"], "H.R. 11373": ["retirement_savings", "gov_waste"], "H.Res. 1696": ["congress_accountability"], "H.R. 7934": ["gov_transparency"] };
assert.deepEqual(D.measures.map((m) => m.number).sort(), Object.keys(want).sort(), "the four measures");
for (const M of D.measures) {
  const s = seed.find((x) => x.congress === 119 && x.number === M.number);
  check(s, M.number + " is in the seed");
  check(body.includes("number = '" + M.number + "'"), M.number + " is in the migration");
  const g = sides(M.issues);
  assert.deepEqual([...new Set(M.issues.map((i) => i.issueKey))].sort(), want[M.number].sort(), M.number + " topics");
  for (const i of M.issues) {
    check(keys.has(i.issueKey), "unknown key " + i.issueKey);
    for (const f of ["weight", "isPrimary", "level", "levelReason"]) check(!(f in i), i.label + ": no " + f);
    check(sql.includes("'" + i.label.replace(/'/g, "''") + "'"), i.label + " has no provision row");
  }
  for (const x of g) {
    check(s.issues.some((y) => y.issueKey === x.issueKey && y.supportMeaning === x.supportMeaning && !("weight" in y) && !("isPrimary" in y)), M.number + " " + x.issueKey + " missing from the seed");
    check(sql.includes("issue_key = '" + x.issueKey + "' AND support_meaning = '" + x.supportMeaning + "'"), M.number + " " + x.issueKey + " has no issue row");
  }
  assert.equal(s.issues.length, g.length, M.number + ": the seed carries exactly the sides");
  for (const k of Object.keys(M.effect)) {
    check(M.effect[k].length <= 140, k + " effect line over 140 chars");
    check(cons.includes("'" + M.number + "|119|" + k + "'"), M.number + " " + k + " has no effect line in consistency.js");
  }
}
check(D.measures.find((m) => m.number === "H.Res. 1696").issues.length === 2, "H.Res. 1696 carries its two ideas");
check(!D.measures.some((m) => m.issues.some((i) => i.issueKey === "irs_funding")), "Title II (IRS taxpayer services) stays unmapped");

// Rolls: only 356, 357 and 362; H.R. 7934 has none.
const rolls = [...sql.matchAll(/-- house 119\/2 roll (\d+) /g)].map((m) => +m[1]).sort();
assert.deepEqual(rolls, [356, 357, 362], "rolls 356, 357, 362 only");
for (const t of ["(358-6)", "(355-9)", "(220-202)"]) check(sql.includes(t), "tally " + t);
check(!/weight_level|weight_reason|is_primary|,\s*weight\s*,/i.test(body), "the migration writes no weight columns");
check(!/bipartisan|Democrat|Republican|\bGOP\b/i.test(JSON.stringify(D)), "bill copy has no party words");

// Cards
const CARDS = [
  ["russ_fulcher", "fisa_surveillance", "oppose"], ["troy_downing", "fisa_surveillance", "oppose"], ["eli_crane", "fisa_surveillance", "oppose"],
  ["rand_paul", "fisa_surveillance", "oppose"], ["kennedy", "health_mental", "support"], ["gary_palmer", "gov_transparency", "support"],
  ["capito", "farm_programs", "support"], ["thune", "farm_programs", "support"], ["daines", "lands_preserve", "support"],
  ["kat_cammack", "congress_accountability", "support"], ["gregory_murphy", "prior_auth_reform", "support"], ["susie_lee", "aca_subsidies", "support"],
  ["lujan", "snap_benefits", "support"], ["ronny_jackson", "strong_defense", "support"],
];
const PARTY = /\b(bipartisan|democrat\w*|republican\w*|gop|partisan)\b/i;
const batch = (c) => /PD-339|2026-12-1[2-6]/.test(JSON.stringify(c));
for (const [pid, key, pos] of CARDS) {
  const cs = (S[pid] || []).filter((c) => c.issueKey === key);
  check(cs.length === 1, pid + " has exactly one " + key + " card (" + cs.length + ")");
  const c = cs[0];
  check(c.pos === pos && c.issueStance === pos, pid + " " + key + " is " + pos);
  check(/^https:\/\//.test(c.source.url), pid + " source is https");
  check(Array.isArray(c.sources) && c.sources.length >= 1 && c.sources[0].link === c.source.url, pid + " sources[] starts with the card source");
  for (const x of [c.text, c.evidence || "", c.detail || "", c.topic, ...c.sources.map((s) => s.excerpt || "")]) check(!PARTY.test(x), pid + " " + key + ": party word in copy: " + x.slice(0, 80));
}
for (const [key, topic] of [["national_debt", "Spending, Debt & H.R.1"], ["privacy_rights", "Privacy & Surveillance"], ["states_federal_power", "State Rules on Hemp"]]) {
  const c = S.rand_paul.find((x) => x.issueKey === key && x.topic === topic);
  check(c && c.sources && c.sources.length === 2 && c.sources[0].link === c.source.url, "rand_paul " + key + " keeps its source and adds one");
}
const hemp = S.rand_paul.find((x) => x.topic === "State Rules on Hemp").sources[1];
check(hemp.date === "2026-12-16" && hemp.link.endsWith("2133235098971451599"), "Paul's hemp post is dated Dec 16");
check(!S.massie.some((c) => JSON.stringify(c).includes("2133423325346939167")), "Massie is held");
console.log("✓ test-pd339-stance-batch: " + n + " checks, migration " + migFile);
