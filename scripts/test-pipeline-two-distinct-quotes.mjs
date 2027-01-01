#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { PgDialect } from "drizzle-orm/pg-core";
import { evaluateCard, cardHash } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE, runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { dbStore } from "../netlify/lib/pipeline-two-db.mjs";
import { appendSupportingSource } from "../netlify/lib/pipeline-two-supporting.mjs";

const pid = "roger_williams", key = "econ_smallbiz", pk = pid + "|" + key;
const url = "https://williams.house.gov/media/small-business";
const first = "We must protect small businesses from burdensome rules.";
const second = "Small businesses need affordable loans to hire more workers.";
const variant = "  “WE MUST protect small businesses,\n from burdensome   rules!”  ";
const card = (quote = second, o = {}) => ({
  personId: pid, issueKey: key, polarity: "support",
  title: "Small Business Support", quote, url, speakerCheck: "Williams",
  date: "2026-12-28", sourceLabel: "Official House page", ...o,
});
const live = (direction = "support", o = {}) => new Map([[pk, {
  sourceUrl: url, quote: first, sourceLabel: "Official House page", status: "active",
  pipelineLabel: "pipeline_two", stance: direction, text: first, date: "2026-12-01", evidence: [], ...o,
}]]);
const curated = (direction = "support") => ({
  curatedPairs: new Set([pk]),
  curatedDirections: new Map([[pk, direction]]),
  curatedEvidence: new Map([[pk, [{ stance: direction, quote: first, sourceUrl: url, sourceLabel: "Official House page", date: "2026-12-01" }]]]),
  curatedCitations: new Map(),
});
const evaluate = (c = card(), extra = {}) => evaluateCard(c, {
  ...REFERENCE, curatedPairs: new Set(), curatedEvidence: new Map(), curatedCitations: new Map(),
  existingRows: new Map(), intakeRows: new Map(), batchSeen: new Map(),
  sourceText: first + " " + second + " " + variant, sourceIsHtml: false, ...extra,
});
let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log("  ✓", name); }
  catch (e) { fail++; console.error("  ✗", name, "\n", e.stack); }
}

for (const [name, context] of [
  ["live card", (d = "support") => ({ existingRows: live(d) })],
  ["live additional evidence", (d = "support") => ({ existingRows: live(d, { sourceUrl: url + "-main", evidence: [{ link: url, excerpt: first }] }) })],
  ["curated card", (d = "support") => curated(d)],
  ["earlier attached evidence", (d = "support") => ({
    existingRows: live(d, { sourceUrl: url + "-main", quote: "An earlier statement." }),
    intakeRows: new Map([[pk, [{ sourceUrl: url, quote: first, stance: d, decision: "attached" }]]]),
  })],
]) {
  await t(name + ": distinct quote attaches, normalized repeat is duplicate, conflict goes to review", () => {
    const agree = context();
    const before = structuredClone(agree);
    const added = evaluate(card(), agree);
    assert.equal(added.decision, "attached", JSON.stringify(added.reasons));
    assert.equal(evaluate(card(variant), context()).decision, "duplicate");
    const conflict = evaluate(card(), context("oppose"));
    assert.equal(conflict.decision, "review", JSON.stringify(conflict.reasons));
    assert.equal(conflict.conflict?.type, "direction_conflict");
    assert.deepEqual(agree, before);
  });
}

await t("same batch publishes the first quote, attaches a different quote, and deduplicates repeats", async () => {
  const out = await runIntake({ cards: [card(first), card(second), card(variant)] }, {
    dryRun: true, reference: { ...REFERENCE, curatedPairs: new Set() },
    fetchImpl: async () => new Response(first + " " + second + " " + variant),
  });
  assert.deepEqual(out.results.map(r => r.decision), ["published", "attached", "duplicate"], JSON.stringify(out.results.map(r => r.reasons)));
  const batchSeen = new Map();
  evaluate(card(first), { batchSeen });
  const conflicting = evaluate(card(second, { polarity: "oppose", title: "Opposes Small Business Support" }), { batchSeen });
  assert.equal(conflicting.decision, "review", JSON.stringify(conflicting.reasons));
});

await t("prior review cards and withdrawn cards keep their protections", () => {
  const intakeRows = new Map([[pk, [{ sourceUrl: url, quote: first, stance: "oppose", decision: "review" }]]]);
  assert.equal(evaluate(card(), { intakeRows }).decision, "review");
  assert.equal(evaluate(card(variant), { intakeRows }).decision, "duplicate");
  const withdrawn = evaluate(card(), { existingRows: live("support", { status: "withdrawn" }) });
  assert.equal(withdrawn.decision, "review");
  assert.match(withdrawn.reasons.join(" "), /withdrawn/);
});

await t("speaker, verbatim quote and primary-source gates still apply", () => {
  const hearing = "https://www.govinfo.gov/content/pkg/CHRG-119shrg63970/html/CHRG-119shrg63970.htm";
  const wrongSpeaker = evaluate(card(second, { url: hearing }), {
    lane: "govinfo_hearing", existingRows: live("support", { sourceUrl: hearing }),
    sourceText: "Mr. Smith. " + second,
  });
  assert.notEqual(wrongSpeaker.decision, "attached");
  assert.notEqual(wrongSpeaker.decision, "published");
  assert.equal(evaluate(card("This fabricated statement does not appear anywhere."), { existingRows: live() }).decision, "rejected");
  const news = "https://www.nytimes.com/2026/12/28/business/small-business.html";
  const secondary = evaluate(card(second, { url: news }), { existingRows: live("support", { sourceUrl: news }) });
  assert.equal(secondary.decision, "rejected", JSON.stringify(secondary.reasons));
  assert.equal(evaluate(card(second, { speakerCheck: "" }), { existingRows: live() }).decision, "review");
});

