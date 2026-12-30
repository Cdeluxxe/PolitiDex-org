#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-profile-share-card-upgrades.mjs — profile Share Profile Image upgrades
// ─────────────────────────────────────────────────────────────────────────────
//   1. Focused default: the card shows the Focused score when one is published,
//      falls back to All Votes when it is not, and follows a scope the visitor
//      tapped themselves.
//   2. Scope label on the card (FOCUSED BILLS / ALL VOTES / FOCUSED ACTIONS),
//      the tested count for that scope, and the voting-tile label for that scope.
//   3. Strongest Patterns balanced 2 Supports / 2 Mixed / 2 Against, with empty
//      slots filled from the other buckets, and real direction badges.
//   4. Footer QR code encoding https://politidex.fyi/p/<slug>.
//
//   node scripts/test-profile-share-card-upgrades.mjs

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = readFileSync(join(ROOT, "share-record-image.js"), "utf8");

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const measure = (t, f) => String(t).length * (parseInt(/(\d+)px/.exec(f)[1], 10) * 0.48);

// Build a page-like window. opts:
//   lensScores: { focused, all, bundled } pcts (null = unpublished)
//   counts: { all, focused, bundled }
//   coverage: { focused: [tested, scorable], all: [...] }
//   shape: formal-record shape
//   chosen: visitor tapped a scope pill
//   active: page lens
//   exec: executive wording
function makeWin(opts) {
  opts = opts || {};
  let lens = opts.active || "all";
  const win = {
    location: { origin: "https://politidex.fyi", pathname: "/p/" + (opts.pid || "fetterman") },
    PROFILES: {
      fetterman: { name: "John Fetterman", office: "U.S. Senator", state: "Pennsylvania", party: "Democrat" },
      massie: { name: "Thomas Massie", office: "U.S. Representative", state: "Kentucky", party: "Republican" },
      trump: { name: "Donald Trump", office: "President", party: "Republican" }
    },
    PDXRecordWording: () => (opts.exec ? "exec" : "leg"),
    PDXVotingRecord: {
      billFocusLens: () => lens,
      billFocusCounts: () => opts.counts || { total: 100, all: 100, focused: 40, bundled: 60 },
      memberRecords(pid) {
        const c = opts.counts || { all: 100, focused: 40, bundled: 60 };
        return new Array(c[lens] || 0).fill({});
      },
      withBillFocusLens(next, fn) {
        const prev = lens;
        lens = next === "focused" || next === "bundled" ? next : "all";
        try { return fn(); } finally { lens = prev; }
      }
    },
    PDXWordAction: {
      read() {
        const cov = (opts.coverage || {})[lens] || [0, 0];
        const pct = (opts.readPct || {})[lens];
        return { pct: typeof pct === "number" ? pct : undefined, verdict: { label: "Mixed record" }, coverage: { tested: cov[0], scorable: cov[1] } };
      },
      shapeRead: () => opts.shape || null
    },
    PDXConsistency: { profileCounts: () => ({ stated: 40, onRecord: 30, acts: 50 }) }
  };
  if (opts.lensScores !== null) {
    const ls = opts.lensScores || {};
    win.PDXBranchFair = {
      lensScores: () => {
        const out = {};
        for (const k of ["focused", "all", "bundled"]) {
          const v = ls[k];
          out[k] = { pct: typeof v === "number" ? v : null, word: typeof v === "number" ? (opts.words && opts.words[k]) || "Mixed record" : "" };
        }
        return out;
      }
    };
  }
  if (opts.chosen) win.PDXCompactWva = { lensChosenByUser: () => true };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(SRC, ctx);
  win.__lens = () => lens;
  return win;
}

const row = (key, label, patLabel, extra = {}) => Object.assign({ key, label, patLabel, tier: "strong" }, extra);

