// raw-ingest-cron overlap lease (netlify/lib/raw-ingest-lease.mjs):
// Netlify's scheduler sometimes starts raw-ingest-cron 2–3 times ~15 s apart in
// one 5-minute slot. The first invocation holds a 90 s lease in the rotation
// store; later copies skip with HTTP 200; the lease is released in `finally`
// and expires on its own after 90 s if a run is killed.
import assert from "node:assert/strict";
import {
  acquireRawIngestLease, releaseRawIngestLease, leaseActive, leaseSkipLine,
  RAW_INGEST_LEASE_KEY, LEASE_TTL_MS,
} from "../netlify/lib/raw-ingest-lease.mjs";

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log(`  ok  ${name}`); }
  catch (e) { fail++; console.log(`  FAIL ${name}\n       ${e?.stack || e}`); }
}

// In-memory Blobs fake with etags and conditional writes (onlyIfNew / onlyIfMatch).
function blobStore({ conditional = true, beforeWrite = null } = {}) {
  const data = new Map();
  let seq = 0;
  const s = {
    data, writes: 0,
    async get(k) { const e = data.get(k); return e ? JSON.parse(JSON.stringify(e.v)) : null; },
    async setJSON(k, v, opts = {}) {
      if (beforeWrite) await beforeWrite(s, k);
      s.writes++;
      const cur = data.get(k);
      if (conditional && opts.onlyIfNew && cur) return { modified: false };
      if (conditional && opts.onlyIfMatch && (!cur || cur.etag !== opts.onlyIfMatch)) return { modified: false };
      data.set(k, { v: JSON.parse(JSON.stringify(v)), etag: `e${++seq}` });
      return { modified: true, etag: `e${seq}` };
    },
  };
  if (conditional) {
    s.getWithMetadata = async (k) => { const e = data.get(k); return e ? { data: JSON.parse(JSON.stringify(e.v)), etag: e.etag } : null; };
  }
  return s;
}
const clock = (iso) => { let t = Date.parse(iso); return { now: () => t, advance: (msec) => { t += msec; } }; };
const doc = (s) => s.data.get(RAW_INGEST_LEASE_KEY)?.v ?? null;

console.log("raw-ingest lease — helper");
assert.equal(LEASE_TTL_MS, 90_000, "lease TTL is 90 s");

await t("fresh acquire succeeds and stores holder / acquiredAt / expiresAt", async () => {
  const s = blobStore(); const c = clock("2026-12-21T04:00:20Z");
  const r = await acquireRawIngestLease(s, { holder: "A", now: c.now });
  assert.equal(r.status, "acquired");
  const d = doc(s);
  assert.equal(d.holder, "A");
  assert.equal(d.acquired_at, "2026-12-21T04:00:20.000Z");
  assert.equal(d.expires_at, "2026-12-21T04:01:50.000Z");
  assert.equal(d.released, false);
});

await t("overlapping acquire within 90 s is refused (held by the first)", async () => {
  const s = blobStore(); const c = clock("2026-12-21T04:00:20Z");
  await acquireRawIngestLease(s, { holder: "A", now: c.now });
  c.advance(16_000);
  const r = await acquireRawIngestLease(s, { holder: "B", now: c.now });
  assert.equal(r.status, "held");
  assert.equal(r.holder, "A");
  c.advance(16_000);
  const r3 = await acquireRawIngestLease(s, { holder: "C", now: c.now });
  assert.equal(r3.status, "held");
  assert.equal(doc(s).holder, "A", "the first holder keeps the lease");
  const line = leaseSkipLine(r);
  assert.match(line, /^\[raw-ingest-cron\] skipping overlapping invocation — lease held by A/);
  assert.match(line, /until 2026-12-21T04:01:50\.000Z/);
});

await t("two copies racing for a free lease: only one wins (conditional write)", async () => {
  let raced = false;
  const s = blobStore({ beforeWrite: async (st) => {
    if (raced) return;
    raced = true;
    // B slips in and takes the lease between A's read and A's write.
    st.setJSON = origSet; // avoid recursion
    await acquireRawIngestLease(st, { holder: "B", now: () => Date.parse("2026-12-21T04:00:20Z") });
  } });
  const origSet = s.setJSON;
  const r = await acquireRawIngestLease(s, { holder: "A", now: () => Date.parse("2026-12-21T04:00:20Z") });
  assert.equal(doc(s).holder, "B");
  assert.equal(r.status, "held", "A lost the race and sees B's lease");
});

await t("expired lease (> 90 s, e.g. a killed run) is safely taken over", async () => {
  const s = blobStore(); const c = clock("2026-12-21T04:00:20Z");
  await acquireRawIngestLease(s, { holder: "A", now: c.now });
  c.advance(90_000);
  assert.equal(leaseActive(doc(s), c.now()), false, "lease expires at exactly 90 s");
  const r = await acquireRawIngestLease(s, { holder: "B", now: c.now });
  assert.equal(r.status, "acquired");
  assert.equal(r.took_over, true);
  assert.equal(r.previous_holder, "A");
  assert.equal(doc(s).holder, "B");
});

