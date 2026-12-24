#!/usr/bin/env node
// Compass Phase 1: live voting-record wiring + Who Reps Me handoff rule.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as sk from "../netlify/lib/compass-site-knowledge.mjs";
import * as p2 from "../netlify/lib/compass-site-knowledge-p2.mjs";
import * as inpage from "../netlify/lib/compass-inpage-actions.mjs";
import * as core from "../netlify/lib/stance-guide-agent-core.mjs";
import * as resolver from "../netlify/lib/compass-entity-resolver.mjs";
import { buildCompassMyRepsTurn } from "../netlify/lib/compass-page-nav.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.error("  ✗ " + name + (detail !== undefined ? " — " + JSON.stringify(detail) : "")); }
}

console.log("1. loadLiveVotingRecord wiring in /api/stance-guide-agent");
{
  const fn = read("netlify/functions/stance-guide-agent.mts");
  check("endpoint defines loadLiveVotingRecord", /async function loadLiveVotingRecord\(pid: string\)/.test(fn));
  check("endpoint passes loadLiveVotingRecord into handleAgentRequest", /loadLiveStances,\s*\n\s*loadLiveVotingRecord,/.test(fn));
  check("endpoint no longer runs its own ZIP rep lookup", !fn.includes("lookupZipReps") && !fn.includes("visitorLocation") && !fn.includes("visitor_location"));
  const c = read("netlify/lib/stance-guide-agent-core.mjs");
  check("core forwards loadLiveVotingRecord to site knowledge", (c.match(/loadLiveVotingRecord: deps/g) || []).length >= 1);
}

console.log("\n2. compass-site-knowledge.mjs aggregates per-vote live rows per issue");
const liveVotes = [
  // Yea on passage: advances cut_spending, opposes healthcare (yea_opposes mapping).
  { billNumber: "H.R. 1", congress: 119, chamber: "house", session: "1", rollNumber: 10, voteDate: "2026-01-01", question: "On Passage", position: "yea",
    issueKeys: ["cut_spending", "healthcare"], issueEffects: [{ issueKey: "cut_spending", supportMeaning: "yea_supports" }, { issueKey: "healthcare", supportMeaning: "yea_opposes" }], jurisdiction: "federal", route: "/vote/119/house/1/10" },
  // Nay on recommit keeps the bill alive → advances.
  { billNumber: "H.R. 1", congress: 119, chamber: "house", session: "1", rollNumber: 9, voteDate: "2026-01-01", question: "On Motion to Recommit", position: "nay",
    issueEffects: [{ issueKey: "cut_spending", supportMeaning: "yea_supports" }], jurisdiction: "federal", route: "/vote/119/house/1/9" },
  // Yea on motion to table kills the bill → against.
  { billNumber: "H.R. 2", congress: 119, chamber: "senate", session: "1", rollNumber: 11, voteDate: "2026-01-02", question: "On the Motion to Table", position: "yea",
    issueEffects: [{ issueKey: "cut_spending", supportMeaning: "yea_supports" }], jurisdiction: "federal", route: "/vote/119/senate/1/11" },
  // Yea on motion to commit → against.
  { billNumber: "S. 5", congress: 119, chamber: "house", session: "1", rollNumber: 13, voteDate: "2026-01-04", question: "On Motion to Commit", position: "yea",
    issueEffects: [{ issueKey: "border_security", supportMeaning: "yea_supports" }], jurisdiction: "federal", route: "/vote/119/house/1/13" },
  // Not voting → skipped.
  { billNumber: "H.R. 3", congress: 119, chamber: "house", session: "1", rollNumber: 12, voteDate: "2026-01-03", question: "On Passage", position: "not_voting",
    issueEffects: [{ issueKey: "cut_spending", supportMeaning: "yea_supports" }], jurisdiction: "federal", route: "/vote/119/house/1/12" },
  // Duplicate of roll 10 → counted once.
  { billNumber: "H.R. 1", congress: 119, chamber: "house", session: "1", rollNumber: 10, voteDate: "2026-01-01", question: "On Passage", position: "yea",
    issueEffects: [{ issueKey: "cut_spending", supportMeaning: "yea_supports" }, { issueKey: "healthcare", supportMeaning: "yea_opposes" }], jurisdiction: "federal", route: "/vote/119/house/1/10" },
  // State row with only issueKeys → defaults to yea_supports.
  { billNumber: "HB 10", chamber: "house", session: "2026GS", rollNumber: 3, voteDate: "2026-02-01", question: "Third Reading", position: "nay",
    issueKeys: ["social_security"], issueEffects: [], jurisdiction: "state", route: null },
];
{
  const agg = sk.aggregateLiveVotingRecordRows(liveVotes);
  const by = Object.fromEntries(agg.map((r) => [r.issueKey, r]));
  check("cut_spending = 2 advanced / 1 against (passage yea, recommit nay, table yea)", by.cut_spending && by.cut_spending.advanced === 2 && by.cut_spending.against === 1, agg);
  check("healthcare yea_opposes flips: passage yea = 1 against", by.healthcare && by.healthcare.advanced === 0 && by.healthcare.against === 1, agg);
  check("motion to commit yea = against", by.border_security && by.border_security.advanced === 0 && by.border_security.against === 1, agg);
  check("state row issueKeys default yea_supports: nay = against", by.social_security && by.social_security.advanced === 0 && by.social_security.against === 1, agg);
  const pre = sk.aggregateLiveVotingRecordRows([{ issueKey: "guns", advanced: 3, against: 1 }]);
  check("pre-aggregated rows pass through unchanged", pre.length === 1 && pre[0].advanced === 3 && pre[0].against === 1, pre);

  const wvaLive = await sk.lookupPoliticianWvaSummary("massie", { personRecords: {}, loadLiveVotingRecord: async () => liveVotes });
  const cs = wvaLive.topics.find((t) => t.issueKey === "cut_spending") || wvaLive.formalRecordOnly.find((t) => t.issueKey === "cut_spending");
  check("lookupPoliticianWvaSummary uses aggregated live per-vote rows", !!cs && cs.advanced === 2 && cs.against === 1, wvaLive);
  const wvaAgg = await sk.lookupPoliticianWvaSummary("massie", {
    loadLiveVotingRecord: async () => [{ issueKey: "social_security", advanced: 4, against: 0 }],
  });
  const ss = wvaAgg.topics.find((t) => t.issueKey === "social_security");
  check("lookupPoliticianWvaSummary still accepts pre-aggregated live rows", !!ss && ss.advanced === 4 && ss.against === 0, wvaAgg.topics);
  const wvaEmpty = await sk.lookupPoliticianWvaSummary("a_dane_anderson", { personRecords: {}, loadLiveVotingRecord: async () => [] });
  check("empty live record never fabricates a score", wvaEmpty.hasVerdict === false && wvaEmpty.overallScore === null);
}

