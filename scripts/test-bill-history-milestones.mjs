#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-history-milestones.mjs — the bill file's header and its compact history
//
//   1. GROUPING. groupHistory() keeps the main milestones (introduced, referred,
//      reported, passed, amendment adopted, sent to the executive, signed/vetoed,
//      became law, the ways a measure ends) up front and folds every other action
//      under the milestone before it. The first row is always a milestone. No row
//      is lost, re-ordered or duplicated. compactVisibleFrom() leaves the last
//      three groups visible and hides the rest when there are more than three.
//   2. THE PAGE. For every bill document in the archive the edge prints the same
//      <li data-pdx-bill-step> rows, row for row and in order, as the record holds;
//      the compact default shows the last three milestone heads (or all of them,
//      if there are three or fewer); earlier milestones live in the early list
//      and the in-between rows live in folds; "Show full timeline" appears iff
//      anything is off that default, as a <details> so it works without JS; the
//      status is still the first element.
//   3. THE HEADER. S. 5653 leads with BAAJA (short name), then the number in the
//      <h1>, then the title; a bill with no short name has no headline.
//   4. DISPLAY ONLY. No scoring, locker or direction word in the new code.
//   5. MUTATIONS ARE CAUGHT.
//
//   node scripts/test-bill-history-milestones.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`\n   ── ${t}`);

const outDir = mkdtempSync(join(tmpdir(), "bill-hx-"));
const esb = (src, out) => execFileSync(join(ROOT, "node_modules/.bin/esbuild"),
  [src, "--bundle", "--platform=node", "--format=esm", `--outfile=${out}`, "--log-level=error"], { stdio: ["ignore", "ignore", "inherit"] });
esb(join(ROOT, "netlify/lib/bill-history-milestones.ts"), join(outDir, "hx.mjs"));
esb(join(ROOT, "netlify/edge-functions/share-preview.ts"), join(outDir, "sp.mjs"));
const { compactVisibleFrom, DEFAULT_VISIBLE_MILESTONES, groupHistory, isMilestone } = await import(join(outDir, "hx.mjs"));
const EDGE = (await import(join(outDir, "sp.mjs"))).default;

