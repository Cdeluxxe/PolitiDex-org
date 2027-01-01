// ═══════════════════════════════════════════════════════════════════════════
// test-video-authenticity-quality.mjs — video-quality-v1
//   1. a missing speaker flag is an uncertain speaker (never the politician)
//   2. the stale-transcript sweep is bounded (≤ 1 a run, ≤ 1 / 10 min, queue first)
//   3. a clear read resting on a question to someone else is a mention
//   4. hearing / Record turns split at inline speaker changes and "----"
//   5. uploader check (own / institutional / allowlisted publisher) + third-party rule
//   6. the cited video's publish date is kept
//   8. a promotable video Locker write syncs stated positions in the same run
// No network, no AI calls.   node scripts/test-video-authenticity-quality.mjs
// ═══════════════════════════════════════════════════════════════════════════
import assert from "node:assert/strict";
const vt = await import("../netlify/lib/video-transcripts.mjs");
const es = await import("../netlify/lib/evidence-statement.mjs");
const video = await import("../netlify/lib/raw-ingest-video.mjs");
const social = await import("../netlify/lib/raw-ingest-social.mjs");
const pubs = await import("../netlify/lib/video-publishers.mjs");
const rp = await import("../netlify/lib/video-reprocess.mjs");
const locker = await import("../netlify/lib/evidence-locker-core.mjs");
const ss = await import("../netlify/lib/stance-score-core.mjs");
const transcriber = await import("../netlify/functions/video-transcribe.mts");

let passed = 0, failures = 0;
async function t(name, f) {
  try { await f(); passed++; console.log("  ✓ " + name); }
  catch (e) { failures++; console.log("  ✗ " + name + "\n     " + (e?.stack?.split("\n").slice(0, 4).join("\n     ") || e)); }
}
function memStore(init = {}) {
  const data = new Map(Object.entries(init).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]));
  return {
    data,
    async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async getWithMetadata(k) { return data.has(k) ? { data: JSON.parse(JSON.stringify(data.get(k))), etag: "e" } : null; },
    async setJSON(k, v, o = {}) { if (o.onlyIfNew && data.has(k)) return { modified: false }; data.set(k, JSON.parse(JSON.stringify(v))); return { modified: true }; },
    async delete(k) { data.delete(k); },
    async list({ prefix = "" } = {}) { return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, etag: "e" })), directories: [] }; },
  };
}
const quiet = async (f) => { const l = console.log; console.log = () => {}; try { return await f(); } finally { console.log = l; } };
const SUPPORT = "I will fight to lower prices for working families in my district.";
const SRC = { politician_id: "massie", topic: "cost_living", source_type: "official YouTube video (own channel) — video post", source_class: "youtube_video", url: "https://www.youtube.com/watch?v=AAAAAAAAAAA" };
const V3 = { prompt_version: vt.TRANSCRIPT_PROMPT_VERSION, schema_version: vt.TRANSCRIPT_SCHEMA_VERSION };
const recOf = (segments, { src = SRC, doc = {} } = {}) => vt.buildVideoRecord({ src, videoId: "AAAAAAAAAAA", title: "Thomas Massie on the cost of living", doc: { status: "ok", time_format: "seconds", ...V3, ...doc, segments }, fetchedAt: "2026-12-11T00:00:00.000Z" });
const clear = (xs) => xs.map((x) => x.candidate).filter((c) => c.position === "support" || c.position === "oppose");

