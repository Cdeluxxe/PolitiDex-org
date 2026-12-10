// Key sweep, batch 1: four new keys, their parents, and the vote rows on measures already on file.
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import vm from "node:vm";
import assert from "node:assert/strict";
import { applyTopicTags } from "./gen-bill-docs.mjs";
const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const R = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let passed = 0;
const t = (name, fn) => { fn(); passed++; };
const ctx = { window: {}, document: {}, console }; vm.createContext(ctx); vm.runInContext(R("issue-map.js"), ctx);
const M = ctx.window.ISSUE_MAP;
const PARENT = { dc_home_rule: "dc_statehood", pesticide_rules: "public_health_vs_chemical_liability", farm_programs: "rural_ag", food_safety: "food_drug_safety" };
t("new keys sit under the reviewed parents, and the parents have none", () => {
  for (const [k, p] of Object.entries(PARENT)) { assert.equal(M[k].parent, p, k); assert.ok(!M[p].parent, p); assert.equal(M[k].cat, M[p].cat, k); }
  assert.ok(M.food_drug_safety && !M.food_drug_safety.parent);
  assert.ok(!M.food_safety.keywords.includes("food safety"), "plain 'food safety' moved to the broader key");
  assert.match(M.public_health_vs_chemical_liability.label, /Chemical & Pesticide Maker Liability/);
});
t("the alignment-tool copy of ISSUE_MAP matches issue-map.js for the new keys", () => {
  const c2 = { window: {}, document: {}, console }; vm.createContext(c2);
  try { vm.runInContext(R("alignment-tool.js"), c2); } catch (e) { /* the engine half needs a browser */ }
  if (c2.window.ISSUE_MAP) for (const k of Object.keys(PARENT).concat("food_drug_safety")) assert.equal(JSON.stringify(c2.window.ISSUE_MAP[k]), JSON.stringify(M[k]), k);
});
const docs = JSON.parse(R("db/bill-docs.json")).docs;
const EXPECT = {
  dc_home_rule: { "118|H.R. 192": "o", "119|H.R. 884": "o", "119|H.R. 2056": "o", "119|H.R. 4922": "o", "119|H.R. 5140": "o", "119|H.R. 5214": "o", "119|S. 440": "o", "119|H.R. 1089": "o" },
  pesticide_rules: { "119|H.R. 9528": "s", "119|H.R. 9807": "s", "119|H.R. 10144": "s", "119|S. 2324": "s", "119|H.Amdt. 196": "s", "119|H.R. 7567": undefined },
  farm_programs: { "119|H.R. 7567": "s", "119|H.R. 1": "s" },
  food_drug_safety: { "119|H.R. 5371": undefined },
};
t("each new key holds exactly the reviewed bills, with the reviewed side (unique bills)", () => {
  for (const [k, want] of Object.entries(EXPECT)) {
    const got = {};
    for (const [b, d] of Object.entries(docs)) for (const m of d.m || []) if (m.k === k) got[b] = m.d;
    assert.deepEqual(got, want, k);
  }
  for (const d of Object.values(docs)) for (const m of d.m || []) assert.notEqual(m.k, "food_safety", "no bill is left on the dyes key by mistake");
});
t("left-out bills are not mapped", () => {
  const has = (b, k) => (docs[b].m || []).some((m) => m.k === k);
  assert.ok(has("119|H.R. 7567", "pesticide_rules"), "7567 is on pesticide_rules as a tag only (no side)");
  assert.ok(!has("119|H.R. 3850", "dc_home_rule"));
  assert.ok(!has("119|H.R. 3877", "dc_home_rule"));
});
t("the migration only adds rows: no vr_measures insert, no roll call, no position, no delete", () => {
  const sql = R("netlify/database/migrations/20270101000900_vr_key_sweep_batch1.sql");
  assert.ok(!/INSERT INTO vr_measures\b/.test(sql) && !/vr_positions|vr_roll|DELETE|UPDATE /i.test(sql.replace(/--.*$/gm, "")));
  assert.equal((sql.match(/INSERT INTO vr_measure_issues/g) || []).length, 15);
  assert.ok(!/bipartisan|equity|utah-first/i.test(sql));
  for (const k of ["dc_home_rule", "pesticide_rules", "farm_programs", "food_drug_safety"]) assert.ok(sql.includes(`('${k}')`) || sql.includes(`'${k}'`), k);
});
t("the topic tags moved with the key: the tag corrections no longer name the dyes key", () => {
  const c = JSON.parse(R("db/vote-actions-tag-corrections.json")).bills;
  for (const b of ["us-118-hr-4366", "us-119-hr-3944"]) { assert.ok(c[b].add.includes("food_drug_safety"), b); assert.ok(!c[b].add.includes("food_safety"), b); }
});

