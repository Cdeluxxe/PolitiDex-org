#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Compass Mission 4 — Live Site-Knowledge Part 2 Test Suite
// ─────────────────────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  getIngestedStates,
  lookupVotingRecord,
  lookupCompassRollCall,
  enrichVoteNavigationTurn,
  lookupBillRecord,
  lookupSunlightLedger,
  lookupCampaignFunding,
  lookupElectionBallot,
  lookupDistrictVoiceStatus,
  resolveCompassSiteKnowledgeP2,
} from "../netlify/lib/compass-site-knowledge-p2.mjs";
import { resolveCompassSiteKnowledge } from "../netlify/lib/compass-site-knowledge.mjs";
import { resolveCompassVoteNavigation } from "../netlify/lib/compass-route-gaps.mjs";
import { createMemoryGapStore, listDemandGaps } from "../netlify/lib/compass-demand-gaps.mjs";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log("  ✓ " + name);
}

console.log("Compass Mission 4 — Live Site-Knowledge Part 2 tests");

// 1. Federal & State Voting Records Lookup + Honest Gap Disclosure
await test("1a. Federal voting record lookup returns real roll calls (Bernie Sanders on H.R. 1)", async () => {
  const vr = await lookupVotingRecord("bernie_sanders", { billNumber: "H.R. 1" });
  assert.equal(vr.found, true);
  assert.equal(vr.politician.id, "sanders");
  assert.ok(vr.votes.length >= 1, "expected at least 1 H.R. 1 vote");
  const v = vr.votes[0];
  assert.equal(v.billNumber, "H.R. 1");
  assert.equal(v.route, "/vote/119/senate/1/372");
  assert.ok(v.totals && v.totals.yea === 50 && v.totals.nay === 50);
  assert.ok(["Yea", "Nay", "Present", "Not Voting"].includes(v.position));
  assert.equal(vr.gap, null);
});

await test("1b. State voting record lookup returns real Kentucky Act roll call (Robert Stivers on HB 4)", async () => {
  const states = getIngestedStates();
  assert.ok(states.length >= 42, "expected >=42 ingested states, got " + states.length);
  assert.ok(states.includes("ky"), "expected ky in ingested states");
  assert.ok(states.includes("ut"), "expected ut in ingested states");

  const vr = await lookupVotingRecord("robert_stivers", { billNumber: "HB 4" });
  assert.equal(vr.found, true);
  assert.equal(vr.jurisdiction, "state");
  assert.equal(vr.votes[0].billNumber, "HB 4");
  assert.equal(vr.votes[0].position, "Yea");
  assert.equal(vr.votes[0].totals.yea, 32);
  assert.equal(vr.votes[0].totals.nay, 6);
  assert.ok(vr.votes[0].outcome.includes("2025 Acts Chapter 120"));
  assert.equal(vr.politician.recordRoute, "/p/robert_stivers#record");
});

await test("1c. Honest gap disclosure + zero-PII missing_voting_record gap for uningested state / missing bill vote", async () => {
  // All 50 states may be present in the committed data, so build a fixture
  // repository that still lacks Massachusetts.
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "compass-missing-state-"));
  fs.mkdirSync(path.join(fixtureRoot, "db"));
  fs.writeFileSync(path.join(fixtureRoot, "db", "ut-legislature-votes.json"), "{}");
  let res;
  try {
    res = await resolveCompassSiteKnowledgeP2("Show me the Massachusetts voting record", { repoRoot: fixtureRoot });
  } finally {
    fs.rmSync(fixtureRoot, { recursive: true, force: true });
  }
  assert.equal(res.matched, true);
  assert.equal(res.intent, "voting_record_lookup");
  assert.equal(res.votingRecord.found, false);
  assert.ok(res.disclosure && res.disclosure.includes("Massachusetts"));
  assert.ok(res.gap && res.gap.kind === "missing_voting_record");
  assert.equal(res.gap.query_category, "voting_record_lookup");

  const missBill = await lookupVotingRecord("bernie_sanders", { billNumber: "H.R. 99999" });
  assert.equal(missBill.found, false);
  assert.ok(missBill.disclosure && missBill.disclosure.includes("H.R. 99999"));
  assert.equal(missBill.gap.kind, "missing_voting_record");
});

// 2. Bill Timelines, Roll Calls & #1899 /vote/... Confirmation Enrichment
await test("2a. Federal bill lookup returns title, timeline, roll calls, canonical issues & route (H.R. 6644)", async () => {
  const br = await lookupBillRecord("What happened with H.R. 6644?");
  assert.equal(br.found, true);
  assert.equal(br.bill.billNumber, "H.R. 6644");
  assert.ok(br.bill.title.includes("ROAD to Housing"));
  assert.ok(br.bill.timeline.length >= 1);
  assert.ok(br.bill.timeline.some((s) => s.tally && s.tally.yea === 358 && s.tally.nay === 32), "expected 358-32 House vote in H.R. 6644 timeline");
  assert.ok(br.bill.voteRoutes.includes("/vote/119/house/2/224"));
});

