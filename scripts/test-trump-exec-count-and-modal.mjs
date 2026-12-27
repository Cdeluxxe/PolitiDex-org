#!/usr/bin/env node
// Presidential "0 executive actions" card count + issue modal cleanup (Dec 26 2026)
//   (a) A presidential row scored off the systematic record feed comes back lane
//       'exec' with NO execPool / execHeld / execTouched. Its evidence count must be
//       the feed's record total, never 0, and Word vs Action must not print
//       "0 executive actions". Truly empty rows still count 0; pool-backed exec
//       rows keep counting their pool.
//   (b) The issue modal no longer prints "The short version" or a separate
//       "Official Record" panel heading, and never stacks an empty Official Record
//       panel under "Formal record" — while the receipts (quoted acts and source
//       links), the multi-issue breakdown and the omnibus note stay.
//   node scripts/test-trump-exec-count-and-modal.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + " (got " + JSON.stringify(a) + ", want " + JSON.stringify(b) + ")");

// ── (a) presidential evidence count ──
{
  const FILES = ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
    "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js", "acct-spotlight-data.js",
    "say-vs-do.js", "voting-record.js", "exec-action-data.js", "exec-record.js", "consistency.js",
    "word-action.js"];
  const win = makeSandbox();
  const sandbox = vm.createContext(win);
  for (const f of FILES) vm.runInContext(readFileSync(join(ROOT, f), "utf8"), sandbox, { filename: f });
  const CS = win.PDXConsistency;
  const WA = win.PDXWordAction;
  const PID = "trump";
  const pm = win._polPositionMap(PID, win.CMP_DATA[PID]) || {};
  const stated = Object.keys(pm).filter((k) => pm[k] && pm[k].stance);
  ok(stated.length > 3, "fixture: trump has stated positions");
  const eo = (n, issue) => ({
    kind: "position", chamber: "executive", measureType: "executive_order", actionType: "executive_order",
    number: "EO " + n, title: "Executive Order " + n, date: "2025-0" + ((n % 9) + 1) + "-10", position: "issued",
    source: { url: "https://example.test/eo" + n, label: "Federal Register" },
    issues: [{ issueKey: issue, weight: 100, isPrimary: true, supportMeaning: "yea_supports" }],
  });
  const one = stated[0], three = stated[1];
  win.PDXVotingRecord._records[PID] = [eo(1, one), eo(2, three), eo(3, three), eo(4, three)];

  for (const k of [one, three]) {
    const r = CS.issueRow(PID, k);
    const ov = r.ov || {};
    eq(r.lane, "exec", "feed: " + k + " is on the exec lane");
    ok(!ov.execPool && !ov.execHeld && typeof ov.execTouched !== "number",
      "feed: " + k + " is scored off the record feed with no exec pool attached");
    ok(ov.record && ov.record.total > 0, "feed: " + k + " has ov.record.total > 0");
    ok(r.evidence.actions > 0, "feed: " + k + " evidence.actions is not 0 (got " + r.evidence.actions + ")");
    eq(r.evidence.actions, ov.record.total, "feed: " + k + " evidence.actions equals the feed's record total");
    eq(r.actions.count, ov.record.total, "feed: " + k + " actions.count equals the feed's record total");
  }
  eq(CS.issueRow(PID, one).evidence.actions, 1, "feed: the one-act issue counts 1");
  eq(CS.issueRow(PID, three).evidence.actions, 3, "feed: the three-act issue counts 3");

  let poolRows = 0;
  for (const k of stated) {
    const r = CS.issueRow(PID, k);
    const ov = r.ov || {};
    const pool = ov.execPool || ov.execHeld;
    if (r.lane !== "exec" || !pool) continue;
    poolRows++;
    eq(r.evidence.actions, ((pool.items || []).length) + ((pool.held || []).length), "pool: " + k + " still counts its exec pool");
  }
  ok(poolRows > 0, "pool: at least one pool-backed exec row was checked");

  let emptyRows = 0;
  for (const k of stated) {
    const r = CS.issueRow(PID, k);
    const ov = r.ov || {};
    if (r.lane !== "exec" || ov.execPool || ov.execHeld) continue;
    if (ov.record && ov.record.total) continue;
    if (ov.officialActions && ov.officialActions.total) continue;
    emptyRows++;
    eq(r.evidence.actions, 0, "empty: " + k + " has nothing on file and still counts 0");
  }
  ok(emptyRows > 0, "empty: at least one truly empty exec row was checked");

  const text = String(WA.sectionHtml(PID, win.CMP_DATA[PID]) || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  ok(text.length > 0, "render: the Word vs Action section renders");
  eq((text.match(/\b0 executive actions\b/g) || []).length, 0, "render: no '0 executive actions' is printed for Trump");
}

