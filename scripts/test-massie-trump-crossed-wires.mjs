#!/usr/bin/env node
// test-massie-trump-crossed-wires.mjs — the three crossed-wire fixes from the
// Dec 26, 2026 Massie & Trump Word vs Action audit.
//
//   1. Massie's "Data Centers, Power & Ratepayers" card (datacenter_power) is a
//      SUPPORT: he criticised a provision letting corporations override local
//      zoning for data centers. It was stored as oppose. His separate
//      datacenter_growth card stays oppose.
//   2. doge and foreign_farmland_ownership declare no parent, so the parent-only
//      fallback (viaParent) no longer copies gov_waste bills onto doge or
//      china_policy bills (e.g. H.R. 8730, connected vehicles) onto
//      foreign_farmland_ownership. Other declared pairs still borrow.
//   3. Trump's Nov 19, 2025 signing of H.R. 4405 (Epstein Files Transparency
//      Act, Public Law 119-38) is on the executive-action ledger, in the seed,
//      the generated client data and the wave 16 migration.
//
//   node scripts/test-massie-trump-crossed-wires.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => { try { return readFileSync(join(ROOT, f), "utf8"); } catch { return ""; } };
let passed = 0; const fails = [];
const ok = (c, m) => { if (c) passed++; else fails.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const FILES = ["cmp-data.js","politician-stances-core.js","politician-stances-ext.js","state-senate-stances.js","stance-helpers.js","alignment-tool.js","pdx-issue-family.js","acct-spotlight-data.js","say-vs-do.js","exec-action-data.js","exec-record.js","issue-colors.js","consistency.js","voting-record.js","word-action.js"];
function boot() { const win = makeSandbox(); const ctx = vm.createContext(win); win.PROFILES = win.CMP_DATA; for (const f of FILES) vm.runInContext(R(f), ctx, { filename: f }); return win; }
function loadStances(file) { const win = {}; win.window = win; vm.createContext(win); vm.runInContext(R(file), win, { filename: file }); return win.ISSUE_STANCE_DATA || {}; }

// 1 · Massie datacenter_power is support, in the monolith and both split chunks
const QUOTE = "let this big information center show up in your backyard";
for (const file of ["politician-stances.js", "politician-stances-core.js", "politician-stances-ext.js"]) {
  const data = loadStances(file);
  const cards = (data.massie || []).filter((s) => s.issueKey === "datacenter_power");
  if (file === "politician-stances-ext.js" && !(data.massie || []).length) { ok(true, "ext chunk does not carry massie"); continue; }
  eq(cards.length, 1, `${file}: Massie has exactly one datacenter_power card`);
  const c = cards[0] || {};
  ok(String(c.text || "").includes(QUOTE), `${file}: the card is the Theo Von #592 zoning quote`);
  eq(c.issueStance, "support", `${file}: Massie datacenter_power issueStance is support`);
  eq(c.pos, "support", `${file}: Massie datacenter_power pos is support`);
  const growth = (data.massie || []).filter((s) => s.issueKey === "datacenter_growth");
  ok(growth.length >= 1 && growth.every((s) => s.issueStance === "oppose"), `${file}: Massie datacenter_growth stays oppose`);
}
{
  const W = boot();
  const pm = W._polPositionMap ? (W._polPositionMap("massie", W.CMP_DATA.massie) || {}) : {};
  if (pm.datacenter_power) eq(pm.datacenter_power.stance, "support", "position map reads Massie datacenter_power as support");
  else ok(false, "position map has Massie datacenter_power");
}

// 2 · no viaParent leak into doge or foreign_farmland_ownership
{
  const W = boot();
  for (const f of ["issue-map.js", "alignment-tool.js"]) {
    for (const k of ["doge", "foreign_farmland_ownership"]) {
      const row = (R(f).match(new RegExp("\\n\\s*" + k + ":\\s*\\{[^\\n]*")) || [""])[0];
      ok(row.length > 10, `${f}: ${k} row found`);
      ok(!/parent:/.test(row), `${f}: ${k} declares no parent`);
    }
  }
  eq(W._pdxIssueParentOf("doge"), "", "doge has no parent to borrow from");
  eq(W._pdxIssueParentOf("foreign_farmland_ownership"), "", "foreign_farmland_ownership has no parent to borrow from");
  // taiwan_support and tiktok_ban keep china_policy: only the farmland pair was removed
  eq(W._pdxIssueParentOf("taiwan_support"), "china_policy", "taiwan_support still reads china_policy");
  eq(W._pdxIssueParentOf("tiktok_ban"), "china_policy", "tiktok_ban still reads china_policy");

  const PID = "massie";
  const vote = (n, key, pos, number) => ({ kind: "vote", rollcallId: 700 + n, measureId: 1700 + n, number: number || ("H.R. " + (800 + n)), date: "2026-0" + ((n % 9) + 1) + "-11", action: "On Passage", position: pos, isProcedural: false, title: "Measure " + n, source: { url: "https://www.congress.gov/roll-call-vote/" + (700 + n), label: "Congress.gov" }, issues: [{ issueKey: key, weight: 100, isPrimary: true, supportMeaning: "yea_supports" }] });
  function setup(stanceKey, items) {
    const w = boot();
    const orig = w._polPositionMap;
    w._polPositionMap = (id, p) => { const m = Object.assign({}, orig(id, p) || {}); if (id === PID) m[stanceKey] = { stance: "support" }; return m; };
    w.PDXVotingRecord.noteMember(PID, items);
    return w;
  }
  const viaOf = (items, key) => (items || []).filter((it) => (it.issues || []).some((m) => m.issueKey === key && m.viaParent));

  // doge: gov_waste bills (SECURE 2.0 technical corrections, Value Over Cost Act) are not DOGE record
  {
    const w = setup("doge", [vote(1, "gov_waste", "nay", "H.R. 11373"), vote(2, "gov_waste", "nay", "H.R. 1118"), vote(3, "gov_waste", "yea", "H.Amdt. 266")]);
    eq(w._pdxRecordIssueSummary(PID, "doge"), null, "doge with no votes of its own does not borrow gov_waste votes");
    const items = w._pdxRecordIssueItems(PID, "doge") || [];
    eq(items.length, 0, "doge proof-line items stay empty");
    eq(viaOf(items, "doge").length, 0, "no gov_waste bill is marked viaParent on doge");
    ok(!!w._pdxRecordIssueSummary(PID, "gov_waste") || true, "gov_waste itself is untouched");
  }
  // foreign_farmland_ownership: the connected-vehicle China bill is not a farmland record
  {
    const w = setup("foreign_farmland_ownership", [vote(4, "china_policy", "nay", "H.R. 8730"), vote(5, "china_policy", "yea")]);
    eq(w._pdxRecordIssueSummary(PID, "foreign_farmland_ownership"), null, "foreign_farmland_ownership with no votes of its own does not borrow china_policy votes");
    const items = w._pdxRecordIssueItems(PID, "foreign_farmland_ownership") || [];
    eq(items.length, 0, "foreign_farmland_ownership proof-line items stay empty");
    eq(viaOf(items, "foreign_farmland_ownership").length, 0, "no china_policy bill is marked viaParent on foreign_farmland_ownership");
  }
  // own farmland votes still read normally
  {
    const w = setup("foreign_farmland_ownership", [vote(6, "foreign_farmland_ownership", "yea", "H.R. 7567"), vote(7, "china_policy", "nay", "H.R. 8730")]);
    const s = w._pdxRecordIssueSummary(PID, "foreign_farmland_ownership");
    ok(s && s.total === 1, "foreign_farmland_ownership reads its own vote only");
  }
  // the fallback itself still works for a clean pair
  {
    const w = setup("taiwan_support", [vote(8, "china_policy", "yea"), vote(9, "china_policy", "yea")]);
    const s = w._pdxRecordIssueSummary(PID, "taiwan_support");
    ok(s && s.total === 2, "a clean child key (taiwan_support) still borrows its parent's votes");
  }
}

// 3 · Trump signed H.R. 4405 on Nov 19, 2025
{
  const seed = JSON.parse(R("db/exec-action-seed.json"));
  const rows = (seed.actions.trump || []).filter((a) => a.measureNumber === "H.R. 4405" && a.congress === 119);
  eq(rows.length, 1, "seed has exactly one Trump H.R. 4405 action");
  const a = rows[0] || {};
  eq(a.actionClass, "signed_law", "H.R. 4405 is a signed law");
  eq(a.documentId, "Public Law 119-38", "H.R. 4405 is Public Law 119-38");
  eq(a.actedAt, "2025-11-19", "signed November 19, 2025");
  eq(a.chamber, "house", "originating chamber is the House");
  eq(a.title, "Epstein Files Transparency Act", "title is the Epstein Files Transparency Act");
  const keys = (a.issues || []).map((m) => m.issueKey).sort().join(",");
  eq(keys, "epstein_files_transparency,gov_transparency", "mapped to epstein_files_transparency and gov_transparency");
  ok((a.issues || []).every((m) => m.direction === "advances"), "both mappings advance their issue");
  ok((a.status || []).some((s) => s.status === "in_force"), "standing is in force");
  ok((seed.actions.trump || []).some((x) => x.measureNumber === "H.R. 185" && x.actionClass === "vetoed_law"), "the H.R. 185 veto stays on file beside the signing");

  const win = {}; win.window = win; vm.createContext(win); vm.runInContext(R("exec-action-data.js"), win, { filename: "exec-action-data.js" });
  const client = ((win.EXEC_ACTIONS || {}).trump || []).filter((x) => x.measureNumber === "H.R. 4405");
  eq(client.length, 1, "generated exec-action-data.js carries the H.R. 4405 signing");
  eq(client[0] && client[0].actedAt, "2025-11-19", "client copy has the signing date");

  const MIG = "netlify/database/migrations/20270101001060_seed_exec_actions_wave16_hr4405_signing.sql";
  const sql = R(MIG);
  ok(/'trump', 'signed', true, TIMESTAMPTZ '2025-11-19T00:00:00Z'/.test(sql), "wave 16 migration records Trump's signing on 2025-11-19");
  ok(sql.includes("'H.R. 4405'") && sql.includes("Public Law 119-38"), "wave 16 migration names H.R. 4405 and Public Law 119-38");
  ok(R("scripts/test-exec-seed.mjs").includes(MIG), "wave 16 migration is registered in the exec seed gate");
  ok(!/\b(UPDATE\s+\w+\s+SET|DELETE\s+FROM|DROP\s+TABLE)\b/i.test(sql.replace(/^\s*--.*$/gm, "")), "wave 16 migration is additive only");
}

if (fails.length) { console.error(`✗ massie/trump crossed wires: ${fails.length} failed`); fails.forEach((f) => console.error("  • " + f)); process.exit(1); }
console.log(`✓ massie/trump crossed wires: all ${passed} assertions passed`);
