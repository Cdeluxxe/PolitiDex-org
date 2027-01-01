#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import { evaluateCard } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE, runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { appendSupportingSource } from "../netlify/lib/pipeline-two-supporting.mjs";
import { sameCitationSource, sameCitationQuote, normalizedCitationPresent } from "../netlify/lib/pipeline-two-evidence-dedupe.mjs";

let pass = 0;
function t(name, fn) {
  fn();
  pass++;
  console.log("  ✓", name);
}
const pid = "roger_williams", key = "econ_smallbiz", pk = pid + "|" + key;
const vid = "sRqkUKovHFA";
const quote = "We must protect small businesses from burdensome rules and expensive paperwork.";
const short = "https://youtu.be/" + vid + "?t=6864";
const watch = "https://www.youtube.com/watch?v=" + vid + "&t=6866";

function run(card = {}, extra = {}) {
  const c = {
    personId: pid, issueKey: key, polarity: "support", title: "Small Business Support",
    quote, url: short, speakerCheck: "Williams", date: "2026-12-28", sourceLabel: "YouTube interview", ...card,
  };
  return evaluateCard(c, {
    ...REFERENCE, curatedPairs: new Set(), curatedEvidence: new Map(), curatedCitations: new Map(),
    existingRows: new Map(), intakeRows: new Map(), batchSeen: new Map(),
    sourceText: c.quote, sourceIsHtml: false, ...extra,
  });
}
function curated(sourceUrl, q = quote, additional = false) {
  const e = { stance: "support", quote: q, sourceUrl, sourceLabel: "Source", date: "2026-12-01" };
  return {
    curatedPairs: new Set([pk]),
    curatedDirections: new Map([[pk, "support"]]),
    curatedEvidence: new Map([[pk, additional ? [{ ...e, sourceUrl: "https://williams.house.gov/primary", quote: "A completely different statement about another subject." }] : [e]]]),
    curatedCitations: new Map(additional ? [[pk, [{ sourceUrl, quote: q }]]] : []),
  };
}

t("YouTube forms match by video id and nearby timestamp", () => {
  for (const u of [
    watch,
    "https://m.youtube.com/watch?t=1h54m26s&v=" + vid,
    "https://youtube.com/embed/" + vid + "?start=6900",
    "https://www.youtube.com/shorts/" + vid,
    "https://youtu.be/" + vid + "?t=6924",
    "https://www.youtube.com/watch?v=" + vid + "#t=6866s",
  ]) assert.ok(sameCitationSource(short, u), u);
  assert.equal(sameCitationSource(short, "https://youtu.be/" + vid + "?t=6925"), false);
  assert.equal(sameCitationSource(short, "https://youtu.be/" + vid.toLowerCase() + "?t=6864"), false);
  assert.equal(sameCitationSource(short, "https://youtu.be/qCbfTN-caFI?t=6864"), false);
});

t("other URLs match after normalization and keep distinct query values", () => {
  assert.ok(sameCitationSource("http://www.williams.house.gov/media/a/?utm_source=x#top", "https://williams.house.gov/media/a"));
  assert.equal(sameCitationSource("https://williams.house.gov/media?id=1", "https://williams.house.gov/media?id=2"), false);
});

t("curated primary and additional citations prevent duplicate attachments", () => {
  for (const additional of [false, true]) {
    const r = run({}, curated(watch, "“we must protect small businesses from burdensome rules and expensive paperwork”", additional));
    assert.equal(r.decision, "duplicate", JSON.stringify(r.reasons));
    assert.equal(r.gates.dedupe, "duplicate");
  }
});

t("earlier pipeline evidence and live cards prevent duplicate attachments", () => {
  const earlier = { sourceUrl: watch, quote, stance: "support", decision: "attached" };
  const live = { sourceUrl: "https://williams.house.gov/old", quote: "Previous statement.", status: "active", stance: "support", pipelineLabel: "pipeline_two" };
  assert.equal(run({}, { existingRows: new Map([[pk, live]]), intakeRows: new Map([[pk, [earlier]]]) }).decision, "duplicate");
  assert.equal(run({}, { existingRows: new Map([[pk, { ...live, sourceUrl: watch, quote }]]) }).decision, "duplicate");
  assert.equal(run({}, { existingRows: new Map([[pk, { ...live, evidence: [{ link: watch, excerpt: quote }] }]]) }).decision, "duplicate");
  assert.equal(run({}, { existingRows: new Map([[pk, live]]), intakeRows: new Map([[pk, [{ ...earlier, reviewStatus: "rejected" }]]]) }).decision, "attached");
});

t("same normalized non-video URL is a duplicate", () => {
  const r = run({ url: "https://www.williams.house.gov/media/new/?utm_source=news" }, curated("http://williams.house.gov/media/new"));
  assert.equal(r.decision, "duplicate");
});

t("different quotes, distant timestamps and different sources still attach", () => {
  assert.equal(run({}, curated(watch, "Farmers deserve reliable markets for the crops they grow.")).decision, "attached");
  assert.equal(run({}, curated("https://youtu.be/" + vid + "?t=7200")).decision, "attached");
  assert.equal(run({}, curated("https://youtu.be/qCbfTN-caFI?t=6864")).decision, "attached");
});

t("a conflicting direction still goes to admin review", () => {
  const c = curated(watch, "Farmers deserve reliable markets for the crops they grow.");
  c.curatedDirections = new Map([[pk, "oppose"]]);
  c.curatedEvidence.get(pk)[0].stance = "oppose";
  assert.equal(run({}, c).decision, "review");
});

t("the same curated quote is a duplicate even when the stored direction differs", () => {
  const c = curated(watch);
  c.curatedDirections = new Map([[pk, "oppose"]]);
  c.curatedEvidence.get(pk)[0].stance = "oppose";
  assert.equal(run({}, c).decision, "duplicate");
});