console.log("\n3. compass-site-knowledge-p2.mjs dedupes live rows against saved static rows");
{
  const base = await p2.lookupVotingRecord("massie");
  const liveFed = [
    { billNumber: "H.Con.Res. 89", title: "dup", chamber: "house", congress: 119, session: "2", rollNumber: 282, voteDate: "2026-07-23", question: "On Agreeing to the Resolution", position: "yea", issueKeys: [], issueEffects: [], jurisdiction: "federal", route: "/vote/119/house/2/282", sourceUrl: null },
    { billNumber: "H.R. 9999", title: "live only", chamber: "house", congress: 119, session: "2", rollNumber: 999, voteDate: "2026-12-01", question: "On Passage", position: "nay", issueKeys: ["healthcare"], issueEffects: [], jurisdiction: "federal", route: "/vote/119/house/2/999", sourceUrl: null },
  ];
  const withLive = await p2.lookupVotingRecord("massie", { loadLiveVotingRecord: async () => liveFed });
  check("federal: static copy of a live roll call is not double-counted (+1 live-only vote)", withLive.totalVotesOnFile === base.totalVotesOnFile + 1, { base: base.totalVotesOnFile, live: withLive.totalVotesOnFile });
  const dupLive = await p2.lookupVotingRecord("massie", { loadLiveVotingRecord: async () => [...liveFed, ...liveFed] });
  check("federal: duplicate live rows listed once", dupLive.totalVotesOnFile === withLive.totalVotesOnFile, { a: withLive.totalVotesOnFile, b: dupLive.totalVotesOnFile });

  const ak = JSON.parse(read("db/ak-legislature-votes.json"));
  const rolls = ak.rolls.filter((r) => r.v && "bjorkman_ak" in r.v);
  const liveAk = rolls.slice(0, 5).map((r) => ({ billNumber: r.b, chamber: r.c === "S" ? "senate" : "house", session: r.s, rollNumber: null, voteDate: r.d, question: r.m, position: r.v.bjorkman_ak, issueKeys: [], issueEffects: [], jurisdiction: "state", state: "AK", route: null, sourceUrl: r.u }));
  const akBase = await p2.lookupVotingRecord("bjorkman_ak");
  const akLive = await p2.lookupVotingRecord("bjorkman_ak", { loadLiveVotingRecord: async () => liveAk });
  check("state: static copies of live state votes are not double-counted", akLive.totalVotesOnFile === akBase.totalVotesOnFile, { base: akBase.totalVotesOnFile, live: akLive.totalVotesOnFile });
  const akDup = await p2.lookupVotingRecord("bjorkman_ak", { loadLiveVotingRecord: async () => [...liveAk, ...liveAk] });
  check("state: duplicate live rows listed once", akDup.totalVotesOnFile === akBase.totalVotesOnFile, { base: akBase.totalVotesOnFile, dup: akDup.totalVotesOnFile });
  const akNew = await p2.lookupVotingRecord("bjorkman_ak", { loadLiveVotingRecord: async () => [{ billNumber: "SB 999", chamber: "senate", session: "34th", voteDate: "2026-12-02", question: "Final Passage", position: "yea", issueKeys: [], issueEffects: [], jurisdiction: "state", route: null, sourceUrl: "https://example.test/new" }] });
  check("state: a live-only vote is added", akNew.totalVotesOnFile === akBase.totalVotesOnFile + 1, { base: akBase.totalVotesOnFile, live: akNew.totalVotesOnFile });
}

