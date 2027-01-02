#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-live-stance-extra-quotes.mjs — extra verbatim quotes on live-only cards
//
//   1. DATA: every registered extra quote has a canonical issue key, a non-empty
//      verbatim quote, a valid youtu.be ?t= timestamp link, a date, and a valid
//      direction. The 6 unlocked quotes (AOC privacy_rights, pro_choice,
//      gov_transparency, congress_oversight; Sanders veterans, public_schools)
//      are registered, and none of those (person, issue) pairs has a curated
//      card — they are live-pipeline-only.
//   2. MERGE: appending adds the quote sentence to the card text and a sources
//      entry with the ?t= link, while the live card's source url/label, pos,
//      issueStance, topic, provenance and pipeline meta are preserved.
//   3. SAFETY: non-matching cards and people are untouched (same object);
//      opposite-direction quotes are skipped; ?view=keys bodies pass through;
//      applying twice is idempotent (no duplicate text or sources).
//   4. WIRING: netlify/functions/stated-positions.mts applies the sidecar.
//   5. CLIENT: stance-helpers.js ingests the appended sources/text unchanged.
//
//   node scripts/test-live-stance-extra-quotes.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const imp = (f) => import(pathToFileURL(join(ROOT, f)).href);

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`   ── ${t}`);

const X = await imp("netlify/lib/live-stance-extra-quotes.mjs");
const VOCAB = await imp("netlify/lib/stance-topic-vocab.mjs");
const REG = X.LIVE_STANCE_EXTRA_QUOTES;

const EXPECTED = [
  ["aoc", "privacy_rights", "nbzYO_e9xnw", 2588, "They're building a surveillance state, scanning our faces."],
  ["aoc", "pro_choice", "nbzYO_e9xnw", 4441, "as women bleed out in parking lots in states that have banned abortion."],
  ["aoc", "gov_transparency", "PGXcJChlcxM", 4081, "Corrupt contracts and corrupt contractors. I sat on the oversight committee"],
  ["aoc", "congress_oversight", "y0JLzuJl7Ps", 2930, "they are not above investigations they are human and they are just as susceptible to corruption as any other government entity and we have a responsibility to conduct the strongest oversight for them"],
  ["sanders", "veterans", "PFoGSwkra24", 2886, "What the musts of the world want to do is privatize social security, privatize the VA, the postal service, you name it, because there's money that can be made. So keep an eye on that one. Our job is to strengthen the VA, not to privatize it."],
  ["sanders", "public_schools", "PFoGSwkra24", 2180, "I want the best and the brightest to become teachers in America. And they deserve to be paid decently."],
];

section("1 · data");
const entries = [];
for (const pid of Object.keys(REG)) for (const key of Object.keys(REG[pid])) for (const q of REG[pid][key]) entries.push([pid, key, q]);
ok(entries.length >= 6, `at least the 6 unlocked quotes are registered (got ${entries.length})`);
for (const [pid, key, q] of entries) {
  const tag = `${pid}/${key}`;
  ok(/^[a-z0-9_]+$/.test(pid), `${tag}: pid shape`);
  ok(Object.prototype.hasOwnProperty.call(VOCAB.ISSUE_TOPIC_LABELS, key), `${tag}: canonical issue key`);
  ok(typeof q.quote === "string" && q.quote.trim().length > 0, `${tag}: non-empty verbatim quote`);
  ok(Number.isInteger(q.t) && q.t > 0, `${tag}: positive integer timestamp`);
  ok(/^[A-Za-z0-9_-]{11}$/.test(q.video_id || ""), `${tag}: YouTube video id`);
  ok(/^https:\/\/youtu\.be\/[A-Za-z0-9_-]{11}\?t=\d+$/.test(X.timestampLink(q)), `${tag}: valid ?t= link (${X.timestampLink(q)})`);
  ok(/^\d{4}-\d{2}-\d{2}$/.test(q.date || "") && X.longDate(q.date), `${tag}: ISO date`);
  ok(["support", "oppose"].includes(q.direction), `${tag}: direction`);
  ok(typeof q.show === "string" && q.show && typeof q.speaker === "string" && q.speaker, `${tag}: show + speaker`);
}
for (const [pid, key, vid, t, quote] of EXPECTED) {
  const q = REG[pid] && REG[pid][key] && REG[pid][key][0];
  ok(!!q, `${pid}/${key}: registered`);
  if (!q) continue;
  eq(q.quote, quote, `${pid}/${key}: verbatim quote`);
  eq(X.timestampLink(q), `https://youtu.be/${vid}?t=${t}`, `${pid}/${key}: timestamp link`);
}
// Live-only: none of the 6 has a curated card in politician-stances*.js.
{
  const ctx = { window: {}, console };
  ctx.self = ctx.window;
  vm.createContext(ctx);
  for (const f of ["politician-stances-core.js", "politician-stances-ext.js", "politician-stances.js"]) {
    try { vm.runInContext(R(f), ctx); } catch (e) { /* a missing optional bundle is fine */ }
  }
  const S = ctx.window.ISSUE_STANCE_DATA || ctx.ISSUE_STANCE_DATA || {};
  ok(Object.keys(S).length > 100, "curated stance data loaded");
  for (const [pid, key] of EXPECTED) {
    const n = (S[pid] || []).filter((c) => c && c.issueKey === key).length;
    ok(n === 0, `${pid}/${key}: no curated card (live-pipeline-only), found ${n}`);
  }
}

