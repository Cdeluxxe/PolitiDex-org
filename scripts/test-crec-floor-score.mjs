#!/usr/bin/env node
// test-crec-floor-score.mjs — stance scoring of stored floor remarks and the
// promotion of clear reads into the Evidence Locker (in-memory store).
// Runs the real pass (netlify/lib/crec-floor-score.mjs → the existing scorer)
// over canned remarks. No network, no database.
//   node scripts/test-crec-floor-score.mjs
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { reflow, remarkRecord, scoreRemark, runCrecScore, scoreSummaryLine } from "../netlify/lib/crec-floor-score.mjs";
import { primarySourceKind } from "../netlify/lib/stance-score-core.mjs";
import { makePromoter, isPromotable, lockerRawForRemark } from "../netlify/lib/crec-floor-promote.mjs";
import { maybeWriteLockerItem } from "../netlify/lib/evidence-locker-core.mjs";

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
// 4. Promotion into the Evidence Locker (in-memory store)
{
  const memStore = () => {
    const m = new Map();
    return {
      m,
      get: async (k) => (m.has(k) ? JSON.parse(m.get(k)) : null),
      setJSON: async (k, v, o) => { if (o?.onlyIfNew && m.has(k)) return { modified: false }; m.set(k, JSON.stringify(v)); return { modified: true }; },
      list: async ({ prefix = "" } = {}) => ({ blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }),
    };
  };
  const store = memStore();
  const stored = [remark(1, "sanders", CLEAR_TEXT, { speakerLabel: "Mr. SANDERS", speakerName: "Bernard Sanders" }), remark(2, "thune", NONE_TEXT), remark(3, null, CLEAR_TEXT)];
  const snapshot = JSON.stringify(stored);
  const repo = { remarksAfter: async (id, n) => stored.filter((r) => r.id > id).slice(0, n) };
  const lines = [];
  const promote = makePromoter({ store, gt: null, flags: null, log: (l) => lines.push(l) });
  const r = await runCrecScore({ repo, state: null, promote, log: (l) => lines.push(l) });
  ok(r.report.promote && r.report.promoted >= 1 && r.report.promoteErrors === 0, `clear floor-speech read promoted (${r.report.promoted})`);
  ok(store.m.size === r.report.promoted, "one Locker item per promoted candidate");
  const [key, txt] = [...store.m.entries()][0];
  const item = JSON.parse(txt);
  ok(key.startsWith("sanders/") && item.link === URL0 && item.stated_position === true && item.primary_kind === "floor_speech", "first-party floor-speech item on the remark's source URL");
  ok(item.statement_date === "2026-11-19" && item.statement_date_source === "source_metadata", "statement date is the remark's Record date");
  const fr = item.floor_remark || {};
  ok(fr.remark_id === 1 && fr.record_date === "2026-11-19" && fr.chamber === "senate" && fr.speaker === "Bernard Sanders" && fr.source_url === URL0, "floor_remark carries remark id, date, chamber, speaker, URL");
  ok(fr.position === item.position && fr.confidence === item.confidence && typeof fr.reason === "string" && fr.reason, "floor_remark carries the scorer's position, confidence, reason");
  ok(["strong", "weak"].includes(item.strength), "only clear reads at the Locker's thresholds are promoted");
  ok(r.report.promotedItems[0].key === key && r.report.promotedItems[0].remark_id === 1, "promoted item reported for the admin card");
  ok(/Evidence Locker: \d+ promoted/.test(scoreSummaryLine(r.report)), "summary line reports promotion");
  ok(JSON.stringify(stored) === snapshot, "stored remarks are not altered by promotion");

  // Same writer, same decision: a direct write of the same candidate agrees.
  const out = scoreRemark(stored[0], { log: () => {} });
  const direct = memStore();
  const w = await maybeWriteLockerItem(out.clear[0], lockerRawForRemark(stored[0], out.rec), { store: direct, log: () => {} });
  ok(w.written && direct.m.has(key), "promotion goes through the unchanged Locker writer (same key)");

  // Thresholds
  ok(!isPromotable({ position: "support", confidence: 0.1, sources: [{ excerpt: "x", statements: [] }] }), "low-confidence read is not promotable");
  ok(!isPromotable({ position: "mixed", confidence: 0.9, sources: [{ excerpt: "x" }] }), "a mixed read is not promotable");

  // Ground truth disagreement blocks promotion (read-only index).
  const gtStore = memStore();
  const c0 = out.clear[0];
  const gtIdx = new Map([[`${c0.politician_id}|${c0.topic}`, { position: c0.position === "support" ? "oppose" : "support", stance_id: "gt-test" }]]);
  const p2 = await makePromoter({ store: gtStore, gt: gtIdx, log: () => {} })(stored[0], out.rec, [c0]);
  ok(p2.promoted.length === 0 && gtStore.m.size === 0, "a read that contradicts locked ground truth is not promoted");

  // A failing Locker store never throws and never stops the pass.
  const broken = { get: async () => { throw new Error("blobs down"); }, setJSON: async () => { throw new Error("blobs down"); }, list: async () => ({ blobs: [] }) };
  const r5 = await runCrecScore({ repo, state: null, promote: makePromoter({ store: broken, log: () => {} }), log: () => {} });
  ok(r5.report.promoteErrors >= 1 && r5.report.promoted === 0 && r5.state.lastId === 3 && r5.report.scored === 2, "Locker failure: counted, pass and cursor carry on");
  const r6 = await runCrecScore({ repo, state: null, promote: async () => { throw new Error("boom"); }, log: () => {} });
  ok(r6.report.promoteErrors === 1 && r6.state.lastId === 3, "a throwing promote step is contained");
}
// 5. Scope guards
{
  const src = ["netlify/lib/crec-floor-score.mjs", "netlify/lib/crec-floor-promote.mjs", "netlify/lib/crec-floor-score-db.ts", "netlify/functions/crec-floor-score-cron.mts"]
    .map((f) => readFileSync(new URL(f, ROOT), "utf8").replace(/^\s*\/\/.*$/gm, "")).join("\n");
  ok(!/writeFile|appendFile|\.insert\(|\.update\(|\.delete\(/.test(src), "no file or table writes in the scoring / promotion pass");
  ok(!/ground-truth\.json|scoreWithGroundTruthFile/.test(src), "no ground-truth file is opened by the pass (only the locked read-only index)");
  const stores = [...src.matchAll(/getStore\(([^)]*)\)/g)].map((m) => m[1]);
  ok(stores.every((x) => x === "SCORE_STATE_STORE" || x === "LOCKER_STORE_NAME"), "Blobs stores touched: the pass's own state and the Evidence Locker");
  const ingest = readFileSync(new URL("netlify/functions/crec-floor-cron.mts", ROOT), "utf8");
  ok(!/score|locker/i.test(ingest.replace(/^\s*\/\/.*$/gm, "")), "the ingest job does not call the scorer or the Locker");
}
const after = hashAll();
ok(gtFiles.length > 0 && gtFiles.every((f) => before[f] === after[f]), `ground-truth files byte-for-byte unchanged (${gtFiles.length} files)`);

console.log(`test-crec-floor-score: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
