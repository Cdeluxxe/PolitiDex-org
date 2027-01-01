#!/usr/bin/env node
// test-pipeline-two-gates.mjs — every Pipeline Two gate, pass and fail.
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  quoteMatch, punctuationDashes, buildSummary, speakerAttribution, groundTruthConflict,
  evaluateCard, directionPrecision, laneOf, AUTO_PUBLISH_MIN,
} from "../netlify/lib/pipeline-two-gates.mjs";
import { primarySourceRejection } from "../netlify/lib/primary-source-gate.mjs";

const idx = JSON.parse(fs.readFileSync(new URL("../db/share-index.json", import.meta.url)));
const issueKeys = new Set(JSON.parse(fs.readFileSync(new URL("../db/issue-keys.json", import.meta.url))).keys);
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("  ✓", name); } catch (e) { fail++; console.error("  ✗", name, "\n    ", e.message); } };

const transcript = `<html><body><pre>
                   HOUSE COMMITTEE ON SMALL BUSINESS

                    ROGER WILLIAMS, Texas, Chairman
                        PETE STAUBER, Minnesota
             NYDIA VELAZQUEZ, New York, Ranking Member

                         C  O  N  T  E  N  T  S

    Chairman WILLIAMS. American innovation is increasingly targeted by
foreign adversaries, including those operating at the direction of the
Chinese Communist Party. We must protect small-
business owners.
    Ms. VELAZQUEZ. I agree with an all-of-the-
above energy approach. It is a double-
edged sword &amp; we know it.
    Chairman WILLIAMS. Thank you.

           OPENING STATEMENT OF HON. RICK LARSEN OF WASHINGTON

    Mr. Larsen of Washington. I support strong Coast Guard funding.
</pre></body></html>`;

const base = () => ({
  people: idx.people, personAliases: idx.personAliases, issueKeys, issueLabels: idx.issues,
  curatedPairs: new Set(), batchSeen: new Map(), sourceText: transcript,
});
const card = (o = {}) => ({
  personId: "roger_williams", issueKey: "china_policy", polarity: "support", title: "Countering Chinese IP Theft",
  quote: "American innovation is increasingly targeted by foreign adversaries, including those operating at the direction of the Chinese Communist Party.",
  sourceType: "official hearing transcript (GovInfo CHRG)", sourceLabel: "GovInfo hearing", url: "https://www.govinfo.gov/content/pkg/CHRG-119hhrg66167/html/CHRG-119hhrg66167.htm",
  ...o,
});

console.log("quote gate");
t("pass: verbatim quote across line wraps", () => assert.equal(quoteMatch(card().quote, transcript).ok, true));
t("pass: HTML entities and whitespace normalized", () => assert.equal(quoteMatch("It is a double-edged sword & we know it.", transcript).ok, true));
t("pass: line-break hyphen joined form (small-business)", () => assert.equal(quoteMatch("We must protect small-business owners.", transcript).ok, true));
t("pass: line-break hyphen spaced form (all-of-the- above)", () => assert.equal(quoteMatch("I agree with an all-of-the- above energy approach.", transcript).ok, true));
t("pass: ellipsis segments in order", () => assert.equal(quoteMatch("American innovation is increasingly targeted ... Chinese Communist Party.", transcript).ok, true));
t("fail: paraphrased quote", () => assert.equal(quoteMatch("American innovation is often targeted by foreign adversaries.", transcript).ok, false));
t("fail: ellipsis segments out of order", () => assert.equal(quoteMatch("Chinese Communist Party. ... American innovation is increasingly", transcript).ok, false));
t("fail: empty quote", () => assert.equal(quoteMatch("", transcript).ok, false));
t("fail: source unavailable", () => assert.equal(quoteMatch(card().quote, null).ok, false));
t("fail: card with non-verbatim quote is rejected", () => assert.equal(evaluateCard(card({ quote: "American innovation is never targeted." }), base()).decision, "rejected"));

