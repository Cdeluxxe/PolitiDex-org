#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-wva-bill-focus-lens.mjs — 3-way Word vs Action Bill-Focus Lens Toggle
// ─────────────────────────────────────────────────────────────────────────────
// Verifies:
//   1. Engine default lens stays 'all' (unfiltered, identical to baseline scoring);
//      the profile's compact WvA header lands on 'all' (All Votes / All Actions
//      combined) — Dec 22, 2026, Colt: default to All Actions combined.
//   2. Distinct topic breadth per measure (NO weights ever; 1–2 = Focused,
//      3+ = Bundled; union across repeated rollcalls of the same bill).
//   3. billFocusCounts(pid) is lens-invariant and accurate.
//   4. Switching lenses updates PDXVotingRecord.memberRecords, PDXWordAction.read,
//      PDXConsistency.profileCounts, and PDXStanceTree.leaf live via PDXDataChanged.
//   5. withBillFocusLens restores prior lens even when fn throws.
//   6. Zero-vote lens handling (disabled pill + auto-reset to 'all').
//   7. Compact WvA header DOM toggle & stance card refresh (including 0-vote
//      issues in a lens and Evidence Locker node preservation).

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; }
  else { fail++; console.error("  ✗", msg); }
}
function eq(a, b, msg) {
  if (a === b) { pass++; }
  else { fail++; console.error("  ✗", msg, "(got:", a, "expected:", b, ")"); }
}

const MODULES = [
  "cmp-data.js",
  "politician-stances-core.js",
  "politician-stances-ext.js",
  "state-senate-stances.js",
  "stance-helpers.js",
  "alignment-tool.js",
  "pdx-issue-family.js",
  "acct-spotlight-data.js",
  "say-vs-do.js",
  "exec-action-data.js",
  "exec-record.js",
  "exec-record-ui.js",
  "issue-colors.js",
  "consistency.js",
  "voting-record.js",
  "word-action.js",
  "profile-spine.js",
  "stance-tree.js",
];

function bootEngine() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const m of MODULES) vm.runInContext(R(m), ctx, { filename: m });
  win.PROFILES = win.CMP_DATA;
  return { win, ctx };
}

