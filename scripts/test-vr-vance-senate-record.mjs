#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-vr-vance-senate-record.mjs — J.D. Vance's U.S. Senate voting record
// ─────────────────────────────────────────────────────────────────────────────
// Vance (LIS S421, Bioguide V000137) served in the Senate 2023-01-03 → 2025-01-10.
// His profile had 0 voting-record rows because he was never admitted to the roster
// ceiling, so the ingest could not attribute any Senate roll to him. This checks:
//   1. vance is admitted (wave vance_senate_record_dec2026), named in SEED_SLUGS as
//      V000137, and db/vr-member-map.json maps V000137 → vance, with the roster
//      count matching the admitted slugs;
//   2. the migration 20270101001054_vr_vance_senate_votes.sql writes exactly 48
//      cells (22 nay, 14 yea, 12 not voting; is_party NULL on every not-voting cell),
//      every insert is ON CONFLICT (rollcall_id, politician_id) DO NOTHING, every
//      roll is looked up (never created), 119/1 roll 2 is not written, and the SQL
//      touches no measure, roll call, issue mapping or weight column;
//   3. the migration sorts after every migration that preceded it.
//
//   node scripts/test-vr-vance-senate-record.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; } else { fail++; console.log("  ✗ " + msg); } };
const eq = (a, b, msg) => ok(a === b, `${msg} (got ${JSON.stringify(a)}, expected ${JSON.stringify(b)})`);

console.log("1 · roster admission and member map");
const admitted = JSON.parse(read("db/vr-roster-admitted.json"));
const waveSlugs = Object.values(admitted.waves).flatMap((w) => (Array.isArray(w) ? w : []));
ok(Array.isArray(admitted.waves.vance_senate_record_dec2026), "wave vance_senate_record_dec2026 exists");
ok((admitted.waves.vance_senate_record_dec2026 || []).includes("vance"), "vance is admitted in wave vance_senate_record_dec2026");
eq(waveSlugs.filter((s) => s === "vance").length, 1, "vance is admitted exactly once");
eq(admitted.count, waveSlugs.length, "roster count matches the admitted slugs");
ok(/\bvance:\s*"V000137"/.test(read("scripts/vr-gen-member-map.mjs")), "SEED_SLUGS names vance → V000137");
const mm = JSON.parse(read("db/vr-member-map.json"));
eq(mm.map.V000137, "vance", "member map V000137 → vance");
eq(mm.count, admitted.count, "member map count matches roster count");
const row = (mm.members || []).find((m) => m.slug === "vance");
ok(row && row.bioguide === "V000137" && row.chamber === "senate" && row.state === "OH", "members list carries vance (V000137, senate, OH)");

console.log("2 · migration SQL");
const MIG = "netlify/database/migrations/20270101001054_vr_vance_senate_votes.sql";
const sql = read(MIG);
const inserts = [...sql.matchAll(/INSERT INTO vr_member_votes \(rollcall_id, politician_id, position, is_party\) VALUES\s*\n\s*--[^\n]*\n\s*\(rc, '([a-z_]+)', '([a-z_]+)', (NULL|'[a-z_]+')\)\s*\n\s*(ON CONFLICT[^;]*);/g)];
eq(inserts.length, 48, "48 vr_member_votes inserts");
ok(inserts.every((m) => m[1] === "vance"), "every insert is for vance");
ok(inserts.every((m) => m[4].replace(/\s+/g, " ") === "ON CONFLICT (rollcall_id, politician_id) DO NOTHING"), "every insert is ON CONFLICT (rollcall_id, politician_id) DO NOTHING");
const pos = inserts.map((m) => m[2]);
eq(pos.filter((p) => p === "nay").length, 22, "22 nay");
eq(pos.filter((p) => p === "yea").length, 14, "14 yea");
eq(pos.filter((p) => p === "not_voting").length, 12, "12 not voting");
ok(inserts.every((m) => (m[2] === "not_voting" ? m[3] === "NULL" : /^'(with_party|against_party)'$/.test(m[3]))), "is_party is NULL exactly on not-voting cells");
const rolls = [...sql.matchAll(/-- senate (\d+)\/(\d+) roll (\d+) ·/g)].map((m) => `${m[1]}/${m[2]}/${m[3]}`);
eq(rolls.length, 48, "48 roll headers");
eq(new Set(rolls).size, 48, "no roll repeated");
eq(rolls.filter((r) => r.startsWith("118/")).length, 47, "47 rolls from the 118th Congress");
ok(rolls.includes("119/1/1"), "119/1 roll 1 (Jan 9, 2025) is written");
ok(!rolls.includes("119/1/2"), "119/1 roll 2 (after his resignation) is not written");
const lookups = [...sql.matchAll(/SELECT id INTO rc FROM vr_rollcalls/g)].length;
eq(lookups, 48, "each cell looks up an existing roll");
const body = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
ok(!/INSERT INTO vr_(rollcalls|measures|measure_issues|positions)\b/.test(body), "creates no roll call, measure, issue mapping or position");
ok(!/\b(UPDATE|DELETE|ALTER|CREATE|DROP|TRUNCATE)\b/i.test(body), "no UPDATE/DELETE/DDL");
ok(!/\bweight|is_primary|isPrimary|weightLevel/i.test(body), "no weight or primary column touched");
ok(!/DO UPDATE/i.test(body), "never overwrites a stored vote");

console.log("3 · migration ordering");
const names = readdirSync(join(ROOT, "netlify/database/migrations")).sort();
ok(names.includes("20270101001054_vr_vance_senate_votes.sql"), "migration file present");
const before = names.filter((n) => n < "20270101001054");
ok(before[before.length - 1].startsWith("20270101001053"), "numbered right after 20270101001053");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