// Execute the generated intake writes against a real database with the same
// column uniqueness as Postgres. SQLite needs only the casts adapted.
const dialect = new PgDialect();
await t("database stores distinct quotes from one URL and recovers only unreviewed old duplicates", async () => {
  const migration = fs.readFileSync(new URL("../netlify/database/migrations/20270101001089_pipeline_two_intake.sql", import.meta.url), "utf8");
  assert.ok(migration.includes('CREATE UNIQUE INDEX "pdx_pipeline_two_intake_card_hash_unique" ON "pdx_pipeline_two_intake" ("card_hash")'));
  const sqlite = new DatabaseSync(":memory:");
  try {
    sqlite.exec([
      "CREATE TABLE pdx_pipeline_two_intake (",
      "id INTEGER PRIMARY KEY AUTOINCREMENT, card_hash TEXT NOT NULL UNIQUE, pipeline_label TEXT,",
      "source_lane TEXT, politician_id TEXT, issue_key TEXT, stance TEXT, quote TEXT,",
      "summary TEXT, title TEXT, source_url TEXT, source_label TEXT, source_date TEXT,",
      "confidence REAL, decision TEXT, reasons TEXT, gates TEXT, speaker TEXT, ground_truth TEXT,",
      "batch TEXT, conflict TEXT, review_status TEXT DEFAULT 'pending', review_note TEXT,",
      "reviewed_by TEXT, reviewed_at TEXT, stated_position_id INTEGER, updated_at TEXT)"
    ].join("\n"));
    const db = { async execute(q) {
      const compiled = dialect.sqlToQuery(q);
      const text = compiled.sql.replace(/::jsonb/g, "").replace(/\bnow\(\)/g, "CURRENT_TIMESTAMP")
        .replace(/\$(\d+)/g, "?$1");
      return { rows: sqlite.prepare(text).all(...compiled.params) };
    } };
    const store = dbStore(db);
    let published = 0;
    store.publish = async () => { published++; throw new Error("existing card must not be overwritten"); };

    const third = "Independent shops should have a stronger voice in Congress.";
    const old = evaluate(card(third), { sourceText: third });
    await store.saveIntake({ ...old, decision: "duplicate", reasons: ["already a live card from the same source"] }, "old");

    const source = [first, second, third].join(" ");
    const reference = { ...REFERENCE, ...curated() };
    const before = structuredClone([...reference.curatedEvidence]);
    const out = await runIntake({ cards: [card(second), card(third)] }, {
      dryRun: false, store, reference, fetchImpl: async () => new Response(source),
    });
    assert.deepEqual(out.results.map(r => r.decision), ["attached", "attached"], JSON.stringify(out.results.map(r => r.reasons)));
    assert.equal(out.writes.intakeRows, 2);
    assert.equal(published, 0);
    assert.deepEqual([...reference.curatedEvidence], before);
    const rows = sqlite.prepare("SELECT * FROM pdx_pipeline_two_intake ORDER BY id").all();
    assert.equal(rows.length, 2);
    assert.ok(rows.every(r => r.decision === "attached" && r.source_url === url));
    assert.deepEqual(rows.map(r => r.quote), [third, second]);
    assert.equal(rows[0].id, 1);

    let served = { issueKey: key, sources: [{ link: url, excerpt: first }] };
    for (const r of rows) served = appendSupportingSource(served, { link: r.source_url, url: r.source_url, excerpt: r.quote });
    assert.deepEqual(served.sources.map(s => s.excerpt), [first, third, second]);
    assert.equal(appendSupportingSource(served, { link: url, excerpt: second.toUpperCase() + "!" }), served);

    assert.equal((await store.saveIntake(out.results[0], "again")).inserted, false);

    const protectedCases = [
      { decision: "attached" },
      { decision: "review" },
      { decision: "published" },
      { decision: "rejected" },
      { review_status: "rejected", reviewed_by: "curator" },
      { review_status: "approved", reviewed_at: "2026-12-31" },
      { review_note: "Reviewed by curator" },
      { reasons: JSON.stringify(["another duplicate reason"]) },
    ];
    let n = 0;
    for (const changes of protectedCases) {
      const q = "A separate protected statement number " + (++n) + " about small businesses.";
      const result = { ...out.results[0], quote: q, cardHash: cardHash(pid, key, url, q) };
      await store.saveIntake({ ...result, decision: "duplicate", reasons: ["already a live card from the same source"] }, "old");
      for (const [column, value] of Object.entries(changes))
        sqlite.prepare("UPDATE pdx_pipeline_two_intake SET " + column + " = ? WHERE card_hash = ?").run(value, result.cardHash);
      const stored = () => sqlite.prepare("SELECT * FROM pdx_pipeline_two_intake WHERE card_hash = ?").get(result.cardHash);
      const previous = stored();
      assert.equal((await store.saveIntake(result, "retry")).inserted, false, JSON.stringify(changes));
      assert.deepEqual(stored(), previous);
    }
  } finally { sqlite.close(); }
});

console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
