#!/usr/bin/env node
// test-wva-branch-fair.mjs — Unit & DOM integration tests for:
//   1. Topic-Equal Scoring (1 tested topic = 1 equal slot, zero bill weights)
//   2. Branch Classification & Branch Benchmark Normalization
//   3. Interactive Word vs Action Header (Focused dominant, ghosted tappable
//      All Votes & Bundled percentages, Omnibus Packaging Callout, drop-highlight
//      on tap, and first-visit "Why are these numbers different?" tooltip)
//
// Run: node scripts/test-wva-branch-fair.mjs

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const R = (p) => readFileSync(join(ROOT, p), "utf8");

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log("  ✓ " + msg); }
  else { fail++; console.error("  ✗ " + msg); }
}
function eq(a, b, msg) {
  const same = JSON.stringify(a) === JSON.stringify(b);
  if (same) { pass++; console.log("  ✓ " + msg); }
  else { fail++; console.error("  ✗ " + msg + " — got " + JSON.stringify(a) + ", expected " + JSON.stringify(b)); }
}

// ── 1. Topic-Equal Scoring & Zero-Bill-Weights Guardrail ─────────────────────
console.log("\n── 1 · Topic-Equal Scoring (zero bill weights) ──");
{
  const src = R("wva-branch-fair.js");
  ok(!/\b(weightLevel|isPrimary)\b/.test(src), "wva-branch-fair.js has no weightLevel or isPrimary identifiers");
  ok(!/\.(weight|primary)\b/.test(src), "wva-branch-fair.js reads no .weight or .primary properties");

  const ctx = { window: {}, globalThis: {} };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(src, ctx, { filename: "wva-branch-fair.js" });
  const BF = ctx.PDXBranchFair;
  ok(!!BF && typeof BF.topicEqualScore === "function", "PDXBranchFair.topicEqualScore is exported");

  // 1 topic with 12 roll calls (100% aligned) + 1 topic with 1 roll call (0% aligned) = 50% (1 slot each!)
  const twoTopics = BF.topicEqualScore([
    { issueKey: "gun_rights", aligned: 12, total: 12 },
    { issueKey: "foreign_aid", aligned: 0, total: 1 },
  ]);
  eq(twoTopics.slotCount, 2, "two tested topics = 2 slots");
  // Evidence ramp: 12 actions = full 1.0 slot, 1 action = quarter 0.25 slot.
  eq(twoTopics.pct, 80, "12-action backed topic (1.0) vs 1-action contradicted topic (0.25) -> 80%");
  eq(twoTopics.formula, "topic-equal", "formula tag is 'topic-equal'");

  // Deduplication: duplicate issueKey never takes a second slot
  const dedup = BF.topicEqualScore([
    { issueKey: "gun_rights", token: "consistent" },
    { issueKey: "gun_rights", token: "contradicts" },
    { issueKey: "border_security", token: "contradicts" },
  ]);
  eq(dedup.slotCount, 2, "duplicate issueKey deduplicated to 2 slots");
  eq(dedup.pct, 50, "deduped 1 consistent + 1 contradicts -> 50%");

  // Standard PDXWordAction.read() shape: 22 consistent, 2 mixed, 5 contradicts -> (22+1)/29 = 79%
  const readObj = {
    tested: [
      ...Array.from({ length: 21 }, (_, i) => ({ issueKey: "c_" + i, test: { token: "consistent" } })),
        { issueKey: "gun_rights", test: { token: "consistent" } },
      ...Array.from({ length: 2 }, (_, i) => ({ issueKey: "m_" + i, test: { token: "mixed" } })),
      ...Array.from({ length: 5 }, (_, i) => ({ issueKey: "x_" + i, test: { token: "contradicts" } })),
    ]
  };
  const teRead = BF.topicEqualScore(readObj);
  eq(teRead.slotCount, 29, "read() tested set has 29 topic-equal slots");
  eq(teRead.pct, 79, "22 consistent + 2 mixed + 5 contradicts = 79%");
  eq(teRead.consistent, 22, "consistent bucket = 22");
  eq(teRead.mixed, 2, "mixed bucket = 2");
  eq(teRead.contradicts, 5, "contradicts bucket = 5");

  // Empty set -> null pct
  const empty = BF.topicEqualScore([]);
  eq(empty.pct, null, "empty tested set returns null pct");
  eq(empty.slotCount, 0, "empty tested set returns 0 slots");
}


