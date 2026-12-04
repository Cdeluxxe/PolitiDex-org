#!/usr/bin/env node
// test-focus-list-sources.mjs — official pages for focus-list members who had none
// (FOCUS_LIST_SOURCES in netlify/lib/raw-ingest-source-types.mjs, merged by raw-ingest-core.mjs).
//   1. Every row is https, listed once, for a focus-list member, with a `found_on`, and counts
//      as a campaign or official page for the Evidence Locker. No news or social hosts.
//   2. Skipped members are not in the rows; every focus-list member is either plannable or skipped.
//   3. Each page sits once in its member's row, tier 1, focus-list source_id; the off switch works.
//   node scripts/test-focus-list-sources.mjs
import { execFileSync } from "node:child_process";
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };
const _log = console.log; console.log = () => {};
const types = await import("../netlify/lib/raw-ingest-source-types.mjs");
const core = await import("../netlify/lib/raw-ingest-core.mjs");
const score = await import("../netlify/lib/stance-score-core.mjs");
const locker = await import("../netlify/lib/evidence-locker-core.mjs");
console.log = _log;
const FS = types.FOCUS_LIST_SOURCES, SKIP = new Set(types.FOCUS_LIST_SOURCES_SKIPPED);
const focus = new Set(core.FOCUS_LIST);
const SCORED = new Set(score.SCORED_TOPICS);
const BAD_HOST = /(^|\.)(facebook|x|twitter|instagram|tiktok|wikipedia|ballotpedia|nytimes|cnn|foxnews|politico|apnews|reuters)\.(com|org)$/;

console.log("── 1. rows");
ok(FS.length >= 40, `at least 40 rows (${FS.length})`);
for (const pid of ["abdul_el_sayed", "pia_dandiya", "david_jolly", "bruce_blakeman", "hegseth", "rfkjr", "gretchen_whitmer", "kelly_ayotte", "phil_scott", "jared_polis"]) ok(FS.some((s) => s.politician_id === pid), `${pid}: now has a source`);
ok(new Set(FS.map((s) => s.url)).size === FS.length, "no URL listed twice");
ok(FS.filter((s) => s.source_class === "youtube").every((s) => /^UC[\w-]{22}$/.test(s.channel_id) && s.url.endsWith(s.channel_id)), "every channel row has a channel id and its feed url");
ok(/^\d{4}-\d{2}-\d{2}$/.test(types.FOCUS_LIST_SOURCES_CHECKED), "check date recorded");
for (const s of FS) {
  const h = new URL(s.url).hostname;
  ok(/^https:\/\//.test(s.url), `${s.url}: https`);
  ok(focus.has(s.politician_id), `${s.politician_id}: on the focus list`);
  ok(typeof s.found_on === "string" && s.found_on.length > 0, `${s.url}: found_on recorded`);
  ok(!BAD_HOST.test(h), `${s.url}: not a news or social host`);
  if (s.source_class !== "youtube") ok(locker.isCampaignOrOfficial(s.source_type, s.url), `${s.url}: counts as a campaign or official page`);
  if (s.box_blocked) ok(s.source_class !== "youtube", `${s.url}: box_blocked marks a page`);
  ok(SCORED.has(s.topic), `${s.url}: ${s.topic} is a scored key`);
  if (/house\.gov$/.test(h)) ok(s.found_on === "https://www.house.gov/representatives", `${s.url}: copied from the House directory`);
}

console.log("── 2. skipped");
for (const pid of SKIP) { ok(focus.has(pid), `${pid}: skipped member is on the focus list`); ok(!FS.some((s) => s.politician_id === pid), `${pid}: not in the rows`); }
const byId = new Map(core.ROSTER.map((r) => [r.politician_id, r]));
for (const pid of focus) {
  const r = byId.get(pid);
  const plannable = !!(r && ((r.sources || []).length || r.official));
  ok(plannable || SKIP.has(pid), `${pid}: plannable or listed as skipped`);
}

console.log("── 3. merged");
ok(core.FOCUS_SOURCES_APPLIED && core.FOCUS_SOURCES_MISSING.length === 0, "every row's member has a roster row");
for (const s of FS) {
  const r = byId.get(s.politician_id);
  const hits = (r.sources || []).filter((x) => x.url === s.url);
  ok(hits.length === 1, `${s.url}: once in ${s.politician_id}'s row`);
  if (s.source_class === "youtube") ok(hits[0]?.source_class === "youtube" && hits[0]?.channel_id === s.channel_id, `${s.url}: merged as a youtube channel`);
  if (hits[0]?.source_id?.startsWith("focus-list-")) ok(hits[0].source_tier === 1, `${s.url}: tier 1`);
  const ids = (r.sources || []).map((x) => x.source_id).filter(Boolean);
  ok(new Set(ids).size === ids.length, `${s.politician_id}: source ids unique`);
}
const off = execFileSync(process.execPath, ["--input-type=module", "-e",
  "const c=await import('./netlify/lib/raw-ingest-core.mjs');process.stdout.write('\\n'+JSON.stringify(c.FOCUS_SOURCES_APPLIED)+' '+c.ROSTER.find(r=>r.politician_id==='pappas'||r.politician_id==='chris_pappas').sources?.some(s=>String(s.source_id).startsWith('focus-list-')))"],
  { env: { ...process.env, PDX_RAW_INGEST_NO_FOCUS_SOURCES: "1" }, encoding: "utf8" }).trim().split("\n").pop();
ok(/^false (false|undefined)$/.test(off), `off switch leaves the pages out (${off})`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
