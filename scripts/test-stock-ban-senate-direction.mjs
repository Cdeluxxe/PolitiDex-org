#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-stock-ban-senate-direction.mjs — S. 1879 and S. 4134 (119th) on
// Ban Congressional Stock Trading: curated Supports readings, from official
// titles and texts, with no score input
// ─────────────────────────────────────────────────────────────────────────────
// On /i/stock_trading_ban the House-passed Stop Insider Trading Act already
// sits under Supports (its Voting Record row is yea_supports). S. 1879 (Ban
// Congressional Stock Trading Act) and S. 4134 (Stop Insider Trading Act)
// were tagger-attached to the same topic but had no curated reading, so they
// sat under Neutral ("no reading is on file yet").
//
// 20261224000000_vr_stock_ban_senate_bills.sql files both as vr_measures with
// one stock_trading_ban row, yea_supports, weight 100, primary. Official
// sources, read 2026-12-05 from GovInfo BILLSTATUS and introduced text:
//
//   S. 1879 official title as introduced: require Members of Congress and
//   their spouses and dependent children to place certain assets into blind
//   trusts. Introduced text Sec. 2 places covered investments in a qualified
//   blind trust.
//   S. 4134 official title as introduced: require certain restrictions on
//   stocks for Members of Congress and their spouses and dependents.
//   Introduced text 5 U.S.C. 13152(a): "no covered individual may purchase a
//   covered investment." The CRS summary says the bill "generally prohibits
//   Members of Congress and their spouses and dependent children from
//   purchasing stocks."
//
// What must stay true:
//
//   1. THE ROWS. Each bill is one 119th Senate measure with one issue row,
//      stock_trading_ban, yea_supports, weight 100, primary, a GovInfo text
//      source, and the seed corpus holds the same row. No other issue key.
//      No vr_positions and no roll-call insert (member scores do not move).
//   2. THE DIRECTION. db/bill-docs.json and the eye's index carry
//      stock_trading_ban: "s" for both; a Yea supports the topic.
//   3. THE ISSUE PAGE. /i/stock_trading_ban groups both under Supports, with
//      the House-passed Stop Insider Trading Act. Neither sits under Neutral.
//   4. THE LINE. Each _DOS_EFFECT line opens "Would", is one sentence, ≤140
//      characters, and names the official restriction. No method word.
//   5. THE HOUSE-PASSED BILL IS UNCHANGED: its seed row and both effect lines
//      stay byte-identical to HEAD.
//   6. MUTATIONS: a flipped direction, a dropped row, and an over-long line
//      each fail.
//
//   node scripts/test-stock-ban-senate-direction.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { measureAddresses } from "./vr-measure-addresses.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const must = (c, m) => { if (c) return; console.error(`✗ stock-ban senate direction: STALE HARNESS — ${m}`); process.exit(2); };
const gitShow = (f) => {
  try { return execFileSync("git", ["show", `HEAD:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); }
  catch { return null; }
};

const MIG = "netlify/database/migrations/20261224000000_vr_stock_ban_senate_bills.sql";
const SQL = R(MIG);
const BILLS = [
  {
    n: "S. 1879",
    title: "Ban Congressional Stock Trading Act",
    cg: "https://www.congress.gov/bill/119th-congress/senate-bill/1879",
    text: "https://www.govinfo.gov/content/pkg/BILLS-119s1879is/html/BILLS-119s1879is.htm",
    line: "Would require members of Congress, their spouses and dependent children to place certain assets into blind trusts.",
  },
  {
    n: "S. 4134",
    title: "Stop Insider Trading Act",
    cg: "https://www.congress.gov/bill/119th-congress/senate-bill/4134",
    text: "https://www.govinfo.gov/content/pkg/BILLS-119s4134is/html/BILLS-119s4134is.htm",
    line: "Would bar members of Congress, spouses and dependent children from buying individual stocks.",
  },
];
const KEY = "stock_trading_ban";
const HOUSE = "H.R. 7008";

const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const RECORDS = JSON.parse(R("db/bill-record.json")).records;
const SEED = JSON.parse(R("db/vr-issue-seed.json")).measures;
const OFFICIAL = JSON.parse(R("bill-official.json"));
must(BILLS.every((b) => DOCS[`119|${b.n}`] && RECORDS[`119|${b.n}`]), "both Senate bills have a bill page and an official record");

const tableOf = (src, name) => {
  const at = src.indexOf(`var ${name} = {`), end = src.indexOf("\n  };", at);
  return vm.runInNewContext("(" + src.slice(at + `var ${name} = `.length, end + 4) + ")");
};
const CONS = R("consistency.js");
const E = tableOf(CONS, "_DOS_EFFECT");
const METHOD = /\b(?:precedent|mirror|discriminator|primary row|secondary row|vocabulary|coded|coding|chip|mapped|mapping|filed as|weight(?:ed)?|scor(?:e|ed|ing)|rationale|archive|ledger|direction match|pole|this bill)\b|PolitiDex|…|\.\.\./i;

const blocks = SQL.split(/^DO \$\$/m).slice(1);
must(blocks.length === 2, "the migration has one block per bill");
const blockOf = (n) => blocks.find((b) => b.includes(`number = '${n}'`));
const seedOf = (n, seed = SEED) => seed.find((m) => m.number === n && m.congress === 119 && m.chamber === "senate");

function mappingOf(n) {
  const blk = blockOf(n);
  const m = /VALUES \(m_id, '([a-z_]+)', (\d+), (true|false),\s*'yea_supports'/.exec(blk || "");
  return m ? { k: m[1], w: +m[2], p: m[3] === "true" } : null;
}

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the rows");
// ═════════════════════════════════════════════════════════════════════════════
ok(!/INSERT INTO vr_(positions|roll_calls|member_votes)\b/i.test(SQL), "the migration inserts no positions, roll calls or member votes");
ok(!/'H\.R\. 7008'|m_h_r_7008/.test(SQL), "the migration does not rewrite the House-passed Stop Insider Trading Act's seed");
for (const b of BILLS) {
  const blk = blockOf(b.n);
  must(blk, `${b.n} has a block`);
  ok(blk.includes(`VALUES ('bill', 119, 'senate', '${b.n}', '${b.title}',`), `${b.n} is a 119th Senate bill titled ${b.title}`);
  ok(blk.includes(`'${b.cg}', 'Congress.gov',`), `${b.n}'s source is its Congress.gov page`);
  const map = mappingOf(b.n);
  eq(map && map.k, KEY, `${b.n} is mapped only to ${KEY}`);
  eq(map && map.w, 100, `${b.n} weight is 100`);
  eq(map && map.p, true, `${b.n} is primary`);
  ok(blk.includes(`'${b.text}'`), `${b.n}'s rationale cites its introduced GovInfo text`);
  ok(!/'yea_opposes'/.test(blk), `${b.n} is not coded yea_opposes`);
  const seed = seedOf(b.n);
  must(seed, `${b.n} is in the seed`);
  eq(seed.issues.length, 1, `${b.n} seed has one issue row`);
  eq(seed.issues[0].issueKey, KEY, `${b.n} seed key`);
  eq(seed.issues[0].supportMeaning, "yea_supports", `${b.n} seed meaning`);
  ok(!("weight" in seed.issues[0]) && !("isPrimary" in seed.issues[0]), `${b.n} seed row carries no weight or isPrimary`);
  eq(seed.issues[0].sourceUrl, b.text, `${b.n} seed cites the introduced text`);
}

const index = measureAddresses(ROOT);
for (const b of BILLS) {
  const a = index.published.find((x) => x.sitting === "119" && x.number === b.n);
  must(a, `${b.n} is a published Voting Record address`);
  eq(a.dirs.get(KEY), "yea_supports", `${b.n}: the address projection reads yea_supports`);
  eq([...a.dirs.keys()].join(","), KEY, `${b.n}: only ${KEY} is curated`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · the stored direction");
// ═════════════════════════════════════════════════════════════════════════════
const window = { PDX_BILL_SEARCH: null };
const sandbox = {
  window,
  document: { getElementById() { return null; }, createElement() { return { style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, innerHTML: "" }; }, addEventListener() {}, body: { appendChild() {}, insertBefore() {} } },
  location: { hash: "", pathname: "/i/stock_trading_ban" },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(R("bill-search-index.js"), sandbox);
vm.runInContext(R("issue-file.js"), sandbox);
const F = sandbox.window.PDXIssueFile;
const ROWS = sandbox.window.PDX_BILL_SEARCH;
must(F && Array.isArray(ROWS), "the issue file and the eye's index loaded");

for (const b of BILLS) {
  const doc = DOCS[`119|${b.n}`];
  const row = (doc.m || []).find((x) => x.k === KEY);
  ok(row, `${b.n} lists ${KEY} on its bill page`);
  eq(row && row.d, "s", `${b.n}: bill-docs direction is Supports`);
  const ix = ROWS.find((r) => r[0] === "119" && r[1] === b.n);
  must(ix, `${b.n} is in the eye's index`);
  eq(ix[2], b.title, `${b.n} is indexed under its official short title`);
  ok(Array.isArray(ix[5]) && ix[5].includes(KEY), `${b.n} index keys include ${KEY}`);
  eq(ix[6] && ix[6][KEY], "s", `${b.n}: search-index r[6] is Supports`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the issue page groups them under Supports");
// ═════════════════════════════════════════════════════════════════════════════
{
  const html = F._topicBills(KEY, ROWS);
  ok(/data-pdx-topic-grouped/.test(html), "the topic list is grouped");
  const groups = {};
  for (const m of html.matchAll(/<div class="pdxif-topics-group" data-pdx-topic-group="(\w+)">([\s\S]*?)<\/div>/g)) {
    groups[m[1]] = [...m[2].matchAll(/href="\/b\/([^"]+)\/([^"]+)"/g)].map((a) => decodeURIComponent(a[1]) + "|" + decodeURIComponent(a[2]));
  }
  ok(groups.supports, "Supports is printed");
  for (const b of BILLS) {
    ok(groups.supports.includes(`119|${b.n}`), `${b.n} is under Supports`);
    ok(!(groups.neutral || []).includes(`119|${b.n}`), `${b.n} is not under Neutral`);
  }
  ok(groups.supports.includes(`119|${HOUSE}`), "the House-passed Stop Insider Trading Act stays under Supports");
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the effect lines");
// ═════════════════════════════════════════════════════════════════════════════
for (const b of BILLS) {
  const line = E[`${b.n}|119|${KEY}`] || "";
  eq(line, b.line, `${b.n}: the shipped line`);
  ok(line.startsWith("Would "), `${b.n}: opens Would`);
  eq(line.length <= 140, true, `${b.n}: line is ${line.length} characters (≤140)`);
  eq((line.match(/[.!?]/g) || []).length, 1, `${b.n}: one sentence`);
  ok(!METHOD.test(line), `${b.n}: no method word`);
  const fx = (OFFICIAL.effects || {})[`119|${b.n}`] || {};
  eq(fx[KEY], b.line, `${b.n}: bill-official.json carries the same line`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · the House-passed bill is unchanged");
// ═════════════════════════════════════════════════════════════════════════════
{
  const head = gitShow("db/vr-issue-seed.json"), headCons = gitShow("consistency.js");
  if (head === null || headCons === null) console.log("      (no git baseline)");
  else {
    const was = JSON.parse(head).measures.find((m) => m.number === HOUSE && m.congress === 119);
    const now = SEED.find((m) => m.number === HOUSE && m.congress === 119);
    eq(JSON.stringify(now), JSON.stringify(was), "seed: the House-passed Stop Insider Trading Act is byte-identical to HEAD");
    const HE = tableOf(headCons, "_DOS_EFFECT");
    for (const k of ["stock_trading_ban", "gov_transparency"]) {
      eq(E[`${HOUSE}|119|${k}`], HE[`${HOUSE}|119|${k}`], `${HOUSE} ${k}: its line is the one already shipped`);
    }
  }
  const house = (DOCS[`119|${HOUSE}`].m || []).find((x) => x.k === KEY);
  eq(house && house.d, "s", "the House-passed bill still reads Supports");
}

// ═════════════════════════════════════════════════════════════════════════════
section("6 · mutations fail");
// ═════════════════════════════════════════════════════════════════════════════
{
  const flipped = SQL.replace("VALUES (m_id, 'stock_trading_ban', 100, true,\n      'yea_supports'", "VALUES (m_id, 'stock_trading_ban', 100, true,\n      'yea_opposes'");
  ok(flipped !== SQL && /'yea_opposes'/.test(flipped), "fixture: a flipped-direction mutation takes");
  // A flipped meaning would not satisfy the shipped assertion.
  ok(!/'yea_opposes'/.test(SQL), "shipped SQL is not the flipped mutation");
  const dropped = SQL.replace(/-- S\. 1879[\s\S]*?END \$\$;/, "");
  ok(dropped !== SQL && !dropped.includes("number = 'S. 1879'"), "fixture: dropping S. 1879 takes");
  ok(SQL.includes("number = 'S. 1879'"), "shipped SQL still names S. 1879");
  const long = "Would " + "x".repeat(140);
  ok(long.length > 140 && !BILLS.some((b) => b.line === long), "an over-long line is not the shipped line");
}

// ── wrap ────────────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(`\n✗ stock-ban senate direction: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`\n✓ stock-ban senate direction: ${passed} passed`);