console.log("1 · missing speaker flag = uncertain speaker");
await t("a segment with no speaker_is_politician flag is kept but marked low + unflagged; false is not own", () => {
  const segs = vt.normaliseSegments({ segments: [{ start: "0:05", text: "Hello.", speaker_is_politician: true }, { start: "0:10", text: "Who?" }, { start: "0:20", text: "Host.", speaker_is_politician: false }] });
  assert.equal(segs[0].low, undefined); assert.equal(segs[0].own, true);
  assert.equal(segs[1].unflagged, true); assert.equal(segs[1].low, true);
  assert.equal(segs[2].own, false);
});
await t("a clear read cited from an unflagged segment is a mention", () => {
  const rec = recOf([{ t: 10, text: SUPPORT, own: true, low: true, unflagged: true }, { t: 40, text: "Thanks for having me.", own: true }]);
  assert.equal(clear(vt.scoreRecordCandidates(rec, { log: () => {} })).length, 0);
  const plain = recOf([{ t: 10, text: SUPPORT, own: true }, { t: 40, text: "Thanks for having me.", own: true }]);
  assert.equal(clear(vt.scoreRecordCandidates(plain, { log: () => {} })).length, 1, "a labelled v3 segment still scores");
});
await t("a legacy (pre-v3) mixed transcript reads as a mention until re-transcribed; ownSegments marks missing own as unflagged", () => {
  const rec = recOf([{ t: 10, text: SUPPORT, own: true }, { t: 40, text: "And now a question from our host.", own: false }], { doc: { prompt_version: "transcript-prompt-v2", schema_version: "transcript-schema-v2" } });
  const xs = vt.scoreRecordCandidates(rec, { log: () => {} });
  assert.equal(clear(xs).length, 0);
  assert.match(xs[0].candidate.confidence_reason, /re-transcri/);
  assert.equal(vt.predatesSpeakerConfidence({ transcript: {} }), true);
  const own = vt.ownSegments({ segments: [{ t: 1, text: "x" }] });
  assert.ok(own.every((s) => s.unflagged && s.low));
});

console.log("2 · stale transcript sweep");
const oldDoc = (id, extra = {}) => ({ video_id: id, status: "ok", prompt_version: "transcript-prompt-v2", schema_version: "transcript-schema-v2", speaker: "Thomas Massie", segments: [{ t: 1, text: SUPPORT, own: true }], ...extra });
const rawRec = (id) => ({ type: "video", politician_id: "massie", video_id: id, topic: "cost_living", source_type: SRC.source_type, url: "https://www.youtube.com/watch?v=" + id, title: "t", date: "2026-11-01", segments: [{ t: 1, at: 0 }] });
await t("queues at most one stale video a run, then waits 10 minutes; skips current docs", async () => {
  const ts = memStore({ [vt.cacheKey("AAAAAAAAAA1")]: { ...oldDoc("AAAAAAAAAA1"), ...V3 }, [vt.cacheKey("AAAAAAAAAA2")]: oldDoc("AAAAAAAAAA2"), [vt.cacheKey("AAAAAAAAAA3")]: oldDoc("AAAAAAAAAA3", { politician_id: "massie" }) });
  const raw = memStore({ "massie/cost_living/x/AAAAAAAAAA2.json": rawRec("AAAAAAAAAA2"), "massie/cost_living/x/AAAAAAAAAA3.json": rawRec("AAAAAAAAAA3") });
  let at = Date.parse("2026-12-11T10:00:00Z");
  const run = () => rp.sweepStaleTranscripts({ transcriptStore: ts, rawStore: raw, pidOf: (n) => (n === "Thomas Massie" ? "massie" : null), log: () => {}, now: () => new Date(at) });
  const a = await run();
  assert.deepEqual(a.queued, ["AAAAAAAAAA2"]);
  assert.ok(ts.data.has(vt.queueKey("AAAAAAAAAA2")));
  at += 5 * 60_000;
  assert.deepEqual((await run()).queued, [], "not within 10 minutes");
  at += 6 * 60_000;
  assert.deepEqual((await run()).queued, ["AAAAAAAAAA3"]);
  assert.equal(rp.STALE_SWEEP_PER_RUN, 1); assert.equal(rp.STALE_SWEEP_MIN_GAP_MS, 600_000);
});
await t("a busy queue (≥ 3 waiting) gets nothing from the sweep: new videos first", async () => {
  const ts = memStore({ [vt.cacheKey("AAAAAAAAAA2")]: oldDoc("AAAAAAAAAA2", { politician_id: "massie" }), "queue/BBBBBBBBBB1.json": {}, "queue/BBBBBBBBBB2.json": {}, "queue/BBBBBBBBBB3.json": {} });
  const r = await rp.sweepStaleTranscripts({ transcriptStore: ts, rawStore: memStore({ "massie/x/AAAAAAAAAA2.json": rawRec("AAAAAAAAAA2") }), log: () => {} });
  assert.deepEqual(r.queued, []); assert.match(r.reason, /queue busy/);
});

