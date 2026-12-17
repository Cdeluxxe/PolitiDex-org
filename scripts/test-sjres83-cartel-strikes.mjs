#!/usr/bin/env node
// test-sjres83-cartel-strikes.mjs — pins the S.J.Res. 83 (119th) cartel_strikes row:
//   1. one new weight-70, non-primary, yea_opposes row on cartel_strikes, in the
//      migration, the seed mirror, bill-docs, the search index and the projection;
//   2. its three older rows (restraint w100 primary, war_powers w70, strong_defense
//      w55) are unchanged, and the migration writes no position, roll call or vote;
//   3. roll 119/1/555 (48-51) maps 97 members: 48 yeas (Opposes), 49 nays (Supports);
//   4. no other measure carrying cartel_strikes has a roll call, so nobody reaches
//      the two-act minimum on the key yet.
//   node scripts/test-sjres83-cartel-strikes.mjs   (no database, no network)
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { measureAddresses } from "./vr-measure-addresses.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const SQL = R("netlify/database/migrations/20270101000300_vr_sjres83_cartel_strikes.sql");
const CODE = SQL.split("\n").filter((l) => !l.startsWith("--")).join("\n");
ok(/number = 'S\.J\.Res\. 83'/.test(CODE) && /'cartel_strikes', 70, false, 'yea_opposes'/.test(CODE), "migration: S.J.Res. 83 cartel_strikes w70 non-primary yea_opposes");
ok(/NOT EXISTS \(SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cartel_strikes'\)/.test(CODE), "migration is guarded by NOT EXISTS");
ok((CODE.match(/INSERT INTO/g) || []).length === 1 && !/INSERT INTO vr_(positions|roll_calls|votes|measures)\b/i.test(CODE) && !/\b(UPDATE|DELETE)\b/i.test(CODE), "migration inserts exactly one vr_measure_issues row and writes no position, roll call, vote or measure");
ok(/pack-generation: derived/.test(SQL), "migration declares pack-generation: derived");
ok(!/\b(Democrat|Republican|bipartisan)/i.test(SQL), "no party labels in the migration");
const seed = JSON.parse(R("db/vr-issue-seed.json")).measures;
const m = seed.find((x) => x.number === "S.J.Res. 83" && x.congress === 119);
const rows = Object.fromEntries(m.issues.map((i) => [i.issueKey, i]));
ok(rows.cartel_strikes && !("weight" in rows.cartel_strikes) && !("isPrimary" in rows.cartel_strikes) && rows.cartel_strikes.supportMeaning === "yea_opposes" && /^https:\/\/www\.govinfo\.gov\//.test(rows.cartel_strikes.sourceUrl), "seed mirror row is sourced to GovInfo");
ok(!("weight" in rows.restraint) && !("isPrimary" in rows.restraint) && rows.restraint.supportMeaning === "yea_supports", "restraint unchanged (w100 primary yea_supports)");
ok(!("weight" in rows.war_powers) && !("isPrimary" in rows.war_powers) && rows.war_powers.supportMeaning === "yea_supports", "war_powers unchanged");
ok(!("weight" in rows.strong_defense) && !("isPrimary" in rows.strong_defense) && rows.strong_defense.supportMeaning === "yea_opposes", "strong_defense unchanged");
const doc = JSON.parse(R("db/bill-docs.json")).docs["119|S.J.Res. 83"];
const x = doc.m.find((y) => y.k === "cartel_strikes");
ok(x && x.d === "o" && x.l && x.l.length <= 140 && /48-51/.test(x.l), "bill page: cartel_strikes Opposes with a line");
ok(["war_powers", "restraint", "strong_defense"].every((k) => doc.m.some((y) => y.k === k)), "bill page keeps its other three topics");
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(R("bill-search-index.js"), sb);
const row = sb.window.PDX_BILL_SEARCH.find((r) => r[0] === "119" && r[1] === "S.J.Res. 83");
ok(row && row[5].includes("cartel_strikes") && row[6] && row[6].cartel_strikes === "o", "search index carries cartel_strikes o");
const pub = new Map(measureAddresses(ROOT).published.map((a) => [`${a.sitting}|${a.number}`, a]));
ok(pub.get("119|S.J.Res. 83")?.dirs.get("cartel_strikes") === "yea_opposes", "projection carries yea_opposes");
// Roll 555
const seedVotes = JSON.parse(R("db/vr-federal-wave-f7-vote-seed.json")).votes.find((v) => v.rollNumber === 555 && v.congress === 119 && /S\.J\.Res\. 83/.test(v.question));
const yea = seedVotes.memberVotes.filter((v) => v.position === "yea").length, nay = seedVotes.memberVotes.filter((v) => v.position === "nay").length;
ok(yea === 48 && nay === 49 && yea + nay === 97, "roll 555 maps 97 judged members: 48 yea, 49 nay");
ok(seedVotes.totals.yea === 48 && seedVotes.totals.nay === 51, "roll 555 was 48-51");
// No other cartel_strikes act has a roll call.
const VOTES = readdirSync(join(ROOT, "db")).filter((f) => /vote.*seed.*\.json$/.test(f)).map((f) => R("db/" + f)).join("\n");
for (const o of seed.filter((s) => s.issues.some((i) => i.issueKey === "cartel_strikes") && s.number !== "S.J.Res. 83")) ok(!VOTES.includes(`"number": "${o.number}"`), `${o.number} (cartel_strikes) has no roll call, so no member reaches two acts yet`);
if (failures.length) { console.error(failures.join("\n")); console.error(`FAIL ${failures.length} / ${passed + failures.length}`); process.exit(1); }
console.log(`test-sjres83-cartel-strikes: ${passed} checks passed`);