console.log("\n4. Who Reps Me handoff rule");
{
  const prompt = core.buildThinkingSystemPrompt(["healthcare"]);
  check("prompt never tells Compass to ask for a 5-digit ZIP", !/ask for (their|your|a) 5-digit ZIP/i.test(prompt));
  check("prompt: never ask the visitor for a ZIP code", /never asks the visitor for a ZIP code/.test(prompt));
  check("prompt: take reps questions straight to Who Reps Me (/find, #pdx-map-search-input)", /take them straight to Who Reps Me \(\/find\)/.test(prompt) && prompt.includes("#pdx-map-search-input"));
  check("prompt: ZIP-only gets split-district + full street address note", /ZIP can span more than one district, so a full street address gives their exact federal and state reps/.test(prompt));

  const reps = buildCompassMyRepsTurn("who are my reps?");
  const repsRoute = reps && reps.stage_directions && reps.stage_directions.navigate && reps.stage_directions.navigate.route;
  check("'who are my reps?' goes straight to /find", repsRoute === "/find", reps && reps.stage_directions);
  check("'who are my reps?' reply does not ask for a ZIP in chat", reps && !/what('s| is) your (zip|zip code)|tell me your zip/i.test(reps.reply), reps && reps.reply);

  const bare = inpage.resolveCompassZipLookup("84041");
  check("bare ZIP 84041 routes to /find?zip=84041 with zip_lookup", bare && bare.stage_directions.navigate.route === "/find?zip=84041" && bare.stage_directions.action.value === "84041", bare);
  check("bare ZIP reply notes split ZIPs + full street address", bare && /span more than one district/.test(bare.reply) && /full street address/.test(bare.reply), bare && bare.reply);

  const zipAsk = resolver.resolveCompassEntityNavigation("who are my reps in 84095?");
  check("'who are my reps in 84095?' hands ZIP to Who Reps Me with split-district note", zipAsk && zipAsk.stage_directions.navigate.route === "/find?zip=84095" && /full street address/.test(zipAsk.reply), zipAsk);

  const addr = resolver.resolveCompassEntityNavigation("my address is 123 Main St, Layton UT 84041");
  const aAct = addr && addr.stage_directions && addr.stage_directions.action;
  check("full street address handed off to /find", addr && addr.stage_directions.navigate.route === "/find" && aAct && aAct.id === "zip_lookup" && aAct.value === "123 Main St, Layton UT 84041", addr && addr.stage_directions);

  const bad = inpage.resolveCompassZipLookup("check zip 8410");
  check("invalid ZIP reply does not ask for a 5-digit ZIP", bad && !/5-digit ZIP/i.test(bad.reply) && /Who Reps Me/.test(bad.reply) && /full street address/.test(bad.reply), bad && bad.reply);
  check("invalid ZIP reply opens Who Reps Me (/find)", bad && bad.stage_directions && bad.stage_directions.navigate.route === "/find", bad && bad.stage_directions);

  check("zip_lookup action accepts a street address", JSON.stringify(inpage.validateCompassInpageAction({ id: "zip_lookup", value: "123 Main St, Layton UT 84041" })) === JSON.stringify({ id: "zip_lookup", page: "/find", value: "123 Main St, Layton UT 84041" }));
  check("zip_lookup action still accepts a 5-digit ZIP", !!inpage.validateCompassInpageAction({ id: "zip_lookup", value: "84095" }));
  for (const v of ["<script>alert(1)</script>", "javascript:alert(1)", "https://evil.com/x", "8409a", "8409"]) {
    check("zip_lookup action refuses " + JSON.stringify(v), inpage.validateCompassInpageAction({ id: "zip_lookup", value: v }) === null);
  }
  const parsed = core.parseModelTurnOutput(JSON.stringify({ reply: "Opening Who Reps Me.", stage_directions: { navigate: { route: "/find" }, action: { id: "zip_lookup", value: "456 Oak Avenue, Ogden" } } }), "x", new Set());
  check("model turn keeps an address zip_lookup action", parsed && parsed.stage_directions && parsed.stage_directions.action && parsed.stage_directions.action.value === "456 Oak Avenue, Ogden", parsed && parsed.stage_directions);

  const ov = read("compass-overlay.js");
  check("overlay zip_lookup accepts a street address", ov.includes("!isCompassStreetAddress(v)"));
  check("overlay sends address handoff to /find via sessionStorage (not ?zip=)", ov.includes("/^\\d{5}$/.test(a.value) ? '/find?zip=' + a.value : '/find'") && ov.includes("writeCompassActionHandoff(a)"));
}

console.log("\nSUMMARY: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