// ── 1b. Per-topic evidence weight ramp (1=0.25, 2=0.50, 3=0.75, 4+=1.0) ──
console.log("\n── 1b · Per-topic evidence weight ramp ──");
{
  const ctx = { window: {}, globalThis: {} };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(R("wva-branch-fair.js"), ctx, { filename: "wva-branch-fair.js" });
  const BF = ctx.PDXBranchFair;
  eq(BF.topicEvidenceRamp(1), 0.25, "1 action -> 0.25");
  eq(BF.topicEvidenceRamp(2), 0.5, "2 actions -> 0.50");
  eq(BF.topicEvidenceRamp(3), 0.75, "3 actions -> 0.75");
  eq(BF.topicEvidenceRamp(4), 1, "4 actions -> 1.0");
  eq(BF.topicEvidenceRamp(9), 1, "9 actions -> 1.0");
  eq(BF.topicEvidenceRamp(null), 1, "no action count -> full 1.0 slot");

  const ramp = BF.topicEqualScore([
    { issueKey: "one", test: { token: "consistent", judged: 1 } },
    { issueKey: "two", test: { token: "contradicts", judged: 2 } },
    { issueKey: "three", test: { token: "mixed", judged: 3 } },
    { issueKey: "four", test: { token: "consistent", judged: 4 } },
    { issueKey: "many", judged: 8, token: "contradicts" },
  ]);
  // weights 0.25 + 0.50 + 0.75 + 1.0 + 1.0 = 3.5
  // credit  0.25 + 0    + 0.375 + 1.0 + 0   = 1.625
  eq(ramp.weightedSlots, 3.5, "ramp weighted slots = 0.25+0.50+0.75+1+1 = 3.5");
  eq(ramp.pct, 46, "ramped credit 1.625 / 3.5 = 46%");
  eq(ramp.slots.map((x) => x.ramp), [0.25, 0.5, 0.75, 1, 1], "each slot records its ramp");

  const viaActionCount = BF.topicEqualScore([
    { issueKey: "a", token: "consistent", actionCount: 1 },
    { issueKey: "b", token: "contradicts", actionCount: 4 },
  ]);
  eq(viaActionCount.pct, 20, "actionCount: 1-action backed (0.25) vs 4-action contradicted (1.0) -> 20%");

  const noCount = BF.topicEqualScore([
    { issueKey: "a", token: "consistent" },
    { issueKey: "b", token: "contradicts" },
  ]);
  eq(noCount.pct, 50, "entries with no action count stay full 1.0 slots -> 50%");
}

// ── 2. Branch Classification & Branch Benchmark Normalization ────────────────
console.log("\n── 2 · Branch Classification & Benchmark Normalization ──");
{
  const ctx = { window: {}, globalThis: {} };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(R("wva-branch-fair.js"), ctx, { filename: "wva-branch-fair.js" });
  const BF = ctx.PDXBranchFair;

  eq(BF.classifyBranch({ office: "President of the United States" }).key, "executive", "President -> executive");
  eq(BF.classifyBranch({ office: "Governor of Florida" }).key, "executive", "Governor -> executive");
  eq(BF.classifyBranch({ office: "U.S. Senator" }).key, "us_senate", "U.S. Senator -> us_senate");
  eq(BF.classifyBranch({ office: "U.S. Representative" }).key, "us_house", "U.S. Representative -> us_house");
  eq(BF.classifyBranch({ office: "State Senator" }).key, "state_leg", "State Senator -> state_leg");
  eq(BF.classifyBranch({ office: "State Representative" }).key, "state_leg", "State Representative -> state_leg");

  // Live peer benchmark calculation
  const bm = BF.computeBranchBenchmark(79, [50, 60, 65, 70, 79, 85], BF.BRANCH_META.us_house);
  eq(bm.branch.key, "us_house", "benchmark carries branch key");
  eq(bm.peerCount, 6, "benchmark counts 6 live peers");
  eq(bm.peerAvg, 68, "peer average of [50,60,65,70,79,85] rounds to 68%");
  eq(bm.delta, 11, "delta = 79 - 68 = +11");
  eq(bm.tier, "above", "delta +11 -> tier 'above'");
  eq(bm.percentile, 75, "4 below + 0.5*1 equal out of 6 -> 75th percentile");
  eq(bm.source, "live", "source is 'live' when >= 2 peers supplied");

  // Baseline fallback when < 2 peers
  const baseBm = BF.computeBranchBenchmark(79, [], BF.BRANCH_META.us_house);
  eq(baseBm.source, "baseline", "falls back to calibrated baseline when < 2 live peers");
  eq(baseBm.peerAvg, BF.BRANCH_BASELINES.us_house.avg, "uses U.S. House baseline average");
  eq(baseBm.percentile, null, "percentile is null for baseline fallback");
}

