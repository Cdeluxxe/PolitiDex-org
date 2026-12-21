#!/usr/bin/env node
// Bill pages for the bills on the People's Mandate cards.
//
//   1  every mandate bill has a document in db/bill-docs.json: number, a real
//      title, status, origin, key actions, a Congress.gov record page; none is
//      mapped to an issue (nothing maps one); the bills the Voting Record already
//      holds are unchanged by this path
//   2  the record file: db/mandate-bill-record.json reads exactly like
//      db/bill-record.json where the two overlap, and every bill has a title,
//      a sponsor and at least one key action
//   3  BILLSTATUS → record: a nested-item fixture reads right (the actions block
//      holds <item>s inside <item>s; withdrawn co-sponsors are dropped)
//   4  the status on a page agrees with the status on the mandate card
//   5  every page is listed: sitemap.xml, bill-pages.js, the eye's index and
//      bill-official.json; and the cards and "Reforms this touches" link to them
//   6  the real edge writes each page: /b/119/<number> answers 200 with the
//      number, the title, the status and the record link, and no score
//
// No network. node scripts/test-mandate-bill-pages.mjs
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { apiShape, recordFromXml, mandateKeys, render } from "./fetch-mandate-bill-records.mjs";
import { billDocs } from "./gen-bill-docs.mjs";
import { unitsOf, nice } from "./mandate-bill-divisions.mjs";
import { SKIP } from "./mandate-bill-issues.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const SRC = JSON.parse(R("db/mandate-bills-source.json"));
const MREC = JSON.parse(R("db/mandate-bill-record.json")).records;
const BREC = JSON.parse(R("db/bill-record.json")).records;
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const CARDS = JSON.parse(R("mandate-bills.json"));
const keys = mandateKeys(SRC);
const OLD = new Set(["119|H.R. 1", "119|H.R. 4", "119|H.R. 22", "119|H.R. 6644", "119|H.R. 7008", "119|H.R. 7148", "119|S. 240", "119|S. 1879", "119|S. 4134", "119|H.J.Res. 10", "119|H.J.Res. 17", "119|H.J.Res. 139", "119|S.J.Res. 97", "119|S. 45", "119|H.J.Res. 121", "119|H.J.Res. 122", "119|S.J.Res. 43", "119|H.J.Res. 5", "119|H.J.Res. 12", "119|S.J.Res. 1", "119|H.R. 2743", "119|S. 1332", "119|H.R. 3554", "119|S. 1850", "119|H.R. 3513", "119|H.R. 7692", "119|S. 5121", "119|H.R. 2352", "119|S. 4602", "119|H.R. 5238", "119|S. 128", "119|S. 3752", "119|H.R. 11143", "119|S. 5022", "119|H.R. 5068", "119|H.J.Res. 8", "119|H.R. 1180", "119|H.R. 5449", "119|H.R. 158", "119|H.R. 2069", "119|H.R. 7974", "119|H.R. 1589", "119|H.R. 7221", "119|H.R. 154", "119|H.R. 1908", "119|H.R. 4890", "119|S. 1498", "119|H.R. 24", "119|S. 2327", "119|H.R. 7555", "119|S. 5185", "119|S. 485", "119|H.R. 3375", "119|H.R. 3546", "119|H.R. 267", "119|H.R. 5582", "119|S. 2355", "119|H.R. 9393", "119|H.R. 9519", "119|H.R. 833", "119|H.R. 3519", "119|H.R. 6860", "119|H.R. 1416", "119|H.R. 3089", "119|H.R. 7802", "119|S. 3991", "119|S. 154", "119|H.R. 3125", "119|H.R. 8147", "119|S. 2809", "119|H.R. 7909", "119|S. 5700", "119|H.R. 1979", "119|H.R. 4324", "119|H.R. 6571", "119|H.R. 8402", "119|H.R. 9578", "119|H.R. 10786", "119|S. 2841", "119|S. 4890"]);

