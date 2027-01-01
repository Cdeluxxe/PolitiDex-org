#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { evaluateCard } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE, runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { selectSupporting, applySupportingEvidence, effectiveAdminRows } from "../netlify/lib/pipeline-two-supporting.mjs";
import { legacyCuratedConflicts } from "../netlify/lib/pipeline-two-conflicts.mjs";
import { buildCurated } from "./build-pipeline-two-curated.mjs";

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log("  ✓", name); }
  catch (e) { fail++; console.error("  ✗", name, "\n   ", e.stack); }
}
const url = "https://williams.house.gov/media/new-stance";
const quote = "We must protect small businesses from burdensome rules.";
const card = (o = {}) => ({
  personId: "roger_williams", issueKey: "econ_smallbiz", polarity: "support",
  title: "Small Business Support", quote, url, speakerCheck: "Williams", date: "2026-12-28",
  sourceLabel: "Official House page", ...o,
});
const live = (stance = "support") => new Map([["roger_williams|econ_smallbiz", {
  sourceUrl: "https://williams.house.gov/media/old", sourceLabel: "Old House page",
  status: "active", pipelineLabel: null, stance, text: "Earlier small business statement.", date: "2025-01-02",
}]]);
const ctx = (o = {}) => ({
  ...REFERENCE, curatedPairs: new Set(), existingRows: new Map(), intakeRows: new Map(),
  batchSeen: new Map(), sourceText: quote, sourceIsHtml: false, ...o,
});
const curated = (stance = "support") => ({
  curatedPairs: new Set(["roger_williams|econ_smallbiz"]),
  curatedDirections: new Map([["roger_williams|econ_smallbiz", stance]]),
  curatedEvidence: new Map([["roger_williams|econ_smallbiz", [{
    stance, quote: "Curated statement.", sourceUrl: "https://williams.house.gov/curated",
    sourceLabel: "Curated source", date: "2024-05-01",
  }]]]),
});

await t("curated card, same direction: attach as supporting evidence", () => {
  const r = evaluateCard(card(), ctx(curated()));
  assert.equal(r.decision, "attached", JSON.stringify(r.reasons));
  assert.equal(r.conflict, null);
});
await t("curated card, different direction: review and record both sides", () => {
  const r = evaluateCard(card(), ctx(curated("oppose")));
  assert.equal(r.decision, "review");
  assert.deepEqual(r.conflict.existing[0], {
    kind: "curated", personId: "roger_williams", stance: "oppose", quote: "Curated statement.",
    sourceUrl: "https://williams.house.gov/curated", sourceLabel: "Curated source", date: "2024-05-01",
  });
  assert.equal(r.conflict.incoming.quote, quote);
  assert.equal(r.conflict.incoming.sourceUrl, url);
  assert.equal(r.conflict.incoming.date, "2026-12-28");
});
await t("live pipeline card, same direction: attach", () => {
  assert.equal(evaluateCard(card(), ctx({ existingRows: live() })).decision, "attached");
});
await t("live pipeline card, mixed direction: review with conflict", () => {
  const r = evaluateCard(card(), ctx({ existingRows: live("mixed") }));
  assert.equal(r.decision, "review");
  assert.equal(r.conflict.existing[0].stance, "mixed");
  assert.equal(r.conflict.existing[0].quote, "Earlier small business statement.");
  assert.equal(r.conflict.existing[0].sourceUrl, "https://williams.house.gov/media/old");
  assert.equal(r.conflict.existing[0].date, "2025-01-02");
});
await t("agreeing quote with another failed gate stays in review", () => {
  const r = evaluateCard(card({ speakerCheck: "", title: "Opposes Small Business Support" }), ctx({ existingRows: live() }));
  assert.equal(r.decision, "review");
});
await t("unverified quote is rejected and not recorded as a verified conflict", () => {
  const r = evaluateCard(card({ quote: "This sentence is not in the source at all." }), ctx({ existingRows: live("oppose") }));
  assert.equal(r.decision, "rejected");
  assert.equal(r.conflict, null);
});
await t("same or previously attached source is a duplicate", () => {
  const prior = new Map([["roger_williams|econ_smallbiz", [{ sourceUrl: url, quote, stance: "support", decision: "attached" }]]]);
  assert.equal(evaluateCard(card(), ctx({ existingRows: live(), intakeRows: prior })).decision, "duplicate");
});
await t("withdrawn row goes to review instead of silently failing to publish", () => {
  const rows = live(); rows.get("roger_williams|econ_smallbiz").status = "withdrawn";
  assert.equal(evaluateCard(card(), ctx({ existingRows: rows })).decision, "review");
});
await t("intake stores attached and conflicting results without publishing a new card", async () => {
  for (const direction of ["support", "oppose"]) {
    const saved = []; let published = 0;
    const store = {
      saveIntake: async (r) => { saved.push(r); return { inserted: true }; },
      publish: async () => { published++; return { published: true }; },
    };
    const out = await runIntake({ cards: [card()] }, {
      dryRun: false, store, existingRows: live(direction),
      reference: { ...REFERENCE, curatedPairs: new Set() },
      fetchImpl: async () => new Response(quote),
    });
    assert.equal(published, 0);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].decision, direction === "support" ? "attached" : "review");
    assert.equal(!!saved[0].conflict, direction === "oppose");
    assert.equal(out.summary.attached, direction === "support" ? 1 : 0);
  }
});