await test("2b. State bill lookup returns Kentucky HB 4 timeline, Act chapter & canonical issue tags", async () => {
  const br = await lookupBillRecord("Tell me about Kentucky HB 4");
  assert.equal(br.found, true);
  assert.equal(br.bill.jurisdiction, "state");
  assert.equal(br.bill.state, "Kentucky");
  assert.equal(br.bill.billNumber, "HB 4");
  assert.ok(br.bill.outcome.includes("2025 Acts Chapter 120"));
  assert.ok(br.bill.timeline.length >= 2, "expected both chambers in KY HB 4 timeline");
});

await test("2c. #1899 enhancement: /vote/... jump enriches confirmation with real bill title & tally, falls back cleanly when absent", async () => {
  const rc = await lookupCompassRollCall(119, "senate", 1, 372);
  assert.ok(rc && rc.billNumber === "H.R. 1");

  const baseTurn = resolveCompassVoteNavigation("open /vote/119/senate/1/372");
  assert.ok(baseTurn && baseTurn.entity_jump.kind === "vote");
  const enriched = await enrichVoteNavigationTurn(baseTurn);
  assert.ok(enriched.reply.includes("H.R. 1"), "expected H.R. 1 in enriched reply: " + enriched.reply);
  assert.ok(enriched.reply.includes("50–50"), "expected 50–50 tally in enriched reply: " + enriched.reply);
  assert.equal(enriched.entity_jump.bill_number, "H.R. 1");

  const missTurn = resolveCompassVoteNavigation("open /vote/119/senate/1/1999");
  const unchanged = await enrichVoteNavigationTurn(missTurn);
  assert.equal(unchanged.reply, missTurn.reply, "missing roll call must fall back to plain confirmation");
});

// 3. Sunlight Ledgers & Campaign Funding Lookup
await test("3a. Sunlight Pharma, Healthcare, Concrete & Hub ledgers return verified figures and routes", async () => {
  const pharma = lookupSunlightLedger("Show Eli Lilly in the Sunlight pharma ledger");
  assert.equal(pharma.found, true);
  assert.equal(pharma.ledger, "pharma");
  assert.equal(pharma.route, "/sunlight-pharma");
  assert.ok(pharma.facts.some((f) => f.includes("Eli Lilly")));
  assert.ok(pharma.facts.some((f) => f.includes("CMS Open Payments")));

  const health = lookupSunlightLedger("Utah hospital price posting compliance in Sunlight healthcare ledger");
  assert.equal(health.found, true);
  assert.equal(health.ledger, "healthcare");
  assert.equal(health.route, "/sunlight-healthcare");
  assert.ok(health.facts.some((f) => f.includes("Utah hospitals tracked:")));

  const concrete = lookupSunlightLedger("UDOT highway projects in Sunlight concrete ledger");
  assert.equal(concrete.found, true);
  assert.equal(concrete.ledger, "concrete");
  assert.equal(concrete.route, "/sunlight-concrete");
  assert.ok(concrete.facts.some((f) => f.includes("UDOT highway projects tracked:")));
});

await test("3b. Campaign funding lookup returns verified ftm-data.js filings and honest disclosure when absent", async () => {
  const cox = lookupCampaignFunding("spencer_cox");
  assert.equal(cox.found, true);
  assert.ok(cox.politician.moneyRoute === "/p/cox#money" || cox.politician.moneyRoute === "/p/spencer_cox#money");
  assert.ok(cox.funding.totalRaised > 0);
  assert.ok(cox.funding.topDonors.length >= 1);

  const res = await resolveCompassSiteKnowledge("Who funds Spencer Cox?");
  assert.equal(res.matched, true);
  assert.equal(res.intent, "campaign_funding_lookup");
  assert.ok(res.promptBlock.includes("#money"));
});

// 4. Elections & Ballot Race Lookup
await test("4. Elections & ballot lookup returns Nov 3 2026 races, dedicated /ballot/<st> routes & candidates", async () => {
  const az = lookupElectionBallot("Show me the 2026 Arizona ballot races");
  assert.equal(az.found, true);
  assert.equal(az.electionDate, "2026-11-03");
  assert.equal(az.route, "/ballot/az");
  assert.equal(az.hasDedicatedStateBallot, true);

  const nat = lookupElectionBallot("What are the upcoming 2026 election races?");
  assert.equal(nat.found, true);
  assert.equal(nat.route, "/ballot");
  assert.ok(nat.facts.some((f) => f.includes("November 3, 2026")));
});

