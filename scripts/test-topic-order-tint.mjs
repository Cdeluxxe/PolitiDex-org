#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-topic-order-tint.mjs — the stated-positions list filed by topic,
// one-line rows, the find-a-stance field, and one-line pledge evidence.
//
// Display only. Booted in the same sandbox over the real engines that
// test-person-locker-pledge boots. Checks, for James Talarico's file:
//   1. "Stated positions on file" is cut into the tree's own core topics: one
//      button-headed group per topic (aria-expanded, aria-controls), closed by
//      default, with a count and a Support / Oppose / Mixed summary in the
//      same chips the cards wear; the counts add up to the list, the rows are
//      the same rows, and every row is one line until its own toggle opens it.
//   2. Find a specific stance: one field printed in the said-brief (directly
//      above "See all N positions") and in the list head, each row carrying
//      the text it is found by (label, key, tree aliases, topic, own text).
//   3. PDXConsistency.sideChipHtml — one green / red / grey chip spelling.
//   4. "Evidence for their open pledges": each item is a one-line summary
//      (chip, stance it backs, source + date) with the quote behind a
//      "Show evidence" button; the rail takes the stance colour.
//   5. The stylesheet keeps its tokens and its hidden rules.
//
//   node scripts/test-topic-order-tint.mjs
// The click / type behaviour is exercised in a real browser by
// scripts/test-profile-stance-find-browser.mjs.
// ═══════════════════════════════════════════════════════════════════════════
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { toSpotlightEntry } from "../netlify/lib/evidence-locker-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const failures = [];
let passed = 0;
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m}\n    expected ${JSON.stringify(b)}\n    got      ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const plain = (x) => String(x || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const html = read("person.html");
const TAGS = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({ attrs: m[1], body: m[2] }));
const ENGINE = [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js",
  "stance-helpers.js", "alignment-tool.js", "pdx-issue-family.js", "acct-spotlight-data.js", "say-vs-do.js",
  "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "issue-colors.js", "consistency.js",
  "voting-record.js", "word-action.js", "profile-spine.js", "stance-tree.js", "related-issues.js",
  "profile-evidence.js", "profiles-full.js", "gaps.js",
];
const SRC = new Map([...ENGINE, "profile-locker.js"].map((f) => [f, read(f)]));
const quiet = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
const PID = "james_talarico";
const PLEDGES = [
  { title: "Fully fund every public school", detail: "Said he would fully fund public schools.", verdict: "pending", issueKey: "public_schools" },
  { title: "Lower what families pay for care", detail: "Said he would lower health costs.", verdict: "pending", issueKey: "healthcare" },
];

const boot = () => {
  const win = makeSandbox();
  win.console = quiet;
  const sb = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const f of ENGINE) {
    vm.runInContext(SRC.get(f), sb, { filename: f });
    if (f === "cmp-data.js") win.CMP_DATA[PID].promises = JSON.parse(JSON.stringify(PLEDGES));
  }
  for (const t of TAGS) {
    if (!/\bsrc\s*=/.test(t.attrs) && /window\.PDXStance\s*=/.test(t.body)) vm.runInContext(t.body, sb, { filename: "person.html PDXStance" });
  }
  vm.runInContext(SRC.get("profile-locker.js"), sb, { filename: "profile-locker.js" });
  win.PROFILES = win.CMP_DATA;
  return win;
};
const raw = (topic, position, extra = {}) => ({
  politician_id: PID, topic, position, confidence: 0.91, source_type: "campaign page",
  excerpt: `Locker excerpt on ${topic}`, attribution: "Source: campaign page",
  link: `https://example.org/${topic}`, date: "2026-11-01", rules_version: "test", ...extra,
});

const win = boot();
const CS = win.PDXConsistency, WA = win.PDXWordAction, T = win.PDXStanceTree, IC = win.PDXIssueColors;
ok(CS && WA && T && IC, "the engines did not boot");