console.log("\n── 1 · engine breadth, counts & lens filtering ──");
{
  const { win } = bootEngine();
  const VR = win.PDXVotingRecord;
  const WA = win.PDXWordAction;
  const CS = win.PDXConsistency;
  const pid = "massie";

  eq(VR.billFocusLens(), "all", "engine default lens stays 'all' (non-profile readers unfiltered)");

  // Construct deterministic, weight-free test records on Massie's real stated stances:
  // Focused bills (1–3 topics): align with Massie's stated positions
  // Bundled bills (4+ topics): contradict Massie's stated positions
  // Also include 1 unmapped bill (0 topics) and 2 rollcalls of the same bill
  // whose combined distinct topics = 3 (testing measure-key union).
  const items = [
    // Focused 1-topic bill (gun_rights: Massie supports -> yea_supports + yea = consistent)
    {
      kind: "vote", measureId: 9001, measureType: "bill", number: "H.R. 101",
      title: "Single-Issue Gun Rights Act", chamber: "house", status: "passed_house",
      date: "2026-02-01T12:00:00.000Z", action: "On Passage", actionType: "passage",
      position: "yea", result: "Passed", congress: 119, session: 2, rollNumber: 101,
      issues: [{ issueKey: "gun_rights", supportMeaning: "yea_supports" }],
    },
    // Focused 2-topic bill (border_security + deficit_debt: 2 distinct topics)
    {
      kind: "vote", measureId: 9002, measureType: "bill", number: "H.R. 102",
      title: "Focused Border & Spending Act", chamber: "house", status: "passed_house",
      date: "2026-02-10T12:00:00.000Z", action: "On Passage", actionType: "passage",
      position: "yea", result: "Passed", congress: 119, session: 2, rollNumber: 102,
      issues: [
        { issueKey: "border_security", supportMeaning: "yea_supports" },
        { issueKey: "deficit_debt", supportMeaning: "yea_supports" },
      ],
    },
    // Focused 1-topic bill with duplicate issueKey entry (still 1 distinct topic!)
    {
      kind: "vote", measureId: 9003, measureType: "bill", number: "H.R. 103",
      title: "Privacy Protection Act", chamber: "house", status: "passed_house",
      date: "2026-02-15T12:00:00.000Z", action: "On Passage", actionType: "passage",
      position: "yea", result: "Passed", congress: 119, session: 2, rollNumber: 103,
      issues: [
        { issueKey: "privacy_surveillance", supportMeaning: "yea_supports" },
        { issueKey: "privacy_surveillance", supportMeaning: "yea_supports" },
      ],
    },
    // Bundled 3-topic omnibus (contradicts gun_rights, border_security, deficit_debt)
    {
      kind: "vote", measureId: 9004, measureType: "bill", number: "H.R. 200",
      title: "Consolidated Omnibus Appropriations Package", chamber: "house", status: "passed_both",
      date: "2026-03-01T12:00:00.000Z", action: "On Passage", actionType: "passage",
      position: "nay", result: "Passed", congress: 119, session: 2, rollNumber: 200,
      issues: [
        { issueKey: "gun_rights", supportMeaning: "yea_supports" },
        { issueKey: "border_security", supportMeaning: "yea_supports" },
        { issueKey: "deficit_debt", supportMeaning: "yea_supports" },
      ],
    },
    // Bundled 4-topic package (also tests healthcare_costs which has NO focused vote)
    {
      kind: "vote", measureId: 9005, measureType: "bill", number: "H.R. 201",
      title: "Mega Reconciliation Package", chamber: "house", status: "passed_both",
      date: "2026-03-10T12:00:00.000Z", action: "On Passage", actionType: "passage",
      position: "nay", result: "Passed", congress: 119, session: 2, rollNumber: 201,
      issues: [
        { issueKey: "gun_rights", supportMeaning: "yea_supports" },
        { issueKey: "border_security", supportMeaning: "yea_supports" },
        { issueKey: "deficit_debt", supportMeaning: "yea_supports" },
        { issueKey: "privacy_surveillance", supportMeaning: "yea_supports" },
      ],
    },
    // Unmapped bill (0 topics)
    {
      kind: "vote", measureId: 9006, measureType: "bill", number: "H.R. 300",
      title: "Post Office Naming Act", chamber: "house", status: "passed_both",
      date: "2026-03-15T12:00:00.000Z", action: "On Passage", actionType: "passage",
      position: "yea", result: "Passed", congress: 119, session: 2, rollNumber: 300,
      issues: [],
    },
  ];

  VR.noteMember(pid, items);

  const counts = VR.billFocusCounts(pid);
  eq(counts.total, 6, "total kept records = 6");
  eq(counts.all, 5, "all mapped records = 5 (excludes unmapped post-office bill)");
  eq(counts.focused, 4, "focused (1–3 topics) = 4, including the 3-topic H.R. 200");
  eq(counts.bundled, 1, "bundled (4+ topics) = 1");

  eq(VR.measureTopicCount(items[0], pid), 1, "H.R. 101 has 1 distinct topic");
  eq(VR.measureTopicCount(items[1], pid), 2, "H.R. 102 has 2 distinct topics");
  eq(VR.measureTopicCount(items[2], pid), 1, "H.R. 103 deduplicates repeated issueKey -> 1 topic");
  eq(VR.measureTopicCount(items[3], pid), 3, "H.R. 200 has 3 distinct topics");
  eq(VR.measureTopicCount(items[4], pid), 4, "H.R. 201 has 4 distinct topics");
  eq(VR.measureTopicCount(items[5], pid), 0, "H.R. 300 has 0 topics");

  const allRead = WA.read(pid, win.CMP_DATA[pid]);
  const allCounts = CS.profileCounts(pid, win.CMP_DATA[pid]);
  eq(VR.memberRecords(pid).length, 6, "all lens returns all 6 kept records");

  // Switch to Focused (1–2)
  let firedLens = null;
  const _evL = [];
  win.CustomEvent = function (type, init) { this.type = type; this.detail = init && init.detail; };
  win.addEventListener = (t, fn) => { if (t === "pdx-bill-focus-changed") _evL.push(fn); };
  win.dispatchEvent = (ev) => { if (ev.type === "pdx-bill-focus-changed") _evL.forEach(fn => fn(ev)); };
  win.addEventListener("pdx-bill-focus-changed", (ev) => { firedLens = ev.detail && ev.detail.lens; });
  ok(VR.setBillFocusLens("focused"), "setBillFocusLens('focused') returns true on change");
  eq(VR.billFocusLens(), "focused", "active lens is 'focused'");
  eq(firedLens, "focused", "pdx-bill-focus-changed event fired with lens='focused'");
  eq(VR.memberRecords(pid).length, 4, "focused lens returns only the 4 focused records (1–3 topics)");
  eq(VR.billFocusCounts(pid).bundled, 1, "billFocusCounts stays invariant while focused lens is active");
  const focRead = WA.read(pid, win.CMP_DATA[pid]);
  ok(focRead.pct !== null && focRead.pct > allRead.pct,
    "focused score (" + focRead.pct + "%) rises above all-votes score (" + allRead.pct + "%)");

  // Switch to Bundled (3+)
  ok(VR.setBillFocusLens("bundled"), "setBillFocusLens('bundled') returns true on change");
  eq(VR.memberRecords(pid).length, 1, "bundled lens returns only the 1 bundled record (4+ topics)");
  const bunRead = WA.read(pid, win.CMP_DATA[pid]);
  ok(bunRead.pct !== null && bunRead.pct < focRead.pct,
    "bundled score (" + bunRead.pct + "%) drops below focused score (" + focRead.pct + "%)");

  // Switch back to All votes
  ok(VR.setBillFocusLens("all"), "setBillFocusLens('all') restores default");
  eq(VR.setBillFocusLens("all"), false, "no-op lens set returns false");
  const restoredRead = WA.read(pid, win.CMP_DATA[pid]);
  const restoredCounts = CS.profileCounts(pid, win.CMP_DATA[pid]);
  eq(restoredRead.pct, allRead.pct, "restored All votes pct matches baseline exactly");
  eq(restoredCounts.tested, allCounts.tested, "restored All votes tested count matches baseline");

  // withBillFocusLens restores even on throw
  let threw = false;
  try {
    VR.withBillFocusLens("focused", () => {
      eq(VR.billFocusLens(), "focused", "inside withBillFocusLens('focused')");
      throw new Error("boom");
    });
  } catch (e) { threw = true; }
  ok(threw, "withBillFocusLens rethrows error");
  eq(VR.billFocusLens(), "all", "withBillFocusLens restored previous lens after throw");
}

