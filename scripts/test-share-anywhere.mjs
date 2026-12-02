#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Unit tests for the PERSON-LEVEL SHARE AFFORDANCE in share-anywhere.js
// ─────────────────────────────────────────────────────────────────────────────
// share-anywhere.js exists because the app had two good share pipelines and no
// way to reach either from the surfaces a phone user actually opens. It answers
// one question — "what is the strongest shareable artifact for this person?" —
// and it must always have an answer.
//
// Three properties are load-bearing, and each of them fails silently, which is
// why they are tested rather than trusted:
//
//   1. THE TIER ORDER AND THE GUARD BOUNDARY. The whole-person record card wins
//      (PDXProfileCard — the Word vs Action read, its coverage and its receipts),
//      then the Official Record card, then the curated Say-vs-Do receipt, then a
//      profile link. An issueKey on the host row suppresses the summary, because a
//      button in a row about one bill must still send that bill. The record read
//      must go through publicCardsFor — the guarded, wave-1-gated accessor — and
//      never through cardsFor, or this module would become a second way out of
//      the app that skips the trust guards.
//   2. THE HONEST FALLBACK. When neither pipeline can serve a person, the control
//      still works and SAYS it is sharing a link. The old wiring offered a Share
//      button that toasted "No receipt to share yet" — a control that fails is
//      worse than a control that is honest about what it can do.
//   3. THE FIXED-SIZE CONTRACT. The control renders VISIBLE and its hydration may
//      only change attributes, one glyph inside a fixed-width slot, and the text
//      inside a height-reserved hint box. It may never insert or remove a node,
//      and it may never change its visible label — either would move a mobile
//      sheet after it opened, which is the layout jumpiness the stability work
//      just settled.
//
// Section 5 then gates the WIRING: an affordance nobody mounts is not an
// affordance, and the whole point of the change was reaching four named surfaces.
//
//   node scripts/test-share-anywhere.mjs
//
// No database, no network, no browser. Exit code is non-zero on the first failure.
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

const failures = [];
let passed = 0;
const ok = (cond, msg) => { cond ? passed++ : failures.push(msg); };

// ── A DOM small enough to reason about ───────────────────────────────────────
// Only the surface share-anywhere.js touches, so a test failure points at the
// module rather than at a mock.
function mkEl(cls) {
  const el = {
    _cls: new Set(String(cls || "").split(/\s+/).filter(Boolean)),
    _attr: {},
    children: [],
    parentNode: null,
    textContent: "",
    classList: {
      add: (...c) => c.forEach((x) => el._cls.add(x)),
      remove: (...c) => c.forEach((x) => el._cls.delete(x)),
      contains: (x) => el._cls.has(x),
    },
    setAttribute: (k, v) => { el._attr[k] = String(v); },
    getAttribute: (k) => (k in el._attr ? el._attr[k] : null),
    removeAttribute: (k) => { delete el._attr[k]; },
    append(child) { child.parentNode = el; el.children.push(child); return child; },
    querySelector(sel) {
      const want = sel.replace(/^\./, "");
      for (const c of el.children) if (c._cls.has(want)) return c;
      return null;
    },
    querySelectorAll() { return []; },
    get className() { return [...el._cls].join(" "); },
  };
  return el;
}
// A button as the module will meet it: wrapper > (button > icon span, hint span).
function mkBtn(pid, tier, issue) {
  const wrap = mkEl("pdxsa-wrap");
  const btn = mkEl("pdxsa-share-btn pdxsa-t-" + (tier || "link"));
  const ico = mkEl("pdxsa-ico");
  const lbl = mkEl("pdxsa-lbl");
  lbl.textContent = "Share";
  const hint = mkEl("pdxsa-hint");
  btn.append(ico); btn.append(lbl);
  wrap.append(btn); wrap.append(hint);
  btn.setAttribute("data-pid", pid);
  if (issue) btn.setAttribute("data-issue", issue);
  btn.setAttribute("data-pdxsa-pending", "1");
  return { wrap, btn, ico, lbl, hint };
}

