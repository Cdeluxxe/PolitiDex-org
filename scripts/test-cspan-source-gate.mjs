#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-cspan-source-gate.mjs — C-SPAN is not a source
//
// Discovery no longer searches the C-SPAN YouTube channel. Promotion and
// serving skip C-SPAN-sourced evidence the same way #1353 skipped foreign
// pages: at serve time, with no production writes. Only the C-SPAN label,
// channel, or c-span.org host is gated; other YouTube channels are untouched.
//
//   node scripts/test-cspan-source-gate.mjs
// ═══════════════════════════════════════════════════════════════════════════
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const PO = await imp("netlify/lib/page-ownership.mjs");
const EL = await imp("netlify/lib/evidence-locker-core.mjs");
const SP = await imp("netlify/lib/stated-positions-core.mjs");
const vs = await imp("netlify/lib/raw-ingest-video.mjs");
const social = await imp("netlify/lib/raw-ingest-social.mjs");
const vt = await imp("netlify/lib/video-transcripts.mjs");
const worker = await import(pathToFileURL(path.join(root, "netlify/functions/video-transcribe.mts")).href);

let pass = 0; const fails = [];
async function t(name, fn) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e).split("\n").join("\n     ")}`); }
}
const quiet = async (f) => {
  const orig = console.log; const lines = [];
  console.log = (...a) => lines.push(a.join(" "));
  try { return { value: await f(), lines }; } finally { console.log = orig; }
};
function memStore() {
  const data = new Map(); let n = 0; const etags = new Map();
  return {
    data,
    async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async getWithMetadata(k) { return data.has(k) ? { data: JSON.parse(JSON.stringify(data.get(k))), etag: etags.get(k) } : null; },
    async setJSON(k, v, o = {}) {
      if (o.onlyIfNew && data.has(k)) return { modified: false };
      if (o.onlyIfMatch && etags.get(k) !== o.onlyIfMatch) return { modified: false };
      data.set(k, JSON.parse(JSON.stringify(v))); etags.set(k, `e${++n}`); return { modified: true };
    },
    async delete(k) { data.delete(k); etags.delete(k); },
    async list({ prefix = "" } = {}) { return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
}

const CSPAN_TYPE = "official House proceedings video (C-SPAN) — video post";
const CSPAN_YT = "https://www.youtube.com/watch?v=og9T-V6ecF4";
const CSPAN_ORG = "https://www.c-span.org/video/?12345/house-session";
const OWN_YT = "https://www.youtube.com/watch?v=AbCdEfGhIj0";
const OWN_TYPE = "official YouTube video (own channel) — video post";

console.log("C-SPAN is not a source");

await t("isCspanSource keys on the C-SPAN label or c-span.org host, not other YouTube", () => {
  assert.equal(PO.isCspanSource({ sourceType: CSPAN_TYPE }), true);
  assert.equal(PO.isCspanSource({ attribution: "Source: C-SPAN video" }), true);
  assert.equal(PO.isCspanSource({ sourceLabel: "Source: C-SPAN video" }), true);
  assert.equal(PO.isCspanSource({ link: CSPAN_ORG }), true);
  assert.equal(PO.isCspanSource({ sourceUrl: CSPAN_ORG }), true);
  assert.equal(PO.isCspanSource({ sourceType: OWN_TYPE, link: OWN_YT }), false);
  assert.equal(PO.isCspanSource({ sourceType: "official committee video — hearing", link: OWN_YT }), false);
  assert.equal(PO.isCspanSource({ sourceType: "official floor speech (Congressional Record)", link: "https://www.govinfo.gov/content/pkg/CREC-2026-11-19/html/CREC-2026-11-19-pt1-PgH6314.htm" }), false);
});

await t("pageOwnership and itemOwnership refuse a C-SPAN item", () => {
  const page = PO.pageOwnership({ sourceType: CSPAN_TYPE, link: CSPAN_YT, politicianId: "massie" });
  assert.equal(page.own, false);
  assert.equal(page.kind, "cspan");
  const item = PO.itemOwnership({ politician_id: "massie", source_type: CSPAN_TYPE, link: CSPAN_YT, attribution: "Source: C-SPAN video", excerpt: "I oppose warrantless surveillance." });
  assert.equal(item.own, false);
  assert.equal(item.kind, "cspan");
});

await t("lockerItemAccepted refuses C-SPAN even when the item is editor-reviewed", () => {
  const doc = { politician_id: "massie", source_type: CSPAN_TYPE, link: CSPAN_YT, attribution: "Source: C-SPAN video", excerpt: "I oppose warrantless surveillance." };
  const r = EL.lockerItemAccepted(doc, { status: "reviewed" });
  assert.equal(r.ok, false);
  assert.match(r.reason, /C-SPAN/);
  const own = EL.lockerItemAccepted({ politician_id: "massie", source_type: OWN_TYPE, link: OWN_YT, excerpt: "I oppose warrantless surveillance." });
  // own-channel video may or may not pass the page-ownership video rule; it must not be gated as C-SPAN.
  assert.ok(!/C-SPAN/.test(own.reason || ""));
});

await t("cardsBody skips a C-SPAN-sourced stance card at serve, with no blob read", () => {
  const cspanRow = {
    politicianId: "cspan_gate_test", issueKey: "privacy_rights", status: "active", provenance: "pipeline",
    stance: "oppose", strength: "strong", text: "I oppose warrantless surveillance of Americans.",
    sourceUrl: CSPAN_YT, sourceLabel: "Source: C-SPAN video",
    strongCount: 1, weakCount: 0, confidence: 0.8, rulesVersion: "phase9-v3",
    evidence: ["cspan_gate_test/privacy_rights/cspan.json"],
  };
  const ownRow = { ...cspanRow, sourceUrl: "https://example.org/own-page", sourceLabel: "Source: official House page", evidence: ["cspan_gate_test/privacy_rights/own.json"] };
  const { cards, count } = SP.cardsBody([cspanRow, ownRow]);
  assert.equal(count, 1);
  assert.equal(cards.cspan_gate_test.length, 1);
  assert.equal(cards.cspan_gate_test[0].source.url, ownRow.sourceUrl);
  assert.equal(SP.rowAtRisk(cspanRow), true);
});

await t("hand-written and derived video configs have no C-SPAN search channel", () => {
  assert.deepEqual(vs.VIDEO_SPEECH_SOURCES.massie.search_channels, []);
  const row = {
    politician_id: "aoc", name: "Alexandria Ocasio-Cortez",
    official: { source_class: "youtube", channel_id: "UCxxxxxxxxxxxxxxxxxxxxxx" },
    sources: [],
  };
  const cfg = vs.videoSpeechConfigFromRoster(row, { member: { slug: "aoc", name: "Alexandria Ocasio-Cortez", chamber: "house", state: "NY", serving119: true } });
  assert.deepEqual(cfg.search_channels, []);
  assert.ok(cfg.youtube_channels.some((c) => c.channel_id === "UCxxxxxxxxxxxxxxxxxxxxxx"), "the member's own channel is still configured");
});

await t("discoverVideoSpeech does not search C-SPAN or queue its clips, even with a YouTube key", async () => {
  const searched = [];
  const fetch = async (url) => {
    const u = String(url);
    if (u.includes("googleapis.com/youtube/v3/search")) {
      searched.push(u);
      return { ok: true, status: 200, json: async () => ({ items: [{ id: { videoId: "CsPaNaOc001" }, snippet: { title: "Rep. Ocasio-Cortez at a C-SPAN hearing", publishedAt: "2026-11-17T00:00:00Z" } }] }), text: async () => "{}" };
    }
    return { ok: true, status: 200, json: async () => ({ results: [] }), text: async () => "<?xml version=\"1.0\"?><feed></feed>" };
  };
  const row = { politician_id: "aoc", name: "Alexandria Ocasio-Cortez", official: { topic: "cost_living" }, sources: [] };
  const configs = vs.buildVideoSpeechConfigs([row], { members: [{ slug: "aoc", name: "Alexandria Ocasio-Cortez", chamber: "house", serving119: true }] });
  const fresh = { frontier: {}, seen: {} };
  const d = await vs.discoverVideoSpeech({
    politicians: ["aoc"], configs, fresh, fetch, state: { last: {} },
    govinfoKey: "", youtubeKey: "yk", log: () => {},
  });
  assert.deepEqual(d.checked, ["aoc"]);
  assert.equal(searched.length, 0, "the YouTube search endpoint is not called for C-SPAN");
  const urls = (fresh.frontier.aoc || []).map((e) => e.url || "");
  assert.ok(!urls.some((u) => /CsPaNaOc001|c-span/i.test(u)), "no C-SPAN clip is queued");
});

await t("a C-SPAN frontier entry is not added to a pull list", () => {
  const fresh = {
    frontier: {
      massie: [{
        source_id: "fresh-vs-cspan", source_class: "youtube_video", politician_id: "massie",
        topic: "privacy_rights", url: CSPAN_YT, source_type: CSPAN_TYPE, published: "2026-11-19",
        found_from: "youtube:UCb--64Gl51jIEVE-GLDAVTg?q=Thomas%20Massie", rank: 6,
      }, {
        source_id: "fresh-vs-own", source_class: "youtube_video", politician_id: "massie",
        topic: "privacy_rights", url: OWN_YT, source_type: OWN_TYPE, published: "2026-11-19",
        found_from: "member channel", rank: 6,
      }],
    },
    seen: {},
  };
  fresh.frontier.massie[0].source_id = "fresh-vs-testcspan";
  fresh.frontier.massie[1].source_id = "fresh-vs-testown";
  const { sources } = vs.addVideoSpeechSources([], fresh, { politicians: ["massie"], log: () => {}, configs: vs.VIDEO_SPEECH_SOURCES });
  assert.ok(sources.some((s) => s.url === OWN_YT), "the member-channel video is still pulled");
  assert.ok(!sources.some((s) => /c-span/i.test(s.source_type || "") || s.url === CSPAN_YT), "the C-SPAN entry is left in the frontier, not pulled");
});

await t("pullYouTubeVideo skips a C-SPAN source with no oEmbed call and nothing stored", async () => {
  let fetched = 0;
  const fetch = async () => { fetched++; throw new Error("oEmbed should not be called"); };
  const store = memStore();
  const src = { politician_id: "massie", topic: "privacy_rights", url: CSPAN_YT, source_type: CSPAN_TYPE, source_class: "youtube_video" };
  const logs = [];
  const { value: r } = await quiet(() => social.pullYouTubeVideo(src, { fetch, store, transcriptStore: memStore(), log: (l) => logs.push(l) }));
  assert.equal(r.ok, true);
  assert.equal(r.key, null);
  assert.equal(fetched, 0);
  assert.equal(store.data.size, 0);
  assert.ok(logs.some((l) => /C-SPAN/.test(l)));
});

await t("the transcriber drops a queued C-SPAN entry and does not call the model", async () => {
  const ts = memStore();
  const src = { politician_id: "massie", topic: "privacy_rights", source_type: CSPAN_TYPE, source_class: "youtube_video", url: CSPAN_YT };
  await vt.enqueueTranscript(ts, src, { videoId: "og9T-V6ecF4" });
  assert.ok(ts.data.size >= 1, "the entry was queued");
  let called = 0;
  const logs = [];
  const r = await worker.transcribeRun({
    store: ts, rawStore: memStore(), lockerStore: memStore(),
    generate: async () => { called++; return { segments: [{ start: 0, text: "hello", speaker_is_politician: true }] }; },
    log: (l) => logs.push(l), wake: async () => {},
  });
  assert.equal(called, 0, "Gemini is not called");
  assert.ok(logs.some((l) => /C-SPAN/.test(l)));
  // The queue entry is deleted; no transcript doc is written.
  assert.equal(ts.data.has(vt.queueKey("og9T-V6ecF4")), false, "the C-SPAN queue entry is dropped");
});

if (fails.length) {
  console.log(`\n✗ C-SPAN source gate: ${fails.length} failing, ${pass} passing`);
  process.exit(1);
}
console.log(`\n✓ C-SPAN source gate: ${pass} passed, 0 failed`);
