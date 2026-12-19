#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-profile-share-card.mjs — approved v2 Politician Profile Share Card
// ─────────────────────────────────────────────────────────────────────────────
// Verifies the v2 Option D politician profile share card in share-record-image.js
// and its wiring in share-links.js:
//   1. Option D 70% gold-pillar PDX emblem + Congress/chamber letterhead band
//      for U.S. House, U.S. Senate, State Legislature, Governor, and Executive.
//   2. No duplicate small PDX mark above the portrait and no 50px top spacer
//      (portrait hex and identity column share the exact same top y).
//   3. Live Word vs Action block (e.g. "54% · Contradicted" / "13 of 33 tested")
//      plus honest fallback when untested.
//   4. On This Page tiles (By topic, Evidence, Voting record) and Formal Record
//      (Strongest patterns + Ran both ways + tail note).
//   5. Positive Coverage & Transparency disclosure box ("track down every piece",
//      "Updated <date>", "See something missing? Help add evidence → politidex.fyi")
//      and politidex.fyi/p/<slug> + POLITIDEX · BOUND BY TRUTH footer.
//   6. share-links.js exposes profileCardButtonHtml / openProfileCard.
//   7. Formal-record issue rows follow the issues tree colours (PDXIssueColors) and
//      order (PDXStanceTree.placement, else PDXIssueColors.sortByFamily).
//
//   node scripts/test-profile-share-card.mjs

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };

const win = {
  location: { origin: "https://politidex.fyi", pathname: "/p/massie", href: "https://politidex.fyi/p/massie" },
  PROFILES: {
    massie: { name: "Thomas Massie", office: "U.S. Representative", district: "Kentucky's 4th Congressional District (KY-04)", state: "Kentucky", party: "Republican" },
    barrasso: { name: "John Barrasso", office: "U.S. Senator", state: "Wyoming", party: "R" },
    cox: { name: "Spencer Cox", office: "Governor", state: "Utah", party: "R" },
    state_rep: { name: "Jane Doe", office: "State Representative", state: "Utah", party: "D" }
  },
  ISSUE_MAP: {
    transparency: { label: "Transparency & Anti-Corruption" },
    peace: { label: "Peace Through Strength" },
    crime: { label: "Tough on Crime" }
  },
  PDXIssueColors: {
    forKey(k) {
      if (k === "transparency") return { mapped: true, color: "#64748b", soft: "rgba(100,116,139,0.2)", ink: "#96a3b6" };
      if (k === "peace") return { mapped: true, color: "#0984e3", soft: "rgba(9,132,227,0.2)", ink: "#60a5fa" };
      return { mapped: false, color: "#94A3B8", soft: "rgba(148,163,184,0.12)", ink: "#cbd9ec" };
    }
  }
};
win.window = win;
const ctx = vm.createContext(win);
vm.runInContext(read("share-record-image.js"), ctx);
const R = win.PDXShareRecordImage;

ok(!!R && typeof R.fromProfile === "function" && typeof R.profileRecord === "function" && typeof R.shareProfile === "function",
  "PDXShareRecordImage exports fromProfile, profileRecord, and shareProfile");

const measure = (t, f) => String(t).length * (parseInt(/(\d+)px/.exec(f)[1], 10) * 0.48);

// 1. Approved v2 Massie fixture
const massie = R.normalize("profile", {
  pid: "massie",
  topOffice: "U.S. Representative · KY-04",
  statedCount: 45,
  billsSponsored: 17,
  billsCosponsored: 14,
  wva: { pct: 54, label: "Contradicted", tested: 13, scorable: 33 },
  byTopic: { val: "90 issues", sub: "45 stated + 45 known only from votes and actions" },
  evidence: { val: "31 Evidence", sub: "the sources behind it" },
  votingRecord: {
    recordVal: "65 issues",
    recordSub: "have a formal record on file · 13 of 33 tested by Direction Match",
    votesVal: "340 votes",
    votesSub: "every roll-call vote on file"
  },
  formal: {
    issues: 65,
    acts: 84,
    characterised: 8,
    note: "The topic tree lists 90 issues: 65 with a formal record and 45 with a stated position.",
    tops: [
      { key: "transparency", label: "Transparency & Anti-Corruption", hasStance: true, side: "Strongly supports", detail: "6 votes on 4 bills" },
      { key: "peace", label: "Peace Through Strength", hasStance: true, side: "Strongly opposes", detail: "5 formal acts on 4 measures" }
    ],
    splits: [
      { key: "crime", label: "Tough on Crime", hasStance: true, side: "Split", detail: "3 votes on 3 bills" }
    ],
    tailNote: "3 more split issues in the topic tree · 57 more issues have a thin or unread formal file."
  },
  updated: "2026-12-18"
}, "massie");

const p = R.plan(massie, measure);
const txt = p.texts.join("\n");