// 5. District Voice Status Lookup
await test("5. District Voice status lookup accurately distinguishes live ut-hd-68 vs non-live tx-cd-21", async () => {
  const live = lookupDistrictVoiceStatus("Is District Voice live for ut-hd-68?");
  assert.equal(live.found, true);
  assert.equal(live.isLiveVoice, true);
  assert.equal(live.route, "/d/ut-statehouse-68");

  const notLive = lookupDistrictVoiceStatus("Is District Voice live in tx-cd-21?");
  assert.equal(notLive.found, true);
  assert.equal(notLive.isLiveVoice, false);
  assert.equal(notLive.hasDistrictBoard, true);
  assert.equal(notLive.route, "/district/tx-cd-21");
  assert.ok(notLive.facts[0].includes("NOT live"));
});

// 6. End-to-End handleAgentRequest integration + Zero-PII gap logging + live stances wiring
await test("6a. handleAgentRequest injects P2 promptBlock, returns metadata & logs zero-PII missing_voting_record", async () => {
  const store = createMemoryGapStore();
  let capturedSystemPrompt = "";
  // Simulate a missing state only for this integration test, without changing
  // any committed data.
  const originalReaddir = fs.readdirSync;
  const dbDir = path.join(ROOT, "db");
  getIngestedStates({ repoRoot: path.join(ROOT, "scripts") });
  fs.readdirSync = function (dir, ...args) {
    const files = originalReaddir.call(fs, dir, ...args);
    if (path.resolve(String(dir)) === dbDir) return files.filter((f) => f !== "ma-legislature-votes.json");
    return files;
  };
  let res;
  try {
  res = await handleAgentRequest(
      { message: "Show me the Massachusetts voting record", mode: "text" },
      {
        issueKeys: ["guns", "healthcare"],
        demandGapStore: store,
        callThinkingModel: async ({ systemPrompt }) => {
          capturedSystemPrompt = systemPrompt;
          return JSON.stringify({
            reply: "PolitiDex has not ingested Massachusetts's state legislative voting record yet.",
            actions: [],
          });
        },
      }
    );
  } finally {
    fs.readdirSync = originalReaddir;
    getIngestedStates({ repoRoot: path.join(ROOT, "scripts") });
    getIngestedStates();
  }
  assert.equal(res.mode, "frontier");
  assert.ok(capturedSystemPrompt.includes("LIVE POLITIDEX SITE KNOWLEDGE — PART 2"));
  assert.equal(res.site_knowledge.intent, "voting_record_lookup");
  assert.equal(res.site_knowledge.voting_record_found, false);
  assert.equal(res.site_knowledge.gap_kind, "missing_voting_record");

  await new Promise((r) => setTimeout(r, 20));
  const gapsRes = await listDemandGaps({ store });
  const gapItems = Array.isArray(gapsRes) ? gapsRes : (gapsRes.items || gapsRes.gaps || []);
  assert.equal(gapItems.length, 1);
  assert.equal(gapItems[0].kind, "missing_voting_record");
  assert.equal(gapItems[0].ip, undefined);
  assert.equal(gapItems[0].rawMessage, undefined);
});

await test("6b. handleAgentRequest enriches spoken /vote/... navigation jump with real bill title & tally", async () => {
  const res = await handleAgentRequest(
    {
      mode: "voice",
      audioBase64: "AAAA",
      mimeType: "audio/webm",
    },
    {
      issueKeys: ["guns"],
      callVoiceModel: async () => ({ transcript: "open 119th Congress Senate roll call 372" }),
      callThinkingModel: async () => { throw new Error("should not call thinking model on deterministic vote jump"); },
    }
  );
  assert.equal(res.entity_jump.kind, "vote");
  assert.equal(res.entity_jump.route, "/vote/119/senate/1/372");
  assert.equal(res.entity_jump.bill_number, "H.R. 1");
  assert.ok(res.reply.includes("H.R. 1") && res.reply.includes("50–50"), "unexpected reply: " + res.reply);
});

await test("6c. stance-guide-agent.mts wires optional loadLiveStances safely without breaking offline builds", async () => {
  const fnSrc = fs.readFileSync(path.join(ROOT, "netlify/functions/stance-guide-agent.mts"), "utf8");
  assert.ok(fnSrc.includes("loadLiveStances"), "expected loadLiveStances in stance-guide-agent.mts");
  assert.ok(fnSrc.includes("pdxStatedPositions"), "expected pdxStatedPositions in stance-guide-agent.mts");
  assert.ok(fnSrc.includes("NETLIFY_DATABASE_URL"), "expected DB env guard in loadLiveStances");
});

console.log("\nPASS: " + passed + "/" + passed + " Compass Mission 4 tests passed.");
