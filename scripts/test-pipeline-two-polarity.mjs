import assert from "node:assert/strict";
import fs from "node:fs";
import { evaluateCard, punctuationDashes } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { canonicalPolarityMismatch } from "../netlify/lib/pipeline-two-polarity.mjs";

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fail++; console.error("  ✗ " + name + "\n" + e.stack); }
}
function run(o, extra = {}) {
  const card = { sourceType: "official government page", sourceLabel: "official government page",
    url: "https://example.gov/speech", speakerCheck: "Spoken by the politician", date: "2026-12-09", ...o };
  return evaluateCard(card, { ...REFERENCE, curatedPairs: new Set(), existingRows: new Map(),
    intakeRows: new Map(), batchSeen: new Map(), sourceText: card.quote, sourceIsHtml: false, ...extra });
}
const tariff = { personId: "johnny_olszewski", issueKey: "tariffs_prices", title: "Tariffs Squeezing Small Businesses",
  quote: "Small business owners are squeezed on the workforce side, too. Owners tell us the Trump tariffs forced them to take out loans and freeze hiring." };
const prison = { personId: "jayapal", issueKey: "private_prisons", title: "Opposes For-Profit Immigration Detention Centers",
  quote: "It means hearing from the families of the 56 people who have died in for-profit immigration detention centers." };

t("reversed directions on issues where support opposes a policy go to review", () => {
  for (const c of [tariff, prison]) {
    const r = run({ ...c, polarity: "oppose" });
    assert.equal(r.decision, "review", JSON.stringify(r));
    assert.equal(r.gates.direction, "review");
    assert.equal(r.stance, "oppose");
    assert.ok(r.reasons.some((x) => x.includes("possible reversed direction")));
  }
});
t("correct canonical directions publish with accurate summaries", () => {
  const a = run({ ...tariff, polarity: "support" });
  assert.equal(a.decision, "published", JSON.stringify(a.reasons));
  assert.equal(a.summary, "Johnny Olszewski, Jr. opposes tariffs squeezing small businesses.");
  const b = run({ ...prison, polarity: "support" });
  assert.equal(b.decision, "published", JSON.stringify(b.reasons));
  assert.equal(b.summary, "Pramila Jayapal opposes for-profit immigration detention centers.");
});
t("quotes and supplied summaries are checked independently of the title", () => {
  for (const c of [tariff, prison]) {
    const r = run({ ...c, title: "Government Policy", polarity: "oppose" });
    assert.equal(r.gates.direction, "review", JSON.stringify(r));
  }
  assert.ok(canonicalPolarityMismatch({ issueKey: "private_prisons", stance: "oppose", name: "Pramila Jayapal",
    summary: "Pramila Jayapal opposes for-profit immigration detention centers.", quote: "We discussed this yesterday." }));
});
t("reversed cards are not attached as supporting evidence", () => {
  const existingRows = new Map([["jayapal|private_prisons", { status: "active", stance: "oppose",
    sourceUrl: "https://example.gov/other", text: "Existing card" }]]);
  assert.equal(run({ ...prison, polarity: "oppose" }, { existingRows }).decision, "review");
});
t("other positions and ordinary issue keys keep their meaning", () => {
  const check = (issueKey, stance, title, quote = "") => canonicalPolarityMismatch({ issueKey, stance, title, quote });
  assert.equal(check("private_prisons", "oppose", "Supports Private Prisons"), null);
  assert.ok(check("private_prisons", "support", "Supports Private Prisons"));
  assert.equal(check("tariffs_prices", "oppose", "Supports Tariffs"), null);
  assert.equal(check("tariffs_prices", "mixed", "Tariffs Squeezing Small Businesses"), null);
  assert.equal(check("senate_filibuster", "support", "Keep the Senate Filibuster"), null);
  assert.equal(check("tariffs_growth", "support", "Supports Tariffs"), null);
  assert.equal(check("sanctuary_cities", "oppose", "Supports Sanctuary Cities"), null);
  assert.ok(check("sanctuary_cities", "oppose", "Opposes Sanctuary Cities"));
  assert.equal(check("private_prisons", "oppose", "Private Prisons", "I do not oppose private prisons."), null);
  assert.equal(check("private_prisons", "oppose", "Private Prisons", "I deny that people died because of private prisons."), null);
  assert.equal(check("tariffs_prices", "oppose", "Tariff Relief", "I oppose tariff relief."), null);
});
t("audit migration is limited to unchanged Pipeline Two cards", () => {
  const sql = fs.readFileSync(new URL("../netlify/database/migrations/20270101001105_pipeline_two_summary_audit.sql", import.meta.url), "utf8");
  const statements = sql.split("--> statement-breakpoint");
  assert.equal(statements.length, 4);
  for (const s of statements) {
    assert.doesNotMatch(s, /DELETE FROM|DROP |TRUNCATE /i);
    assert.match(s, /s\.pipeline_label = 'pipeline_two'/);
    assert.match(s, /s\.status = 'active'/);
  }
  for (const s of [statements[0], statements[3]]) {
    assert.match(s, /s\.id = i\.stated_position_id/);
    assert.match(s, /s\.quote = f\.quote/);
    assert.match(s, /s\.text = f\.old_summary/);
  }
  for (const text of [
    "Johnny Olszewski, Jr. says tariffs are squeezing small businesses and forcing them to borrow money and stop hiring.",
    "Pramila Jayapal criticizes for-profit immigration detention centers where people have died and basic detention standards are not enforced.",
    "Andy Biggs wants E-Verify required for anyone applying for a commercial driver's license."
  ]) {
    assert.ok(sql.includes(text.replaceAll("'", "''")));
    assert.deepEqual(punctuationDashes(text), []);
  }
});
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
