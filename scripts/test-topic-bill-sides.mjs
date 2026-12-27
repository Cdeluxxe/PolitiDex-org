#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-topic-bill-sides.mjs — "Supports / Opposes / Neutral" on a topic's bill
// list, from the Voting Record's curated direction only
// ─────────────────────────────────────────────────────────────────────────────
//   1. A direction ("s" / "o") exists on a bill-docs issue entry ONLY where the
//      migrations' vr_measure_issues.support_meaning is yea_supports / yea_opposes,
//      and never on a key the stance engine gives no side (_RD_NO_POLE, *_balance).
//      Mandate bills, tagger output and "What's packed in" parts carry none.
//   2. /i/<key> with rated bills: Supports, Opposes, Neutral, in that order,
//      each bill in the group its stored direction says, counts that add up to
//      the whole list. Empty groups are not printed. Mixed and unrated sit under
//      Neutral. This includes no-pole and *_balance keys: the reading is a fact
//      about the bill, not a stance-engine side.
//   3. A topic with no curated Supports or Opposes reading keeps ONE ungrouped
//      list. The no-side table is not required to group rated bills.
//   4. A bill page row for a pole topic prints "Supports N · Opposes M" counted
//      from the same data; a no-side topic prints no split; the row is otherwise
//      the row it was.
//   5. Nothing new is scored: no percentage, grade or verdict word.
//
//   node scripts/test-topic-bill-sides.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { measureAddresses } from "./vr-measure-addresses.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const plain = (h) => unescape(String(h).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const SH = R("stance-helpers.js");
const NO_POLE = {};
for (const m of (/var _RD_NO_POLE = \{([\s\S]*?)\};/.exec(SH) || ["", ""])[1].replace(/\/\/.*$/gm, "").matchAll(/([A-Za-z0-9_]+)\s*:/g)) NO_POLE[m[1]] = 1;
ok(Object.keys(NO_POLE).length >= 15, "fixture: the stance engine's no-pole table was read");
// gov_balance ("Balance the Budget") is directional; every other *_balance key has no side.
const noSide = (k) => !!NO_POLE[k] || (/_balance$/.test(k) && k !== "gov_balance");

// ── 1 · where a direction comes from ────────────────────────────────────────
const SIDE = { yea_supports: "s", yea_opposes: "o" };
const index = measureAddresses(ROOT);
const curated = new Map(); // "sitting|number|key" -> "s" | "o"
for (const a of index.published) for (const [k, v] of a.dirs || []) if (SIDE[v]) curated.set(`${a.sitting}|${a.number}|${k}`, SIDE[v]);
let tagged = 0, sides = { s: 0, o: 0 };
for (const [dk, doc] of Object.entries(DOCS)) {
  for (const x of doc.m || []) {
    const id = `${dk}|${x.k}`;
    if (x.d == null) {
      ok(!curated.has(id) || noSide(x.k), `${id}: a curated direction on a pole topic is stored`);
      continue;
    }
    tagged++; sides[x.d]++;
    ok(x.d === "s" || x.d === "o", `${id}: direction is s or o`);
    ok(!noSide(x.k), `${id}: no direction on a topic with no side`);
    eq(curated.get(id), x.d, `${id}: direction is the curated support_meaning`);
  }
  if (doc.mb || doc.dv) for (const u of doc.dv || []) for (const x of u.m || []) ok(x.d == null, `${dk}: a division's issue carries no direction`);
}
ok(tagged > 500 && sides.s > 100 && sides.o > 100, `fixture: many curated directions are stored (${sides.s} supports, ${sides.o} opposes)`);
// Bills that are not in the Voting Record (the mandate pages) have none.
const vrKeys = new Set(index.published.map((a) => `${a.sitting}|${a.number}`));
for (const [dk, doc] of Object.entries(DOCS)) if (!vrKeys.has(dk)) ok(!(doc.m || []).some((x) => x.d), `${dk}: not in the Voting Record, so no direction`);

