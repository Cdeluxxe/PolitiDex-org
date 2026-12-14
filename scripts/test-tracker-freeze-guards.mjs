#!/usr/bin/env node
/**
 * test-tracker-freeze-guards.mjs — source guards for the /tracker freeze fix.
 *   • voting-record.js stamps _rateLimitedUntil on a 429 (Retry-After aware)
 *   • consistency.js caps the warm queue and backs off while rate-limited
 *   • compare-hub.js reads each member's Word vs Action depth once per sort
 *   • compare-table.js finds race peers from a state index, not a full roster scan
 *   node scripts/test-tracker-freeze-guards.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const vr = R("voting-record.js"), cons = R("consistency.js"), hub = R("compare-hub.js"), tbl = R("compare-table.js");
ok(/r\.status === 429/.test(vr) && /_rateLimitedUntil/.test(vr) && /retry-after/.test(vr), "voting-record.js does not stamp _rateLimitedUntil from Retry-After on a 429");
ok(/WARM_QUEUE_CAP\s*=\s*\d+/.test(cons) && /_queue\.length >= WARM_QUEUE_CAP/.test(cons), "consistency.js queueWarm has no cap");
ok(/rateLimitedFor\(\)/.test(cons) && /_rateLimitedUntil/.test(cons), "consistency.js pump does not back off while rate-limited");
ok(/announceWarm\(/.test(cons) && !/dispatchEvent\(new CustomEvent\('pdx-consistency-warm', \{\s*detail: \{ pid: pid/.test(cons), "consistency.js still dispatches warm events inline per result");
ok(/_depthOf\[pid\] = _waDepth\(pid\)/.test(hub) && !/pids\.sort\(function\(a, b\) \{ return _waDepth\(/.test(hub), "compare-hub.js sort still calls _waDepth inside the comparator");
ok(/function _cmpStateIndex\(\)/.test(tbl) && /_cmpStateIndex\(\)\[sc\]/.test(tbl), "compare-table.js _cmpFindRacePeers does not use the state index");
if (failures.length) { console.error(`✗ tracker freeze guards: ${failures.length} failure(s)`); failures.forEach(f => console.error("  · " + f)); process.exit(1); }
console.log(`✓ tracker freeze guards: ${passed} checks passed`);
