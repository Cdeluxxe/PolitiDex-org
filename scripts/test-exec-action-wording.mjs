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
ok(sb._renderVotingRecord("trump", { office: "45th & 47th President" }) === "", "Trump's roll-call shell stays unmounted (executive lane)");

const vr = R("voting-record.js");
ok(/this action advances it/.test(vr) && /this action cuts against it/.test(vr), "multi-issue executive cards say 'this action advances / cuts against it'");
ok(/What this one ' \+ \(ex \? 'action' : 'vote'\) \+ ' did for each:/.test(vr), "multi-issue executive cards say 'What this one action did for each'");
ok(/with how they acted here\. It is one official executive action/.test(vr), "badge tooltip on an executive action says 'how they acted here'");
ok(/rwNav === 'exec' \? 'Actions' : 'Votes'/.test(vr), "nav pill says Actions for executive-only records");

console.log("\n── 3 · Word vs Action cards, profile drawers, guide, loop");
const v3 = R("compact-wva-v3.js");
ok(/typeof window\.PDXRecordWording === 'function'/.test(v3), "compact-wva-v3.js guards PDXRecordWording");
for (const s of ["✒️ What the actions did", "'See actions'", "'Mapped actions'", "'All Actions'", "Executive<br>Actions", "' action only. '"]) {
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

console.log("");
if (failures.length) { console.error("✗ exec action wording: " + failures.length + " failure(s), " + pass + " passed"); process.exit(1); }
console.log("✓ exec action wording: " + pass + " assertions passed");
