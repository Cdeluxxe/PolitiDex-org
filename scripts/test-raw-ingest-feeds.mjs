#!/usr/bin/env node
// test-raw-ingest-feeds.mjs — official press-release feeds (official_feed),
// and the URL correction map. (host_cooldowns is tested in test-raw-ingest-suggestions.mjs.)
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const core = await imp("netlify/lib/raw-ingest-core.mjs");
const social = await imp("netlify/lib/raw-ingest-social.mjs");
const types = await imp("netlify/lib/raw-ingest-source-types.mjs");
const corr = await imp("netlify/lib/raw-ingest-corrections.mjs");
const fresh = await imp("netlify/lib/raw-ingest-fresh.mjs");

let failures = 0, passed = 0;
const t = async (name, body) => { try { await body(); passed++; console.log("  ✓", name); } catch (e) { failures++; console.error("  ✗", name, "\n    ", e.message); } };

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>
<item><title>Rep. A &amp; B act</title><link>http://a.house.gov/media/press-releases/one</link><pubDate>Mon, 20 Jul 2026 15:54:44 +0000</pubDate>
<description>&lt;p&gt;I will &lt;strong&gt;support&lt;/strong&gt; lower prices.&lt;/p&gt;</description></item>
<item><title>Off host</title><link>https://elsewhere.com/x</link><description>no</description></item>
<item><title>Two</title><link>https://a.house.gov/media/press-releases/two?utm_source=rss&amp;id=2</link><description><![CDATA[<p>Second.</p>]]></description></item>
</channel></rss>`;
const ATOM = `<feed><entry><title>T</title><link href="https://a.house.gov/n/3"/><updated>2026-01-01</updated><content type="html">&lt;p&gt;Body&lt;/p&gt;</content></entry></feed>`;
const memStore = () => { const m = new Map(); return { m, async get(k) { return m.has(k) ? JSON.stringify(m.get(k)) : null; }, async setJSON(k, v) { m.set(k, v); } }; };
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, url: "x", headers: new Map(), text: async () => body });
const SRC = { politician_id: "p1", topic: "cost_living", source_type: "official House press release feed", source_class: "official_feed", source_id: "official-feed", url: "https://a.house.gov/rss.xml" };

await t("RSS and Atom items parse; entity-escaped HTML is decoded", () => {
  const it = social.parseFeedItems(RSS);
  assert.equal(it.length, 3); assert.match(it[0].html, /^<p>I will <strong>support/);
  assert.equal(social.parseFeedItems(ATOM)[0].link, "https://a.house.gov/n/3");
});

await t("a feed item becomes one page-shaped record linked to the item's own page; off-host items are dropped", () => {
  const recs = social.parseFeedItems(RSS).map((i) => social.feedItemRecord(SRC, i, "t")).filter(Boolean);
  assert.equal(recs.length, 2);
  assert.equal(recs[0].url, "https://a.house.gov/media/press-releases/one", "http upgraded to https");
  assert.equal(recs[1].url, "https://a.house.gov/media/press-releases/two?id=2", "utm_ tracking removed");
  assert.equal(recs[0].feed_url, SRC.url); assert.match(recs[0].body, /lower prices/);
});

await t("pullOfficialFeed stores each new item once, runs the hook, and never rewrites a stored item", async () => {
  const store = memStore(), hooked = [];
  const deps = { fetch: async () => res(200, RSS), store, onRecord: async (r) => hooked.push(r.url), log: () => {} };
  const a = await core.pullOne(SRC, deps);
  assert.equal(a.ok, true); assert.equal(a.feed.stored, 2); assert.equal(hooked.length, 2);
  const b = await core.pullOne(SRC, deps);
  assert.equal(b.feed.stored, 0); assert.equal(b.feed.seen, 2); assert.equal(hooked.length, 2);
  assert.equal(store.m.size, 2);
});

await t("a blocked or empty feed is a classified failure", async () => {
  const a = await core.pullOne(SRC, { fetch: async () => res(403, "no"), store: memStore(), log: () => {} });
  assert.equal(a.ok, false); assert.equal(a.error_class, "http_403");
  const b = await core.pullOne(SRC, { fetch: async () => res(200, "<rss><channel/></rss>"), store: memStore(), log: () => {} });
  assert.equal(b.ok, false); assert.equal(b.error_class, "empty");
});

await t("every configured feed is in the roster once, as a non-harvestable official_feed", () => {
  assert.deepEqual(core.OFFICIAL_FEEDS_MISSING, []);
  assert.equal(types.OFFICIAL_FEEDS.length, 8);
  for (const f of types.OFFICIAL_FEEDS) {
    assert.match(f.url, /^https:\/\//); assert.ok(f.found_on, `${f.url}: says where the feed is advertised`);
    const row = core.ROSTER.find((r) => r.politician_id === f.politician_id);
    const hits = [...row.sources].filter((s) => s.url === f.url);
    assert.equal(hits.length, 1, `${f.url} once in ${f.politician_id}'s row`);
    assert.equal(hits[0].source_class, "official_feed");
    assert.equal(fresh.isHarvestable(hits[0]), false);
  }
  assert.ok("official_feed" in types.SOURCE_CLASSES);
});