// Live-shaped pipeline cards, copied from the production /api/stated-positions body.
const live = (pid, key, issueStance, text, label, url, extra = {}) => ({
  topic: key, icon: "", pos: issueStance, issueKey: key, issueStance, text,
  source: { label, url }, evidenceType: "own_words", provenance: "pipeline",
  pipeline: { strength: "strong", confidence: 0.8, strong: 1, weak: 0, items: 1, rules_version: "phase9-v3" },
  ...extra,
});
const body = {
  cards: {
    aoc: [
      live("aoc", "privacy_rights", "support", "“If not, please explain why the agencies did not enter into a data sharing agreement…”", "Source: official House page", "https://ocasio-cortez.house.gov/media/press-releases/ocasio-cortez-garcia-degette-send-letter-urging-hhs-secretary-kennedy"),
      live("aoc", "pro_choice", "support", "“Government programs supporting abortion care…”", "Source: official House page", "https://ocasio-cortez.house.gov/media/press-releases/ocasio-cortez-williams-demand-reversal-department-states-threat-reproductive"),
      live("aoc", "gov_transparency", "support", "“Ocasio-Cortez, Crow, Levin Launch End Corruption Caucus”", "Source: official House page", "https://ocasio-cortez.house.gov/media/press-releases/ocasio-cortez-crow-levin-launch-end-corruption-caucus", { textKind: "headline", saidLabel: "Headline" }),
      live("aoc", "congress_oversight", "support", "“Washington, D.C. - Today, Congresswoman Alexandria Ocasio-Cortez…”", "Source: official House page", "https://ocasio-cortez.house.gov/media/press-releases/ocasio-cortez-velazquez-and-torres-support-legal-challenge-safeguard-prepas"),
      live("aoc", "healthcare", "support", "“Congresswoman Ocasio-Cortez proudly supports H.R.1976…”", "Source: official House page", "https://ocasio-cortez.house.gov/legislation/healthcare"),
    ],
    sanders: [
      live("sanders", "veterans", "support", "“These facilities represent real progress in expanding VA healthcare for veterans in our state.”", "Source: official Senate page", "https://www.sanders.senate.gov/press-releases/news-sanders-announces-new-va-clinics-to-serve-vermont-veterans/"),
      live("sanders", "public_schools", "support", "“Undermine services for dual language learners…”", "Source: official Senate page", "https://www.sanders.senate.gov/press-releases/news-sanders-189-colleagues-demand-rfk-withdraw-latest-attempt-to-illegally-dismantle-head-start/"),
      live("sanders", "social_security", "support", "“Protect Social Security.”", "Source: official Senate page", "https://www.sanders.senate.gov/x/"),
    ],
    sarah_huckabee_sanders: [
      live("x", "veterans", "support", "Another person, same key.", "Source", "https://example.gov/a"),
    ],
  },
  count: 9,
  version: "stated-positions-v1",
};

