#!/usr/bin/env node
// test-pipeline-two-intake.mjs — intake auth fails closed, dry runs never write,
// and Pipeline Two rows are served and held by the promotion sync.
import assert from "node:assert/strict";
import fs from "node:fs";

let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log("  ✓", name); } catch (e) { fail++; console.error("  ✗", name, "\n    ", e.message); } };

// The function imports db/index.js (TypeScript), so bundle it the way Netlify does.
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
const bundle = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "p2-intake-")), "intake.mjs");
await build({ entryPoints: [new URL("../netlify/functions/pipeline-two-intake.mts", import.meta.url).pathname], bundle: true, platform: "node", format: "esm", outfile: bundle, logLevel: "silent", banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" } });
const mod = await import(pathToFileURL(bundle).href).catch((e) => ({ err: e }));
await t("intake function loads", () => assert.ok(!mod.err, mod.err?.message));
if (!mod.err) {
  const req = (auth) => new Request("https://x/api/pipeline-two/intake", { method: "POST", headers: auth ? { authorization: auth } : {} });
  await t("auth: unset token disables the endpoint (503)", () => assert.equal(mod.checkToken(req("Bearer anything"), {}).status, 503));
  await t("auth: wrong token is 401", () => assert.equal(mod.checkToken(req("Bearer wrong"), { PIPELINE_TWO_INTAKE_TOKEN: "right-token" }).status, 401));
  await t("auth: missing token is 401", () => assert.equal(mod.checkToken(req(null), { PIPELINE_TWO_INTAKE_TOKEN: "right-token" }).status, 401));
  await t("auth: correct token passes", () => assert.equal(mod.checkToken(req("Bearer right-token"), { PIPELINE_TWO_INTAKE_TOKEN: "right-token" }).ok, true));
  await t("handler: unset token answers 503 before reading the body", async () => {
    const before = process.env.PIPELINE_TWO_INTAKE_TOKEN;
    delete process.env.PIPELINE_TWO_INTAKE_TOKEN;
    const res = await mod.default(req("Bearer x"));
    if (before !== undefined) process.env.PIPELINE_TWO_INTAKE_TOKEN = before;
    assert.equal(res.status, 503);
  });
}

const core = await import("../netlify/lib/pipeline-two-intake-core.mjs");
await t("dry run evaluates without a store and writes nothing", async () => {
  const quote = "We must protect small businesses from burdensome rules.";
  const body = { cards: [{ personId: "roger_williams", issueKey: "econ_smallbiz", polarity: "support", title: "Small Business Support", quote, url: "https://williams.house.gov/media/x", speakerCheck: "Williams" }] };
  let writes = 0;
  const store = { saveIntake: async () => { writes++; return { inserted: true }; }, publish: async () => { writes++; return { published: true }; } };
  const out = await core.runIntake(body, { dryRun: true, store, fetchImpl: async () => new Response(quote) });
  assert.equal(writes, 0);
  assert.equal(out.results.length, 1);
});
await t("live rows: same person, key and source already live is a duplicate", async () => {
  const quote = "We must protect small businesses from burdensome rules.";
  const url = "https://williams.house.gov/media/x";
  const body = { cards: [{ personId: "roger_williams", issueKey: "econ_smallbiz", polarity: "support", title: "Small Business Support", quote, url, speakerCheck: "Williams" }] };
  const existingRows = new Map([["roger_williams|econ_smallbiz", { sourceUrl: url, quote, stance: "support", status: "active" }]]);
  const out = await core.runIntake(body, { dryRun: true, existingRows, fetchImpl: async () => new Response(quote) });
  assert.equal(out.results[0].decision, "duplicate");
});

const sp = await import("../netlify/lib/stated-positions-core.mjs");
const p2 = { politicianId: "roger_williams", issueKey: "china_policy", stance: "support", text: "Roger Williams supports countering Chinese IP Theft.", sourceUrl: "https://www.govinfo.gov/content/pkg/CHRG-119hhrg66167/html/CHRG-119hhrg66167.htm", sourceLabel: "GovInfo hearing", confidence: 0.95, strength: "strong", status: "active", provenance: "pipeline", evidence: [], pipelineLabel: "pipeline_two", sourceLane: "govinfo_hearing", quote: "American innovation is increasingly targeted." };
await t("serving: a Pipeline Two row with its verified quote is served, summary unquoted, quote in sources", () => {
  const body = sp.cardsBody([p2], {}, { unbacked: new Set() });
  const c = body.cards.roger_williams?.[0];
  assert.ok(c, "not served");
  assert.equal(c.text, p2.text);
  assert.equal(c.sources[0].excerpt, p2.quote);
  assert.equal(c.pipelineLabel, "pipeline_two");
});
await t("serving: a Pipeline Two row without a quote is not served", () => {
  const body = sp.cardsBody([{ ...p2, quote: "" }], {}, { unbacked: new Set() });
  assert.equal(body.count, 0);
});
await t("serving: a Pipeline Two row contradicting a locked label is not served", () => {
  const body = sp.cardsBody([{ ...p2, politicianId: "boebert", issueKey: "voting_access", stance: "support" }], {}, { unbacked: new Set() });
  assert.equal(body.count, 0);
});
await t("sync: promotion recompute holds a Pipeline Two row instead of withdrawing it", () => {
  assert.equal(sp.heldRowReason(p2), "pipeline two");
  const plan = sp.planSync({}, [p2]);
  assert.deepEqual(plan.withdraw, []);
  assert.equal(plan.held.length, 1);
});
await t("sync: pipeline-one rows are still withdrawn as before", () => {
  const plan = sp.planSync({}, [{ ...p2, pipelineLabel: null, evidence: ["k"] }]);
  assert.deepEqual(plan.withdraw, ["china_policy"]);
});
await t("admin page loads the Pipeline Two module and mounts its section", () => {
  const html = fs.readFileSync(new URL("../admin.html", import.meta.url), "utf8");
  assert.match(html, /ADMIN_MODULES = \[[^\]]*'\/admin-pipeline-two\.js'/);
  assert.equal((html.match(/'pipeline-two'\]/g) || []).length, 2);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
