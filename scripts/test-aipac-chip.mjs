#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-aipac-chip.mjs — the AIPAC chip on the person-file letterhead
// ─────────────────────────────────────────────────────────────────────────────
//   1. A person with AIPAC receipts reads AIPAC-backed, and the accessible name
//      names the source.
//   2. A person with no AIPAC data reads "No AIPAC file on hand".
//   3. The chip never prints a dollar amount or a percentage, in any state.
//   4. The scorecard side only counts roll calls already in the archive.
//   5. No other letterhead chip changes: the two money mounts are untouched and
//      still adjacent, and the AIPAC mount sits after them, before the party.
//   6. The shipped data invents no relationship: every scorecard row passes the
//      gate and names a roll call the archive's vote seeds carry (same chamber,
//      congress, session, roll number and bill), and no shipped donor row reads
//      as AIPAC-affiliated.
//   7. Three or more scored votes read from the scorecard and name Track AIPAC; fewer
//      stay on the empty state.
//   8. All four states, and none of them ever says "AIPAC scorecard".
//   9. The cutoffs, at their exact boundaries: >= 45% aligned is AIPAC-backed,
//      <= 12% is Not AIPAC-aligned, between is Mixed.
//  10. The shipped IMEU rows, read against the archive's own Senate votes:
//      three or more scored votes name IMEU, fewer stay empty.
//  11. AIPAC PAC, NORPAC and Pro-Israel America PAC reported contributions: money alone reads AIPAC-backed,
//      names the reported PAC contributions, and is not lobbying by AIPAC.
//  12. The IMEU readings, votes alone, pinned senator by senator.
//
//   node scripts/test-aipac-chip.mjs

import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const SRC = R("pdx-aipac.js");
const PFF = R("profiles-full.js");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);
const visible = (h) => String(h).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const aria = (h) => ((/aria-label="([^"]*)"/.exec(String(h)) || [])[1] || "").replace(/&#39;/g, "'");

function boot({ filings = {}, records = {} } = {}) {
  const win = {
    setTimeout: () => 0,
    addEventListener: () => {},
    PDXFinance: { filing: (pid) => filings[pid] || null },
    PDXVotingRecord: { memberRecords: (pid) => records[pid] || null },
  };
  win.window = win;
  vm.runInNewContext(SRC, win, { filename: "pdx-aipac.js" });
  return win;
}

// An archive vote item, the shape voting-record.mts emits, and the scorecard
// row that names the same roll call.
const vote = (roll, position, extra = {}) => ({
  kind: "vote", chamber: "house", congress: 119, session: 1, rollNumber: roll,
  number: "H.R. " + (100 + roll), position, ...extra,
});
// Synthetic rows go under the Track AIPAC reading (which ships with none), on
// House roll calls the shipped IMEU Senate rows never touch. credits "nay"
// makes "yea" the AIPAC-aligned vote, so a fixture's yeas are its aligned votes.
const row = (roll, credits = "nay") => ({
  reading: "trackaipac", chamber: "house", congress: 119, session: 1, rollNumber: roll,
  measure: "H.R. " + (100 + roll), credits, source: "https://www.trackaipac.com/",
});
const CARD = Array.from({ length: 25 }, (_, i) => row(i + 1));

const BACKED = {
  topDonors: [
    { name: "Real Estate Industry", amount: 900000, type: "industry" },
    { name: "AIPAC PAC", amount: 412000, type: "pac" },
  ],
  funding: { cycle: "2024", receipts: 5000000 },
  source: "https://www.opensecrets.org/members-of-congress/example/summary?cid=N0",
};
const OLD = { ...BACKED, funding: { cycle: "2020" }, source: "https://www.fec.gov/data/" };
const NONE = { topDonors: [{ name: "Club for Growth", amount: 1200000, type: "pac" }], funding: { cycle: "2024" }, source: "https://www.opensecrets.org/" };