const stored = (o = {}) => ({
  id: 1, politician_id: "roger_williams", issue_key: "china_policy", stance: "support",
  quote, source_url: url, source_label: "Official House page", source_date: "2026-12-28",
  source_lane: "speech", confidence: "0.95", decision: "attached", review_status: "pending",
  reasons: [], ground_truth: null, existing_stance: "support", existing_status: "active", ...o,
});

await t("previously queued agreeing cards attach; other review reasons remain", () => {
  const legacy = stored({ decision: "review", reasons: ["a live pipeline card already covers roger_williams|china_policy from another source; not overwritten"] });
  assert.equal(selectSupporting([legacy]).length, 1);
  assert.equal(effectiveAdminRows([legacy], selectSupporting([legacy]))[0].decision, "attached");
  const conflict = { ...legacy, existing_stance: "oppose" };
  assert.equal(selectSupporting([conflict]).length, 0);
  assert.equal(effectiveAdminRows([conflict], [])[0].decision, "review");
  assert.equal(selectSupporting([{ ...legacy, reasons: [...legacy.reasons, "speaker unresolved"] }]).length, 0);
  assert.equal(selectSupporting([stored({ review_status: "rejected" })]).length, 0);
  assert.equal(selectSupporting([stored({ existing_status: "withdrawn" })]).length, 0);
});

const original = {
  topic: "China", issueKey: "china_policy", pos: "support", issueStance: "support",
  text: "“Original words.”", source: { label: "Original", url: "https://williams.house.gov/original" },
  provenance: "pipeline",
};
await t("serving adds a source and preserves the existing card", () => {
  const body = { cards: { roger_williams: [original] }, count: 1 };
  const selected = selectSupporting([stored()]);
  const out = applySupportingEvidence(body, selected);
  const c = out.cards.roger_williams[0];
  assert.equal(out.count, 1);
  assert.equal(c.text, original.text);
  assert.deepEqual(c.source, original.source);
  assert.equal(c.issueStance, "support");
  assert.equal(c.sources.length, 2);
  assert.equal(c.sources[0].link, original.source.url);
  assert.equal(c.sources[1].excerpt, quote);
  assert.equal(original.sources, undefined);
  assert.equal(applySupportingEvidence(out, selected).cards.roger_williams[0].sources.length, 2);
  assert.equal(applySupportingEvidence(body, []), body);
});

const pairs = JSON.parse(fs.readFileSync(new URL("../netlify/lib/pipeline-two-curated-pairs.json", import.meta.url)));
await t("bundled curated directions and evidence match the curated source files", () => {
  const built = buildCurated(new URL("..", import.meta.url).pathname);
  const d = JSON.parse(fs.readFileSync(new URL("../netlify/lib/pipeline-two-curated-directions.json", import.meta.url)));
  const e = JSON.parse(fs.readFileSync(new URL("../netlify/lib/pipeline-two-curated-evidence.json", import.meta.url)));
  assert.equal(d.directions, built.directions);
  assert.deepEqual(e, built.evidence);
  assert.equal(d.directions.length, pairs.length);
});

await t("older curated conflict can be reconstructed and recorded", () => {
  const c = legacyCuratedConflicts(stored({ politician_id: "tony_wied", issue_key: "econ_smallbiz", stance: "oppose", decision: "review" }));
  assert.ok(c);
  assert.equal(c.existing[0].kind, "curated");
  assert.equal(c.existing[0].stance, "support");
});

function browser(curatedCards, body) {
  const src = fs.readFileSync(new URL("../stance-helpers.js", import.meta.url), "utf8");
  const document = { addEventListener() {}, dispatchEvent() {}, getElementById() { return null; }, readyState: "complete" };
  const window = { ISSUE_STANCE_DATA: curatedCards, document, location: { pathname: "/" }, addEventListener() {}, dispatchEvent() {}, setTimeout() {}, fetch: async () => ({ ok: true, json: async () => body }) };
  window.window = window;
  const c = vm.createContext({ window, document, ISSUE_STANCE_DATA: window.ISSUE_STANCE_DATA, console, setTimeout() {}, fetch: window.fetch, URL, CustomEvent: class {} });
  vm.runInContext(src, c);
  return window;
}
await t("profile merge adds supporting evidence only to an agreeing curated card", () => {
  const c1 = { ...original, provenance: undefined };
  const c2 = { issueKey: "china_policy", pos: "oppose", issueStance: "oppose", text: "Other", source: original.source };
  const c3 = { issueKey: "lower_taxes", pos: "support", text: "Taxes", source: original.source };
  for (const pid of ["roger_williams", "tony_wied"]) {
    const r = pid === "tony_wied"
      ? stored({ politician_id: pid, issue_key: "econ_smallbiz", existing_status: null, existing_stance: null })
      : stored();
    const items = pid === "tony_wied" ? [{ ...c1, issueKey: "econ_smallbiz" }, c3] : [c1, c2, c3];
    const before = JSON.stringify(items);
    const out = applySupportingEvidence({ cards: {}, count: 0 }, selectSupporting([r]));
    assert.equal(out.count, 0);
    assert.deepEqual(out.cards, {});
    const w = browser({ [pid]: items }, out);
    w.PDXPipelineStances.ingest(out);
    const merged = w._resolveStanceList(pid);
    assert.equal(merged.length, items.length);
    assert.equal(merged[0].text, items[0].text);
    assert.equal(merged[0].sources.length, 2);
    assert.equal(merged[0].sources[1].excerpt, quote);
    assert.equal(merged[merged.length - 1], c3);
    if (pid === "roger_williams") assert.equal(merged[1], c2);
    assert.equal(JSON.stringify(items), before);
  }
});

console.log(String(pass) + " passed, " + String(fail) + " failed");
process.exit(fail ? 1 : 0);
