#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-state-vote-topics.mjs — state floor votes by topic: display only
// ─────────────────────────────────────────────────────────────────────────────
// Pins:
//   1. THE RULES (scripts/state-bill-topic-rules.mjs): every key is a child of
//      one of the 13 core families; the never-tag list wins; subjects never tag
//      alone; an omnibus title stays untagged; known Wyoming titles land right.
//   2. THE FILE (db/state-bill-topics.json): generated shape, core keys only,
//      no federal ('us-') bill.
//   3. THE READ (netlify/lib/state-votes-read.ts): topics per row, topic counts,
//      the ?issue= filter, a federal key never tagged.
//   4. NEVER A SCORE: with a state-votes block present in the issue drawer,
//      issueRows, drawerTally and every other score / Locker / conflict reader
//      give byte-identical answers; the block appears in the drawer only as its
//      own labelled section; no scoring, Locker, conflict or alignment file reads
//      the topic file or the state endpoint.
//   5. RENDER: drawer rows say "<State> Legislature floor vote" and "not scored";
//      topic chips use the shared family-colour skin.
//   node scripts/test-state-vote-topics.mjs   (no database, no network)
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import * as esbuild from "esbuild";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";
import * as RULES from "./state-bill-topic-rules.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; console.log(`  ✓ ${m}`); } else { failed++; console.log(`  ✗ ${m}`); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? m : `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (s) => console.log(`\n${s}`);
const CORE = RULES.coreKeysFrom(read("alignment-tool.js"));

section("1. rules");
{
  ok(CORE.size > 100, `read ${CORE.size} core child keys from CORE_NATIONAL_ISSUES`);
  const bad = [...RULES.ruleKeys()].filter((k) => !CORE.has(k));
  eq(bad, [], "every rule key sits under one of the 13 core families");
  ok(RULES.assertRulesValid(read("alignment-tool.js")) === true, "assertRulesValid passes");
  let threw = false; try { RULES.assertRulesValid("var CORE_NATIONAL_ISSUES = [ { keys: ['water'] } ];"); } catch { threw = true; }
  ok(threw, "a rule key outside the core families fails the generator");
  const tag = (title, subjects) => RULES.tagStateBill({ title, subjects }).keys;
  eq(tag("Omnibus water bill-construction."), ["water_storage"], "omnibus water bill → water storage");
  eq(tag("State engineer-surface and ground water study."), ["water"], "ground water study → water");
  eq(tag("Fast Track Permits Act."), ["permitting_reform"], "Fast Track Permits Act → permits");
  eq(tag("Residential property tax revisions."), ["prop_tax"], "property tax → property tax relief");
  eq(tag("Wyoming energy transmission study."), ["enviro_energy"], "transmission study → energy");
  eq(tag("Economic development-rodeo museum."), [], "no strong phrase → untagged");
  eq(tag("Sex offenders-residence near child care facilities."), [], "an exclusion keeps a sex-offender bill out of child care");
  eq(tag("Suspending Rules 24(c), 35 of the Uniform Rules, so that HB 1 relating to water rights may be taken up"), [], "never-tag list wins over a topic phrase");
  eq(tag("A resolution honoring the state water engineer"), [], "honorary resolutions are never tagged");
  eq(tag("Relating to the university institute", ["Water", "Elections"]), [], "subjects alone never tag");
  ok(RULES.tagStateBill({ title: "Water rights adjudication", subjects: ["Water"] }).why.water.includes("subject:water"), "a subject confirms a title match");
  eq(tag("Water rights, property tax, concealed carry, medicaid coverage and school choice vouchers"), [], "a title matching more than MAX_KEYS topics stays untagged");
  eq(tag("An Act changing the term 'physician assistant' to 'physician associate'; relating to physician associates; relating to opioid treatment"), [], "a topic word in a later clause of a long title does not tag");
  eq(tag("An Act relating to optional municipal property tax exemptions; relating to something else"), ["prop_tax"], "a match in the leading clause of a long title still tags");
  eq(tag("Damascus, City of; ad valorem tax; provide homestead exemption"), ["prop_tax"], "a structured local title with semicolons is matched in full");
}