section("1 · AIPAC receipts → AIPAC-backed, source named");
{
  const w = boot({ filings: { a: BACKED } });
  const html = w.PDXAipac.chipHtml("a");
  ok(/data-pdx-aipac-state="backed"/.test(html), "a person with AIPAC receipts is not AIPAC-backed");
  ok(visible(html).includes("AIPAC-backed"), "the visible chip does not say AIPAC-backed");
  ok(/AIPAC-backed/.test(aria(html)) && /OpenSecrets/.test(aria(html)), `the accessible name does not name the relationship and OpenSecrets: ${aria(html)}`);
  ok(/class="pdx-mchip"/.test(html) && /pdx-mchip-ico/.test(html), "the chip is not in the money-token style");
  const fec = boot({ filings: { o: OLD } }).PDXAipac.chipHtml("o");
  ok(/data-pdx-aipac-state="mixed"/.test(fec), "AIPAC money outside the current cycle is not Mixed");
  ok(/FEC/.test(aria(fec)), "an FEC-sourced read does not name FEC");
  for (const n of ["United Democracy Project", "American Israel Public Affairs Cmte"]) {
    ok(boot().PDXAipac.isAffiliated(n), `${n} is not treated as AIPAC-affiliated`);
  }
  ok(!boot().PDXAipac.isAffiliated("Club for Growth"), "an unrelated PAC is treated as AIPAC-affiliated");
}

section("2 · no AIPAC data → no relationship chip (the Tracker chip states the status)");
{
  const w = boot({ filings: { n: NONE } });
  for (const pid of ["n", "nobody_at_all"]) {
    ok(w.PDXAipac.read(pid).state === "empty", `${pid}: not empty`);
    const html = w.PDXAipac.chipHtml(pid);
    ok(html === "", `${pid}: an empty read still prints a chip ("${visible(html)}")`);
    ok(!/No AIPAC file on hand/i.test(w.PDXAipac.chipMount(pid)), `${pid}: the mount still prints "No AIPAC file on hand"`);
    const tr = typeof w.PDXAipac.trackerHtml === "function" ? w.PDXAipac.trackerHtml(pid) : "";
    ok(/AIPAC Tracker/i.test(tr), `${pid}: the AIPAC Tracker chip is gone`);
  }
}

section("3 · never a dollar amount or a percentage");
{
  const recs = {
    s: [1, 2, 3, 4, 5].map((i) => vote(i, "yea")),
    m: [1, 2, 3, 4, 5].map((i) => vote(i, i % 2 ? "yea" : "nay")),
  };
  const w = boot({ filings: { a: BACKED, o: OLD, n: NONE }, records: recs });
  w.PDXAipac.SCORECARD.push(...CARD);
  for (const pid of ["a", "o", "n", "s", "m", "nobody"]) {
    const html = w.PDXAipac.chipMount(pid);
    const text = visible(html) + " " + aria(html);
    ok(!/\$|%|\bpercent\b|\d/i.test(text), `${pid}: the chip prints a figure: ${text}`);
  }
}

