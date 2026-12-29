#!/usr/bin/env node
// test-plain-proof-eo-fixes.mjs — verifies:
//   1. Quick Proof quote-first lead & procedure-jargon filtering across all profiles
//   2. Formal Record collapsed row plain outcome & accurate wording by act type
//   3. Bidirectional superseded/supersedes links on executive action pages
//   4. Word vs Action SAID/ACTION badge background colors on exec.html
//   5. Mobile-safe title wrapping (no mid-word break) on exec.html
//   6. ACA Premium Tax Credits delivery text, parent-fallback guard for EOs,
//      audited EO mappings (no weight field)
//   7. New canonical issue key 'insurer_subsidy_distortion' registration & mappings
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.error("  ✗ " + msg); } };

const FILES = [
  "cmp-data.js","politician-stances.js","politician-stances-core.js","politician-stances-ext.js",
  "state-senate-stances.js","stance-helpers.js","alignment-tool.js","pdx-issue-family.js",
  "acct-spotlight-data.js","say-vs-do.js","exec-action-data.js","exec-record.js",
  "issue-colors.js","consistency.js","voting-record.js","word-action.js"
];
const win = makeSandbox();
const ctx = vm.createContext(win);
win.PROFILES = win.CMP_DATA;
for (const f of FILES) vm.runInContext(R(f), ctx, { filename: f });

const CS = win.PDXConsistency;
const P = await import(path.join(ROOT, "netlify/lib/exec-action-page.mjs"));
const seed = JSON.parse(R("db/exec-action-seed.json"));
const share = JSON.parse(R("db/share-index.json"));
const stances = JSON.parse(R("db/share-stances.json")).stances;
const shellHtml = R("exec.html");
const index = P.buildExecIndex(seed);

// 1. Quick Proof selection (Executive + Legislative)
{
  const h = CS.gapViewHtml("trump", "lands_preserve") || "";
  const qp = (/<section class="pdxgap-qp"[\s\S]*?<!--\/pdxgap-qp-->/.exec(h) || [""])[0];
  const visible = qp.replace(/<details class="pdxgap-qp-full"[\s\S]*?<\/details>/, "");
  ok(visible.includes('data-pdxgap-qp-quote="1"'), "1: Trump lands_preserve Quick Proof shows lead quote block");
  ok(visible.includes('data-pdxgap-qp-explain="1"'), "1: Trump lands_preserve Quick Proof shows plain explanation");
  ok(!visible.includes("INVESTING IN AMERICA’S NATIONAL PARKS AND PUBLIC LANDS:"), "1: ALL-CAPS press-release header stripped from Quick Proof");
  ok(!visible.includes("Senate agreed to the House amendments"), "1: raw floor-procedure jargon removed from Quick Proof");
  ok(visible.includes("congress.gov/bill/119th-congress/house-bill/6703"), "1: congress.gov source link preserved");

  const mh = CS.gapViewHtml("massie", "fisa_surveillance") || CS.gapViewHtml("massie", "cut_spending") || "";
  ok(mh.includes("pdxgap-qp"), "1: Legislative profile (massie) renders Quick Proof");

  // Audit across all profiles: zero raw procedure jargon snippets in visible Quick Proof
  const STRICT_PROC = /(?:^Latest Action:\s*|^Became Public Law No:|^Passed Senate without amendment by Voice Vote|^Introduced in the Senate, read twice|Senate agreed to the House amendments to Senate amendment)/i;
  let bad = 0;
  for (const pid of Object.keys(win.CMP_DATA || {})) {
    const list = win._resolveStanceList ? (win._resolveStanceList(pid, win.CMP_DATA[pid]) || []) : [];
    const seen = new Set();
    for (const c of list) {
      if (!c || !c.issueKey || seen.has(c.issueKey)) continue;
      seen.add(c.issueKey);
      const gh = CS.gapViewHtml(pid, c.issueKey) || "";
      const q = (/<section class="pdxgap-qp"[\s\S]*?<!--\/pdxgap-qp-->/.exec(gh) || [""])[0];
      const vis = q.replace(/<details class="pdxgap-qp-full"[\s\S]*?<\/details>/, "");
      for (const m of vis.matchAll(/<span class="pdxgap-qp-sn">([\s\S]*?)<\/span>/g)) {
        if (STRICT_PROC.test(m[1].replace(/<[^>]+>/g, "").trim())) bad++;
      }
    }
  }
  ok(bad === 0, "1: zero cards across all profiles show raw procedure jargon in Quick Proof (got " + bad + ")");
}

