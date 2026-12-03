#!/usr/bin/env node
// test-crec-floor.mjs — Congressional Record floor-speech engine (ingest only).
// Runs the real parser / speaker matcher / run loop from netlify/lib/crec-floor-core.mjs
// against canned govinfo responses. No network, no database.
//   node scripts/test-crec-floor.mjs
import { readFileSync } from "node:fs";
import { granuleBody, splitTurns, resolveSpeaker, remarksFromGranule, runCrecFloor, summaryLine } from "../netlify/lib/crec-floor-core.mjs";

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("  ✗ " + m); } };

const page = (title, body) => `<html><head><title>Congressional Record</title></head><body><pre>
[Congressional Record Volume 172, Number 177 (Friday, November 20, 2026)]
[Senate]
[Page S5827]
From the Congressional Record Online through the Government Publishing Office [<a href="https://www.gpo.gov">www.gpo.gov</a>]



                     ${title}

${body}
</pre></body></html>`;
const member = (parsed, lnf, fnf, bio, state = "XX") => ({ role: "SPEAKING", bioGuideId: bio, state, memberName: lnf, name: [{ parsed, "authority-lnf": lnf, "authority-fnf": fnf }] });
const MAP = { G000386: "grassley", T000250: "thune", D000631: "madeleine_dean", M001229: "lamonica_mciver" };