section("4 · the scorecard counts only formal acts already in the archive");
{
  const mk = (positions) => positions.map((p, i) => vote(i + 1, p));
  const w = boot({ records: {
    hi: mk(["yea", "yea", "yea", "yea", "nay"]),
    lo: mk(["yea", "nay", "nay", "yea", "nay"]),
    none: mk(["nay", "nay", "nay", "nay", "nay"]),
    thin: mk(["yea", "yea"]),
    other: [vote(40, "yea"), vote(41, "yea"), vote(42, "yea")],
    // Same roll numbers, wrong bill / wrong congress / not a vote: not the act.
    wrongbill: [1, 2, 3].map((i) => vote(i, "yea", { number: "H.R. 9999" })),
    oldcong: [1, 2, 3].map((i) => vote(i, "yea", { congress: 118 })),
    cosponsor: [1, 2, 3].map((i) => vote(i, "yea", { kind: "position" })),
    // A motion to table: nay is the vote that backs the act.
    inverted: [1, 2, 3].map((i) => vote(i, "nay", { advanceInverted: true })),
  } });
  ok(w.PDXAipac.read("hi").state === "empty", "a House record was read off the Senate-only shipped rows");
  w.PDXAipac.SCORECARD.push(...CARD);
  ok(w.PDXAipac.scorecardDefects(CARD).length === 0, `valid scorecard rows were flagged: ${w.PDXAipac.scorecardDefects(CARD)}`);
  ok(w.PDXAipac.scorecardDefects([{ reading: "aipac", chamber: "joint", congress: 118, credits: "support" }]).length >= 6, "invalid scorecard rows passed");
  ok(w.PDXAipac.scorecardDefects([row(1), row(1)]).some((d) => /duplicate/.test(d)), "a duplicate roll call passed");
  for (const pid of ["wrongbill", "oldcong", "cosponsor"]) ok(w.PDXAipac.read(pid).state === "empty", `${pid}: counted as a scored formal act`);
  // The publisher names the vote itself, so the archive's inversion flag is
  // not applied on top of it: three nays against an aligned yea are not aligned.
  ok(w.PDXAipac.read("inverted").state === "notaligned", "a credited vote was flipped a second time");
  w.PDXAipac.SCORECARD.push(row(26, "yea"));
  ok(w.PDXAipac.read("hi").state === "backed", "an oppose row changed an unrelated read");
  const hi = w.PDXAipac.chipHtml("hi");
  ok(w.PDXAipac.read("hi").state === "backed" && /Track AIPAC reading/.test(aria(hi)), "a matching record is not AIPAC-backed with Track AIPAC named");
  ok(/pdxsec-voting/.test(hi), "a scorecard-only chip does not open the voting record");
  ok(w.PDXAipac.read("lo").state === "mixed", "a mixed record is not Mixed");
  const none = w.PDXAipac.chipHtml("none");
  ok(w.PDXAipac.read("none").state === "notaligned", "a record entirely against the aligned side is not Not AIPAC-aligned");
  ok(visible(none).includes("Not AIPAC-aligned") && visible(none).includes("Track AIPAC reading"), `not-aligned visible text: ${visible(none)}`);
  ok(/Not AIPAC-aligned/.test(aria(none)) && /Track AIPAC/.test(aria(none)) && /not AIPAC/.test(aria(none)), `not-aligned accessible name: ${aria(none)}`);
  ok(w.PDXAipac.read("thin").state === "empty", "two votes made a voting record");
  ok(w.PDXAipac.read("other").state === "empty", "a vote outside the scorecard was counted");
}

