#!/usr/bin/env node
// test-raw-ingest-score-gate.mjs — the score gate, hard stop and seen-ledger
// checkpoint of the raw-ingest crawler (netlify/lib/raw-ingest-score-gate.mjs,
// netlify/functions/raw-ingest-cron.mts).
//
// Pins: binary / PDF content is never scored (and still counts as fetched); an
// oversized page is scored on a bounded copy and logged; a page under the cap
// is scored unchanged; the seen ledger is saved during the pull; at the hard
// stop the run returns, a page still in flight is neither scored nor marked
// fetched, and the end steps still run.
//
//   node --experimental-strip-types scripts/test-raw-ingest-score-gate.mjs
//   (Node 22.6+ strips the .mts types itself; the flag is harmless otherwise.)
import { binaryReason, scoringBody, gateForScoring, gateLine, MAX_SCORE_BODY_CHARS } from "../netlify/lib/raw-ingest-score-gate.mjs";

let pass = 0, fail = 0;
const ok = (cond, name, detail = "") => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}${detail ? " — " + detail : ""}`); } };

// ── The gate, pure ──────────────────────────────────────────────────────────
const pdfBody = "%PDF-1.6\r%âãÏÓ\r\n150 0 obj\r<</Linearized 1>>\rstream\r\n" + "\u0001\u0002x\u0003\u0000�".repeat(4000);
ok(/content-type application\/pdf/.test(binaryReason({ content_type: "application/pdf", body: "hello" })), "a PDF content-type is binary");
ok(/%PDF-/.test(binaryReason({ content_type: "text/html", body: pdfBody })), "a %PDF- body under a text content-type is binary");
ok(/control/.test(binaryReason({ content_type: null, body: "abc\u0000\u0001\u0002�".repeat(500) })), "a body full of control characters is binary");
ok(binaryReason({ content_type: "text/html; charset=utf-8", body: "<p>I support the bill.</p>".repeat(100) }) === null, "an ordinary HTML page is not binary");
ok(binaryReason({ content_type: "application/json", body: '{"a":1}' }) === null, "JSON is not binary");

const small = "<html><head><title>T</title></head><body><p>I support it.</p></body></html>";
ok(scoringBody(small).body === small && !scoringBody(small).truncated, "a page under the cap passes unchanged");
const scripty = "<html><head><title>Kept title</title><script>" + "x".repeat(MAX_SCORE_BODY_CHARS) + "</script><script type=\"application/ld+json\">{\"datePublished\":\"2026-01-01\"}</script></head><body><p>I support it.</p></body></html>";
const sb = scoringBody(scripty);
ok(!sb.truncated && sb.stripped && sb.body.length < MAX_SCORE_BODY_CHARS, "an oversized page whose bulk is script is stripped, not cut");
ok(sb.body.includes("Kept title") && sb.body.includes("I support it.") && sb.body.includes("datePublished"), "stripping keeps the title, the text and JSON-LD");
const huge = "<html><head><title>Huge</title></head><body>" + "<p>Filler sentence about nothing.</p>".repeat(30000) + "</body></html>";
const hb = scoringBody(huge);
ok(hb.truncated && hb.body.length <= MAX_SCORE_BODY_CHARS && hb.body.startsWith("<html><head><title>Huge"), "a page still over the cap is cut at the cap, keeping its head");
ok(!/<[^>]*$/.test(hb.body), "the cut never ends inside a tag");

const rec = (body, extra = {}) => Object.freeze({ politician_id: "p", topic: "healthcare", source_id: "fresh-x", url: "https://p.house.gov/x", content_type: "text/html", body, ...extra });
const gPdf = gateForScoring(rec(pdfBody, { content_type: "application/pdf" }));
ok(!!gPdf.skip && /SKIP-UNREADABLE p\|healthcare\|fresh-x/.test(gateLine("stance-score", rec(""), gPdf)), "the gate skips a PDF and logs SKIP-UNREADABLE");
const gHuge = gateForScoring(rec(huge));
ok(gHuge.rec.body.length <= MAX_SCORE_BODY_CHARS && gHuge.rec.scored_body?.truncated === true && /TRUNCATED/.test(gateLine("stance-score", rec(huge), gHuge)), "the gate bounds an oversized page and logs TRUNCATED");
const sRec = rec(small);
ok(gateForScoring(sRec).rec === sRec && gateLine("stance-score", sRec, gateForScoring(sRec)) === null, "the gate hands a normal page through as the same object, with no log line");
const video = rec("\u0000".repeat(50) + huge, { type: "video" });
ok(gateForScoring(video).rec === video, "video / speech transcripts (rec.type set) are not gated");

// ── The crawler run ─────────────────────────────────────────────────────────
const fn = await import("../netlify/functions/raw-ingest-cron.mts");
const mem = () => {
  const data = new Map(); const writes = [];
  return {
    data, writes,
    async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async setJSON(k, v, o = {}) { if (o.onlyIfNew && data.has(k)) return { modified: false }; writes.push(k); data.set(k, JSON.parse(JSON.stringify(v))); return { modified: true }; },
    async list() { return { blobs: [...data.keys()].map((key) => ({ key })) }; },
  };
};
const PAGE = "<html><head><title>Rep. P on health care</title></head><body><p>I support lowering prescription drug prices for every family.</p></body></html>";
const respond = (url, body, type = "text/html; charset=utf-8", delay = 0) => async () => {
  if (delay) await new Promise((r) => setTimeout(r, delay));
  return { ok: true, status: 200, url, headers: new Map([["content-type", type]]), text: async () => body };
};
const src = (url, id) => ({ politician_id: "p", topic: "healthcare", url, source_type: "official press release", source_id: id });
const runWith = async (sources, routes, extra = {}) => {
  const rotationStore = mem(), lockerStore = mem(), store = mem(); const lines = [];
  const fetch = async (u) => (routes[u] ? routes[u]() : { ok: false, status: 404, url: u, headers: new Map(), text: async () => "" });
  const orig = console.log; console.log = () => {};
  try {
    const t = Date.now();
    const res = await fn.run({ sources, fetch, store, lockerStore, rotationStore, fresh: true, log: (l) => lines.push(l), ...extra });
    return { res, report: await res.json(), lines, rotationStore, store, ms: Date.now() - t };
  } finally { console.log = orig; }
};
const seenUrls = (s) => Object.keys(s.data.get("seen.json")?.urls || {});

{
  const PDF = "https://cms.gov/report.pdf", BIG = "https://p.house.gov/news", OK = "https://p.house.gov/health";
  const r = await runWith(
    [src(PDF, "fresh-pdf"), src(BIG, "fresh-big"), src(OK, "fresh-ok")],
    { [PDF]: respond(PDF, pdfBody, "application/pdf"), [BIG]: respond(BIG, huge), [OK]: respond(OK, PAGE) },
    { seenCheckpointMs: 0 },
  );
  ok(r.lines.some((l) => /stance-score: SKIP-UNREADABLE p\|healthcare\|fresh-pdf/.test(l)), "run: the PDF is logged SKIP-UNREADABLE");
  ok(!r.lines.some((l) => /stance-score: candidate .*report\.pdf/.test(l)), "run: the PDF is never scored");
  ok(r.lines.some((l) => /stance-score: TRUNCATED p\|healthcare\|fresh-big/.test(l)), "run: the oversized page is logged TRUNCATED");
  ok(r.lines.some((l) => /stance-score: candidate .*p\.house\.gov\/health"/.test(l)), "run: the normal page is scored");
  ok([...r.store.data.values()].some((v) => v.url === PDF && v.body_chars === pdfBody.length), "run: the PDF's raw record is still stored in full");
  const seen = seenUrls(r.rotationStore);
  ok(seen.length === 3, "run: all three pages (the PDF too) are in the seen ledger", JSON.stringify(seen));
  ok(r.report.score_gate?.unreadable === 1 && r.report.score_gate?.truncated === 1 && r.report.score_gate?.seen_checkpoints >= 1, "run: the report carries the gate tally and the checkpoints", JSON.stringify(r.report.score_gate));
  ok(r.rotationStore.writes.filter((k) => k === "seen.json").length >= 2, "run: the seen ledger is written during the pull, not only at the end");
  ok(r.lines.some((l) => /^raw-ingest: score gate — 1 unreadable/.test(l)), "run: one score-gate summary line");
  ok(!r.lines.some((l) => /HARD STOP/.test(l)), "run: no hard stop on a fast run");
}

{
  const FAST = "https://p.house.gov/fast", SLOW = "https://slow.house.gov/late";
  const r = await runWith(
    [src(FAST, "fresh-fast"), src(SLOW, "fresh-slow")],
    { [FAST]: respond(FAST, PAGE), [SLOW]: respond(SLOW, PAGE, "text/html", 1500) },
    { hardStopMs: 400, seenCheckpointMs: 0 },
  );
  ok(r.ms < 1400, "hard stop: the run returns at the hard stop, not when the slow page lands", `${r.ms} ms`);
  ok(r.lines.some((l) => /^raw-ingest: HARD STOP — .*1 page\(s\) still in flight/.test(l)), "hard stop: logged with the pages left in flight");
  ok(r.res.status === 207, "hard stop: the run answers 207 (some pages stored)", String(r.res.status));
  ok(r.lines.some((l) => /run duration|SLOW RUN/.test(l)), "hard stop: the end steps still run (duration line)");
  ok(seenUrls(r.rotationStore).some((u) => u.includes("p.house.gov/fast")), "hard stop: the finished page is in the seen ledger");
  ok(r.report.hard_stop?.pending === 1, "hard stop: the report names one pending page", JSON.stringify(r.report.hard_stop));
  await new Promise((res) => setTimeout(res, 1600));
  ok(r.lines.some((l) => /stance-score: DEFERRED p\|healthcare\|fresh-slow/.test(l)), "hard stop: the late page is logged DEFERRED");
  ok(!r.lines.some((l) => /stance-score: candidate .*slow\.house\.gov/.test(l)), "hard stop: the late page is not scored");
  ok(!seenUrls(r.rotationStore).some((u) => u.includes("slow.house.gov")), "hard stop: the late page is not marked fetched");
}

console.log(fail ? `✗ raw-ingest score gate: ${fail} failure(s), ${pass} passed` : `✓ raw-ingest score gate: ${pass} passed`);
process.exit(fail ? 1 : 0);