ok(p.H > 1350 && p.H <= R.PROFILE_MAX_H && !p.overflow, "profile card fits within PROFILE_MAX_H without overflow");
ok(p.ops.some((o) => o.op === "profile_gold"), "draws the Option D gold letterhead band");
const emblems = p.ops.filter((o) => o.op === "profile_emblem");
ok(emblems.length === 2, "draws exactly two PDX emblems: Option D header + footer (no duplicate portrait mark)");
ok(emblems[0].center === true && emblems[0].h === 38, "Option D header emblem is centered at 70% scale (38px)");
ok(/119TH CONGRESS\s+·\s+U\.S\. HOUSE OF REPRESENTATIVES/.test(txt), "gold band prints 119TH CONGRESS · U.S. HOUSE OF REPRESENTATIVES");

// Verify portrait hex and identity column share the exact same top y (no 50px top spacer)
const hexOp = p.ops.find((o) => o.op === "profile_hex");
const eyebrowOp = p.ops.find((o) => o.op === "text" && o.t === "U.S. REPRESENTATIVE");
ok(!!hexOp && !!eyebrowOp && Math.abs((eyebrowOp.y - 20) - hexOp.y) <= 2,
  "portrait hex and identity eyebrow sit evenly below the Option D header band (no 50px top spacer)");

// Verify live Word vs Action block
ok(/Word vs Action/.test(txt) && /54% · Contradicted/.test(txt) && /13 of 33 tested/.test(txt),
  "renders live Word vs Action block with percentage, verdict, and denominator");
ok(p.ops.some((o) => o.op === "profile_scales") && p.ops.some((o) => o.op === "profile_xp" && o.pct === 54),
  "draws scales of justice vector and 54% striped XP bar");

// Verify On This Page + Formal Record
ok(/90 issues/.test(txt) && /31 Evidence/.test(txt) && /340 votes/.test(txt),
  "renders By topic, Evidence, and All votes tiles");
ok(/STRONGEST PATTERNS/.test(txt) && /RAN BOTH WAYS/.test(txt) && /Transparency & Anti-Corruption/.test(txt),
  "renders Strongest patterns and Ran both ways formal record rows");

// Verify positive disclosure footer & brand footer
ok(/COVERAGE & TRANSPARENCY/.test(txt) && /track down every piece/.test(txt),
  "renders positive Coverage & Transparency disclosure copy");
ok(/Updated\s+Dec 18, 2026/.test(txt), "renders Updated <date> in disclosure meta");
ok(/See something missing\? Help add evidence → politidex\.fyi/.test(txt),
  "renders soft Help add evidence CTA");
ok(/politidex\.fyi\/p\/massie/.test(txt) && /POLITIDEX · BOUND BY TRUTH/.test(txt),
  "renders profile URL and POLITIDEX · BOUND BY TRUTH footer");

// Verify caption & fileName
ok(/Thomas Massie/.test(R.caption(massie)) && /54% · Contradicted/.test(R.caption(massie)) && /politidex\.fyi\/p\/massie/.test(R.caption(massie)),
  "caption names politician, Word vs Action read, and profile URL");
ok(R.fileName(massie) === "politidex-profile-massie-card.png", "fileName formats cleanly");

// 2. Chamber/gold-band derivation across office types
const sen = R.fromProfile({}, "barrasso");
ok(sen.goldBand.left === "119TH CONGRESS" && sen.goldBand.right === "U.S. SENATE", "U.S. Senator gold band");
const gov = R.fromProfile({}, "cox");
ok(gov.goldBand.left === "STATE OF UTAH" && gov.goldBand.right === "GOVERNOR", "Governor gold band");
const srep = R.fromProfile({}, "state_rep");
ok(srep.goldBand.left === "UTAH LEGISLATURE" && srep.goldBand.right === "STATE HOUSE", "State Rep gold band");
ok(/Not enough on record yet/.test(R.plan(gov, measure).texts.join("\n")), "untested official falls back honestly");

// 3. share-links.js wiring
const sl = read("share-links.js");
ok(/function profileCardButtonHtml/.test(sl) && /data-pdx-pcard/.test(sl) && /API\.profileCardButtonHtml = profileCardButtonHtml/.test(sl) && /API\.openProfileCard = openProfileCard/.test(sl),
  "share-links.js exposes profileCardButtonHtml, openProfileCard, and [data-pdx-pcard] tap handler");

