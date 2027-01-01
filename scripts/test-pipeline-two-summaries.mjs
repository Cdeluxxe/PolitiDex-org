
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSummary, evaluateCard, punctuationDashes } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE } from "../netlify/lib/pipeline-two-intake-core.mjs";

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fail++; console.error("  ✗ " + name + "\n    " + e.message); }
}
const make = (title, name = "Kweisi Mfume", extra = {}) =>
  buildSummary({ title, polarity: "support", ...extra }, { name });

t("action titles become plain sentences", () => {
  const s = make("Update Federal Policy to Protect Privacy");
  assert.equal(s.summary, "Kweisi Mfume wants to update federal policy to protect privacy.");
  assert.equal(s.ok, true);
  assert.equal(make("Pass the FEMA Act", "Laura Friedman").summary, "Laura Friedman wants to pass the FEMA Act.");
  assert.equal(make("Protecting Small Businesses", "Tony Wied").summary, "Tony Wied wants to protect small businesses.");
});

t("complete statements and noun phrases read naturally", () => {
  assert.equal(make("FEMA Needs Real Reform", "Rick Larsen").summary, "Rick Larsen says FEMA needs real reform.");
  assert.equal(make("Keep CCP Out of U.S. Infrastructure", "Clay Fuller").summary, "Clay Fuller wants to keep CCP out of U.S. infrastructure.");
  assert.equal(make("DOGE Cuts at USPTO", "Pete Stauber", { polarity: "oppose" }).summary, "Pete Stauber opposes DOGE cuts at USPTO.");
  assert.equal(make("Court Orders on the Executive", "Thomas Massie", { polarity: "mixed" }).summary, "Thomas Massie has mixed views on court orders on the executive.");
});

t("reversed issue wording describes the actual outcome", () => {
  assert.equal(make("Simple Majority for Spending Bills", "Mike Simpson", { polarity: "oppose", issueKey: "senate_filibuster" }).summary,
"Mike Simpson wants the Senate to be able to pass spending bills by a simple majority.");
  assert.equal(make("Big Tech Market Power Over Creators", "Maggie Goodlander", { issueKey: "antitrust_big_tech" }).summary,
    "Maggie Goodlander wants to limit Big Tech market power over creators.");
  assert.equal(make("Opposes DOGE Cuts", "Pete Stauber").ok, false);
  const ambiguous = make("Remove Senate Spending Bill Block", "Tom McClintock", { polarity: "oppose" });
  assert.equal(ambiguous.ok, false);
});

t("the drip can provide a plain summary, with the usual checks", () => {
  const good = make("Privacy", "Kweisi Mfume", { summary: "Kweisi Mfume wants stronger federal protections for Americans' personal information." });
  assert.equal(good.ok, true);
  assert.equal(good.summary, "Kweisi Mfume wants stronger federal protections for Americans' personal information.");
  assert.equal(make("Privacy", "Kweisi Mfume", { summary: "Someone else wants stronger privacy laws." }).ok, false);
  assert.equal(make("Privacy", "Kweisi Mfume", { summary: "Kweisi Mfume wants stronger privacy laws — now." }).ok, false);
});

t("new intake uses the corrected generator", () => {
  const quote = "The world has changed, and we need to protect the privacy of Americans.";
  const card = { personId: "kweisi_mfume", issueKey: "privacy_rights", polarity: "support",
    title: "Update Federal Policy to Protect Privacy", quote,
    url: "https://mfume.house.gov/privacy", sourceLabel: "Source: official House page",
    speakerCheck: "Spoken by Kweisi Mfume", date: "2026-07-15" };
  const r = evaluateCard(card, { ...REFERENCE, curatedPairs: new Set(), existingRows: new Map(), intakeRows: new Map(), batchSeen: new Map(), sourceText: quote, sourceIsHtml: false });
  assert.equal(r.summary, "Kweisi Mfume wants to update federal policy to protect privacy.");
  assert.equal(r.decision, "published", JSON.stringify(r.reasons));
});

t("backfill changes only unchanged Pipeline Two summaries", () => {
  const sql = fs.readFileSync(new URL("../netlify/database/migrations/20270101001104_pipeline_two_plain_summaries.sql", import.meta.url), "utf8");
  const statements = sql.split("--> statement-breakpoint");
  const updates = statements.filter((s) => /UPDATE pdx_/.test(s));
  assert.equal(updates.length, 3);
  for (const s of updates) {
    const target = /UPDATE (pdx_\w+)/.exec(s)[1];
    assert.ok(["pdx_stated_positions", "pdx_pipeline_two_intake"].includes(target));
  }
  const live = updates.find((s) => s.includes("UPDATE pdx_stated_positions"));
  assert.match(live, /s\.pipeline_label = 'pipeline_two'/);
  assert.match(live, /s\.id = i\.stated_position_id/);
  assert.match(live, /s\.text = f\.old_summary/);
  assert.doesNotMatch(live.split(/\nWHERE /)[0].split(/\nFROM fixes/)[0], /\b(stance|quote)\s*=/);
  const intake = updates.at(-1);
  assert.match(intake, /i\.pipeline_label = 'pipeline_two'/);
  assert.match(intake, /i\.summary = f\.old_summary/);

  const row = /^\s*\('([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)'\)/gm;
  const rows = [...live.matchAll(row)];
  assert.ok(rows.length >= 160);
  for (const r of rows) {
    const before = r[4].replaceAll("''", "'"), after = r[5].replaceAll("''", "'");
    assert.notEqual(before, after);
    assert.deepEqual(punctuationDashes(after), []);
    assert.ok(after.length <= 220 && after.endsWith("."));
  }
  assert.ok(rows.some((r) => r[2] === "kweisi_mfume" && r[5] === "Kweisi Mfume wants to update federal privacy laws to protect Americans'' personal information."));
});

t("titles that begin with a reporting verb state the position without garbling", () => {
  const omar = buildSummary(
    { title: "Says DOGE cuts to worker-safety agencies are wasteful, expensive, and harmful for workers", polarity: "oppose", issueKey: "doge" },
    { name: "Ilhan Omar" }
  );
  assert.equal(omar.summary, "Ilhan Omar says DOGE cuts to worker-safety agencies are wasteful, expensive, and harmful for workers.");
  assert.doesNotMatch(omar.summary, /disagrees that says/);
  assert.equal(omar.ok, true, JSON.stringify(omar.reasons));
  const hank = buildSummary(
    { title: "Criticizes the Supreme Court for not applying an enforceable code of conduct to itself", polarity: "support", issueKey: "scotus_ethics" },
    { name: "Hank Johnson" }
  );
  assert.equal(hank.summary, "Hank Johnson criticizes the Supreme Court for not applying an enforceable code of conduct to itself.");
  assert.equal(hank.ok, true, JSON.stringify(hank.reasons));
  assert.equal(buildSummary({ title: "Argues that Congress must reclaim its war powers", polarity: "support" }, { name: "Jane Doe" }).summary, "Jane Doe says Congress must reclaim its war powers.");
  assert.equal(buildSummary({ title: "Slammed the EPA for rolling back methane rules", polarity: "support" }, { name: "Jane Doe" }).summary, "Jane Doe slams the EPA for rolling back methane rules.");
});

console.log(String(pass) + " passed, " + String(fail) + " failed");
process.exit(fail ? 1 : 0);