// Tests for the YouTube drip → Gemini transcript queue enqueue
// (netlify/lib/video-enqueue-core.mjs). In-memory stores, fake oEmbed.
import assert from "node:assert/strict";
import { enqueueOne, statusOf, videoIdOf, resolvePolitician } from "../netlify/lib/video-enqueue-core.mjs";
import { queueKey, cacheKey } from "../netlify/lib/video-transcripts.mjs";

function memStore() {
  const m = new Map();
  return {
    m,
    async get(k, o) { const v = m.get(k); if (v === undefined) return null; return o?.type === "json" ? JSON.parse(v) : v; },
    async setJSON(k, v, o) { if (o?.onlyIfNew && m.has(k)) return { modified: false }; m.set(k, JSON.stringify(v)); return { modified: true }; },
    async delete(k) { m.delete(k); },
    async list({ prefix = "" } = {}) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
    async *paginate() {},
  };
}
const meta = (title, channel, channelUrl) => async () => ({ ok: true, title, channel, channelUrl });
let n = 0;
const ok = (name) => { n++; console.log("ok", n, name); };

// ids
assert.equal(videoIdOf({ videoId: "YX44XDt0gXI" }), "YX44XDt0gXI");
assert.equal(videoIdOf({ url: "https://youtu.be/YX44XDt0gXI?t=3" }), "YX44XDt0gXI");
assert.equal(videoIdOf({ url: "https://www.youtube.com/watch?v=Scd3PT5QgKQ&list=x" }), "Scd3PT5QgKQ");
assert.equal(videoIdOf({ videoId: "nope" }), null);
ok("video ids parsed from ids and URLs");

assert.deepEqual(resolvePolitician({ politician: "Thomas Massie" }), { pid: "massie" });
assert.deepEqual(resolvePolitician({ personId: "abdul_el_sayed" }), { pid: "abdul_el_sayed" });
assert.ok(resolvePolitician({ politician_id: "not_a_person" }).error);
ok("politician resolved by id or exact roster name");

// own channel → queued, then idempotent
{
  const store = memStore();
  const oembed = meta("Massie on spending", "Thomas Massie", "https://www.youtube.com/@RepThomasMassie");
  const check = async () => ({ ok: true, authenticity: { tier: "own" } });
  const r1 = await enqueueOne({ videoId: "AAAAAAAAAA1", politician: "Thomas Massie" }, { store, oembed, check });
  assert.equal(r1.status, "queued");
  const entry = await store.get(queueKey("AAAAAAAAAA1"), { type: "json" });
  assert.equal(entry.src.politician_id, "massie");
  assert.equal(entry.src.source_class, "youtube_video");
  assert.match(entry.src.source_type, /own channel/);
  assert.equal(entry.src.authenticity.requested_by, "youtube-drip-gemini-fallback");
  const r2 = await enqueueOne({ videoId: "AAAAAAAAAA1", politician_id: "massie" }, { store, oembed, check });
  assert.equal(r2.status, "already_queued");
  assert.equal(store.m.size, 1);
  ok("own-channel video queued once; repeat is already_queued");
}

// already transcribed → nothing written
{
  const store = memStore();
  await store.setJSON(cacheKey("BBBBBBBBBB2"), { video_id: "BBBBBBBBBB2", status: "ok", segments: [] });
  const r = await enqueueOne({ videoId: "BBBBBBBBBB2", politician_id: "massie" }, { store, oembed: meta("x", "y", ""), check: async () => ({ ok: true, authenticity: { tier: "own" } }) });
  assert.equal(r.status, "already_transcribed");
  assert.equal(await store.get(queueKey("BBBBBBBBBB2"), { type: "json" }), null);
  ok("cached transcript is not queued again");
}

