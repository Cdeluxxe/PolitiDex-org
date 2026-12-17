// H.R. 11235 (119th, Stop Insider Trading Act): its own PR after batch 4 held it out (#1571 → #1573).
// Pins the migration's rows (only adds; the measure only when missing), that each scored row is mirrored
// in the seed with an effect line and is not also tag-only, one side per topic, and that the official
// record pulled from the Congress.gov API (db/bill-record.json, written by scripts/fetch-bill-record.mjs in
// .github/workflows/bill-record-pull.yml) is there and says what GovInfo's BILLSTATUS says.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const DIR = "netlify/database/migrations/";
const MIG = "20270101001014_vr_hr11235_stop_insider_trading.sql";
const sql = R(DIR + MIG);
const migs = fs.readdirSync(new URL("../" + DIR, import.meta.url)).filter((f) => f.endsWith(".sql")).sort();
assert.ok(MIG > "20270101001012_vr_key_sweep_batch2.sql", "sorts after 001012");
assert.equal(migs.filter((f) => f.startsWith("20270101001014_")).length, 1, "one migration numbered 001014");
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/\b(?:DELETE|UPDATE)\b/.test(body) && !/vr_positions|vr_rollcalls|vr_member_votes|dd_issue_keys/i.test(body), "only adds rows; no votes, no new keys");
assert.equal((body.match(/INSERT INTO vr_measures\b/g) || []).length, 1, "one measure");
assert.ok(/IF m_id IS NULL THEN\s+INSERT INTO vr_measures/.test(body), "created only when missing");
assert.ok(/'H\.R\. 11235'/.test(body) && !/'H\.R\. (?!11235')\d+'/.test(body), "H.R. 11235 only");
const rows = [...body.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '(\w+)', (\d+), (true|false), '(\w+)'/g)].map((m) => [m[1], m[4], +m[2], m[3] === "true"]);
assert.deepEqual(rows, [["stock_trading_ban", "yea_supports", 100, true], ["gov_transparency", "yea_supports", 60, false]]);
assert.equal(new Set(rows.map((r) => r[0])).size, rows.length, "one side per topic");
assert.ok(rows.every((r) => /Sec\. 2 \(new 5 U\.S\.C\. 13152\([ab]\)\)/.test(body)), "each side cites its section");
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures.filter((m) => m.congress === 119 && m.number === "H.R. 11235");
assert.equal(seed.length, 1, "mirrored once in the seed");
assert.deepEqual(seed[0].issues.map((i) => [i.issueKey, i.supportMeaning]), rows.map((r) => [r[0], r[1]]));
// No weights: the seed carries no weight or isPrimary on any row.
assert.ok(seed[0].issues.every((i) => !("weight" in i) && !("isPrimary" in i)), "seed rows carry no weight or isPrimary");
const cons = R("consistency.js");
for (const [k] of rows) assert.ok(cons.includes(`'H.R. 11235|119|${k}':`), `effect line for ${k}`);
const tags = JSON.parse(R("db/bill-topic-tags.json"));
const tagged = JSON.stringify(tags).includes("H.R. 11235");
assert.ok(!tagged, "scored, so not also tag-only");
// The official record (Congress.gov API). Values checked against GovInfo BILLSTATUS-119hr11235.xml.
const rec = JSON.parse(R("db/bill-record.json")).records["119|H.R. 11235"];
assert.ok(rec, "db/bill-record.json holds the official record for 119|H.R. 11235 (run .github/workflows/bill-record-pull.yml)");
assert.equal(rec.src, "https://www.congress.gov/bill/119th-congress/house-bill/11235");
assert.equal(rec.ch, "house");
assert.equal(rec.in, "2026-12-04");
assert.deepEqual(rec.sp.filter((s) => s.r === "sponsor").map((s) => s.id), ["S001213"], "sponsor: Rep. Steil");
assert.ok(rec.sp.some((s) => s.r === "cosponsor" && s.id === "R000614"), "co-sponsor: Rep. Roy");
assert.ok(rec.a.some((a) => a.s === "introduced" && a.d === "2026-12-04"), "introduced Dec. 4, 2026");
assert.ok(rec.a.some((a) => a.s === "passed" && a.c === "house" && a.d === "2026-12-09" && /296 - 126 \(Roll no\. 346\)/.test(a.x)), "passed the House Dec. 9, 2026, 296-126");
const doc = JSON.parse(R("db/bill-docs.json")).docs["119|H.R. 11235"];
assert.ok(doc && doc.t === "Stop Insider Trading Act" && doc.st === "passed_house", "bill page: title and status from the record");
assert.ok(!/\bequity\b|bipartisan|Utah-first/i.test(sql + JSON.stringify(seed)), "copy rules");
console.log("test-hr11235: ok", JSON.stringify({ rows: rows.length, sponsors: rec.sp.length, actions: rec.a.length, status: doc.st }));
