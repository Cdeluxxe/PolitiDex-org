#!/usr/bin/env node
// test-exec-action-wording.mjs — presidents and governors never read as voters.
//
// GovTrack's Josh Tauberer (Dec 2026): "It seems to say that President Trump voted
// on an executive orders?" A president's or governor's formal record is signatures,
// vetoes, executive orders and directives. This pins:
//   1. PDXRecordWording (voting-record.js) — 'exec' for Trump, Gov. Cox and Biden,
//      'vote' for Sen. Lee, 'both' for someone with roll calls AND executive acts.
//   2. voting-record.js section shell + nav pill + multi-issue card copy.
//   3. compact-wva-v3.js, profiles-full.js and pdx-loop.js ask the classifier
//      (guarded) and carry the executive wording.
//   4. The crawl block served by share-preview.ts says "formal executive record"
//      for presidents and governors and keeps "formal voting record" for legislators.
import { readFileSync, mkdtempSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let pass = 0; const failures = [];
const ok = (c, m) => { if (c) pass++; else { failures.push(m); console.error("  ✗ " + m); } };

// Representative rows, in the shapes /api/voting-record serves.
const eo = (n) => ({ kind: "position", measureType: "executive_order", number: "Executive Order " + n, chamber: "executive", action: "issued", actionType: "issued", position: "issued" });
const proc = { kind: "position", measureType: "proclamation", number: "Proclamation 11010", chamber: "executive", actionType: "issued", position: "issued" };
const memo = { kind: "position", measureType: "memorandum", number: "Presidential Memorandum", chamber: "executive", actionType: "issued", position: "issued" };
const signed = { kind: "position", measureType: "bill", number: "H.R. 1", chamber: "house", actionType: "signed", position: "signed" };
const vetoed = { kind: "position", measureType: "bill", number: "H.R. 185", chamber: "house", actionType: "vetoed", position: "vetoed" };
const govSigned = { kind: "position", measureType: "bill", number: "H.B. 96", chamber: "utah house", actionType: "gov_signed", position: "gov_signed" };
const govVetoed = { kind: "position", measureType: "bill", number: "S.B. 1", chamber: "utah senate", actionType: "gov_vetoed", position: "gov_vetoed" };
const rollYea = { kind: "vote", measureType: "bill", number: "S. 4668", chamber: "senate", actionType: "passage", position: "yea" };
const rollNay = { kind: "vote", measureType: "bill", number: "H.R. 22", chamber: "house", actionType: "passage", position: "nay" };
const cosponsor = { kind: "position", measureType: "bill", number: "H.R. 5", chamber: "house", actionType: "cosponsor", position: "cosponsor" };

function load(opts = {}) {
  const sb = makeSandbox();
  const ctx = vm.createContext(sb);
  sb.PDXExecRecord = { eligible: (id) => id === "trump" };
  sb.CMP_DATA = {
    trump: { office: "45th & 47th President" },
    cox: { office: "Governor" },
    biden: { office: "46th President" },
    lee: { office: "U.S. Senator" },
    vance: { office: "Vice President" },
  };
  vm.runInContext(R("voting-record.js"), ctx, { filename: "voting-record.js" });
  return sb;
}

console.log("\n── 1 · PDXRecordWording");
const sb = load();
const W = sb.PDXRecordWording;
ok(typeof W === "function", "voting-record.js publishes PDXRecordWording");
ok(sb.PDXVotingRecord.recordWording === W, "…also as PDXVotingRecord.recordWording");
ok(W("trump", [eo(14147), proc, memo, signed, vetoed]) === "exec", "Trump (orders, proclamations, memoranda, signed bills, vetoes) → exec");
ok(W("trump", null) === "exec", "Trump before rows land → exec (executive lane gate)");
ok(W("cox", [govSigned, govSigned, govVetoed]) === "exec", "Gov. Cox (gov_signed / gov_vetoed only) → exec");
ok(W("cox", null) === "exec", "Gov. Cox before rows land → exec (office)");
ok(W("biden", []) === "exec", "Biden (former president, no rows) → exec");
ok(W("lee", [rollYea, rollNay, cosponsor]) === "vote", "Sen. Lee (roll calls) → vote");
ok(W("lee", null) === "vote", "Sen. Lee before rows land → vote");
ok(W("someone", [cosponsor]) === "vote", "a member with only co-sponsorships is not executive");
ok(W("vance", [rollYea, rollNay]) === "vote", "Vice President with Senate roll calls → vote");
ok(W("gov2", [rollYea, govSigned], { office: "Governor" }) === "both", "a governor with earlier roll calls → both");
ok(W("pres2", [rollNay, signed], { office: "President" }) === "both", "a president with earlier roll calls → both");
ok(W("senpres", null, { office: "Senate President" }) === "vote", "a legislative Senate President → vote");
ok(W("lg", null, { office: "Lieutenant Governor" }) === "vote", "a Lieutenant Governor → vote");

console.log("\n── 2 · voting-record.js section shell");
const shellCox = sb._renderVotingRecord("cox", { office: "Governor" });
ok(/✒️ Executive Actions/.test(shellCox), "Cox's section is titled ✒️ Executive Actions");
ok(!/Voting Record/.test(shellCox), "Cox's section never says Voting Record");
ok(/Loading executive actions/.test(shellCox), "Cox's loading line says executive actions");
const shellLee = sb._renderVotingRecord("lee", { office: "U.S. Senator" });
ok(/🗳️ Voting Record<\/div>/.test(shellLee), "Lee's section keeps 🗳️ Voting Record");
ok(/Loading voting record/.test(shellLee), "Lee's loading line unchanged");
ok(/Executive Actions/.test(String(sb._renderVotingRecord("trump", { office: "45th & 47th President" }) || "")), "Trump's full record mounts as the executive-worded navigable record");

const vr = R("voting-record.js");
ok(/ex \? 'This action advances it' : 'This vote advances it'/.test(vr) && /ex \? 'This action cuts against it' : 'This vote cuts against it'/.test(vr), "multi-issue executive cards say 'This action advances / cuts against it'");
ok(vr.includes("' · one ' + (ex ? 'action' : 'vote') + ', ' + brk.count + ' issues'") && vr.includes("ex ? 'Multi-issue executive action' : 'Multi-issue bill'"), "compact multi-issue executive cards call it one executive action and list each issue");
ok(/with how they acted here\. It is one official executive action/.test(vr), "badge tooltip on an executive action says 'how they acted here'");
ok(/rwNav === 'exec' \? 'Actions' : 'Votes'/.test(vr), "nav pill says Actions for executive-only records");

console.log("\n── 3 · Word vs Action cards, profile drawers, guide, loop");
const v3 = R("compact-wva-v3.js");
ok(/typeof window\.PDXRecordWording === 'function'/.test(v3), "compact-wva-v3.js guards PDXRecordWording");
for (const s of ["✒️ What the actions did", "'See actions'", "'Mapped actions'", "'All Actions'"]) {
  ok(v3.includes(s), "compact-wva-v3.js carries " + s);
}
ok(v3.includes("execOnly(profilePid()) ? 'actions' : 'votes'"), "compact-wva-v3.js Sources & actions for executive-only");
const pf = R("profiles-full.js");
ok(/typeof window\.PDXRecordWording === 'function'/.test(pf), "profiles-full.js guards PDXRecordWording");
for (const s of ["'Full executive record'", "'All executive actions'", "'every formal action on file'", "title: 'Executive actions'", "'Full voting record & executive actions'"]) {
  ok(pf.includes(s), "profiles-full.js carries " + s);
}
ok(/=== 'exec' \? 'Full executive record'[\s\S]{0,400}: 'Full voting record',/.test(pf), "legislators keep the 'Full voting record' drawer title");
const loop = R("pdx-loop.js");
ok(/typeof window\.PDXRecordWording === 'function'/.test(loop), "pdx-loop.js guards PDXRecordWording");
ok(/'What they said, and what they did\.'/.test(loop) && /'What they said, and how they voted\.'/.test(loop), "loop: executive 'what they did', legislators keep 'how they voted'");

// profiles-full.js is a classic script loaded before the deferred voting-record.js;
// every call goes through the guard, so a missing PDXRecordWording falls back to 'vote'.
for (const page of ["index.html", "person.html"]) {
  const h = R(page);
  const a = h.indexOf('src="/profiles-full.js"'), b = h.indexOf('src="/voting-record.js"');
  ok(a > 0 && b > 0, page + " loads profiles-full.js and voting-record.js");
}

console.log("\n── 3b · executive action scope: Filter by action scope / Multi-Topic / callout / consistency");
for (const s of ["(ex ? 'Filter by action scope' : 'Filter by bill type')", "label: ex ? 'Multi-Topic' : 'Omnibus Bills'", "sub: ex ? '1\\u20133 topics' : 'non-omnibus'", "(ex ? 'Multi-Topic Action Callout' : 'Omnibus Packaging Callout')", "data-pdxv3-deck-exec", "execOnly(pid) ? 'Multi-topic score drop' : 'Omnibus score drop'", "(exH ? 'Multi-Topic Score' : 'Omnibus Score')"]) {
  ok(v3.includes(s), "compact-wva-v3.js carries " + s);
}
ok(/Broad executive orders can cover several unrelated issues at once, and multi-topic bills reach a president or governor/.test(v3), "executive callout copy is tailored to the executive branch");
ok(/Congress regularly bundles unrelated riders into sprawling multi-topic bills, forcing a single yes-or-no vote/.test(v3), "legislators keep the Omnibus Packaging callout copy");
ok(/: '<b>Omnibus Bills:<\/b> 4\+ topic packages bundled into a single yes-or-no vote\.'/.test(v3), "legislators keep the Omnibus Bills note");
ok(/'<b>Focused:<\/b> Non-omnibus bills — narrow 1–3 topic votes/.test(v3), "legislators keep the non-omnibus Focused note");
const lensCss = R("wva-lens.css");
ok(/\.pdxv3-deck\[data-pdxv3-deck-exec="1"\] button\[data-pdxv3-deck-card\] \.pdxv3-deck-pct,[\s\S]{0,300}white-space: nowrap/.test(lensCss), "executive phone cards keep the percentage on one line");
ok(!/^\.pdxv3-deck button\[data-pdxv3-deck-card\]/m.test(lensCss.slice(lensCss.indexOf('Executive-only filter cards'))), "phone card fit rules stay scoped to executive decks");
const cs = R("consistency.js");
ok(/function _rwExecOnly\(pid\)/.test(cs) && /window\.PDXRecordWording\(pid\) === 'exec'/.test(cs), "consistency.js guards PDXRecordWording for executive-only");
for (const s of ["_rwExecOnly(pid) ? 'action' : 'vote'", "'No stated stance \\u00b7 executive actions only'", "'Multi-issue measure — one action, '"]) {
  ok(cs.includes(s), "consistency.js carries " + s);
}
ok(/_rwExecOnly\(pid\) \? 'executive record' : 'voting record'/.test(cs), "consistency.js mapped-summary tooltip says executive record");
ok(/return 'Multi-issue bill — one vote, ' \+ ctx\.count \+ ' issues\.' \+ tail;/.test(cs), "legislators keep 'Multi-issue bill — one vote'");
ok(pf.includes("'known only from executive actions'"), "profiles-full.js topics note says known only from executive actions");
ok(pf.includes("'known only from votes and actions'"), "profiles-full.js keeps 'known only from votes and actions' for legislators");
const st = R("stance-tree.js");
ok(/replace\('a pattern in the votes on file', 'a pattern in the actions on file'\)/.test(st), "stance-tree.js filter tooltip says actions on executive-only profiles");
const wa = R("word-action.js");
ok(/window\._pdxMappedSummaryText\(counts, pid\)/.test(wa), "word-action.js passes pid to the mapped summary");
// The 📋 ledger chip count follows the row's lane noun, so executive rows read "· N actions".
ok(/count: total \? \(total \+ ' ' \+ \(total === 1 \? n\.one : n\.many\)\) : ''/.test(cs) && /return \(ov && ov\.lane === 'exec'\) \? _LANE_NOUN\.exec : _LANE_NOUN\.record;/.test(cs), "📋 On record · not in Direction Match count uses the lane noun (actions on the executive lane)");
ok(/exec: \{ one: 'action', many: 'actions'/.test(cs), "executive lane noun is action/actions");

console.log("\n── 4 · crawl block (share-preview.ts)");
const out = join(mkdtempSync(join(tmpdir(), "exec-wording-")), "share-preview.mjs");
execFileSync(join(ROOT, "node_modules/.bin/esbuild"), [join(ROOT, "netlify/edge-functions/share-preview.ts"), "--bundle", "--platform=node", "--format=esm", "--outfile=" + out], { stdio: ["ignore", "ignore", "inherit"] });
const EDGE = await import(out);
const INDEX_HTML = R("index.html");
const realFetch = globalThis.fetch;
globalThis.fetch = async (...a) => {
  const u = String(a[0] && a[0].url ? a[0].url : a[0]);
  if (/\/api\/stated-positions\?view=keys$/.test(u)) return new Response(JSON.stringify({ keys: {}, count: 0 }), { status: 200, headers: { "content-type": "application/json" } });
  return realFetch(...a);
};
const serve = async (p) => {
  const res = await EDGE.default(new Request("https://politidex.fyi" + p), { next: async () => new Response(INDEX_HTML, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }) });
  return res ? await res.text() : "";
};
const lineOf = (html) => { const b = (html.match(/<header id="pdx-crawl-person"[\s\S]*?<\/header>/) || [""])[0]; return (b.match(/<p>([^<]*)<\/p>/) || [])[1] || ""; };
for (const p of ["trump", "cox", "biden"]) {
  const line = lineOf(await serve("/p/" + p));
  ok(line.endsWith("formal executive record on PolitiDex"), "/p/" + p + " crawl line: formal executive record (" + line + ")");
}
for (const p of ["lee", "khanna"]) {
  const line = lineOf(await serve("/p/" + p));
  ok(line.endsWith("formal voting record on PolitiDex"), "/p/" + p + " crawl line keeps formal voting record (" + line + ")");
}

// The purple WORD tile leads with the weighed (tested) count as the big hero
// number, with "of N stated stances" and "tested" underneath (Dec 25 2026).
{
  const src = R("compact-wva-v3.js");
  ok(!/stated only/.test(src), "compact-wva-v3.js no longer says \"stated only\"");
  ok(src.includes("'<span class=\"big\">' + tested + '</span>'"), "WORD tile big number is the weighed (tested) count");
  ok(!src.includes("'<span class=\"big\">' + stated + '</span>'"), "WORD tile big number is no longer the total stated stances");
  ok(src.includes("'<span class=\"sm\">of ' + stated + ' stated ' + (stated === 1 ? 'stance' : 'stances') + '</span>'"), "WORD tile sub-label reads of N stated stances");
  ok(src.includes("'<span class=\"sm\">tested</span>'"), "WORD tile sub-label reads tested");
  ok(!src.includes("'<span class=\"sm\">' + tested + ' tested</span>'"), "WORD tile no longer shows the small N tested line");
  ok(!/statedOnly \+ ' untested/.test(src), "WORD tile and Math line no longer show a separate N untested count");
  ok(src.includes("Word: ' + stated + ' stated ' + (stated === 1 ? 'stance' : 'stances') + ', ' + tested + ' tested"), "WORD tile aria-label reads N stated stances, N tested");
  ok(src.includes("tracked + ' tracked topics = ' + tested + ' stated '"), "Math line starts with N tracked topics = N stated stances tested");
  ok(src.includes("statedOnly + ' stated with no ' + (exM ? 'action' : 'vote') + ' yet + '"), "Math line names stated stances with no action/vote yet");
  ok(src.includes("actionTotal + (exM ? ' topics with actions = ' : ' topics with votes = ') + tested + ' tested + ' + voteOnly + ' without stance.'"), "Math line ties the ACTION total to tested + without stance");
}


console.log("\n── 5 · PR #1932 follow-ups: ACTION total, collapsible callout, All Actions headline");
{
  const src = R("compact-wva-v3.js");
  const css = R("wva-lens.css");
  // 1. Blue ACTION tile shows the total (tested + action only), mirroring the WORD tile.
  ok(src.includes("var actionTotal = tested + voteOnly;"), "topics touched by actions = tested + action only");
  ok(/lensActionN = lcA\[lkA\]/.test(src), "ACTION tile headline reads the active lens's action / vote count (same source as the tabs)");
  ok((src.match(/'<span class="big">' \+ lensActionN \+ '<\/span>'/g) || []).length === 2, "exec and legislative ACTION tiles lead with the lens action / vote count");
  ok(src.includes("(lensActionN === 1 ? 'Action' : 'Actions')") && src.includes("(lensActionN === 1 ? 'Vote' : 'Votes')"), "ACTION tiles label the headline Actions / Votes");
  ok((src.match(/across ' \+ actionTotal \+ topicWordA/g) || []).length >= 2, "ACTION tile subline reads across N topics");
  ok(!/without stance<\/span>/.test(src), "ACTION tile no longer leads with the topic count");
  ok(!src.includes("stances tested across"), "middle equation box drops the redundant N stances tested across M line, including its aria-label");
  ok(src.includes('<span class="l">Word vs Action</span>') && src.includes("chips +"), "middle equation box keeps the Word vs Action label and the result pills");
  ok(!/voteOnly \+ ' (action|vote) only<\/span>/.test(src), "ACTION tile no longer reads N action only / N vote only");
  // 2. Multi-Topic / Omnibus callout collapses to one toggle line by default.
  ok(/var omnibusCalloutOpen = false;/.test(src), "callout is collapsed by default (module-level state)");
  ok(src.includes('data-pdxv3-omnibus-toggle="1"') && src.includes("aria-expanded="), "callout header is a toggle button with aria-expanded");
  ok(src.includes("'<div class=\"pdxv3-oc-body\" hidden>'"), "callout body is hidden while collapsed");
  ok(/omnibusCalloutOpen = !omnibusCalloutOpen;/.test(src), "tapping the callout toggles it and re-renders the header");
  ok(/\.pdxv3-oc-body\[hidden\] \{ display: none; \}/.test(css), "CSS hides the collapsed callout body");
  // 3. Headline score per lens comes from the lens snapshot, not the stale guide tile.
  const hf = src.slice(src.indexOf("function headerFigure"), src.indexOf("function verdictTone"));
  ok(!/pdx-onpage-v/.test(hf), "headerFigure no longer reads the guide tile for the All lens");
  ok(/BF\.lensScores\(pid\)/.test(hf) && /ls && ls\[key\]/.test(hf), "headerFigure reads PDXBranchFair.lensScores(pid)[lens] for every lens");
}


console.log("\n── 6 · Full Record of Formal Actions badge counts the actions on file");
{
  const pf2 = R("profiles-full.js");
  ok(/_vrEA = window\.EXEC_ACTIONS && window\.EXEC_ACTIONS\[id\]/.test(pf2), "formal-actions badge reads window.EXEC_ACTIONS for the profile");
  ok(pf2.includes("_vrOnFileN + (_vrActionLane"), "formal-actions badge prints the on-file count, not the curated selection length");
}


console.log("\n── 7 · scoreboard counts read inside the lens the header shows");
{
  const src = R("compact-wva-v3.js");
  const hl = src.slice(src.indexOf("function headerLensRead"), src.indexOf("function headerHtml"));
  ok(hl.length > 0, "headerLensRead helper exists");
  ok(/VR\.withBillFocusLens\(lens, run\)/.test(hl), "headerLensRead reads inside PDXVotingRecord.withBillFocusLens(lens, …)");
  ok(/CS\.profileCounts\(pid\)/.test(hl) && /PDXWordAction\.read\(pid\)/.test(hl), "headerLensRead reads topic counts and the Backed up / Mixed / Contradicted chips");
  const hh = src.slice(src.indexOf("function headerHtml"));
  const head = hh.slice(0, 1500);
  ok(/var lens = ensureValidLens\(pid\);\s*\n\s*var lr = headerLensRead\(pid, lens\);\s*\n\s*var c = lr\.counts;/.test(head), "headerHtml takes its counts from headerLensRead for the active lens");
  ok(/var counts = lr\.chips;/.test(head), "headerHtml takes its chips from the same lens read");
}

console.log("");
if (failures.length) { console.error("✗ exec action wording: " + failures.length + " failure(s), " + pass + " passed"); process.exit(1); }
console.log("✓ exec action wording: " + pass + " assertions passed");