// ── 1 + 2. Scope default, fallback, label, counts, tile label ───────────────
{
  const win = makeWin({
    lensScores: { focused: 55, all: 63, bundled: 63 },
    counts: { all: 249, focused: 79, bundled: 170 },
    coverage: { focused: [11, 45], all: [32, 45] }
  });
  const R = win.PDXShareRecordImage;
  ok(typeof R.profileShareScope === "function", "exports profileShareScope");
  ok(R.profileShareScope("fetterman") === "focused", "defaults to Focused when a Focused score is published (page lens is all)");
  const rec = R.profileRecord("fetterman");
  ok(rec.wva.scope === "focused" && rec.wva.scopeLabel === "FOCUSED BILLS", "record scope is focused / FOCUSED BILLS — got " + rec.wva.scopeLabel);
  ok(rec.wva.pct === 55, "card shows the Focused score 55, not All Votes 63 — got " + rec.wva.pct);
  ok(/55%/.test(rec.wva.headline), "headline carries 55% — got " + rec.wva.headline);
  ok(rec.wva.sub === "11 of 45 tested", "tested count is the Focused scope count 11 of 45 — got " + rec.wva.sub);
  ok(rec.votingRecord && rec.votingRecord.votesLabel === "Focused votes", "voting tile label is Focused votes — got " + (rec.votingRecord && rec.votingRecord.votesLabel));
  ok(rec.votingRecord && rec.votingRecord.votesVal === "79 votes", "voting tile counts the Focused votes (79) — got " + (rec.votingRecord && rec.votingRecord.votesVal));
  ok(win.__lens() === "all", "building the card puts the page lens back to all");
  const p = R.plan(rec, measure);
  const txt = p.texts.join("\n");
  ok(p.texts.includes("FOCUSED BILLS"), "drawn card prints the FOCUSED BILLS scope label");
  ok(/11 of 45 tested/.test(txt), "drawn card prints 11 of 45 tested");
  ok(p.texts.includes("Focused votes"), "drawn card prints the Focused votes tile label");
  ok(!p.texts.includes("All votes"), "drawn Focused card does not print an All votes tile label");
  ok(!p.overflow, "Focused card fits without overflow");
}
{
  // No published Focused score → All Votes.
  const win = makeWin({
    lensScores: { focused: null, all: 63, bundled: 60 },
    counts: { all: 249, focused: 0, bundled: 249 },
    coverage: { all: [32, 45] }
  });
  const R = win.PDXShareRecordImage;
  ok(R.profileShareScope("fetterman") === "all", "falls back to All Votes when Focused is unpublished");
  const rec = R.profileRecord("fetterman");
  ok(rec.wva.scopeLabel === "ALL VOTES" && rec.wva.pct === 63, "fallback card shows ALL VOTES 63 — got " + rec.wva.scopeLabel + " " + rec.wva.pct);
  ok(rec.wva.sub === "32 of 45 tested", "fallback tested count is the All Votes count — got " + rec.wva.sub);
  ok(rec.votingRecord.votesLabel === "All votes" && rec.votingRecord.votesVal === "249 votes", "fallback tile says All votes / 249 votes");
  const p = R.plan(rec, measure);
  ok(p.texts.includes("ALL VOTES"), "drawn fallback card prints ALL VOTES");
}
{
  // Focused count is zero even if a score sneaks through → All Votes.
  const win = makeWin({ lensScores: { focused: 50, all: 60 }, counts: { all: 10, focused: 0, bundled: 10 } });
  ok(win.PDXShareRecordImage.profileShareScope("massie") === "all", "zero Focused votes falls back to All Votes");
}
{
  // Visitor tapped All Votes → respect it.
  const win = makeWin({ lensScores: { focused: 55, all: 63 }, chosen: true, active: "all", coverage: { all: [32, 45] } });
  const R = win.PDXShareRecordImage;
  ok(R.profileShareScope("fetterman") === "all", "respects the visitor's own All Votes choice");
  ok(R.profileRecord("fetterman").wva.pct === 63, "visitor-chosen All Votes card shows 63");
}
{
  // Visitor tapped Omnibus → respect it.
  const win = makeWin({ lensScores: { focused: 55, all: 63, bundled: 61 }, chosen: true, active: "bundled", counts: { all: 100, focused: 40, bundled: 60 } });
  const rec = win.PDXShareRecordImage.profileRecord("fetterman");
  ok(rec.wva.scope === "bundled" && rec.wva.scopeLabel === "OMNIBUS BILLS" && rec.wva.pct === 61, "visitor-chosen Omnibus card shows OMNIBUS BILLS 61 — got " + rec.wva.scopeLabel + " " + rec.wva.pct);
}
{
  // Executive default → BILLS SIGNED OR VETOED.
  const dflt = makeWin({ pid: "trump", exec: true, lensScores: { focused: 79, all: 75, bundled: 62 }, counts: { all: 89, focused: 89, bundled: 20 } });
  dflt.PDXVotingRecord.usesExecutiveLenses = pid => pid === "trump";
  const drec = dflt.PDXShareRecordImage.profileRecord("trump");
  ok(drec.wva.scopeLabel === "BILLS SIGNED OR VETOED" && drec.wva.pct === 62, "executive card defaults to BILLS SIGNED OR VETOED 62 — got " + drec.wva.scopeLabel + " " + drec.wva.pct);
  const none = makeWin({ pid: "trump", exec: true, lensScores: { all: 75, bundled: null }, counts: { all: 89, focused: 89, bundled: 0 } });
  none.PDXVotingRecord.usesExecutiveLenses = pid => pid === "trump";
  ok(none.PDXShareRecordImage.profileRecord("trump").wva.scope === "all", "executive with no bills falls back to ALL ACTIONS");
}
{
  // Visitor-chosen executive ALL ACTIONS.
  const win = makeWin({ pid: "trump", exec: true, chosen: true, active: "all", lensScores: { focused: 79, all: 75, bundled: 62 }, coverage: { all: [50, 101] }, counts: { all: 89, focused: 89, bundled: 20 } });
  win.PDXVotingRecord.usesExecutiveLenses = pid => pid === "trump";
  const rec = win.PDXShareRecordImage.profileRecord("trump");
  ok(rec.wva.scopeLabel === "ALL ACTIONS" && rec.wva.pct === 75, "executive card shows ALL ACTIONS 75 — got " + rec.wva.scopeLabel + " " + rec.wva.pct);
  ok(rec.votingRecord.votesLabel === "All actions", "executive tile says All actions — got " + rec.votingRecord.votesLabel);
}
{
  const win = makeWin({ pid: "trump", exec: true, chosen: true, active: "bundled", lensScores: { all: 75, bundled: 62 }, counts: { all: 89, focused: 89, bundled: 20 } });
  win.PDXVotingRecord.usesExecutiveLenses = pid => pid === "trump";
  const rec = win.PDXShareRecordImage.profileRecord("trump");
  ok(rec.wva.scope === "bundled" && rec.wva.scopeLabel === "BILLS SIGNED OR VETOED" && rec.wva.pct === 62, "chosen executive bills card shows BILLS SIGNED OR VETOED 62");
  ok(rec.votingRecord.votesLabel === "Bills Signed or Vetoed", "executive bills tile is labeled Bills Signed or Vetoed");
  // Measure with wide fallback fonts as well as the usual condensed font.
  for (const width of [0.48, 0.7, 1.0]) {
    const wide = (t, f) => String(t).length * parseInt(/(\d+)px/.exec(f)[1], 10) * width;
    const plan = win.PDXShareRecordImage.plan(rec, wide);
    const label = plan.ops.find(o => o.op === "text" && o.t === "BILLS SIGNED OR VETOED");
    const pill = label && plan.ops.find(o => o.op === "pill" && o.h === 32 && Math.abs(o.x + o.w / 2 - label.x) < 1);
    ok(!!pill && pill.x + pill.w <= 1080 - 56, "executive bills scope label fits on the share card (font width " + width + ")");
    ok(!!pill && wide(label.t, label.font) + (label.ls || 0) * label.t.length <= pill.w, "executive bills scope text fits inside its label (font width " + width + ")");
  }
  ok(win.__lens() === "bundled", "executive bills card restores the selected page lens");
}
{
  // Executive without a Focused score → ALL ACTIONS.
  const win = makeWin({ pid: "trump", exec: true, lensScores: { focused: null, all: 75 }, counts: { all: 89, focused: 0, bundled: 20 } });
  const rec = win.PDXShareRecordImage.profileRecord("trump");
  ok(rec.wva.scopeLabel === "ALL ACTIONS" && rec.wva.pct === 75, "executive without Focused falls back to ALL ACTIONS 75 — got " + rec.wva.scopeLabel + " " + rec.wva.pct);
}
{
  // No lens snapshot module: read the engine directly at each lens.
  const win = makeWin({ lensScores: null, readPct: { focused: 55, all: 63 }, coverage: { focused: [11, 45], all: [32, 45] } });
  const rec = win.PDXShareRecordImage.profileRecord("fetterman");
  ok(rec.wva.scope === "focused" && rec.wva.pct === 55 && rec.wva.sub === "11 of 45 tested", "without PDXBranchFair the engine read at Focused gives 55 / 11 of 45 — got " + rec.wva.scope + " " + rec.wva.pct + " " + rec.wva.sub);
}