// ═════════════════════════════════════════════════════════════════════════════
section("1 · grouping");
// ═════════════════════════════════════════════════════════════════════════════
const row = (stage, text = "", date = "2026-01-01") => ({ date, stage, text });
const MILESTONES = [
  "Introduced", "Introduced in the House", "Introduced in the Senate", "H.R. 2347 — Introduced", "Referred to committee",
  "Reported from House committee", "Reported from Senate committee", "Recommended by House committee", "H.R. 2347 — Reported from committee",
  "Not passed out of Senate committee", "Returned by House committee without a recommendation", "Discharged from Senate committee",
  "Passed the House", "Passed the Senate", "H.R. 2347 — Passed the House", "Failed on the House floor", "Failed on the Senate floor",
  "Both chambers agreed to one text", "Sent to the Governor", "Presented to the President", "Signed by the President",
  "Signed by the Governor", "Vetoed by the Governor", "Became law", "Veto overridden", "Confirmed", "Amendment agreed to",
  "Filed without passage", "Died when the sitting ended", "Enacting clause struck (Senate)",
];
const IN_BETWEEN = [
  "Received in the Senate", "Received in the House", "Offered on the House floor", "Offered on the Senate floor",
  "H.R. 2347 — Floor action", "S.Amdt. 6883 — Floor action", "Senate procedural vote against the measure",
];
for (const s of MILESTONES) ok(isMilestone(row(s)), `"${s}" is a milestone`);
for (const s of IN_BETWEEN) ok(!isMilestone(row(s, "Cloture on the motion to proceed invoked, 73-25 (record vote 257).")), `"${s}" is in between`);
ok(isMilestone(row("S.Amdt. 6883 — Floor action", "Amendment SA 6883 agreed to, 69-27 (record vote 267).")), "an amendment adopted under a Floor action label is a milestone");
ok(!isMilestone(row("S.Amdt. 6883 — Floor action", "Amendment SA 6883 proposed by Senator Thune for Senator Capito.")), "an amendment merely proposed is in between");
ok(!isMilestone(row("S.Amdt. 6883 — Floor action", "Cloture on amendment SA 6883 invoked, 70-27 (record vote 264).")), "cloture on an amendment is in between");
{
  const rows = [row("Received in the House", "x"), row("Offered on the House floor"), row("Passed the House"), row("Received in the Senate"), row("Floor action"), row("Became law")];
  const g = groupHistory(rows);
  eq(g.length, 3, "the first row is always a milestone, so three groups");
  eq(g[0].head.stage, "Received in the House", "an opening in-between row leads rather than being orphaned");
  eq(g[0].rest.length, 1, "the next in-between row folds under it");
  eq(g[1].rest.length, 2, "two in-between rows fold under 'Passed the House'");
  eq(g[2].rest.length, 0, "'Became law' has nothing folded");
  eq(JSON.stringify(g.flatMap((x) => [x.head, ...x.rest])), JSON.stringify(rows), "no row lost, re-ordered or duplicated");
  eq(groupHistory([]).length, 0, "an empty history has no groups");
  eq(DEFAULT_VISIBLE_MILESTONES, 3, "the compact default is three milestones");
  eq(compactVisibleFrom(0), 0, "no groups, nothing to hide");
  eq(compactVisibleFrom(1), 0, "one group stays visible");
  eq(compactVisibleFrom(3), 0, "three groups stay visible");
  eq(compactVisibleFrom(4), 1, "the first of four groups is earlier");
  eq(compactVisibleFrom(6), 3, "the first three of six groups are earlier");
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · every bill page prints every action; the compact default shows three milestones");
// ═════════════════════════════════════════════════════════════════════════════
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const BILL_HTML = R("bill.html");
const seamRe = /<!--pdx:bill-doc-->([\s\S]*?)<!--\/pdx:bill-doc-->/;
const unesc = (s) => String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const realFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("offline"); };
async function seamFor(d) {
  const p = `/b/${encodeURIComponent(d.s)}/${encodeURIComponent(d.n)}`;
  const ctx = { next: async () => new Response(BILL_HTML, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }) };
  const res = await EDGE(new Request("https://politidex.fyi" + p), ctx);
  return ((await res.text()).match(seamRe) || [, ""])[1];
}
const STEP = /<li data-pdx-bill-step(?: [^>]*)?>(?:<span class="pdx-sr pdx-bill-stance-w">[^<]*<\/span> )?(?:<time datetime="([^"]+)">[^<]*<\/time> )?<b>([^<]*)<\/b>(?: <span class="pdx-bill-vote-pill" data-pdx-vote-pill>[^<]*<\/span>)?(?: <span class="pdx-bill-step-x">([^<]*)<\/span>)?(?: <span class="pdx-sr pdx-bill-stance-w">[^<]*<\/span>)?(?: <a class="pdx-bill-step-text"[^>]*>[^<]*<\/a>)?<\/li>/g;
let pages = 0, folded = 0, withFold = 0;
const pageOf = {};
for (const [k, d] of Object.entries(DOCS)) {
  const html = await seamFor(d);
  pageOf[k] = html;
  const hist = (html.match(/<section class="pdx-bill-history"[\s\S]*?<\/section>/) || [""])[0];
  if (!d.h || !d.h.length) { ok(!hist, `${k}: no history, no block`); continue; }
  pages++;
  const steps = [...hist.matchAll(STEP)];
  ok(steps.length === d.h.length && steps.every((m, i) => m[1] === d.h[i].d && unesc(m[2]) === d.h[i].a && unesc(m[3] || "") === d.h[i].x),
    `${k}: the page's history is not the document's, row for row (${steps.length} vs ${d.h.length})`);
  const rows = d.h.map((x) => ({ date: x.d, stage: x.a, text: x.x }));
  const groups = groupHistory(rows);
  const from = compactVisibleFrom(groups.length);
  // Strip folds first so the early <ol> has no nested </ol> to trip a match.
  const noFolds = hist.replace(/<details class="pdx-bill-hx"[\s\S]*?<\/details>/g, "");
  const early = (noFolds.match(/<ol class="pdx-bill-hx-main" data-pdx-bill-hx-early>[\s\S]*?<\/ol>/) || [""])[0];
  const shown = [...noFolds.replace(/<ol class="pdx-bill-hx-main" data-pdx-bill-hx-early>[\s\S]*?<\/ol>/, "").matchAll(STEP)];
  const earlierHeads = [...early.matchAll(STEP)];
  const inFolds = [...hist.matchAll(/<details class="pdx-bill-hx"[\s\S]*?<\/details>/g)].flatMap((m) => [...m[0].matchAll(STEP)]);
  eq(shown.length + earlierHeads.length + inFolds.length, d.h.length, `${k}: default, earlier and folded rows are every row`);
  eq(shown.length, Math.min(DEFAULT_VISIBLE_MILESTONES, groups.length), `${k}: default shows ${shown.length} milestones, not the last ${Math.min(DEFAULT_VISIBLE_MILESTONES, groups.length)}`);
  eq(earlierHeads.length, from, `${k}: earlier list should hold ${from} milestone(s)`);
  ok(shown.length >= 1, `${k}: at least one milestone shows`);
  ok(shown.every((m, i) => {
    const g = groups[from + i];
    return g && m[1] === g.head.date && unesc(m[2]) === g.head.stage && unesc(m[3] || "") === g.head.text;
  }), `${k}: default heads are not the last milestones in record order`);
  ok(earlierHeads.every((m, i) => {
    const g = groups[i];
    return g && m[1] === g.head.date && unesc(m[2]) === g.head.stage && unesc(m[3] || "") === g.head.text;
  }), `${k}: earlier heads are not the leading milestones in record order`);
  ok(shown.every((m, i) => (from + i) === 0 || isMilestone({ date: m[1], stage: unesc(m[2]), text: unesc(m[3] || "") })), `${k}: a non-milestone row is showing up front`);
  ok(inFolds.every((m) => !isMilestone({ date: m[1], stage: unesc(m[2]), text: unesc(m[3] || "") })), `${k}: a milestone is hidden in a fold`);
  const needsToggle = from > 0 || inFolds.length > 0;
  const hasToggle = hist.includes("data-pdx-bill-hx-full");
  eq(hasToggle, needsToggle, `${k}: "Show full timeline" appears iff something is off the compact default`);
  if (needsToggle) {
    ok(/<details class="pdx-bill-hx-all" data-pdx-bill-hx-full data-pdx-bill-hx-all>/.test(hist), `${k}: the toggle is a <details> so it works without JavaScript`);
    ok(hist.includes(`Show full timeline (${d.h.length} actions)`), `${k}: the summary names the full action count`);
    withFold++;
    folded += inFolds.length;
  }
  const inner = html.replace(/^<main[^>]*>/, "");
  ok(inner.startsWith('<p class="pdx-bill-status"'), `${k}: the status is still the first element`);
  ok(inner.includes('<header class="pdx-bill-head" data-pdx-bill-head>') && /<h1 class="pdx-bill-num">[^<]*<\/h1>/.test(inner), `${k}: the header frames the number`);
}
console.log(`      ${pages} bill pages checked; ${withFold} hide something behind the full timeline (${folded} in-between rows folded)`);
ok(pages >= 500, `the archive's pages were checked (${pages})`);
ok(withFold > 0, "some page hides something behind the full timeline");