console.log("primary source gate");
t("pass: GovInfo hearing", () => assert.equal(primarySourceRejection({ link: card().url }), ""));
t("pass: YouTube video", () => assert.equal(primarySourceRejection({ link: "https://www.youtube.com/watch?v=abc123" }), ""));
t("fail: news article", () => assert.notEqual(primarySourceRejection({ link: "https://www.nytimes.com/2026/01/01/us/politics/x.html" }), ""));
t("fail: news card is rejected", () => {
  const r = evaluateCard(card({ url: "https://www.cnn.com/2026/01/01/politics/story" }), { ...base(), sourceText: card().quote });
  assert.equal(r.decision, "rejected"); assert.match(r.reasons.join(" "), /primary source/);
});
t("fail: Wikipedia card is rejected", () => assert.equal(evaluateCard(card({ url: "https://en.wikipedia.org/wiki/Roger_Williams_(Texas_politician)" }), { ...base(), sourceText: card().quote }).decision, "rejected"));

console.log("issue key and politician gates");
t("pass: canonical key and known pid publish", () => assert.equal(evaluateCard(card(), base()).decision, "published"));
t("fail: unknown issue key rejected", () => { const r = evaluateCard(card({ issueKey: "not_a_real_key" }), base()); assert.equal(r.decision, "rejected"); assert.match(r.reasons.join(" "), /canonical/); });
t("fail: unknown pid rejected", () => { const r = evaluateCard(card({ personId: "nobody_here" }), base()); assert.equal(r.decision, "rejected"); assert.match(r.reasons.join(" "), /politician/); });
t("pass: alias pid resolves through share-index personAliases", () => {
  const alias = Object.entries(idx.personAliases).find(([a, v]) => !idx.people[a] && idx.people[v]);
  if (!alias) return;
  const r = evaluateCard(card({ personId: alias[0] }), base());
  assert.equal(r.personId, alias[1]);
});
t("fail: bad direction rejected", () => assert.equal(evaluateCard(card({ polarity: "maybe" }), base()).decision, "rejected"));

console.log("summary and dashes");
t("pass: plain outcome summary leads with name and direction", () => {
  const s = buildSummary(card(), { name: "Roger Williams" });
  assert.equal(s.ok, true); assert.equal(s.summary, "Roger Williams wants to counter Chinese IP theft.");
});
t("pass: oppose and mixed summaries", () => {
  assert.equal(buildSummary(card({ polarity: "oppose", title: "DOGE Cuts at USPTO" }), { name: "Pete Stauber" }).summary, "Pete Stauber opposes DOGE cuts at USPTO.");
  assert.match(buildSummary(card({ polarity: "mixed", title: "Court Orders" }), { name: "Thomas Massie" }).summary, /^Thomas Massie has mixed views on/);
});
t("pass: hyphen inside compound word is fine", () => assert.deepEqual(punctuationDashes("John Husted supports nuclear as best tool for low-carbon baseload power."), []));
t("fail: em dash, en dash and spaced hyphen are punctuation", () => {
  assert.ok(punctuationDashes("He supports X \u2014 strongly.").length);
  assert.ok(punctuationDashes("He supports X \u2013 strongly.").length);
  assert.ok(punctuationDashes("He supports X - strongly.").length);
});
t("pass: dash punctuation in a title is rewritten, compound hyphen kept", () => {
  const s = buildSummary(card({ title: "Low-Carbon Power \u2014 Now" }), { name: "Roger Williams" });
  assert.equal(punctuationDashes(s.summary).length, 0); assert.match(s.summary, /low-carbon power, now/);
});
t("review: title direction disagrees with card direction", () => {
  const r = evaluateCard(card({ title: "Opposes Chinese IP Theft" }), base());
  assert.equal(r.decision, "review"); assert.match(r.reasons.join(" "), /direction disagrees/);
});
t("review: no title and no label cannot make a summary", () => {
  const s = buildSummary(card({ title: "", issueKey: "" }), { name: "Roger Williams", issueLabel: null });
  assert.equal(s.ok, false);
});