// ── 1 · documents ──────────────────────────────────────────────────────────
ok(keys.length >= 70, `only ${keys.length} mandate bills`);
for (const k of keys) {
  const d = DOCS[k];
  ok(d, `docs: ${k} has no bill document`);
  if (!d) continue;
  ok(d.t && d.t.length > 3 && !/^(roll\s*call|vote)\b/i.test(d.t), `docs: ${k} has no real title`);
  ok(d.st && d.sl, `docs: ${k} has no status`);
  ok(d.o && d.o.d && d.o.c, `docs: ${k} has no origin`);
  ok(Array.isArray(d.h) && d.h.length >= 1 && d.h.every((x) => x.d && x.a), `docs: ${k} has no key actions`);
  ok(/^https:\/\/www\.congress\.gov\/bill\/\d+th-congress\//.test(d.rs || ""), `docs: ${k} has no Congress.gov record page`);
  eq(`${d.s}|${d.n}`, k, `docs: ${k} key`);
  if (!OLD.has(k)) {
    ok(!("ld" in d), `docs: ${k} carries a ledger nothing made`);
    // Issues are the record file's `m` (the bill job's tagger, scripts/mandate-bill-issues.mjs): register keys only, at most 25, no score or direction.
    const want = (MREC[k].m || []).map((x) => x.k).sort();
    eq(JSON.stringify((d.m || []).map((x) => x.k).sort()), JSON.stringify(want), `docs: ${k} issues are the record file's`);
    ok((d.m || []).every((x) => x.i && x.k && !("w" in x) && !("d" in x)), `docs: ${k} issue rows carry a label and a key only (plus a line)`);
    // The bill text: a label, a date, nothing else; the edge links <record page>/text.
    ok(d.tx && d.tx.v && /^\d{4}-\d{2}-\d{2}$/.test(d.tx.d) && Object.keys(d.tx).length === 2, `docs: ${k} has no bill text version`);
  } else {
    ok(!("tx" in d), `docs: ${k} (held by the Voting Record) carries a text link nothing made`);
  }
}
// ── 2b · omnibus bills are broken into their parts, not capped ──────────────
{
  const OMNI = ["119|H.R. 5371", "119|H.R. 8469"];
  for (const k of keys) {
    const d = DOCS[k], r = MREC[k];
    if (OLD.has(k)) continue;
    if (!OMNI.includes(k)) { ok(!("dv" in d) && !("dv" in r), `omnibus: ${k} is not an omnibus and has no breakdown`); continue; }
    ok(Array.isArray(d.dv) && d.dv.length >= 4, `omnibus: ${k} has no breakdown`);
    // the bill-level list is exactly the union of its parts' issues
    const union = [...new Set(d.dv.flatMap((u) => u.m.map((x) => x.k)))].sort();
    eq(JSON.stringify((d.m || []).map((x) => x.k).sort()), JSON.stringify(union), `omnibus: ${k} issue list is the union of its parts`);
    ok(d.dv.every((u) => /^(Division|Title) [A-Z0-9]+$/.test(u.d) && u.h), `omnibus: ${k} a part has no label or heading`);
    ok(d.dv.every((u) => u.m.every((x) => x.i && x.k && Object.keys(x).length === 2)), `omnibus: ${k} a part's issue carries more than a label and a key`);
    // every issue rests on a heading inside its own part, and none is a hand-removed one
    for (const u of r.dv) for (const x of u.m) {
      ok(x.w && x.w.length > 2, `omnibus: ${k} ${u.d} ${x.k} has no trigger heading`);
      ok(!(SKIP[k] || []).some((s) => s.k === x.k && (!s.d || s.d === u.d)), `omnibus: ${k} ${u.d} carries a hand-removed ${x.k}`);
    }
  }
  ok(DOCS["119|H.R. 5371"].dv.length === 8 && DOCS["119|H.R. 5371"].dv[0].d === "Division A", "omnibus: H.R. 5371 is eight divisions");
  ok(DOCS["119|H.R. 8469"].dv.length === 4 && /^Title I$/.test(DOCS["119|H.R. 8469"].dv[0].d), "omnibus: H.R. 8469 is four titles");
  // the hand-checked removals hold on the data
  const has = (k, key) => ((DOCS[k].m || []).some((x) => x.k === key));
  ok(!has("119|H.R. 8469", "pro_choice") && !has("119|H.R. 8469", "tobacco_nicotine"), "hand-check: H.R. 8469 carries pro_choice or tobacco_nicotine");
  ok(!has("119|H.R. 3554", "term_limits"), "hand-check: H.R. 3554 carries term_limits");
  ok(!has("119|H.R. 302", "housing"), "hand-check: H.R. 302 carries housing");
  ok(Object.values(SKIP).flat().every((s) => s.k && s.why && s.why.length > 20), "hand-check: a removal has no reason");
  // the structure reader, on both of GovInfo's formats
  const bill = `<bill><legis-body style="appropriations"><title style="appropriations"><enum>I</enum><header>DEPARTMENT OF DEFENSE</header><appropriations-intermediate><header>Military construction, army</header><text>For $5.</text></appropriations-intermediate></title><title style="appropriations"><enum>II</enum><appropriations-major><header>DEPARTMENT OF VETERANS AFFAIRS</header></appropriations-major></title></legis-body></bill>`;
  const u1 = unitsOf(bill);
  eq(u1 && u1.map((x) => x.d + ":" + x.h).join("|"), "Title I:Department of Defense|Title II:Department of Veterans Affairs", "structure: appropriations titles");
  eq(u1 && u1[0].evidence.join("|"), "Military construction, army", "structure: a title's own headings, not its body text");
  const uslm = `<pl><division identifier="/us/pl/1/dA"><num value="A">DIVISION A—</num><heading><sidenote><p>Toc line.</p></sidenote>HEALTH EXTENDERS</heading><section><num>SEC. 1.</num><heading>EXTENSION OF MEDICARE TELEHEALTH.</heading><subsection><heading>Run-in fragment.</heading></subsection></section></division><division identifier="/us/pl/1/dB"><num value="B">DIVISION B—</num><heading>MISCELLANEOUS</heading></division></pl>`;
  const u2 = unitsOf(uslm);
  eq(u2 && u2.map((x) => x.d + ":" + x.h).join("|"), "Division A:Health Extenders|Division B:Miscellaneous", "structure: USLM divisions, side notes left out");
  eq(u2 && u2[0].evidence.join("|"), "EXTENSION OF MEDICARE TELEHEALTH.", "structure: a subsection's run-in heading is not read");
  eq(unitsOf(`<bill><legis-body><section><enum>1.</enum><header>Short title</header></section></legis-body></bill>`), null, "structure: an ordinary bill is not an omnibus");
  eq(nice("MILITARY CONSTRUCTION, AND THE VA"), "Military Construction, and the VA".replace("VA", "Va"), "structure: caps heading to title case");
}

// the generator is current, and the migrations' documents are not touched
const fresh = billDocs(ROOT);
eq(JSON.stringify(fresh), JSON.stringify(DOCS), "docs: db/bill-docs.json is the generator's output");
const without = billDocs(ROOT, { noMandate: true });
for (const [k, d] of Object.entries(without)) eq(JSON.stringify(DOCS[k]), JSON.stringify(d), `docs: ${k} (not a mandate-only bill) changed`);
eq(Object.keys(DOCS).length - Object.keys(without).length, keys.filter((k) => !without[k]).length, "docs: the only added documents are mandate bills");

// ── 2 · the record file ────────────────────────────────────────────────────
eq(Object.keys(MREC).length, keys.length, "record: one entry per mandate bill");
for (const k of keys) {
  const r = MREC[k];
  ok(r && r.t && r.src && r.ch && r.in && r.sp && r.sp.length && r.a && r.a.length, `record: ${k} is short a title, source, origin, sponsor or action`);
  if (r) ok(r.sp.some((p) => p.r === "sponsor" && /^[A-Z]\d{6}$/.test(p.id)), `record: ${k} has no sponsor with a bioguide id`);
}
const BOTH = Object.keys(MREC).filter((k) => BREC[k]);
eq(BOTH.sort().join(","), [...OLD].sort().join(","), "record: the bills in both files are not the Voting Record-held set");
for (const k of BOTH) { const { t, m, tx, dv, ...rest } = MREC[k]; eq(JSON.stringify(rest), JSON.stringify(BREC[k]), `record: ${k} reads differently from db/bill-record.json`); }
ok(R("db/mandate-bill-record.json").endsWith("}\n"), "record: file ends with a newline");

// ── 3 · BILLSTATUS fixture ─────────────────────────────────────────────────
const XML = `<billStatus><bill>
<originChamber>House</originChamber><introducedDate>2025-03-01</introducedDate>
<sponsors><item><bioguideId>A000001</bioguideId><fullName>Rep. Able, Ann [D-CA-1]</fullName><firstName>Ann</firstName><lastName>Able</lastName></item></sponsors>
<cosponsors>
<item><bioguideId>B000002</bioguideId><fullName>Rep. Baker, Bo [R-TX-2]</fullName></item>
<item><bioguideId>C000003</bioguideId><fullName>Sen. Cole, Cy [R-MT]</fullName><sponsorshipWithdrawnDate>2025-04-01</sponsorshipWithdrawnDate></item>
</cosponsors>
<relatedBills><item><number>9</number><latestAction><actionDate>2024-01-01</actionDate><text>Not this one.</text></latestAction></item></relatedBills>
<amendments><amendment><sponsors><item><bioguideId>Z999999</bioguideId><fullName>Rep. Zed</fullName></item></sponsors></amendment></amendments>
<actions>
<item><actionDate>2025-06-01</actionDate><text>Passed/agreed to in House: On passage Passed by the Yeas and Nays: 250 - 180.</text><type>Floor</type><actionCode>8000</actionCode><sourceSystem><code>9</code><name>Library of Congress</name></sourceSystem><recordedVotes><recordedVote><rollNumber>12</rollNumber></recordedVote></recordedVotes></item>
<item><actionDate>2025-03-01</actionDate><text>Introduced in House</text><type>IntroReferral</type><actionCode>1000</actionCode><sourceSystem><code>9</code><name>Library of Congress</name></sourceSystem></item>
<item><actionDate>2025-03-01</actionDate><text>Referred to the House Committee on X.</text><type>IntroReferral</type><actionCode>H11100</actionCode><sourceSystem><code>2</code><name>House floor actions</name></sourceSystem><committees><item><name>X</name></item></committees></item>
</actions>
<titles><item><titleType>Display Title</titleType><title>The Fixture Act</title></item></titles>
</bill></billStatus>`;
{
  const a = apiShape(XML);
  eq(a.bill.sponsors.length, 1, "xml: one sponsor (the amendment's sponsor is not the bill's)");
  eq(a.bill.sponsors[0].bioguideId, "A000001", "xml: sponsor id");
  eq(a.cosponsors.length, 2, "xml: both co-sponsor rows read");
  eq(a.actions.length, 3, "xml: nested items inside an action are not actions");
  eq(a.actions[0].actionCode, "8000", "xml: action code");
  eq(a.actions[2].sourceSystem.code, 2, "xml: source system code");
  eq(a.title, "The Fixture Act", "xml: display title");
  const rec = await recordFromXml(119, "H.R. 5", XML);
  eq(rec.ch, "house", "record: chamber");
  eq(rec.in, "2025-03-01", "record: introduced");
  eq(rec.sp.map((p) => p.id).join(","), "A000001,B000002", "record: sponsor then live co-sponsor; the withdrawn one is dropped");
  eq(rec.a.map((x) => x.s).join(","), "introduced,passed", "record: key actions only, oldest first");
  eq(rec.src, "https://www.congress.gov/bill/119th-congress/house-bill/5", "record: source page");
  eq(rec.t, "The Fixture Act", "record: title");
  ok(render({ "119|H.R. 5": rec }, "2026-12-03").endsWith("}\n"), "record: render");
}

// ── 4 · status agrees with the card ────────────────────────────────────────
const GROUP = { law: "enacted", passed_both: "passed_both", passed_house: "passed_house", passed_senate: "passed_senate", failed: "failed" };
for (const m of Object.values(CARDS.mandates)) for (const b of m.bills) {
  const d = DOCS[`${b.congress}|${b.cit}`]; if (!d) continue;
  if (GROUP[b.status]) eq(d.st, GROUP[b.status], `status: ${b.cit} card says ${b.status}`);
  else ok(d.st === "pending", `status: ${b.cit} card says ${b.status} but the page says ${d.st}`);
}

// ── 5 · listed, and linked from the cards ──────────────────────────────────
const SITEMAP = R("sitemap.xml");
const PAGES = R("bill-pages.js");
const SEARCH = R("bill-search-index.js");
const OFFICIAL = JSON.parse(R("bill-official.json")).docs;
for (const k of keys) {
  const [c, ...r] = k.split("|"); const n = r.join("|");
  const loc = `https://politidex.fyi/b/${encodeURIComponent(c)}/${encodeURIComponent(n)}`;
  ok(SITEMAP.includes(`<loc>${loc}</loc>`), `listed: ${k} is not in sitemap.xml`);
  ok(PAGES.includes(JSON.stringify(`${c}/${n}`) + ": 1"), `listed: ${k} is not in bill-pages.js`);
  ok(SEARCH.includes(JSON.stringify(n)), `listed: ${k} is not in the eye's index`);
  ok(OFFICIAL[k] || OFFICIAL[`${c}|${n}`], `listed: ${k} is not in bill-official.json`);
}
for (const [id, m] of Object.entries(CARDS.mandates)) for (const b of m.bills) {
  eq(b.page, `/b/${b.congress}/${encodeURIComponent(b.cit)}`, `cards: ${id} ${b.cit} does not link its PolitiDex page`);
}

// ── 6 · the real edge writes each page ─────────────────────────────────────
{
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "mandate-pages-"));
  execFileSync(path.join(ROOT, "node_modules/.bin/esbuild"),
    [path.join(ROOT, "netlify/edge-functions/share-preview.ts"), "--bundle", "--platform=node", "--format=esm", `--outfile=${outDir}/sp.mjs`, "--log-level=error"],
    { stdio: ["ignore", "ignore", "inherit"] });
  const EDGE = (await import(path.join(outDir, "sp.mjs"))).default;
  const BILL = R("bill.html");
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("offline"); };
  const SCORE = /\d\s?%|\bscore\b|\bgrade\b|\bverdict\b|\bdirection\b|Direction Match/i;
  for (const k of keys) {
    if (OLD.has(k)) continue;
    const [c, ...r] = k.split("|"); const n = r.join("|");
    const res = await EDGE(new Request("https://politidex.fyi/b/" + encodeURIComponent(c) + "/" + encodeURIComponent(n)),
      { next: async () => new Response(BILL, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }) });
    const html = res ? await res.text() : "";
    const body = (/<!--pdx:bill-doc-->[\s\S]*?<!--\/pdx:bill-doc-->/.exec(html) || [""])[0];
    eq(res && res.status, 200, `edge: ${k} does not answer 200`);
    ok(body.includes(`<h1 class="pdx-bill-num">${n.replace(/&/g, "&amp;")}</h1>`), `edge: ${k} body does not name the measure`);
    ok(body.includes(`data-pdx-bill-held="doc"`) && !body.includes("data-pdx-bill-empty"), `edge: ${k} is the empty document`);
    ok(body.includes(DOCS[k].sl.replace(/&/g, "&amp;")) , `edge: ${k} body does not print its status`);
    ok(/data-pdx-bill-record/.test(body), `edge: ${k} has no record link`);
    if (DOCS[k].dv) ok(/data-pdx-bill-packed/.test(body) && /data-pdx-bill-part/.test(body), `edge: ${k} prints no breakdown`); else ok(!/data-pdx-bill-packed/.test(body), `edge: ${k} prints a breakdown it does not have`);
    if (!OLD.has(k)) ok(new RegExp(`data-pdx-bill-text[^>]*>[^<]*</a> · [^<]+\\(`).test(body) && body.includes(`href="${DOCS[k].rs}/text"`), `edge: ${k} has no bill text link`);
    // Official CRS wording (percentages, "direction of the Federal Open Market
    // Committee") is not a PolitiDex score, same as the history section.
    ok(!SCORE.test(body.replace(/<section class="pdx-bill-history"[^>]*>[\s\S]*?<\/section>/, "").replace(/<section class="pdx-bill-crs"[^>]*>[\s\S]*?<\/section>/, "").replace(/<[^>]+>/g, " ")), `edge: ${k} prints a score or direction`);
    ok(!/name="robots" content="noindex"/.test(html), `edge: ${k} is noindex`);
  }
  globalThis.fetch = realFetch;
}

