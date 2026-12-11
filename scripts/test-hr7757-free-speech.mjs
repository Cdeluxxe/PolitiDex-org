// Batch 2 close call (Dec 2026): H.R. 7757 Title I, Sec. 103 scored Opposes on free_speech (migration 001009).
// Pins the row and its side, the seed mirror, the effect line, that it is not tag-only, that the migration sorts
// after 001008, and that it only adds rows.
import fs from "node:fs";
import assert from "node:assert/strict";
const R = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const MIG = "20270101001009_vr_hr7757_sec103_free_speech.sql";
const sql = R("netlify/database/migrations/" + MIG);
assert.ok(MIG > "20270101001008", "sorts after 001008");
const rows = [...sql.matchAll(/INSERT INTO vr_measure_issues[\s\S]*?VALUES \(m_id, '([a-z_]+)', 20, false, '(yea_\w+)'/g)].map((m) => [m[1], m[2]]);
assert.deepEqual(rows, [["free_speech", "yea_opposes"]]);
assert.ok(/Sec\. 103/.test(sql), "cites Sec. 103");
const body = sql.replace(/^--.*$/gm, "");
assert.ok(!/DELETE|UPDATE |vr_positions|vr_roll|dd_issue_keys/i.test(body), "only adds rows; no new keys");
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const s = seed.find((m) => m.congress === 119 && m.number === "H.R. 7757");
assert.ok(s.issues.some((i) => i.issueKey === "free_speech" && i.supportMeaning === "yea_opposes"), "mirrored in the seed");
assert.ok(R("consistency.js").includes("'H.R. 7757|119|free_speech'"), "has an effect line");
const tags = JSON.parse(R("db/bill-topic-tags.json")).bills;
assert.ok(!(tags["119|H.R. 7757"] || []).some((t) => t.k === "free_speech"), "scored, not tag-only");
assert.ok(!(tags["119|H.R. 7757"] || []).some((t) => t.k === "states_federal_power"), "Sec. 704 stays off states_federal_power");
console.log("test-hr7757-free-speech: ok");
