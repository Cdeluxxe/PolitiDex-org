#!/usr/bin/env node
// test-compass-stress-fixes.mjs — regression tests for the Dec 29 Compass stress-test fixes.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as resolver from "../netlify/lib/compass-entity-resolver.mjs";
import * as sk from "../netlify/lib/compass-site-knowledge.mjs";
import * as p2 from "../netlify/lib/compass-site-knowledge-p2.mjs";
import * as inpage from "../netlify/lib/compass-inpage-actions.mjs";
import * as sunlight from "../netlify/lib/compass-sunlight-solutions.mjs";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
let failed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log("  PASS " + name);
  } catch (err) {
    failed++;
    console.log("  FAIL " + name + "\n    " + (err && err.stack ? err.stack.split("\n").slice(0, 3).join("\n    ") : err));
  }
}
const nav = (t) => resolver.resolveCompassEntityNavigation(t);
const route = (t) => nav(t)?.stage_directions?.navigate?.route || null;

console.log("Compare on a topic");
await test("compare Trump and Massie on guns opens the two-person comparison and mentions guns", () => {
  const t = nav("compare Trump and Massie on guns");
  assert.equal(route("compare Trump and Massie on guns"), "/tracker?compare=trump,massie");
  assert.match(t.reply, /guns/i);
});
await test("Compare Schumer and Rubio on immigration keeps both people", () => {
  assert.equal(route("Compare Schumer and Rubio on immigration"), "/tracker?compare=schumer,rubio");
});

console.log("Name matching");
await test("take me to JD Vance opens J.D. Vance", () => {
  assert.equal(route("take me to JD Vance"), "/p/vance");
});
await test("sleepy joe resolves to Joe Biden", async () => {
  const r = await handleAgentRequest({ mode: "turn", message: "did sleepy joe keep his promises" }, { frictionLogging: false, callThinkingModel: async () => "x" });
  assert.match(JSON.stringify(r.stage_directions || {}), /biden/);
});
await test("Utah representative Candice Pierucci opens her voting record", () => {
  assert.equal(route("Show me the voting record of Utah representative Candice Pierucci"), "/p/candice_pierucci#voting-record");
});

console.log("Flips and score method");
await test("Did Trump change his stance on Bitcoin? lists the Bitcoin flip", async () => {
  const r = await sk.resolveCompassSiteKnowledge("Did Trump change his stance on Bitcoin?");
  assert.equal(r.matched, true);
  assert.equal(r.politician?.id, "trump");
  assert.match(r.promptBlock, /Stance flips on file/);
  assert.match(r.promptBlock, /bitcoin_crypto_support/);
  assert.doesNotMatch(r.promptBlock, /NOT YET PROFILED/);
});
await test("Has Massie flipped on anything? is grounded in Massie, not a gap about a phrase", async () => {
  const r = await sk.resolveCompassSiteKnowledge("Has Massie flipped on anything?");
  assert.equal(r.politician?.id, "massie");
  assert.match(r.promptBlock, /Stance flips on file/);
});
for (const q of ["What does Mostly backs it up mean?", "How does PolitiDex calculate the Word vs Action score?"]) {
  await test(q + " gets the scoring method and five-tier ladder", async () => {
    const r = await sk.resolveCompassSiteKnowledge(q);
    assert.match(r.promptBlock, /Five-tier ladder/);
    assert.match(r.promptBlock, /actual match percentage/);
    assert.match(r.promptBlock, /Bills Signed or Vetoed/);
  });
}
await test("Trump's score is quoted on the default Bills Signed or Vetoed lens", async () => {
  const scores = JSON.parse(fs.readFileSync(path.join(ROOT, "db", "compass-wva-scores.json"), "utf8"));
  const r = await sk.resolveCompassSiteKnowledge("What is Trump's Word vs Action score?");
  assert.match(r.promptBlock, /default lens "Bills Signed or Vetoed"/);
  assert.ok(r.promptBlock.includes(scores.people.trump.lenses.bundled[0] + "%"));
});

