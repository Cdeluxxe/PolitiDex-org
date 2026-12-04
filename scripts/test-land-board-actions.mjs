#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-land-board-actions.mjs — Land Board "Board actions" (display only)
// ─────────────────────────────────────────────────────────────────────────────
// Pins:
//   1. the data file: every action cites an official source; a member's vote is
//      "pending" unless it names a real vote word; nothing reads as for/against.
//   2. the render: pending, "voted to table", escaping, safe links, Gray's quote
//      labelled a statement and shown only on his row.
//   3. isolation: board actions never reach scoring, stances, alignment, the
//      Evidence Locker, publish or promotion. No source file outside the render
//      block, the profile mount and the data file mentions them; the render code
//      itself touches none of those modules.
//   node scripts/test-land-board-actions.mjs   (no database, no network)
import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log("  ✗ " + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + " — got " + JSON.stringify(a));
const section = (t) => console.log("   ── " + t);

const data = JSON.parse(read("land-board-actions.json"));
const MEMBERS = ["mark_gordon", "chuck_gray", "megan_degenfelder", "kristi_racines", "curt_meier"];
const VOTE_WORDS = ["pending", "table", "yes", "no", "abstain", "absent"];

section("1. data file");
{
  eq(data.body.members, MEMBERS, "the five Land Board members");
  ok(Array.isArray(data.actions) && data.actions.length >= 1, "at least one action");
  const dec3 = data.actions.find((a) => a.date === "2026-12-03");
  ok(!!dec3 && dec3.action === "Tabled", "Dec 3, 2026 is logged as Tabled");
  for (const a of data.actions) {
    ok(a.id && a.date && a.item && a.action && a.body, `${a.id}: id, date, body, item and action`);
    ok((a.official || []).length >= 1 && a.official.every((l) => /^https:\/\//.test(l.url) && l.label), `${a.id}: cites an official source`);
    ok(a.official.some((l) => /drive\.google\.com|youtube\.com|lands\.wyo\.gov|wyo\.gov/.test(l.url)), `${a.id}: official sources are the Land Board's own (agenda, minutes or video)`);
    ok((a.press || []).every((l) => /^https:\/\//.test(l.url)), `${a.id}: press links are https`);
    eq(Object.keys(a.votes).sort(), [...MEMBERS].sort(), `${a.id}: an entry for each member`);
    for (const [pid, v] of Object.entries(a.votes)) {
      ok(VOTE_WORDS.includes(v.vote), `${a.id}/${pid}: vote word is one of ${VOTE_WORDS.join(", ")}`);
    }
    // Never infer a vote from news: until minutes/video are checked, every entry is pending.
    if (a.id === "2026-12-03-sblc-sulease-1178-1179") {
      ok(Object.values(a.votes).every((v) => v.vote === "pending"), "Dec 3: per-member votes stay pending until the official minutes show them");
      ok(!a.voteSource, "Dec 3: no per-member vote source claimed");
    }
    const all = JSON.stringify(a);
    ok(!/for the lease|against the lease|pro-data|anti-data|utah-first|equity/i.test(all.replace(/not a vote for or against[^"]*/i, "")), `${a.id}: never framed as for/against`);
    ok(/not a vote for or against/i.test(a.note || ""), `${a.id}: says a tabling is not a vote for or against`);
  }
  const gray = dec3.votes.chuck_gray.said;
  ok(gray && /vote no/.test(gray.text) && /statement, not a recorded vote/i.test(gray.text) && /^https:\/\//.test(gray.source.url), "Gray's words are a labelled statement with a source link");
  ok(MEMBERS.filter((m) => m !== "chuck_gray").every((m) => !dec3.votes[m].said), "only Gray has a statement");
}

section("2. rendering");
{
  const src = read("voting-record.js");
  const el = () => ({ style: {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, classList: { add() {}, remove() {}, contains() { return false; } } });
  const win = { location: { pathname: "/", search: "", hash: "" }, addEventListener() {}, matchMedia: () => ({ matches: false }), sessionStorage: { getItem: () => null, setItem() {} }, localStorage: { getItem: () => null, setItem() {} } };
  const doc = { getElementById: () => null, createElement: el, head: el(), documentElement: el(), body: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, readyState: "complete" };
  win.window = win; win.document = doc;
  const ctx = vm.createContext({ window: win, document: doc, console, setTimeout, clearTimeout, Promise, fetch: async () => ({ ok: false }), navigator: {}, history: { replaceState() {} }, location: win.location, sessionStorage: win.sessionStorage, localStorage: win.localStorage });
  let loaded = true;
  try { vm.runInContext(src, ctx); } catch (e) { loaded = false; console.log("    load error:", e.message); }
  const B = win.PDXBoardActions;
  ok(loaded && B && typeof B.rowHtml === "function", "voting-record.js exposes PDXBoardActions");
  if (B) {
    const a = data.actions[0];
    const gordon = B.rowHtml(a, "mark_gordon"), gray = B.rowHtml(a, "chuck_gray");
    ok(/Vote pending official minutes/.test(gordon) && /data-ba-vote="pending"/.test(gordon), "pending vote is printed as pending");
    ok(!/Voted to table/.test(gordon), "no vote is claimed while pending");
    ok(/Tabled/.test(gordon) && /Dec 3, 2026/.test(gordon) && /SU-1178/.test(gordon), "action, date and item");
    ok(/Official agenda/.test(gordon) && /Official meeting video/.test(gordon) && /target="_blank" rel="noopener noreferrer"/.test(gordon), "official links open safely");
    ok(/Press \(context only\)/.test(gordon), "press is labelled context only");
    ok(/Said before the motion/.test(gray) && /statement, not a recorded vote/.test(gray) && /pdx-ba-said/.test(gray) && !/pdx-ba-said/.test(gordon), "Gray's statement appears on his row only, labelled");
    ok(/data-vote="other"/.test(gordon) && !/is-yes|is-no|data-vote="(yes|no)"/.test(gordon + gray), "no green/red yes/no styling: a tabling is neither");
    const voted = B.rowHtml({ ...a, votes: { ...a.votes, mark_gordon: { vote: "table" } } }, "mark_gordon");
    ok(/Voted to table/.test(voted) && !/Vote pending/.test(voted), "a confirmed vote prints 'Voted to table'");
    const evil = B.rowHtml({ ...a, item: "<img src=x onerror=alert(1)>", official: [{ label: "x", url: "javascript:alert(1)" }] }, "mark_gordon");
    ok(!/<img/.test(evil) && /&lt;img/.test(evil) && !/javascript:/.test(evil), "item text escaped, non-http links never rendered");
    const blk = B.blockHtml(data, "curt_meier");
    ok(/Board actions/.test(blk) && /not votes in Congress or the legislature/.test(blk) && /do not count toward scores, stances or alignment/.test(blk), "header says what it is and that it is not scored");
    ok(B.blockHtml(data, "someone_else") === "" && B.blockHtml(data, "lee_zeldin") === "", "other profiles get nothing");
    eq(MEMBERS.map((m) => B.isMember(m)), [true, true, true, true, true], "gate: the five members");
    eq(["mike_lee", "harriet_hageman", "barrasso"].map((m) => B.isMember(m)), [false, false, false], "gate: nobody else");
    ok(win._renderBoardActions("mike_lee") === "" && /id="pdx-board-actions"[^>]*display:none/.test(win._renderBoardActions("curt_meier")), "shell is empty for others, hidden until data for members");
  }
}

section("3. isolation");
{
  const src = read("voting-record.js");
  const i = src.indexOf("Board actions — display only"), j = src.indexOf("window.PDXBoardActions = {");
  ok(i > 0 && j > i, "found the render block");
  const code = src.slice(i, j).replace(/\/\/[^\n]*/g, "").replace(/they do not count toward scores, stances or alignment/, "");
  ok(!/\b_records\b|issueKey|PDXConsistency|_polPositionMap|_issueRecordSummary|PDXVotingRecord|CMP_DATA|locker|stance|score|alignment|publish|promot|localStorage|sessionStorage/i.test(code), "the render code touches no records, stances, scores, alignment, Locker or storage");
  ok(!/\/api\//.test(code) && /fetch\('\/land-board-actions\.json'/.test(code), "reads only the static file; no API route");
  const mentions = [];
  const walk = (d) => {
    for (const n of readdirSync(join(ROOT, d))) {
      if (n === "node_modules" || n === ".git") continue;
      const p = join(d, n), st = lstatSync(join(ROOT, p));
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) { if (n !== "assets") walk(p); continue; }
      if (!/\.(js|mjs|ts|mts|html|json|css|toml)$/.test(n)) continue;
      const t = readFileSync(join(ROOT, p), "latin1");
      if (/land-board-actions|PDXBoardActions|_renderBoardActions|_pdxInitBoardActions|pdx-board-actions/.test(t)) mentions.push(p);
    }
  };
  walk("");
  eq(mentions.sort(), ["land-board-actions.json", "profiles-full.js", "scripts/test-land-board-actions.mjs", "voting-record.js"], "only the render, the profile mount, the data file and this test mention it");
  const nl = mentions.filter((p) => p.startsWith("netlify/"));
  ok(nl.length === 0, "no function, lib, scoring, Locker or publish code mentions it");
  const pf = readFileSync(join(ROOT, "profiles-full.js")).toString("latin1");
  ok(pf.indexOf("window._renderBoardActions(id)") > pf.indexOf("window._renderStateVotes(id, p)"), "mounts right after State legislature votes");
  ok(pf.indexOf("window._pdxInitBoardActions()") > pf.indexOf("window._pdxInitStateVotes()"), "hydrates with the other record blocks");
  ok(!/utah-first|equity/i.test(src.slice(i, j) + JSON.stringify(data)), "no banned wording");
}

console.log(`\n${failed ? "✗" : "✓"} land board actions: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