// 2. Collapsed Formal Record row text & wording by act type
{
  const h = CS.gapViewHtml("trump", "lands_preserve") || "";
  const reasons = [...h.matchAll(/<td colspan="5" class="pdxlg-reason" data-pdxlg-reason="1">([\s\S]*?)<\/td>/g)].map(m => m[1]);
  ok(reasons.length >= 3, "2: Trump lands_preserve renders collapsed Formal Record rows");
  ok(reasons.some(r => /Bears Ears/.test(r)), "2: collapsed row directly shows Bears Ears plain outcome without expanding");
  ok(!reasons.some(r => /counts AGAINST .* on the formal record/.test(r)), "2: collapsed rows do not show generic filler when plain outcome exists");

  // Verify fallback wording by act type (EO, Proclamation, Directive, Veto, Legislative Vote)
  const consSrc = R("consistency.js");
  ok(consSrc.includes("Signed an order on ") && consSrc.includes("Issued a proclamation that addresses "), "2: _dosPlainDid has act-type wording for EOs and proclamations");
  ok(consSrc.includes("if (_dosIsExecRow(d) || (d && (d.lane === 'exec' || d.execAct)))"), "2: executive rows never fall through to 'This was a vote on'");
}

// 3. Superseded acts bidirectional links
{
  const p9681 = P.resolveExecAction(index, "proc-9681");
  const html9681 = P.renderExecBody(p9681, { issues: share.issues, stances, personName: "Donald Trump", catalog: index.actions });
  ok(html9681.includes('href="https://www.federalregister.gov/documents/2021/10/15/2021-22672/bears-ears-national-monument"') && html9681.includes("Proclamation 10285"),
    "3: Proclamation 9681 links Proclamation 10285 to its official Federal Register record");

  // Bidirectional test with synthetic superseding act in catalog
  const fake10285 = { slug: "proc-10285", documentId: "Proclamation 10285", actionClass: "proclamation", title: "Bears Ears National Monument", pid: "biden", status: [{ status: "in_force", note: "Restores Bears Ears boundaries after Proclamation 9681." }], issues: [] };
  const catWithBoth = [...index.actions, fake10285];
  const fwd = P.renderExecBody(p9681, { issues: share.issues, stances, personName: "Donald Trump", catalog: catWithBoth });
  ok(fwd.includes('href="/exec/proc-10285"'), "3: superseded act links to local /exec/ page when superseding act is on file");
  const rev = P.renderExecBody(fake10285, { issues: share.issues, stances, personName: "Joe Biden", catalog: catWithBoth });
  ok(rev.includes("data-pdx-exec-supersedes") && rev.includes('href="/exec/proc-9681"'), "3: superseding act shows reverse trail linking back to /exec/proc-9681");
}

// 4. Badge colors on act detail pages
{
  ok(/\.pdx-exec-said\[data-said="support"\][^}]*background:\s*rgba\(34,\s*197,\s*94/.test(shellHtml), "4: SAID: SUPPORTS has green background");
  ok(/\.pdx-exec-said\[data-said="oppose"\][^}]*background:\s*rgba\(239,\s*68,\s*68/.test(shellHtml), "4: SAID: OPPOSES has red background");
  ok(/\.pdx-exec-said\[data-said="mixed"\][^}]*background:\s*rgba\(245,\s*158,\s*11/.test(shellHtml), "4: SAID: MIXED has amber background");
  ok(/\.pdx-exec-dir\[data-dir="advances"\][^}]*background:\s*rgba\(34,\s*197,\s*94/.test(shellHtml), "4: ACTION: ADVANCES has green background");
  ok(/\.pdx-exec-dir\[data-dir="opposes"\][^}]*background:\s*rgba\(239,\s*68,\s*68/.test(shellHtml), "4: ACTION: CUTS AGAINST has red background");
  const p9681 = P.resolveExecAction(index, "proc-9681");
  const html9681 = P.renderExecBody(p9681, { issues: share.issues, stances, personName: "Donald Trump", catalog: index.actions });
  ok(html9681.includes('data-pdx-exec-stance="lands_preserve" data-ic="on"'), "4: Word vs Action issue rows carry core issue color skin");
}

