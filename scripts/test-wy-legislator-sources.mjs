#!/usr/bin/env node
// test-wy-legislator-sources.mjs — official and campaign pages for Wyoming
// legislators (WY_LEGISLATOR_SOURCES in netlify/lib/raw-ingest-source-types.mjs,
// merged by raw-ingest-core.mjs).
//   1. Every sitting legislator in db/wy-legislature-votes.json has exactly one
//      official 2026 wyoleg.gov member page, https, with found_on, a scored topic,
//      and a source type the Evidence Locker counts as official.
//   2. Campaign rows are https, found_on, not news/social, and count as campaign
//      pages. Each campaign URL is listed once. Known-bad domains stay out.
//   3. Each page sits once in its member's roster row, tier 1, wy-legislator-
//      source_id; the off switch leaves the pages out.
//   node scripts/test-wy-legislator-sources.mjs
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const _log = console.log; console.log = () => {};
const types = await import("../netlify/lib/raw-ingest-source-types.mjs");
const core = await import("../netlify/lib/raw-ingest-core.mjs");
const score = await import("../netlify/lib/stance-score-core.mjs");
const locker = await import("../netlify/lib/evidence-locker-core.mjs");
console.log = _log;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const votes = JSON.parse(readFileSync(path.join(root, "db/wy-legislature-votes.json"), "utf8"));
const PIDS = Object.keys(votes.votes || {}).sort();
const WS = types.WY_LEGISLATOR_SOURCES;
const official = WS.filter((s) => s.source_class === "state_legislature");
const campaign = WS.filter((s) => s.source_class !== "state_legislature");
const SCORED = new Set(score.SCORED_TOPICS);
const BAD_HOST = /(^|\.)(facebook|x|twitter|instagram|tiktok|wikipedia|ballotpedia|nytimes|cnn|foxnews|politico|apnews|reuters)\.(com|org)$/;
const BLOCKED = ["hutchingsforsenate.com", "hutchingsforhouse.com", "kenchestek.com", "tonylocke.com", "barrycrago.com", "pappasforwy.com"];

console.log("── 1. official member pages");
ok(PIDS.length === 93, `93 legislators in the vote file (${PIDS.length})`);
ok(/^\d{4}-\d{2}-\d{2}$/.test(types.WY_LEGISLATOR_SOURCES_CHECKED), "check date recorded");
ok(types.WY_LEGISLATOR_SOURCES_SKIPPED.length === 0, "no legislator is skipped without a page");
ok(new Set(official.map((s) => s.politician_id)).size === 93, `one official page pid set of 93 (${new Set(official.map((s) => s.politician_id)).size})`);
ok(official.length === 93, `93 official rows (${official.length})`);
ok(new Set(WS.map((s) => s.url)).size === WS.length, "no URL listed twice");
for (const pid of PIDS) {
  const rows = official.filter((s) => s.politician_id === pid);
  ok(rows.length === 1, `${pid}: exactly one official member page`);
  if (!rows[0]) continue;
  const s = rows[0];
  const u = new URL(s.url);
  ok(/^https:\/\/www\.wyoleg\.gov$/.test(u.origin), `${pid}: official page is on www.wyoleg.gov`);
  ok(/^\/Legislators\/2026\/[HS]\/\d+$/.test(u.pathname), `${pid}: official path is /Legislators/2026/{H|S}/{legID} (${u.pathname})`);
  ok(/^https:\/\/lsoservice\.wyoleg\.gov\/api\/legislator\/2026\/[HS]$/.test(s.found_on), `${pid}: found_on is the official LSO member list`);
  ok(s.source_type === "official state legislature member page", `${pid}: official source type`);
  ok(SCORED.has(s.topic), `${pid}: ${s.topic} is a scored key`);
  ok(locker.isCampaignOrOfficial(s.source_type, s.url), `${s.url}: counts as official`);
}

console.log("── 2. campaign pages");
ok(campaign.length >= 24, `at least 24 campaign rows (${campaign.length})`);
const campaignPids = new Set(campaign.map((s) => s.politician_id));
ok(campaignPids.size >= 20, `at least 20 legislators have a campaign page (${campaignPids.size})`);
for (const pid of ["posey_wy", "williams_wy", "olsen_wy", "eric_barlow", "bo_biteman", "yin_wy", "mckeown_wy", "lawley_wy", "kolb_wy", "brennan_wy"]) {
  ok(campaign.filter((s) => s.politician_id === pid).length >= 2, `${pid}: campaign home page plus an issues/platform page`);
}
for (const s of campaign) {
  const h = new URL(s.url).hostname;
  ok(/^https:\/\//.test(s.url), `${s.url}: https`);
  ok(PIDS.includes(s.politician_id), `${s.politician_id}: in the Wyoming vote file`);
  ok(typeof s.found_on === "string" && s.found_on.length > 0, `${s.url}: found_on recorded`);
  ok(!BAD_HOST.test(h), `${s.url}: not a news or social host`);
  ok(locker.isCampaignOrOfficial(s.source_type, s.url), `${s.url}: counts as a campaign or official page`);
  ok(SCORED.has(s.topic), `${s.url}: ${s.topic} is a scored key`);
  ok(!BLOCKED.some((d) => h === d || h.endsWith("." + d)), `${s.url}: not a known-bad domain`);
}

console.log("── 3. merged");
ok(core.WY_SOURCES_APPLIED && core.WY_SOURCES_MISSING.length === 0, "every row's member has a roster row");
const byId = new Map(core.ROSTER.map((r) => [r.politician_id, r]));
for (const s of WS) {
  const r = byId.get(s.politician_id);
  ok(!!r, `${s.politician_id}: on the roster`);
  const hits = (r?.sources || []).filter((x) => x.url === s.url);
  ok(hits.length === 1, `${s.url}: once in ${s.politician_id}'s row`);
  if (hits[0]?.source_id?.startsWith("wy-legislator-")) ok(hits[0].source_tier === 1, `${s.url}: tier 1`);
}
for (const pid of PIDS) {
  const r = byId.get(pid);
  const ids = (r?.sources || []).map((x) => x.source_id).filter(Boolean);
  ok(new Set(ids).size === ids.length, `${pid}: source ids unique`);
  ok((r?.sources || []).some((x) => String(x.source_id || "").startsWith("wy-legislator-")), `${pid}: at least one wy-legislator source`);
}
const off = execFileSync(process.execPath, ["--input-type=module", "-e",
  "const c=await import('./netlify/lib/raw-ingest-core.mjs');const r=c.ROSTER.find(x=>x.politician_id==='allemand_wy');process.stdout.write(String(c.WY_SOURCES_APPLIED)+' '+String((r?.sources||[]).some(s=>String(s.source_id).startsWith('wy-legislator-'))))"],
  { env: { ...process.env, PDX_RAW_INGEST_NO_WY_SOURCES: "1" }, encoding: "utf8", cwd: root }).trim();
ok(off === "false false", `off switch leaves the pages out (${off})`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
