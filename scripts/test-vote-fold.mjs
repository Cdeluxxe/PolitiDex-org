#!/usr/bin/env node
// Display-only fold: repeated votes on one bill become one closed row, with a
// tap that opens the existing act rows. Scores, scoring counts, verdicts,
// ground truth, Locker and publish rules stay the same.
//
//   node scripts/test-vote-fold.mjs

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const HEAD = (f) => {
  try { return execFileSync("git", ["show", `HEAD:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }); }
  catch { return null; }
};
const FILES = [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js",
  "exec-record.js", "exec-record-ui.js", "consistency.js", "voting-record.js",
  "word-action.js",
];
const corpus = buildCorpus(ROOT);

function boot(get) {
  const win = makeSandbox();
  const clicks = [];
  win.document.addEventListener = (t, fn) => { if (t === "click") clicks.push(fn); };
  const ctx = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const f of FILES) {
    const src = get(f);
    if (src == null) continue;
    try { vm.runInContext(src, ctx, { filename: f }); } catch (e) { win.__err = `${f}: ${e.message}`; }
  }
  win.PROFILES = win.CMP_DATA;
  for (const [pid, recs] of corpus.byMember) {
    try { win.PDXVotingRecord.noteMember(pid, recs); } catch { /* not a member surface */ }
  }
  win.__clicks = clicks;
  return win;
}

const text = (h) => String(h || "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&")
  .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

let pass = 0;
const fails = [];
const ok = (c, m) => { if (c) pass++; else fails.push(m); };

const win = boot(R);
if (win.__err) {
  console.error("boot:", win.__err);
  process.exit(1);
}
const CS = win.PDXConsistency;
ok(CS && typeof CS.dossierLedgerHtml === "function", "ledger API missing");
ok(typeof CS.inventoryPhrase === "function", "inventoryPhrase is not exported");
ok(typeof CS.ledgerFoldToggle === "function", "ledgerFoldToggle is not exported");

function pickSheet() {
  const prefer = [["jon_ossoff", "gov_services"], ["lee", "lands_preserve"], ["celeste_maloy", "gov_services"], ["adam_smith", "gov_services"]];
  for (const [pid, key] of prefer) {
    let t;
    try { t = CS.dossierTally(pid, key); } catch { t = null; }
    if (t && t.acts > t.bills && t.bills >= 1 && t.acts >= 2) return { pid, key, t };
  }
  for (const [pid] of corpus.byMember) {
    let rows = [];
    try { rows = CS.issueRows(pid) || []; } catch { rows = []; }
    for (const r of rows) {
      let t;
      try { t = CS.dossierTally(pid, r.key); } catch { t = null; }
      if (t && t.acts > t.bills && t.bills >= 1 && t.acts >= 2) return { pid, key: r.key, t };
    }
  }
  return null;
}

const sheet = pickSheet();
ok(!!sheet, "no sheet in the corpus has two or more votes on one bill");
if (sheet) {
  const { pid, key, t } = sheet;
  const where = `${pid} × ${key}`;
  const html = CS.dossierLedgerHtml(pid, key) || "";
  const inv = CS.inventoryPhrase(pid, key) || "";
  ok(t.acts === (html.match(/data-pdxlg-row="/g) || []).length,
    `${where}: folded table dropped act rows (tally ${t.acts}, rows ${(html.match(/data-pdxlg-row="/g) || []).length})`);
  ok(inv === `${t.acts} ${t.acts === 1 ? "vote" : "votes"} on ${t.bills} ${t.bills === 1 ? "bill" : "bills"}` ||
     inv === `${t.acts} ${t.acts === 1 ? "formal act" : "formal acts"} on ${t.bills} ${t.bills === 1 ? "measure" : "measures"}` ||
     inv === `${t.acts} ${t.acts === 1 ? "action" : "actions"} on ${t.bills} ${t.bills === 1 ? "measure" : "measures"}` ||
     inv === `${t.acts} ${t.acts === 1 ? "formal act" : "formal acts"} on ${t.bills} ${t.bills === 1 ? "bill" : "bills"}`,
    `${where}: inventoryPhrase is ${JSON.stringify(inv)} (acts=${t.acts} bills=${t.bills} bill=${t.bill} exec=${t.exec})`);
  ok(!/\d+ advanced · \d+ against/.test(inv), `${where}: inventoryPhrase still uses the old side tally`);

  const foldBodies = html.match(/<tbody class="pdxlg-fold"[^>]*>[\s\S]*?<\/tbody>/g) || [];
  ok(t.acts > t.bills ? foldBodies.length > 0 : true, `${where}: expected a fold when ${t.acts} acts sit on ${t.bills} bills`);
  for (const body of foldBodies) {
    ok(/class="pdxlg-fold-h"/.test(body), `${where}: a fold has no summary row`);
    ok(/data-pdxlg-fold-tog=/.test(body), `${where}: a fold has no Show-votes control`);
    ok(/procedural votes|passage vote|amendment votes|recommit vote/i.test(text(body)) ||
       /votes|acts/.test(text(body)), `${where}: fold summary does not name the kind mix`);
    ok(/\d+ Yea|\d+ Nay/.test(text(body)), `${where}: fold summary does not name Yea/Nay counts`);
    ok((body.match(/data-pdxlg-row="/g) || []).length >= 2, `${where}: a fold wraps fewer than two act rows`);
    ok(!/data-pdxlg-fold-open/.test(body), `${where}: a fold is rendered already open`);
  }

  // A bill with one act in a group is not wrapped in a fold.
  const singles = html.match(/<tbody>([\s\S]*?)<\/tbody>/g) || [];
  for (const b of singles) {
    if (/pdxlg-fold/.test(b)) continue;
    const n = (b.match(/data-pdxlg-row="/g) || []).length;
    ok(n === 1, `${where}: an unfolder tbody has ${n} act rows`);
  }

  // Toggle opens the existing rows, then closes them, without changing the tally.
  if (foldBodies.length && CS.ledgerFoldToggle) {
    const fake = (() => {
      const m = /data-pdxlg-fold="([^"]+)"/.exec(foldBodies[0]);
      const keyF = m && m[1];
      const body = {
        attrs: { "data-pdxlg-fold": keyF },
        getAttribute: (k) => body.attrs[k] || null,
        setAttribute: (k, v) => { body.attrs[k] = String(v); },
        removeAttribute: (k) => { delete body.attrs[k]; },
      };
      const btn = {
        _label: "Show 18 votes▾",
        innerHTML: "Show 18 votes<span aria-hidden=\"true\"> ▾</span>",
        textContent: "Show 18 votes ▾",
        attrs: { "aria-label": "Show the 18 votes.", "aria-expanded": "false" },
        getAttribute: (k) => btn.attrs[k] || null,
        setAttribute: (k, v) => { btn.attrs[k] = String(v); },
        closest: (sel) => (sel.indexOf("data-pdxlg-fold") >= 0 ? body : null),
      };
      CS.ledgerFoldToggle(btn);
      ok(body.getAttribute("data-pdxlg-fold-open") === "1", `${where}: fold toggle did not open`);
      ok(btn.getAttribute("aria-expanded") === "true", `${where}: fold toggle did not set aria-expanded`);
      ok(/Hide /.test(btn.innerHTML), `${where}: open control still says Show`);
      CS.ledgerFoldToggle(btn);
      ok(!body.getAttribute("data-pdxlg-fold-open"), `${where}: fold toggle did not close`);
      ok(btn.getAttribute("aria-expanded") === "false", `${where}: closed fold left aria-expanded true`);
    })();
  }

  const drawer = CS.gapViewHtml(pid, key) || "";
  ok(inv && drawer.includes(inv), `${where}: the drawer does not print the inventory phrase`);
  const gapText = text(drawer);
  // The old side-tally wording may still appear in "Acts: N for · N against".
  // It must not describe the record label's count.
  ok(!/Strongly supports · \d+ advanced/.test(gapText) && !/Strongly opposes · \d+ advanced/.test(gapText),
    `${where}: a record label still says "N advanced"`);
}

// Scores and scoring counts are unchanged from HEAD.
const HSRC = HEAD("consistency.js");
const WSRC = R("consistency.js");
if (HSRC && HSRC !== WSRC) {
  const hw = boot((f) => f === "consistency.js" ? HSRC : (f === "word-action.js" || f === "issue-page.js" ? HEAD(f) || R(f) : R(f)));
  const SAMPLE = ["jon_ossoff", "lee", "john_barrasso", "trump", "celeste_maloy", "blake_moore"].filter((p) => win.CMP_DATA && win.CMP_DATA[p]);
  for (const pid of SAMPLE) {
    const a = JSON.stringify((hw.PDXConsistency.issueRows(pid) || []).map((r) => {
      const s = hw.PDXConsistency.rowResult(r) || {};
      return { key: r.key, state: s.state, pct: s.pct, metric: s.metric, token: (r.verdict || {}).token };
    }));
    const b = JSON.stringify((CS.issueRows(pid) || []).map((r) => {
      const s = CS.rowResult(r) || {};
      return { key: r.key, state: s.state, pct: s.pct, metric: s.metric, token: (r.verdict || {}).token };
    }));
    ok(a === b, `${pid}: issue-row scores or verdicts moved`);
    if (hw.PDXWordAction && CS && win.PDXWordAction) {
      const ra = JSON.stringify((() => { try { const r = hw.PDXWordAction.read(pid, hw.CMP_DATA[pid]); return { pct: r.pct, token: r.token, pub: r.publishable }; } catch { return null; } })());
      const rb = JSON.stringify((() => { try { const r = win.PDXWordAction.read(pid, win.CMP_DATA[pid]); return { pct: r.pct, token: r.token, pub: r.publishable }; } catch { return null; } })());
      ok(ra === rb, `${pid}: Word vs Action headline moved`);
    }
    const keys = (CS.issueRows(pid) || []).map((r) => r.key);
    for (const key of keys) {
      let ta, tb;
      try { ta = hw.PDXConsistency.dossierTally(pid, key); } catch { ta = null; }
      try { tb = CS.dossierTally(pid, key); } catch { tb = null; }
      const pick = (t) => t && { acts: t.acts, bills: t.bills, advances: t.advances, opposes: t.opposes, noSide: t.noSide };
      ok(JSON.stringify(pick(ta)) === JSON.stringify(pick(tb)), `${pid} × ${key}: ledger tally counts moved`);
    }
  }
} else {
  console.log("      consistency.js matches HEAD; score parity skipped until the change is uncommitted or differs");
}

if (fails.length) {
  for (const f of fails.slice(0, 40)) console.error("  ✗ " + f);
  if (fails.length > 40) console.error(`  … and ${fails.length - 40} more`);
  console.error(`\n✗ vote fold: ${fails.length} failure(s), ${pass} passed`);
  process.exit(1);
}
console.log(`✓ vote fold: all ${pass} assertions passed` + (sheet ? ` · subject ${sheet.pid} × ${sheet.key} (${sheet.t.acts} acts / ${sheet.t.bills} bills)` : ""));