// 1. Body + turns
{
  const html = page("Welfare Reform", `  Mr. GRASSLEY. Mr. President, I come to the floor &amp; talk.
  The other thing is the lessons learned.
[[Page S5828]]
  The PRESIDING OFFICER. The clerk will call the roll.
  The senior assistant legislative clerk proceeded to call the roll.
  Mr. THUNE. Mr. President, I ask unanimous consent.
  The PRESIDING OFFICER (Mr. Banks). Without objection, it is so ordered.`);
  const body = granuleBody(html);
  ok(!/Congressional Record Online|\[Page S5827\]|\[\[Page/.test(body), "GPO header and page markers stripped");
  const { turns } = splitTurns(body);
  ok(turns.length === 2, `two member turns (got ${turns.length})`);
  ok(turns[0].label === "Mr. GRASSLEY" && /& talk\.\n  The other thing/.test(turns[0].text), "Grassley turn keeps its continuation paragraph, entities decoded");
  ok(!/clerk will call/.test(turns[0].text), "chair turn ends the member turn and is not stored");
  ok(turns[1].label === "Mr. THUNE" && !/Without objection/.test(turns[1].text), "Thune turn bounded by the chair");
  ok(!/^Mr\. GRASSLEY/.test(turns[0].text), "printed label is removed from the remark text");
}
// 2. Label forms
{
  const { turns } = splitTurns(`  Ms. DEAN of Pennsylvania. Mr. Speaker, measles.
  Mrs. McIVER. Mr. Speaker, mothers.
  Mr. VAN HOLLEN. Mr. President, yes.
  The SPEAKER pro tempore. The gentleman is recognized.
  Mr. President, this is not a label.`);
  ok(turns.map((t) => t.label).join("|") === "Ms. DEAN of Pennsylvania|Mrs. McIVER|Mr. VAN HOLLEN", "state suffix, Mc-prefix and two-word surnames recognised");
}
// 3. Speaker resolution
{
  const members = [member("Ms. DEAN of Pennsylvania", "Dean, Madeleine", "Madeleine Dean", "D000631"), member("Mr. THUNE", "Thune, John", "John Thune", "T000250")];
  const a = resolveSpeaker("Ms. DEAN of Pennsylvania", members, MAP);
  ok(a.politicianId === "madeleine_dean" && a.matchMethod === "parsed_name" && a.speakerName === "Madeleine Dean", "exact printed name → roster id");
  const b = resolveSpeaker("Ms. DEAN", members, MAP);
  ok(b.politicianId === "madeleine_dean" && b.matchMethod === "surname", "unique surname fallback");
  const c = resolveSpeaker("Mr. SMITH", members, MAP);
  ok(c.politicianId === null && c.bioguideId === null, "speaker not in GPO's member list stays unlinked");
  const two = [member("Mr. SMITH of Texas", "Smith, A", "A Smith", "S1"), member("Mr. SMITH of Ohio", "Smith, B", "B Smith", "S2")];
  ok(resolveSpeaker("Mr. SMITH", two, { S1: "a", S2: "b" }).politicianId === null, "ambiguous surname stays unlinked");
  const off = resolveSpeaker("Mr. NEWMAN", [member("Mr. NEWMAN", "Newman, N", "N Newman", "N999")], MAP);
  ok(off.bioguideId === "N999" && off.politicianId === null && off.matchMethod === null, "identified but off-roster → unlinked, bioguide kept");
}
// 4. Continuation granule (no printed label)
{
  const base = { packageId: "CREC-2026-11-20", granuleId: "G1", recordDate: "2026-11-20", chamber: "senate", title: "AI Chips", memberMap: MAP };
  const rows = remarksFromGranule({ ...base, members: [member("Mr. THUNE", "Thune, John", "John Thune", "T000250")], html: page("AI Chips", "  Mr. President, now on chips.") });
  ok(rows.length === 1 && rows[0].matchMethod === "sole_speaker" && rows[0].rawText === "Mr. President, now on chips.", "sole listed speaker gets the unlabeled body, title dropped");
  ok(rows[0].sourceUrl === "https://www.govinfo.gov/content/pkg/CREC-2026-11-20/html/G1.htm", "public govinfo source URL, no key");
  const narr = remarksFromGranule({ ...base, members: [member("Mr. THUNE", "Thune, John", "John Thune", "T000250")], html: page("Recognition of the Majority Leader", "  The majority leader is recognized.") });
  ok(narr.length === 0, "chair narration alone is not a remark");
  const none = remarksFromGranule({ ...base, members: [], html: page("PRAYER", "  The Chaplain offered the following prayer.") });
  ok(none.length === 0, "no speaker → no remark");
}
// 5. Run loop with a fake govinfo + repo
{
  const calls = [];
  const granules = [
    { granuleId: "CREC-2026-11-20-pt1-PgS1", granuleClass: "SENATE", title: "Welfare" },
    { granuleId: "CREC-2026-11-20-pt1-PgH1", granuleClass: "HOUSE", title: "Measles" },
    { granuleId: "CREC-2026-11-20-pt1-PgE1", granuleClass: "EXTENSIONS", title: "Ext" },
    { granuleId: "CREC-2026-11-20-pt1-PgH-FrontMatter", granuleClass: "HOUSE", title: "House" },
  ];
  const summaries = {
    "CREC-2026-11-20-pt1-PgS1": { title: "Welfare", members: [member("Mr. GRASSLEY", "Grassley, Chuck", "Chuck Grassley", "G000386")] },
    "CREC-2026-11-20-pt1-PgH1": { title: "Measles", members: [member("Ms. DEAN of Pennsylvania", "Dean, Madeleine", "Madeleine Dean", "D000631")] },
  };
  let lastModified = "2026-11-21T11:19:05Z";
  const fakeFetch = async (url) => {
    calls.push(url);
    const u = String(url);
    const j = (o) => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o) });
    if (u.includes("/published/")) return j({ packages: [
      { packageId: "CREC-2026-11-19", dateIssued: "2026-11-19", lastModified: "2026-11-21T00:00:00Z" },
      { packageId: "CREC-2026-11-20", dateIssued: "2026-11-20", lastModified },
    ] });
    if (/\/granules\?/.test(u)) return j({ granules, nextPage: null });
    const sm = u.match(/granules\/([^/]+)\/summary/);
    if (sm) return j(summaries[sm[1]]);
    if (u.includes("PgS1.htm")) return { ok: true, status: 200, text: async () => page("Welfare", "  Mr. GRASSLEY. Mr. President, welfare.\n  Mr. NOBODY. I yield.") };
    if (u.includes("PgH1.htm")) return { ok: true, status: 200, text: async () => page("Measles", "  Ms. DEAN of Pennsylvania. Mr. Speaker, measles.") };
    return { ok: false, status: 404 };
  };
  const stored = new Map();
  const repo = { insertRemarks: async (rows) => { let n = 0; for (const r of rows) { const k = r.granuleId + "#" + r.turnIndex; if (!stored.has(k)) { stored.set(k, r); n++; } } return n; } };

  const r1 = await runCrecFloor({ fetch: fakeFetch, apiKey: "k", repo, state: null, memberMap: MAP });
  ok(r1.report.packageId === "CREC-2026-11-20", "picks the most recent issue by date issued");
  ok(r1.report.granulesFloor === 2, "only House + Senate floor granules (no extensions, no front matter)");
  ok(r1.report.remarksPulled === 3 && r1.report.remarksStored === 3, "three remarks pulled and stored");
  ok(r1.report.matched === 2 && r1.report.unlinked === 1, "two matched, one unlinked");
  ok(r1.report.complete && r1.state.complete, "issue marked complete");
  ok(!calls.some((u) => /\.htm/.test(u) && /api_key/.test(u)), "the API key is never sent to the public text pages");
  ok([...stored.values()].every((r) => r.speakerLabel && r.recordDate === "2026-11-20" && r.chamber && r.rawText && r.sourceUrl), "every row has speaker, date, chamber, text, URL");
  ok(!/score|stance|contradict/i.test(Object.keys([...stored.values()][0]).join(",")), "rows carry no score / stance / contradiction fields");
  console.log("  " + summaryLine(r1.report));

  calls.length = 0;
  const r2 = await runCrecFloor({ fetch: fakeFetch, apiKey: "k", repo, state: r1.state, memberMap: MAP });
  ok(r2.report.upToDate && calls.length === 1, "complete + unchanged issue → one cheap check, nothing re-read");

  lastModified = "2026-11-22T00:00:00Z";
  const r3 = await runCrecFloor({ fetch: fakeFetch, apiKey: "k", repo, state: r1.state, memberMap: MAP });
  ok(r3.report.remarksPulled === 3 && r3.report.remarksStored === 0, "a revised issue is re-read; existing remarks are not duplicated");

  const r4 = await runCrecFloor({ fetch: fakeFetch, apiKey: "k", repo, state: null, memberMap: MAP, budgetMs: -1 });
  ok(!r4.state.complete && r4.report.granulesThisRun === 0, "out of time → cursor kept, issue not complete");

  const r5 = await runCrecFloor({ fetch: fakeFetch, apiKey: "", repo, state: null });
  ok(!r5.report.configured && /no api\.data\.gov key/.test(summaryLine(r5.report)), "no key → skipped with a clear log line");
}
// 5b. govinfo retries: 5xx and timeouts are retried (3 tries, backoff); 429 and 4xx are not
{
  const page1 = (t, b) => `<html><body><pre>\n  ${b}\n</pre></body></html>`;
  const mk = (failPlan) => {
    const counts = {}; const calls = [];
    const f = async (url) => {
      const u = String(url); calls.push(u);
      const key = u.replace(/[?&]api_key=.*/, "");
      counts[key] = (counts[key] || 0) + 1;
      const plan = failPlan(key, counts[key]);
      if (plan === "timeout") { const e = new Error("The operation was aborted due to timeout"); e.name = "TimeoutError"; throw e; }
      if (plan) return { ok: false, status: plan };
      const j = (o) => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o) });
      if (u.includes("/published/")) return j({ packages: [{ packageId: "CREC-2026-11-20", dateIssued: "2026-11-20", lastModified: "x" }] });
      if (/\/granules\?/.test(u)) return j({ granules: [{ granuleId: "G1-PgS1", granuleClass: "SENATE", title: "T" }], nextPage: null });
      if (/summary/.test(u)) return j({ title: "T", members: [member("Mr. GRASSLEY", "Grassley, Charles", "Charles Grassley", "G000386")] });
      return { ok: true, status: 200, text: async () => page1("T", "Mr. GRASSLEY. Mr. President, welfare.") };
    };
    return { f, counts, calls };
  };
  const repo = { insertRemarks: async (rows) => rows.length };
  const sleeps = []; const sleep = async (ms) => { sleeps.push(ms); };
  // one 502 on each step, then fine → no error recorded at all
  let m = mk((k, n) => (n === 1 ? 502 : null));
  let r = await runCrecFloor({ fetch: m.f, apiKey: "k", repo, state: null, memberMap: MAP, sleep });
  ok(r.report.errors.length === 0 && r.report.complete && r.report.remarksStored === 1, "a single transient 502 per request is retried and leaves no error");
  ok(sleeps.length >= 3 && sleeps.every((x) => x > 0), "backoff is applied between tries");
  // a timeout then success
  m = mk((k, n) => (n === 1 && k.includes("/published/") ? "timeout" : null));
  r = await runCrecFloor({ fetch: m.f, apiKey: "k", repo, state: null, memberMap: MAP, sleep });
  ok(r.report.errors.length === 0 && r.report.complete, "a timeout is retried");
  // persistent 502 → exactly 3 tries then an error
  m = mk((k) => (k.includes("/published/") ? 502 : null));
  r = await runCrecFloor({ fetch: m.f, apiKey: "k", repo, state: null, memberMap: MAP, sleep });
  ok(m.calls.length === 3 && r.report.errors.length === 1 && /HTTP 502/.test(r.report.errors[0]), "a persistent 502 is tried 3 times then reported once");
  // 429 and 404 are not retried
  for (const code of [429, 404]) {
    m = mk((k) => (k.includes("/published/") ? code : null));
    r = await runCrecFloor({ fetch: m.f, apiKey: "k", repo, state: null, memberMap: MAP, sleep });
    ok(m.calls.length === 1 && r.report.errors[0].includes("HTTP " + code), `HTTP ${code} is not retried`);
  }
  // no retry once the time budget is spent
  m = mk((k) => (k.includes("/published/") ? 502 : null));
  r = await runCrecFloor({ fetch: m.f, apiKey: "k", repo, state: null, memberMap: MAP, sleep, budgetMs: 0 });
  ok(m.calls.length === 1, "no retry starts when the budget is already spent");
  // every run stamps checkedAt, including a failed or up-to-date one
  ok(typeof r.report.checkedAt === "string" && !isNaN(Date.parse(r.report.checkedAt)), "report carries checkedAt on every run");
}
// 6. Scope guards
{
  const cron = readFileSync(new URL("../netlify/functions/crec-floor-cron.mts", import.meta.url), "utf8");
  ok(/schedule:\s*"/.test(cron), "the job is scheduled");
  const db = readFileSync(new URL("../netlify/lib/crec-floor-db.ts", import.meta.url), "utf8");
  ok(/import \{ crecFloorRemarks, crecPullRuns \} from "..\/..\/db\/schema\.js"/.test(db), "the repo touches only the two crec_* tables");
}

console.log(`test-crec-floor: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
