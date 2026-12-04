#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-quote-reader-state-rep.mjs — who a quote is attributed to
//
// quotedSpeakerOf / quoteSpeakers (stance-score-core.mjs) read the speaker of a
// quoted sentence. Titles with an office qualifier — "said state Rep. Jane Doe",
// "state Sen. X said", "according to state Sen. X" — used to read as someone else
// because the qualifier broke the honorific match. They now resolve to the named
// legislator, with the same identity check as locker-attrib-v1 (a different first
// name, office or state's tag is another person). Third parties quoted in the
// same piece are never attributed to the politician.
//
//   node scripts/test-quote-reader-state-rep.mjs
// ═══════════════════════════════════════════════════════════════════════════
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const S = await import(pathToFileURL(path.join(root, "netlify/lib/stance-score-core.mjs")).href);
const PO = await import(pathToFileURL(path.join(root, "netlify/lib/page-ownership.mjs")).href);

let pass = 0; const fails = [];
const t = (name, fn) => { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e.message).split("\n").join("\n     ")}`); } };
const who = (s, pid) => S.quotedSpeakerOf(s, pid);

console.log("quote reader: office-qualified titles and 'according to'");

t("“…,” said state Rep. Jane Doe → the named legislator", () => {
  assert.equal(who("“We need safer streets,” said state Rep. Amen Brown.", "amen_brown_pa"), "self");
  assert.equal(who("“Cut property taxes,” said state Rep. Stephanie Borowicz, a Clinton County Republican.", "borowicz_pa"), "self");
});
t("said Rep. X / said U.S. Sen. X / said Sen. X (with and without the qualifier)", () => {
  assert.equal(who("“Medicare for all,” said Sen. Bernie Sanders.", "sanders"), "self");
  assert.equal(who("“Medicare for all,” said U.S. Sen. Bernie Sanders.", "sanders"), "self");
  assert.equal(who("“Medicare for all,” said Senator Bernie Sanders (I-Vt.).", "sanders"), "self");
  assert.equal(who("“Safer streets,” said Rep. Amen Brown (D-Phila.).", "amen_brown_pa"), "self");
});
t("Sen. X said / state Rep. X said (speaker before the verb, after or before the quote)", () => {
  assert.equal(who("“Medicare for all,” Sen. Bernie Sanders said.", "sanders"), "self");
  assert.equal(who("“Safer streets,” state Rep. Amen Brown said.", "amen_brown_pa"), "self");
  assert.equal(who("State Rep. Amen Brown said, “We need safer streets.”", "amen_brown_pa"), "self");
});
t("according to (state) Sen. X, before or after the quote", () => {
  assert.equal(who("“Medicare for all,” according to Sen. Bernie Sanders.", "sanders"), "self");
  assert.equal(who("According to state Rep. Amen Brown, “We need safer streets.”", "amen_brown_pa"), "self");
});
t("pronoun and plain-name attributions still read as before", () => {
  assert.equal(who("“We will win,” she said.", "borowicz_pa"), "self");
  assert.equal(who("“We will win,” said Borowicz.", "borowicz_pa"), "self");
  assert.equal(who("“We will win,” said James Talarico.", "james_talarico"), "self");
  assert.equal(who("No quote here, just a sentence about taxes.", "sanders"), null);
});

console.log("quote reader: other people are not the politician");

t("a different person quoted with an office qualifier stays 'other'", () => {
  assert.equal(who("“Cut property taxes,” said state Rep. John Smith.", "borowicz_pa"), "other");
  assert.equal(who("“Cut property taxes,” said U.S. Sen. John Smith.", "borowicz_pa"), "other");
  assert.equal(who("“Medicare for all,” state Rep. Jane Roe said.", "sanders"), "other");
  assert.equal(who("“Medicare for all,” according to state Sen. Jane Roe.", "sanders"), "other");
  assert.equal(who("According to Rep. John Roe, “Medicare for all is overdue.”", "sanders"), "other");
});
t("same surname, different person (another first name, another office, another state) is 'other'", () => {
  assert.equal(who("“We need safer streets,” said state Rep. Shontel Brown.", "amen_brown_pa"), "other");
  assert.equal(who("“We need safer streets,” said Rep. Shontel Brown (D-Ohio).", "amen_brown_pa"), "other");
  assert.equal(who("“Medicare for all,” said Rep. Bernie Sanders.", "sanders"), "other");
  assert.equal(who("“Medicare for all,” said state Sen. Bernie Sanders.", "sanders"), "other");
  assert.equal(who("“Safer streets,” said U.S. Rep. Amen Brown.", "amen_brown_pa"), "other");
});
t("a candidate whose roster title is a newer office keeps their older title as theirs", () => {
  assert.equal(who("“We will win,” said Rep. James Talarico.", "james_talarico"), "self");
});
t("two people quoted in one piece: each quote goes to its own speaker", () => {
  const list = [
    "“We need safer streets,” said state Rep. Amen Brown.",
    "“I disagree with that approach,” said state Rep. John Smith.",
    "“Funding is the answer,” according to Sen. Jane Roe.",
  ];
  assert.deepEqual(S.quoteSpeakers(list, "amen_brown_pa"), ["self", "other", "other"]);
  assert.deepEqual(S.quoteSpeakers(list, "borowicz_pa"), ["other", "other", "other"]);
});
t("a quote opened in one sentence and closed in the next takes the speaker named where it closes", () => {
  const list = ["“We need safer streets and more officers,", "and we need them this year,” said state Rep. Amen Brown.", "“No,” said state Rep. John Smith."];
  const sp = S.quoteSpeakers(list, "amen_brown_pa");
  assert.deepEqual(sp, ["self", "self", "other"]);
});
t("a speaker phrase naming nobody known stays unattributed or 'other' (never the politician)", () => {
  assert.notEqual(who("“Something,” said the spokesperson.", "borowicz_pa"), "self");
  assert.notEqual(who("“Something,” said state Rep.", "borowicz_pa"), "self");
});

console.log("scorer: a state-Rep. quote of the politician is theirs, a stranger's is not");

t("R8: a page quoting only another legislator never takes that quote as the politician's stated position", () => {
  const body = (who) => `<html><body><h1>Caucus news</h1><p>“I will keep fighting to cut property taxes for every senior in Pennsylvania,” said state Rep. ${who}.</p></body></html>`;
  const raw = (who) => ({ url: "https://www.pahousegop.com/News/1", final_url: "https://www.pahousegop.com/News/1", fetched_at: "2026-12-02T00:00:00Z", source_type: "legislative caucus page naming the member", politician_id: "borowicz_pa", topic: "property_tax", http_status: 200, source_id: "x", body: body(who) });
  const mine = S.scoreRawRecord(raw("Stephanie Borowicz"));
  const other = S.scoreRawRecord(raw("John Smith"));
  const clear = (c) => (c?.sources?.[0]?.statements || []).filter((s) => s.kind === "clear" && /property taxes/.test(s.text) && s.quoted_speaker !== "other").length;
  assert.ok(clear(mine) >= 1, "her own quote is read as hers");
  assert.equal(clear(other), 0, "John Smith's quote is not hers");
});
t("scorer rules version is unchanged", () => { assert.equal(S.RULES_VERSION, "phase9-v3"); assert.ok(PO.ATTRIBUTION_VERSION); });

console.log(fails.length ? `\n✗ quote reader: ${pass} passed, ${fails.length} failed` : `\n✓ quote reader: ${pass} passed, 0 failed`);
process.exit(fails.length ? 1 : 0);