// ── 3. Balanced Strongest Patterns ─────────────────────────────────────────
{
  const win = makeWin({});
  const R = win.PDXShareRecordImage;
  ok(typeof R.balanceProfilePatterns === "function", "exports balanceProfilePatterns");
  const keys = (rows) => rows.map((r) => r.key).join(",");
  const bucketOf = (r) => R.profilePatternBucket(r, false);

  // Six supports on top, plus mixed and against further down: old card showed 6 supports.
  const tops = [
    row("s1", "S1", "Strongly supports"), row("s2", "S2", "Mostly supports"), row("s3", "S3", "Supports"),
    row("s4", "S4", "Strongly supports"), row("a1", "A1", "Strongly opposes"), row("a2", "A2", "Mostly opposes"), row("a3", "A3", "Opposes")
  ];
  const splits = [row("m1", "M1", "Split", { tier: "split" }), row("m2", "M2", "Split", { tier: "split" }), row("m3", "M3", "Split", { tier: "split" })];
  const bal = R.balanceProfilePatterns(tops, splits, 6);
  const count = (b) => bal.filter((r) => bucketOf(r) === b).length;
  ok(bal.length === 6, "balanced list has 6 rows — got " + bal.length);
  ok(count("supports") === 2 && count("mixed") === 2 && count("against") === 2, "2 Supports / 2 Mixed / 2 Against — got " + count("supports") + "/" + count("mixed") + "/" + count("against"));
  ok(keys(bal) === "s1,s2,m1,m2,a1,a2", "keeps strength order within each bucket — got " + keys(bal));

  // Against bucket has 1 → its empty slot is filled from the other buckets.
  const fill = R.balanceProfilePatterns(
    [row("s1", "S1", "Supports"), row("s2", "S2", "Supports"), row("s3", "S3", "Supports"), row("a1", "A1", "Opposes")],
    [row("m1", "M1", "Split", { tier: "split" }), row("m2", "M2", "Split", { tier: "split" }), row("m3", "M3", "Split", { tier: "split" })],
    6
  );
  const fc = (b) => fill.filter((r) => bucketOf(r) === b).length;
  ok(fill.length === 6, "fill keeps 6 rows when one bucket has fewer than 2 — got " + fill.length);
  ok(fc("against") === 1 && fc("supports") + fc("mixed") === 5, "bucket with 1 is kept and the slot is filled from others — got " + fc("supports") + "/" + fc("mixed") + "/" + fc("against"));

  // Only supports exist → up to 6 supports.
  const only = R.balanceProfilePatterns([1, 2, 3, 4, 5, 6, 7].map((i) => row("s" + i, "S" + i, "Supports")), [], 6);
  ok(only.length === 6 && keys(only) === "s1,s2,s3,s4,s5,s6", "single bucket fills up to 6 in strength order — got " + keys(only));

  // Fewer than 6 total → show what exists.
  const few = R.balanceProfilePatterns([row("s1", "S1", "Supports")], [row("m1", "M1", "Split", { tier: "split" })], 6);
  ok(few.length === 2, "shows the rows that exist when fewer than 6 — got " + few.length);

  // Direction from advances/opposes counts when the label is missing.
  ok(bucketOf({ advances: 0, opposes: 4 }) === "against", "0 advanced / 4 against reads as Against");
  ok(bucketOf({ advances: 5, opposes: 1 }) === "supports", "5 advanced / 1 against reads as Supports");

  // Live record path: badges carry the real direction (regression: every row said Supports).
  const win2 = makeWin({
    lensScores: { focused: 55, all: 63 },
    shape: {
      issues: 20, read: 10, judged: 40, characterised: 8, splitN: 3, tailN: 5,
      topsAll: tops, splitsAll: splits, tops: tops.slice(0, 4), splits: splits.slice(0, 3)
    }
  });
  const rec = win2.PDXShareRecordImage.profileRecord("fetterman");
  const sides = rec.formal.tops.map((r) => r.side);
  const kinds = rec.formal.tops.map((r) => r.kind);
  ok(rec.formal.tops.length === 6 && rec.formal.splits.length === 0, "live card has one balanced Strongest Patterns list of 6 — got " + rec.formal.tops.length + " + " + rec.formal.splits.length);
  ok(kinds.filter((k) => k === "sup").length === 2 && kinds.filter((k) => k === "spl").length === 2 && kinds.filter((k) => k === "opp").length === 2,
    "live card badges are 2 Supports / 2 Mixed / 2 Against — got " + kinds.join(","));
  ok(sides.some((s) => /opposes/i.test(s)) && sides.some((s) => /split/i.test(s)), "live card prints Opposes and Split badges — got " + sides.join(" | "));
  const p = win2.PDXShareRecordImage.plan(rec, measure);
  ok(p.texts.includes("STRONGEST PATTERNS"), "drawn card has STRONGEST PATTERNS");
  ok(p.texts.some((t) => /RECORD\s+Strongly opposes/.test(t)) && p.texts.some((t) => /RECORD\s+Split/.test(t)), "drawn badges include RECORD Strongly opposes and RECORD Split");
}
{
  // Fetterman-like: 1 against, 2 split, 2 supports characterised → 5 rows, not padded.
  const win = makeWin({
    lensScores: { focused: 55, all: 63 },
    shape: {
      issues: 38, characterised: 5, splitN: 2, tailN: 33,
      topsAll: [row("gov_regulation", "Cut Federal Red Tape", "Strongly opposes"), row("israel_support", "Support for Israel", "Strongly supports"), row("strong_defense", "Peace Through Strength", "Mostly supports")],
      splitsAll: [row("tough_on_crime", "Tough on Crime", "Split", { tier: "split" }), row("gov_transparency", "Transparency", "Split", { tier: "split" })]
    }
  });
  const rec = win.PDXShareRecordImage.profileRecord("fetterman");
  const kinds = rec.formal.tops.map((r) => r.kind);
  ok(kinds.length === 5 && kinds.filter((k) => k === "opp").length === 1 && kinds.filter((k) => k === "spl").length === 2 && kinds.filter((k) => k === "sup").length === 2,
    "Fetterman-like record shows its 1 Against, 2 Mixed, 2 Supports — got " + kinds.join(","));
}