// 5. Act page mobile title wrap
{
  const numRule = (/\.pdx-bill-num\s*\{[^}]*\}/.exec(shellHtml) || [""])[0];
  const headNumRule = (/\.pdx-bill-head\s+\.pdx-bill-num\s*\{[^}]*\}/.exec(shellHtml) || [""])[0];
  ok(!numRule.includes("overflow-wrap: anywhere") && numRule.includes("word-break: normal"), "5: .pdx-bill-num does not break mid-word");
  ok(headNumRule.includes("word-break: normal") && headNumRule.includes("clamp(1.75rem, 7.6vw"), "5: .pdx-bill-head .pdx-bill-num scales safely on ~390px mobile");
}

// 6. ACA Premium Tax Credits delivery text, EO parent-fallback guard, audited EO mappings
{
  ok(!win.ISSUE_MAP.aca_subsidies.parent, "6: aca_subsidies declares no parent (no broad healthcare_costs fallback)");
  ok(/Treasury pays the credit straight to their insurer/i.test(win.ISSUE_MAP.aca_subsidies.chip) && /does not go to doctors/i.test(win.ISSUE_MAP.aca_subsidies.chip),
    "6: aca_subsidies plain-language card explains Treasury pays insurer directly, not doctors");

  // Executive actions must NEVER be borrowed from a parent key onto a child key
  const w2 = makeSandbox();
  const c2 = vm.createContext(w2);
  w2.PROFILES = w2.CMP_DATA;
  for (const f of FILES) vm.runInContext(R(f), c2, { filename: f });
  const origPm = w2._polPositionMap;
  w2._polPositionMap = (id, p) => Object.assign({}, origPm(id, p) || {}, id === "trump" ? { medical_debt: { stance: "support" } } : {});
  w2.PDXVotingRecord.noteMember("trump", [{
    kind: "position", measureType: "executive_order", chamber: "executive", actionType: "issued",
    number: "Executive Order 13877", date: "2019-06-24", title: "Price Transparency",
    issues: [{ issueKey: "healthcare_costs", isPrimary: true, supportMeaning: "yea_supports" }]
  }]);
  ok((w2._pdxRecordIssueItems("trump", "medical_debt") || []).length === 0, "6: voting-record.js never borrows broad parent EOs onto narrow child keys");

  const trumpActs = seed.actions.trump || [];
  const byDoc = (d) => trumpActs.find(a => a.documentId === d);
  ok(byDoc("Executive Order 13877").issues.some(m => m.issueKey === "health_price_transparency" && m.direction === "advances"), "6: EO 13877 mapped to health_price_transparency");
  ok(byDoc("Executive Order 14221").issues.some(m => m.issueKey === "health_price_transparency" && m.direction === "advances"), "6: EO 14221 mapped to health_price_transparency");
  ok(!byDoc("Executive Order 13877").issues.some(m => m.issueKey === "aca_subsidies"), "6: EO 13877 not mapped to aca_subsidies");
  ok(!byDoc("Executive Order 13951").issues.some(m => m.issueKey === "aca_subsidies"), "6: EO 13951 not mapped to aca_subsidies");
  ok(byDoc("Executive Order 13952").issues.some(m => m.issueKey === "pro_life" && m.direction === "advances"), "6: EO 13952 mapped to pro_life");
  ok(!byDoc("Executive Order 14253").issues.some(m => m.issueKey === "trans_athletes"), "6: EO 14253 trans_athletes mismatch removed");
  ok(!byDoc("Executive Order 14213").issues.some(m => m.issueKey === "national_debt"), "6: EO 14213 national_debt mismatch removed");
  ok(!byDoc("Executive Order 14395").issues.some(m => ["medicaid","snap_benefits","child_care"].includes(m.issueKey)), "6: EO 14395 preamble mismatches removed");
  ok(!byDoc("Executive Order 14408").issues.some(m => m.issueKey === "lands_keep_public"), "6: EO 14408 lands_keep_public mismatch removed");
  ok(byDoc("Executive Order 14270").issues.some(m => m.issueKey === "building_appliance_efficiency" && m.direction === "opposes"), "6: EO 14270 building_appliance_efficiency direction fixed to opposes");
  let anyWeight = 0;
  for (const list of Object.values(seed.actions)) for (const a of list) for (const m of (a.issues || [])) if ("weight" in m) anyWeight++;
  ok(anyWeight === 0, "6: zero executive action issue mappings carry a weight field");
}