console.log("3 · questions put to someone else");
const cand = (text, type) => ({ politician_id: "p", topic: "cut_spending", position: "support", confidence: 0.85, confidence_reason: "x", stated_position: true, sources: [{ excerpt: text, statements: [{ text, kind: "clear", side: "support" }] }] });
await t("'do you think we should reduce government spending?' in a video is a mention; a page is unchanged", () => {
  const q = "The first is, do you think we should reduce government spending?";
  const d = es.questionDowngrade(cand(q), { type: "video" });
  assert.equal(d.position, "no clear position"); assert.equal(d.confidence, ss.WEIGHTS.mentionOnlyConfidence); assert.equal(d.question_to_other.was, "support");
  assert.equal(es.questionDowngrade(cand(q), { type: "page" }).position, "support");
  // Updated (question-rule-narrow): a speech record holds only the member's own
  // turns, split on the transcript's printed speaker labels, so the line is
  // confidently attributed and the question rule no longer applies to it.
  assert.equal(es.questionDowngrade(cand(q), { type: "speech" }).position, "support");
});

console.log("3b · question rule narrowed: uncertain speaker only, rhetorical / general 'you' exempt");
const BECK = "The first is, do you think we should reduce government spending?";
const vrec = (text, seg = {}, extra = {}) => { const body = "Welcome, everyone. " + text + " Thank you."; return { type: "video", body, segments: [{ t: 0, at: 0 }, { t: 295, at: 19, ...seg }], transcript: { prompt_version: "transcript-prompt-v3", own_segments: 2, all_segments: 4 }, ...extra }; };
await t("Beck: 'do you think we should reduce government spending?' with an uncertain speaker label (low / unflagged / no segments) is still a mention", () => {
  for (const seg of [{ low: true }, { low: true, unflagged: true }]) {
    const d = es.questionDowngrade(cand(BECK), vrec(BECK, seg));
    assert.equal(d.position, "no clear position", JSON.stringify(seg)); assert.equal(d.question_to_other.was, "support");
  }
  assert.equal(es.questionDowngrade(cand(BECK), { type: "video" }).position, "no clear position", "no segment data = cannot confirm the speaker");
  const legacyMixed = vrec(BECK, {}, { transcript: { prompt_version: "transcript-prompt-v2", own_segments: 2, all_segments: 4 } });
  assert.equal(es.questionDowngrade(cand(BECK), legacyMixed).position, "no clear position", "old mixed transcript");
  assert.equal(es.questionDowngrade(cand("Can you shed light on the spending cuts?"), vrec("Can you shed light on the spending cuts?", { low: true })).position, "no clear position");
});
await t("the same Beck question, confidently labelled as the politician's own words, stays scored", () => {
  assert.equal(es.questionDowngrade(cand(BECK), vrec(BECK)).position, "support");
  assert.equal(es.speakerLabelUncertain(vrec(BECK), BECK), false);
  assert.equal(es.speakerLabelUncertain(vrec(BECK, { low: true }), BECK), true);
});
await t("Jewett: 'how many times have you voted …?' is a rhetorical jab and stays scored, even with an uncertain speaker", () => {
  for (const j of ["I would ask Scalise, how many times have you voted to raise the minimum wage, to which he would have to answer, zero?", "How many times have you voted to protect Social Security benefits from cuts?"]) {
    assert.equal(es.questionDowngrade(cand(j), vrec(j, { low: true })).position, "support", j);
    assert.equal(es.questionDowngrade(cand(j), { type: "video" }).position, "support", j);
  }
});
await t("general-public 'you' questions stay scored: 'Can you imagine paying ten dollars for gas?' and similar", () => {
  for (const g of ["Can you imagine paying ten dollars for gas?", "Do you know how much groceries cost now?", "Have you seen what rent costs?", "How are you supposed to raise a family on that?", "What would you do if your rent doubled?", "And if you take 100 teachers, does that make all teachers bad?"]) {
    assert.equal(es.questionDowngrade(cand(g), vrec(g, { low: true })).position, "support", g);
  }
  assert.equal(es.isQuestionToOther("Do you think we should reduce government spending?"), true);
  assert.equal(es.isQuestionToOther("Do you support cutting spending?"), true);
});
await t("a line confidently labelled saves the stance even when another backing line is an uncertain question", () => {
  const c = cand(BECK);
  c.sources[0].statements.push({ text: "We must cut wasteful spending.", kind: "clear", side: "support" });
  assert.equal(es.questionDowngrade(c, vrec(BECK, { low: true })).position, "support");
});
await t("third-party debate clip: a plain statement beside you-questions keeps the stance, with no weak cap", () => {
  const stmt = "I will vote to raise the minimum wage for every worker in this state.";
  const jab = "How many times have you voted to raise the minimum wage?";
  const body = stmt + " " + jab + " " + BECK;
  const rec = { type: "video", politician_id: "p", topic: "econ_workers", body, segments: [{ t: 5, at: 0 }, { t: 20, at: stmt.length + 1 }, { t: 30, at: stmt.length + jab.length + 2 }], transcript: { prompt_version: "transcript-prompt-v3", own_segments: 3, all_segments: 6 }, authenticity: { tier: "third_party", publisher: "CNN", named_in_title: true }, identity: { confirmed: true, politician_id: "p" } };
  const base = { politician_id: "p", topic: "econ_workers", position: "support", confidence: 0.9, confidence_reason: "x", stated_position: true, sources: [{ excerpt: stmt, statements: [{ text: stmt, kind: "clear", side: "support" }, { text: jab, kind: "clear", side: "support" }] }] };
  const tp = vt.thirdPartyRule({ candidate: base, raw: rec }, rec, { log: () => {} }).candidate;
  assert.equal(tp.position, "support"); assert.ok(tp.confidence > 0.6, "confirmed identity is not capped at weak");
  const d = es.questionDowngrade(tp, rec);
  assert.equal(d.position, "support"); assert.equal(d.confidence, 0.9);
  // Only the uncertain you-question, no statement: still a mention.
  const q = { ...base, sources: [{ excerpt: BECK, statements: [{ text: BECK, kind: "clear", side: "support" }] }] };
  const recLow = { ...rec, segments: rec.segments.map((s) => ({ ...s, low: true })) };
  assert.equal(es.questionDowngrade(q, recLow).position, "no clear position");
});
await t("a rhetorical question without 'you', or a statement, is left alone", () => {
  assert.equal(es.questionDowngrade(cand("So how do we help small businesses to make a profit?"), { type: "video" }).position, "support");
  assert.equal(es.questionDowngrade(cand("We must cut wasteful spending, and you know it."), { type: "video" }).position, "support");
  assert.equal(es.isQuestionToOther("Can you shed light on that?"), true);
});