// Tag-only topics (db/bill-topic-tags.json): H.R. 7567 on pesticide_rules, no side.
const labelsOf = () => { const o = {}; for (const [k, v] of Object.entries(M)) o[k] = v.label; return o; };
t("tag-only: H.R. 7567 lists pesticide_rules with no side and no effect line, and keeps its farm_programs Yea Supports", () => {
  const m = docs["119|H.R. 7567"].m;
  const p = m.find((x) => x.k === "pesticide_rules");
  assert.ok(p, "pesticide_rules on 7567");
  assert.ok(!("d" in p) && !("l" in p), "no side, no effect line");
  assert.equal(m.find((x) => x.k === "farm_programs").d, "s");
  const w = { window: {} }; vm.createContext(w); vm.runInContext(R("bill-search-index.js"), w);
  const row = w.window.PDX_BILL_SEARCH.find((r) => r[0] === "119" && r[1] === "H.R. 7567");
  assert.ok(row[5].includes("pesticide_rules"));
  assert.ok(!(row[6] && row[6].pesticide_rules), "search index carries no side for the tag");
  const bills = new Set();
  for (const r of w.window.PDX_BILL_SEARCH) if (Array.isArray(r[5]) && r[5].includes("pesticide_rules")) bills.add(r[0] + "|" + r[1]);
  assert.equal(bills.size, 6, "pesticide_rules: six unique bills");
});
t("tag-only: no score input changes (no migration, seed, corrections or effect line names the tag)", () => {
  const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
  // Later batches (e.g. batch 1A, H.R. 8800 and S. 2296) add their own bills here.
  assert.ok(Object.keys(tags).includes("119|H.R. 7567"));
  for (const f of fs.readdirSync(path.join(ROOT, "netlify/database/migrations")).filter((f) => f.endsWith(".sql"))) {
    const sql = fs.readFileSync(path.join(ROOT, "netlify/database/migrations", f), "utf8");
    for (const blk of sql.split(/\n(?=-- H\.R\. )/)) {
      if (/^-- H\.R\. 7567 · 119th · pesticide_rules/.test(blk)) assert.fail(`${f}: a pesticide_rules row block for 7567`);
    }
    assert.ok(!/INSERT INTO vr_measure_issues[\s\S]{0,300}m_farm, 'pesticide_rules'/.test(sql), `${f}: no pesticide_rules row on the farm bill`);
  }
  const seed = JSON.parse(R("db/vr-issue-seed.json")).measures.find((m) => m.number === "H.R. 7567" && m.congress === 119);
  if (seed) assert.ok(!seed.issues.some((i) => i.issueKey === "pesticide_rules"));
  assert.ok(!R("consistency.js").includes("'H.R. 7567|119|pesticide_rules'"));
});
t("tag-only: an unknown bill or topic key fails loudly, and a topic already listed is skipped", () => {
  const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || "/tmp", "ks1-tags-"));
  fs.mkdirSync(path.join(tmp, "db"));
  const write = (bills) => fs.writeFileSync(path.join(tmp, "db", "bill-topic-tags.json"), JSON.stringify({ bills }));
  const labels = labelsOf();
  write({ "119|H.R. 0": [{ k: "pesticide_rules" }] });
  assert.throws(() => applyTopicTags({}, tmp, labels), /no bill document/);
  write({ "119|H.R. 7567": [{ k: "not_a_key" }] });
  assert.throws(() => applyTopicTags({ "119|H.R. 7567": { m: [] } }, tmp, labels), /unknown topic key/);
  write({ "119|H.R. 7567": [{ k: "pesticide_rules" }] });
  const d = { "119|H.R. 7567": { m: [{ i: "x", k: "pesticide_rules", d: "s" }] } };
  assert.equal(applyTopicTags(d, tmp, labels), 0);
  assert.equal(d["119|H.R. 7567"].m[0].d, "s");
});
console.log(`test-key-sweep-batch1: ${passed} passed`);