const first = { personId: pid, issueKey: key, polarity: "support", title: "Small Business Support", quote, url: short, sourceText: quote, speakerCheck: "Williams", sourceLabel: "YouTube interview" };
const q2 = "WE  must protect small businesses from burdensome rules, and expensive paperwork!";
const second = { ...first, url: watch, quote: q2, sourceText: q2 };
const batch = await runIntake({ cards: [first, second] }, { dryRun: true,
  reference: { ...REFERENCE, ...curated("https://williams.house.gov/primary", "Curated statement differs here.") } });
t("two matching attachments in the same batch are deduplicated", () => {
  assert.deepEqual(batch.results.map((r) => r.decision), ["attached", "duplicate"], JSON.stringify(batch.results.map((r) => r.reasons)));
});

t("actual curated citations distinguish repeated quotes from different excerpts", () => {
  const cases = [
    ["trump", "cannabis_reform", "https://youtu.be/qCbfTN-caFI?t=1520",
      "And we put out a statement that we can live with the marijuana. It's gotta be a certain age, gotta be a certain age to buy it. It's gotta be done in a very concerted, lawful way."],
    ["massie", "no_new_wars", "https://youtu.be/sRqkUKovHFA?t=6864",
      "I'm against the next war already, and I don't know where it is, right?"],
    ["massie", "pesticide_rules", "https://youtu.be/sRqkUKovHFA?t=5038",
      "And so in this farm bill, Democrats agreed to vote to let the pesticides off the hook for 5 years in order to get two more years of food stamp fraud."],
  ];
  for (const [personId, issueKey, url, q] of cases) {
    const r = evaluateCard({ personId, issueKey, polarity: "support", title: "Existing position", quote: q, url,
      speakerCheck: personId, sourceLabel: "YouTube interview" },
      { ...REFERENCE, existingRows: new Map(), intakeRows: new Map(), batchSeen: new Map(), sourceText: q, sourceIsHtml: false });
    const pk = personId + "|" + issueKey;
    const citations = [...(REFERENCE.curatedEvidence.get(pk) || []), ...(REFERENCE.curatedCitations.get(pk) || [])];
    const exact = normalizedCitationPresent(url, q, citations);
    // Massie's "right?" variant and Trump's shorter cannabis excerpt are already
    // cited by the curated card, so both are duplicates. A different quote attaches.
    const expected = "duplicate";
    assert.equal(!!exact, expected === "duplicate");
    assert.equal(r.decision, expected, pk + ": " + r.decision + " " + JSON.stringify(r.reasons));
    if (!exact) {
      const stored = citations[0];
      const again = evaluateCard({ personId, issueKey, polarity: "support", title: "Existing position", quote: stored.quote, url: stored.sourceUrl,
        speakerCheck: personId, sourceLabel: stored.sourceLabel },
        { ...REFERENCE, existingRows: new Map(), intakeRows: new Map(), batchSeen: new Map(), sourceText: stored.quote, sourceIsHtml: false });
      assert.equal(again.decision, "duplicate", JSON.stringify(again.reasons));
    }
  }
  assert.equal(sameCitationQuote("I don't support the war in Iran.", "But part of the reason I lost is Republicans still like the war and I was against the war."), false);
});


t("a longer quote that adds words still attaches", () => {
  const longer = quote + " And family farms should get the same protection.";
  const r = run({ quote: longer, sourceText: longer }, curated(watch, quote));
  assert.equal(r.decision, "attached", JSON.stringify(r.reasons));
});

t("a quote already inside a curated timeline is a duplicate", () => {
  const timelineQuote = "Congress should audit every dollar of foreign aid before it is sent overseas.";
  const c = curated(watch, "A different primary statement about small business paperwork.");
  c.curatedCitations = new Map([[pk, [{ sourceUrl: watch, quote: timelineQuote }]]]);
  const r = run({ quote: "Congress should audit every dollar of foreign aid before it is sent overseas", sourceText: "Congress should audit every dollar of foreign aid before it is sent overseas" }, c);
  assert.equal(r.decision, "duplicate", JSON.stringify(r.reasons));
});

t("a genuinely different quote attaches as extra proof", () => {
  const other = "Family farms need reliable credit and fair access to local markets.";
  const r = run({ quote: other, sourceText: other }, curated(watch, quote));
  assert.equal(r.decision, "attached", JSON.stringify(r.reasons));
});

t("case, punctuation and a trailing filler tag do not hide a repeated quote", () => {
  const variant = "WE must protect small businesses from burdensome rules and expensive paperwork, right?";
  const r = run({ quote: variant, sourceText: variant }, curated(watch, quote));
  assert.equal(r.decision, "duplicate", JSON.stringify(r.reasons));
});

t("serving a card does not append evidence it already cites", () => {
  const card = { issueKey: key, sources: [{ link: watch, excerpt: quote }] };
  assert.equal(appendSupportingSource(card, { link: short, url: short, excerpt: quote }), card);
  const u = "https://youtu.be/qCbfTN-caFI?t=10";
  const other = appendSupportingSource(card, { link: u, url: u, excerpt: quote });
  assert.equal(other.sources.length, 2);
});

t("generated citation index includes additional curated sources", () => {
  const index = JSON.parse(fs.readFileSync(new URL("../netlify/lib/pipeline-two-curated-citations.json", import.meta.url), "utf8"));
  assert.ok(index["massie|pesticide_rules"]?.some(([u]) => u.includes("sRqkUKovHFA?t=5040")));
});

console.log("test-pipeline-two-evidence-dedupe: passed (" + pass + ")");