// ── Sandbox ──────────────────────────────────────────────────────────────────
const noopEl = () => ({
  style: {}, textContent: "", hidden: false, innerHTML: "",
  classList: { add() {}, remove() {}, contains: () => false },
  setAttribute() {}, getAttribute: () => null, removeAttribute() {},
  appendChild() {}, removeChild() {}, querySelector: () => null,
  querySelectorAll: () => [], addEventListener() {}, closest: () => null,
});
// Document-level listeners are recorded rather than discarded: the module binds
// one to the curated feed's arrival event, and that listener is the only thing
// standing between a memoised tier and a stale answer (section 4).
const docListeners = {};
const fire = (name) => (docListeners[name] || []).forEach((fn) => fn({ type: name }));
const ctx = {
  console,
  document: {
    readyState: "complete",
    head: noopEl(), body: noopEl(), documentElement: noopEl(),
    createElement: noopEl, getElementById: () => null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener(name, fn) { (docListeners[name] = docListeners[name] || []).push(fn); },
  },
  location: { hash: "", origin: "https://politidex.fyi", pathname: "/" },
  navigator: {},
  setTimeout: (fn) => { try { fn(); } catch (e) {} return 0; },
  clearTimeout: () => {},
  setInterval: () => 0, clearInterval: () => {},
  JSON, Math, Date, Promise, Object, Array, String, Number, Boolean,
  encodeURIComponent, decodeURIComponent,
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
ctx.addEventListener = () => {};

ctx.PROFILES = ctx.window.PROFILES = {
  rep_record:  { name: "Rep Record",  office: "U.S. House" },
  rep_receipt: { name: "Rep Receipt", office: "U.S. House" },
  rep_nothing: { name: "Rep Nothing", office: "State House" },
};

// The two owning modules, stubbed at exactly their public read surface. Note
// cardsFor is present and always throws: if share-anywhere.js ever reaches for
// the UNGUARDED list, section 1 turns red instead of shipping a card that
// skipped the guards.
const CARD = {
  pid: "rep_record", issueKey: "national_debt", measureNumber: "H.R. 1",
  issue: { label: "💰 National Debt" }, verdict: { key: "contradicts", cls: "v-contradicts" },
};
const CARD_OTHER = Object.assign({}, CARD, { issueKey: "healthcare", measureNumber: "H.R. 9", issue: { label: "🏥 Health Care" } });
const RECEIPT = { pid: "rep_receipt", name: "Rep Receipt", headline: "Promised, then voted the other way", verdict: { key: "contradicts" }, issueKey: "taxes", issue: { label: "🧾 Taxes" } };

// The record-direction feed. Two cards, on two issues the say-vs-do feed says
// nothing about — which is the whole point of the feed: it only ever covers rows
// where nothing was stated. RD_SPLIT carries measureNumbers because a split
// record cites both sides, and both bills are the evidence.
const RD_ORIGIN = "record_direction";
const RD_CARD = {
  pid: "rep_record", issueKey: "border_security", measureNumber: "S. 2",
  issue: { label: "🛡 Strong Border & Enforcement" }, said: null, origin: RD_ORIGIN,
  verdict: { key: "record_direction", cls: "v-record-direction" },
};
const RD_SPLIT = {
  pid: "rep_record", issueKey: "cut_spending", measureNumber: "H.Amdt. 232",
  measureNumbers: ["H.Amdt. 235", "H.Amdt. 232"],
  issue: { label: "✂️ Cut Federal Spending" }, said: null, origin: RD_ORIGIN,
  sides: { with: {}, against: {} },
  verdict: { key: "record_direction", cls: "v-record-direction" },
};
// A member with NOTHING in the say-vs-do feed and a record-direction card on one
// issue. Before this wiring they were tier 'link' on every surface — the five
// live members in that state held 72 shareable rows between them.
const RD_ONLY = Object.assign({}, RD_CARD, { pid: "rep_rdonly", issueKey: "social_security",
  measureNumber: "H.R. 82", issue: { label: "👵 Social Security" } });

// Massie, the reported case. His strongest card overall is about a DIFFERENT
// issue, so any wrong-issue fallback would surface it from the Israel drawer.
const M_CARD_ISRAEL = { pid: "massie", issueKey: "israel_support", measureNumber: "H.R. 8034",
  issue: { label: "🇮🇱 Israel Support" }, verdict: { key: "consistent", cls: "v-consistent" } };
const M_CARD_OTHER = { pid: "massie", issueKey: "fed_reserve", measureNumber: "H.R. 24",
  issue: { label: "🏦 Audit the Fed" }, verdict: { key: "consistent", cls: "v-consistent" } };
const M_RECEIPT_ISRAEL = { pid: "massie", issueKey: "israel_support", headline: "Israel aid", verdict: { key: "consistent" }, issue: { label: "🇮🇱 Israel Support" } };
const M_RECEIPT_OTHER = { pid: "massie", issueKey: "fed_reserve", headline: "Audit the Fed", verdict: { key: "consistent" }, issue: { label: "🏦 Audit the Fed" } };

const calls = [];
ctx.PDXReceiptCards = ctx.window.PDXReceiptCards = {
  cardsFor() { throw new Error("share-anywhere must not read the unguarded card list"); },
  publicCardsFor(pid, o) {
    if (pid === "massie") {
      const mi = (o && o.issueKey) || "";
      if (!mi) return [M_CARD_OTHER, M_CARD_ISRAEL];
      if (mi === "israel_support") return ctx.__massieNoIsraelCard ? [] : [M_CARD_ISRAEL];
      if (mi === "fed_reserve") return [M_CARD_OTHER];
      return [];
    }
    if (pid !== "rep_record") return [];
    const iss = (o && o.issueKey) || "";
    if (iss === "healthcare") return [CARD_OTHER];
    if (iss && iss !== "national_debt") return [];
    return [CARD];
  },
  warm(pid) { calls.push(["warm", pid]); return Promise.resolve(null); },
  share(card, btn) { calls.push(["rc.share", card, btn]); return "rc"; },
  RECORD_DIRECTION_ORIGIN: RD_ORIGIN,
  // The record-direction feed's own guarded accessor, kept out of publicCardsFor
  // by receipt-cards.js on purpose. It throws for anyone else, so a resolver that
  // reached for these cards on a member who has none would turn this file red
  // rather than quietly widening the feed.
  publicRecordDirectionCardsFor(pid, o) {
    const iss = (o && o.issueKey) || "";
    if (pid === "rep_rdonly") return (!iss || iss === "social_security") ? [RD_ONLY] : [];
    if (pid !== "rep_record") return [];
    if (iss === "border_security") return [RD_CARD];
    if (iss === "cut_spending") return [RD_SPLIT];
    if (iss) return [];
    return [RD_CARD, RD_SPLIT];
  },
};
ctx.PDXReceipts = ctx.window.PDXReceipts = {
  forPolitician(pid) { return pid === "rep_receipt" ? RECEIPT : (pid === "massie" ? M_RECEIPT_OTHER : null); },
  // Mirrors say-vs-do.js bestReceipt(): when nothing matches the issue it falls
  // back to the member's first receipt. share-anywhere.js must not trust that.
  find(pid, iss) {
    if (pid === "massie") return iss === "israel_support" ? M_RECEIPT_ISRAEL : M_RECEIPT_OTHER;
    return pid === "rep_receipt" ? RECEIPT : null;
  },
  share(r, btn) { calls.push(["svd.share", r, btn]); return "svd"; },
};
ctx.pdxSharePolitician = ctx.window.pdxSharePolitician = (pid) => { calls.push(["link", pid]); };
ctx._showToast = ctx.window._showToast = (m) => { calls.push(["toast", m]); };

const SRC = read("share-anywhere.js");
// The source-level assertions below are about what the module DOES, and this file
// is heavily commented — including quoting the dead-end toast it replaced. So they
// run against the code with comments removed, or the prose would answer for the
// code. `[^:]` keeps `https://` out of the line-comment match.
const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
vm.createContext(ctx);
new vm.Script(SRC, { filename: "share-anywhere.js" }).runInContext(ctx);

const SA = ctx.window.PDXShareAnywhere;
ok(!!SA, "module: share-anywhere.js registers window.PDXShareAnywhere");

const run = async () => {

// ── 1. Tier order and the guard boundary ─────────────────────────────────────
{
  const a = SA.state("rep_record");
  ok(a && a.tier === "record", "tier: a member with a guard-cleared card resolves to 'record'");
  ok(a && a.card === CARD, "tier: the resolved card is the one publicCardsFor returned, unmodified");
  ok(/H\.R\. 1/.test(a.what) && /National Debt/.test(a.what),
     "tier: 'what' names the bill AND the issue — the two things that make the image checkable");

  const b = SA.state("rep_receipt");
  ok(b && b.tier === "receipt", "tier: no record card but a curated receipt resolves to 'receipt'");
  ok(b && b.receipt === RECEIPT, "tier: the resolved receipt is PDXReceipts' own object");

  const c = SA.state("rep_nothing");
  ok(c && c.tier === "link", "tier: a member with neither resolves to 'link' rather than to null");
  ok(SA.state("rep_nothing") !== null && SA.state("") === null,
     "tier: state() is null ONLY for an empty pid — never for a person");

  // Issue scoping: a row about one issue must not silently share another.
  const d = SA.state("rep_record", { issueKey: "healthcare" });
  ok(d.card === CARD_OTHER, "tier: an issueKey selects that issue's card");
  // An issue NEITHER feed covers. A card about a different issue is never the
  // answer to an issue-scoped ask — it is the wrong-subject share the issue
  // drawer's corner icon used to open — so this resolves to the honest link.
  const e = SA.state("rep_record", { issueKey: "voting_access" });
  ok(e.tier === "link" && e.card === null && e.receipt === null,
     "tier: an issue no feed covers resolves to the honest link, never to the member's card about another issue");
  const e2 = SA.state("rep_receipt", { issueKey: "healthcare" });
  ok(e2.tier === "link" && e2.receipt === null,
     "tier: an issue with no matching Say-vs-Do receipt never borrows the member's receipt about another issue");

  ok(/publicCardsFor/.test(CODE) && !/\bcardsFor\s*\(/.test(CODE.replace(/publicCardsFor/g, "publicCF").replace(/publicRecordDirectionCardsFor/g, "publicRDCF")),
     "guards: the record read goes through publicCardsFor only — the unguarded cardsFor is never called");
  ok(/publicRecordDirectionCardsFor/.test(CODE) &&
     !/recordDirectionCardsFor\s*\(/.test(CODE.replace(/publicRecordDirectionCardsFor/g, "publicRDCF")),
     "guards: the record-direction read goes through publicRecordDirectionCardsFor only — the unguarded recordDirectionCardsFor is never called");
  ok(!/renderImage|canvasToBlob|navigator\.share/.test(CODE),
     "guards: this module renders no image and calls no share API itself, so 'sourced, dated, verdict-stamped, branded' stays a property of the two pipelines");
}

// ── 1b. The record-direction feed ────────────────────────────────────────────
// The measured failure this section exists to prevent: 4,111 (member, issue)
// pairs held a finished, guard-cleared record-direction card and the universal
// Share control resolved a card about a DIFFERENT issue for 4,039 of them and a
// bare profile link for the other 72. Zero resolved to the row in hand. The
// artifact was built, cleared and unreachable.
{
  // ① The acceptance property, stated as a property rather than a case: where a
  //    record-direction card exists for the issue asked about, the resolved card
  //    IS about that issue.
  const rd = SA.state("rep_record", { issueKey: "border_security" });
  ok(rd.tier === "record" && rd.card === RD_CARD,
     "record-direction: an issue with a record-direction card resolves to THAT card");
  ok(rd.card.issueKey === "border_security",
     "record-direction: the resolved card's issueKey equals the issue asked about — the acceptance property");
  ok(rd.recordDirection === true,
     "record-direction: state() flags which feed the card came from, read off the card's own origin stamp");

  // ② No wrong-issue substitution. This is the same assertion from the other
  //    side: the member HAS a stronger say-vs-do card (CARD, national_debt) and
  //    it must not be what a border_security row sends.
  ok(rd.card !== CARD && rd.card !== CARD_OTHER,
     "record-direction: a row with its own card never sends the member's say-vs-do card about another issue");
  const split = SA.state("rep_record", { issueKey: "cut_spending" });
  ok(split.card === RD_SPLIT, "record-direction: each issue resolves its own card, not the feed's first one");
  ok(/H\.Amdt\. 235 & H\.Amdt\. 232/.test(split.what),
     "record-direction: a split record names BOTH bills in 'what' — both sides are the evidence");

  // ③ The say-vs-do path is untouched where it had an answer. Live measurement:
  //    704 issue-matched say-vs-do cards before, 704 identical after.
  const svd = SA.state("rep_record", { issueKey: "national_debt" });
  ok(svd.card === CARD && svd.recordDirection === false,
     "record-direction: an issue the say-vs-do feed covers still resolves to the say-vs-do card, unchanged");
  ok(SA.state("rep_record", { issueKey: "healthcare" }).card === CARD_OTHER,
     "record-direction: a stance row's own contradiction card still wins — the new feed is a fallback, never a preemption");
  ok(SA.state("rep_receipt").receipt === RECEIPT && SA.state("rep_receipt").tier === "receipt",
     "record-direction: the curated Say-vs-Do receipt tier is unaffected");

  // ④ A member the say-vs-do feed knows nothing about. Five live members were in
  //    exactly this state, holding 72 shareable rows behind a bare link.
  const only = SA.state("rep_rdonly", { issueKey: "social_security" });
  ok(only.tier === "record" && only.card === RD_ONLY,
     "record-direction: a member with no say-vs-do cards at all is no longer reduced to a link");
  ok(SA.state("rep_rdonly").tier === "record",
     "record-direction: their whole-person share resolves too — no issue was named, so there is no issue to get wrong");
  ok(SA.state("rep_rdonly", { issueKey: "healthcare" }).tier === "link",
     "record-direction: an issue they hold no card for still falls to the honest link — a wrong-issue record-direction card would be the same substitution this fixes");

  // ⑤ The copy. A card that claims no stated position must not be announced as
  //    one, and the promise must name what the card actually prints.
  ok(/no stated position is claimed/i.test(rd.label),
     "record-direction: the accessible name says out loud that no stated position is claimed");
  ok(/counts by direction/i.test(rd.label) && /counts by direction/i.test(rd.hint),
     "record-direction: both the promise and the hint name counts by direction, not a single vote");
  ok(!/%/.test(rd.label) && !/%/.test(rd.hint) && !/%/.test(rd.what),
     "record-direction: no percentage anywhere in what this control promises");
  ok(!/\b(republican|democrat|party|loyal)/i.test(rd.label + rd.hint),
     "record-direction: no party framing in the promise");
  ok(!/\b(supports?|opposes?|believes?|stance|position on)\b/i.test(rd.hint),
     "record-direction: the hint attributes no stance to the person");
  ok(svd.label !== rd.label && svd.hint !== rd.hint,
     "record-direction: the two feeds describe themselves differently — a reader is told which one they are sending");
  ok(rd.tier === "record" && rd.cls === svd.cls && rd.ico === svd.ico,
     "record-direction: it stays tier 'record' with the same glyph and class, so no host surface has to learn a new tier");

  // ⑥ Dispatch. The card goes to the module that built it, unmodified.
  calls.length = 0;
  SA.share("rep_record", null, { issueKey: "border_security" });
  const sent = calls.find((c) => c[0] === "rc.share");
  ok(sent && sent[1] === RD_CARD,
     "record-direction: tapping Share hands the record-direction card to PDXReceiptCards.share, unmodified");
  ok(!calls.some((c) => c[0] === "link"),
     "record-direction: it no longer falls through to the bare profile link");

  // ⑦ Thresholds are the owning module's business. This file must not restate
  //    them, and the resolver must not second-guess them: whatever
  //    publicRecordDirectionCardsFor hands over is already past every guard.
  //    ("how it was judged" is reader copy and is not a threshold, so the match
  //    is on the threshold vocabulary itself — the constants, the index tokens
  //    and the dominance ratio.)
  ok(!/MIN_JUDGED|MIN_PRIMARY|MEMBER_FLOOR|DOMINANCE|0\.75|\brecord_(direction|split|thin|none|uniform_thin)\b|characterised|\.judged\b|\.advances\b|\.opposes\b/.test(CODE),
     "record-direction: the resolver holds no eligibility threshold of its own — it asks the owning module and takes the answer");
}

// ── 1c. The issue drawer's corner icon opens THIS issue ──────────────────────
// Reported: the receipt icon in the top-right of an issue drawer opened a
// receipt for a different issue. The drawer mounts the control with the open
// issue and hideEmpty, so the card it opens must be that issue's, and where
// nothing is on file for the issue the icon is hidden and a tap does nothing.
{
  const m = SA.state("massie", { issueKey: "israel_support" });
  ok(m.tier === "record" && m.card === M_CARD_ISRAEL && m.card.issueKey === "israel_support",
     "drawer: Massie × Israel support resolves to the Israel support card, not his strongest card on another issue");
  ok(/Israel Support/.test(m.what) && !/Audit the Fed/.test(m.label),
     "drawer: the accessible name names Israel support, not a different issue");
  calls.length = 0;
  const btnM = mkBtn("massie", "record", "israel_support");
  btnM.btn.removeAttribute("data-pdxsa-pending");
  btnM.btn.setAttribute("data-pdxsa-hide-empty", "1");
  SA.share("massie", btnM.btn);
  const sentM = calls.find((c) => c[0] === "rc.share");
  ok(sentM && sentM[1] === M_CARD_ISRAEL,
     "drawer: tapping the icon on Massie × Israel support shares the Israel support card");

  // No record card for the issue: the receipt for THIS issue still answers…
  ctx.__massieNoIsraelCard = true;
  fire("pdx:data:acctSpotlight"); // drops the memo, as a data arrival would
  const mr = SA.state("massie", { issueKey: "israel_support" });
  ctx.__massieNoIsraelCard = false;
  fire("pdx:data:acctSpotlight");
  ok(mr.tier === "receipt" && mr.receipt === M_RECEIPT_ISRAEL,
     "drawer: with no record card, the Israel support Say-vs-Do receipt is used — never the Audit the Fed one");

  // …and an issue with nothing on file is never filled from another issue.
  const none = SA.state("massie", { issueKey: "gun_rights" });
  ok(none.tier === "link" && !none.card && !none.receipt,
     "drawer: an issue with no card or receipt resolves to nothing — find()'s other-issue fallback is rejected");
  const html = SA.buttonHtml({ pid: "massie", issueKey: "gun_rights", hideEmpty: true });
  ok(/data-pdxsa-hide-empty="1"/.test(html) && /data-pdxsa-tier="link"/.test(html),
     "drawer: the hide-empty icon carries the marker the drawer stylesheet hides on tier 'link'");
  calls.length = 0;
  const btnN = mkBtn("massie", "link", "gun_rights");
  btnN.btn.removeAttribute("data-pdxsa-pending");
  btnN.btn.setAttribute("data-pdxsa-hide-empty", "1");
  await SA.share("massie", btnN.btn);
  ok(!calls.some((c) => c[0] === "rc.share" || c[0] === "svd.share" || c[0] === "link"),
     "drawer: tapping a hide-empty icon with nothing on file for the issue does nothing");

  const cons = read("consistency.js");
  ok(/cls: 'pdxgap-shareico',[\s\S]{0,80}hideEmpty: !!issueKey/.test(cons),
     "drawer: the corner icon is mounted with the open issue and hideEmpty");
  ok(/\.pdxgap-hshare \.pdxsa-share-btn\[data-pdxsa-hide-empty\]\[data-pdxsa-tier="link"\]\{visibility:hidden/.test(cons),
     "drawer: the corner icon is hidden in place (no reflow) when nothing is on file for the issue");
}

// ── 2. The honest fallback ───────────────────────────────────────────────────
{
  const link = SA.state("rep_nothing");
  ok(/no verdict-stamped share card/i.test(link.label),
     "fallback: the accessible name states that no card is on file rather than implying one");
  ok(/profile/i.test(link.label), "fallback: the accessible name says a profile link is what will be sent");
  ok(/link/i.test(link.hint) && /no verdict-stamped card/i.test(link.hint),
     "fallback: the visible hint says the same thing the accessible name does");
  ok(link.ico === "🔗", "fallback: the link tier is cued by a link glyph, not by a card glyph");

  const rec = SA.state("rep_record");
  ok(/Official Record/.test(rec.label) && /source/.test(rec.label),
     "fallback: the record tier promises the source, because the card prints it");
  const rcp = SA.state("rep_receipt");
  ok(/Say-vs-Do/.test(rcp.label), "fallback: the receipt tier names the curated feed by its own name");
  ok(rec.label !== rcp.label && rcp.label !== link.label,
     "fallback: all three tiers describe themselves differently — the label is the promise");

  ok(!/No receipt to share yet/.test(CODE),
     "fallback: the dead-end toast the old wiring showed is not reachable from this module");
}

// ── 3. The fixed-size contract ───────────────────────────────────────────────
{
  const html = SA.buttonHtml({ pid: "rep_nothing", hint: true, block: true, fallback: "copy" });
  ok(html && html.indexOf("pdxsa-share-btn") !== -1, "markup: buttonHtml emits the control");
  ok(!/\shidden\b/.test(html) && !/display:\s*none/.test(html),
     "markup: the control renders VISIBLE — fail-open, so hydration cannot make it appear");
  ok(/class="pdxsa-ico"/.test(html), "markup: the icon lives in its own fixed-width slot");
  ok(/class="pdxsa-lbl">Share</.test(html), "markup: the visible label is present and neutral before the tier is known");
  ok(/data-pdxsa-fallback="copy"/.test(html), "markup: the in-sheet fallback mode is carried on the element");
  ok(/data-pdxsa-tier="link"/.test(html), "markup: the current tier is on the element, so CSS and tests can both read it");
  ok(/class="pdxsa-hint"/.test(html), "markup: the hint line is emitted when the host asks for it");
  ok(SA.buttonHtml({ pid: "" }) === "", "markup: no pid means no control rather than a broken one");

  // What hydration is allowed to change. This is the layout-shift contract.
  const { wrap, btn, ico, lbl, hint } = mkBtn("rep_record", "link");
  const beforeChildren = btn.children.length;
  const beforeLabel = lbl.textContent;
  const beforeWrap = wrap.children.length;
  SA.apply(btn, SA.state("rep_record"));
  ok(btn.children.length === beforeChildren && wrap.children.length === beforeWrap,
     "stability: apply() inserts and removes no nodes");
  ok(lbl.textContent === beforeLabel,
     "stability: apply() leaves the visible label untouched, so the control's width cannot change");
  ok(ico.textContent === "🏛️", "stability: apply() swaps only the glyph inside the fixed-width icon slot");
  ok(btn.classList.contains("pdxsa-t-record") && !btn.classList.contains("pdxsa-t-link"),
     "stability: apply() moves the tier class so the accent colour follows the answer");
  ok(/Official Record/.test(btn.getAttribute("aria-label") || ""),
     "stability: apply() upgrades the accessible name to name the real artifact");
  ok(/Official Record card/.test(hint.textContent),
     "stability: apply() repaints the hint inside its height-reserved box");
  ok(btn.getAttribute("data-pdxsa-pending") === null,
     "stability: a hydrated button is not hydrated twice");

  ok(!/\.hidden\s*=|removeAttribute\(\s*['"]hidden|removeChild|parentNode\.removeChild/.test(CODE),
     "stability: nothing in this module hides, reveals or deletes its own control");
  ok(/pdxsa-busy/.test(CODE) && !/innerHTML\s*=\s*['"][^'"]*Building/.test(CODE),
     "stability: the busy state is a class, not a label rewrite that would resize the button mid-gesture");
}

// ── 4. Dispatch ──────────────────────────────────────────────────────────────
{
  calls.length = 0;
  const r1 = SA.share("rep_record", null);
  ok(calls.some((c) => c[0] === "rc.share" && c[1] === CARD),
     "dispatch: the record tier hands the card straight to PDXReceiptCards.share");
  ok(r1 === "rc", "dispatch: the record tier returns the pipeline's own result synchronously when the card is ready");

  calls.length = 0;
  SA.share("rep_receipt", null);
  ok(calls.some((c) => c[0] === "svd.share" && c[1] === RECEIPT),
     "dispatch: the receipt tier hands the receipt to PDXReceipts.share");
  ok(!calls.some((c) => c[0] === "rc.share"),
     "dispatch: a receipt is never routed through the Official Record pipeline");

  calls.length = 0;
  await SA.share("rep_nothing", null);
  ok(calls.some((c) => c[0] === "warm" && c[1] === "rep_nothing"),
     "dispatch: an empty-looking member is WARMED inside the same tap before the link fallback is accepted");
  ok(calls.some((c) => c[0] === "link" && c[1] === "rep_nothing"),
     "dispatch: with nothing on file the tap opens the profile share sheet — it does not fail");
  ok(calls.some((c) => c[0] === "toast" && /profile link/i.test(c[1])),
     "dispatch: the reader is told a link is being shared instead of a card");

  // Warming happens once per member, however many buttons ask.
  calls.length = 0;
  await Promise.all([SA.warm("rep_nothing"), SA.warm("rep_nothing")]);
  ok(calls.filter((c) => c[0] === "warm").length === 0,
     "dispatch: a settled member is not re-warmed by later buttons");

  // Memoisation must never outlive the answer it cached. Two cases: a 'link' read
  // before the record settled is provisional and must be re-read, and a settled
  // 'link' must be dropped when the curated feed finally loads — otherwise the
  // weakest tier is frozen in for the session and a real receipt is denied.
  let lateReceipt = null;
  ctx.PDXReceipts.forPolitician = (pid) => {
    if (pid === "rep_receipt") return RECEIPT;
    if (pid === "rep_late" || pid === "rep_prov") return lateReceipt;
    return null;
  };
  ok(SA.state("rep_prov").tier === "link", "memo: a member with nothing loaded yet reads as 'link'");
  lateReceipt = { pid: "rep_prov", name: "Rep Prov", headline: "Arrived late", verdict: { key: "flag" } };
  ok(SA.state("rep_prov").tier === "receipt",
     "memo: a 'link' read BEFORE the record settled is provisional and re-read, never cached");

  lateReceipt = null;
  await SA.warm("rep_late");
  ok(SA.state("rep_late").tier === "link", "memo: a settled member with nothing on file reads as 'link'");
  lateReceipt = { pid: "rep_late", name: "Rep Late", headline: "Arrived late", verdict: { key: "flag" } };
  ok(SA.state("rep_late").tier === "link", "memo: that settled answer is cached, so guards are not re-run per keystroke");
  fire("pdx:data:acctSpotlight");
  ok(SA.state("rep_late").tier === "receipt",
     "memo: the cache is dropped when the on-demand curated feed arrives, so a late receipt is surfaced rather than denied");

  const h = mkBtn("rep_receipt", "link");
  calls.length = 0;
  h.btn.setAttribute("data-pdxsa-fallback", "copy");
  ctx.window._pdxCopyShareLink = () => calls.push(["copy"]);
  await SA.share("rep_nothing", h.btn);
  ok(calls.some((c) => c[0] === "copy") && !calls.some((c) => c[0] === "link"),
     "dispatch: a button already inside the share sheet copies the link instead of reopening the sheet it stands in");
}

// ── 4b. The summary tier ─────────────────────────────────────────────────────
// The whole-person record card (PDXProfileCard) sits ABOVE both pipelines: a
// share from a person-level surface should send the whole read, not one receipt
// of it. Two things make that safe rather than greedy — it is suppressed the
// moment the host row is about one issue, and it is resolved through the card
// module's cheap memoised brief() rather than a full build per keystroke.
{
  ctx.window.PDXProfileCard = {
    brief(pid) {
      if (pid !== "rep_record" && pid !== "rep_receipt") return null;
      return { pid: pid, verdict: { ico: "◑", label: "Mixed record" },
               breakdown: { consistent: 3, mixed: 1, contradicts: 1 } };
    },
    read(pid) { return this.brief(pid); },
    share(pid, btn) { calls.push(["pc.share", pid, btn]); return "pc"; },
  };
  fire("pdx:data:acctSpotlight");   // drop the memo so the new module is seen

  const s = SA.state("rep_record");
  ok(s.tier === "summary", "summary: a member with a card resolves to the top 'summary' tier");
  ok(s.card === CARD,
     "summary: the record card is still resolved alongside it, so dispatch can step down if the card module is missing");
  ok(s.ico === "⚖️", "summary: the tier is cued by the Word vs Action glyph — the read it comes from");
  ok(/record card/i.test(s.hint) && !/%/.test(s.hint),
     "summary: the visible hint promises a record card and no percentage");
  ok(/Mixed record/.test(s.label) && /3 backed up/.test(s.label) && /1 contradicted/.test(s.label),
     "summary: the accessible name states the verdict and the counts the image will carry");
  ok(!/%/.test(s.label),
     "summary: the accessible name prints no percentage either — the retired rate must not survive in an aria-label");

  const iss = SA.state("rep_record", { issueKey: "healthcare" });
  ok(iss.tier === "record" && iss.card === CARD_OTHER,
     "summary: an issueKey SUPPRESSES the summary — a share button in a row about one bill still sends that bill");

  calls.length = 0;
  const r = SA.share("rep_record", null);
  ok(calls.some((c) => c[0] === "pc.share" && c[1] === "rep_record") && r === "pc",
     "summary: the tap is routed to PDXProfileCard.share with the pid");
  ok(!calls.some((c) => c[0] === "rc.share"),
     "summary: the single-receipt pipeline is not also fired — one tap, one artifact");

  // Step-down, not fall-through: losing the card module must cost the reader the
  // best image, not the whole gesture.
  const keep = ctx.window.PDXProfileCard;
  ctx.window.PDXProfileCard = { brief: keep.brief, read: keep.read };  // no share()
  fire("pdx:data:acctSpotlight");
  calls.length = 0;
  SA.share("rep_record", null);
  ok(calls.some((c) => c[0] === "rc.share" && c[1] === CARD),
     "summary: with the card module half-loaded the tap falls back to the Official Record card rather than to a bare link");
  ctx.window.PDXProfileCard = keep;
  fire("pdx:data:acctSpotlight");

  const { btn, ico, lbl, hint } = mkBtn("rep_record", "link");
  const beforeLabel = lbl.textContent;
  SA.apply(btn, SA.state("rep_record"));
  ok(ico.textContent === "⚖️" && lbl.textContent === beforeLabel,
     "summary: hydrating INTO the new tier still only swaps the glyph — the fixed-size contract covers the tier that was added last");
  ok(btn.classList.contains("pdxsa-t-summary") && !btn.classList.contains("pdxsa-t-link"),
     "summary: the tier class moves, so the accent follows the answer");
  ok(/record card/i.test(hint.textContent), "summary: the hint box repaints to the new promise");

  delete ctx.window.PDXProfileCard;
  fire("pdx:data:acctSpotlight");
  ok(SA.state("rep_record").tier === "record",
     "summary: with the card module absent entirely the resolver behaves exactly as it did before it existed");
}

// ── 5. The wiring — the four surfaces the affordance was built for ───────────
{
  const html = read("index.html");
  ok(/<script defer src="\/share-anywhere\.js"><\/script>/.test(html),
     "wiring: index.html loads share-anywhere.js");
  ok(html.indexOf('id="pdx-share-artifact"') !== -1,
     "wiring: the share sheet has an artifact row — the one row every compact card and the profile modal header inherit");
  ok(html.indexOf("share-anywhere.js") > html.indexOf("receipt-cards.js"),
     "wiring: the resolver loads after both pipelines it chooses between");

  const pf = read("profiles-full.js");
  ok(/pdx-share-artifact/.test(pf) && /PDXShareAnywhere/.test(pf),
     "wiring: pdxSharePolitician fills the artifact row, so the FULL PROFILE and every compact card reach the image share");
  ok(/hydrateSoon/.test(pf), "wiring: the artifact row is hydrated after it is painted");

  const eye = read("all-seeing-eye.js");
  ok(/function shareAct/.test(eye), "wiring: SEARCH RESULTS have a share action");
  ok(/id === 'share'/.test(eye), "wiring: the search share action is handled rather than declared and ignored");
  ok(/Share the record card/.test(eye) && /Share the receipt/.test(eye) && /Share profile link/.test(eye),
     "wiring: the search action names the artifact it will send, so its label is a promise the tap keeps");
  ok(/t === 'summary'/.test(eye) && /Share their record card/.test(eye),
     "wiring: SEARCH knows about the summary tier — without its own branch a person row would offer to 'Share profile link' and then send an image, which is a label that lies");
  ok(/acts\.push\(shareAct\(e\.id, e\.issueKey \|\| ''\)\)/.test(eye),
     "wiring: a search RECEIPT row shares that row's issue, not some other issue of the same member");

  const cons = read("consistency.js");
  ok(/_saShareHtml/.test(cons) && /pdxgap-hshare/.test(cons),
     "wiring: the mobile compact profile sheet (the gap sheet) has a person-level share in its header");
  ok(/_saHydrateSoon\(\);/.test(cons), "wiring: the gap sheet hydrates that control on every open");
  ok(/_rcShareHtml\(pid, issueKey, \{ block: true \}\)/.test(cons),
     "wiring: the 🏛️ column keeps its own fail-closed, Official-Record-only button — the new control complements it rather than replacing it");

  const css = read("say-vs-do.css");
  ok(/@media \(hover: none\)/.test(css) && /\.svd-mini-share \{\s*\n?\s*opacity: 1;/.test(css.replace(/\r/g, "")),
     "wiring: the Say-vs-Do mini card's share button is fully visible on touch, where :hover never fires");
  ok(/\.pdxsa-hint \{[\s\S]*?min-height/.test(css),
     "wiring: the hint box reserves its height, which is what lets the fallback be stated in prose");
  ok(/\.pdxsa-share-btn \.pdxsa-ico \{[\s\S]*?width:/.test(css),
     "wiring: the icon slot has a fixed width in CSS, not only in the markup's intent");

  const svd = read("say-vs-do.js");
  ok(/anchored/.test(svd) && /btn && btn\.getBoundingClientRect/.test(svd),
     "wiring: the desktop destination menu tolerates having no anchor, so a surface that closes itself before sharing does not throw");

  const sw = read("sw.js");
  ok(!/'\/share-anywhere\.js'/.test(sw), "wiring: the resolver is runtime-cached under the v622 gateway-only precache, not on SHELL_ASSETS");
  // A floor, not a pin: the point is that the shell version moved past the
  // release that added this asset, so it actually ships. Pinning the exact
  // version makes every later, unrelated bump fail here for no reason.
  const swv = sw.match(/CACHE_VERSION\s*=\s*['"]v(\d+)['"]/);
  ok(swv && Number(swv[1]) >= 40,
     `wiring: the shell version is bumped so the new asset actually ships (found ${swv ? "v" + swv[1] : "none"})`);
}

  // ── report ─────────────────────────────────────────────────────────────────
  if (failures.length) {
    console.error("\n✗ share anywhere: " + failures.length + " failure(s)\n");
    failures.forEach((f) => console.error("  · " + f));
    console.error("");
    process.exit(1);
  }
  console.log("✓ share anywhere: all " + passed + " assertions passed");
};

run().catch((e) => { console.error(e); process.exit(1); });