// ── H.R. 2317: a standalone bill (on no card), hand topics, no side, honest status ──
{
  const d = DOCS["119|H.R. 2317"];
  ok(d && d.n === "H.R. 2317", "H.R. 2317 has a bill document");
  if (d) {
    eq(d.sl, "House agreed with changes — back to the Senate", "H.R. 2317: the House agreed to the Senate amendment with an amendment of its own (Dec. 16), so it is back in the Senate, not 'passed both chambers'");
    eq((d.m || []).length, 7, "H.R. 2317: seven hand topics");
    ok((d.m || []).every((x) => x.l && !x.d), "H.R. 2317: every topic has its line and none has a side");
    ok(!(d.ld), "H.R. 2317: not a ledger bill");
  }
  {
    const PB = JSON.parse(R("person-bills.json"));
    const idx = PB.bills.findIndex((b) => b[0] === "119" && b[1] === "H.R. 2317");
    const ref = (pid) => (PB.people[pid] || []).find((r) => r[0] === idx && r[2]);
    const am = ref("mark_amodei"), ro = ref("rosen");
    ok(am && am[1] === "s" && am[2].d === "2025-03-25" && /^https:\/\/www\.congress\.gov\//.test(am[2].u), "H.R. 2317: Amodei's file notes he sponsored it (introduced Mar. 25, 2025), source on Congress.gov");
    ok(ro && ro[1] === "m" && ro[2].d === "2026-12-03" && /SA 7039/.test(ro[2].x) && /govinfo\.gov\/content\/pkg\/CREC-2026-12-03\//.test(ro[2].u), "H.R. 2317: Rosen's file notes the unanimous-consent request with SA 7039, source the Congressional Record");
    ok(![am, ro].some((r) => r && /voice vote|passed|voted|yea|nay/i.test(r[2].x)), "H.R. 2317: the notes credit nobody for the passage");
  }
  ok(!SRC.mandates["agenda-water"].bills.some((b) => b.cit === "H.R. 2317"), "H.R. 2317 is on no People's Mandate card");
}

if (failures.length) {
  console.error(`✗ mandate bill pages: ${passed} checks passed, ${failures.length} failed`);
  for (const f of failures.slice(0, 40)) console.error("   ✗ " + f);
  process.exit(1);
}
console.log(`✓ mandate bill pages: ${passed} checks passed (${keys.length} bills, ${keys.length - OLD.size} new pages)`);