// ── 2/3 · the issue file ────────────────────────────────────────────────────
const window = { PDX_BILL_SEARCH: null, _PDX_RD_NO_POLE: NO_POLE };
const sandbox = {
  window,
  document: { getElementById() { return null; }, createElement() { return { style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, innerHTML: "" }; }, addEventListener() {}, body: { appendChild() {}, insertBefore() {} } },
  location: { hash: "", pathname: "/i/strong_defense" },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(R("bill-search-index.js"), sandbox);
vm.runInContext(R("issue-file.js"), sandbox);
const F = sandbox.window.PDXIssueFile;
const ROWS = sandbox.window.PDX_BILL_SEARCH;
const keyOf = (d) => `${d.s}|${d.n}`;
function want(key) {
  const g = { s: [], o: [], "": [] };
  for (const d of Object.values(DOCS)) { const x = (d.m || []).find((y) => y.k === key); if (x) g[x.d || ""].push(keyOf(d)); }
  return g;
}
const hrefKey = (h) => { const m = /href="\/b\/([^"/]+)\/([^"]+)"/.exec(h); return m ? decodeURIComponent(m[1]) + "|" + decodeURIComponent(m[2]) : ""; };
function groupsOf(html) {
  const out = {};
  for (const m of html.matchAll(/<div class="pdxif-topics-group" data-pdx-topic-group="(\w+)">([\s\S]*?)<\/div>/g)) {
    out[m[1]] = { html: m[2], keys: [...m[2].matchAll(/<a href="(\/b\/[^"]+)"/g)].map((a) => hrefKey(`href="${a[1]}"`)) };
  }
  return out;
}

for (const key of ["strong_defense", "israel_support", "voting_access"]) {
  const w = want(key);
  ok(w.s.length && w.o.length, `fixture: ${key} has bills on both sides`);
  const html = F._topicBills(key, ROWS);
  ok(/data-pdx-topic-grouped/.test(html), `${key}: a pole topic with rated bills is grouped`);
  const order = [...html.matchAll(/data-pdx-topic-group="(\w+)"/g)].map((m) => m[1]);
  eq(order.join(","), ["supports", "opposes", w[""].length ? "neutral" : null].filter(Boolean).join(","), `${key}: Supports, Opposes, then Neutral (only if any)`);
  const g = groupsOf(html);
  eq(g.supports.keys.slice().sort().join("\n"), w.s.slice().sort().join("\n"), `${key}: Supports holds the bills a Yea supports`);
  eq(g.opposes.keys.slice().sort().join("\n"), w.o.slice().sort().join("\n"), `${key}: Opposes holds the bills a Yea opposes`);
  ok(/<h3>Supports /.test(html) && /<h3>Opposes /.test(html), `${key}: plain group headings`);
  ok(/A Yea on these advances this topic\./.test(html) && /A Yea on these works against this topic\./.test(html), `${key}: each group says what a Yea means`);
  // the groups add up to the whole list
  const total = w.s.length + w.o.length + w[""].length;
  ok(new RegExp(`<span class="pdxif-topics-n">${total} bills</span></h2>`).test(html), `${key}: the heading still counts every bill (${total})`);
  eq(w.s.length + w.o.length + w[""].length, F._topicRows(key, ROWS).length, `${key}: the groups cover the list`);
  for (const [id, label, n] of [["supports", "Supports", w.s.length], ["opposes", "Opposes", w.o.length]]) {
    ok(new RegExp(`<h3>${label} <span class="pdxif-topics-n">${n}</span></h3>`).test(html), `${key}: ${label} counts ${n}`);
    if (n > 12) ok(new RegExp(`Show all ${n} bills`).test(g[id].html), `${key}: a long ${id} group folds after 12`);
  }
  ok(!/\d\s?%|\bscore\b|\bgrade\b|\bverdict\b/i.test(plain(html)), `${key}: no score, grade or verdict`);
}
// A bill that supports one topic and opposes another sits in each topic's own group.
{
  let both = null;
  for (const d of Object.values(DOCS)) { const ds = new Set((d.m || []).filter((x) => x.d).map((x) => x.d)); if (ds.size === 2) { both = d; break; } }
  ok(!!both, "fixture: a bill supports one topic and opposes another");
  if (both) {
    const s = both.m.find((x) => x.d === "s").k, o = both.m.find((x) => x.d === "o").k;
    ok(groupsOf(F._topicBills(s, ROWS)).supports.keys.includes(keyOf(both)), `${keyOf(both)} is under Supports on ${s}`);
    ok(groupsOf(F._topicBills(o, ROWS)).opposes.keys.includes(keyOf(both)), `${keyOf(both)} is under Opposes on ${o}`);
  }
}
// No-side topics still group when the search index carries a curated reading
// (the reading is about the bill). With nothing rated they stay one list.
const balanceKeys = [...new Set(Object.values(DOCS).flatMap((d) => (d.m || []).map((x) => x.k)).filter((k) => /_balance$/.test(k)))];
ok(balanceKeys.length >= 3, "fixture: *_balance keys have bill pages");
for (const key of [...Object.keys(NO_POLE), ...balanceKeys]) {
  const rows = F._topicRows(key, ROWS);
  const n = rows.length;
  if (!n) continue;
  const html = F._topicBills(key, ROWS);
  const rated = rows.filter((r) => r.dir === "s" || r.dir === "o");
  if (rated.length) {
    ok(/data-pdx-topic-grouped/.test(html) && (/<h3>Supports /.test(html) || /<h3>Opposes /.test(html)), `${key}: rated bills are grouped even on a no-pole or balance key`);
  } else {
    ok(!/pdxif-topics-group|data-pdx-topic-grouped/.test(html), `${key}: one ungrouped list when nothing is rated`);
  }
  eq((html.match(/<a href="\/b\//g) || []).length, n, `${key}: every bill is listed once`);
}
ok(F._topicHasPole("strong_defense") && !F._topicHasPole("states_federal_power") && F._topicHasPole("gov_balance") && !F._topicHasPole("enviro_balance") && !F._topicHasPole(""), "topicHasPole follows the engine's rule");
// the engine's table is not required to group rated bills
{
  const sb2 = { ...sandbox, window: { PDX_BILL_SEARCH: ROWS } }; sb2.globalThis = sb2;
  vm.createContext(sb2); vm.runInContext(R("issue-file.js"), sb2);
  const html = sb2.window.PDXIssueFile._topicBills("strong_defense", ROWS);
  ok(/pdxif-topics-group/.test(html), "without the no-side table, rated bills are still grouped");
}
// a row served after the snapshot (six fields) is Neutral
{
  const html = F._topicBills("strong_defense", ROWS.concat([["119", "H.R. 99999", "A bill the job just wrote", "", "House", ["strong_defense"]]]));
  ok(groupsOf(html).neutral && groupsOf(html).neutral.keys.includes("119|H.R. 99999"), "a bill served after the snapshot is Neutral, never guessed");
}
// a pole topic with no curated direction at all stays one list
{
  const rows = [["119", "H.R. 1", "x", "", "House", ["strong_defense"]], ["119", "H.R. 2", "y", "", "House", ["strong_defense"]]];
  ok(!/pdxif-topics-group/.test(F._topicBills("strong_defense", rows)), "with nothing rated there is nothing to group");
}

// ── 4 · the bill page ───────────────────────────────────────────────────────
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "topic-sides-"));
execFileSync(path.join(ROOT, "node_modules/.bin/esbuild"),
  [path.join(ROOT, "netlify/edge-functions/share-preview.ts"), "--bundle", "--platform=node", "--format=esm", `--outfile=${outDir}/sp.mjs`, "--log-level=error"],
  { stdio: ["ignore", "ignore", "inherit"] });
const EDGE = (await import(path.join(outDir, "sp.mjs"))).default;
const BILL = R("bill.html");
globalThis.fetch = async () => { throw new Error("offline"); };
async function topics(sitting, number) {
  const res = await EDGE(new Request("https://politidex.fyi/b/" + encodeURIComponent(sitting) + "/" + encodeURIComponent(number)), {
    next: async () => new Response(BILL, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }),
  });
  const html = res ? await res.text() : "";
  const block = (/<section class="pdx-bill-topics" data-pdx-bill-topics>[\s\S]*?<\/section>/.exec(html) || [""])[0];
  return { html, block, rows: [...block.matchAll(/<li data-pdx-bill-topic="([A-Za-z0-9_]+)">([\s\S]*?)(?=<li data-pdx-bill-topic="|<\/ul>(?:<\/details>)?<\/section>)/g)].map((m) => ({ key: m[1], html: m[2] })) };
}
let shownSplit = 0, checkedNoSide = 0;
for (const [dk, doc] of Object.entries(DOCS)) {
  const withD = (doc.m || []).some((x) => x.d);
  const withNoSide = (doc.m || []).some((x) => noSide(x.k));
  if (!(withD && withNoSide) && !(shownSplit < 1 && withD)) continue;
  if (shownSplit >= 3 && checkedNoSide >= 1) break;
  const [s, n] = dk.split("|");
  const { rows, block } = await topics(s, n);
  eq(rows.length, new Set((doc.m || []).map((x) => x.k)).size, `${dk}: still one row per issue`);
  for (const r of rows) {
    const w = want(r.key);
    const split = /<span class="pdx-bill-topics-split" data-pdx-topic-split="(\d+)-(\d+)-(\d+)"><span class="pdx-bill-topics-sup">Supports (\d+)<\/span> · <span class="pdx-bill-topics-neu">Neutral (\d+)<\/span> · <span class="pdx-bill-topics-opp">Opposes (\d+)<\/span><\/span>/.exec(r.html);
    if (noSide(r.key) || w.s.length + w.o.length === 0) { ok(!split, `${dk} ${r.key}: no split on a topic with no curated side`); checkedNoSide++; continue; }
    ok(!!split, `${dk} ${r.key}: a pole topic prints its split`);
    if (split) {
      eq(Number(split[4]), w.s.length, `${dk} ${r.key}: Supports N`);
      eq(Number(split[5]), w[""].length, `${dk} ${r.key}: Neutral K, the bills with no curated supports/opposes reading`);
      eq(Number(split[6]), w.o.length, `${dk} ${r.key}: Opposes M`);
      eq(Number(split[1]) + "-" + Number(split[2]) + "-" + Number(split[3]), `${split[4]}-${split[5]}-${split[6]}`, `${dk} ${r.key}: data-pdx-topic-split matches the printed counts`);
      shownSplit++;
    }
    ok(/All bills on .* \(\d+\) →/.test(unescape(r.html)), `${dk} ${r.key}: the count row is unchanged`);
  }
  ok(!/\d\s?%|\bscore\b|\bgrade\b|\bverdict\b/i.test(plain(block)), `${dk}: no score, grade or verdict on the list`);
}
ok(shownSplit >= 3 && checkedNoSide >= 1, "fixture: bill pages with a split and with a no-side topic were checked");
// The two sides use the site's support green and oppose red, at the same weight.
const IFCSS = R("issue-file.css");
ok(/data-pdx-topic-group="supports"[\s\S]{0,400}#86efac/.test(IFCSS) && /border-left: 3px solid/.test(IFCSS),
  "the Supports group is green, with a left accent");
ok(/data-pdx-topic-group="opposes"[\s\S]{0,400}#fca5a5/.test(IFCSS) && (IFCSS.match(/border-left: 3px solid/g) || []).length >= 1,
  "the Opposes group is red, at the same accent weight");
ok(/data-pdx-topic-group="neutral"[\s\S]{0,400}#cbd5e1/.test(IFCSS),
  "the Neutral group is slate");
ok(!/data-pdx-topic-group="neutral"[\s\S]{0,200}#(?:86efac|fca5a5|4ade80|f87171)/.test(IFCSS),
  "Neutral is not green or red");
// A family skin on the section must not recolor Supports, Opposes or Neutral.
// Those three keep green, red and slate (border, heading, tint) even when data-ic is set.
ok(!/\.pdxif-topics\[data-ic\] \.pdxif-topics-group\[data-pdx-topic-group\]\s*\{/.test(IFCSS),
  "the family skin does not restyle every stance group at once");
ok(!/\.pdxif-topics\[data-ic\][^{]*\[data-pdx-topic-group="supports"\][^{]*\{[^}]*var\(--pdx-ic/.test(IFCSS),
  "Supports stays green under a family skin");
ok(!/\.pdxif-topics\[data-ic\][^{]*\[data-pdx-topic-group="opposes"\][^{]*\{[^}]*var\(--pdx-ic/.test(IFCSS),
  "Opposes stays red under a family skin");
ok(!/\.pdxif-topics\[data-ic\][^{]*\[data-pdx-topic-group="neutral"\][^{]*\{[^}]*var\(--pdx-ic/.test(IFCSS),
  "Neutral stays slate under a family skin");
const BILLCSS = R("bill.html");
ok(/\.pdx-bill-topics-sup[^}]*#86efac/.test(BILLCSS) && /\.pdx-bill-topics-opp[^}]*#fca5a5/.test(BILLCSS),
  "the bill-page split colours Supports green and Opposes red");

// A mandate bill (not in the Voting Record) has no side of its own: its row only
// repeats the topic's counts, which come from the Voting Record's bills.
{
  const { rows } = await topics("119", "H.R. 8469");
  ok(rows.length > 0, "fixture: H.R. 8469 prints topic rows");
  for (const r of rows) {
    const w = want(r.key);
    const split = /<span class="pdx-bill-topics-sup">Supports (\d+)<\/span> · <span class="pdx-bill-topics-neu">Neutral (\d+)<\/span> · <span class="pdx-bill-topics-opp">Opposes (\d+)<\/span>/.exec(r.html);
    if (w.s.length + w.o.length) ok(split && Number(split[1]) === w.s.length && Number(split[2]) === w[""].length && Number(split[3]) === w.o.length, `H.R. 8469 ${r.key}: the split is the topic's own count`);
    else ok(!split, `H.R. 8469 ${r.key}: no split without a curated side`);
  }
}

if (failures.length) {
  console.error(`✗ topic bill sides: ${passed} checks passed, ${failures.length} failed`);
  for (const f of failures.slice(0, 30)) console.error("   ✗ " + f);
  process.exit(1);
}
console.log(`✓ topic bill sides: ${passed} checks passed`);
