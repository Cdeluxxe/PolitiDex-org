// Topic slots use the topic's actual match percentage, not its label
// (Colt, Dec 28 2026: "We got rid of that and it should be the actual").
// All Actions is the action-count-weighted blend of Focused and Multi-Topic.
import fs from "fs";
import vm from "vm";
import path from "path";
import { fileURLToPath } from "url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const ctx = { window: {}, globalThis: {} };
ctx.window = ctx; ctx.globalThis = ctx;
vm.runInNewContext(fs.readFileSync(path.join(root, "wva-branch-fair.js"), "utf8"), ctx, { filename: "wva-branch-fair.js" });
const BF = ctx.PDXBranchFair;

// Trump states_federal_power, Focused: test.score 83, token mixed.
const one = BF.topicEqualScore([{ issueKey: "states_federal_power", test: { score: 83, token: "mixed", judged: 6 } }]);
ok(Math.abs(one.slots[0].value - 0.83) < 1e-9, "topic with test.score 83 and token mixed contributes 0.83 (got " + one.slots[0].value + ")");
ok(one.slots[0].bucket === "mixed", "the mixed token still names the bucket");
ok(one.pct === 83, "single 83% mixed topic scores 83%, not 50%");

const contra = BF.topicEqualScore([{ issueKey: "states_federal_power", test: { score: 63, token: "contradicts", judged: 16 } }]);
ok(Math.abs(contra.slots[0].value - 0.63) < 1e-9, "topic with test.score 63 and token contradicts contributes 0.63");
ok(contra.slots[0].bucket === "contradicts", "the contradicts token still names the bucket");

const top = BF.topicEqualScore([{ issueKey: "a", score: 71, token: "mixed" }]);
ok(Math.abs(top.slots[0].value - 0.71) < 1e-9, "entry.score 71 is used when test.score is absent");
const ratio = BF.topicEqualScore([{ issueKey: "a", token: "mixed", aligned: 5, total: 6 }]);
ok(Math.abs(ratio.slots[0].value - 5 / 6) < 1e-9, "aligned/total is used when no score exists");
const pct = BF.topicEqualScore([{ issueKey: "a", token: "mixed", pct: 64 }]);
ok(Math.abs(pct.slots[0].value - 0.64) < 1e-9, "pct is used when no score or aligned/total exists");
const tok = BF.topicEqualScore([{ issueKey: "a", test: { token: "mixed" } }]);
ok(tok.slots[0].value === 0.5, "token is the fallback only when no numeric score exists");

// Blend: All = (F*nF + M*nM)/(nF+nM), and sits between the lenses.
const src = fs.readFileSync(path.join(root, "wva-branch-fair.js"), "utf8");
ok(/var ALL_LENS_RULE = 'weighted';/.test(src), "All Actions uses the action-count-weighted blend");

if (fails) { console.log(fails + " failed"); process.exit(1); }
console.log("all passed");
