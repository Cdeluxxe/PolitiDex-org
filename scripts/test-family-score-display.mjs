#!/usr/bin/env node
// test-family-score-display.mjs — scores plan, phase 1 (Colt approved). DISPLAY ONLY.
//   A topic (family) score is read from issues Direction Match already tested, same formula, same two
//   floors inside the family, and it prints only inside an OPEN branch of the tree, unfiltered and
//   unsearched. The closed face stays counts-only. Nothing feeds a verdict, publish or promotion rule.
//   node scripts/test-family-score-display.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const BASE = ["cmp-data.js","politician-stances-core.js","politician-stances-ext.js","state-senate-stances.js","stance-helpers.js","alignment-tool.js","pdx-issue-family.js","acct-spotlight-data.js","say-vs-do.js","exec-action-data.js","exec-record.js","exec-record-ui.js","issue-colors.js","consistency.js","voting-record.js","word-action.js","profile-spine.js"];
function boot(tree) { const win = makeSandbox(); const ctx = vm.createContext(win); win.PROFILES = win.CMP_DATA; for (const f of BASE.concat(tree ? ["stance-tree.js"] : [])) vm.runInContext(R(f), ctx, { filename: f }); win.PROFILES = win.CMP_DATA; return win; }
let passed = 0; const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const must = (c, m) => { if (c) { passed++; return; } console.error("✗ family score: " + m); process.exit(2); };

const PID = "barrasso";
const probe = boot(true);
const stance = {};
probe.PDXConsistency.issueRows(PID).forEach((r) => { if (r.stance && r.stance.key) stance[r.key] = r.stance.key; });
const sup = Object.keys(stance).filter((k) => (stance[k] === "support" || stance[k] === "oppose") && probe.coreIssueForKey(k));
const byCore = {}; sup.forEach((k) => { (byCore[probe.coreIssueForKey(k).key] = byCore[probe.coreIssueForKey(k).key] || []).push(k); });
const big = Object.keys(byCore).sort((a, b) => byCore[b].length - byCore[a].length)[0];
must(byCore[big] && byCore[big].length >= 3, "fixture: barrasso needs three Supports/Opposes stances in one family");
const FAM = big, KEYS = byCore[big].slice(0, 3);
const vote = (n, key, pos) => ({ kind: "vote", rollcallId: 800 + n, measureId: 1800 + n, number: "H.R. " + (400 + n), date: "2025-0" + ((n % 9) + 1) + "-11", action: "On Passage", position: pos, isProcedural: false, title: "Measure " + n, source: { url: "https://www.congress.gov/roll-call-vote/" + (800 + n), label: "Congress.gov" }, issues: [{ issueKey: key, weight: 100, isPrimary: true, supportMeaning: "yea_supports" }] });
const SEED = []; let n = 0;
KEYS.forEach((k) => { for (let i = 0; i < 8; i++) SEED.push(vote(n++, k, stance[k] === "support" ? "yea" : "nay")); });

const A = boot(true), B = boot(false);
[A, B].forEach((w) => w.PDXVotingRecord.noteMember(PID, JSON.parse(JSON.stringify(SEED))));
const WA = A.PDXWordAction;
const before = JSON.stringify(B.PDXWordAction.read(PID, B.CMP_DATA[PID]));
const fs = WA.familyScores(PID);
const f = fs.filter((x) => x.key === FAM)[0];
must(!!f, "the seeded family has a family row");
ok(f.tested >= 3, "three tested issues in the family");
eq(f.publishable, true, "family clears the 3-item / weight-4 floors");
const r = WA.read(PID, A.CMP_DATA[PID]);
const mine = r.tested.filter((t) => A.coreIssueForKey(t.issueKey).key === FAM);
eq(f.tested, mine.length, "family tested count is the headline's own tested set, filtered to the family");
eq(f.pct, WA.directionPct(f.counts, f.tested), "same formula as the headline");
eq(f.pct, 100, "all Backed up reads 100%");
// floors
fs.forEach((x) => { if (x.tested < 3 || x.weight < 4 || !r.publishable) eq(x.pct, null, `${x.key}: under the floors prints no number`); });
// display only: nothing moved
eq(JSON.stringify(WA.read(PID, A.CMP_DATA[PID])), before, "read() is byte-identical with the module's family call made");
eq(JSON.stringify(Object.keys(WA.read(PID, A.CMP_DATA[PID])).sort()), JSON.stringify(Object.keys(JSON.parse(before)).sort()), "read() gained no key");
// tree: open branch only
const T = A.PDXStanceTree;
const html = T.html(PID, { uid: "t", open: [FAM] });
const panelOf = (h, k) => { const i = h.indexOf(`data-pdxtree-branch="${k}"`); return i < 0 ? "" : h.slice(i).split('<div class="pdxtree-branch')[0]; };
const panel = panelOf(html, FAM);
ok(/class="pdxtree-fam"/.test(panel), "an open branch with a number prints the topic line");
ok(panel.includes(f.pct + "%"), "…with the family figure");
ok(/topic score/.test(panel), "…in plain words");
const face = [...html.matchAll(/<button type="button" class="pdxtree-bface"[\s\S]*?<\/button>/g)].map((m) => m[0]);
// Dec 29, 2026: Colt asked for the percentage on the node face itself.
ok(face.some((x) => x.includes('data-pdxtree-nodepct="' + FAM + '"') && x.includes(f.pct + "%")), "the node face carries the percentage");
ok(!/pdxwa-|pdxst-pct/.test(html), "the tree borrows no Word vs Action markup");
eq((html.match(/class="pdxtree-fam"/g) || []).length, fs.filter((x) => x.pct !== null).length, "one line per family that earned a number, no more");
// filters and search print none
const filt = T.html(PID, { uid: "t", open: [FAM], filter: "aligns" });
ok(!/class="pdxtree-fam"/.test(filt), "a filter chip hides the topic line (the rows no longer match it)");
const srch = T.html(PID, { uid: "t", query: KEYS[0].replace(/_/g, " ") });
ok(!/class="pdxtree-fam"/.test(srch), "a search hides the topic line");
// colour: the line sits inside the branch that already wears the family colour
ok(/--pdx-ic/.test(html.slice(html.indexOf(`data-pdxtree-branch="${FAM}"`) - 400, html.indexOf(`data-pdxtree-branch="${FAM}"`) + 50)), "the branch (and so the line) paints from the family colour");
// no other file reads it
["consistency.js", "voting-record.js", "stance-helpers.js", "profile-spine.js"].forEach((file) => ok(!/familyScores/.test(R(file)), `${file} does not read the family score`));
ok(!/familyScores/.test(R("word-action.js").replace(/function familyScores[\s\S]*?\n  }\n/, "").replace(/familyScores: familyScores,/, "").replace(/\/\/[^\n]*familyScores[^\n]*\n/g, "")), "word-action.js itself never calls it (publish, verdict and gate code ignore it)");

if (fails.length) { console.error("✗ family score: " + fails.length + " failed"); fails.forEach((x) => console.error("  • " + x)); process.exit(1); }
console.log(`✓ family score: all ${passed} assertions passed — display only, open branch only, same floors`);