// 7. New canonical key insurer_subsidy_distortion registration & mappings
{
  ok(!!win.ISSUE_MAP.insurer_subsidy_distortion, "7: insurer_subsidy_distortion registered in ISSUE_MAP");
  ok(!win.ISSUE_MAP.insurer_subsidy_distortion.parent, "7: insurer_subsidy_distortion declares no parent");
  ok(win.coreIssueForKey("insurer_subsidy_distortion")?.key === "healthcare", "7: insurer_subsidy_distortion sits in healthcare core family");
  const keysJson = JSON.parse(R("db/issue-keys.json"));
  const keyArr = Array.isArray(keysJson) ? keysJson : (keysJson.keys || []);
  ok(keyArr.includes("insurer_subsidy_distortion"), "7: insurer_subsidy_distortion in db/issue-keys.json");
  const coreOf = JSON.parse(R("netlify/lib/issue-core-of.json"));
  ok(coreOf.coreOf && coreOf.coreOf.insurer_subsidy_distortion === "healthcare", "7: insurer_subsidy_distortion in netlify/lib/issue-core-of.json");
  const guide = JSON.parse(R("db/issue-guide.json"));
  ok(!!(guide.issues && guide.issues.insurer_subsidy_distortion), "7: insurer_subsidy_distortion in db/issue-guide.json");
  ok(R("netlify/lib/related-issue-keys.mjs").includes('"insurer_subsidy_distortion"'), "7: insurer_subsidy_distortion in related-issue-keys.mjs");
  ok(R("netlify/lib/stance-topic-vocab.mjs").includes("insurer_subsidy_distortion:"), "7: insurer_subsidy_distortion in stance-topic-vocab.mjs");

  const trumpActs = seed.actions.trump || [];
  const byDoc = (d) => trumpActs.find(a => a.documentId === d);
  ok(byDoc("Executive Order 13813").issues.some(m => m.issueKey === "insurer_subsidy_distortion" && m.direction === "advances"), "7: EO 13813 advances insurer_subsidy_distortion");
  ok(byDoc("Public Law 119-21").issues.some(m => m.issueKey === "insurer_subsidy_distortion" && m.direction === "advances"), "7: Public Law 119-21 advances insurer_subsidy_distortion");
  ok(byDoc("Public Law 119-21").issues.some(m => m.issueKey === "aca_subsidies" && m.direction === "opposes"), "7: Public Law 119-21 opposes aca_subsidies");

  const mig = R("netlify/database/migrations/20270101001095_insurer_subsidy_distortion_add_mappings.sql");
  ok(mig.includes("'H.R. 1319', 'H.R. 5376'") && mig.includes("'H.R. 191', 'S.J.Res. 197'") && mig.includes("'insurer_subsidy_distortion'"),
    "7: migration maps qualifying ACA subsidy bills/votes to insurer_subsidy_distortion");
}

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
