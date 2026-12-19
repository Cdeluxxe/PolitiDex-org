#!/usr/bin/env node
// test-close-vote-count-repair.mjs — migration 20270101001049 (close-vote follow-up).
// Checks: S.J.Res. 198 gains prior_auth_reform (yea_supports) in the migration and the seed;
// House rolls 237, 253, 254 carry every Clerk voter; Senate roll 288 gains Kevin Hern's yea;
// Senate rolls 207 and 216 lose only the extra graham row; earlier migrations are untouched;
// the parked Senate cloture and motion rolls are not attached; no ranking fields.
import fs from "node:fs";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { lisMap } from "./gen-bill-standard.mjs";

const MIG = "netlify/database/migrations/20270101001049_vr_close_vote_count_repair_sjres198.sql";
const sql = fs.readFileSync(MIG, "utf8");
const FIX = "scripts/fixtures/close-vote-repair/";
const RANK = /weight|is_?primary/i;
assert.ok(!RANK.test(sql), "the migration must not write or mention ranking fields");

// Earlier migrations are never edited.
const prior = execSync("git diff --name-only --diff-filter=MDR origin/main -- netlify/database/migrations", { encoding: "utf8" }).trim();
assert.equal(prior, "", "a prior migration was modified, deleted or renamed: " + prior);