console.log("speaker gate");
t("pass: quote in the politician's own turn", () => assert.equal(speakerAttribution(transcript, card().quote, "Roger Williams").status, "match"));
t("pass: opening statement label with state", () => assert.equal(speakerAttribution(transcript, "I support strong Coast Guard funding.", "Rick Larsen").status, "match"));
t("fail: quote in another member's turn", () => assert.equal(speakerAttribution(transcript, "I agree with an all-of-the- above energy approach.", "Roger Williams").status, "other"));
t("fail: card quoting another speaker is rejected", () => assert.equal(evaluateCard(card({ quote: "I agree with an all-of-the- above energy approach." }), base()).decision, "rejected"));
t("review: unresolved chair label goes to review", () => {
  const tr = `<pre>\n        SPECIAL COMMITTEE\n\n     RICK SCOTT, Florida, Chairman\n\n    The Chairman. Ballots by Election Day, so people have faith.\n</pre>`;
  const a = speakerAttribution(tr, "Ballots by Election Day, so people have faith.", "Kirsten Gillibrand");
  assert.equal(a.status, "unresolved");
  const b = speakerAttribution(tr, "Ballots by Election Day, so people have faith.", "Rick Scott");
  assert.equal(b.status, "match");
});
t("review: prepared statement heading naming someone else goes to review", () => {
  const tr = `<pre>\n    Mr. Burchett. Opening.\n\n        PREPARED STATEMENT OF HON. JANE DOE\n\n    Housing services should offer treatment.\n</pre>`;
  assert.equal(speakerAttribution(tr, "Housing services should offer treatment.", "Tim Burchett").status, "unresolved");
});

console.log("ground truth gate");
t("pass: agreeing direction is not a conflict", () => assert.equal(groundTruthConflict("boebert", "voting_access", "oppose"), null));
t("fail: opposite direction conflicts", () => assert.ok(groundTruthConflict("boebert", "voting_access", "support")));
t("fail: single side against locked mixed conflicts", () => assert.ok(groundTruthConflict("boebert", "ukraine_aid", "support")));
t("review: contradicting card is routed, never published", () => {
  const q = "I led the opposition to their H.R. 1.";
  const r = evaluateCard(card({ personId: "boebert", issueKey: "voting_access", polarity: "support", title: "Voting Access", quote: q, url: "https://boebert.house.gov/issues/election-integrity", speakerCheck: "Boebert" }), { ...base(), sourceText: q, sourceIsHtml: false });
  assert.equal(r.decision, "review"); assert.match(r.reasons.join(" "), /locked ground-truth/);
});

console.log("dedupe and multi-key");
t("duplicate: same person, key, source and quote already live", () => {
  const ctx = base(); ctx.existingRows = new Map([["roger_williams|china_policy", { sourceUrl: card().url, quote: card().quote, status: "active" }]]);
  assert.equal(evaluateCard(card(), ctx).decision, "duplicate");
});
t("review: same person and key from another source is not overwritten", () => {
  const ctx = base(); ctx.existingRows = new Map([["roger_williams|china_policy", { sourceUrl: "https://williams.house.gov/other", status: "active" }]]);
  assert.equal(evaluateCard(card(), ctx).decision, "review");
});
t("review: curated card already covers the pair", () => {
  const ctx = base(); ctx.curatedPairs = new Set(["roger_williams|china_policy"]);
  assert.equal(evaluateCard(card(), ctx).decision, "review");
});
t("duplicate: same card twice in one batch", () => {
  const ctx = base();
  assert.equal(evaluateCard(card(), ctx).decision, "published");
  assert.equal(evaluateCard(card(), ctx).decision, "duplicate");
});
t("pass: one source, several keys, each card kept", () => {
  const ctx = base();
  assert.equal(evaluateCard(card(), ctx).decision, "published");
  assert.equal(evaluateCard(card({ issueKey: "econ_smallbiz", title: "Small Business Support" }), ctx).decision, "published");
});

console.log("lanes and confidence");
t("lane from source URL", () => {
  assert.equal(laneOf(card()), "govinfo_hearing");
  assert.equal(laneOf({ url: "https://youtu.be/xyz" }), "youtube");
  assert.equal(laneOf({ url: "https://x.com/Rep/status/1" }), "x");
  assert.equal(laneOf({ url: "https://www.massie.house.gov/speech" }, "speech"), "speech");
});
t("confidence: clean card is at or above the auto-publish minimum", () => assert.ok(evaluateCard(card(), base()).confidence >= AUTO_PUBLISH_MIN));
t("precision helper", () => {
  const p = directionPrecision([{ locked: "oppose", predicted: "oppose", decision: "published" }, { locked: "mixed", predicted: "support", decision: "review" }]);
  assert.equal(p.precisionAutoPublished, 1); assert.equal(p.autoPublished, 1);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