section("5 · the letterhead: FEC + AIPAC Tracker chips; the relationship chip stays unmounted");
{
  // The person-file letterhead carries the FEC raised total (PDXMoneyGlance) and,
  // when AIPAC Tracker has a finding, a matching tracker chip. The AIPAC
  // relationship chip stays a module surface, unmounted; that read still lives
  // on the Pro-Israel and Trackers lines of "Money at a glance".
  const MG = "PDXMoneyGlance.chipMount(id)";
  const AT = "PDXAipac.trackerChipMount(id)";
  const mg = PFF.indexOf(MG);
  const at = PFF.indexOf(AT);
  {
    // Person pages intentionally show no party label. Check containment in the
    // identity block and its pill row, rather than relying on a party pill.
    const identityStart = PFF.indexOf('<div class="profile-hero-id">');
    const rowStart = identityStart < 0 ? -1 : PFF.indexOf('<div class="profile-meta">', identityStart);
    const rowEnd = rowStart < 0 ? -1 : PFF.indexOf('</div>', rowStart);
    const identityEnd = rowEnd < 0 ? -1 : PFF.indexOf('</div>', rowEnd + 6);
    const mgAt = PFF.indexOf('PDXMoneyGlance.chipMount(id)');
    const atAt = PFF.indexOf('PDXAipac.trackerChipMount(id)');
    const nameAt = identityStart < 0 ? -1 : PFF.indexOf('<h2 class="profile-name">', identityStart);
    ok(identityStart >= 0 && nameAt > identityStart && rowStart > nameAt && rowEnd > rowStart && identityEnd > rowEnd
      && PFF.slice(rowEnd + 6, identityEnd).trim() === ''
      && mgAt > rowStart && mgAt < rowEnd && atAt > mgAt && atAt < rowEnd,
      "the FEC and AIPAC Tracker chips are in the identity pill row, in that order");
    ok(!/class="[^"\n]*\bprofile-party\b/.test(PFF), "the person page shows no party label (site rule)");
  }
  ok(!PFF.includes("PDXAipac.chipMount(id)"), "the AIPAC relationship chip is still mounted on the letterhead");
  ok(!PFF.includes("PDXFinanceLane.letterheadChipMount(id)") && !PFF.includes("PDXFinanceLane.wealthLetterheadChipMount(id, p)"), "an old money pill is still mounted");
  const html = boot().PDXAipac.chipMount("x");
  ok(!/data-pdx-mchip-lane=|data-pdx-mchip=/.test(html), "the AIPAC chip claims to be a money lane");
  ok(!/_FTM_BY_ID|FTM_AS_OF|FTM_FUNDING|FTM_DATA/.test(SRC.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")), "pdx-aipac.js reaches into the filings index");
  ok(!/'\/pdx-aipac\.js'/.test(R("sw.js")), "pdx-aipac.js is runtime-cached, not on the v622 gateway-only precache");
  for (const doc of ["person.html", "index.html"]) {
    const s = R(doc);
    ok(s.indexOf('src="/pdx-aipac.js"') > s.indexOf('src="/finance-lane.js"') && s.indexOf('src="/finance-lane.js"') > 0, `${doc} does not load pdx-aipac.js after finance-lane.js`);
  }
}

section("6 · shipped data invents no relationship");
{
  const w = boot();
  const SHIPPED = w.PDXAipac.SCORECARD;
  ok(w.PDXAipac.scorecardDefects(SHIPPED).length === 0, `shipped scorecard rows fail the gate: ${w.PDXAipac.scorecardDefects(SHIPPED)}`);
  // Every shipped row is an existing formal act: a roll call one of the
  // archive's JSON vote seeds carries — same chamber, congress, session, roll
  // number AND bill. Deliberately the conservative half of the archive: a roll
  // call seeded only in SQL fails here until it is checked by hand, which is the
  // direction to fail in.
  const norm = (m) => String(m || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const ARCHIVE = new Set();
  for (const f of readdirSync(join(ROOT, "db")).filter((f) => /vote-seed.*\.json$/.test(f))) {
    for (const v of JSON.parse(R("db/" + f)).votes || []) {
      ARCHIVE.add([v.chamber, v.congress, v.session, v.rollNumber, norm(v.measure && v.measure.number)].join("|"));
    }
  }
  ok(ARCHIVE.size > 100, "the archive's vote seeds were not read");
  // What IMEU's 119th-Congress Senate scorecard itself states
  // (imeupolicyproject.org/senate2025): "Senators receiving a positive score
  // voted for at least one of these resolutions", for the April 2025 pair and
  // the July 2025 pair. Transcribed here so a row cannot drift from it.
  const IMEU_STATES = new Map([
    ["senate|119|1|165|sjres33", "yea"], ["senate|119|1|166|sjres26", "yea"],
    ["senate|119|1|454|sjres41", "yea"], ["senate|119|1|455|sjres34", "yea"],
  ]);
  const imeuRows = SHIPPED.filter((r) => r.reading === "imeu");
  ok(imeuRows.length === IMEU_STATES.size, `IMEU rows: ${imeuRows.length}`);
  ok(SHIPPED.every((r) => r.reading === "imeu"), "the shipped table holds a row from a publisher other than IMEU");
  for (const r of imeuRows) {
    const k = [r.chamber, r.congress, r.session, r.rollNumber, norm(r.measure)].join("|");
    ok(IMEU_STATES.get(k) === r.credits, `${k}: not a roll call and side IMEU states`);
    ok(r.source === "https://www.imeupolicyproject.org/senate2025", `${k}: source is not IMEU's Senate scorecard`);
  }
  ok(w.PDXAipac.READINGS.trackaipac && !SHIPPED.some((r) => r.reading === "trackaipac"), "the Track AIPAC path is gone, or ships invented rows");
  for (const r of SHIPPED) {
    const k = [r.chamber, r.congress, r.session, r.rollNumber, norm(r.measure)].join("|");
    ok(ARCHIVE.has(k), `scorecard row ${k} is not a formal act in the archive`);
  }
  // Every shipped donor name, run through the affiliation filter.
  const names = [...R("ftm-data.js").matchAll(/\{\s*name:'([^']+)',\s*amount:/g)].map((m) => m[1]);
  ok(names.length > 20, "the shipped donor rows were not found");
  const hits = names.filter((n) => w.PDXAipac.isAffiliated(n));
  ok(hits.length === 0, `shipped donor rows read as AIPAC-affiliated: ${hits.join(", ")}`);
}

section("7 · three scored votes read from the scorecard, fewer stay empty");
{
  const w = boot({ records: {
    three: [1, 2, 3].map((i) => vote(i, "yea")),
    two: [1, 2].map((i) => vote(i, "yea")),
  } });
  w.PDXAipac.SCORECARD.push(...CARD);
  const three = w.PDXAipac.chipHtml("three");
  ok(!/data-pdx-aipac-state="empty"/.test(three), "three scored votes still read empty");
  ok(/Track AIPAC reading/.test(aria(three)) && /Track AIPAC reading/.test(visible(three)), "a reading does not name its publisher");
  ok(w.PDXAipac.read("two").state === "empty", "two scored votes produced a read");
  // The empty state prints no relationship chip at all.
  eq(w.PDXAipac.chipHtml("two"), "", "empty-state chip");
}

section("8b · Thomas Massie: no relationship chip, the Tracker chip states his status");
{
  const w = boot({ filings: { massie: NONE } });
  ok(w.PDXAipac.read("massie").state === "empty", "fixture: Massie has an AIPAC read on file");
  ok(!/No AIPAC file on hand/i.test(w.PDXAipac.chipMount("massie")), "Massie's page still prints “No AIPAC file on hand”");
  const tr = w.PDXAipac.trackerHtml("massie");
  ok(/AIPAC Tracker/.test(tr) && /Has not accepted funds/.test(tr), `Massie's Tracker chip lost its status: ${tr.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`);
  ok(/href="https:\/\/www\.trackaipac\.com\//.test(tr), "Massie's Tracker chip no longer links to the tracker");
}

section("9 · the cutoffs: >= 45 backed, 12 < x < 45 mixed, <= 12 not aligned");
{
  // Exact boundaries over 20 and 25 scored votes.
  const mk = (n, yeas) => Array.from({ length: n }, (_, i) => vote(i + 1, i < yeas ? "yea" : "nay"));
  const w = boot({ records: {
    at45: mk(20, 9), under45: mk(20, 8), at12: mk(25, 3), over12: mk(25, 4), zero: mk(3, 0), three: mk(3, 3),
  } });
  w.PDXAipac.SCORECARD.push(...CARD);
  const st = (pid) => w.PDXAipac.read(pid).state;
  ok(st("at45") === "backed", `45% aligned is ${st("at45")}`);
  ok(st("under45") === "mixed", `40% aligned is ${st("under45")}`);
  ok(st("over12") === "mixed", `16% aligned is ${st("over12")}`);
  ok(st("at12") === "notaligned", `12% aligned is ${st("at12")}`);
  ok(st("zero") === "notaligned" && st("three") === "backed", "the ends of the range");
  eq(JSON.stringify(w.PDXAipac.CUTOFFS), JSON.stringify({ backed: 0.45, notAligned: 0.12, minScored: 3 }), "published cutoffs");
}

section("10 · the shipped IMEU rows, read against the archive's own senators");
{
  // Each senator's record on the four roll calls, exactly as the archive's
  // Israel vote seed attributes it.
  const seed = JSON.parse(R("db/vr-israel-vote-seed.json"));
  const records = {};
  for (const v of seed.votes) {
    if (v.congress !== 119 || v.chamber !== "senate") continue;
    for (const m of v.memberVotes || []) {
      (records[m.politicianId] ||= []).push({ kind: "vote", chamber: "senate", congress: 119, session: v.session,
        rollNumber: v.rollNumber, number: v.measure.number, position: m.position });
    }
  }
  const w = boot({ records });
  const st = (pid) => w.PDXAipac.read(pid).state;
  ok(Object.keys(records).length >= 30, "the archive's senators were not read");
  // barrasso: nay on all four → aligned 4/4. sanders: yea on all four → 0/4.
  // shaheen: nay, nay, yea, yea → 2/4. gallego: two yea/nay votes on file.
  ok(st("barrasso") === "backed", `barrasso is ${st("barrasso")}`);
  ok(st("sanders") === "notaligned", `sanders is ${st("sanders")}`);
  ok(st("shaheen") === "backed", `shaheen (half aligned) is ${st("shaheen")}`);
  ok(st("gallego") === "empty", `gallego (two scored) is ${st("gallego")}`);
  for (const pid of ["barrasso", "sanders", "shaheen"]) {
    const html = w.PDXAipac.chipHtml(pid);
    ok(visible(html).includes("IMEU reading"), `${pid}: visible text does not name IMEU: ${visible(html)}`);
    ok(/IMEU/.test(aria(html)) && /not AIPAC/.test(aria(html)), `${pid}: accessible name: ${aria(html)}`);
    const votesOnly = !/Reported [^<"]* contributions \(FEC\)/.test(html);
    ok(/pdxsec-voting/.test(html) === votesOnly, `${pid}: a chip opens the wrong section`);
    ok(!/AIPAC scorecard/i.test(html) && !/\$|%|\d/.test(visible(html) + " " + aria(html)), `${pid}: figure or "AIPAC scorecard" on the chip`);
  }
  eq(w.PDXAipac.chipHtml("gallego"), "", "gallego empty chip");
}

section("11 · AIPAC PAC's own reported contributions");
{
  const w = boot();
  const PAC = w.PDXAipac.AIPAC_PAC;
  const ids = Object.keys(PAC);
  ok(ids.length > 300, `the PAC table holds ${ids.length} people`);
  // The three committees, by the FEC's own ids, and nothing else.
  eq(JSON.stringify(w.PDXAipac.PACS), JSON.stringify({
    aipac: { name: "AIPAC PAC", fec: "C00797670" },
    norpac: { name: "NORPAC", fec: "C00247403" },
    proisrael: { name: "Pro-Israel America PAC", fec: "C00699470" },
  }), "committees");
  // Every row is a roster person, filed against a real FEC candidate id, with a
  // net above zero — the only way onto the table.
  const ROSTER = new Set([...R("cmp-data.js").matchAll(/\n\s*"([a-z0-9_]+)":\s*\{/g)].map((m) => m[1]));
  for (const pid of ids) {
    const r = PAC[pid];
    ok(ROSTER.has(pid), `${pid}: not a roster person`);
    ok(/^[HSP][0-9A-Z]{8}$/.test(r.fec), `${pid}: FEC candidate id ${r.fec}`);
    const pacs = Object.keys(r).filter((k) => k !== "fec");
    ok(pacs.length && pacs.every((k) => k in w.PDXAipac.PACS), `${pid}: unknown committee ${pacs}`);
    for (const k of pacs) {
      ok(Object.keys(r[k]).every((c) => c === "2024" || c === "2026"), `${pid}/${k}: cycle outside the current ones`);
      ok(Object.values(r[k]).reduce((a, b) => a + b, 0) > 0, `${pid}/${k}: net is not above zero`);
    }
  }
  // The block is generated, not typed: the generator's own markers fence it.
  ok(/\/\/ BEGIN AIPAC_PAC \(generated by scripts\/gen-aipac-pac\.mjs/.test(SRC) && /\/\/ END AIPAC_PAC/.test(SRC), "the AIPAC_PAC block lost its generator markers");

  // Real money, zero scored votes → AIPAC-backed. maloy: AIPAC PAC reported
  // direct contributions to Celeste for Congress (FEC H4UT02296); a House
  // member, so no IMEU Senate row can reach her.
  ok(PAC.maloy && !w.PDXAipac.SCORECARD.some((r) => r.chamber === "house"), "fixture: maloy on file, no House scorecard rows");
  const m = w.PDXAipac.chipHtml("maloy");
  ok(/data-pdx-aipac-state="backed"/.test(m), "maloy (money, no votes) is not AIPAC-backed");
  ok(visible(m) === "💰 AIPAC-backed · Reported AIPAC PAC contributions (FEC)", `maloy visible: ${visible(m)}`);
  ok(/Reported AIPAC PAC contributions \(FEC\)/.test(aria(m)) && /not lobbying by AIPAC itself/.test(aria(m)), `maloy accessible name: ${aria(m)}`);

  // No money and fewer than three scored votes → empty. patrick_ryan's AIPAC
  // PAC contributions were refunded in full (net below zero); gallego has two
  // scored IMEU votes and no AIPAC PAC contributions on file.
  for (const pid of ["patrick_ryan", "gallego", "nobody_at_all"]) {
    ok(!PAC[pid], `fixture: ${pid} is on the AIPAC PAC table`);
    eq(w.PDXAipac.chipHtml(pid), "", `${pid} chip`);
  }

  // Money beats a not-aligned voting record: "Not AIPAC-aligned" needs no money on file.
  const v = boot({ records: { x: [1, 2, 3].map((i) => vote(i, "nay")) } });
  v.PDXAipac.SCORECARD.push(...CARD);
  ok(v.PDXAipac.read("x").state === "notaligned", "fixture: x reads not aligned");
  v.PDXAipac.AIPAC_PAC.x = { fec: "H0XX00000", proisrael: { "2026": 5000 } };
  ok(v.PDXAipac.read("x").state === "backed", "AIPAC PAC money beside a not-aligned record is not AIPAC-backed");

  // NORPAC money, no AIPAC PAC money → AIPAC-backed, naming NORPAC. banks:
  // AIPAC PAC's own rows to him net to zero; NORPAC's do not. A House member,
  // so no IMEU row reaches him.
  ok(PAC.banks && PAC.banks.norpac && !PAC.banks.aipac, "fixture: banks has NORPAC money and no AIPAC PAC money");
  const b = w.PDXAipac.chipHtml("banks");
  ok(/data-pdx-aipac-state="backed"/.test(b), "banks (NORPAC only) is not AIPAC-backed");
  eq(visible(b), "💰 AIPAC-backed · Reported NORPAC contributions (FEC)", "banks visible");
  ok(/NORPAC/.test(aria(b)) && /not lobbying by AIPAC itself/.test(aria(b)) && !/AIPAC-affiliated/.test(aria(b)), `banks accessible name: ${aria(b)}`);
  const norpacOnly = ids.filter((p) => PAC[p].norpac && !PAC[p].aipac);
  ok(norpacOnly.length >= 1 && norpacOnly.every((p) => w.PDXAipac.read(p).state === "backed"), "a NORPAC-only person is not AIPAC-backed");
  // Pro-Israel America PAC money reads the same way, named in the source.
  const pa = boot();
  pa.PDXAipac.AIPAC_PAC.y = { fec: "H0YY00000", proisrael: { "2024": 1000 } };
  ok(visible(pa.PDXAipac.chipHtml("y")) === "💰 AIPAC-backed · Reported Pro-Israel America PAC contributions (FEC)", "Pro-Israel America PAC source");
  eq(pa.PDXAipac.pacSource(["aipac", "norpac", "proisrael"]), "Reported AIPAC PAC, NORPAC and Pro-Israel America PAC contributions (FEC)", "three-committee source");
  // A committee netting to zero is not money on file.
  pa.PDXAipac.AIPAC_PAC.z = { fec: "H0ZZ00000", norpac: { "2024": 5000, "2026": -5000 } };
  ok(pa.PDXAipac.read("z").state === "empty", "a refunded-in-full committee counted as money");

  // Every chip the table can produce: no figure, no "AIPAC scorecard".
  for (const pid of ids) {
    const html = w.PDXAipac.chipHtml(pid);
    const text = visible(html) + " " + aria(html);
    if (/\$|%|\d/.test(text) || /AIPAC scorecard/i.test(html)) { ok(false, `${pid}: ${text}`); break; }
  }
}

section("12 · the IMEU vote readings are unchanged by the money side");
{
  const seed = JSON.parse(R("db/vr-israel-vote-seed.json"));
  const records = {};
  for (const v of seed.votes) {
    if (v.congress !== 119 || v.chamber !== "senate") continue;
    for (const m of v.memberVotes || []) {
      (records[m.politicianId] ||= []).push({ kind: "vote", chamber: "senate", congress: 119, session: v.session,
        rollNumber: v.rollNumber, number: v.measure.number, position: m.position });
    }
  }
  const w = boot({ records });
  // Votes alone: clear the money table and pin every senator's reading.
  for (const k of Object.keys(w.PDXAipac.AIPAC_PAC)) delete w.PDXAipac.AIPAC_PAC[k];
  const by = {};
  for (const pid of Object.keys(records)) (by[w.PDXAipac.read(pid).state] ||= []).push(pid);
  eq((by.notaligned || []).sort().join(","), "andy_kim,chris_murphy,durbin,kaine,sanders,van_hollen,warren", "IMEU not-aligned senators");
  eq((by.empty || []).sort().join(","), "gallego,mark_kelly,slotkin", "IMEU empty senators");
  eq((by.backed || []).length, 28, "IMEU backed senators");
  ok(!by.mixed, "an IMEU reading is Mixed");
  eq(w.PDXAipac.SCORECARD.map((r) => `${r.rollNumber}:${r.measure}:${r.credits}`).join(","),
    "165:S.J.Res. 33:yea,166:S.J.Res. 26:yea,454:S.J.Res. 41:yea,455:S.J.Res. 34:yea", "IMEU rows");
}

section("8 · the chip never says \"AIPAC scorecard\"");
{
  const card = CARD;
  const recs = {};
  for (const [pid, ps] of Object.entries({ b: "yyyyy", m: "yynnn", n: "nnnnn", t: "yy" })) {
    recs[pid] = [...ps].map((c, i) => vote(i + 1, c === "y" ? "yea" : "nay"));
  }
  const w = boot({ filings: { a: BACKED, o: OLD }, records: { ...recs, o: recs.n } });
  w.PDXAipac.SCORECARD.push(...card);
  const states = new Set();
  for (const pid of ["a", "o", "b", "m", "n", "t", "nobody"]) {
    const html = w.PDXAipac.chipMount(pid);
    states.add(w.PDXAipac.read(pid).state);
    ok(!/AIPAC scorecard/i.test(html), `${pid}: the chip says "AIPAC scorecard"`);
    ok(!/\$|%|\d/.test(visible(html) + " " + aria(html)), `${pid}: the chip prints a figure`);
  }
  ok(states.size === 4, `all four states were not exercised: ${[...states]}`);
  ok(w.PDXAipac.read("o").state === "mixed", "old AIPAC money beside a not-aligned record is not Mixed");
  ok(!/AIPAC scorecard/i.test(SRC.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")), "pdx-aipac.js code says \"AIPAC scorecard\"");
}

console.log(`\n   ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.error(`   ✗ ${f}`);
  process.exit(1);
}