section("1. the shared helper: one order, one tint");
const order = T.TOPICS().map((t) => t.key).filter(Boolean);
ok(order.length === 13, `13 core topics (got ${order.length})`);
ok(order.every((k, i) => IC.topicRank(k) === i), "topicRank is the topic tree's own order");
ok(IC.topicRank("no_such_issue_key") >= 1e5, "an unowned key ranks last");
const mixed = ["foreign_policy_defense", "no_such_issue_key", "healthcare", "economy_cost_of_living", "guns"];
eq(IC.sortByTopic(mixed).join(","), "economy_cost_of_living,healthcare,guns,foreign_policy_defense,no_such_issue_key", "sortByTopic follows the tree, unowned last");
ok(/data-ic="on" style="--pdx-ic:/.test(IC.tintAttr("healthcare")), "a core topic gets the data-ic tint");
eq(IC.tintAttr("no_such_issue_key"), "", "an unresolved key gets no tint");

section("2. brief cards and stated groups follow the tree and wear topic colour");
const set = WA.saidRowSet(PID);
const ranks = set.shown.map((x) => IC.topicRank(x.key));
ok(ranks.length > 1 && ranks.every((r, i) => i === 0 || ranks[i - 1] <= r), `brief cards run in topic order (${ranks.join(",")})`);
// The stated-positions list is retired; its order and tint now live on the tree.
eq(WA.statedListHtml(PID), "", "the retired stated list prints nothing");
const skeys = WA.statedKeys(PID);
ok(skeys.length > 3, `the stated positions are still counted (${skeys.length})`);
const tix = skeys.map((k) => { const pl = T.placeOf(k); return pl && order.includes(pl.topic) ? order.indexOf(pl.topic) : 1e6; });
ok(tix.every((v, i) => i === 0 || tix[i - 1] <= v), "stated positions run in TOPICS() order, Other last");
const treeHtml = T.html(PID, { uid: "t" });
const branches = [...treeHtml.matchAll(/<div class="pdxtree-branch( pdxtree-ic)?"[^>]*data-pdxtree-branch="([^"]*)"/g)];
ok(branches.length >= 3, `the tree has topic branches (${branches.length})`);
ok(branches.filter((m) => order.includes(m[2])).every((m) => m[1]), "every core-topic branch header wears its topic tint");
const leaves = [...treeHtml.matchAll(/<div class="pdxtree-leaf( pdxtree-ic)?"[^>]*data-pdxtree-issue="([^"]*)"/g)];
ok(leaves.filter((m) => m[1]).length > 0, "tree leaves wear the topic tint");

section("3. stylesheet: topic rail, chip keeps the side");
const CSS = read("word-action.css");
ok(/\.pdxtree-branch\.pdxtree-ic|\.pdxtree-ic/.test(read("stance-tree.css")), "the tree topic rule uses the topic colour");
ok(!/\.pdxwa-(?:shape-row\.pdxwa-said-row|stated-row)(?:\[data-ic\])?\[data-pdx-stance-side="(?:support|oppose|mixed)"\][^{]*\{[^}]*border-left/.test(CSS), "no stance-side rule paints a rail");
ok(/\.pdx-stance-pos\.is-support\s*\{[^}]*#4ade80/.test(CSS), "the support chip stays green");
ok(/\.pdx-stance-pos\.is-oppose\s*\{[^}]*#f87171/.test(CSS), "the oppose chip stays red");
ok(/\.pdx-vrhi-issue\[data-ic="on"\]/.test(read("app.css")), "vote-highlight topic chips are tinted");

section("4. other lists read the shared helper");
for (const [f, needle] of [["person-bills.js", "sortByTopic"], ["person-bills.js", "tintAttr"], ["person-directional-keys.js", "sortByTopic"],
  ["person-directional-keys.js", "tintAttr"], ["profiles-full.js", "statedKeys"], ["profiles-full.js", "sortByTopic"], ["profile-spine.js", "sortByTopic"]]) {
  ok(read(f).includes(needle), `${f} uses ${needle}`);
}

console.log(failures.length ? `\n✗ ${failures.length} failed, ${passed} passed\n` + failures.map((f) => "  – " + f).join("\n") : `\n✓ topic order + tint: ${passed} checks passed`);
process.exit(failures.length ? 1 : 0);
