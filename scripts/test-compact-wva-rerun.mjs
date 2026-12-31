#!/usr/bin/env node
// test-compact-wva-rerun.mjs — compact-wva-v3.js recomputes only when its inputs change.
//   node scripts/test-compact-wva-rerun.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(ROOT, "compact-wva-v3.js"), "utf8");
let passed = 0; const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };

ok(/function inputSig\(\)/.test(src), "an input signature is computed");
ok(/if \(!force && sig !== null && sig === lastSig\) return;/.test(src), "a scheduled pass returns early when the inputs are unchanged");
ok(/pending = setTimeout\(function \(\) \{\s*pending = 0;\s*runPass\(false\);/.test(src), "the debounced schedule goes through the input check");
ok(/if \(!relevantMutations\(list\)\) return;/.test(src), "the page watcher ignores changes inside the module's own markup");
ok(/if \(money\[i\]\.parentNode !== finChips\) finChips\.appendChild/.test(src), "finance chips already in place are not moved again (the self-trigger loop)");
ok(/if \(inputSig\(\) !== lastSig\) schedule\(\);/.test(src), "the safety timer only schedules when an input changed");
ok(!/window\.PDXDataEpoch\s*===/.test(src.slice(src.indexOf("function inputSig"), src.indexOf("function runPass"))), "the signature does not use PDXDataEpoch, which lens reads bump");
ok(/refresh: function \(\) \{[\s\S]*?runPass\(true\);/.test(src), "an explicit refresh still always runs");

if (fails.length) { console.error("✗ compact wva rerun: " + fails.join("; ")); process.exit(1); }
console.log(`✓ compact wva rerun: ${passed} checks passed`);