await t("release clears the lease only if the caller still owns it", async () => {
  const s = blobStore(); const c = clock("2026-12-21T04:00:20Z");
  await acquireRawIngestLease(s, { holder: "A", now: c.now });
  assert.equal(await releaseRawIngestLease(s, "B", { now: c.now }), false, "B cannot release A's lease");
  assert.equal(leaseActive(doc(s), c.now()), true);
  assert.equal(await releaseRawIngestLease(s, "A", { now: c.now }), true);
  assert.equal(doc(s).released, true);
  assert.equal(leaseActive(doc(s), c.now()), false);
  // After release the next invocation acquires straight away.
  const r = await acquireRawIngestLease(s, { holder: "C", now: c.now });
  assert.equal(r.status, "acquired");
  assert.equal(r.took_over, false);
});

await t("a late release by an expired holder does not clear the new holder's lease", async () => {
  const s = blobStore(); const c = clock("2026-12-21T04:00:20Z");
  await acquireRawIngestLease(s, { holder: "A", now: c.now });
  c.advance(95_000);
  await acquireRawIngestLease(s, { holder: "B", now: c.now });
  assert.equal(await releaseRawIngestLease(s, "A", { now: c.now }), false);
  assert.equal(doc(s).holder, "B");
  assert.equal(leaseActive(doc(s), c.now()), true);
});

await t("store without conditional writes: read-back still stops a loser", async () => {
  const s = blobStore({ conditional: false }); const c = clock("2026-12-21T04:00:20Z");
  assert.equal((await acquireRawIngestLease(s, { holder: "A", now: c.now })).status, "acquired");
  assert.equal((await acquireRawIngestLease(s, { holder: "B", now: c.now })).status, "held");
});

await t("Blobs unavailable: acquire reports unavailable, never throws", async () => {
  const broken = { async get() { throw new Error("blobs down"); }, async getWithMetadata() { throw new Error("blobs down"); }, async setJSON() { throw new Error("blobs down"); } };
  assert.equal((await acquireRawIngestLease(broken)).status, "unavailable");
  assert.equal((await acquireRawIngestLease(null)).status, "unavailable");
  assert.equal(await releaseRawIngestLease(broken, "A"), false);
});

console.log("raw-ingest lease — scheduled entry point");
const cron = await import("../netlify/functions/raw-ingest-cron.mts");

function scheduledDeps(rotationStore, runImpl) {
  return {
    run: runImpl, store: blobStore(), lockerStore: blobStore(), rotationStore,
    suggestionsStore: blobStore(), triggerTranscriber: async () => {}, statedDb: null, wordGaps: null,
  };
}
async function quiet(fn) {
  const lines = []; const orig = console.log;
  console.log = (...a) => lines.push(a.join(" "));
  try { return { value: await fn(), lines }; } finally { console.log = orig; }
}

await t("scheduled: overlapping copy skips with HTTP 200 and one skip line, without running", async () => {
  const rs = blobStore();
  let started = 0, release;
  const gate = new Promise((r) => { release = r; });
  const slowRun = async () => { started++; await gate; return new Response(JSON.stringify({ ok: true, results: [] }), { status: 200 }); };
  const first = quiet(() => cron.scheduled(scheduledDeps(rs, slowRun)));
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(started, 1);
  const second = await quiet(() => cron.scheduled(scheduledDeps(rs, slowRun)));
  assert.equal(second.value.status, 200);
  assert.equal((await second.value.json()).skipped, true);
  assert.equal(started, 1, "the overlapping copy did not run");
  const skips = second.lines.filter((l) => l.includes("skipping overlapping invocation"));
  assert.equal(skips.length, 1, `one skip line, got ${JSON.stringify(second.lines)}`);
  assert.ok(!second.lines.some((l) => l.includes("job start")), "skip happens before job start / heartbeat");
  release();
  const f = await first;
  assert.equal(f.value.status, 200);
  assert.equal(doc(rs).released, true, "first run released the lease in finally");
  // Next invocation after release runs normally.
  const third = await quiet(() => cron.scheduled(scheduledDeps(rs, async () => { started++; return new Response("{}", { status: 200 }); })));
  assert.equal(started, 2);
  assert.equal(third.value.status, 200);
});

await t("scheduled: a run that throws still releases its lease", async () => {
  const rs = blobStore();
  await assert.rejects(() => quiet(() => cron.scheduled(scheduledDeps(rs, async () => { throw new Error("boom"); }))));
  assert.equal(doc(rs).released, true);
});

await t("scheduled: lease store failing never stops the run", async () => {
  const broken = { async get() { throw new Error("blobs down"); }, async getWithMetadata() { throw new Error("blobs down"); }, async setJSON() { throw new Error("blobs down"); }, async list() { return { blobs: [] }; } };
  let ran = 0;
  const r = await quiet(() => cron.scheduled(scheduledDeps(broken, async () => { ran++; return new Response("{}", { status: 200 }); })));
  assert.equal(ran, 1);
  assert.equal(r.value.status, 200);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
