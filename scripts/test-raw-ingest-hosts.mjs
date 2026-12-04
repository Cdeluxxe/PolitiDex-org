#!/usr/bin/env node
// test-raw-ingest-hosts.mjs — fetch-failure classes, per-cycle host skipping,
// probe-first pulls, bounded Locker reads and frontier consumption (spare run
// slots + skip reasons) for the raw-ingest cron.
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const H = await imp("netlify/lib/raw-ingest-hosts.mjs");
const F = await imp("netlify/lib/raw-ingest-fresh.mjs");
const L = await imp("netlify/lib/locker-read.mjs");
const SP = await imp("netlify/lib/stated-positions-core.mjs");

let failures = 0, passed = 0;
const t = async (name, body) => {
  try { await body(); passed++; console.log("  ✓", name); }
  catch (e) { failures++; console.error("  ✗", name, "\n    ", e.message); }
};
const undiciErr = (code, message) => { const e = new TypeError("fetch failed"); e.cause = Object.assign(new Error(message), { code }); return e; };

await t("fetch failures are classified from the undici cause", () => {
  assert.equal(H.classifyFetchError(undiciErr("ENOTFOUND", "getaddrinfo ENOTFOUND x.gov")).cls, "dns");
  assert.equal(H.classifyFetchError(undiciErr("ECONNRESET", "read ECONNRESET")).cls, "reset");
  assert.equal(H.classifyFetchError(undiciErr("UND_ERR_CONNECT_TIMEOUT", "Connect Timeout Error")).cls, "timeout");
  assert.equal(H.classifyFetchError(undiciErr("EMFILE", "too many open files")).cls, "local_fd");
  assert.equal(H.classifyFetchError(undiciErr("CERT_HAS_EXPIRED", "certificate has expired")).cls, "tls");
  assert.equal(H.classifyFetchError(Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" })).cls, "timeout");
  assert.equal(H.classifyFetchError(new Error("HTTP 403")).cls, "http_403");
  assert.equal(H.classifyFetchError(new Error("HTTP 429")).cls, "http_429");
  assert.equal(H.classifyFetchError(new Error("HTTP 503")).cls, "http_5xx");
  assert.equal(H.classifyFetchError(new Error("HTTP 404")).cls, "http_404");
  assert.match(H.describeFetchError(undiciErr("ENOTFOUND", "getaddrinfo ENOTFOUND x.gov")).error, /^fetch failed \(dns: ENOTFOUND: getaddrinfo/);
});

await t("a host failing at host level is skipped for the rest of the cycle; 404s and outages never count", () => {
  const h = H.normaliseHostHealth(null, 7);
  H.recordHostResults(h, [{ ok: false, url: "https://a.gov/x", error_class: "http_403", error: "HTTP 403" }, { ok: false, url: "https://b.gov/x", error_class: "http_404", error: "HTTP 404" }, { ok: true, url: "https://c.gov/" }]);
  const r = H.recordHostResults(h, [{ ok: false, url: "https://a.gov/y", error_class: "reset", error: "fetch failed" }, { ok: true, url: "https://c.gov/" }]);
  assert.deepEqual([...H.skippedHosts(h).keys()], ["a.gov"]);
  assert.deepEqual(r.newlySkipped, ["a.gov"]);
  const kept = H.filterSkippedHosts([{ url: "https://www.a.gov/p" }, { url: "https://b.gov/p" }], H.skippedHosts(h));
  assert.equal(kept.kept.length, 1); assert.equal(kept.dropped.length, 1);
  // A new cycle starts clean.
  assert.equal(H.skippedHosts(H.normaliseHostHealth({ cycle: 7, hosts: h.hosts }, 8)).size, 0);
  // Every fetch failing at network level across hosts = run-side outage: no host penalised.
  const h2 = H.normaliseHostHealth(null, 1);
  const out = H.recordHostResults(h2, ["a", "b", "c", "d"].flatMap((x) => [1, 2].map((i) => ({ ok: false, url: `https://${x}.gov/${i}`, error_class: "dns", error: "fetch failed" }))));
  assert.equal(out.outage, true);
  assert.equal(H.skippedHosts(h2).size, 0);
});

await t("probe-first: a dead host costs one fetch, healthy hosts pull everything", async () => {
  const calls = [];
  const pull = async (s) => { calls.push(s.url); return s.url.includes("dead") ? { ok: false, url: s.url, error_class: "timeout", error: "x" } : { ok: true, url: s.url }; };
  const srcs = [1, 2, 3].map((i) => ({ url: `https://dead.gov/${i}` })).concat([1, 2].map((i) => ({ url: `https://ok.gov/${i}` })));
  const res = await H.pullProbeFirst(srcs, pull, { log: () => {} });
  assert.equal(calls.filter((u) => u.includes("dead")).length, 1);
  assert.equal(res.filter((r) => r.host_skipped).length, 2);
  assert.equal(res.filter((r) => r.ok).length, 2);
  assert.deepEqual(res.map((r) => r.url), srcs.map((s) => s.url));
});

await t("run-level host skip: a host failing on a later page stops costing fetches", async () => {
  const calls = [];
  // govinfo.gov: the probe page succeeds, the next one times out — the rest are skipped.
  const pull = async (s) => { calls.push(s.url); await new Promise((r) => setTimeout(r, 2)); return /govinfo\.gov\/2$/.test(s.url) ? { ok: false, url: s.url, error_class: "timeout", error: "x" } : { ok: true, url: s.url }; };
  const srcs = [1, 2, 3, 4, 5, 6, 7].map((i) => ({ url: `https://www.govinfo.gov/${i}` })).concat([1, 2, 3].map((i) => ({ url: `https://ok.gov/${i}` })));
  const failedHosts = new Map(), skippedSeen = [], lines = [];
  const res = await H.pullProbeFirst(srcs, pull, { log: (l) => lines.push(l), failedHosts, concurrency: 1, onSkip: (r) => skippedSeen.push(r.url) });
  assert.equal(calls.filter((u) => u.includes("govinfo")).length, 2);
  assert.equal(res.filter((r) => r.host_skipped).length, 5);
  assert.equal(skippedSeen.length, 5);
  assert.equal(failedHosts.get("govinfo.gov").skipped, 5);
  assert.equal(failedHosts.get("govinfo.gov").cls, "timeout");
  assert.ok(lines.some((l) => /^raw-ingest: HOST-SKIP \(this run\) govinfo\.gov — a page failed \(timeout/.test(l)));
  assert.equal(res.filter((r) => r.ok).length, 4);
  assert.deepEqual(res.map((r) => r.url), srcs.map((s) => s.url));
  // A page-level failure (404) never skips the host.
  const f2 = new Map();
  const r2 = await H.pullProbeFirst([1, 2, 3].map((i) => ({ url: `https://clerk.house.gov/${i}` })), async (s) => ({ ok: false, url: s.url, error_class: "http_404", error: "HTTP 404" }), { log: () => {}, failedHosts: f2 });
  assert.equal(r2.filter((r) => r.host_skipped).length, 0);
  assert.equal(f2.size, 0);
});

await t("run-level host skip: no pull starts once shouldStart() says stop", async () => {
  let open = true; const calls = [];
  const pull = async (s) => { calls.push(s.url); open = false; return { ok: true, url: s.url }; };
  const srcs = [1, 2, 3].map((i) => ({ url: `https://a.gov/${i}` }));
  const res = await H.pullProbeFirst(srcs, pull, { log: () => {}, shouldStart: () => open });
  assert.equal(calls.length, 1);
  assert.equal(res.filter(Boolean).length, 1);
});

await t("Locker reads are bounded and keep order", async () => {
  let inflight = 0, peak = 0;
  const store = { async get(k) { inflight++; peak = Math.max(peak, inflight); await new Promise((r) => setTimeout(r, 2)); inflight--; return { k }; } };
  const keys = Array.from({ length: 500 }, (_, i) => `p/${i}`);
  const docs = await L.readLockerDocs(store, keys);
  assert.ok(peak <= L.LOCKER_READ_CONCURRENCY, `peak ${peak}`);
  assert.deepEqual(docs.map((d) => d.doc.k), keys);
});

const cand = (pid, i, host = `${pid}.gov`) => ({ politician_id: pid, topic: "cost_living", source_type: "official press release", source_class: "fresh_press_release", source_id: `fresh-${pid}${i}`, url: `https://${host}/news/a-b-c-${i}`, found_from: `https://${host}/news`, rank: 5 - i });

await t("frontier: free run slots take other politicians' pages; every skip has a reason", () => {
  const state = { frontier: { planned: [cand("planned", 1)], other: [cand("other", 1), cand("other", 2), cand("other", 3)], down: [cand("down", 1, "dead.gov")] }, seen: {} };
  state.seen[F.normUrl(cand("planned", 1).url)] = "x";
  const lines = [];
  const base = [{ politician_id: "planned", topic: "cost_living", url: "https://planned.gov/", source_type: "official homepage", source_id: "known-homepage" }];
  const r = F.addFreshSources(base, state, { politicians: ["planned"], max: 36, perPolitician: 6, skipHosts: new Set(["dead.gov"]), spare: 12, log: (l) => lines.push(l) });
  assert.equal(r.added.length, 2);
  assert.ok(r.added.every((a) => a.politician_id === "other" && a.spare_slot));
  assert.equal(r.reasons["already fetched (seen ledger)"], 1);
  assert.equal(r.reasons["host failing this cycle (skipped)"], 1);
  assert.ok(lines.some((l) => /^discovery: frontier — 1 planned politician\(s\), 1 with frontier pages .* considered \d+ candidate\(s\): 2 added \(0 for planned politicians, 2 in spare run slots\)/.test(l)), lines.join("\n"));
  assert.ok(lines.some((l) => /^discovery: frontier SKIP down https:\/\/dead\.gov\/.* — host failing this cycle/.test(l)));
});

await t("frontier: the run cap is never exceeded by spare-slot pages", () => {
  const state = { frontier: { other: [cand("other", 1), cand("other", 2)] }, seen: {} };
  const base = Array.from({ length: 36 }, (_, i) => ({ politician_id: `p${i}`, topic: "cost_living", url: `https://p${i}.gov/`, source_type: "official homepage" }));
  const r = F.addFreshSources(base, state, { politicians: [], max: 36, perPolitician: 6, spare: 12, log: () => {} });
  assert.equal(r.sources.length, 36);
  assert.equal(r.added.length, 0);
});

await t("failing fresh pages leave the frontier (page-level at once, host-level after retries)", () => {
  const state = { frontier: { a: [cand("a", 1), cand("a", 2)] }, seen: {} };
  const res = [{ ok: false, url: cand("a", 1).url, error_class: "http_404" }, { ok: false, url: cand("a", 2).url, error_class: "timeout" }];
  F.noteFreshFailures(state, res, { hostLevel: H.HOST_LEVEL });
  assert.equal(state.frontier.a.length, 1);
  F.noteFreshFailures(state, [res[1]], { hostLevel: H.HOST_LEVEL });
  assert.equal(state.frontier.a, undefined);
  // An outage retires nothing.
  const s2 = { frontier: { a: [cand("a", 1)] }, seen: {} };
  F.noteFreshFailures(s2, [res[0]], { outage: true, hostLevel: H.HOST_LEVEL });
  assert.equal(s2.frontier.a.length, 1);
});

await t("a stated-positions database error names its cause, not just the SQL", () => {
  const e = new Error('Failed query: select "id", "politician_id" from "pdx_stated_positions" where "pdx_stated_positions"."politician_id" = $1\nparams: x');
  e.cause = undiciErr("ENOTFOUND", "getaddrinfo ENOTFOUND db.example");
  assert.equal(SP.describeDbError(e), "query on pdx_stated_positions failed — cause: fetch failed ← ENOTFOUND getaddrinfo ENOTFOUND db.example");
});

// ── Cross-cycle cooldowns ───────────────────────────────────────────────────
const fail = (host, cls = "http_403", path = "/p") => ({ ok: false, url: `https://${host}${path}`, error_class: cls, error: cls === "http_403" ? "HTTP 403" : "fetch failed" });
const DAY = 86400000;
const T0 = new Date("2026-12-04T12:00:00Z");
const at = (days = 0, mins = 0) => new Date(T0.getTime() + days * DAY + mins * 60000).toISOString();

await t("a feed URL has its own health key; a blocked page does not cool the feed", () => {
  assert.equal(H.healthKey("https://www.moody.senate.gov/press-releases/"), "moody.senate.gov");
  for (const u of ["https://www.moody.senate.gov/press-releases/feed/", "https://garbarino.house.gov/rss.xml", "https://huffman.house.gov/rss/feeds/", "https://www.youtube.com/feeds/videos.xml?channel_id=UCx"]) assert.match(H.healthKey(u), /~feed$/, u);
  const h = H.normaliseHostHealth(null, 1);
  for (let i = 0; i < 3; i++) H.recordHostResults(h, [fail("moody.senate.gov"), { ok: true, url: "https://www.moody.senate.gov/press-releases/feed/" }], { at: at(0, i) });
  assert.ok(H.coolingHosts(h, new Date(at(0, 5))).has("moody.senate.gov"));
  assert.ok(!H.coolingHosts(h, new Date(at(0, 5))).has("moody.senate.gov~feed"));
  const kept = H.filterSkippedHosts([{ url: "https://www.moody.senate.gov/press-releases/" }, { url: "https://www.moody.senate.gov/press-releases/feed/" }], H.skippedHosts(h, new Date(at(0, 5))));
  assert.deepEqual(kept.kept.map((s) => s.url), ["https://www.moody.senate.gov/press-releases/feed/"]);
});

await t("three 403 runs in a row start a 3-day cooldown; a success in between resets the count", () => {
  const h = H.normaliseHostHealth(null, 1);
  H.recordHostResults(h, [fail("a.gov")], { at: at(0, 0) });
  H.recordHostResults(h, [fail("a.gov")], { at: at(0, 5) });
  assert.equal(H.coolingHosts(h, new Date(at(0, 6))).size, 0, "two 403s are not enough");
  H.recordHostResults(h, [{ ok: true, url: "https://a.gov/x" }], { at: at(0, 10) });
  assert.equal(h.cooldowns["a.gov"], undefined, "a success clears the streak");
  for (let i = 0; i < 2; i++) H.recordHostResults(h, [fail("a.gov")], { at: at(0, 15 + i) });
  const r = H.recordHostResults(h, [fail("a.gov")], { at: at(0, 20) });
  assert.deepEqual(r.newlyCooled, ["a.gov"]);
  assert.equal(h.cooldowns["a.gov"].until, new Date(new Date(at(0, 20)).getTime() + 3 * DAY).toISOString());
  assert.ok(H.skippedHosts(h, new Date(at(2))).has("a.gov"));
  assert.ok(!H.skippedHosts(h, new Date(at(3, 21))).has("a.gov"), "retried after the cooldown");
});

await t("other failures need four runs in a row; 404s, empty pages and run-side outages never count", () => {
  const h = H.normaliseHostHealth(null, 1);
  for (let i = 0; i < 3; i++) H.recordHostResults(h, [fail("b.gov", "timeout")], { at: at(0, i) });
  assert.equal(H.coolingHosts(h, new Date(at(0, 4))).size, 0);
  H.recordHostResults(h, [fail("b.gov", "reset")], { at: at(0, 4) });
  assert.ok(H.coolingHosts(h, new Date(at(0, 5))).has("b.gov"));
  const h2 = H.normaliseHostHealth(null, 1);
  for (let i = 0; i < 6; i++) H.recordHostResults(h2, [{ ok: false, url: "https://c.gov/x", error_class: "http_404", error: "HTTP 404" }, { ok: false, url: "https://c.gov/y", error_class: "empty", error: "empty body" }], { at: at(0, i) });
  assert.equal(Object.keys(h2.cooldowns).length, 0);
  const h3 = H.normaliseHostHealth(null, 1);
  for (let i = 0; i < 6; i++) H.recordHostResults(h3, ["a", "b", "c", "d"].map((x) => fail(`${x}.gov`, "dns")), { at: at(0, i) });
  assert.equal(Object.keys(h3.cooldowns).length, 0, "an outage penalises nobody");
});

await t("cooldowns double after each failed comeback, up to 30 days, and survive a new cycle", () => {
  const h = H.normaliseHostHealth(null, 1);
  let now = 0; const days = [];
  for (let strike = 1; strike <= 7; strike++) {
    const need = strike === 1 ? 3 : 1; // the first try after a cooldown is a probation
    for (let i = 0; i < need; i++) H.recordHostResults(h, [fail("d.gov")], { at: at(now, i) });
    days.push(h.cooldowns["d.gov"].days);
    now = Math.ceil((new Date(h.cooldowns["d.gov"].until).getTime() - T0.getTime()) / DAY) + 0.01;
  }
  assert.deepEqual(days, [3, 6, 12, 24, 30, 30, 30]);
  const next = H.normaliseHostHealth(JSON.parse(JSON.stringify(h)), 2);
  assert.deepEqual(next.hosts, {});
  assert.equal(next.cooldowns["d.gov"].strikes, 7, "cooldowns are kept across cycles");
  H.recordHostResults(next, [{ ok: true, url: "https://d.gov/" }], { at: at(now) });
  assert.equal(next.cooldowns["d.gov"], undefined, "a success clears the host");
});

await t("cooldownSummary lists active and past cooldowns for the admin chips", () => {
  const h = H.normaliseHostHealth(null, 1);
  for (let i = 0; i < 3; i++) H.recordHostResults(h, [fail("e.gov")], { at: at(0, i) });
  const s = H.cooldownSummary(h, new Date(at(1)));
  assert.equal(s.length, 1); assert.equal(s[0].active, true); assert.equal(s[0].host, "e.gov"); assert.equal(s[0].strikes, 1);
  assert.equal(H.cooldownSummary(h, new Date(at(4)))[0].active, false);
});

await t("probe-first groups a feed apart from its host's pages", async () => {
  const seen = [];
  const pull = async (s) => { seen.push(s.url); return s.url.endsWith("/feed/") ? { ok: true, url: s.url } : { ok: false, url: s.url, error_class: "http_403", error: "HTTP 403" }; };
  const res = await H.pullProbeFirst([{ url: "https://x.gov/a" }, { url: "https://x.gov/b" }, { url: "https://x.gov/feed/" }], pull, { log: () => {} });
  assert.equal(res[2].ok, true, "the feed is pulled although the page failed");
  assert.equal(res[1].host_skipped, true);
});

console.log(failures ? `✗ raw-ingest hosts: ${passed} passed, ${failures} failed` : `✓ raw-ingest hosts: ${passed} passed`);
process.exit(failures ? 1 : 0);
