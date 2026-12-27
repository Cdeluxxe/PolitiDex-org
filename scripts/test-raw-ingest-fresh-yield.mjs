#!/usr/bin/env node
// test-raw-ingest-fresh-yield.mjs — fresh-page lane yield fix:
//   · durable fetched-URL memory keeps URLs that aged out of the 6,000-entry seen ledger;
//   · raw-store backfill remembers frontier pages fetched before the durable memory existed;
//   · committee / leadership pages are picked after member-owned pages (not banned);
//   · spare run slots favour politicians with fewer Locker items;
//   · deferred promotions are persisted and drained on later runs.
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const F = await imp("netlify/lib/raw-ingest-fresh.mjs");
const fn = await imp("netlify/functions/raw-ingest-cron.mts");

let failures = 0, passed = 0;
const t = async (name, body) => {
  try { await body(); passed++; console.log("  ✓", name); }
  catch (e) { failures++; console.error("  ✗", name, "\n    ", e.message); }
};
const mem = () => {
  const data = new Map();
  return {
    data,
    async list({ prefix = "" } = {}) { return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
    async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async setJSON(k, v) { data.set(k, JSON.parse(JSON.stringify(v))); return { modified: true }; },
  };
};

const pages = (map) => async (url) => {
  const body = map[url];
  return { ok: body != null, status: body != null ? 200 : 404, url, headers: new Map([["content-type", "text/html; charset=UTF-8"]]), text: async () => body ?? "" };
};
const fakeDb = () => {
  const calls = { upsert: [], withdraw: [], read: [] };
  return { calls, async rowsFor(pid) { calls.read.push(pid); return []; }, async upsert(pid, rec) { calls.upsert.push({ pid, ...rec }); }, async withdraw(pid, keys) { calls.withdraw.push({ pid, keys }); } };
};
const HOME = "https://roy.house.gov";
const NEWSROOM = "https://roy.house.gov/media/press-releases";
const ROSTER = [{
  politician_id: "chip_roy", tier: 1, has_board: true, has_stances: true,
  sources: [{ politician_id: "chip_roy", topic: "cost_living", source_id: "known-homepage", source_type: "official homepage", url: HOME }],
  official: { politician_id: "chip_roy", topic: "cost_living", source_type: "official House newsroom", official_kind: "congress", source_id: "official-newsroom", url: NEWSROOM },
}];
const HTML = "<html><head><title>Congressman Chip Roy</title></head><body><h1>Welcome</h1><p>Serving the district with integrity every day.</p><p>Find services, news and more from the office here at home.</p></body></html>";
const runCron = async ({ rotationStore, db, logs }) => {
  const res = await fn.run({
    fetch: pages({ [HOME]: HTML, [NEWSROOM]: HTML }), store: mem(), now: () => new Date("2026-11-15T12:00:00.000Z"),
    log: (l) => logs.push(l), rotate: { roster: ROSTER, state: {}, counts: {} }, lockerStore: mem(), rotationStore, fresh: true, statedDb: db,
  });
  return res.json();
};
const cand = (pid, url, rank = 5, topic = "healthcare_costs") => ({ politician_id: pid, topic, source_type: "official press release", source_id: F.freshSourceId(url), url, rank });
const quiet = () => {};

await t("durable memory: a fetched URL stays remembered after it ages out of the seen ledger", async () => {
  const store = mem();
  const url = "https://roy.house.gov/media/press-releases/roy-old-statement-on-drug-costs";
  let state = F.normaliseFreshState(null, null);
  await F.loadDurableSeen(store, state, { all: true });
  F.markSeen(state, [url], "2026-12-01T00:00:00.000Z");
  await F.saveDurableSeen(store, state);
  // Simulate the ledger trimming: the URL is gone from seen.json, but harvested again into the frontier.
  state = F.normaliseFreshState({ items: { chip_roy: [cand("chip_roy", url)] } }, { urls: {} });
  await F.loadDurableSeen(store, state);
  assert.ok(F.wasFetched(state, url), "durable memory still knows the URL");
  const r = F.addFreshSources([], state, { politicians: ["chip_roy"], max: 36, perPolitician: 6, log: quiet });
  assert.equal(r.added.length, 0, "the aged-out URL is not pulled again");
  assert.equal(r.reasons["already fetched earlier (durable seen memory)"], 1);
  // mergeFrontier does not re-add it either.
  const st2 = F.normaliseFreshState(null, { urls: {} });
  await F.loadDurableSeen(store, st2, { all: true });
  assert.equal(F.mergeFrontier(st2, [cand("chip_roy", url)]), 0, "harvest does not re-queue it");
});

await t("durable memory: a run loads every shard, so an aged-out URL harvested while off the frontier is not re-queued", async () => {
  const store = mem();
  const old = "https://roy.house.gov/media/press-releases/roy-old-statement-on-drug-costs";
  let state = F.normaliseFreshState(null, null);
  await F.loadDurableSeen(store, state);
  F.markSeen(state, [old], "2026-12-01T00:00:00.000Z");
  await F.saveDurableSeen(store, state);
  // Later run: the URL has left the frontier and aged out of the ledger, then a page links to it again.
  const next = F.normaliseFreshState({ items: {} }, { urls: {} });
  await F.loadDurableSeen(store, next);
  assert.equal(F.mergeFrontier(next, [cand("chip_roy", old)]), 0, "harvest does not re-queue the aged-out URL");
  let other = null;
  for (let i = 0; i < 500 && !other; i++) {
    const u = "https://roy.house.gov/media/press-releases/other-" + i;
    if (F.seenShardOf(F.seenHash(u)) !== F.seenShardOf(F.seenHash(old))) other = u;
  }
  const next2 = F.normaliseFreshState({ items: { chip_roy: [cand("chip_roy", other)] } }, { urls: {} });
  await F.loadDurableSeen(store, next2);
  assert.equal(F.mergeFrontier(next2, [cand("chip_roy", old)]), 0, "still remembered when the frontier only touches other shards");
});

await t("durable memory: saving a shard that was not loaded merges with the stored shard", async () => {
  const store = mem();
  const urls = Array.from({ length: 60 }, (_, i) => `https://example.house.gov/media/press-releases/release-${i}`);
  let s1 = F.normaliseFreshState(null, null);
  await F.loadDurableSeen(store, s1, { all: true });
  F.rememberFetched(s1, urls);
  await F.saveDurableSeen(store, s1);
  // A later run loads no shards (empty frontier), then fetches one new URL.
  const s2 = F.normaliseFreshState(null, null);
  await F.loadDurableSeen(store, s2);
  const fresh = "https://example.house.gov/media/press-releases/brand-new-release";
  F.markSeen(s2, [fresh], "2026-12-02T00:00:00.000Z");
  await F.saveDurableSeen(store, s2);
  const s3 = F.normaliseFreshState(null, null);
  await F.loadDurableSeen(store, s3, { all: true });
  for (const u of [...urls, fresh]) assert.ok(F.wasFetched(s3, u), `kept ${u}`);
});

await t("raw-store backfill: frontier pages already stored under their fresh source id are remembered", async () => {
  const raw = mem();
  const old = "https://budget.house.gov/press-release/old-budget-release";
  const never = "https://smith.house.gov/media/press-releases/never-fetched-release";
  await raw.setJSON(`arrington/cost_living/${F.freshSourceId(old)}/2026-12-20T10-00-00-000Z.json`, { url: old });
  const state = F.normaliseFreshState({ items: { arrington: [cand("arrington", old)], smith: [cand("smith", never)] } }, { urls: {} });
  await F.loadDurableSeen(null, state);
  const bf = await F.backfillDurableFromRawStore(raw, state, { log: quiet });
  assert.equal(bf.remembered, 1);
  assert.ok(F.wasFetched(state, old), "old fetched page remembered");
  assert.ok(!F.wasFetched(state, never), "never-fetched page stays eligible");
  F.mergeFrontier(state, []);
  assert.ok(!(state.frontier.arrington || []).length, "remembered page leaves the frontier");
  const r = F.addFreshSources([], state, { politicians: ["smith"], max: 36, perPolitician: 6, log: quiet });
  assert.deepEqual(r.added.map((x) => x.url), [never]);
});

await t("committee / leadership pages are recognised; member sites are not", () => {
  for (const u of ["https://budget.house.gov/press-release/x", "https://democrats-homeland.house.gov/news/press-releases/x", "https://www.judiciary.senate.gov/press/x", "https://rules.house.gov/resources/x", "https://www.democrats.senate.gov/newsroom/x"]) assert.ok(F.isCommitteeLeadershipUrl(u), u);
  for (const u of ["https://roy.house.gov/media/press-releases/x", "https://ocasio-cortez.house.gov/media/x", "https://www.cruz.senate.gov/newsroom/x", "https://gabriel.asmdc.org/press-releases/x"]) assert.ok(!F.isCommitteeLeadershipUrl(u), u);
});

await t("committee / leadership pages are picked after member-owned pages, but still picked when alone", () => {
  const cm = "https://budget.house.gov/press-release/committee-release-ranked-high";
  const own = "https://arrington.house.gov/news/documentsingle.aspx?DocumentID=1";
  const state = F.normaliseFreshState({ items: { arrington: [cand("arrington", cm, 9), cand("arrington", own, 1)] } }, { urls: {} });
  const r = F.addFreshSources([], state, { politicians: ["arrington"], max: 36, perPolitician: 6, per: 1, log: quiet });
  assert.deepEqual(r.added.map((x) => x.url), [own], "member page wins despite lower rank");
  const only = F.normaliseFreshState({ items: { arrington: [cand("arrington", cm, 9)] } }, { urls: {} });
  const r2 = F.addFreshSources([], only, { politicians: ["arrington"], max: 36, perPolitician: 6, per: 1, log: quiet });
  assert.deepEqual(r2.added.map((x) => x.url), [cm], "committee page is deprioritised, not banned");
});

await t("spare run slots favour politicians with fewer Locker items", () => {
  const a = "https://covered.house.gov/media/press-releases/a-release";
  const b = "https://thin.house.gov/media/press-releases/b-release";
  const state = F.normaliseFreshState({ items: { covered: [cand("covered", a, 9)], thin: [cand("thin", b, 3)] } }, { urls: {} });
  const counts = { "covered|healthcare_costs": { strong: 8, weak: 2 }, "covered|cost_living": { strong: 3, weak: 0 } };
  const r = F.addFreshSources([], state, { politicians: [], max: 36, perPolitician: 6, spare: 1, counts, log: quiet });
  assert.deepEqual(r.added.map((x) => x.politician_id), ["thin"], "zero-card politician gets the spare slot");
  const r2 = F.addFreshSources([], F.normaliseFreshState({ items: { covered: [cand("covered", a, 9)], thin: [cand("thin", b, 3)] } }, { urls: {} }), { politicians: [], max: 36, perPolitician: 6, spare: 1, log: quiet });
  assert.deepEqual(r2.added.map((x) => x.politician_id), ["covered"], "without counts the rank order is unchanged");
});

await t("deferred promotions: queue helpers round-trip and tolerate bad docs", async () => {
  const store = mem();
  assert.deepEqual(await fn.readPromotionDeferred(store), []);
  await fn.savePromotionDeferred(store, ["a", "b", "a"]);
  assert.deepEqual(await fn.readPromotionDeferred(store), ["a", "b"]);
  await store.setJSON(fn.PROMOTION_DEFERRED_KEY, { pids: "nope" });
  assert.deepEqual(await fn.readPromotionDeferred(store), []);
  assert.ok(fn.PROMOTION_DRAIN_DEADLINE_MS < 60_000 && fn.PROMOTION_DRAIN_PER_RUN > 0);
});

await t("deferred promotions: a queued politician is recomputed on a later run and leaves the queue", async () => {
  const rotationStore = mem();
  await fn.savePromotionDeferred(rotationStore, ["queued_person"]);
  const db = fakeDb(); const logs = [];
  const r = await runCron({ rotationStore, db, logs });
  assert.ok(db.calls.read.includes("queued_person"), `queued politician recomputed: ${JSON.stringify(db.calls.read)}`);
  const after = await fn.readPromotionDeferred(rotationStore);
  assert.ok(!after.includes("queued_person"), `drained: ${JSON.stringify(after)}`);
  assert.ok((r.stated_positions?.drained_from_queue || 0) >= 1, "drain counted");
});

await t("deferred promotions: politicians deferred by the run budget are saved to the queue", async () => {
  const rotationStore = mem();
  const db = fakeDb(); const logs = [];
  const realNow = Date.now;
  let calls = 0;
  // Every clock read after the run starts jumps past the 25 s budget, so the
  // promotion step finds itself over budget (as production runs usually do).
  Date.now = () => realNow() + (++calls > 3 ? 30_000 : 0);
  let r;
  try { r = await runCron({ rotationStore, db, logs }); } finally { Date.now = realNow; }
  const q = await fn.readPromotionDeferred(rotationStore);
  assert.ok((r.stated_positions?.deferred || 0) >= 1, `deferred: ${JSON.stringify(r.stated_positions)}`);
  assert.ok(q.includes("chip_roy"), `deferred politician persisted: ${JSON.stringify(q)} · ${logs.filter((l) => l.startsWith("stated-positions")).join(" | ")}`);
});

console.log(`\n${failures ? "✗" : "✓"} raw-ingest fresh yield: ${passed} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
