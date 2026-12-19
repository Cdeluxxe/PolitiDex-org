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

if (failures.length) {
  console.error("FAILURES (" + failures.length + "):");
  failures.forEach((f) => console.error("  ✗ " + f));
  process.exit(1);
}
console.log("PASS: test-profile-share-card.mjs (" + passed + " checks)");
