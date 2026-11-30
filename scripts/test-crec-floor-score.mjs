#!/usr/bin/env node
// test-crec-floor-score.mjs — log-only stance scoring of stored floor remarks.
// Runs the real pass (netlify/lib/crec-floor-score.mjs → the existing scorer)
// over canned remarks. No network, no database.
//   node scripts/test-crec-floor-score.mjs
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { reflow, remarkRecord, scoreRemark, runCrecScore, scoreSummaryLine } from "../netlify/lib/crec-floor-score.mjs";
import { primarySourceKind } from "../netlify/lib/stance-score-core.mjs";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const ROOT = new URL("..", import.meta.url);
const gtFiles = readdirSync(new URL("db/", ROOT)).filter((f) => /ground-truth/.test(f));
const hashAll = () => Object.fromEntries(gtFiles.map((f) => [f, createHash("sha256").update(readFileSync(new URL("db/" + f, ROOT))).digest("hex")]));
const before = hashAll();

const URL0 = "https://www.govinfo.gov/content/pkg/CREC-2026-11-19/html/CREC-2026-11-19-pt1-PgS5797-2.htm";
const remark = (id, politicianId, rawText, extra = {}) => ({ id, politicianId, rawText, recordDate: "2026-11-19", chamber: "senate", granuleTitle: "Prescription Drug Prices", sourceUrl: URL0, fetchedAt: new Date("2026-11-20T00:00:00Z"), ...extra });
const CLEAR_TEXT = `Mr. President, I rise today because families in my State cannot afford
their prescription drugs.
  I support lowering prescription drug prices, and I will vote to cap the
cost of insulin at $35 a month for every American.
  I urge my colleagues to support capping prescription drug costs.`;
const NONE_TEXT = `Mr. President, I ask unanimous consent that the order for the quorum
call be rescinded.`;

// 1. Shape
{
  const f = reflow("Mr. President, a line\nwrapped here.\n  Next para\ncontinues.");
  ok(f === "Mr. President, a line wrapped here.\n\nNext para continues.", "hard-wrapped Record text is re-flowed into paragraphs");
  const rec = remarkRecord(remark(7, "sanders", CLEAR_TEXT));
  ok(rec.politician_id === "sanders" && rec.url === URL0 && rec.source_id === "discovered-crec-7", "raw record carries politician, source URL and an untargeted id");
  ok(primarySourceKind(rec.source_type, rec.url) === "floor_speech", "the scorer reads it as a floor speech (R8 source rule)");
}
// 2. Scoring + logging
{
  const lines = [];
  const out = scoreRemark(remark(1, "sanders", CLEAR_TEXT), { log: (l) => lines.push(l) });
  ok(out.status === "scored" && out.clear.length >= 1, "a clear first-person statement yields a clear candidate");
  const cand = lines.filter((l) => l.startsWith("crec-score: candidate "));
  ok(cand.length === out.clear.length && cand.length >= 1, "one candidate line per clear candidate");
  const j = JSON.parse(cand[0].slice("crec-score: candidate ".length));
  ok(j.politician_id === "sanders" && j.topic && j.position && typeof j.confidence === "number" && j.reason, "candidate line has politician, topic, position, confidence, reason");
  ok(!lines.some((l) => /^stance-score: (?:candidate|cross-topic)/.test(l)), "the scorer's own per-topic detail lines are not echoed");

  const quiet = [];
  const none = scoreRemark(remark(2, "thune", NONE_TEXT), { log: (l) => quiet.push(l) });
  ok(none.status === "scored" && none.clear.length === 0 && !quiet.some((l) => l.startsWith("crec-score: candidate")), "procedural remark: scored, no candidate line");

  const other = scoreRemark(remark(3, "thune", `Mr. President, Senator Smith said, "I support capping insulin at $35."
  I yield the floor.`), { log: () => {} });
  ok(other.clear.every((c) => c.politician_id === "thune"), "candidates are always the remark's own speaker");

  const skipped = scoreRemark(remark(4, null, CLEAR_TEXT), { log: (l) => ok(false, "unlinked remark must not log: " + l) });
  ok(skipped.status === "skipped", "unlinked remark is skipped, not scored");

  const bad = scoreRemark({ ...remark(5, "sanders", CLEAR_TEXT), sourceUrl: undefined, get rawText() { throw new Error("boom"); } }, { log: () => {} });
  ok(bad.status === "error", "a scorer failure is contained and reported as an error");
}
// 3. Pass + cursor
{
  const stored = [remark(1, "sanders", CLEAR_TEXT), remark(2, "thune", NONE_TEXT), remark(3, null, CLEAR_TEXT), remark(4, "sanders", CLEAR_TEXT)];
  const snapshot = JSON.stringify(stored);
  const repo = { remarksAfter: async (id, n) => stored.filter((r) => r.id > id).slice(0, n) };
  const lines = [];
  const r1 = await runCrecScore({ repo, state: null, batch: 2, log: (l) => lines.push(l) });
  ok(r1.report.read === 4 && r1.report.scored === 3 && r1.report.skippedUnlinked === 1, "every stored remark read; unlinked skipped");
  ok(r1.report.clear === 2 && r1.state.lastId === 4 && !r1.report.more, "two clear remarks; cursor at the last remark");
  ok(JSON.stringify(stored) === snapshot, "stored remarks are not altered");
  const s = scoreSummaryLine(r1.report);
  ok(/remarks scored 3, clear position 2/.test(s) && /Log only/.test(s), "summary line: scored + clear counts");
  console.log("  " + s);
  const r2 = await runCrecScore({ repo, state: r1.state, log: () => {} });
  ok(r2.report.read === 0, "next pass starts after the cursor (nothing re-scored)");
  const r3 = await runCrecScore({ repo: { remarksAfter: async () => { throw new Error("db down"); } }, state: { lastId: 2 }, log: () => {} });
  ok(r3.report.errors === 1 && r3.state.lastId === 2, "read failure: counted, cursor unchanged");
  const r4 = await runCrecScore({ repo, state: null, budgetMs: -1, log: () => {} });
  ok(r4.report.read === 0 && r4.state.lastId === 0, "out of time: nothing skipped past");
}
// 4. Scope guards (no writes anywhere)
{
  const src = ["netlify/lib/crec-floor-score.mjs", "netlify/lib/crec-floor-score-db.ts", "netlify/functions/crec-floor-score-cron.mts"]
    .map((f) => readFileSync(new URL(f, ROOT), "utf8").replace(/^\s*\/\/.*$/gm, "")).join("\n");
  ok(!/writeFile|appendFile|maybeWriteLockerItem|evidence-locker|\.insert\(|\.update\(|\.delete\(/.test(src), "no file, Locker or table writes in the scoring pass");
  ok(!/ground-truth|scoreWithGroundTruthFile/.test(src), "the scoring pass never reads or writes a ground-truth file");
  const setters = [...src.matchAll(/getStore\(([^)]*)\)/g)].map((m) => m[1]);
  ok(setters.every((x) => x === "SCORE_STATE_STORE"), "the only Blobs store touched is the pass's own cursor");
  const ingest = readFileSync(new URL("netlify/functions/crec-floor-cron.mts", ROOT), "utf8");
  ok(!/score/i.test(ingest.replace(/^\s*\/\/.*$/gm, "")), "the ingest job does not call the scorer");
}
const after = hashAll();
ok(gtFiles.length > 0 && gtFiles.every((f) => before[f] === after[f]), `ground-truth files byte-for-byte unchanged (${gtFiles.length} files)`);

console.log(`test-crec-floor-score: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
