// Batch 10 (Dec 2026): the bill finder resolves a shared short title to one bill by the statement's
// context, so H.R. 191 (119th, a repeal) never takes H.R. 5376's (117th, the 2022 act) links; the five
// links stay in person-directional-keys.json; and the two new keys and four bills are pinned.
import fs from "node:fs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import * as F from "../netlify/lib/bill-finder-core.mjs";
import * as G from "./bill-finder-ground-truth-2026-11.mjs";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const cat = G.loadCatalog();
assert.ok(cat.byId.get("117|H.R. 5376") && cat.byId.get("119|H.R. 191"), "both bills are in the catalog");
const grp = cat.shortTitles.find((g) => g.base.toLowerCase() === "inflation reduction act");
assert.equal(grp.rows.length, 2, "the two bills share one short title");
const find = (date, url) => F.findBills({ text: "The Inflation Reduction Act will lower drug prices.", url, date, politician_id: "x" }, { catalog: cat });
for (const d of ["2022-10-13", "2023-08-30", "2024-08-15"]) {
  const c = find(d, "https://example.house.gov/news").candidates;
  assert.deepEqual(c.map((x) => x.id), ["117|H.R. 5376"], `${d}: names H.R. 5376 only`);
}
const later = find("2025-06-01", "https://example.house.gov/news").candidates[0];
assert.ok(later.id === "117|H.R. 5376" || later.id === "119|H.R. 191" || later.resolves_to, "a 2025 statement still resolves or lists both");
// A page with no date keeps both rows (nothing to narrow on), as before.
const nodate = find(null, "https://example.house.gov/news").candidates[0];
assert.ok(nodate, "undated page still finds the title");
// The five links the collision used to drop.
const dir = JSON.parse(R("person-directional-keys.json")).people;
for (const [p, k] of [["delauro", "health_drug_prices"], ["delbene", "health_drug_prices"], ["hickenlooper", "climate_action"], ["pallone", "health_drug_prices"], ["rick_larsen", "health_drug_prices"]]) {
  const m = dir[p].mappings.find((x) => x.bill === "H.R. 5376" && x.congress === 117 && x.key === k);
  assert.ok(m, `${p}: ${k} link to H.R. 5376 is present`);
}
// The table regenerates to the committed file: a shared title cannot drop a link.
assert.equal(spawnSync(process.execPath, [new URL("./gen-person-directional-keys.mjs", import.meta.url).pathname, "--check"], { stdio: "pipe" }).status, 0, "person-directional-keys.json is current");
// Keys and migration.
const keys = JSON.parse(R("db/issue-keys.json")).keys;
const sql = R("netlify/database/migrations/20270101001003_vr_batch10_hr191_waste_benefits.sql");
for (const k of ["nuclear_waste_storage", "immigrant_benefits"]) { assert.ok(keys.includes(k), k); assert.ok(sql.includes(`('${k}')`), k + " added to dd_issue_keys"); }
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const get = (n) => seed.find((m) => m.congress === 119 && m.number === n);
assert.equal(get("H.R. 191").issues.length, 11);
assert.equal(get("H.R. 191").issues.find((i) => i.issueKey === "lower_taxes").supportMeaning, "yea_supports");
assert.ok(get("H.R. 191").issues.filter((i) => i.issueKey !== "lower_taxes").every((i) => i.supportMeaning === "yea_opposes"));
for (const n of ["H.R. 6665", "H.R. 10143"]) assert.deepEqual(get(n).issues.map((i) => [i.issueKey, i.supportMeaning]), [["nuclear_waste_storage", "yea_opposes"]]);
assert.deepEqual(get("H.R. 10225").issues.map((i) => [i.issueKey, i.supportMeaning]), [["immigrant_benefits", "yea_supports"], ["housing_support", "yea_opposes"]]);
assert.ok(sql.includes("'housing_support', 60"), "housing_support row is in migration 001003");
assert.ok(!/vr_positions|vr_rollcalls/.test(sql.replace(/^--.*$/gm, "")), "no vote or position rows");
console.log("test-batch10: ok");
