#!/usr/bin/env node
import assert from "node:assert/strict";
import { evaluateCard } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE, runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { loadExisting, dbStore } from "../netlify/lib/pipeline-two-db.mjs";
import { loadSupportingCandidates, selectSupporting, effectiveAdminRows } from "../netlify/lib/pipeline-two-supporting.mjs";

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log("  ✓", name); }
  catch (e) { fail++; console.error("  ✗", name, "\n   ", e.stack); }
}

const pk = "roger_williams|econ_smallbiz";
const quote = "We must protect small businesses from burdensome rules.";
const card = (n = 1, o = {}) => ({
  personId: "roger_williams", issueKey: "econ_smallbiz", polarity: "support",
  title: "Small Business Support", quote, url: "https://williams.house.gov/media/statement-" + n,
  speakerCheck: "Williams", date: "2026-12-28", sourceLabel: "Official House page", ...o,
});
const reference = { ...REFERENCE, curatedPairs: new Set() };

function flatten(q) {
  if (!q) return { text: "", params: [] };
  let text = "";
  const params = [];
  for (const c of q.queryChunks || []) {
    if (c && Array.isArray(c.value) && c.constructor?.name === "StringChunk") text += c.value.join("");
    else if (c && Array.isArray(c.value) && !("encoder" in c)) text += c.value.join("");
    else if (c && c.queryChunks) {
      const inner = flatten(c); text += inner.text; params.push(...inner.params);
    } else {
      params.push(c && typeof c === "object" && "value" in c ? c.value : c);
      text += "$" + params.length;
    }
  }
  return { text, params };
}

function database() {
  return {
    live: [], intake: [], queries: [],
    async execute(q) {
      const { text, params } = flatten(q);
      this.queries.push({ text, params });
      if (/FROM pdx_stated_positions s\s+LEFT JOIN/.test(text)) return { rows: this.live };
      if (/FROM pdx_pipeline_two_intake WHERE decision IN/.test(text)) return { rows: this.intake.filter(r => r.review_status !== "rejected") };
      if (/UPDATE pdx_pipeline_two_intake/.test(text) || /INSERT INTO pdx_pipeline_two_intake/.test(text)) return { rows: this.allowWrite === false ? [] : [{ id: 2 }] };
      if (/FROM pdx_pipeline_two_intake i/.test(text)) return { rows: [] };
      throw new Error("unexpected query: " + text);
    },
  };
}
function row(id, direction, decision = "review", o = {}) {
  return {
    id, card_hash: "hash-" + id, politician_id: "roger_williams", issue_key: "econ_smallbiz",
    source_url: "https://williams.house.gov/media/earlier-" + id, source_label: "Earlier House page",
    source_date: "2026-12-01", stance: direction, quote: "An earlier statement.",
    decision, reasons: decision === "review" ? ["summary: needs review"] : [], review_status: "pending", ...o,
  };
}
async function intake(db, cards, options = {}) {
  const saved = [], published = [];
  const store = {
    saveIntake: async r => { saved.push(r); return { inserted: true, id: saved.length }; },
    publish: async r => { published.push(r); return { published: true, id: published.length }; },
  };
  const existing = await loadExisting(db);
  const out = await runIntake({ cards }, {
    ...existing, dryRun: false, store, reference,
    fetchImpl: async () => new Response(quote), ...options,
  });
  return { out, saved, published, decisions: out.results.map(r => r.decision) };
}

for (const decision of ["review", "published", "attached"]) {
  await t("earlier intake (" + decision + "), same direction: first verified card publishes and the next attaches", async () => {
    const db = database(); db.intake.push(row(1, "support", decision));
    const before = JSON.stringify(db.intake);
    const r = await intake(db, [card(1), card(2)]);
    assert.deepEqual(r.decisions, ["published", "attached"], JSON.stringify(r.out.results.map(x => x.reasons)));
    assert.equal(r.published.length, 1);
    assert.equal(r.out.results[0].conflict, null);
    assert.equal(JSON.stringify(db.intake), before);
  });
  await t("earlier intake (" + decision + "), conflicting direction: review with both sides", async () => {
    const db = database(); db.intake.push(row(1, "oppose", decision));
    const r = await intake(db, [card(1)]);
    assert.deepEqual(r.decisions, ["review"]);
    assert.equal(r.published.length, 0);
    assert.match(r.out.results[0].reasons.join(" "), /direction conflict: existing oppose, new support/);
    assert.equal(r.out.results[0].conflict.existing[0].quote, "An earlier statement.");
    assert.equal(r.out.results[0].conflict.incoming.stance, "support");
  });
}

await t("live pipeline card: same direction attaches and a conflict goes to review", async () => {
  for (const direction of ["support", "oppose"]) {
    const db = database();
    db.live.push({ politician_id: "roger_williams", issue_key: "econ_smallbiz", source_url: "https://williams.house.gov/media/live", status: "active", pipeline_label: "pipeline_two", stance: direction, text: "Live statement." });
    db.intake.push(row(1, direction, "published"));
    const r = await intake(db, [card(1)]);
    assert.deepEqual(r.decisions, [direction === "support" ? "attached" : "review"]);
    assert.equal(r.published.length, 0);
  }
});

