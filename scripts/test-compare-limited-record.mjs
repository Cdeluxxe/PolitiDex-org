#!/usr/bin/env node
/**
 * test-compare-limited-record.mjs — the compare page shows a labeled Limited record
 * Source-level guard: the side-by-side table's ⚖️ Word vs Action row and the
 * comparison tray's Word vs Action line print read().limited (the profile's own
 * label, "Limited record: based on N items") for 1-2 item profiles, and never a
 * verdict word for them. No scoring change: the Bottom Line still reads full
 * reads only (publishable).
 *   node scripts/test-compare-limited-record.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

const table = R("compare-table.js"), tray = R("compare-tray.js"), wa = R("word-action.js");
ok(/return 'Limited record: based on ' \+ n \+ ' item'/.test(wa), "word-action.js still owns the label wording");
ok(/promiseBlock \+= row\('⚖️ Word vs Action'/.test(table), "side-by-side table has a ⚖️ Word vs Action row");
ok(/r\.limited && r\.limited\.label/.test(table) && /r\.limited\.pct \+ '%'/.test(table), "table row prints the limited result and its label");
ok(/r\.publishable && typeof r\.pct === 'number'/.test(table), "table row prints a full read only when publishable");
ok(/r\.limited && r\.limited\.label\) return r\.limited\.pct \+ '% · ' \+ r\.limited\.label;/.test(tray), "tray line prints the limited result and its label");
// Bottom Line / ranking untouched
ok(/if \(!r \|\| !r\.publishable \|\| r\.pct === null \|\| r\.pct === undefined\) return null;/.test(table), "Bottom Line still reads full reads only");

if (failures.length) { console.error(`✗ compare limited record: ${failures.length} failure(s)`); failures.forEach(f => console.error("  · " + f)); process.exit(1); }
console.log(`✓ compare limited record: ${passed} checks passed`);