// 7. Issues follow the issues tree COLORS and ORDER (Colt, Dec 18, 2026)
{
  const win2 = {
    location: win.location,
    document: { readyState: "complete", getElementById: () => null, createElement: () => ({ style: {} }), querySelectorAll: () => [], addEventListener() {}, documentElement: { appendChild() {} }, head: { appendChild() {} } },
    PROFILES: win.PROFILES,
  };
  win2.window = win2;
  const ctx2 = vm.createContext(win2);
  const el = () => ({ style: {}, setAttribute() {}, appendChild() {}, addEventListener() {}, classList: { add() {}, remove() {} }, querySelectorAll: () => [] });
  win2.document.querySelector = () => null;
  win2.document.createElement = el;
  try { vm.runInContext(read("alignment-tool.js"), ctx2); } catch (e) { /* CORE_NATIONAL_ISSUES is assigned before any DOM init failure */ }
  vm.runInContext(read("issue-colors.js"), ctx2);
  vm.runInContext(read("share-record-image.js"), ctx2);
  const C = win2.PDXIssueColors, R2 = win2.PDXShareRecordImage;
  ok(Array.isArray(win2.CORE_NATIONAL_ISSUES) && win2.CORE_NATIONAL_ISSUES.length === 13 && C && typeof C.getIssueColor === "function",
    "fixture: the real CORE_NATIONAL_ISSUES taxonomy and PDXIssueColors load");

  // Same issues as the approved Massie card, fed OUT of tree order on purpose.
  const shuffled = R2.normalize("profile", {
    pid: "massie",
    formal: {
      issues: 65, acts: 84, characterised: 8,
      tops: [
        { key: "strong_defense", label: "Peace Through Strength", side: "Strongly opposes", detail: "5 formal acts on 4 measures" },
        { key: "gov_transparency", label: "Transparency & Anti-Corruption", side: "Strongly supports", detail: "6 votes on 4 bills" }
      ],
      splits: [
        { key: "tough_on_crime", label: "Tough on Crime", side: "Split", detail: "3 votes on 3 bills", color: "#ff00ff" },
        { key: "proof_of_citizenship", label: "Proof of Citizenship to Register", side: "Split", detail: "3 formal acts on 2 measures" },
        { key: "border_security", label: "Strong Border & Enforcement", side: "Split", detail: "3 votes on 2 bills" }
      ]
    }
  }, "massie");
  const labels = (rows) => rows.map((x) => x.label).join(" | ");
  ok(labels(shuffled.formal.tops) === "Transparency & Anti-Corruption | Peace Through Strength",
    "Strongest patterns follow issues-tree order: Checks & Balances (Transparency) before Foreign Policy (Peace Through Strength) — got " + labels(shuffled.formal.tops));
  ok(labels(shuffled.formal.splits) === "Strong Border & Enforcement | Tough on Crime | Proof of Citizenship to Register",
    "Ran both ways follow issues-tree order: Immigration & Border, Crime & Public Safety, Election Integrity — got " + labels(shuffled.formal.splits));

  const expect = {
    gov_transparency: "#64748B", strong_defense: "#0984E3", tough_on_crime: "#E74C3C",
    border_security: "#2EC4B6", proof_of_citizenship: "#6C5CE7"
  };
  for (const row of shuffled.formal.tops.concat(shuffled.formal.splits)) {
    const tok = C.getIssueColor(row.key);
    ok(row.color.toUpperCase() === tok.color.toUpperCase() && row.color.toUpperCase() === expect[row.key],
      row.label + " wears its issues-tree colour " + expect[row.key] + " (got " + row.color + ")");
    ok(row.ink.toUpperCase() === tok.ink.toUpperCase(), row.label + " label uses the issues-tree ink " + tok.ink);
  }
  ok(!shuffled.formal.splits.some((x) => x.color.toLowerCase() === "#ff00ff"), "a caller-supplied colour never overrides the issues-tree colour");

  const p2 = R2.plan(shuffled, measure);
  const bars = p2.ops.filter((o) => o.op === "profile_grad_row").map((o) => String(o.bar).toUpperCase());
  ok(bars.join(",") === ["#64748B", "#0984E3", "#2EC4B6", "#E74C3C", "#6C5CE7"].join(","),
    "drawn row rails are the issues-tree colours in issues-tree order — got " + bars.join(","));
  const drawn = p2.texts.filter((t) => /Transparency & Anti-Corruption|Peace Through Strength|Strong Border & Enforcement|Tough on Crime|Proof of Citizenship to Register/.test(t) && /›$/.test(t));
  ok(drawn.join("|") === ["Transparency & Anti-Corruption ›", "Peace Through Strength ›", "Strong Border & Enforcement ›", "Tough on Crime ›", "Proof of Citizenship to Register ›"].join("|"),
    "drawn issue labels appear in issues-tree order — got " + drawn.join("|"));

  // With the topic tree on the page, its own placement (leaf order inside each branch) wins.
  win2.PDXStanceTree = { placement: () => ({ proof_of_citizenship: { at: 40 }, tough_on_crime: { at: 30 }, border_security: { at: 10 } }), placeOf: () => null };
  const placed = R2.normalize("profile", { pid: "massie", formal: { splits: [
    { key: "tough_on_crime", label: "Tough on Crime", side: "Split" },
    { key: "proof_of_citizenship", label: "Proof of Citizenship to Register", side: "Split" },
    { key: "border_security", label: "Strong Border & Enforcement", side: "Split" }
  ] } }, "massie");
  ok(labels(placed.formal.splits) === "Strong Border & Enforcement | Tough on Crime | Proof of Citizenship to Register",
    "PDXStanceTree.placement order is honoured — got " + labels(placed.formal.splits));
  delete win2.PDXStanceTree;
}

if (failures.length) {
  console.error("FAILURES (" + failures.length + "):");
  failures.forEach((f) => console.error("  ✗ " + f));
  process.exit(1);
}
console.log("PASS: test-profile-share-card.mjs (" + passed + " checks)");