console.log("4 · inline speaker changes in hearings / the Record");
const who = { surname: "Boebert", name: "Lauren Boebert", state: "CO", chamber: "house" };
await t("an interrupted turn ('as----') closes as its own sentence", () => {
  const html = "  Mrs. BOEBERT. I asked about permits as----\n  Mr. SMITH. Thank you.\n  Mrs. BOEBERT. Yes, so, I speak for my district.\n";
  const { turns } = video.ownSpeakingTurnsDetailed(html, who, { kind: "floor" });
  assert.deepEqual(turns, ["I asked about permits as—.", "Yes, so, I speak for my district."]);
});
await t("a mid-line ALL-CAPS label starts a new turn; the other speaker's words are dropped", () => {
  const html = "  Mrs. BOEBERT. I support the bill.  Mr. MASSIE. I oppose it strongly. The SPEAKER pro tempore. The time has expired.\n";
  const { turns } = video.ownSpeakingTurnsDetailed(html, who, { kind: "floor" });
  assert.deepEqual(turns, ["I support the bill."]);
  const prose = video.ownSpeakingTurnsDetailed("  Mrs. BOEBERT. I spoke with Mr. Smith. He agreed.\n", who, { kind: "floor" }).turns;
  assert.deepEqual(prose, ["I spoke with Mr. Smith. He agreed."], "a prose name is not a label");
});
await t("a witness label such as 'Admiral Paparo.' or 'Governor Polis.' ends the member's turn", () => {
  const html = "  Mrs. BOEBERT. My question is simple.\n  Admiral Paparo. We would need more ships.\n  Governor Polis. I agree.\n";
  assert.deepEqual(video.ownSpeakingTurnsDetailed(html, who, { kind: "floor" }).turns, ["My question is simple."]);
});