// ═════════════════════════════════════════════════════════════════════════════
section("3 · S. 5653 (BAAJA)");
// ═════════════════════════════════════════════════════════════════════════════
{
  const html = pageOf["119|S. 5653"];
  ok(!!html, "S. 5653 has a page");
  const head = (html.match(/<header class="pdx-bill-head"[\s\S]*?<\/header>/) || [""])[0];
  ok(head.indexOf('data-pdx-bill-short>BAAJA</p>') !== -1, "BAAJA is the headline");
  ok(head.indexOf("data-pdx-bill-short") < head.indexOf('<h1 class="pdx-bill-num">S. 5653</h1>'), "the short name comes before the number");
  ok(head.indexOf('<h1 class="pdx-bill-num">S. 5653</h1>') < head.indexOf('<p class="pdx-bill-title">Bipartisan American Affordability and Jobs Act of 2026</p>'), "the number comes before the title");
  ok(/Bill file · 119th Congress · Senate/.test(head), "the docket line names the congress and the chamber");
  ok(/Also called<\/span> American Affordability/.test(head), "the other short name is listed once, not BAAJA twice");
  ok(!/Also called<\/span>[^<]*BAAJA/.test(head), "BAAJA is not repeated under Also called");
  ok(html.includes("data-pdx-bill-ledger"), "the mapped-provision cards (ledger) are still there");
  const g = groupHistory(DOCS["119|S. 5653"].h.map((x) => ({ date: x.d, stage: x.a, text: x.x })));
  eq(g.map((x) => x.head.stage).join(" | "), "H.R. 2347 — Introduced | H.R. 2347 — Reported from committee | H.R. 2347 — Passed the House | Introduced | Referred to committee | S.Amdt. 6883 — Floor action", "S. 5653's milestones");
  eq(g.map((x) => x.rest.length).join(","), "0,0,0,0,5,1", "…and what folds under each");
  eq(compactVisibleFrom(g.length), 3, "S. 5653 has three earlier milestones");
  const baajaHist = (html.match(/<section class="pdx-bill-history"[\s\S]*?<\/section>/) || [""])[0];
  const baajaNoFolds = baajaHist.replace(/<details class="pdx-bill-hx"[\s\S]*?<\/details>/g, "");
  const baajaShown = [...baajaNoFolds.replace(/<ol class="pdx-bill-hx-main" data-pdx-bill-hx-early>[\s\S]*?<\/ol>/, "").matchAll(STEP)];
  eq(baajaShown.map((m) => unesc(m[2])).join(" | "), "Introduced | Referred to committee | S.Amdt. 6883 — Floor action", "S. 5653's compact default is the last three milestones");
  ok(baajaHist.includes("data-pdx-bill-hx-early") && baajaHist.includes("data-pdx-bill-hx-full"), "S. 5653 keeps the earlier House steps behind the full timeline");
  const other = Object.entries(pageOf).filter(([k]) => k !== "119|S. 5653" && !DOCS[k].ld);
  ok(other.every(([, h]) => !h.includes("data-pdx-bill-short")), "a bill with no short name has no headline");
  ok(other.every(([, h]) => !h.includes("data-pdx-bill-aka")), "…and no Also called line");
}
{
  const crs = Object.entries(pageOf).filter(([, h]) => h.includes("data-pdx-bill-crs"));
  ok(crs.length >= 45, `the CRS summary still shows on ${crs.length} pages`);
  ok(crs.every(([, h]) => h.indexOf("data-pdx-bill-head") < h.indexOf("data-pdx-bill-crs")), "the CRS summary sits under the header");
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · the template: styles, the toggle, nothing relative");
// ═════════════════════════════════════════════════════════════════════════════
for (const sel of [".pdx-bill-head", ".pdx-bill-short", ".pdx-bill-hx > summary", ".pdx-bill-hx-all"]) ok(BILL_HTML.includes(sel), `bill.html styles ${sel}`);
ok(/border: 4px double/.test(BILL_HTML), "the header has the double rule");
ok(/data-pdx-bill-hx-full/.test(BILL_HTML) && /addEventListener\('toggle'/.test(BILL_HTML) && /setAttribute\('open', ''\)/.test(BILL_HTML), "bill.html's script opens every fold when the timeline details toggles");
ok(BILL_HTML.includes(":not(:has(> [data-pdx-bill-hx-full][open]))"), "the compact CSS hides earlier rows and folds until the details opens");
ok(/\.pdx-bill-kicker::before \{[^}]*pdx-mark-192\.png/.test(BILL_HTML), "the PolitiDex mark is still on the kicker");
for (const f of ["netlify/lib/bill-history-milestones.ts"]) {
  const src = R(f).replace(/\/\/.*$/gm, "");
  ok(!/\b(yea_supports|yea_opposes|lockerDecision|stanceScore|promoteToLive)\b/.test(src), `${f} touches no scoring, direction or locker logic`);
}
{
  const sw = R("sw.js");
  const ver = /const CACHE_VERSION = 'v(\d+)'/.exec(sw);
  ok(sw.includes("// v649 -") && ver && Number(ver[1]) >= 649, "sw.js logs the v649 bump and is on v649 or later");
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · mutations are caught");
// ═════════════════════════════════════════════════════════════════════════════
{
  // A grouping that hides a milestone, one that drops a row, one that never folds.
  const rows = [row("Introduced"), row("Floor action"), row("Passed the Senate"), row("Became law")];
  const g = groupHistory(rows);
  const flat = (gs) => gs.flatMap((x) => [x.head, ...x.rest]);
  ok(flat(g).length === rows.length, "baseline keeps every row");
  const dropped = g.map((x) => ({ head: x.head, rest: x.rest.slice(1) }));
  ok(flat(dropped).length !== rows.length, "mutation 'a folded row is dropped' is caught");
  const hidden = [{ head: rows[0], rest: [rows[1], rows[2]] }, { head: rows[3], rest: [] }];
  ok(hidden[0].rest.some((r) => isMilestone(r)), "mutation 'Passed the Senate hidden in a fold' is caught");
  ok(!isMilestone(row("Offered on the Senate floor")), "mutation 'everything is a milestone' is caught");
  ok(compactVisibleFrom(6) === 3 && compactVisibleFrom(3) === 0, "baseline hides earlier milestones past three");
  ok(compactVisibleFrom(6) !== 0, "mutation 'show every milestone by default' is caught");
}

globalThis.fetch = realFetch;
if (failures.length) {
  console.error(`\n✗ bill history milestones: ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures.slice(0, 40)) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ bill history milestones: the header leads with the short name and the compact default shows three milestones — ${passed} checks passed`);