// 1. S.J.Res. 198 · prior_auth_reform
const keys = new Set(JSON.parse(fs.readFileSync("db/issue-keys.json", "utf8")).keys);
assert.ok(keys.has("prior_auth_reform"), "prior_auth_reform is a topic key");
assert.match(sql, /INSERT INTO vr_measure_issues \(measure_id, issue_key, support_meaning, rationale, source_url\)\s+VALUES \(m_id, 'prior_auth_reform', 'yea_supports'/);
assert.match(sql, /IF NOT EXISTS \(SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'prior_auth_reform'\)/);
const seed = JSON.parse(fs.readFileSync("db/vr-issue-seed.json", "utf8")).measures.find((m) => m.congress === 119 && m.number === "S.J.Res. 198");
assert.deepEqual(seed.issues.map((i) => [i.issueKey, i.supportMeaning]).sort(), [["medicare", "yea_supports"], ["prior_auth_reform", "yea_supports"]]);
assert.ok(!RANK.test(JSON.stringify(seed)), "seed entry carries a ranking field");
assert.ok(fs.readFileSync("consistency.js", "utf8").includes("'S.J.Res. 198|119|prior_auth_reform'"), "effect line for the new side");

// helpers
const POS = { Yea: "yea", Aye: "yea", Nay: "nay", No: "nay", "Not Voting": "not_voting", Present: "present" };
const tag = (x, t) => { const m = String(x).match(new RegExp("<" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + t + ">")); return m ? m[1].replace(/\s+/g, " ").trim() : ""; };
const house = JSON.parse(fs.readFileSync("db/vr-member-map.json", "utf8")).map;
const lis = lisMap(); lis.S442 = "kevin_hern";
function block(marker) {
  const at = sql.indexOf(marker);
  assert.ok(at >= 0, "missing block " + marker);
  const end = sql.indexOf("END $$;", at);
  return sql.slice(at, end);
}
const rowsOf = (b) => [...b.matchAll(/\(rc, '([^']+)', '([^']+)', (?:'([^']+)'|NULL)\)/g)].map((m) => ({ slug: m[1], pos: m[2], party: m[3] || null }));

// 2. House rolls 237, 253, 254
let added = 0;
for (const n of [237, 253, 254]) {
  const xml = fs.readFileSync(FIX + "house-roll" + n + ".xml", "utf8");
  const members = [...xml.matchAll(/<recorded-vote>([\s\S]*?)<\/recorded-vote>/g)].map((m) => {
    const leg = m[1].match(/<legislator[^>]*name-id="([^"]+)"[^>]*party="([^"]+)"[^>]*>/);
    return { slug: house[leg[1]], party: leg[2], pos: POS[tag(m[1], "vote")] };
  });
  assert.equal(members.length, 431, "roll " + n + " Clerk voters");
  assert.ok(members.every((m) => m.slug), "roll " + n + " every Clerk voter links to the roster");
  const by = {};
  for (const m of members) if (m.pos === "yea" || m.pos === "nay") { const p = (by[m.party] = by[m.party] || { yea: 0, nay: 0 }); p[m.pos]++; }
  const b = block("-- 2. house 119/2 roll " + n + " ");
  assert.ok(b.includes("chamber = 'house' AND congress = 119 AND session = 2 AND roll_number = " + n + " "), "roll " + n + " lookup");
  assert.ok(b.includes("ON CONFLICT (rollcall_id, politician_id) DO NOTHING;"), "roll " + n + " guarded insert");
  const rows = rowsOf(b);
  assert.equal(rows.length, 431, "roll " + n + " rows written");
  assert.equal(new Set(rows.map((r) => r.slug)).size, 431, "roll " + n + " no duplicate member");
  const got = Object.fromEntries(rows.map((r) => [r.slug, r]));
  for (const m of members) {
    const r = got[m.slug];
    assert.ok(r, "roll " + n + " missing " + m.slug);
    assert.equal(r.pos, m.pos, "roll " + n + " " + m.slug + " position");
    const p = by[m.party];
    const want = m.pos !== "yea" && m.pos !== "nay" ? null : m.pos === (p.yea >= p.nay ? "yea" : "nay") ? "with_party" : "against_party";
    assert.equal(r.party, want, "roll " + n + " " + m.slug + " party flag");
  }
  const tally = { yea: 0, nay: 0 };
  for (const r of rows) if (r.pos in tally) tally[r.pos]++;
  const want = { 237: [215, 211], 253: [213, 209], 254: [214, 211] }[n];
  assert.deepEqual([tally.yea, tally.nay], want, "roll " + n + " rows add up to the Clerk tally");
  added += 431 - 37;
}

// 3. Senate roll 288 · Kevin Hern
{
  const xml = fs.readFileSync(FIX + "senate-119-2-00288.xml", "utf8");
  const hern = [...xml.matchAll(/<member>([\s\S]*?)<\/member>/g)].map((m) => m[1]).find((m) => tag(m, "lis_member_id") === "S442");
  assert.ok(hern && tag(hern, "vote_cast") === "Yea", "Senate XML: Hern voted Yea on roll 288");
  const b = block("-- 3. senate 119/2 roll 288 ");
  assert.deepEqual(rowsOf(b).map((r) => [r.slug, r.pos, r.party]), [["kevin_hern", "yea", "with_party"]]);
  assert.ok(b.includes("ON CONFLICT (rollcall_id, politician_id) DO NOTHING;"));
}

// 4. Senate rolls 207 and 216 · extra graham row
for (const n of [207, 216]) {
  const xml = fs.readFileSync(FIX + "senate-119-2-00" + n + ".xml", "utf8");
  const g = [...xml.matchAll(/<member>([\s\S]*?)<\/member>/g)].map((m) => m[1]).filter((m) => tag(m, "last_name") === "Graham");
  assert.equal(g.length, 1, "roll " + n + " Senate XML lists one Graham");
  assert.equal(tag(g[0], "first_name"), "Darline");
  assert.equal(lis[tag(g[0], "lis_member_id")], "darline_graham");
  assert.equal(tag(g[0], "vote_cast"), "Nay");
  const b = block("-- 4. senate 119/2 roll " + n + " ");
  const dels = [...b.matchAll(/DELETE FROM vr_member_votes WHERE ([^;]+);/g)].map((m) => m[1]);
  assert.equal(dels.length, 1, "roll " + n + " one delete");
  assert.equal(dels[0], "rollcall_id = rc AND politician_id = 'graham' AND position = 'nay'");
  assert.ok(b.includes("ELSIF EXISTS (SELECT 1 FROM vr_member_votes WHERE rollcall_id = rc AND politician_id = 'darline_graham') THEN"), "roll " + n + " delete only while darline_graham is present");
  assert.ok(b.includes("UPDATE vr_member_votes SET politician_id = 'darline_graham' WHERE rollcall_id = rc AND politician_id = 'graham' AND position = 'nay';"), "roll " + n + " otherwise the graham row moves to darline_graham");
}
assert.equal((sql.match(/DELETE FROM/g) || []).length, 2, "only the two graham rows are deleted");

// Parked Senate cloture and motion rolls are not touched here.
for (const r of [195, 199, 210, 215, 229, 251, 286, 287, 290, 300]) assert.ok(!sql.includes("roll_number = " + r + " "), "parked Senate roll " + r + " must not be touched");
for (const f of ["sw.js", "netlify/lib/stance-person-names.mjs"]) {
  assert.equal(execSync("git diff --name-only origin/main -- " + f, { encoding: "utf8" }).trim(), "", f + " must not change");
}
console.log("✓ test-close-vote-count-repair: S.J.Res. 198 prior_auth_reform (yea_supports); House rolls 237/253/254 filled to 431 rows (" + added + " added); Senate roll 288 + kevin_hern; Senate rolls 207/216 extra graham row removed; no ranking fields");