console.log("5 · uploader check and third-party videos");
const feedWith = (name, id) => "<?xml version=\"1.0\"?><feed><author><name>" + name + "</name><uri>https://www.youtube.com/channel/" + id + "</uri></author></feed>";
const OWN = "UCpmXOtvvXC3GE8o9VxYNK7g";
const fetchFeeds = (map) => async (u) => { const id = /channel_id=([^&]+)/.exec(u)?.[1]; if (map[id] === undefined) return { ok: false, status: 404, text: async () => "" }; return { ok: true, status: 200, text: async () => map[id] }; };
await t("own channel: the oEmbed uploader matches the verified channel's feed author", async () => {
  const r = await social.uploaderCheck(SRC, { channel: "RepThomasMassie", channelUrl: "https://www.youtube.com/@RepThomasMassie", title: "x" }, { fetch: fetchFeeds({ [OWN]: feedWith("RepThomasMassie", OWN) }), ownChannels: [OWN], politicianName: "Thomas Massie" });
  assert.equal(r.ok, true); assert.equal(r.authenticity.tier, "own");
});
await t("any channel naming the politician passes as third_party; a title that does not name them is held for review", async () => {
  const f = fetchFeeds({ [OWN]: feedWith("RepThomasMassie", OWN) });
  const pbs = { channel: "PBS NewsHour", channelUrl: "https://www.youtube.com/@PBSNewsHour", title: "WATCH: Rep. Thomas Massie on the Epstein files" };
  const ok = await social.uploaderCheck(SRC, pbs, { fetch: f, ownChannels: [OWN], politicianName: "Thomas Massie" });
  assert.equal(ok.ok, true); assert.equal(ok.authenticity.tier, "third_party"); assert.equal(ok.authenticity.uploader_allowlisted, undefined); assert.equal(ok.authenticity.named_in_title, true);
  const unnamed = await social.uploaderCheck(SRC, { ...pbs, title: "Congress debates the Epstein files" }, { fetch: f, ownChannels: [OWN], politicianName: "Thomas Massie" });
  assert.equal(unnamed.ok, false); assert.ok(!unnamed.retry);
  const podcast = await social.uploaderCheck(SRC, { channel: "Timcast IRL", channelUrl: "https://www.youtube.com/@TimcastIRL", title: "w/Rep Massie | Timcast IRL" }, { fetch: f, ownChannels: [OWN], politicianName: "Thomas Massie" });
  assert.equal(podcast.ok, true); assert.equal(podcast.authenticity.tier, "third_party"); assert.equal(podcast.authenticity.publisher, "Timcast IRL");
  const reup = await social.uploaderCheck(SRC, { channel: "Politics Clips Daily", channelUrl: "https://www.youtube.com/@clipsdaily", title: "Thomas Massie DESTROYS" }, { fetch: f, ownChannels: [OWN], politicianName: "Thomas Massie" });
  assert.equal(reup.ok, true); assert.equal(reup.authenticity.tier, "third_party");
  assert.equal(unnamed.review, true);
  const down = await social.uploaderCheck(SRC, { channel: "Someone", channelUrl: "https://www.youtube.com/@someone", title: "x" }, { fetch: fetchFeeds({}), ownChannels: ["UCzzzzzzzzzzzzzzzzzzzzzz"] });
  assert.equal(down.ok, false); assert.equal(down.retry, true, "an unreadable own feed is retried later, not accepted");
});
await t("pullYouTubeVideo skips an unverified uploader: no record, nothing queued; keeps the publish date when queued", async () => {
  const oembed = (name, url, title) => async (u) => {
    if (u.includes("/oembed")) return { ok: true, status: 200, json: async () => ({ title, author_name: name, author_url: url }), text: async () => JSON.stringify({ title, author_name: name, author_url: url }) };
    return { ok: true, status: 200, text: async () => feedWith("RepThomasMassie", OWN) };
  };
  const store = memStore(), ts = memStore();
  const skip = await quiet(() => social.pullYouTubeVideo({ ...SRC, published: "2026-11-30" }, { fetch: oembed("Clip Farm", "https://www.youtube.com/@clipfarm", "Massie clip"), store, transcriptStore: ts, log: () => {}, ownChannels: [OWN], politicianName: "Thomas Massie" }));
  assert.ok(skip.skipped); assert.equal(store.data.size, 0); assert.equal([...ts.data.keys()].filter((k) => k.startsWith("queue/")).length, 0);
  const ok = await quiet(() => social.pullYouTubeVideo({ ...SRC, published: "2026-11-30" }, { fetch: oembed("PBS NewsHour", "https://www.youtube.com/@PBSNewsHour", "Thomas Massie interview"), store, transcriptStore: ts, log: () => {}, ownChannels: [OWN], politicianName: "Thomas Massie" }));
  assert.equal(ok.queued, true);
  const q = ts.data.get(vt.queueKey("AAAAAAAAAAA"));
  assert.equal(q.published, "2026-11-30");
  assert.equal(q.src.authenticity.tier, "third_party");
  assert.match(q.src.source_type, /^third-party video \(PBS NewsHour\)/);
});
const TP = { tier: "third_party", publisher: "PBS NewsHour", named_in_title: true };
const CONFIRMED = { confirmed: true, politician_id: "massie", name: "Thomas Massie", metadata: "title", evidence_type: "spoken", evidence: "Welcome Thomas Massie" };
const tpSrc = { ...SRC, source_type: "third-party video (PBS NewsHour) — interview", authenticity: TP };
await t("confirmed third-party video scores as the politician's own words, with no weak cap", () => {
  const rec = { ...recOf([{ t: 10, text: SUPPORT, own: true }, { t: 40, text: "Thanks for having me.", own: true }], { src: tpSrc }), identity: CONFIRMED };
  const own = recOf([{ t: 10, text: SUPPORT, own: true }, { t: 40, text: "Thanks for having me.", own: true }]);
  const c = clear(vt.scoreRecordCandidates(rec, { log: () => {} }))[0];
  const base = clear(vt.scoreRecordCandidates(own, { log: () => {} }))[0];
  assert.ok(c); assert.equal(c.confidence, base.confidence); assert.ok(c.confidence > 0.6);
  assert.equal(c.authenticity.passed, true); assert.equal(c.authenticity.cap, undefined);
});
await t("unconfirmed third-party identity is not published; host and uncertain turns are not quotes", () => {
  const unconfirmed = recOf([{ t: 10, text: SUPPORT, own: true }], { src: tpSrc });
  assert.equal(vt.scoreRecordCandidates(unconfirmed, { log: () => {} }).length, 0);
  const held = { ...unconfirmed, identity: { confirmed: false, politician_id: "massie", reason: "the video does not confirm that Thomas Massie is speaking" } };
  assert.equal(vt.scoreRecordCandidates(held, { log: () => {} }).length, 0);
  const mixed = vt.buildVideoRecord({ src: tpSrc, videoId: "AAAAAAAAAAA", title: "Thomas Massie interview", doc: { status: "ok", time_format: "seconds", ...V3, segments: [
    { t: 1, text: "Host says prices are fine.", own: false },
    { t: 10, text: SUPPORT, own: true },
    { t: 20, text: "Maybe someone else said this.", own: true, low: true },
    { t: 30, text: "Unlabelled turn.", own: true, low: true, unflagged: true },
  ] }, fetchedAt: "2026-12-11T00:00:00.000Z" });
  assert.match(mixed.body, /lower prices/);
  assert.doesNotMatch(mixed.body, /Host says|Maybe someone|Unlabelled/);
});
await t("a third-party item is attributed to the publisher, never the politician's channel", () => {
  assert.equal(locker.attributionFor("third-party video (PBS NewsHour) — interview", "https://www.youtube.com/watch?v=AAAAAAAAAAA"), "Source: PBS NewsHour video (third-party)");
});
await t("allowlist: 17 established publishers, each with a channel id and handle; no C-SPAN", () => {
  assert.equal(pubs.VIDEO_PUBLISHERS.length, 17);
  assert.ok(pubs.VIDEO_PUBLISHERS.every((p) => /^UC/.test(p.channel_id) && /^@/.test(p.handle)));
  assert.ok(!pubs.VIDEO_PUBLISHERS.some((p) => /c-?span/i.test(p.name + p.handle)));
});
await t("publisher discovery matches the full name in the title (any chamber, no chair fallback) and is labelled third-party", () => {
  const members = video.institutionalMembers([{ politician_id: "massie", name: "Thomas Massie", tier: 1 }], {});
  const ch = pubs.PUBLISHER_CHANNELS[0];
  assert.equal(video.matchInstitutionalVideo({ title: "Thomas Massie on war powers" }, ch, members)?.member.politician_id, "massie");
  assert.equal(video.matchInstitutionalVideo({ title: "Rep. Massie on war powers" }, ch, members), null, "surname alone is not enough");
  assert.match(video.institutionalSourceType(ch, "interview"), /^third-party video \(/);
  assert.equal(pubs.PUBLISHER_MAX_PER_PASS, 2);
});

console.log("8 · stated positions sync after a promotable video write");
await t("the background run syncs a politician whose new video item is strong", async () => {
  const ts = memStore(), raw = memStore(), ls = memStore();
  await vt.enqueueTranscript(ts, { ...SRC, url: "https://www.youtube.com/watch?v=CCCCCCCCCCC" }, { videoId: "CCCCCCCCCCC", title: "Thomas Massie on the cost of living", name: "Thomas Massie" });
  const synced = [];
  const generate = async () => ({ segments: [{ start: "0:05", text: SUPPORT, speaker_is_politician: true }, { start: "0:30", text: "We need lower prices and I will vote to lower them for every family.", speaker_is_politician: true }] });
  await quiet(() => transcriber.transcribeRun({ store: ts, rawStore: raw, lockerStore: ls, generate, log: () => {}, wake: async () => {}, sleep: async () => {}, callDelayMs: 0, repair: false, reprocess: { requests: [] }, staleSweep: false, sync: async (p) => { synced.push(p); } }));
  const items = [...ls.data.values()].filter((v) => v.strength === "strong");
  assert.ok(items.length >= 1, "a strong item was written");
  assert.deepEqual(synced, ["massie"]);
});

console.log((failures ? "✗" : "✓") + " video authenticity + quality: " + passed + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