section("2. the generated file");
{
  const f = JSON.parse(read("db/state-bill-topics.json"));
  ok(f.version === "state-bill-topics-v1" && f.bills && typeof f.bills === "object", "file shape");
  ok(f.rules_version === RULES.RULES_VERSION, `file was generated with the current rules (${f.rules_version})`);
  const entries = Object.entries(f.bills);
  ok(entries.length > 0, `${entries.length} bills tagged`);
  ok(entries.every(([k]) => /^[a-z]{2}-[a-z0-9_]+-[a-z0-9]+$/.test(k) && !k.startsWith("us-")), "every entry is a state bill key, never a federal one");
  ok(entries.every(([, v]) => Array.isArray(v) && v.length >= 1 && v.length <= RULES.MAX_KEYS && v.every((x) => CORE.has(x))), "every key in the file is a core-family child");
}

section("3. read path");
{
  const dir = mkdtempSync(join(tmpdir(), "svt-"));
  const out = join(dir, "r.mjs");
  await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/state-votes-read.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  const R = await import(pathToFileURL(out).href);
  rmSync(dir, { recursive: true, force: true });
  R.setTopicsForTest({ "wy-2026-hb2": ["permitting_reform"], "wy-2026-sf70": ["water_storage"], "us-119-hr1": ["water"] });
  let n = 0;
  const row = (o) => ({ id: ++n, jurisdiction: "wy", chamber: "house", voteDate: `2026-03-0${n}T12:00:00Z`, billKey: "wy-2026-hb2", measureNumber: "HB 2",
    vote: "yes", voteRaw: "Aye", question: "3rd reading", result: "pass", sourceUrl: "https://wyoleg.gov/x", sourceLabel: "x", rawRef: null, ...o });
  const rows = [row(), row({ billKey: "wy-2026-sf70", measureNumber: "SF 70" }), row({ billKey: "wy-2026-sf1", measureNumber: "SF 1" })];
  const deps = { loadRows: async () => rows.slice(), loadCurated: async () => [], loadRaw: async () => null };
  const all = await R.readStateVotes(deps, "x_wy", { page: 1, pageSize: 10 });
  eq(Object.entries(all.topics).sort(), [["permitting_reform", 1], ["water_storage", 1]], "topic counts over every kept row");
  eq(all.items.map((i) => [i.bill, i.topics]).sort(), [["HB 2", ["permitting_reform"]], ["SF 1", []], ["SF 70", ["water_storage"]]], "rows carry their topics");
  const one = await R.readStateVotes(deps, "x_wy", { page: 1, pageSize: 10, issue: "water_storage" });
  ok(one.issue === "water_storage" && one.total === 1 && one.items.length === 1 && one.items[0].bill === "SF 70", "?issue= narrows to the bills under that key");
  eq(R.topicsFor("us-119-hr1"), [], "a federal bill key is never tagged, even if the table names it");
  ok(all.items.every((i) => !("score" in i) && !("direction" in i) && !("side" in i)), "rows carry no score, direction or side");
  // LSO / Open States key alignment (for the #1393 Wyoming official-feed rebase).
  eq(R.topicBillKey("2026/HB0116"), "wy-2026-hb116", "LSO 2026/HB0116 → wy-2026-hb116");
  eq(R.topicBillKey("wy-2026-hb0116"), "wy-2026-hb116", "a zero-padded Open States key collapses the same way");
  eq(R.topicBillKey("wy-2026-hb116"), "wy-2026-hb116", "an already-canonical key is unchanged");
  eq(R.topicBillKey("2026/HB0002"), "wy-2026-hb2", "LSO 2026/HB0002 → wy-2026-hb2");
  eq(R.topicBillKey("us-119-hr1"), "", "a federal bill key normalises to empty and is never tagged");
  eq(R.topicsFor("2026/HB0002"), ["permitting_reform"], "topicsFor looks up an LSO key against the Open States topic file");
  eq(R.topicsFor("2026/SF0070"), ["water_storage"], "topicsFor looks up LSO SF0070 as wy-2026-sf70");
  R.setTopicsForTest(null);
}