console.log("\n── 2 · zero-vote lens handling (state legislator with 0 bundled bills) ──");
{
  const { win } = bootEngine();
  const VR = win.PDXVotingRecord;
  const pid = "cox";

  VR.noteMember(pid, [
    {
      kind: "vote", measureId: 8001, measureType: "bill", number: "H.B. 12",
      title: "State Tax Cut Act", chamber: "house", status: "passed_both",
      date: "2026-02-01T12:00:00.000Z", action: "Signed", actionType: "signed",
      position: "signed", result: "Enacted", congress: null, session: 2026, rollNumber: 1,
      issues: [{ issueKey: "tax_policy", supportMeaning: "yea_supports" }],
    },
  ]);

  const c = VR.billFocusCounts(pid);
  eq(c.all, 1, "cox all = 1");
  eq(c.focused, 1, "cox focused = 1");
  eq(c.bundled, 0, "cox bundled = 0");

  VR.setBillFocusLens("bundled");
  eq(VR.memberRecords(pid).length, 0, "bundled returns [] when member has 0 bundled bills");
  VR.setBillFocusLens("all");
}

console.log("\n── 3 · compact-wva-v3.js DOM toggle, zero-vote disable & card refresh ──");
{
  // Lightweight DOM harness to exercise compact-wva-v3.js directly without external deps
  const listeners = { click: [], "pdx-bill-focus-changed": [] };
  let activeLens = "all";
  let currentPid = "massie";
  let lensCountsByPid = {
    massie: { total: 6, all: 5, focused: 3, bundled: 2 },
    cox: { total: 1, all: 1, focused: 1, bundled: 0 },
  };
  let readByLens = {
    all: { pct: 43, publishable: true, verdict: { label: "Mostly contradicts" }, counts: { consistent: 8, mixed: 18, contradicts: 14 }, tested: new Array(40) },
    focused: { pct: 79, publishable: true, verdict: { label: "Mostly backs it up" }, counts: { consistent: 22, mixed: 2, contradicts: 5 }, tested: new Array(29) },
    bundled: { pct: 36, publishable: true, verdict: { label: "Mostly contradicts" }, counts: { consistent: 7, mixed: 13, contradicts: 17 }, tested: new Array(37) },
  };
  let pcByLens = {
    all: { shown: 177, stated: 61, tested: 40, scorable: 48 },
    focused: { shown: 105, stated: 61, tested: 29, scorable: 48 },
    bundled: { shown: 169, stated: 61, tested: 37, scorable: 48 },
  };
  let leafByLens = {
    all: {
      said: { stated: true, label: "Supports", key: "support" },
      record: { onRecord: true, state: "scored", tone: "oppose", label: "Contradicted", pct: 25, depth: "4 votes", counts: "1 advanced · 3 against" },
    },
    focused: {
      said: { stated: true, label: "Supports", key: "support" },
      record: { onRecord: false, state: "none", tone: "", label: "No record yet", depth: "", counts: "" },
    },
    bundled: {
      said: { stated: true, label: "Supports", key: "support" },
      record: { onRecord: true, state: "scored", tone: "oppose", label: "Contradicted", pct: 0, depth: "3 votes", counts: "0 advanced · 3 against" },
    },
  };
  let dossierByLens = {
    all: [{ billNum: "H.R. 200", title: "Omnibus", held: false }],
    focused: [],
    bundled: [{ billNum: "H.R. 200", title: "Omnibus", held: false }],
  };

  function makeEl(tag) {
    const el = {
      tagName: tag.toUpperCase(),
      className: "",
      attrs: {},
      children: [],
      parentNode: null,
      _html: "",
      textContent: "",
      disabled: false,
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); el.className = [...this._set].join(" "); },
        remove(c) { this._set.delete(c); el.className = [...this._set].join(" "); },
        toggle(c, on) { if (on) this.add(c); else this.remove(c); },
        contains(c) { return this._set.has(c); },
      },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k === "class") this.className = String(v); },
      getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
      appendChild(ch) { ch.parentNode = this; this.children.push(ch); return ch; },
      removeChild(ch) { const i = this.children.indexOf(ch); if (i >= 0) this.children.splice(i, 1); ch.parentNode = null; },
      insertAdjacentElement(pos, ch) {
        if (pos === "afterend" && this.parentNode) {
          const idx = this.parentNode.children.indexOf(this);
          ch.parentNode = this.parentNode;
          this.parentNode.children.splice(idx + 1, 0, ch);
        }
      },
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        this._html = String(v);
        if (this.className && this.className.includes("pdxv3-card") && this.parentNode) {
          if (this.parentNode._votesBox) { this.parentNode._votesBox.attrs = {}; this.parentNode._votesBox._html = ""; }
          if (this.parentNode._srcsBox) { this.parentNode._srcsBox.attrs = {}; this.parentNode._srcsBox._html = ""; }
        }
      },
      querySelector(sel) {
        if (sel === ".pdxv3-hm") return this.children.find(c => c.className.includes("pdxv3-hm")) || null;
        if (sel === ":scope > .pdxv3-hm") return this.children.find(c => c.className.includes("pdxv3-hm")) || null;
        if (sel === ":scope > .pdxv3-card") return this.children.find(c => c.className.includes("pdxv3-card")) || null;
        if (sel === ":scope > .pdxtree-face") return this.children.find(c => c.className.includes("pdxtree-face")) || null;
        if (sel === "[data-pdxv3-srcs]") return this._srcsBox || null;
        if (sel === "[data-pdxv3-votes]") return this._votesBox || null;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === ":scope > .pdxtree-locker") return this.children.filter(c => c.className.includes("pdxtree-locker"));
        if (sel === ".pdxtree-locker") return this._lockers || [];
        return [];
      },
    };
    return el;
  }

  const root = makeEl("div");
  const hero = makeEl("div");
  hero.classList.add("profile-hero");
  root.appendChild(hero);

  const leaf = makeEl("div");
  leaf.classList.add("pdxtree-leaf");
  leaf.setAttribute("data-pdxtree-issue", "gun_rights");
  leaf.setAttribute("data-pdxtree-pid", "massie");
  const face = makeEl("button");
  face.classList.add("pdxtree-face");
  face.setAttribute("data-pdxtree-pid", "massie");
  leaf.appendChild(face);
  const locker = makeEl("div");
  locker.classList.add("pdxtree-locker");
  leaf.appendChild(locker);
  const srcsBox = makeEl("div");
  const votesBox = makeEl("div");
  leaf._srcsBox = srcsBox;
  leaf._votesBox = votesBox;
  root.appendChild(leaf);

  const stageVal = { textContent: "43% · Says one thing, does another" };

  const fakeWin = {
    location: { pathname: "/p/massie" },
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    dispatchEvent(ev) { (listeners[ev.type] || []).forEach(fn => fn(ev)); },
    setTimeout(fn) { fn(); return 1; },
    setInterval() { return 1; },
    clearInterval() {},
    PDXVotingRecord: {
      billFocusLens: () => activeLens,
      billFocusCounts: (pid) => lensCountsByPid[pid] || null,
      setBillFocusLens: (next) => {
        const n = (next === "focused" || next === "bundled") ? next : "all";
        if (activeLens === n) return false;
        activeLens = n;
        fakeWin.dispatchEvent(new fakeWin.CustomEvent("pdx-bill-focus-changed", { detail: { lens: n } }));
        return true;
      },
    },
    PDXWordAction: { read: () => readByLens[activeLens] },
    PDXConsistency: {
      profileCounts: () => pcByLens[activeLens],
      dossierItems: () => dossierByLens[activeLens],
      dossierActVote: () => ({ word: "Nay", cls: "n" }),
    },
    PDXStanceTree: { leaf: () => leafByLens[activeLens] },
    ISSUE_STANCE_DATA: {},
    document: {
      readyState: "complete",
      body: root,
      createElement: makeEl,
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      querySelector(sel) {
        if (sel === ".profile-hero") return hero;
        if (sel.includes("data-pdxtree-pid")) return { getAttribute: () => currentPid };
        if (sel.includes("pdx-gm-stage")) return stageVal;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === ".pdxtree-leaf" || sel === '.pdxtree-leaf[data-pdxv3="1"]') return [leaf];
        return [];
      },
    },
  };
  fakeWin.window = fakeWin;
  vm.runInContext(R("compact-wva-v3.js"), vm.createContext(fakeWin), { filename: "compact-wva-v3.js" });

  const hm = hero.querySelector(":scope > .pdxv3-hm") || root.querySelector(":scope > .pdxv3-hm");
  ok(!!hm, "compact WvA header mounted");
  eq(activeLens, "focused", "lawmaker profile lands on the default lens 'focused' (Focused bills, non-omnibus)");
  eq(hm.getAttribute("data-pdxv3-lens"), "focused", "initial header lens is 'focused'");
  ok(/class="pdxv3-lens-btn is-active"[^>]*data-pdxv3-lens="focused"/.test(hm.innerHTML), "Focused (non-omnibus) pill is active on load");
  ok(hm.innerHTML.includes("<b>Focused:</b> Non-omnibus bills"),
    "on-load SHOWING: caption is the Focused non-omnibus plain-English caption");
  ok(hm.innerHTML.includes("PolitiDex tracks <b>105</b> issues") && /class="pdxv3-hm-tot"[^>]*>\s*<b>61<\/b><span class="t">Stated Stances<br>29 weighed/.test(hm.innerHTML),
    "top block reads the Focused lens counts: 'PolitiDex tracks 105 issues' over the profile's '61 Stated Stances / 29 weighed' pill");
  ok(!hm.innerHTML.includes(">Tracked Issues<"), "old bare 'Tracked Issues' pill label is gone");
  ok(!/pdxv3-mid[\s\S]*?<small>of /.test(hm.innerHTML), "middle equation box no longer prints an 'of N' denominator");
  {
    const h = hm.innerHTML;
    const ia = h.indexOf('lb">All Votes<');
    const ifo = h.indexOf('lb">Focused<');
    const ib = h.indexOf('lb">Omnibus Bills<');
    ok(ia >= 0 && ifo > ia && ib > ifo, "pill order is All Votes | Focused | Omnibus Bills (Focused centered)");
    const filterCards = h.match(/<button[^>]*data-pdxv3-deck-card="1"[^>]*>[\s\S]*?<\/button>/g) || [];
    ok(filterCards.length === 3 && filterCards.every(card =>
        /<span class="lb">[^<]*<\/span><span class="pdxv3-deck-pct">[^<]*<\/span><\/button>$/.test(card)),
      "each filter shows only its centered label and percentage");
    const detailStart = h.indexOf('<div class="pdxv3-deck-details">');
    ok(detailStart > h.indexOf('class="pdxv3-lens-bar pdxv3-deck"') &&
      ['combined', 'non-omnibus', '4+ topics'].every(text => h.indexOf('<span class="sb">' + text + '</span>', detailStart) > detailStart),
      "below-filter subtitles: All Votes 'combined', Focused 'non-omnibus', Omnibus Bills '4+ topics'");
    ok(filterCards.every(card => !card.includes('pdxv3-early-note')), "early-record note is outside the filter cards");
  }
  ok(hm.innerHTML.includes('class="pdxv3-lens-k">Filter by bill type<') && hm.innerHTML.includes("What&#39;s the difference?"),
    "FILTER BY BILL TYPE header and ⓘ What's the difference? kept with All Votes default");

  // Dec 26, 2026 enhancements: "How this is scored" popover on the lawmaker header
  ok(hm.innerHTML.includes('data-pdxv3-scorepop-btn="1"') && hm.innerHTML.includes("How this is scored"),
    "header carries the compact 'How this is scored' popover button");
  ok(hm.innerHTML.includes("&frac14;") && hm.innerHTML.includes("&frac12;") && hm.innerHTML.includes("&frac34;") && /<b>Full<\/b>/.test(hm.innerHTML),
    "popover explains the 1 = 1/4, 2 = 1/2, 3 = 3/4, 4+ = Full evidence weight ramp");

  // Executive officials land on Bills Signed or Vetoed ('bundled') as of Dec 29, 2026
  lensCountsByPid.trump = { total: 4, all: 4, focused: 2, bundled: 2 };
  fakeWin.PDXRecordWording = (pid) => (pid === "trump" ? "exec" : "leg");
  currentPid = "trump";
  activeLens = "focused";
  fakeWin.dispatchEvent(new fakeWin.CustomEvent("pdx-bill-focus-changed", { detail: { lens: "focused" } }));
  eq(activeLens, "bundled", "executive profile lands on 'bundled' (Bills Signed or Vetoed), not Focused");
  eq(hm.getAttribute("data-pdxv3-lens"), "bundled", "executive header lens is 'bundled'");
  ok(!hm.innerHTML.includes("data-pdxv3-scorepop-cmp"), "executive popover has no Focused vs omnibus comparison line");
  delete fakeWin.PDXRecordWording;
  currentPid = "massie";
  fakeWin.dispatchEvent(new fakeWin.CustomEvent("pdx-bill-focus-changed", { detail: { lens: "all" } }));
  eq(activeLens, "focused", "back on the lawmaker, Focused is the landing lens again");

  // Member with mapped votes but 0 Focused (1–2) votes falls back to All votes on load
  lensCountsByPid.bundledonly = { total: 3, all: 3, focused: 0, bundled: 3 };
  currentPid = "bundledonly";
  fakeWin.dispatchEvent(new fakeWin.CustomEvent("pdx-bill-focus-changed", { detail: { lens: "focused" } }));
  eq(activeLens, "all", "member with 0 Focused (1–2) votes falls back to 'all' on load");
  eq(hm.getAttribute("data-pdxv3-lens"), "all", "0-focused member header lens is 'all'");
  ok(/class="pdxv3-lens-btn is-active"[^>]*data-pdxv3-lens="all"/.test(hm.innerHTML), "0-focused member shows All votes pill active");
  ok(hm.innerHTML.includes('data-pdxv3-lens="focused"') && /data-pdxv3-lens="focused"[^>]*disabled|disabled[^>]*data-pdxv3-lens="focused"/.test(hm.innerHTML),
    "0-focused member has the Focused (1–2) pill disabled");
  // Back to Massie (still before any pill tap): default Focused returns
  currentPid = "massie";
  fakeWin.dispatchEvent(new fakeWin.CustomEvent("pdx-bill-focus-changed", { detail: { lens: "all" } }));
  eq(activeLens, "focused", "lawmaker lands back on 'focused' before any pill tap");
  ok(hm.innerHTML.includes('lb">All Votes<') && hm.innerHTML.includes('lb">Focused<') && hm.innerHTML.includes('lb">Omnibus Bills<'),
    "3-way segmented toggle buttons rendered (All Votes | Focused | Omnibus Bills)");
  ok(hm.innerHTML.includes("79%"), "initial Focused headline is 79%");

  // Simulate clicking Focused (1–2)
  const focBtn = {
    disabled: false,
    getAttribute(k) { return k === "data-pdxv3-lens" ? "focused" : null; },
    closest(sel) { return sel === "[data-pdxv3-lens]" ? this : null; },
  };
  listeners.click.forEach(fn => fn({ target: focBtn, preventDefault() {} }));

  eq(activeLens, "focused", "clicking Focused (1–2) switches activeLens to 'focused'");
  eq(hm.getAttribute("data-pdxv3-lens"), "focused", "header data-pdxv3-lens updated to 'focused'");
  ok(hm.innerHTML.includes("79%") && hm.innerHTML.includes("22 Backed up") && hm.innerHTML.includes("Mostly backs it up"),
    "header updated live to 79% · Mostly backs it up · 22 Backed up");
  ok(/<b>61<\/b><span class="t">Stated Stances<br>29 weighed/.test(hm.innerHTML), "header weighed count updated live to 29 under the 61 stated stances");
  ok(!hm.innerHTML.includes('stances tested across'), "middle column drops the redundant 'N stances tested across M' line");
  ok(hm.innerHTML.includes('22 Backed up'), "middle column keeps the result pills after the lens switch");
  ok(!hm.innerHTML.includes("<small>of 48</small>"), "middle box does not print 'of 48'");
  ok(hm.innerHTML.includes("<b>Focused:</b> Non-omnibus bills — narrow 1–3 topic votes"),
    "helper caption updated for Focused lens with plain-English description");

  // Check stance card refreshed for 0-vote issue in Focused lens
  const card = leaf.querySelector(":scope > .pdxv3-card");
  ok(!!card && card.innerHTML.includes("No record yet"), "stance card updated cleanly to No record yet for 0-vote issue in Focused lens");
  ok(votesBox.innerHTML.includes("No mapped votes in this lens."), "expanded votes panel shows clear lens-empty copy");

  // Simulate clicking Bundled (3+)
  const bunBtn = {
    disabled: false,
    getAttribute(k) { return k === "data-pdxv3-lens" ? "bundled" : null; },
    closest(sel) { return sel === "[data-pdxv3-lens]" ? this : null; },
  };
  listeners.click.forEach(fn => fn({ target: bunBtn, preventDefault() {} }));
  eq(activeLens, "bundled", "clicking Bundled (3+) switches activeLens to 'bundled'");
  ok(hm.innerHTML.includes("36%") && hm.innerHTML.includes("Mostly contradicts") && hm.innerHTML.includes("17 Says one thing, does another") && !hm.innerHTML.includes("Contradicted"), "header updated live to 36% · Mostly contradicts · 17 Says one thing, does another");

  // Zero-vote member (cox: 0 bundled votes) auto-resets to 'all' and disables Bundled pill
  currentPid = "cox";
  fakeWin.dispatchEvent(new fakeWin.CustomEvent("pdx-bill-focus-changed", { detail: { lens: "bundled" } }));
  eq(activeLens, "all", "zero-bundled member auto-resets activeLens back to 'all'");
  ok(hm.innerHTML.includes('data-pdxv3-lens="bundled"') && hm.innerHTML.includes('disabled aria-disabled="true"'),
    "Bundled (3+) pill is disabled with aria-disabled='true' when count is 0");
  ok(hm.innerHTML.includes("0 votes"), "Bundled (3+) pill displays '0 votes'");

  // ── Clear toggle labeling: FILTER BY BILL TYPE + ⓘ What's the difference? ──
  currentPid = "massie";
  activeLens = "all";
  fakeWin.dispatchEvent(new fakeWin.CustomEvent("pdx-bill-focus-changed", { detail: { lens: "all" } }));
  eq(activeLens, "all", "back on All votes for label checks");
  ok(hm.innerHTML.includes('class="pdxv3-lens-k">Filter by bill type<'), "toggle header row shows 'Filter by bill type'");
  ok(hm.innerHTML.includes("data-pdxv3-lens-info") && hm.innerHTML.includes("What&#39;s the difference?"),
    "toggle header row has the clickable ⓘ What's the difference? button");
  ok(hm.innerHTML.indexOf("pdxv3-lens-k") < hm.innerHTML.indexOf("pdxv3-lens-bar"), "label row sits above the segmented buttons");
  ok(hm.innerHTML.includes('aria-expanded="false"') && !hm.innerHTML.includes('class="pdxv3-lens-explain"'),
    "explainer box is collapsed by default");
  ok(hm.innerHTML.includes("<b>All Votes:</b> The combined average of every mapped vote — narrow bills and omnibus packages together."),
    "All votes caption is plain English");

  const lensWrapHtml = () => {
    const h = hm.innerHTML;
    const a = h.indexOf("pdxv3-lens-wrap");
    const b = h.indexOf("pdxv3-hm-top");
    return a >= 0 ? h.slice(a, b > a ? b : undefined) : "";
  };
  ok(lensWrapHtml().length > 0 && !/weight/i.test(lensWrapHtml()), "All votes toggle UI has zero 'weight' text");

  // Click ⓘ What's the difference? -> explainer expands, lens unchanged
  const infoBtn = {
    disabled: false,
    getAttribute(k) { return k === "data-pdxv3-lens-info" ? "" : null; },
    closest(sel) { return sel === "[data-pdxv3-lens-info]" ? this : (sel === "[data-pdxv3-lens]" ? hm : null); },
  };
  listeners.click.forEach(fn => fn({ target: infoBtn, preventDefault() {} }));
  eq(activeLens, "all", "clicking ⓘ What's the difference? does not change the lens");
  ok(hm.innerHTML.includes('class="pdxv3-lens-explain"') && hm.innerHTML.includes('aria-expanded="true"'),
    "clicking ⓘ expands the plain-English explainer box");
  ok(hm.innerHTML.indexOf("pdxv3-lens-bar") < hm.innerHTML.indexOf('class="pdxv3-lens-explain"') &&
     hm.innerHTML.indexOf('class="pdxv3-lens-explain"') < hm.innerHTML.indexOf("pdxv3-lens-note"),
    "explainer box sits right below the segmented bar");
  ok(hm.innerHTML.includes("bundle many unrelated issues into one yes-or-no vote") &&
     hm.innerHTML.includes("Every vote still counts equally."),
    "explainer explains bundled bills in plain English and says every vote counts equally");
  ok(!/weight/i.test(lensWrapHtml()), "expanded explainer has zero 'weight' text");

  // Switch through all 3 lenses with explainer open; it stays open and captions follow
  listeners.click.forEach(fn => fn({ target: focBtn, preventDefault() {} }));
  eq(activeLens, "focused", "Focused (1–2) selectable while explainer is open");
  ok(hm.innerHTML.includes('class="pdxv3-lens-explain"'), "explainer stays open after switching to Focused");
  ok(hm.innerHTML.includes("<b>Focused:</b> Non-omnibus bills — narrow 1–3 topic votes that show this politician&#39;s true position without bundled add-ons."),
    "Focused caption is plain English");
  ok(!/weight/i.test(lensWrapHtml()), "Focused toggle UI has zero 'weight' text");
  ok(/class="pdxv3-lens-btn is-active"[^>]*data-pdxv3-lens="focused"/.test(hm.innerHTML), "Focused pill is marked active");

  listeners.click.forEach(fn => fn({ target: bunBtn, preventDefault() {} }));
  eq(activeLens, "bundled", "Bundled (3+) selectable while explainer is open");
  ok(hm.innerHTML.includes("<b>Omnibus Bills:</b> 4+ topic packages bundled into a single yes-or-no vote."),
    "Bundled caption is plain English");
  ok(!/weight/i.test(lensWrapHtml()), "Bundled toggle UI has zero 'weight' text");
  ok(/class="pdxv3-lens-btn is-active"[^>]*data-pdxv3-lens="bundled"/.test(hm.innerHTML), "Bundled pill is marked active");

  const allBtn = {
    disabled: false,
    getAttribute(k) { return k === "data-pdxv3-lens" ? "all" : null; },
    closest(sel) { return sel === "[data-pdxv3-lens]" ? this : null; },
  };
  listeners.click.forEach(fn => fn({ target: allBtn, preventDefault() {} }));
  eq(activeLens, "all", "All votes selectable again (clean switch across all 3 lenses)");
  ok(/class="pdxv3-lens-btn is-active"[^>]*data-pdxv3-lens="all"/.test(hm.innerHTML), "All votes pill is marked active");

  // Click ⓘ again -> explainer collapses
  listeners.click.forEach(fn => fn({ target: infoBtn, preventDefault() {} }));
  ok(!hm.innerHTML.includes('class="pdxv3-lens-explain"') && hm.innerHTML.includes('aria-expanded="false"'),
    "clicking ⓘ again collapses the explainer box");

  // Source-level: no 'no weights' / 'weighted' copy anywhere in the lens UI sources
  const lensSrc = R("compact-wva-v3.js");
  const lensFn = lensSrc.slice(lensSrc.indexOf("function lensControlsHtml"), lensSrc.indexOf("function headerFigure"));
  ok(lensFn.length > 0 && !/weight/i.test(lensFn.replace(/font-weight/g, "")), "lensControlsHtml source contains no 'weight' wording");
  ok(!/no weights|weighted/i.test(R("wva-lens.css")), "wva-lens.css contains no 'no weights'/'weighted' wording");

  // Clicking a disabled pill does nothing
  const disabledBunBtn = {
    disabled: true,
    getAttribute(k) { return k === "data-pdxv3-lens" ? "bundled" : (k === "aria-disabled" ? "true" : null); },
    closest(sel) { return sel === "[data-pdxv3-lens]" ? this : null; },
  };
  listeners.click.forEach(fn => fn({ target: disabledBunBtn, preventDefault() {} }));
  eq(activeLens, "all", "clicking disabled Bundled pill keeps activeLens at 'all'");
}

{
  const src = R("compact-wva-v3.js");
  ok(src.includes("<b>All Votes</b> is the combined average of every mapped vote. <b>Focused</b> shows only non-omnibus bills (narrow 1–3 topic votes), and <b>Omnibus Bills</b> shows only 4+ topic packages bundled into one yes-or-no vote."),
    "explainer names the three views All Votes, Focused, Omnibus Bills");
  const fn = src.slice(src.indexOf("function lensControlsHtml"), src.indexOf("function headerFigure"));
  ok(!/Bundled|Focused \(1–2\)|All votes/.test(fn), "lens UI copy uses only the new names (no 'Bundled', 'Focused (1–2)', 'All votes')");
}

console.log(`\n${fail ? "✗" : "✓"} wva bill-focus lens: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