console.log("Vote filtering");
await test("Massie on the Epstein files bill returns only H.R. 4405", async () => {
  const r = await p2.resolveCompassSiteKnowledgeP2("How did Massie vote on the Epstein files bill?");
  assert.equal(r.matched, true);
  assert.match(r.promptBlock, /Verified floor votes on Epstein Files Transparency Act \(1 matched/);
  assert.match(r.promptBlock, /H\.R\. 4405/);
  assert.doesNotMatch(r.promptBlock, /H\.Con\.Res\. 89/);
});
await test("Massie and the debt ceiling returns H.R. 3746 and his score", async () => {
  const r = await p2.resolveCompassSiteKnowledgeP2("My friend says Massie voted for the debt ceiling, is that true?");
  assert.equal(r.matched, true);
  assert.match(r.promptBlock, /H\.R\. 3746/);
  assert.match(r.promptBlock, /Word vs Action on the site's saved record/);
});

console.log("ZIP validation");
await test("00000 is rejected offline by its prefix", () => {
  const t = inpage.resolveCompassZipLookup("00000");
  assert.equal(t?.entity_jump?.status, "invalid");
  assert.equal(inpage.isKnownZipPrefix("00000"), false);
});
await test("a real ZIP still goes to Who Reps Me", () => {
  assert.equal(inpage.resolveCompassZipLookup("84041")?.stage_directions?.navigate?.route, "/find?zip=84041");
});
await test("zippopotam 404 means not found; a timeout lets the ZIP through", async () => {
  assert.equal(await inpage.verifyCompassZipExists("99999", { fetch: async () => ({ status: 404, ok: false }) }), "not_found");
  assert.equal(await inpage.verifyCompassZipExists("84041", { fetch: async () => ({ status: 200, ok: true }) }), "found");
  const slow = (url, init) => new Promise((_, rej) => init.signal.addEventListener("abort", () => rej(new Error("aborted"))));
  const t0 = Date.now();
  assert.equal(await inpage.verifyCompassZipExists("84041", { fetch: slow, timeoutMs: 100 }), "unknown");
  assert.ok(Date.now() - t0 < 1500);
  assert.equal(await inpage.verifyCompassZipExists("84041", { fetch: async () => { throw new Error("network"); } }), "unknown");
});
await test("the agent turns a 404 ZIP into a not-found reply", async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ status: 404, ok: false });
  try {
    const r = await handleAgentRequest({ mode: "turn", message: "99999" }, { frictionLogging: false, callThinkingModel: async () => "x" });
    assert.match(r.reply, /wasn't found/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

console.log("Sunlight only for issues with their own ledger");
await test("drug prices and health care costs still get the ledger", () => {
  assert.ok(sunlight.buildSunlightSolutionReply("How do we fix drug prices?"));
  assert.ok(sunlight.buildSunlightSolutionReply("How do we fix health care costs?"));
});
await test("housing, wars and immigration get no Sunlight pitch", () => {
  assert.equal(sunlight.buildSunlightSolutionReply("How can we fix housing affordability?"), null);
  assert.equal(sunlight.buildSunlightSolutionReply("How do we stop forever wars?"), null);
  assert.equal(sunlight.buildSunlightSolutionReply("How do we fix immigration?"), null);
});
await test("asking about Sunlight directly still answers", () => {
  assert.ok(sunlight.buildSunlightSolutionReply("What's the Sunlight solution for immigration?"));
});

console.log("Branch fallback instead of a false gap");
await test("Did Rubio flip on immigration? uses his immigration-branch cards", async () => {
  const r = await sk.resolveCompassSiteKnowledge("Did Rubio flip on immigration?");
  assert.equal(r.politician?.id, "rubio");
  assert.equal(r.gap, null);
  assert.doesNotMatch(r.promptBlock, /HONEST GAP DISCLOSURE/);
  assert.match(r.promptBlock, /border_security/);
  assert.match(r.promptBlock, /Stance flips on file: none recorded/);
});
await test("Kennedy on healthcare uses his healthcare-branch cards", async () => {
  const r = await sk.resolveCompassSiteKnowledge("What has Representative Mike Kennedy said about healthcare?");
  assert.equal(r.gap, null);
  assert.match(r.promptBlock, /healthcare_costs/);
});

console.log("State legislator list");
await test("Show me California state legislators opens the tracker filtered by office and state", () => {
  const t = nav("Show me California state legislators");
  assert.equal(t?.stage_directions?.navigate?.route, "/tracker?office=state_leg&state=CA");
  assert.deepEqual(t.stage_directions.action, { id: "tracker_office", page: "/tracker", value: "state", state: "California" });
});
await test("the combined action validates, and bad states are refused", () => {
  assert.deepEqual(inpage.validateCompassInpageAction({ id: "tracker_office", value: "state_leg", state: "CA" }), { id: "tracker_office", page: "/tracker", value: "state", state: "California" });
  assert.equal(inpage.validateCompassInpageAction({ id: "tracker_office", value: "state", state: "Atlantis" }), null);
  assert.equal(inpage.validateCompassInpageAction({ id: "tracker_party", value: "R", state: "CA" }), null);
  assert.equal(inpage.verifyCompassInpageRoute("/tracker?office=state_leg&state=CA"), "/tracker?office=state_leg&state=CA");
});
await test("my state legislators still goes to Who Reps Me", async () => {
  const r = await handleAgentRequest({ mode: "turn", message: "Who are my state legislators in Utah?" }, { frictionLogging: false, callThinkingModel: async () => "x" });
  assert.equal(r.stage_directions?.navigate?.route, "/find");
});
await test("the overlay applies both tracker filters", () => {
  const js = fs.readFileSync(path.join(ROOT, "compass-overlay.js"), "utf8");
  assert.match(js, /compassTrackerFiltersFromUrl/);
  assert.match(js, /'zip', 'page', 'state', 'status'\]/);
  assert.match(js, /a\.id === 'tracker_office' && a\.state/);
});

console.log("Friction log write is awaited");
await test("handleAgentRequest waits for the friction write before returning", async () => {
  let written = false;
  const store = {
    get: async () => null,
    setJSON: async () => {
      await new Promise((r) => setTimeout(r, 150));
      written = true;
    },
    list: async () => ({ blobs: [] }),
  };
  await handleAgentRequest({ mode: "turn", message: "S. 9999" }, { frictionGapStore: store, demandGapStore: store, callThinkingModel: async () => "x" });
  assert.equal(written, true, "friction write had not finished when the reply returned");
});

console.log("\nCompass stress fixes: " + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
