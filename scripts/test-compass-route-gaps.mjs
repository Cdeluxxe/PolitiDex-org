#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Compass Mission 1: Site-map & route gaps test suite
// Covers /terms, /privacy, /district/<slug>, /vote/:c/:ch/:s/:roll, /committee/:code
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import * as site from "../netlify/lib/compass-site-map.mjs";
import * as resolver from "../netlify/lib/compass-entity-resolver.mjs";
import * as core from "../netlify/lib/stance-guide-agent-core.mjs";
import { COMPASS_DISTRICT_SLUGS } from "../netlify/lib/compass-district-slugs.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) {
    passed++;
    console.log("  ✓ " + name);
  } else {
    failed++;
    console.error("  ✗ " + name + (detail ? " — " + detail : ""));
  }
}

function loadOverlay() {
  const src = fs.readFileSync(path.join(ROOT, "compass-overlay.js"), "utf8");
  const storage = new Map();
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    Date,
    Math,
    JSON,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Promise,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    sessionStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
    location: { href: "https://politidex.fyi/", origin: "https://politidex.fyi", pathname: "/", search: "", hash: "", assign: () => {} },
    navigator: { userAgent: "test" },
    document: {
      readyState: "loading",
      body: { appendChild: () => {}, classList: { add: () => {}, remove: () => {}, contains: () => false } },
      head: { appendChild: () => {} },
      documentElement: { classList: { add: () => {}, remove: () => {} } },
      querySelector: () => null,
      querySelectorAll: () => [],
      getElementById: () => null,
      createElement: () => ({
        style: {},
        classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
        setAttribute: () => {},
        appendChild: () => {},
        addEventListener: () => {},
      }),
      createTextNode: (t) => ({ nodeValue: t }),
      addEventListener: () => {},
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.runInNewContext(src, sandbox, { filename: "compass-overlay.js" });
  return sandbox.PDXCompassOverlay;
}

const O = loadOverlay();

console.log("1. /terms & /privacy site-map and natural phrasing");
check("COMPASS_SITE_MAP includes /terms", site.COMPASS_SITE_MAP.some((e) => e.route === "/terms"));
check("COMPASS_SITE_MAP includes /privacy", site.COMPASS_SITE_MAP.some((e) => e.route === "/privacy"));
check("overlay COMPASS_SITE_MAP matches backend", JSON.stringify(O.COMPASS_SITE_MAP.map((e) => [e.key, e.route, e.label])) === JSON.stringify(site.COMPASS_SITE_MAP.map((e) => [e.key, e.route, e.label])));
for (const [alias, expected] of [
  ["/terms", "/terms"],
  ["/terms.html", "/terms"],
  ["/terms-of-service", "/terms"],
  ["/terms-of-use", "/terms"],
  ["/tos", "/terms"],
  ["/privacy", "/privacy"],
  ["/privacy.html", "/privacy"],
  ["/privacy-policy", "/privacy"],
]) {
  check("backend resolves " + alias + " -> " + expected, site.resolveCompassSiteRoute(alias) === expected, String(site.resolveCompassSiteRoute(alias)));
  check("overlay resolves " + alias + " -> " + expected, O.resolveCompassSiteRoute(alias) === expected, String(O.resolveCompassSiteRoute(alias)));
  check("overlay safeCompassNavHref(" + alias + ") -> " + expected, O.safeCompassNavHref(alias) === expected, String(O.safeCompassNavHref(alias)));
}
for (const [phrase, expected] of [
  ["open terms of service", "/terms"],
  ["take me to the terms", "/terms"],
  ["open terms", "/terms"],
  ["show me the privacy policy", "/privacy"],
  ["go to privacy", "/privacy"],
]) {
  const clientHit = O.detectClientNavigationIntent(phrase);
  check("client intent \"" + phrase + "\" -> " + expected, clientHit && clientHit.route === expected, JSON.stringify(clientHit));
  const serverHit = resolver.resolveCompassEntityNavigation(phrase);
  check("server resolver \"" + phrase + "\" -> " + expected, serverHit?.stage_directions?.navigate?.route === expected, JSON.stringify(serverHit?.stage_directions));
}
check("question about privacy stays with Q&A", resolver.resolveCompassEntityNavigation("what is your privacy policy?") === null);

console.log("2. /district/<slug> resolver & registry verification");
check("district slug index has >2400 live slugs", COMPASS_DISTRICT_SLUGS.length >= 2400, String(COMPASS_DISTRICT_SLUGS.length));
for (const [phrase, expected] of [
  ["take me to Utah's 1st district", "/district/ut-cd-1"],
  ["open UT-02", "/district/ut-cd-2"],
  ["go to district TX-21", "/district/tx-cd-21"],
  ["show me California's 12th congressional district", "/district/ca-cd-12"],
  ["open Alaska's at-large district", "/district/ak-cd-1"],
  ["open Utah House District 16", "/district/ut-hd-16"],
  ["go to Utah Senate District 3", "/district/ut-sd-3"],
  ["open /district/ut-cd-1", "/district/ut-cd-1"],
  ["UT-01", "/district/ut-cd-1"],
]) {
  const res = resolver.resolveCompassEntityNavigation(phrase);
  check("district \"" + phrase + "\" -> " + expected, res?.stage_directions?.navigate?.route === expected, JSON.stringify(res?.stage_directions));
}
for (const bogus of [
  "open UT-99",
  "take me to Utah's 9th district",
  "open /district/ut-cd-99",
  "open /district/xx-cd-1",
]) {
  const res = resolver.resolveCompassEntityNavigation(bogus);
  check("refuses bogus district \"" + bogus + "\"", res && res.stage_directions === null && res.entity_jump?.status === "not_found", JSON.stringify(res));
}
check("verifyCompassDetailRoute accepts /district/ut-cd-1", resolver.verifyCompassDetailRoute("/district/ut-cd-1") === "/district/ut-cd-1");
check("verifyCompassDetailRoute normalizes /district/ut-house-1 -> /district/ut-cd-1", resolver.verifyCompassDetailRoute("/district/ut-house-1") === "/district/ut-cd-1");
check("verifyCompassDetailRoute normalizes /district/ut-01 -> /district/ut-cd-1", resolver.verifyCompassDetailRoute("/district/ut-01") === "/district/ut-cd-1");
check("verifyCompassDetailRoute rejects /district/ut-cd-99", resolver.verifyCompassDetailRoute("/district/ut-cd-99") === null);
check("verifyCompassDetailRoute rejects /district/bogus-slug", resolver.verifyCompassDetailRoute("/district/bogus-slug") === null);
check("district question stays with Q&A: who represents Utah's 1st district?", resolver.resolveCompassEntityNavigation("who represents Utah's 1st district?") === null);
check("district question stays with Q&A: how did UT-01 vote?", resolver.resolveCompassEntityNavigation("how did UT-01 vote?") === null);

console.log("3. /vote/:congress/:chamber/:session/:roll resolver & bounds");
for (const [phrase, expected] of [
  ["open 119th Congress Senate roll call 42", "/vote/119/senate/1/42"],
  ["take me to House vote 150 from session 1 of the 119th Congress", "/vote/119/house/1/150"],
  ["show me Senate roll call 12 from the 118th Congress session 2", "/vote/118/senate/2/12"],
  ["go to /vote/119/house/1/150", "/vote/119/house/1/150"],
]) {
  const res = resolver.resolveCompassEntityNavigation(phrase);
  check("vote \"" + phrase + "\" -> " + expected, res?.stage_directions?.navigate?.route === expected, JSON.stringify(res?.stage_directions));
}
for (const bad of [
  "open 999th Congress Senate roll call 1",
  "open 119th Congress House vote 10 session 5",
  "open 119th Congress House roll call 0",
  "open 119th Congress House roll call 99999",
  "open /vote/119/assembly/1/10",
  "open /vote/119/house/3/10",
]) {
  const res = resolver.resolveCompassEntityNavigation(bad);
  check("refuses invalid vote \"" + bad + "\"", res && res.stage_directions === null && res.entity_jump?.status === "not_found", JSON.stringify(res));
}
{
  const clarify = resolver.resolveCompassEntityNavigation("open roll call 42");
  check("clarifies incomplete roll call without guessing", clarify && clarify.stage_directions === null && clarify.entity_jump?.status === "ambiguous", JSON.stringify(clarify));
}
check("vote question stays with Q&A: how did Mike Lee vote on roll call 42?", resolver.resolveCompassEntityNavigation("how did Mike Lee vote on roll call 42?") === null);
check("verifyCompassDetailRoute accepts /vote/119/senate/1/42", resolver.verifyCompassDetailRoute("/vote/119/senate/1/42") === "/vote/119/senate/1/42");
check("verifyCompassDetailRoute rejects /vote/999/senate/1/42", resolver.verifyCompassDetailRoute("/vote/999/senate/1/42") === null);
check("verifyCompassDetailRoute rejects /vote/119/senate/3/42", resolver.verifyCompassDetailRoute("/vote/119/senate/3/42") === null);
check("verifyCompassDetailRoute rejects /vote/119/senate/1/0", resolver.verifyCompassDetailRoute("/vote/119/senate/1/0") === null);

console.log("4. /committee/:code resolver, disambiguation & registry verification");
for (const [phrase, expected] of [
  ["open the Senate Judiciary Committee", "/committee/SSJU00"],
  ["take me to House Ways and Means", "/committee/WM00"],
  ["open House Judiciary", "/committee/JU00"],
  ["go to Senate Finance Committee", "/committee/SSFI00"],
  ["open Senate HELP committee", "/committee/SSHR00"],
  ["open committee SSAS00", "/committee/SSAS00"],
  ["go to /committee/wm00", "/committee/WM00"],
]) {
  const res = resolver.resolveCompassEntityNavigation(phrase);
  check("committee \"" + phrase + "\" -> " + expected, res?.stage_directions?.navigate?.route === expected, JSON.stringify(res?.stage_directions));
}
for (const [phrase, expectedMatches] of [
  ["open the Judiciary Committee", ["/committee/JU00", "/committee/SSJU00"]],
  ["take me to Appropriations", ["/committee/AP00", "/committee/SSAP00"]],
  ["open Armed Services", ["/committee/AS00", "/committee/SSAS00"]],
]) {
  const res = resolver.resolveCompassEntityNavigation(phrase);
  const matches = res?.entity_jump?.matches || [];
  const hasAll = expectedMatches.every((m) => matches.includes(m));
  check("disambiguates \"" + phrase + "\" (" + expectedMatches.join(" vs ") + ")", res && res.stage_directions === null && res.entity_jump?.status === "ambiguous" && hasAll, JSON.stringify(res));
}
for (const bad of [
  "open committee ZZ99",
  "open the Senate Space Wizards Committee",
  "go to /committee/ZZ99",
]) {
  const res = resolver.resolveCompassEntityNavigation(bad);
  check("refuses unknown committee \"" + bad + "\"", res && res.stage_directions === null && res.entity_jump?.status === "not_found", JSON.stringify(res));
}
check("verifyCompassDetailRoute accepts /committee/SSJU00", resolver.verifyCompassDetailRoute("/committee/SSJU00") === "/committee/SSJU00");
check("verifyCompassDetailRoute rejects /committee/ZZ99", resolver.verifyCompassDetailRoute("/committee/ZZ99") === null);
check("committee question stays with Q&A: who is on the Senate Judiciary Committee?", resolver.resolveCompassEntityNavigation("who is on the Senate Judiciary Committee?") === null);

console.log("5. Overlay route safety & backend/client parity");
for (const [raw, expected] of [
  ["/terms", "/terms"],
  ["/privacy", "/privacy"],
  ["/district/ut-cd-1", "/district/ut-cd-1"],
  ["/district/UT-CD-2/", "/district/ut-cd-2"],
  ["/vote/119/senate/1/42", "/vote/119/senate/1/42"],
  ["/vote/119/HOUSE/1/150/", "/vote/119/house/1/150"],
  ["/committee/SSJU00", "/committee/SSJU00"],
  ["/committee/wm00", "/committee/WM00"],
]) {
  check("backend resolveCompassSiteRoute(\"" + raw + "\") -> \"" + expected + "\"", site.resolveCompassSiteRoute(raw) === expected, String(site.resolveCompassSiteRoute(raw)));
  check("overlay resolveCompassSiteRoute(\"" + raw + "\") -> \"" + expected + "\"", O.resolveCompassSiteRoute(raw) === expected, String(O.resolveCompassSiteRoute(raw)));
  check("overlay safeCompassNavHref(\"" + raw + "\") -> \"" + expected + "\"", O.safeCompassNavHref(raw) === expected, String(O.safeCompassNavHref(raw)));
}
for (const unsafe of [
  "//evil.com/terms",
  "https://evil.com/district/ut-cd-1",
  "javascript:alert(1)",
  "/district/../etc/passwd",
  "/district/ut-cd-1/extra",
  "/vote/999/senate/1/1",
  "/vote/119/senate/3/1",
  "/vote/119/senate/1/0",
  "/vote/119/assembly/1/1",
  "/committee/../../etc",
  "/committee/NOTACODE",
  "/committee/1234",
]) {
  check("backend rejects unsafe \"" + unsafe + "\"", site.resolveCompassSiteRoute(unsafe) === null, String(site.resolveCompassSiteRoute(unsafe)));
  check("overlay rejects unsafe \"" + unsafe + "\"", O.safeCompassNavHref(unsafe) === "", String(O.safeCompassNavHref(unsafe)));
}

console.log("6. System prompt & end-to-end handleAgentRequest");
const prompt = core.buildThinkingSystemPrompt(["healthcare"]);
check("prompt lists /terms", prompt.includes("- /terms — "));
check("prompt lists /privacy", prompt.includes("- /privacy — "));
check("prompt documents /district/<slug>", prompt.includes("/district/<slug>"));
check("prompt documents /vote/<congress>/<chamber>/<session>/<roll>", prompt.includes("/vote/<congress>/<chamber>/<session>/<roll>"));
check("prompt documents /committee/<code>", prompt.includes("/committee/<code>"));

let modelCalls = 0;
const fakeModel = async () => {
  modelCalls++;
  return JSON.stringify({ reply: "Fallback", stage_directions: null });
};
const turn1 = await core.handleAgentRequest({ message: "open the Senate Judiciary Committee" }, { issueKeys: ["healthcare"], callThinkingModel: fakeModel });
check("handleAgentRequest resolves Senate Judiciary with 0 model calls", modelCalls === 0 && turn1?.stage_directions?.navigate?.route === "/committee/SSJU00", JSON.stringify(turn1));

const turn2 = await core.handleAgentRequest({ message: "take me to Utah's 1st district" }, { issueKeys: ["healthcare"], callThinkingModel: fakeModel });
check("handleAgentRequest resolves Utah's 1st district with 0 model calls", modelCalls === 0 && turn2?.stage_directions?.navigate?.route === "/district/ut-cd-1", JSON.stringify(turn2));

const turn3 = await core.handleAgentRequest({ message: "open 119th Congress Senate roll call 42" }, { issueKeys: ["healthcare"], callThinkingModel: fakeModel });
check("handleAgentRequest resolves Senate roll call 42 with 0 model calls", modelCalls === 0 && turn3?.stage_directions?.navigate?.route === "/vote/119/senate/1/42", JSON.stringify(turn3));

const parsedBogus = core.parseModelTurnOutput(
  JSON.stringify({ reply: "Opening that district.", stage_directions: { navigate: { route: "/district/ut-cd-99", label: "UT-99" } } }),
  "test",
  new Set(["healthcare"])
);
check("parseModelTurnOutput strips bogus /district/ut-cd-99", parsedBogus && parsedBogus.stage_directions === null, JSON.stringify(parsedBogus));

const parsedBogusComm = core.parseModelTurnOutput(
  JSON.stringify({ reply: "Opening that committee.", stage_directions: { navigate: { route: "/committee/ZZ99", label: "Fake" } } }),
  "test",
  new Set(["healthcare"])
);
check("parseModelTurnOutput strips bogus /committee/ZZ99", parsedBogusComm && parsedBogusComm.stage_directions === null, JSON.stringify(parsedBogusComm));

const parsedValid = core.parseModelTurnOutput(
  JSON.stringify({ reply: "Opening UT-01.", stage_directions: { navigate: { route: "/district/ut-cd-1", label: "UT-01" } } }),
  "test",
  new Set(["healthcare"])
);
check("parseModelTurnOutput keeps verified /district/ut-cd-1", parsedValid?.stage_directions?.navigate?.route === "/district/ut-cd-1", JSON.stringify(parsedValid));

console.log("\nSUMMARY: " + passed + " passed, " + failed + " failed");
if (failed > 0) process.exit(1);