await t("corrections: dead or moved URLs are replaced or dropped, and the replacement is already used once", () => {
  const pages = (pid) => { const r = core.ROSTER.find((x) => x.politician_id === pid); return [...r.sources, ...(r.official ? [r.official] : [])].map((s) => s.url); };
  // Every correction is either applied on this roster or already moot because its dead URL is no longer on the row
  // (the loop below checks every dead `from` URL is gone). A floor on the applied count went stale as sources moved.
  assert.ok(core.URL_CORRECTIONS_APPLIED.length >= 1, "corrections are applied");
  assert.ok(core.URL_CORRECTIONS_APPLIED.length <= corr.URL_CORRECTIONS.length, "no correction applied twice");
  for (const a of core.URL_CORRECTIONS_APPLIED) assert.ok(corr.URL_CORRECTIONS.some((c) => c.politician_id === a.politician_id && c.from === a.from), `${a.politician_id}: applied correction is a known one`);
  assert.ok(pages("britt").includes("https://www.britt.senate.gov/media/press-releases/") && !pages("britt").some((u) => /britt\.senate\.gov\/news/.test(u)));
  assert.ok(!pages("brian_mast").some((u) => /mast\.house\.gov\/media\/press-releases/.test(u)));
  assert.ok(pages("angie_craig").includes("https://democrats-agriculture.house.gov/") && !pages("angie_craig").some((u) => /agriculture-democrats/.test(u)));
  const page = (pid) => { const r = core.ROSTER.find((x) => x.politician_id === pid); return [...r.sources, ...(r.official ? [r.official] : [])]; };
  const hemmer = page("hemmer_tn").find((s) => /capitol\.tn\.gov/.test(s.url));
  assert.ok(pages("hemmer_tn").every((u) => !/calebhemmer\.com/.test(u)) && hemmer);
  assert.equal(hemmer.resolved_by, "openstates");
  assert.equal(hemmer.source_class, "state_legislature");
  const wiklund = page("wiklund_mn").find((s) => /mnsenate\.gov/.test(s.url));
  assert.ok(pages("wiklund_mn").every((u) => !/wiklundforsenate/.test(u)) && wiklund);
  assert.equal(wiklund.resolved_by, "openstates");
  assert.equal(wiklund.source_class, "state_legislature");
  // Angie Craig is a curated (not full-roster) row: only the host moved.
  assert.ok(page("angie_craig").every((s) => s.source_class === "curated_page" && !s.resolved_by));
  for (const r of core.ROSTER) for (const s of [...r.sources, ...(r.official ? [r.official] : [])]) for (const c of corr.URL_CORRECTIONS) if (c.politician_id === r.politician_id) assert.notEqual(fresh.normUrl(s.url), fresh.normUrl(c.from), `${c.from} gone from ${r.politician_id}`);
  const keys = core.ROSTER.flatMap((r) => [...r.sources].map((s) => `${r.politician_id}|${core.rawKey(s, "t")}`));
  assert.equal(new Set(keys).size, keys.length, "raw record keys stay unique");
});

console.log(failures ? `✗ raw-ingest feeds: ${passed} passed, ${failures} failed` : `✓ raw-ingest feeds: ${passed} passed`);
process.exit(failures ? 1 : 0);