// ── (b) issue modal cleanup ──
{
  const mkEl = () => ({
    style: {}, textContent: "", innerHTML: "", hidden: false, className: "", id: "", parentNode: null,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, focus() {}, scrollIntoView() {},
    addEventListener() {}, removeEventListener() {}, remove() {},
    appendChild(c) { return c; }, querySelector: () => null, querySelectorAll: () => [],
  });
  const ctx = {
    console, JSON, Math, Date, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {},
    Promise, String, Array, Object, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, decodeURIComponent,
    requestAnimationFrame: (f) => setTimeout(f, 0), fetch: () => new Promise(() => {}),
    location: { href: "/", search: "", hash: "" }, history: { replaceState() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      readyState: "complete", head: mkEl(), body: mkEl(), documentElement: mkEl(),
      createElement: mkEl, createTextNode: mkEl, getElementById: () => null,
      querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
    },
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx; ctx.addEventListener = () => {};
  const MEMBER = "rep_modal", EMPTY = "rep_empty";
  const ISSUE = "lower_taxes";
  ctx.ISSUE_MAP = { lower_taxes: { label: "Lower Taxes" }, healthcare: { label: "Health Care" },
    border_security: { label: "Border Security" }, gun_policy: { label: "Guns" } };
  const stances = [{ issueKey: ISSUE, issueStance: "support" }];
  ctx.ISSUE_STANCE_DATA = { [MEMBER]: stances, [EMPTY]: stances };
  ctx.PROFILES = {
    [MEMBER]: { name: "Marta Solano", office: "U.S. Representative", state: "Idaho", party: "R" },
    [EMPTY]: { name: "Lee Park", party: "I" },
  };
  ctx.CMP_DATA = { [MEMBER]: {}, [EMPTY]: {} };
  ctx.window._getPhotoUrl = () => "";
  const sandbox = vm.createContext(ctx);
  for (const f of ["stance-helpers.js", "voting-record.js", "pdx-learn.js", "gaps.js", "consistency.js"]) {
    vm.runInContext(readFileSync(join(ROOT, f), "utf8"), sandbox, { filename: f });
  }
  ctx.PDXVotingRecord._records[MEMBER] = [
    { kind: "vote", rollcallId: 11, measureId: 101, number: "H.R. 1", date: "2025-07-03", action: "On Passage",
      position: "yea", isProcedural: false, title: "One Big Beautiful Bill Act",
      source: { url: "https://www.congress.gov/roll-call-vote/11", label: "Congress.gov" },
      issues: [
        { issueKey: ISSUE, weight: 100, isPrimary: true, supportMeaning: "yea_supports" },
        { issueKey: "healthcare", weight: 60, isPrimary: false, supportMeaning: "yea_opposes" },
        { issueKey: "border_security", weight: 40, isPrimary: false, supportMeaning: "yea_supports" },
      ] },
    { kind: "vote", rollcallId: 9, measureId: 109, number: "H.R. 9", date: "2025-03-11", action: "On Passage",
      position: "yea", isProcedural: false, title: "Taxpayer Relief Act",
      source: { url: "https://www.congress.gov/roll-call-vote/9", label: "Congress.gov" },
      issues: [{ issueKey: ISSUE, weight: 90, isPrimary: true, supportMeaning: "yea_supports" }] },
  ];
  ctx.PDXVotingRecord._records[EMPTY] = [];
  const C = ctx.window.PDXConsistency;
  const withActs = C.gapViewHtml(MEMBER, ISSUE);
  const noActs = C.gapViewHtml(EMPTY, "gun_policy");
  const OFFICIAL_HEADING = 'class="pdxgap-side-name"><span aria-hidden="true">🏛️</span>';
  for (const [name, html] of [["with acts", withActs], ["no acts", noActs]]) {
    ok(html.length > 0, "modal (" + name + "): renders");
    ok(html.includes('data-pdxgap-sec="record">Formal record<'), "modal (" + name + "): the Formal record section is present");
    ok(!/the short version/i.test(html), "modal (" + name + "): does not render THE SHORT VERSION");
    ok(!html.includes('class="pdxdos-h"'), "modal (" + name + "): does not render the short-version summary block");
    ok(!html.includes(OFFICIAL_HEADING), "modal (" + name + "): does not render a duplicate Official Record panel heading");
    ok(!/pdxgap-side-h[\s\S]{0,400}Official Record/.test(html), "modal (" + name + "): no panel header names the Official Record");
    ok(!html.includes('class="pdxgap-side-empty"'), "modal (" + name + "): no empty Official Record panel body");
    ok(!/undefined|\[object Object\]/.test(html), "modal (" + name + "): no broken output");
  }
  ok(withActs.includes("How this is scored"), "modal (with acts): How this is scored still renders");
  // With no quoted act, the panel may still carry the formal read ("What the record
// shows"), but never its empty-state line and never an "Official Record" heading.
ok(!noActs.includes('class="pdxgap-side-empty"'), "modal (no acts): the empty-state line of the old Official Record panel is gone");
ok(!/pdxgap-side-h/.test(noActs), "modal (no acts): no panel heading is stacked under Formal record");
const fr = noActs.indexOf('data-pdxgap-sec="record"');
  ok(withActs.includes('data-pdxgap-record-detail="1"'), "receipts: the record detail block is kept (unheaded)");
  ok(withActs.includes("congress.gov/roll-call-vote/11"),
    "receipts: each quoted vote still links to its source");
  ok(withActs.includes('rel="noopener"'), "receipts: source links still open safely");
  ok(withActs.includes('class="pdxgap-acts"'), "receipts: the quoted acts list is kept");
  ok(withActs.includes('class="pdxgap-om"'), "multi-issue: the scannable breakdown is kept");
  ok(withActs.includes("<b>Advances</b> 1 other issue") && withActs.includes("<b>Opposes</b> 1 other issue"),
    "multi-issue: Advances / Opposes rows are kept");
  ok(withActs.includes("pdxgap-om-chips"), "multi-issue: the other-issue chips are kept");
  ok(withActs.includes('class="pdxgap-side-sub pdxgap-omni"'), "omnibus: the provenance note is kept");
  ok(withActs.includes("came from multi-issue bills"), "omnibus: its count line is kept");
  ok(withActs.includes('class="pdxgap-share"') && noActs.includes('class="pdxgap-share"'),
    "share: the record-card share slot survives on both shapes");
  ok(withActs.includes("data-pdxgap-public="), "public: the Say-vs-Do side still renders");
}

if (failures.length) {
  console.error("✖ " + failures.length + " failure(s), " + passed + " passed\n");
  for (const f of failures) console.error("  • " + f);
  process.exit(1);
}
console.log("✓ " + passed + " assertions passed — presidential exec count + issue modal cleanup");
