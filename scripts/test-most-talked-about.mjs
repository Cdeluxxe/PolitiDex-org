#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Tests for the "Most talked about" ranking (db/most-talked-about.json) and the
// way the homepage record cards use it.
//
//   node scripts/test-most-talked-about.mjs
//
// No network. Gates: the committed file is well-formed and honest about its
// source; everyone ranked has a PolitiDex profile and a verified article; the
// ranking carries no party/sentiment input; the homepage seed follows the file
// and falls back to the coverage order without it; the label only shows on a
// ranked card and names its source.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  OUT_PATH, TITLES_PATH, buildRanking, validateFile, sumViews, windows, bioguideOf, isLivingUsPolitician, loadRanking,
  missingProfilesSection, MISSING_PROFILES_N,
} from "./gen-most-talked-about.mjs";
import { loadEngine, buildFeatured, buildData, ALIAS_FILE } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.error("✗ " + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

// ── pure pieces ──────────────────────────────────────────────────────────────
{
  const w = windows(new Date(Date.UTC(2026, 11, 4)));
  eq(w.end, "20261202", "windows: ends two UTC days back so the last day is complete");
  eq(w.start30, "20261103", "windows: 30 days inclusive");
  eq(w.start90, "20260904", "windows: 90 days inclusive");
  const items = [
    { timestamp: "2026090400", views: 10 }, { timestamp: "2026110300", views: 5 }, { timestamp: "2026120200", views: 1 },
  ];
  eq(sumViews(items, "20261103"), { views30: 6, views90: 16 }, "sumViews: 30-day is a suffix of the 90-day sum");

  const r = buildRanking([
    { pid: "b", name: "B", title: "B", views30: 1, views90: 50 },
    { pid: "a", name: "A", title: "A", views30: 1, views90: 50 },
    { pid: "c", name: "C", title: "C", views30: 9, views90: 99 },
  ], 2);
  eq(r.map((x) => x.pid + x.rank), ["c1", "a2"], "buildRanking: by 90-day views, pid tiebreak, cut to N");

  eq(bioguideOf("x", { photo: "https://raw.githubusercontent.com/unitedstates/images/gh-pages/congress/450x550/L000577.jpg" }, null, null), "L000577", "bioguide: read from the portrait URL");
  eq(bioguideOf("x", { photo: "" }, { people: { x: { bioguide: "A000001" } } }, null), "A000001", "bioguide: falls back to the FEC id table");
  eq(bioguideOf("x", {}, null, { x: "B000002" }), "B000002", "bioguide: falls back to the vote member map");
  eq(bioguideOf("x", {}, null, null), null, "bioguide: none means not ranked");

  const claim = (id) => [{ mainsnak: { datavalue: { value: { id } } } }];
  const ent = (extra) => ({ claims: { P31: claim("Q5"), P27: claim("Q30"), P106: claim("Q82955"), ...extra } });
  ok(isLivingUsPolitician(ent({})), "wikidata filter: a living US politician passes");
  ok(!isLivingUsPolitician(ent({ P570: [{}] })), "wikidata filter: a death date fails");
  ok(!isLivingUsPolitician(ent({ P27: [] })), "wikidata filter: not a US citizen fails");
  ok(!isLivingUsPolitician({ claims: {} }), "wikidata filter: no claims fails");
  ok(!isLivingUsPolitician({ claims: { P31: claim("Q5"), P27: claim("Q30"), P39: claim("Q484876") } }), "wikidata filter: a corporate office (P39 only) is not enough");

  ok(validateFile({ ranking: [] }).length > 0, "validate: an empty ranking is rejected");
  ok(validateFile({ ranking: [{ rank: 1, pid: "a", name: "A", title: "A", views90: 1 }, { rank: 2, pid: "b", name: "B", title: "B", views90: 5 }] }).some((e) => /out of order/.test(e)), "validate: out-of-order rows are rejected");
}

// ── the committed file ───────────────────────────────────────────────────────
const raw = readFileSync(join(ROOT, OUT_PATH), "utf8");
const file = JSON.parse(raw);
eq(validateFile(file), [], "file: validates");
ok(loadRanking(ROOT) !== null, "file: loadRanking accepts it");
ok(/pageviews/i.test(file.source.name) && /^https:\/\/wikimedia\.org\//.test(file.source.api), "file: names its public source");
ok(file.window.days === 90 && file.recentWindow.days === 30, "file: windows are the documented 90 / 30 days");
ok(file.ranking.length >= 10, "file: at least ten ranked people");
ok(!/party|sentiment|ideolog|score/i.test(Object.keys(file.ranking[0]).join(",")), "file: no party, score or sentiment field on a ranked row");
for (const r of file.ranking) {
  ok(r.views30 <= r.views90, `file: ${r.pid} 30-day views cannot exceed its 90-day views`);
  ok(/^Q\d+$/.test(r.qid), `file: ${r.pid} carries a Wikidata id`);
}

// ── every ranked person has a profile ────────────────────────────────────────
const win = loadEngine(ROOT, [ALIAS_FILE]);
for (const r of file.ranking) {
  ok(win.CMP_DATA[r.pid], `profile: ${r.pid} is a roster record`);
  ok(win.PDXProfilePid(r.pid) === r.pid, `profile: ${r.pid} is a canonical id, not a retired alias`);
}
for (const x of file.notProfiled) ok(!win.CMP_DATA[x.title.toLowerCase().replace(/ /g, "_")] || x.nameMatchesProfile !== undefined, "notProfiled: carries the name-match flag");

// ── the homepage seed follows the ranking, and falls back without it ─────────
{
  const withR = buildFeatured(win, file);
  const without = buildFeatured(win, null);
  const rankedInSeed = withR.filter((r) => r._attention);
  ok(rankedInSeed.length > 0, "seed: at least one ranked person is eligible and leads the seed");
  // Within the seed, ranked people appear in rank order.
  // Party interleave alternates parties, so the seed as a whole is not
  // rank-sorted. Each party's own cards must still follow the ranking.
  for (const [k, ranks] of Object.entries(rankedInSeed.reduce((a, r) => {
    const k = (r.party && r.party.label) || "?";
    (a[k] || (a[k] = [])).push(r._attention.rank);
    return a;
  }, {}))) {
    eq(ranks, ranks.slice().sort((a, b) => a - b), `seed: ${k} cards stay in ranking order under interleave`);
  }
  // The first card is the best-ranked eligible person, whatever their party.
  const bestEligible = Math.min(...rankedInSeed.map((r) => r._attention.rank));
  eq(withR[0]._attention && withR[0]._attention.rank, bestEligible, "seed: the first card is the most talked-about eligible person");
  ok(!without.some((r) => r._attention), "fallback: without a ranking no card carries attention data");
  const again = buildFeatured(win, { ranking: [] });
  eq(again.map((r) => r.pid), without.map((r) => r.pid), "fallback: an empty ranking gives the coverage order");
  ok(buildData(withR, file).includes("PDX_HERO_ATTENTION"), "seed: the source label ships with a ranked seed");
  ok(!buildData(without, null).includes("PDX_HERO_ATTENTION"), "seed: no label without a ranking");
  ok(buildData(withR, file).includes(file.source.label), "seed: label text is the file's own source label");
}

// ── the deck script ──────────────────────────────────────────────────────────
{
  const js = readFileSync(join(ROOT, "hero-showcase.js"), "utf8");
  ok(/PDX_HERO_ATTENTION/.test(js) && /Most talked about/.test(js), "deck: prints the Most talked about label");
  ok(/c\.attention/.test(js), "deck: the label is gated on the card's own ranking entry");
  ok(/pool\[0\] && pool\[0\]\.attention/.test(js), "deck: opens on the first card when the seed is ranked");
  const sw = readFileSync(join(ROOT, "sw.js"), "utf8");
  ok(sw.length > 0, "sw.js readable (this change does not bump it)");
}

// ── the "Missing profiles" section of the weekly PR body ─────────────────────
{
  const np = [
    { rank: 1, title: "Some Person", description: "American politician", views30: 1500, views90: 12345, nameMatchesProfile: false },
    { rank: 2, title: "Pat Lee (Ohio politician)", description: "pipe | in text", views30: 7, views90: 99, nameMatchesProfile: true },
    { rank: 3, title: "Third", description: "", views30: 1, views90: 2, nameMatchesProfile: false },
  ];
  const f = { window: { start: "20260904", end: "20261202" }, notProfiled: np };
  const md = missingProfilesSection(f, 2);
  ok(/^## Missing profiles/.test(md), "missing: the section opens with its heading");
  ok(md.includes("12,345") && md.includes("1,500") && md.includes("Some Person"), "missing: lists each person with the file's own numbers");
  ok(md.includes("https://en.wikipedia.org/wiki/Pat_Lee_(Ohio_politician)"), "missing: links the Wikipedia article");
  ok(md.includes("check it is the same person"), "missing: flags a name that matches an existing profile");
  ok(!md.includes("Third"), "missing: honours the row limit");
  ok(md.split("\n").every((l) => !l.startsWith("|") || (l.match(/(?<!\\)\|/g) || []).length === 6), "missing: a pipe in a description cannot break the table");
  ok(/report-only/.test(md) && /nothing is added automatically/.test(md), "missing: says it only reports");
  ok(/None\./.test(missingProfilesSection({ notProfiled: [] })), "missing: an empty list says so");
  ok(MISSING_PROFILES_N >= 10, "missing: the default section covers at least the top 10");
  const real = JSON.parse(readFileSync(join(ROOT, OUT_PATH), "utf8"));
  ok(missingProfilesSection(real).split("\n").filter((l) => /^\| \d+ \|/.test(l)).length === Math.min(MISSING_PROFILES_N, real.notProfiled.length), "missing: renders the committed file");
  const yml = readFileSync(join(ROOT, ".github/workflows/most-talked-about.yml"), "utf8");
  ok(/--missing-md/.test(yml) && /--body-file/.test(yml), "workflow: the PR body carries the Missing profiles section on create and on update");
  ok(!/gh pr edit[^\n]*--body "/.test(yml), "workflow: no static body overwrites the section");
}

// ── the workflow ─────────────────────────────────────────────────────────────
{
  const yml = readFileSync(join(ROOT, ".github/workflows/most-talked-about.yml"), "utf8");
  ok(/cron:/.test(yml) && /gen-most-talked-about\.mjs/.test(yml) && /gen-hero-showcase\.mjs/.test(yml), "workflow: scheduled, regenerates both files");
  ok(!/secrets\.(?!GITHUB_TOKEN)/.test(yml), "workflow: uses no secret except the built-in token");
  ok(!/secrets\.NETLIFY|@netlify\/blobs|process\.env\.[A-Z_]*DATABASE/i.test(yml), "workflow: uses no Netlify secret, blob client or database env");
}

console.log(fails ? `\n${fails} of ${n} checks FAILED` : `✓ ${n} checks passed`);
process.exit(fails ? 1 : 0);
