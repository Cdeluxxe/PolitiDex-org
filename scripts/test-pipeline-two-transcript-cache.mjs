#!/usr/bin/env node
// Recorded from the pre-cache gates at ac81979e7 using the full Dec 31 11:18 batch.
import assert from "node:assert/strict";
import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { createSourceCache, evaluateCard, speakerAttribution, quoteMatch } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE, runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";

const fixture = JSON.parse(gunzipSync(fs.readFileSync(new URL("./fixtures/pipeline-two-govinfo-2026-12-31-1118.json.gz", import.meta.url))));
const r = fixture.reference;
const sourceCache = createSourceCache();
const ctx = {
  people: r.people, personAliases: r.personAliases, issueKeys: new Set(r.issueKeys), issueLabels: r.issueLabels,
  curatedPairs: new Set(r.pairs.map((p) => p[0])),
  curatedDirections: new Map(r.pairs.map((p) => [p[0], p[1]])),
  curatedEvidence: new Map(r.pairs.map((p) => [p[0], p[2]])),
  existingRows: new Map(), intakeRows: new Map(), batchSeen: new Map(), lane: fixture.lane, sourceCache,
};
const start = performance.now();
const actual = fixture.cards.map((card) => evaluateCard(card, { ...ctx, sourceText: fixture.sources[card.url], sourceIsHtml: true }));
const elapsed = performance.now() - start;
const changedReasons = new Map([
  ["already a live card from the same source", "already a live card with the same quote from the same source"],
  ["already taken in by Pipeline Two from the same source", "already taken in by Pipeline Two: same quote from the same source"],
  ["duplicate within this batch (same person, key and source)", "duplicate within this batch (same person, key, source and quote)"],
]);
actual.forEach((result, i) => {
  const expected = structuredClone(fixture.expected[i]);
  if (expected.decision === "duplicate") expected.reasons = expected.reasons.map((reason) => changedReasons.get(reason) || reason);
  // The fabricated final card is a distinct quote, but it remains rejected by
  // the verbatim primary-source gate.
  if (i === 61) {
    assert.equal(expected.decision, "rejected");
    expected.gates.dedupe = "attach";
  }
  assert.deepEqual(JSON.parse(JSON.stringify(result)), expected, "card " + (i + 1));
});
console.log("  ✓ all 60 cards from the Dec 31 11:18 batch, plus a duplicate and a fabricated quote, match the original gates");

assert.equal(sourceCache.size, Object.keys(fixture.sources).length);
for (const [sourceText, doc] of sourceCache) {
  const forms = doc.htmlForms, speaker = doc.speaker;
  assert.ok(forms && speaker);
  const card = fixture.cards.find((c) => fixture.sources[c.url] === sourceText);
  quoteMatch(card.quote, sourceText, { sourceCache });
  speakerAttribution(sourceText, card.quote, r.people[card.personId]?.n || card.politician, r.people, sourceCache);
  assert.equal(doc.htmlForms, forms);
  assert.equal(doc.speaker, speaker);
}
// The original implementation took about 12 seconds here. Leave room for slower CI machines.
assert.ok(elapsed < 8000, "transcript evaluation took " + Math.round(elapsed) + " ms (limit 8000 ms)");
console.log("  ✓ transcripts are preprocessed once per request; 62 cards evaluated in " + Math.round(elapsed) + " ms");

const murray = fixture.cards.filter((c) => c.personId === "murray");
assert.deepEqual(murray.map((c) => c.issueKey).sort(), ["chronic_disease_research", "power_of_purse"]);
for (const card of murray) {
  assert.ok(fixture.murrayHtml.includes("Chair Collins.") && fixture.murrayHtml.includes("Vice Chair Murray."));
  const result = evaluateCard(card, { ...REFERENCE, curatedPairs: new Set(), batchSeen: new Map(), sourceText: fixture.murrayHtml, sourceCache: createSourceCache() });
  assert.deepEqual(result.speaker, { status: "match", speaker: "Vice Chair Murray.", how: "speaker label" });
  assert.notEqual(result.decision, "rejected", result.reasons.join("; "));
  const collins = speakerAttribution(fixture.murrayHtml, card.quote, "Susan Collins");
  assert.equal(collins.status, "other");
}
console.log("  ✓ both Murray quotes belong to Vice Chair Murray, not the preceding speaker Chair Collins");

const cases = [
  { lines: ["This introduction appears before any speaker.", "We need additional funding for biomedical research."], quote: "We need additional funding", status: "unresolved" },
  { lines: ["    Mr. Rogers. Café 😀 research funding must continue this year."], quote: "research funding must continue this year.", status: "match", person: "Mike Rogers" },
  { lines: ["    Mr. Rogers. Opening remarks.", "    The Clerk. Café 😀 research funding must continue this year."], quote: "research funding must continue this year.", status: "unresolved" },
  { lines: ["    Mr. Rogers. Opening remarks.", "STATEMENT OF SENATOR PATTY MURRAY", "Café 😀 research funding must continue this year."], quote: "research funding must continue this year.", status: "match", person: "Patty Murray" },
];
const shared = createSourceCache();
for (const c of [...cases, ...cases]) {
  const html = ["<pre>", ...c.lines, "</pre>"].join("\n");
  const got = speakerAttribution(html, c.quote, c.person || "Mike Rogers", null, shared);
  assert.equal(got.status, c.status);
  assert.deepEqual(got, speakerAttribution(html, c.quote, c.person || "Mike Rogers"));
}

// A later intake request must read the source again rather than reuse an earlier request.
const card = murray[0];
const fetchDoc = (text) => async () => new Response(text);
const reference = { ...REFERENCE, curatedPairs: new Set() };
const first = await runIntake({ cards: [card] }, { dryRun: true, reference, fetchImpl: fetchDoc(fixture.murrayHtml) });
const changed = "<pre>\n    Chair Collins. " + card.quote + "\n</pre>";
const second = await runIntake({ cards: [card] }, { dryRun: true, reference, fetchImpl: fetchDoc(changed) });
assert.equal(first.results[0].gates.speaker, "match");
assert.equal(second.results[0].gates.speaker, "other");
assert.equal(first.writes.intakeRows, 0);
console.log("  ✓ Unicode, speaker boundaries, and separate intake requests remain correct");