section("2 · merge");
const snapshot = JSON.parse(JSON.stringify(body));
const out = X.applyLiveStanceExtraQuotes(body);
eq(body, snapshot, "input body is not mutated");
eq(out.count, body.count, "count unchanged");
eq(out.version, body.version, "version unchanged");
for (const pid of Object.keys(body.cards)) eq(out.cards[pid].map((c) => c.issueKey), body.cards[pid].map((c) => c.issueKey), `${pid}: same cards, same order`);
for (const [pid, key, vid, t, quote] of EXPECTED) {
  const before = body.cards[pid].find((c) => c.issueKey === key);
  const after = out.cards[pid].find((c) => c.issueKey === key);
  const tag = `${pid}/${key}`;
  ok(after !== before, `${tag}: card got its extra quote`);
  ok(after.text.startsWith(before.text), `${tag}: original live text kept at the front`);
  ok(after.text.includes(`“${quote}”`), `${tag}: verbatim quote appended to text`);
  ok(/ said, “/.test(after.text.slice(before.text.length)), `${tag}: appended in the curated “On <show>, <date>, he/she said” wording`);
  eq(after.source, before.source, `${tag}: primary official source preserved`);
  eq(after.source.url, before.source.url, `${tag}: primary source_url preserved`);
  eq(after.source.label, before.source.label, `${tag}: primary source_name preserved`);
  eq(after.issueStance, before.issueStance, `${tag}: issueStance direction preserved`);
  eq(after.pos, before.pos, `${tag}: pos preserved`);
  eq(after.topic, before.topic, `${tag}: topic preserved`);
  eq(after.provenance, "pipeline", `${tag}: provenance preserved`);
  eq(after.pipeline, before.pipeline, `${tag}: pipeline meta preserved`);
  if (before.textKind) eq(after.textKind, before.textKind, `${tag}: textKind preserved`);
  ok(Array.isArray(after.sources) && after.sources.length === 1, `${tag}: one sources entry`);
  const s = after.sources[0];
  eq(s.link, `https://youtu.be/${vid}?t=${t}`, `${tag}: sources link is the ?t= timestamp`);
  eq(s.excerpt, `"${quote}"`, `${tag}: sources excerpt is the verbatim quote`);
  ok(/(at \d+:\d\d(:\d\d)?)/.test(s.label), `${tag}: sources label carries the timestamp (${s.label})`);
  for (const k of ["type", "label", "date", "link", "excerpt"]) ok(k in s, `${tag}: sources entry has ${k}`);
  ok(!("weight" in s), `${tag}: no weight on the extra source`);
}
ok(out.cards.aoc.find((c) => c.issueKey === "privacy_rights").text.endsWith("On UChicago Institute of Politics, May 9, 2026, she said, “They're building a surveillance state, scanning our faces.”"), "AOC sentence wording");

section("3 · safety + idempotence");
ok(out.cards.aoc.find((c) => c.issueKey === "healthcare") === body.cards.aoc.find((c) => c.issueKey === "healthcare"), "non-matching AOC card untouched (same object)");
ok(out.cards.sanders.find((c) => c.issueKey === "social_security") === body.cards.sanders.find((c) => c.issueKey === "social_security"), "non-matching Sanders card untouched (same object)");
ok(out.cards.sarah_huckabee_sanders === body.cards.sarah_huckabee_sanders, "non-matching person untouched (same array)");
{
  const flipped = { cards: { sanders: [live("sanders", "veterans", "oppose", "Opposes.", "L", "https://example.gov/v")] } };
  const r = X.applyLiveStanceExtraQuotes(flipped);
  ok(r === flipped, "quote whose direction disagrees with the live card is not appended");
}
{
  const keysView = { keys: { aoc: ["privacy_rights"] }, count: 1, version: "stated-positions-v1" };
  ok(X.applyLiveStanceExtraQuotes(keysView) === keysView, "?view=keys body passes through");
  ok(X.applyLiveStanceExtraQuotes(null) === null, "null body passes through");
}
{
  const twice = X.applyLiveStanceExtraQuotes(out);
  ok(twice === out, "second application returns the same body (nothing to add)");
  eq(twice, out, "second application is identical");
  for (const [pid, key] of EXPECTED) {
    const c = twice.cards[pid].find((x) => x.issueKey === key);
    eq(c.sources.length, 1, `${pid}/${key}: no duplicate sources after re-apply`);
    eq(c.text.split("said, “").length - 1, 1, `${pid}/${key}: no duplicate sentence after re-apply`);
  }
  // youtube.com/watch form of the same link is recognised as already present.
  const pre = { ...body.cards.sanders[0], sources: [{ label: "x", link: "https://www.youtube.com/watch?v=PFoGSwkra24&t=2886" }] };
  const r = X.appendExtraQuotes("sanders", pre);
  eq(r.sources.length, 1, "existing watch?v=…&t= source is not duplicated");
}