section("3b. Wyoming official feed: topics, ?issue=, long titles");
{
  const dir = mkdtempSync(join(tmpdir(), "svw-"));
  const ent = join(dir, "entry.ts"), out = join(dir, "w.mjs");
  writeFileSync(ent, `export * from ${JSON.stringify(join(ROOT, "netlify/lib/wy-legislature-votes.ts"))};\nexport { setTopicsForTest, topicBillKey } from ${JSON.stringify(join(ROOT, "netlify/lib/state-votes-read.ts"))};\n`);
  await esbuild.build({ entryPoints: [ent], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  const W = await import(pathToFileURL(out).href);
  rmSync(dir, { recursive: true, force: true });
  W.setTopicsForTest({ "wy-2026-hb116": ["water"], "wy-2025-sf110": ["water", "enviro_energy"], "wy-2026-hb2": ["permitting_reform"] });
  const LONG = "AN ACT relating to water; specifying that destruction of water is not beneficial use; providing for the rejection of specified applications; and providing for an effective date.";
  const data = {
    bills: { "2026/HB0116": "Destruction of water is not beneficial use.", "2025/SF0110": "Water bill.", "2026/HB0002": "Fast Track Permits Act.", "2026/HB0003": "Something else." },
    billTitles: { "2026/HB0116": LONG, "2026/HB0002": "AN ACT relating to permits; creating a fast track." },
    rolls: [
      { b: "2025/SF0110", v: 1, c: "H", d: "2025-02-25", m: "3rd Reading", r: "Passed", t: [58, 3, 1, 0, 0] },
      { b: "2026/HB0116", v: 2, c: "H", d: "2026-02-11", m: "3rd Reading", r: "Failed", t: [39, 20, 2, 0, 0] },
      { b: "2026/HB0002", v: 3, c: "H", d: "2026-02-12", m: "3rd Reading", r: "Passed", t: [50, 10, 2, 0, 0] },
      { b: "2026/HB0003", v: 4, c: "H", d: "2026-02-13", m: "3rd Reading", r: "Passed", t: [50, 10, 2, 0, 0] },
      { b: "2026/HB0116", v: 5, c: "S", d: "2026-02-14", m: "3rd Reading", r: "Failed", t: [9, 20, 2, 0, 0] },
    ],
    votes: { h_wy: { c: "H", s: "YNYY" } },
  };
  const all = W.wyStateVotesPageFrom(data, "h_wy", { page: 1, pageSize: 2 });
  eq(all.items.map((i) => i.billKey), ["wy-2026-hb3", "wy-2026-hb2"], "rows carry billKey from topicBillKey(roll.b), newest first");
  eq(Object.entries(all.topics).sort(), [["enviro_energy", 1], ["permitting_reform", 1], ["water", 2]], "topic counts are taken over the whole list, not the page");
  ok(all.total === 4 && all.hasMore === true && all.issue === null, "unfiltered: total, hasMore, issue null");
  const w = W.wyStateVotesPageFrom(data, "h_wy", { page: 1, pageSize: 1, issue: "water" });
  eq([w.total, w.hasMore, w.issue, w.items.map((i) => i.billKey)], [2, true, "water", ["wy-2026-hb116"]], "?issue= filters before paging; total and hasMore follow the filtered list");
  eq(W.wyStateVotesPageFrom(data, "h_wy", { page: 2, pageSize: 1, issue: "water" }).items.map((i) => i.billKey), ["wy-2025-sf110"], "page 2 of a topic is that topic's next vote");
  eq(W.wyStateVotesPageFrom(data, "h_wy", { page: 1, pageSize: 5, issue: "water" }).topics, all.topics, "chip counts do not change when a topic is open");
  eq(W.wyStateVotesPageFrom(data, "h_wy", { page: 1, pageSize: 5, issue: "<bad>" }).total, 4, "a malformed issue key is ignored");
  eq(W.wyStateVotesPageFrom(data, "h_wy", { page: 1, pageSize: 5, issue: "veterans" }).items, [], "a topic with no votes lists none");
  const full = W.wyStateVotesPageFrom(data, "h_wy", { page: 1, pageSize: 10 });
  const by = Object.fromEntries(full.items.map((i) => [i.billKey, i]));
  eq(by["wy-2026-hb116"].longTitle, LONG, "longTitle is the Legislature's official text, unchanged");
  ok(by["wy-2025-sf110"].longTitle === null && by["wy-2026-hb116"].subjects.length === 0, "a bill with no official long title carries null");
  eq(by["wy-2026-hb116"].topics, ["water"], "rows carry their topics");
  // The generator's Wyoming key is the same canonical key as topicBillKey.
  const wy = JSON.parse(read("db/wy-legislature-votes.json"));
  const gk = (b) => { const m = /^(\d{4})\/([A-Za-z]+)0*(\d+)([A-Za-z]*)$/.exec(b); return m ? `wy-${m[1]}-${m[2].toLowerCase()}${m[3]}${m[4].toLowerCase()}` : null; };
  ok(Object.keys(wy.bills).every((b) => gk(b) === W.topicBillKey(b)), "the generator's Wyoming bill keys equal topicBillKey for every bill on file");
  const titles = wy.billTitles || {};
  const tk = Object.keys(titles);
  ok(tk.length > 0 && tk.every((b) => b in wy.bills), `official long titles are on file for ${tk.length} of ${Object.keys(wy.bills).length} bills, all for bills with votes`);
  ok(tk.every((b) => /^(AN ACT|A (JOINT |CONCURRENT )?RESOLUTION)\b/i.test(titles[b])), "each long title is the Legislature's own 'AN ACT …' or 'A JOINT RESOLUTION …' text");
  const tf = JSON.parse(read("db/state-bill-topics.json")).bills;
  const w25 = Object.keys(tf).filter((k) => k.startsWith("wy-2025-")).length, w26 = Object.keys(tf).filter((k) => k.startsWith("wy-2026-")).length;
  ok(w25 > 0 && w26 > 0, `Wyoming 2025 (${w25}) and 2026 (${w26}) bills from the official feed are tagged`);
  ok(Object.keys(tf).filter((k) => k.startsWith("wy-")).every((k) => Object.keys(wy.bills).some((b) => gk(b) === k) || /^wy-2026-/.test(k)), "every Wyoming tag is for a bill on file (2026 Open States-only keys aside)");
}

section("4. never a score, Locker item or conflict");
{
  const FILES = ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js",
    "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "consistency.js", "voting-record.js",
    "word-action.js", "profile-spine.js", "profiles-full.js"];
  const corpus = buildCorpus(ROOT);
  const BLOCK = '<div class="pdx-sv pdx-sv-dr" data-pdxgap-sec="state-votes" data-sv-drawer="KEY">STATEBLOCK</section>';
  function boot(withBlock) {
    const win = makeSandbox();
    const ctx = vm.createContext(win);
    win.PROFILES = win.CMP_DATA;
    for (const f of FILES) { try { vm.runInContext(read(f), ctx, { filename: f }); } catch (e) { win.__err = `${f}: ${e.message}`; } }
    win.PROFILES = win.CMP_DATA;
    for (const [pid, recs] of corpus.byMember) { try { win.PDXVotingRecord.noteMember(pid, recs); } catch { /* */ } }
    if (withBlock) win.PDXStateVotes = { ...(win.PDXStateVotes || {}), drawerHtml: (pid, key) => BLOCK.replace("KEY", key) };
    else win.PDXStateVotes = { ...(win.PDXStateVotes || {}), drawerHtml: () => "" };
    return win;
  }
  const A = boot(false), B = boot(true);
  ok(!A.__err && !B.__err, `boot ${A.__err || B.__err || "ok"}`);
  const CA = A.PDXConsistency, CB = B.PDXConsistency;
  const pids = Object.keys(A.CMP_DATA).filter((p) => { try { return (CA.issueRows(p) || []).length; } catch { return false; } }).slice(0, 40);
  pids.push("harshman_wy");
  let same = 0, diff = [], shown = 0;
  for (const pid of pids) {
    let rowsA = "", rowsB = "";
    try { rowsA = JSON.stringify(CA.issueRows(pid)); rowsB = JSON.stringify(CB.issueRows(pid)); } catch (e) { rowsA = rowsB = "threw"; }
    if (rowsA !== rowsB) diff.push(`${pid} issueRows`);
    const keys = ["water", "permitting_reform", ...(JSON.parse(rowsA === "threw" ? "[]" : rowsA) || []).slice(0, 4).map((r) => r.key)];
    for (const key of keys) {
      for (const fn of ["drawerTally", "officialIssue", "saydoIssue", "issueRow"]) {
        if (typeof CA[fn] !== "function") continue;
        let a, b;
        try { a = JSON.stringify(CA[fn](pid, key)); } catch { a = "threw"; }
        try { b = JSON.stringify(CB[fn](pid, key)); } catch { b = "threw"; }
        if (a === b) same++; else diff.push(`${pid} × ${key} ${fn}`);
      }
      let h = ""; try { h = CB.gapViewHtml(pid, key) || ""; } catch { h = ""; }
      if (h.includes("STATEBLOCK")) {
        shown++;
      }
    }
  }
  eq(diff.slice(0, 10), [], `issue rows, drawer tallies, lane scores and row models are identical with state votes present (${same} reads compared)`);
  ok(shown > 0, `the state block appears in the drawer (${shown} drawers)`);
  // Source-level: nothing that scores, files evidence, finds conflicts or aligns reads the topic data.
  const readers = ["word-action.js", "say-vs-do.js", "alignment-tool.js", "related-issues.js", "profile-locker.js", "my-stances.js",
    "netlify/lib/vote-actions-core.ts", "netlify/lib/vote-actions-publish.ts", "netlify/lib/vote-actions-db.ts", "netlify/lib/vr-derive.ts"];
  for (const f of readers) ok(!/state-bill-topics|PDXStateVotes|view=state-votes/.test(read(f)), `${f} never reads state vote topics`);
  const cs = read("consistency.js");
  const hook = cs.slice(cs.indexOf("function _gapStateVotesHtml"), cs.indexOf("function _gapViewHtml"));
  ok(!/_dosTally|officialIssue|saydoIssue|_wvaActs|_gapConflictsHtml|score|locker/i.test(hook.replace(/\/\/.*$/gm, "")), "the drawer hook touches no tally, score, Locker or conflict reader");
  for (const fn of ["function _dosTally", "function _wvaActs", "function issueRows", "function _gapConflictsHtml"]) {
    const i = cs.indexOf(fn);
    const body = i >= 0 ? cs.slice(i, cs.indexOf("\n  }\n", i)) : "";
    ok(i >= 0 && !/_gapStateVotesHtml|PDXStateVotes/.test(body), `${fn.replace("function ", "")} does not read state votes`);
  }
}

section("5. render");
{
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  for (const f of ["issue-map.js", "alignment-tool.js", "issue-colors.js", "voting-record.js"]) { try { vm.runInContext(read(f), ctx, { filename: f }); } catch (e) { console.log("    load", f, e.message); } }
  const S = win.PDXStateVotes;
  ok(S && typeof S.drawerBlock === "function" && typeof S.topicsHtml === "function", "PDXStateVotes exposes drawerBlock and topicsHtml");
  if (S) {
    const it = { key: "WY-1", state: "WY", stateName: "Wyoming", vote: "no", voteWord: "No", bill: "HB 2", title: "Fast Track Permits Act.", date: "2026-02-20", chamberLabel: "Wyoming House", sourceUrl: "https://wyoleg.gov/x", sourceName: "Open States / Wyoming Legislature", topics: ["permitting_reform"] };
    const blk = S.drawerBlock({ issue: "permitting_reform", total: 1, items: [it], states: [{ code: "WY", name: "Wyoming" }], source: "Open States / Wyoming Legislature" });
    ok(/Wyoming Legislature floor votes · 1/.test(blk) && /Wyoming Legislature floor vote</.test(blk), "the drawer block and each row say Wyoming Legislature floor vote");
    const ga = S.drawerBlock({ issue: "prop_tax", total: 1, items: [{ ...it, key: "GA-1", state: "GA", stateName: "Georgia", bill: "HB 31", title: "Damascus homestead exemption", chamberLabel: "Georgia House", sourceName: "Open States / Georgia Legislature" }], states: [{ code: "GA", name: "Georgia" }], source: "Open States / Georgia Legislature" });
    ok(/Georgia Legislature floor votes · 1/.test(ga) && /Georgia Legislature floor vote</.test(ga) && !/Wyoming/.test(ga), "a Georgia member's drawer names the Georgia Legislature, not Wyoming");
    eq(S.kindLabel({ stateName: "Georgia" }), "Georgia Legislature floor vote", "kindLabel uses the row's own state");
    ok(/not votes in Congress/.test(blk) && /not scored, not in Direction Match, the Evidence Locker or any conflict line/.test(blk), "the block says it is not scored");
    ok(/data-ic="on"/.test(blk), "the drawer block wears the issue's family colours");
    const chips = S.topicsHtml({ topics: { water: 3, permitting_reform: 1, not_a_key: 9 } });
    ok(/data-sv-topic="water"[^>]*data-ic="on" style="--pdx-ic:/.test(chips) && /data-sv-topic="permitting_reform"/.test(chips), "topic chips use the shared family-colour skin");
    ok(!/not_a_key/.test(chips), "a key without a label prints no chip");
    ok(chips.indexOf('"water"') < chips.indexOf('"permitting_reform"'), "most votes first");
    eq(S.drawerHtml("harshman_wy", "<bad>"), "", "a malformed key asks nothing");
    // The drawer padding rule must close, or Chrome nests every later rule
    // (including .pdx-sv-ot) under [data-sv-drawer] and the section view
    // falls back to the browser's default details/summary size.
    const cssSrc = read("voting-record.js");
    const pad = cssSrc.match(/\.pdx-sv\.pdx-sv-dr\[data-sv-drawer\]\{[^'"]*\}/);
    ok(pad && /padding:\.6rem \.65rem;\}/.test(pad[0]) && !pad[0].includes(".pdx-sv-ot"), "Official title CSS is not nested under the drawer padding rule");
    const LT = "AN ACT relating to water; specifying that destruction of water is not beneficial use; and <b>providing</b> for an effective date.";
    const row = S.rowHtml({ ...it, longTitle: LT });
    ok(/<details class="pdx-sv-ot"><summary>Official title<\/summary><p class="pdx-sv-ot-t">AN ACT relating to water; specifying/.test(row) && !/<details[^>]*\sopen/.test(row), "a row with a long title folds it under a collapsed 'Official title' line");
    ok(row.includes("&lt;b&gt;providing&lt;/b&gt;") && !row.includes("<b>providing"), "the official title is escaped");
    ok(!/pdx-sv-ot/.test(S.rowHtml(it)) && !/pdx-sv-ot/.test(S.rowHtml({ ...it, longTitle: it.title })), "no long title (or one identical to the short title) adds no line");
  }
}

console.log(`\n${failed ? "✗" : "✓"} state vote topics: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