await t("same batch, different sources: agreeing cards attach and conflicts go to review", async () => {
  const r = await intake(database(), [card(1), card(2), card(3, { polarity: "oppose", title: "Small Business Opposition", quote }), card(2)]);
  assert.deepEqual(r.decisions, ["published", "attached", "review", "duplicate"]);
  assert.match(r.out.results[2].reasons.join(" "), /direction conflict/);
  assert.equal(r.published.length, 1);
});

await t("independent review gates and withdrawn cards still prevent publishing", async () => {
  const db = database(); db.intake.push(row(1, "support"));
  let r = await intake(db, [card(1, { speakerCheck: "" })]);
  assert.deepEqual(r.decisions, ["review"]);
  assert.equal(r.published.length, 0);
  db.live.push({ politician_id: "roger_williams", issue_key: "econ_smallbiz", source_url: "https://williams.house.gov/media/withdrawn", status: "withdrawn", stance: "support" });
  r = await intake(db, [card(2)]);
  assert.deepEqual(r.decisions, ["review"]);
  assert.match(r.out.results[0].reasons.join(" "), /withdrawn/);
});

await t("an earlier card with no known direction remains in review", () => {
  const r = evaluateCard(card(1), {
    ...reference, sourceText: quote, sourceIsHtml: false,
    intakeRows: new Map([[pk, [{ sourceUrl: "https://williams.house.gov/media/unknown", decision: "review" }]]]),
  });
  assert.equal(r.decision, "review");
});

async function queuedDatabase() {
  const db = database();
  db.intake.push(row(1, "support"));
  for (const n of [1, 2]) {
    const { cardHash } = await import("../netlify/lib/pipeline-two-gates.mjs");
    db.intake.push(row(n + 1, "support", "review", {
      card_hash: cardHash("roger_williams", "econ_smallbiz", card(n).url, quote),
      source_url: card(n).url, quote,
      reasons: ["Pipeline Two already holds " + pk + " from another source"],
    }));
  }
  return db;
}

await t("queued cards can be retried only when requested", async () => {
  const db = await queuedDatabase();
  assert.deepEqual((await intake(db, [card(1), card(2)])).decisions, ["duplicate", "duplicate"]);
  const dry = await intake(db, [card(1), card(2)], { retryReview: true, dryRun: true });
  assert.deepEqual(dry.decisions, ["published", "attached"]);
  assert.equal(dry.saved.length, 0);
  const r = await intake(db, [card(1), card(2)], { retryReview: true });
  assert.deepEqual(r.decisions, ["published", "attached"]);
  assert.deepEqual(r.saved.map(x => x.retryId), [2, 3]);
  assert.equal(r.published.length, 1);
});

await t("retry keeps real conflicts and other review reasons in review", async () => {
  const db = await queuedDatabase();
  db.intake[0].stance = "oppose";
  let r = await intake(db, [card(1)], { retryReview: true });
  assert.deepEqual(r.decisions, ["review"]);
  assert.equal(r.out.results[0].conflict.type, "direction_conflict");

  db.intake[0].stance = "support";
  db.intake[1].reasons.push("speaker unresolved");
  r = await intake(db, [card(1)], { retryReview: true });
  assert.deepEqual(r.decisions, ["duplicate"]);

  db.intake[1].reasons.pop();
  db.intake[1].review_status = "rejected";
  r = await intake(db, [card(1)], { retryReview: true });
  assert.equal(r.out.results[0].retryId, undefined);
});

await t("retry updates the existing database row and does not publish if it lost a race", async () => {
  const db = await queuedDatabase();
  const r = await intake(db, [card(1)], { retryReview: true });
  const result = r.out.results[0];
  const saved = await dbStore(db).saveIntake(result, "retry");
  assert.deepEqual(saved, { inserted: true, id: 2 });
  const q = db.queries.at(-1).text;
  assert.match(q, /UPDATE pdx_pipeline_two_intake/);
  assert.doesNotMatch(q, /INSERT INTO/);
  assert.match(q, /review_status = 'pending'/);

  db.allowWrite = false;
  let published = 0;
  const store = dbStore(db);
  store.publish = async () => { published++; return { published: true }; };
  const out = await runIntake({ cards: [card(1)] }, {
    ...await loadExisting(db), dryRun: false, store, reference, retryReview: true,
    fetchImpl: async () => new Response(quote),
  });
  assert.equal(published, 0);
  assert.equal(out.writes.retrySkipped.length, 1);
});

await t("previously queued agreeing quotes are served once a matching live card exists", async () => {
  const legacy = {
    id: 2, politician_id: "jefferson_van_drew", issue_key: "sanctuary_cities", stance: "support",
    quote, source_url: card(1).url, source_label: "Official House page", source_lane: "speech",
    confidence: "0.95", decision: "review", review_status: "pending",
    reasons: ["Pipeline Two already holds jefferson_van_drew|sanctuary_cities from another source"],
    existing_stance: "support", existing_status: "active",
  };
  assert.equal(effectiveAdminRows([legacy], selectSupporting([legacy]))[0].decision, "attached");
  assert.equal(selectSupporting([{ ...legacy, existing_stance: "oppose" }]).length, 0);
  assert.equal(selectSupporting([{ ...legacy, reasons: [...legacy.reasons, "speaker unresolved"] }]).length, 0);
  const db = database();
  await loadSupportingCandidates(db);
  assert.match(db.queries[0].text, /from another source/);
});

console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