// ── 4. QR code ─────────────────────────────────────────────────────────────
for (const slug of ["fetterman", "massie", "trump"]) {
  const win = makeWin({ pid: slug, lensScores: { focused: 70, all: 60 } });
  const R = win.PDXShareRecordImage;
  const rec = R.profileRecord(slug);
  ok(rec.footUrl === "politidex.fyi/p/" + slug, slug + " footer URL is politidex.fyi/p/" + slug + " — got " + rec.footUrl);
  const p = R.plan(rec, measure);
  const qr = p.ops.filter((o) => o.op === "qr");
  ok(qr.length === 1, slug + " card draws exactly one QR code — got " + qr.length);
  ok(qr[0] && qr[0].url === "https://politidex.fyi/p/" + slug, slug + " QR encodes https://politidex.fyi/p/" + slug + " — got " + (qr[0] && qr[0].url));
  const direct = R.qrEncode("https://politidex.fyi/p/" + slug);
  ok(qr[0] && direct && qr[0].size === direct.size && JSON.stringify(qr[0].modules) === JSON.stringify(direct.modules), slug + " QR matrix matches qrEncode of the https profile URL");
  if (qr[0]) {
    ok(qr[0].w >= 120, slug + " QR is large enough to scan (" + qr[0].w + "px)");
    ok(qr[0].x >= 40 && qr[0].y + qr[0].w <= p.H - 12, slug + " QR sits inside the footer with margin");
    const urlOp = p.ops.find((o) => o.op === "text" && o.t === rec.footUrl && o.y > qr[0].y - 5 && o.y < qr[0].y + qr[0].w + 5);
    ok(urlOp && urlOp.x >= qr[0].x + qr[0].w + 16, slug + " profile URL sits beside the QR with breathing room");
  }
  ok(p.texts.includes("Scan to open this profile"), slug + " footer says Scan to open this profile");
  ok(!p.overflow, slug + " card with QR footer fits without overflow");
}

if (failures.length) {
  console.error("FAILURES (" + failures.length + "):");
  failures.forEach((f) => console.error("  ✗ " + f));
  console.log("passed " + passed);
  process.exit(1);
}
console.log("PASS: test-profile-share-card-upgrades.mjs (" + passed + " checks)");