section("4 · wiring");
{
  const fn = R("netlify/functions/stated-positions.mts");
  ok(fn.includes('from "../lib/live-stance-extra-quotes.mjs"'), "stated-positions.mts imports the sidecar");
  ok(/applyLiveStanceExtraQuotes\(body\)/.test(fn), "stated-positions.mts applies the sidecar to the served body");
  const fullBuild = fn.slice(fn.indexOf("async function buildFullBody"), fn.indexOf("async function rebuildAndStore"));
  const pidBuild = fn.slice(fn.indexOf("async function buildPidBody"), fn.indexOf("function slicePids"));
  ok(/const withExtras = applyLiveStanceExtraQuotes\(body\);/.test(fullBuild)
    && /return withExtras;/.test(fullBuild)
    && /async function rebuildAndStore\(t: Timing\): Promise<any> \{\s*return saveBody\(await buildFullBody\(t\), t\);/.test(fn)
    && /async function saveBody[^]*?const snap: Snapshot = \{[^}]*?\bbody,/.test(fn.slice(fn.indexOf("async function saveBody"), fn.indexOf("async function rebuildAndStore")))
    && /applyLiveStanceExtraQuotes\(cardsBody\(active,/.test(pidBuild)
    && /full = snap\.body;/.test(fn)
    && /if \(keysView\) out = keysBody\(out\);/.test(fn)
    && /const res = Response\.json\(out, \{ headers: publicCdnHeaders\(\{ status: 200, body: out, cacheControl,/.test(fn),
    "both views are built from the enriched body");
}

section("5 · client ingest");
{
  const src = R("stance-helpers.js");
  const ctx = { window: {}, console, document: { dispatchEvent() {} }, CustomEvent: function () {}, setTimeout, clearTimeout };
  ctx.self = ctx.window; ctx.globalThis = ctx;
  vm.createContext(ctx);
  let loaded = false;
  try { vm.runInContext(src, ctx); loaded = true; } catch (e) { console.log(`   (stance-helpers.js standalone load: ${e.message})`); }
  const P = ctx.window.PDXPipelineStances;
  if (loaded && P && typeof P.ingest === "function") {
    P.ingest(JSON.parse(JSON.stringify(out)));
    for (const [pid, key, vid, t, quote] of EXPECTED) {
      const c = (P.cards(pid) || []).find((x) => x.issueKey === key);
      ok(!!c, `${pid}/${key}: client ingested the pipeline card`);
      if (!c) continue;
      ok(String(c.text).includes(`“${quote}”`), `${pid}/${key}: client card keeps the appended quote`);
      ok(Array.isArray(c.sources) && c.sources[0] && c.sources[0].link === `https://youtu.be/${vid}?t=${t}`, `${pid}/${key}: client card keeps the ?t= sources entry`);
    }
  } else {
    // Fallback: the ingest copies every own property of each served card.
    ok(/for \(var k in c\) if \(Object\.prototype\.hasOwnProperty\.call\(c, k\)\) card\[k\] = c\[k\];/.test(src), "client ingest copies every card property (text, sources)");
  }
}

console.log(`\n${failures.length ? "FAIL" : "PASS"}: ${passed}/${passed + failures.length} checks passed`);
for (const f of failures) console.log(`  ✗ ${f}`);
process.exit(failures.length ? 1 : 0);