// ── 3. Interactive Header DOM Integration (ghosted scores, tooltip, drop-highlight) ─
console.log("\n── 3 · Interactive Word vs Action Header DOM Integration ──");
{
  const listeners = { click: [], "pdx-bill-focus-changed": [] };
  const storage = {};
  let activeLens = "all";
  let scrolledEl = null;

  const lensCountsByPid = {
    massie: { total: 6, all: 5, focused: 3, bundled: 2 },
  };
  const readByLens = {
    all: {
      pct: 43, publishable: true, verdict: { label: "Says one thing, does another" },
      counts: { consistent: 8, mixed: 18, contradicts: 14 },
      tested: [
        ...Array.from({ length: 8 }, (_, i) => ({ issueKey: "c_" + i, test: { token: "consistent" } })),
        ...Array.from({ length: 18 }, (_, i) => ({ issueKey: "m_" + i, test: { token: "mixed" } })),
        ...Array.from({ length: 13 }, (_, i) => ({ issueKey: "x_" + i, test: { token: "contradicts" } })),
        { issueKey: "gun_rights", test: { token: "contradicts" } },
      ]
    },
    focused: {
      pct: 79, publishable: true, verdict: { label: "Mixed record" },
      counts: { consistent: 22, mixed: 2, contradicts: 5 },
      tested: [
        ...Array.from({ length: 22 }, (_, i) => ({ issueKey: "c_" + i, test: { token: "consistent" } })),
        ...Array.from({ length: 2 }, (_, i) => ({ issueKey: "m_" + i, test: { token: "mixed" } })),
        ...Array.from({ length: 5 }, (_, i) => ({ issueKey: "x_" + i, test: { token: "contradicts" } })),
      ]
    },
    bundled: {
      pct: 36, publishable: true, verdict: { label: "Says one thing, does another" },
      counts: { consistent: 7, mixed: 13, contradicts: 17 },
      tested: [
        ...Array.from({ length: 7 }, (_, i) => ({ issueKey: "c_" + i, test: { token: "consistent" } })),
        ...Array.from({ length: 13 }, (_, i) => ({ issueKey: "m_" + i, test: { token: "mixed" } })),
        ...Array.from({ length: 16 }, (_, i) => ({ issueKey: "x_" + i, test: { token: "contradicts" } })),
        { issueKey: "gun_rights", test: { token: "contradicts" } },
      ]
    },
  };
  const pcByLens = {
    all: { shown: 177, stated: 61, tested: 40, scorable: 48 },
    focused: { shown: 105, stated: 61, tested: 29, scorable: 48 },
    bundled: { shown: 169, stated: 61, tested: 37, scorable: 48 },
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
      scrollIntoView() { scrolledEl = this; },
      get innerHTML() { return this._html; },
      set innerHTML(v) { this._html = String(v); },
      querySelector(sel) {
        if (sel === ".pdxv3-hm") return this.children.find(c => c.className.includes("pdxv3-hm")) || null;
        if (sel === ":scope > .pdxv3-hm") return this.children.find(c => c.className.includes("pdxv3-hm")) || null;
        if (sel === ".pdxv3-drop-badge-injected") return this.children.find(c => c.className.includes("pdxv3-drop-badge-injected")) || null;
        return null;
      },
      querySelectorAll() { return []; },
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
  root.appendChild(leaf);

  const fakeWin = {
    location: { pathname: "/p/massie" },
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
    },
    CMP_DATA: {
      massie: { name: "Thomas Massie", office: "U.S. Representative", party: "R" },
    },
    CustomEvent: function (type, init) { this.type = type; this.detail = init && init.detail; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    dispatchEvent(ev) { (listeners[ev.type] || []).forEach(fn => fn(ev)); },
    setTimeout(fn) { fn(); return 1; },
    setInterval() { return 1; },
    clearInterval() {},
    PDXVotingRecord: {
      _records: {
        massie: [
          {
            number: "H.R. 2882",
            title: "Further Consolidated Appropriations Act",
            date: "2024-03-22",
            issues: [{ issueKey: "gun_rights" }, { issueKey: "foreign_aid" }, { issueKey: "federal_spending" }, { issueKey: "border_security" }]
          }
        ]
      },
      _measureKey: (r) => String(r.number),
      measureTopicCount: (r) => (r.issues || []).length,
      billFocusLens: () => activeLens,
      billFocusCounts: (pid) => lensCountsByPid[pid] || null,
      setBillFocusLens: (next) => {
        const n = (next === "focused" || next === "bundled") ? next : "all";
        if (n === activeLens) return false;
        activeLens = n;
        fakeWin.dispatchEvent(new fakeWin.CustomEvent("pdx-bill-focus-changed", { detail: { lens: n } }));
        return true;
      },
      withBillFocusLens: (lens, fn) => {
        const prev = activeLens;
        activeLens = (lens === "focused" || lens === "bundled") ? lens : "all";
        try { return fn(); } finally { activeLens = prev; }
      },
    },
    PDXWordAction: { read: () => readByLens[activeLens] },
    PDXConsistency: { profileCounts: () => pcByLens[activeLens] },
    document: {
      readyState: "complete",
      body: root,
      createElement: makeEl,
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      querySelector(sel) {
        if (sel === ".profile-hero") return hero;
        if (sel.includes("data-pdxtree-pid")) return leaf;
        return null;
      },
      querySelectorAll(sel) {
        if (sel === ".pdxtree-leaf[data-pdxtree-issue]") return [leaf];
        if (sel === ".pdxv3-drop-highlight") return leaf.classList.contains("pdxv3-drop-highlight") ? [leaf] : [];
        if (sel === ".pdxv3-drop-badge-injected") return leaf.children.filter(c => c.className.includes("pdxv3-drop-badge-injected"));
        return [];
      },
    },
  };
  fakeWin.window = fakeWin;
  fakeWin.globalThis = fakeWin;

  const vmCtx = vm.createContext(fakeWin);
  vm.runInContext(R("wva-branch-fair.js"), vmCtx, { filename: "wva-branch-fair.js" });
  vm.runInContext(R("compact-wva-v3.js"), vmCtx, { filename: "compact-wva-v3.js" });

  const hm = hero.querySelector(":scope > .pdxv3-hm") || root.querySelector(":scope > .pdxv3-hm");
  ok(!!hm, "compact header mounted");
  eq(activeLens, "focused", "lawmaker profile opens on the Focused (non-omnibus) lens by default");
  ok(hm.innerHTML.includes("Focused Score") && hm.innerHTML.includes(">79%<"), "Focused score 79% is the hero headline on load");
  // 3-card rotating deck: Focused front-center, All Votes peeking left, Omnibus peeking right.
  const deckCards = (h) => [...h.matchAll(/<button[^>]*data-pdxv3-deck-card="1"[^>]*>[\s\S]*?<\/button>/g)].map((m) => m[0]);
  const slotOf = (h, id) => { const c = deckCards(h).find((x) => x.includes('data-pdxv3-lens="' + id + '"')); return c ? (/data-deck-slot="(\w+)"/.exec(c) || [])[1] : null; };
  const scoreOf = (h, id) => { const c = deckCards(h).find((x) => x.includes('data-pdxv3-lens="' + id + '"')); return c ? (/data-deck-score="([^"]*)"/.exec(c) || [])[1] : null; };
  eq(deckCards(hm.innerHTML).length, 3, "deck renders 3 cards");
  ok(hm.innerHTML.includes('class="pdxv3-lens-bar pdxv3-deck"'), "lens bar is the rotating deck");
  eq([slotOf(hm.innerHTML, "all"), slotOf(hm.innerHTML, "focused"), slotOf(hm.innerHTML, "bundled")], ["left", "front", "right"], "Focused default: Focused front, All Votes peeking left, Omnibus peeking right");
  eq([scoreOf(hm.innerHTML, "all"), scoreOf(hm.innerHTML, "focused"), scoreOf(hm.innerHTML, "bundled")], ["62%", "79%", "36%"], "each deck card shows its own score (All Votes 62% = action-weighted blend of Focused 79% and Omnibus 36%, Focused 79%, Omnibus 36%)");
  ok(!hm.innerHTML.includes("pdxv3-ghost-row") && !hm.innerHTML.includes("Compare:</span>"), "no separate compare score row under the deck");
  ok(!hm.innerHTML.includes('class="pdxv3-bench"'), "Branch Benchmark peer-average bar is omitted from profile header");

  // Tap the ghosted Bundled 36% button -> switches lens, dismisses tooltip permanently, shows omnibus callout, highlights drop leaf
  const ghostBundledBtn = {
    disabled: false,
    classList: { contains: (c) => c === "pdxv3-lens-btn" },
    getAttribute(k) { return k === "data-pdxv3-lens" ? "bundled" : (k === "data-pdxv3-deck-card" ? "1" : null); },
    closest(sel) { return sel === "[data-pdxv3-lens]" ? this : null; },
  };
  listeners.click.forEach(fn => fn({ target: ghostBundledBtn, preventDefault() {} }));

  eq(activeLens, "bundled", "clicking the peeking Omnibus card rotates it to the front (active lens 'bundled')");
  eq(storage.pdx_wva_lens_seen, "1", "first toggle persists pdx_wva_lens_seen = '1' in localStorage");
  ok(!hm.innerHTML.includes('data-pdxv3-first-tip="1"'), "first-visit tooltip vanishes permanently after first toggle");
  ok(hm.innerHTML.includes('data-pdxv3-omnibus-callout="1"') && hm.innerHTML.includes("Omnibus Packaging Callout"), "Bundled toggle shows Omnibus Packaging Callout");
  eq([slotOf(hm.innerHTML, "all"), slotOf(hm.innerHTML, "focused"), slotOf(hm.innerHTML, "bundled")], ["right", "left", "front"], "Omnibus front: Focused peeking left, All Votes peeking right (deck rotated)");
  ok(/data-deck-from="right"[^>]*data-pdxv3-lens="bundled"|data-pdxv3-lens="bundled"[^>]*data-deck-from="right"/.test(hm.innerHTML), "Omnibus card animates in from its previous right slot");
  ok(hm.innerHTML.includes("H.R. 2882"), "Omnibus callout names the specific drop-causing bundled bill (H.R. 2882)");
  ok(leaf.classList.contains("pdxv3-drop-highlight"), "tapping ghosted score highlights affected topic leaf with .pdxv3-drop-highlight");
  ok(leaf.children.some(c => c.className.includes("pdxv3-drop-badge-injected")), "drop-highlight injects Omnibus score drop badge on leaf");
  ok(scrolledEl === leaf, "smoothly scrolls to first highlighted drop-causing element");

  // Switch back to Focused -> clears drop highlights and tooltip stays permanently gone
  const focusedPill = {
    disabled: false,
    getAttribute(k) { return k === "data-pdxv3-lens" ? "focused" : null; },
    closest(sel) { return sel === "[data-pdxv3-lens]" ? this : null; },
  };
  listeners.click.forEach(fn => fn({ target: focusedPill, preventDefault() {} }));
  eq(activeLens, "focused", "switching back to Focused pill works");
  ok(!leaf.classList.contains("pdxv3-drop-highlight"), "returning to Focused clears drop-highlight ring");
  ok(!hm.innerHTML.includes('data-pdxv3-first-tip="1"'), "first-visit tooltip stays permanently dismissed on subsequent toggles");

  // All Votes view: same column order
  const allPill = {
    disabled: false,
    getAttribute(k) { return k === "data-pdxv3-lens" ? "all" : null; },
    closest(sel) { return sel === "[data-pdxv3-lens]" ? this : null; },
  };
  listeners.click.forEach(fn => fn({ target: allPill, preventDefault() {} }));
  eq(activeLens, "all", "switching to All Votes pill works");
  eq([slotOf(hm.innerHTML, "all"), slotOf(hm.innerHTML, "focused"), slotOf(hm.innerHTML, "bundled")], ["front", "right", "left"], "All Votes front: Omnibus peeking left, Focused peeking right");
}

console.log(`\n${fail ? "✗" : "✓"} wva branch-fair: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