// any uploader channel is allowed when the title names the politician
{
  const store = memStore();
  const r = await enqueueOne({ videoId: "Q8Qk_3a3lUw", personId: "vivek_ramaswamy" }, { store, oembed: meta("Vivek Ramaswamy: Trump | Lex Fridman Podcast #445", "Lex Fridman", "https://www.youtube.com/@lexfridman") });
  assert.equal(r.status, "queued", JSON.stringify(r));
  assert.equal(r.tier, "third_party");
  const entry = await store.get(queueKey("Q8Qk_3a3lUw"), { type: "json" });
  assert.equal(entry.src.authenticity.named_in_title, true);
  assert.equal(entry.src.authenticity.uploader_allowlisted, undefined);
  ok("podcast channel naming the politician is queued as a third-party video");
}

// title does not name the politician: refused and held for review
{
  const store = memStore();
  const r = await enqueueOne({ videoId: "GGGGGGGGGG7", politician_id: "massie" }, { store, oembed: meta("Congress debates the debt", "Some Podcast", "https://www.youtube.com/@somepodcast") });
  assert.equal(r.status, "refused");
  assert.equal(r.review, true);
  assert.match(r.reason, /does not name Thomas Massie/);
  assert.equal(await store.get(queueKey("GGGGGGGGGG7"), { type: "json" }), null);
  const held = await store.get("review/GGGGGGGGGG7.json", { type: "json" });
  assert.equal(held.status, "needs_review");
  ok("a title that does not name the politician is refused and held for review");
}

// dry run of a refused title writes no review hold
{
  const store = memStore();
  const r = await enqueueOne({ videoId: "HHHHHHHHHH8", politician_id: "massie" }, { store, dryRun: true, oembed: meta("Congress debates the debt", "Some Podcast", "https://www.youtube.com/@somepodcast") });
  assert.equal(r.status, "refused");
  assert.equal(store.m.size, 0);
  ok("dry run writes no review hold");
}

// allowlisted publisher naming the politician → queued as third party
{
  const store = memStore();
  const r = await enqueueOne({ videoId: "CCCCCCCCCC3", politician_id: "massie" }, { store, oembed: meta("Rep. Thomas Massie on the debt", "PBS NewsHour", "https://www.youtube.com/@PBSNewsHour") });
  assert.equal(r.status, "queued", JSON.stringify(r));
  assert.equal(r.tier, "third_party");
  ok("allowlisted publisher naming the politician queued as third party");
}

// dry run writes nothing
{
  const store = memStore();
  const r = await enqueueOne({ videoId: "DDDDDDDDDD4", politician_id: "massie" }, { store, dryRun: true, oembed: meta("Massie", "Thomas Massie", "https://www.youtube.com/@RepThomasMassie"), check: async () => ({ ok: true, authenticity: { tier: "own" } }) });
  assert.equal(r.status, "would_queue");
  assert.equal(store.m.size, 0);
  ok("dry run writes nothing");
}

// C-SPAN refused; bad input invalid
{
  const store = memStore();
  const r = await enqueueOne({ videoId: "EEEEEEEEEE5", politician_id: "massie" }, { store, oembed: meta("Massie floor speech", "C-SPAN", "https://www.youtube.com/@cspan") });
  assert.equal(r.status, "refused");
  assert.equal((await enqueueOne({ videoId: "bad" }, { store })).status, "invalid");
  assert.equal(store.m.size, 0);
  ok("C-SPAN refused and bad ids invalid");
}

// status
{
  const store = memStore();
  await enqueueOne({ videoId: "FFFFFFFFFF6", politician_id: "massie" }, { store, oembed: meta("Massie", "Thomas Massie", ""), check: async () => ({ ok: true, authenticity: { tier: "own" } }) });
  const s = await statusOf("FFFFFFFFFF6", { store });
  assert.equal(s.queued, true);
  assert.equal(s.queue_entry.politician_id, "massie");
  assert.equal(s.transcript, null);
  ok("status reports a queued video");
}

console.log(`${n} checks passed`);
