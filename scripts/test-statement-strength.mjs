#!/usr/bin/env node
// Statement-strength badge: graded from the same evidence set as the stated
// "N sources" count (clear primary statements from every card on the person +
// issue key, plus Evidence Locker items), with the labels that say what they
// measure. Also: votes and state legislative journals stay out of that set,
// and the homepage office line drops a seat the roster stores twice.
//
//   node scripts/test-statement-strength.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import assert from "node:assert/strict";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { failures.push(name); console.log("  ✗ " + name + "\n     " + String(e && e.message).split("\n").join("\n     ")); }
}

function boot(extra = []) {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  const files = ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js",
    "stance-helpers.js", "issue-map.js", "consistency.js", "stance-timeline.js", ...extra];
  for (const f of files) {
    try { vm.runInContext(R(f), ctx, { filename: f }); } catch (e) { console.error("load", f, e.message); }
  }
  win.PROFILES = win.CMP_DATA;
  return win;
}

const win = boot();
const TL = win.PDXStanceTimeline;
const CS = win.PDXConsistency;
const PID = "james_talarico";
const grade = (key, pid = PID) => TL.statementStrength(pid, key);

test("the badge API is exported", () => {
  assert.equal(typeof TL.statementStrength, "function");
  assert.equal(typeof CS.statementEvidence, "function");
});

test("labels say what they measure", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(TL.STATEMENT_WORDS)), {
    repeated: "Repeated on different dates",
    one: "One sourced statement",
    unclear: "Multiple sources, dates unclear",
    changed: "Changed position",
    unsourced: "Unsourced",
  });
  const badge = TL.badgeHtml(TL.info(PID, "cannabis_reform"));
  assert.ok(!/>Thin<|>Solid</.test(badge), badge);
});

test("Talarico cannabis: campaign page Oct 2026 and his own X post Apr 2021 repeat on different dates", () => {
  assert.equal(grade("cannabis_reform").key, "repeated");
});

test("Talarico cost of living: the victory speech is a mention, so one sourced statement", () => {
  const g = grade("cost_living");
  assert.equal(g.key, "one");
  assert.equal(g.sources, 1);
});

test("Talarico school choice: the Texas House Journal vote is not a statement", () => {
  const ev = CS.statementEvidence(PID, "school_choice");
  assert.ok(ev.items.length >= 1);
  assert.ok(!ev.items.some((x) => /journals\.house\.texas\.gov|texastribune/.test(x.url)), JSON.stringify(ev.items.map((x) => x.url)));
  assert.equal(grade("school_choice").key, "one");
});

test("Talarico gun safety and public schools now cite his own campaign pages", () => {
  assert.equal(grade("gun_safety").key, "one");
  assert.equal(grade("public_schools").key, "one");
  const cards = win.ISSUE_STANCE_DATA[PID];
  assert.ok(!JSON.stringify(cards).includes("ballotpedia.org/James_Talarico"));
  assert.ok(!JSON.stringify(cards).includes("texastribune.org/2026/01/16/james-talarico"));
});

test("the badge source count matches the stated source count", () => {
  for (const c of win.ISSUE_STANCE_DATA[PID]) {
    const s = CS.statedStance(PID, c.issueKey);
    if (!s) continue;
    const n = (CS.statedStanceSources(PID, c.issueKey, s) || []).length;
    const g = grade(c.issueKey);
    assert.equal(g.sources, n, c.issueKey);
    if (n === 0) assert.equal(g.key, "unsourced", c.issueKey);
  }
});

// Fixtures on a real person id so stated stance resolves from the curated list.
function fixture(cards, locker) {
  const w = boot();
  const pid = "pdx_fixture_person";
  w.ISSUE_STANCE_DATA[pid] = cards;
  w.CMP_DATA[pid] = { name: "Fixture Person", office: "U.S. Senator", state: "Utah" };
  if (locker) w.SPOTLIGHT_DATA = Object.assign({}, w.SPOTLIGHT_DATA, { [pid]: locker });
  return { w, pid };
}
const src = (link, extra = {}) => Object.assign({ type: "campaign issue page", label: "Campaign", link }, extra);

test("two undated campaign pages count as one undated statement", () => {
  const { w, pid } = fixture([{ issueKey: "term_limits", issueStance: "support", pos: "support", text: "Term limits.",
    sources: [src("https://example-campaign.com/a"), src("https://example-campaign.com/b")] }]);
  const g = w.PDXStanceTimeline.statementStrength(pid, "term_limits");
  assert.equal(g.sources, 2);
  assert.equal(g.key, "one");
});

test("two statements on the same known date: multiple sources, dates unclear", () => {
  const { w, pid } = fixture([{ issueKey: "term_limits", issueStance: "support", pos: "support", text: "Term limits.",
    sources: [src("https://example-campaign.com/a", { date: "2026-03-01", excerpt: "one" }), src("https://x.com/fixture/status/2", { date: "2026-03-01", excerpt: "two" })] }]);
  assert.equal(w.PDXStanceTimeline.statementStrength(pid, "term_limits").key, "unclear");
});

