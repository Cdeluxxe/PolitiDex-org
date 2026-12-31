// Identity confirmation for videos from any channel (podcasts, shows, interviews).
import assert from "node:assert/strict";
import { confirmVideoIdentity, namesPolitician } from "../netlify/lib/video-identity.mjs";
import { processTranscriptQueue, buildVideoRecord, scoreRecordCandidates, queueKey, cacheKey, TRANSCRIPT_PROMPT_VERSION, TRANSCRIPT_SCHEMA_VERSION } from "../netlify/lib/video-transcripts.mjs";

let n = 0;
const ok = (name) => { n++; console.log("ok", n, name); };

assert.equal(namesPolitician("w/Rep Massie | Timcast IRL", "Thomas Massie"), true);
assert.equal(namesPolitician("Extended Interview: Abdul El-Sayed", "Abdul El-Sayed"), true);
assert.equal(namesPolitician("Massie DESTROYS", "Thomas Massie"), false);
ok("title match accepts full name or office plus surname");

const segments = [
  { t: 2, text: "Please welcome Congressman Thomas Massie.", own: false },
  { t: 12, text: "I will fight to lower prices for working families in my district.", own: true },
  { t: 30, text: "The host says the opposite.", own: false },
];
const good = { confirmed: true, identified_as: "Thomas Massie", evidence: "Please welcome Congressman Thomas Massie.", evidence_type: "spoken" };
const base = { title: "Thomas Massie on Timcast IRL", name: "Thomas Massie", politician_id: "massie", segments };
assert.equal(confirmVideoIdentity({ ...base, identity: good }).confirmed, true);
assert.equal(confirmVideoIdentity({ ...base, identity: { ...good, evidence: "Please welcome someone else." } }).confirmed, false);
assert.equal(confirmVideoIdentity({ ...base, title: "Tonight on Timcast", identity: good }).confirmed, false);
assert.equal(confirmVideoIdentity({ ...base, identity: { ...good, identified_as: "Tim Pool" } }).confirmed, false);
assert.equal(confirmVideoIdentity({ ...base, identity: good, segments: segments.map((s) => ({ ...s, own: false })) }).confirmed, false);
ok("identity needs the title, verified transcript evidence, and the politician's own turns");

function memStore() {
  const m = new Map();
  return {
    m,
    async get(k, o) { const v = m.get(k); if (v === undefined) return null; return o?.type === "json" ? JSON.parse(v) : v; },
    async setJSON(k, v) { m.set(k, JSON.stringify(v)); return { modified: true }; },
    async delete(k) { m.delete(k); },
    async list({ prefix = "" } = {}) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
}

const src = {
  politician_id: "massie", topic: "cost_living", source_class: "youtube_video",
  source_type: "third-party video (Timcast IRL) — interview",
  authenticity: { tier: "third_party", publisher: "Timcast IRL", named_in_title: true },
  url: "https://www.youtube.com/watch?v=Scd3PT5QgKQ",
};

async function run(identity, segs) {
  const store = memStore(), raw = memStore();
  await store.setJSON(queueKey("Scd3PT5QgKQ"), { video_id: "Scd3PT5QgKQ", title: "w/Rep Massie | Timcast IRL", channel: "Timcast IRL", name: "Thomas Massie", attempts: 0, src });
  const logs = [];
  const summary = await processTranscriptQueue({
    store, rawStore: raw, lock: false, callDelayMs: 0, sleep: async () => {}, log: (l) => logs.push(l),
    generate: async () => ({ identity, segments: segs }),
    onRecord: async () => {},
  });
  return { store, raw, logs, summary };
}

{
  const { store, raw, logs } = await run(good, [
    { start: "0:02", text: "Please welcome Congressman Thomas Massie.", speaker_is_politician: false },
    { start: "0:12", text: "I will fight to lower prices for working families in my district.", speaker_is_politician: true, speaker_confidence: "high" },
    { start: "0:30", text: "The host says the opposite.", speaker_is_politician: false },
  ]);
  const doc = await store.get(cacheKey("Scd3PT5QgKQ"), { type: "json" });
  assert.equal(doc.identity.confirmed, true, JSON.stringify(doc.identity));
  const records = [...raw.m.keys()];
  assert.equal(records.length, 1, records.join(","));
  const rec = await raw.get(records[0], { type: "json" });
  assert.match(rec.body, /lower prices/);
  assert.doesNotMatch(rec.body, /host says|Please welcome/i);
  const scored = scoreRecordCandidates(rec, { log: () => {} }).map((x) => x.candidate).filter((c) => c.position === "support" || c.position === "oppose");
  assert.ok(scored.length >= 1);
  assert.ok(scored.every((c) => c.confidence > 0.6 && c.authenticity?.cap !== "weak"));
  assert.equal(await store.get("review/Scd3PT5QgKQ.json", { type: "json" }), null);
  assert.ok(logs.some((l) => /RECORD/.test(l)));
  ok("confirmed podcast interview is recorded from the politician's turns only, uncapped");
}

{
  const { store, raw, logs } = await run({ confirmed: false, reason: "speaker never identified" }, [
    { start: "0:12", text: "I will fight to lower prices for working families in my district.", speaker_is_politician: true, speaker_confidence: "high" },
  ]);
  assert.equal(raw.m.size, 0);
  const held = await store.get("review/Scd3PT5QgKQ.json", { type: "json" });
  assert.equal(held.status, "needs_review");
  assert.match(held.reason, /does not confirm/);
  assert.ok(logs.some((l) => /held for admin review/.test(l)));
  assert.equal(await store.get(queueKey("Scd3PT5QgKQ"), { type: "json" }), null);
  ok("unconfirmed identity is held for admin review and not published");
}

console.log(n + " checks passed");
