#!/usr/bin/env node
// pipeline-two-intake.mjs — local Pipeline Two intake (dry run by default)
//
// Runs staged drip cards through exactly the gates the intake function uses
// (netlify/lib/pipeline-two-intake-core.mjs → pipeline-two-gates.mjs) and
// prints published / review / rejected / duplicate counts with reasons.
//
//   node scripts/pipeline-two-intake.mjs FILE.json [FILE2.json ...] [--out results.json]
//   node scripts/pipeline-two-intake.mjs --post URL FILE.json      (send to the intake endpoint)
// Add --retry-review to reevaluate pending cards previously held only because
// earlier Pipeline Two intake had the same person and issue, or cards rejected
// only because their quote or speaker could not be verified.
//
// The default is a dry run: sources are fetched, gates run, nothing is written
// anywhere. When a database is available (NETLIFY_DB_URL, or --db-env NAME for
// another variable holding a connection string) the dry run reads
// pdx_stated_positions and pdx_pipeline_two_intake, read-only, so duplicates
// are checked against live rows too. Without one it says so, and dedupe covers
// curated cards and the batch only. --post sends the cards to a Deploy Preview intake endpoint, which
// writes only that preview's database branch; it needs PIPELINE_TWO_INTAKE_TOKEN
// in the environment.
import fs from "node:fs";
import { runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";

const args = process.argv.slice(2);
const files = [];
let out = null, post = null, dbEnv = "NETLIFY_DB_URL", retryReview = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--retry-review") retryReview = true;
  else if (args[i] === "--out") out = args[++i];
  else if (args[i] === "--post") post = args[++i];
  else if (args[i] === "--db-env") dbEnv = args[++i];
  else files.push(args[i]);
}
if (!files.length) {
  console.error("usage: node scripts/pipeline-two-intake.mjs FILE.json [...] [--out results.json] [--post URL]");
  process.exit(2);
}

// Read-only load of live rows for dedupe. Never writes.
async function liveRows() {
  const cs = process.env[dbEnv];
  if (!cs) return { note: `live DB rows NOT checked: ${dbEnv} is not set, so dedupe covers curated cards and this batch only`, existingRows: new Map(), intakeRows: new Map() };
  const pg = (await import("pg")).default;
  const client = new pg.Client({ connectionString: cs });
  try {
    await client.connect();
    await client.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY");
    const existingRows = new Map();
    for (const r of (await client.query("SELECT politician_id, issue_key, source_url, source_label, status, pipeline_label, stance, text, quote FROM pdx_stated_positions")).rows) {
      existingRows.set(`${r.politician_id}|${r.issue_key}`, { sourceUrl: r.source_url, sourceLabel: r.source_label, status: r.status, pipelineLabel: r.pipeline_label, stance: r.stance, text: r.text, quote: r.quote, date: null });
    }
    const intakeRows = new Map();
    try {
      for (const r of (await client.query("SELECT id, card_hash, politician_id, issue_key, source_url, source_label, source_date, stance, quote, decision, reasons, review_status FROM pdx_pipeline_two_intake WHERE decision IN ('published','attached','review') AND review_status <> 'rejected' ORDER BY id")).rows) {
        const k = `${r.politician_id}|${r.issue_key}`;
        if (!intakeRows.has(k)) intakeRows.set(k, []);
        intakeRows.get(k).push({ id: r.id, cardHash: r.card_hash, sourceUrl: r.source_url, sourceLabel: r.source_label, date: r.source_date, stance: r.stance, quote: r.quote, decision: r.decision, reasons: r.reasons, reviewStatus: r.review_status });
      }
    } catch { /* intake table not migrated yet */ }
    return { note: `live DB rows checked (read-only, from ${dbEnv}): ${existingRows.size} stated-position rows, ${intakeRows.size} Pipeline Two pairs`, existingRows, intakeRows };
  } catch (e) {
    return { note: `live DB rows NOT checked: ${dbEnv} is set but could not be read (${String(e.message).slice(0, 120)})`, existingRows: new Map(), intakeRows: new Map() };
  } finally {
    await client.end().catch(() => {});
  }
}
const live = post ? null : await liveRows();
if (live) console.error(live.note);
const sharedBatch = new Map();

const laneOfFile = (f) => (/yt-drip/.test(f) ? "youtube" : /govinfo-drip/.test(f) ? "govinfo_hearing" : null);
const all = [];
const perFile = {};
for (const f of files) {
  const body = JSON.parse(fs.readFileSync(f, "utf8"));
  if (post) {
    const token = process.env.PIPELINE_TWO_INTAKE_TOKEN;
    if (!token) { console.error("PIPELINE_TWO_INTAKE_TOKEN is not set"); process.exit(2); }
    const cards = Array.isArray(body) ? body : body.cards;
    const destination = new URL(post);
    if (retryReview) destination.searchParams.set("retryReview", "1");
    const res = await fetch(destination, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ cards, lane: laneOfFile(f), batch: f.split("/").pop() }) });
    const json = await res.json().catch(() => ({}));
    console.log(f, res.status, JSON.stringify(json.summary || json));
    perFile[f] = json;
    continue;
  }
  const r = await runIntake(body, { dryRun: true, lane: laneOfFile(f), existingRows: live.existingRows, intakeRows: live.intakeRows, batchSeen: sharedBatch, retryReview });
  perFile[f] = { summary: r.summary };
  for (const x of r.results) all.push({ file: f, ...x });
}
if (!post) {
  const counts = { total: all.length, published: 0, attached: 0, review: 0, rejected: 0, duplicate: 0 };
  for (const r of all) counts[r.decision]++;
  console.log(JSON.stringify({ dryRun: true, liveDb: live.note, counts, perFile: Object.fromEntries(Object.entries(perFile).map(([f, v]) => [f, v.summary])) }, null, 2));
  for (const r of all.filter((r) => r.decision !== "published")) console.log(`${r.decision}\t${r.personId}|${r.issueKey}\t${r.lane}\t${r.reasons.join("; ")}`);
  if (out) fs.writeFileSync(out, JSON.stringify({ dryRun: true, liveDb: live.note, counts, results: all }, null, 2) + "\n");
} else if (out) fs.writeFileSync(out, JSON.stringify(perFile, null, 2) + "\n");