test("the same quote repeated on the same date counts once", () => {
  const { w, pid } = fixture([{ issueKey: "term_limits", issueStance: "support", pos: "support", text: "Term limits.",
    sources: [src("https://example-campaign.com/a", { date: "2026-03-01", excerpt: "I support term limits." }), src("https://example-campaign.com/b", { date: "2026-03-01", excerpt: "I support term limits." })] }]);
  const g = w.PDXStanceTimeline.statementStrength(pid, "term_limits");
  assert.equal(g.statements, 1);
  assert.equal(g.key, "one");
});

test("sources gathered from every card on the key, not just the first", () => {
  const { w, pid } = fixture([
    { issueKey: "term_limits", issueStance: "support", pos: "support", text: "Narration with no source." },
    { issueKey: "term_limits", issueStance: "support", pos: "support", text: "Term limits.", sources: [src("https://example-campaign.com/a", { date: "2026-03-01" }), src("https://x.com/fixture/status/9", { date: "2024-01-05" })] },
  ]);
  assert.equal(w.PDXStanceTimeline.statementStrength(pid, "term_limits").key, "repeated");
});

test("a stated position with only secondary sources is Unsourced", () => {
  const { w, pid } = fixture([{ issueKey: "term_limits", issueStance: "support", pos: "support", text: "Term limits.",
    source: { label: "Ballotpedia", url: "https://ballotpedia.org/Fixture" },
    sources: [src("https://www.texastribune.org/2026/01/01/x/", { type: "news article" })] }]);
  const g = w.PDXStanceTimeline.statementStrength(pid, "term_limits");
  assert.equal(g.key, "unsourced");
  const badge = w.PDXStanceTimeline.badgeHtml(w.PDXStanceTimeline.info(pid, "term_limits"));
  assert.match(badge, />Unsourced</);
});

test("Locker items count, by the day stated and not the capture day", () => {
  const { w, pid } = fixture([{ issueKey: "term_limits", issueStance: "support", pos: "support", text: "Term limits.",
    sources: [src("https://example-campaign.com/a", { date: "2026-03-01" })] }], [
    { issueKey: "term_limits", date: "Nov 24, 2026", source: { url: "https://x.com/fixture/status/77", label: "X" },
      pipeline: { position: "support", strength: "strong", source_type: "social media post", excerpt: "Term limits now", statement_date: "2022-05-05", statement_date_source: "page" } },
    { issueKey: "term_limits", date: "Nov 24, 2026", source: { url: "https://example-campaign.com/mention", label: "Campaign" },
      pipeline: { position: "no clear position", strength: "mention", source_type: "campaign issue page" } },
  ]);
  const g = w.PDXStanceTimeline.statementStrength(pid, "term_limits");
  assert.equal(g.sources, 2, JSON.stringify(g));
  assert.deepEqual(JSON.parse(JSON.stringify(g.dates)), ["2022-05-05", "2026-03-01"]);
  assert.equal(g.key, "repeated");
});

test("votes and state legislative journals are not stated sources", () => {
  const { w, pid } = fixture([{ issueKey: "term_limits", issueStance: "support", pos: "support", text: "Term limits.",
    sources: [src("https://example-campaign.com/a"),
      { type: "recorded vote (Texas House Journal)", label: "journals.house.texas.gov — recorded vote", link: "https://journals.house.texas.gov/hjrnl/89r/html/89RDAY46FINAL.HTM" },
      { type: "vote", label: "House Clerk", link: "https://clerk.house.gov/Votes/202511" },
      { type: "journal", label: "Senate journal", link: "https://journals.senate.texas.gov/sjrnl/89r/pdf/89RSJ01-01.PDF" }] }]);
  const s = w.PDXConsistency.statedStance(pid, "term_limits");
  const list = w.PDXConsistency.statedStanceSources(pid, "term_limits", s) || [];
  assert.deepEqual(JSON.parse(JSON.stringify(list.map((x) => x.url))), ["https://example-campaign.com/a"]);
});

// Office line
{
  const w = boot(["profile-card.js"]);
  const line = (p) => w.PDXProfileCard.read ? null : null;
  const src = R("profile-card.js");
  const a = src.indexOf("  function dedupeOfficeLine(line) {");
  const b = src.indexOf("\n  }\n", a) + 4;
  const dedupe = new Function(src.slice(a, b) + "; return dedupeOfficeLine;")();
  test("Ossoff's office line says the seat once", () => {
    assert.equal(dedupe("U.S. Senator — Georgia · Georgia — U.S. Senate · Georgia"), "U.S. Senator — Georgia");
    assert.equal(dedupe("U.S. Senate — 2026 Democratic Nominee (Texas) · Texas — U.S. Senate · Texas"), "U.S. Senate — 2026 Democratic Nominee (Texas)");
  });
  test("an identical repeated piece is dropped", () => {
    assert.equal(dedupe("Mayor of Sandy · Sandy, Utah · Sandy, Utah"), "Mayor of Sandy · Sandy, Utah");
  });
  test("a normal state suffix stays", () => {
    assert.equal(dedupe("Utah State Senator · District 5 · Utah"), "Utah State Senator · District 5 · Utah");
    assert.equal(dedupe("U.S. Representative — Mississippi (2nd District) · Mississippi"), "U.S. Representative — Mississippi (2nd District) · Mississippi");
    assert.equal(dedupe("U.S. Senator · Georgia"), "U.S. Senator · Georgia");
  });
  void line;
}

console.log((failures.length ? "✗" : "✓") + " statement strength: " + passed + " passed, " + failures.length + " failed");
if (failures.length) process.exitCode = 1;
