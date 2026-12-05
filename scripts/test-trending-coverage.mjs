#!/usr/bin/env node
// test-trending-coverage.mjs — the trending-story coverage check
// (scripts/gen-trending-coverage.mjs → db/trending-coverage.json, groups.T of
// db/priority-people.json). Offline; no network.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  parsePortal, parseTop, portalTitle, topUrl, officeClass, currentPositions, staleNote, stanceCounts, stanceFlag,
  topicGaps, issueKeysIn, loadIssueMap, nameKey, buildReport, validateReport, trendingGroup, reportMarkdown,
  SEVERAL_STANCES, MAX_TRENDING_QUEUE,
} from "./gen-trending-coverage.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.error("✗ " + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

// ── portal parsing ───────────────────────────────────────────────────────────
const WT = `{{Current events|year=2026|month=12|day=3|top=yes}}
'''Politics and elections'''
*[[Senate Banking Committee]]
**[[Jensen Huang]] testifies before the [[United States Senate]]; Sen. [[John Kennedy (Louisiana politician)|John Kennedy]] questions him on [[Export controls|export controls]]. [https://example.com/a (Example News)]
*A line with no source is a heading for the lines under it
**[[File:Flag.svg|20px]] [[Elizabeth Warren]] speaks. [https://example.org/b (''Other'')]
'''Sports'''
*Someone wins a game. [https://example.com/c (AP)]`;
const items = parsePortal(WT, "2026-12-03");
eq(items.length, 3, "parsePortal: a line is a story only when it carries a source link");
eq(items[0].links, ["Jensen Huang", "United States Senate", "John Kennedy (Louisiana politician)", "Export controls"], "parsePortal: link targets, display text dropped, files dropped");
eq(items[0].section, "Politics and elections", "parsePortal: section");
eq(items[0].context, "Senate Banking Committee", "parsePortal: heading line above is the topic");
eq(items[1].links, ["Elizabeth Warren"], "parsePortal: File: links are not people");
eq(items[1].sources, [{ label: "Other", url: "https://example.org/b" }], "parsePortal: outlet label cleaned");
ok(!/\[|https?:/.test(items[0].text) && /John Kennedy questions him/.test(items[0].text), "parsePortal: text is plain");
eq(portalTitle(new Date(Date.UTC(2026, 11, 3))), "Portal:Current_events/2026_December_3", "portalTitle");
ok(topUrl(new Date(Date.UTC(2026, 11, 3))).endsWith("/all-access/2026/12/03"), "topUrl pads month and day");
eq(parseTop({ items: [{ articles: [{ article: "Main_Page", rank: 1, views: 9 }, { article: "John_Kennedy_(Louisiana_politician)", rank: 29, views: 60075 }, { article: "Special:Search", rank: 3, views: 5 }] }] }),
  [{ title: "John Kennedy (Louisiana politician)", rank: 29, views: 60075 }], "parseTop: skips the main page and special pages, keeps rank");
eq(parseTop(null), [], "parseTop: empty reply");

// ── office / stale ───────────────────────────────────────────────────────────
eq(officeClass("U.S. Senator (Independent)"), "senate", "officeClass senate");
eq(officeClass("U.S. Representative"), "house", "officeClass house");
eq(officeClass("45th & 47th President"), "president", "officeClass sitting president");
eq(officeClass("44th President"), "", "officeClass: an ordinal-only president names a past term");
eq(officeClass("U.S. Senate Candidate"), "", "officeClass: candidates are not compared");
eq(officeClass("member of the Minnesota House of Representatives", { label: true }), "", "officeClass: a state House label is not Congress");
eq(officeClass("member of the United States House of Representatives", { label: true }), "house", "officeClass: US House label");
eq(officeClass("President of the United States", { label: true }), "president", "officeClass: 'United States' does not hide the president");
const labels = { Q1: "member of the United States House of Representatives", Q2: "member of the Minnesota House of Representatives", Q3: "United States senator" };
const ent = (claims) => ({ claims: { P39: claims } });
const st = (q, end) => ({ mainsnak: { datavalue: { value: { id: q } } }, ...(end ? { qualifiers: { P582: [{ datavalue: { value: { time: end } } }] } } : {}) });
const now = new Date(Date.UTC(2026, 11, 5));
eq(staleNote("U.S. Representative", currentPositions(ent([st("Q2", "+2019-01-03T00:00:00Z"), st("Q1")]), now), labels), "", "staleNote: sitting member, Wikidata agrees");
ok(/Q?.*ended 2026-12-03/.test(staleNote("U.S. Representative", currentPositions(ent([st("Q1", "+2026-12-03T00:00:00Z")]), now), labels)), "staleNote: House seat ended → flagged with the date");
ok(/current position/.test(staleNote("Former U.S. Representative", currentPositions(ent([st("Q3")]), now), labels)), "staleNote: profile says Former but Wikidata shows a current office");
eq(staleNote("U.S. Representative", [], labels), "", "staleNote: no Wikidata positions → say nothing");
eq(staleNote("U.S. Representative", currentPositions(ent([st("Q1")]), now), {}), "", "staleNote: no readable labels → say nothing");
eq(staleNote("U.S. Senate Candidate", currentPositions(ent([st("Q1", "+2020-01-01T00:00:00Z")]), now), labels), "", "staleNote: candidates are skipped");

// ── stances ──────────────────────────────────────────────────────────────────
eq(stanceCounts([{ source: { url: "https://a.gov/x" } }, { source: {} }, {}, { source: { url: "ftp://x" } }]), { cards: 4, sourced: 1 }, "stanceCounts: only https source links count");
eq([stanceFlag(0), stanceFlag(SEVERAL_STANCES - 1), stanceFlag(SEVERAL_STANCES)], ["no_stances", "thin", ""], "stanceFlag thresholds (same bar as the crawler's 'several')");
eq(nameKey("Robert F. Kennedy Jr."), "robert kennedy", "nameKey drops initials and suffixes");

// ── topic gaps (worked example: a chips / export-controls story) ─────────────
const IM = loadIssueMap();
ok(Object.keys(IM).length > 100, "issue map loads");
const keys = issueKeysIn("Senate Banking hearing on U.S. export controls and CHIPS Act semiconductor plants", IM).map((k) => k.key);
ok(keys.includes("china_policy") && keys.includes("chips_manufacturing"), `issueKeysIn finds export controls and chips (${keys})`);
const tg = topicGaps("export controls and the CHIPS Act", [{ issueKey: "china_policy", source: { url: "https://x.gov/1" } }, { issueKey: "chips_manufacturing", source: {} }], IM);
eq(tg.missing.map((k) => k.key), ["chips_manufacturing"], "topicGaps: an unsourced card does not close the gap");

// ── report ───────────────────────────────────────────────────────────────────
const P = (o) => ({ name: o.name, title: o.name, qid: o.qid, description: "", mentions: o.mentions || 0, days: [], storyIds: o.storyIds || [], trending: o.rank ? { bestRank: o.rank, peakViews: 1, peakDay: "2026-12-03", days: 1 } : null, views30: 0,
  profile: o.profile || null, stances: o.stances || { cards: 0, sourced: 0 }, plannable: !!o.plannable, flags: o.flags || [] });
const stories = [{ id: 1, date: "2026-12-03", section: "x", topic: "", text: "t", sources: [{ label: "A", url: "https://a.example" }], people: ["A"] }];
const people = [
  P({ name: "Gone Person", qid: "Q1", rank: 5, flags: ["missing"] }),
  P({ name: "Thin Person", qid: "Q2", rank: 9, storyIds: [1], mentions: 1, profile: { pid: "thin", office: "U.S. Senator", match: "id" }, stances: { cards: 2, sourced: 2 }, plannable: true, flags: ["thin"] }),
  P({ name: "Same Name", qid: "Q3", rank: 20, profile: { pid: "sn", office: "Mayor", match: "ambiguous" }, stances: { cards: 0, sourced: 0 }, plannable: true, flags: ["no_stances", "check_match"] }),
  P({ name: "Fine Person", qid: "Q4", rank: 30, profile: { pid: "fine", office: "U.S. Senator", match: "id" }, stances: { cards: 9, sourced: 9 } }),
];
const rep = buildReport({ stories, people, generated: "2026-12-05", window: { days: 7, start: "2026-11-29", end: "2026-12-05" }, sourceNote: {} });
eq(validateReport(rep), [], "validateReport: a well-formed report passes");
eq([rep.counts.missing, rep.counts.thin, rep.counts.noStances, rep.counts.checkMatch, rep.counts.covered], [1, 1, 1, 1, 1], "buildReport: counts");
eq(rep.queue.missingProfiles.map((m) => m.name), ["Gone Person"], "queue: missing people are report-only to-dos");
eq(rep.queue.crawl.map((c) => c.pid), ["thin"], "queue.crawl: id-matched thin people only (a name-only match is never queued)");
eq(rep.queue.checkMatch.map((c) => c.profile), ["sn"], "queue.checkMatch lists name-only matches");
eq(rep.people.map((p) => p.name), ["Gone Person", "Thin Person", "Same Name", "Fine Person"], "people sorted by best daily rank");
eq(trendingGroup(rep, new Set(["thin"])).map((p) => p.pid), ["thin"], "trendingGroup: plannable roster people");
eq(trendingGroup(rep, new Set()).length, 0, "trendingGroup: off-roster people are not queued");
ok(trendingGroup({ queue: { crawl: Array.from({ length: 40 }, (_, i) => ({ pid: "p" + i, plannable: true, flag: "thin" })) } }, new Set(Array.from({ length: 40 }, (_, i) => "p" + i))).length === MAX_TRENDING_QUEUE, "trendingGroup is capped");
ok(validateReport({ ...rep, people: [{ ...people[0], profile: { pid: "x", match: "id" } }] }).length > 0, "validateReport: missing + has a profile is rejected");
ok(validateReport({ ...rep, people: [{ ...people[1], flags: [] }] }).length > 0, "validateReport: 2 sourced stances not flagged thin is rejected");
ok(validateReport({ ...rep, stories: [{ ...stories[0], sources: [] }] }).length > 0, "validateReport: a story with no source link is rejected");
ok(/Thin Person/.test(reportMarkdown(rep)) && /Report only/.test(reportMarkdown(rep)), "markdown renders and says report only");

// ── the committed report and the focus lane ──────────────────────────────────
const doc = readJson("db/trending-coverage.json");
eq(validateReport(doc), [], "committed db/trending-coverage.json is valid");
ok(!/api[_-]?key|\bsecret\b|bearer /i.test(JSON.stringify(doc)), "committed report holds no secrets");
const pri = readJson("db/priority-people.json");
const T = (pri.groups.T && pri.groups.T.people) || [];
ok(T.length <= MAX_TRENDING_QUEUE && pri.counts.T === T.length, "groups.T: capped and counted");
const log = console.log; console.log = () => {};
const core = await import(pathToFileURL(join(ROOT, "netlify/lib/raw-ingest-core.mjs")).href);
console.log = log;
const rosterIds = new Set(core.ROSTER.map((r) => r.politician_id));
for (const p of T) ok(rosterIds.has(p.pid) && /^trending_/.test(p.why), `groups.T ${p.pid}: on the crawler roster, tagged trending_*`);
for (const p of T) ok(doc.queue.crawl.some((c) => c.pid === p.pid && c.plannable), `groups.T ${p.pid}: comes from the report's crawl queue`);
eq(core.FOCUS_LIST.slice(0, T.length), T.map((p) => p.pid), "focus lane reads group T first");
const A = pri.groups.A.people.map((p) => p.pid), B = pri.groups.B.people.map((p) => p.pid);
eq(core.FOCUS_LIST.slice(T.length), [...A, ...B].filter((p) => !T.some((t) => t.pid === p)), "after T, the fixed list A then B in file order, nothing dropped");
eq(core.focusListPids({ groups: { A: { people: [{ pid: "a" }] }, B: { people: [{ pid: "b" }] } } }), ["a", "b"], "no group T → the lane is exactly as before");
eq(core.focusListPids({ groups: { T: { people: [{ pid: "b" }] }, A: { people: [{ pid: "a" }] }, B: { people: [{ pid: "b" }] } } }), ["b", "a"], "a person in T and B is listed once");
// the scorer / Locker / publish code is untouched by this change
const src = readFileSync(join(ROOT, "scripts/gen-trending-coverage.mjs"), "utf8");
ok(!/getStore|@netlify\/blobs|process\.env|DATABASE|fetch\(\s*["'`]https?:\/\/(?!en\.wikipedia|wikimedia|www\.wikidata)/.test(src), "generator touches no store, env secret or non-Wikimedia host");
ok(!/User-Agent["']?\s*:\s*["'](?:Mozilla|Chrome)/i.test(src), "no user-agent spoofing");

// ── the twice-weekly refresh workflow ────────────────────────────────────────
{
  const yml = readFileSync(join(ROOT, ".github/workflows/trending-coverage.yml"), "utf8");
  ok(/cron:\s*"41 10 \* \* 1,4"/.test(yml), "workflow: scheduled Mondays and Thursdays at 10:41 UTC");
  ok(/workflow_dispatch:/.test(yml), "workflow: can also be run by hand");
  ok(/gen-trending-coverage\.mjs --queue/.test(yml) && /test-trending-coverage\.mjs/.test(yml) && /test-priority-people\.mjs/.test(yml), "workflow: refreshes with --queue, then runs the related tests");
  ok(/db\/trending-coverage\.json/.test(yml) && /db\/priority-people\.json/.test(yml), "workflow: commits only the report and groups.T file");
  ok(/git diff --quiet/.test(yml) && /No change/.test(yml), "workflow: does nothing when the report and queue are unchanged");
  ok(/--md/.test(yml) && /--body-file/.test(yml), "workflow: the PR body carries the report table on create and on update");
  ok(!/gh pr edit[^\n]*--body "/.test(yml), "workflow: no static body overwrites the table");
  ok(!/secrets\.(?!GITHUB_TOKEN)/.test(yml), "workflow: uses no secret except the built-in token");
  ok(!/secrets\.NETLIFY|@netlify\/blobs|TAVILY/i.test(yml), "workflow: uses no Netlify secret, blob client or Tavily key");
  ok(/permissions:[\s\S]*contents: write[\s\S]*pull-requests: write/.test(yml), "workflow: can open a PR, nothing more");
  ok(/ref: main/.test(yml) && /--base main/.test(yml) && /automation\/trending-coverage/.test(yml), "workflow: one PR against main on a fixed branch");
}


console.log(fails ? `\n${fails} of ${n} checks failed` : `\n✓ ${n} checks passed`);
process.exit(fails ? 1 : 0);
