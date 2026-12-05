#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-bill-topic-bills.mjs — each issue on a bill page links to every bill
// that touches that topic
// ─────────────────────────────────────────────────────────────────────────────
// A bill page already chips its issues through to /i/<key>. This pass adds, for
// each of those keys, a row "All bills on <Topic> (N) →" that opens the issue
// file at its complete bill list, with a count from db/bill-docs.json and up to
// three other titles. The list is not a mixed related-bills strip.
//
// What must stay true:
//
//   1. A bill with stored issue keys prints the list, in the same order as
//      "Also touches", one row per key.
//   2. Each row links to /i/<key>#pdx-issue-bills, names the issue, and carries
//      the snapshot count of bill pages tagged with that key (this bill counted).
//   3. Up to three other bill titles appear under a row with more than one bill,
//      each a link to /b/<sitting>/<number>, and never the bill you are on.
//   4. A bill with no stored keys has no list. An omnibus keeps "What's packed
//      in" and also has this list. A long list (more than six issues) is folded.
//   5. No score, no grade, no direction word.
//   6. A mandate bill (H.R. 8469) is in the veterans count, and a veterans row
//      on another veterans bill names it among the other titles or is counted.
//
//   node scripts/test-bill-topic-bills.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const plain = (h) => unescape(String(h).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function countFor(key) {
  let n = 0;
  for (const d of Object.values(DOCS)) {
    if ((d.m || []).some((x) => x && x.k === key)) n++;
  }
  return n;
}
function othersFor(key, sitting, number, limit = 3) {
  const hits = [];
  for (const d of Object.values(DOCS)) {
    if (!((d.m || []).some((x) => x && x.k === key))) continue;
    if (d.s === sitting && d.n === number) continue;
    hits.push(d);
  }
  hits.sort((a, b) => b.s.localeCompare(a.s) || a.n.localeCompare(b.n));
  return hits.slice(0, limit);
}

const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "bill-topic-bills-"));
execFileSync(path.join(ROOT, "node_modules/.bin/esbuild"),
  [path.join(ROOT, "netlify/edge-functions/share-preview.ts"), "--bundle", "--platform=node", "--format=esm", `--outfile=${outDir}/sp.mjs`, "--log-level=error"],
  { stdio: ["ignore", "ignore", "inherit"] });
const EDGE = (await import(path.join(outDir, "sp.mjs"))).default;
const BILL = R("bill.html");
const realFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("offline"); };

async function seamFor(sitting, number) {
  const url = "https://politidex.fyi/b/" + encodeURIComponent(sitting) + "/" + encodeURIComponent(number);
  const res = await EDGE(new Request(url), {
    next: async () => new Response(BILL, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }),
  });
  const html = res ? await res.text() : "";
  const body = (/<!--pdx:bill-doc-->[\s\S]*?<!--\/pdx:bill-doc-->/.exec(html) || [""])[0];
  return { status: res && res.status, html, body };
}

const SCORE = /\d\s?%|\bscore\b|\bgrade\b|\bverdict\b|\bdirection\b|Direction Match/i;

// ── 1 · H.J.Res. 131: four issues, open list, counts and neighbours ─────────
{
  const sit = "119", num = "H.J.Res. 131";
  const doc = DOCS[`${sit}|${num}`];
  ok(doc && (doc.m || []).length === 4, "fixture: H.J.Res. 131 has four stored issues");
  const { status, body } = await seamFor(sit, num);
  eq(status, 200, "H.J.Res. 131 answers 200");
  const block = (/<section class="pdx-bill-topics" data-pdx-bill-topics>[\s\S]*?<\/section>/.exec(body) || [""])[0];
  ok(!!block, "H.J.Res. 131 prints the All bills that touch this topic list");
  ok(!/<details>/.test(block), "a four-issue bill's list is not folded");
  ok(/Other bills on each topic/.test(block) && !/All bills that touch this topic/.test(block), "the list no longer wears the backwards heading");

  const keys = (doc.m || []).map((x) => x.k);
  const rows = [...block.matchAll(/<li data-pdx-bill-topic="([A-Za-z0-9_]+)">[\s\S]*?<\/li>/g)];
  // inner more-lists also have <li>, so prefer topic-marked rows
  const topicRows = [...block.matchAll(/<li data-pdx-bill-topic="([A-Za-z0-9_]+)">([\s\S]*?)(?=<li data-pdx-bill-topic="|<\/ul><\/section>)/g)];
  eq(topicRows.length, keys.length, "one row per stored issue");
  eq(topicRows.map((m) => m[1]).join(","), keys.join(","), "rows follow Also-touches order");

  for (let i = 0; i < topicRows.length; i++) {
    const key = topicRows[i][1];
    const html = topicRows[i][2];
    const n = countFor(key);
    const href = `/i/${key}#pdx-issue-bills`;
    ok(html.includes(`href="${href}"`), `${key}: row links to ${href}`);
    const label = (doc.m[i].i || "").replace(/&/g, "&amp;");
    ok(html.includes(`All bills on ${label} (${n}) →`) || unescape(html).includes(`All bills on ${doc.m[i].i} (${n}) →`),
      `${key}: row is "All bills on ${doc.m[i].i} (${n}) →"`);
    const others = othersFor(key, sit, num);
    if (n === 1) {
      ok(!/pdx-bill-topics-more/.test(html), `${key}: a lone bill has no neighbour list`);
    } else {
      ok(/pdx-bill-topics-more/.test(html), `${key}: a shared topic shows other bills`);
      for (const o of others) {
        const hrefB = `/b/${encodeURIComponent(o.s)}/${encodeURIComponent(o.n)}`;
        ok(html.includes(`href="${hrefB}"`), `${key}: neighbour ${o.s}|${o.n} is linked`);
        ok(html.includes(o.n.replace(/&/g, "&amp;")), `${key}: neighbour names ${o.n}`);
      }
      ok(!html.includes(`href="/b/${encodeURIComponent(sit)}/${encodeURIComponent(num)}"`),
        `${key}: the current bill is not listed as a neighbour`);
    }
  }
  const scored = plain(block);
  ok(!SCORE.test(scored), "H.J.Res. 131's list prints no score or direction");
}

// ── 2 · a bill with no issues has no list ───────────────────────────────────
{
  // H.R. 4366 is in the snapshot with an empty issue list.
  const emptyKey = Object.keys(DOCS).find((k) => !(DOCS[k].m || []).length);
  ok(!!emptyKey, "fixture: the snapshot has a bill with no stored issues");
  const [sit, ...rest] = emptyKey.split("|");
  const num = rest.join("|");
  const { body } = await seamFor(sit, num);
  ok(!/data-pdx-bill-topics/.test(body), `${emptyKey} prints a topic-bills list it has no issues for`);
}

// ── 3 · omnibus: packed-in stays, the list is folded, mandate bills count ────
{
  const sit = "119", num = "H.R. 8469";
  const doc = DOCS[`${sit}|${num}`];
  ok(doc && Array.isArray(doc.dv) && (doc.m || []).some((x) => x.k === "veterans"),
    "fixture: H.R. 8469 is packed in and tagged veterans");
  const { body } = await seamFor(sit, num);
  ok(/data-pdx-bill-packed/.test(body), "H.R. 8469 still has What's packed in");
  const block = (/<section class="pdx-bill-topics" data-pdx-bill-topics>[\s\S]*?<\/section>/.exec(body) || [""])[0];
  ok(!!block, "H.R. 8469 prints the All bills that touch this topic list");
  const nIssues = (doc.m || []).length;
  if (nIssues > 6) ok(/<details>/.test(block), "an omnibus with many issues folds the list");
  else ok(!/<details>/.test(block), "H.R. 8469's list is open");
  const vet = countFor("veterans");
  ok(vet >= 2, "veterans has more than one bill page");
  ok(block.includes(`All bills on ${doc.m.find((x) => x.k === "veterans").i} (${vet}) →`.replace(/&/g, "&amp;")) ||
     unescape(block).includes(`All bills on ${doc.m.find((x) => x.k === "veterans").i} (${vet}) →`),
    `H.R. 8469's veterans row counts ${vet} bills`);
  // A different veterans bill should either name H.R. 8469 as a neighbour or,
  // if 8469 is past the first three, still include it in the count.
  const other = "119|H.R. 9237";
  ok(DOCS[other] && (DOCS[other].m || []).some((x) => x.k === "veterans"),
    "fixture: H.R. 9237 is also tagged veterans");
  const { body: body2 } = await seamFor("119", "H.R. 9237");
  const block2 = (/<section class="pdx-bill-topics" data-pdx-bill-topics>[\s\S]*?<\/section>/.exec(body2) || [""])[0];
  const vetRow = (/<li data-pdx-bill-topic="veterans">[\s\S]*?(?=<li data-pdx-bill-topic="|<\/ul><\/section>)/.exec(block2) || [""])[0];
  ok(vetRow.includes(`(${vet})`), "H.R. 9237's veterans count includes the mandate bill");
  const neighbours = othersFor("veterans", "119", "H.R. 9237");
  if (neighbours.some((o) => o.n === "H.R. 8469")) {
    ok(vetRow.includes("H.R. 8469"), "H.R. 8469 is previewed under veterans on H.R. 9237");
  }
}

// ── 4 · styles ship on the precached document ───────────────────────────────
{
  ok(/\.pdx-bill-topics/.test(BILL) && /\.pdx-bill-topics-all/.test(BILL),
    "bill.html carries the topic-bills styles");
}

globalThis.fetch = realFetch;

if (failures.length) {
  console.error(`✗ bill topic bills: ${passed} checks passed, ${failures.length} failed`);
  for (const f of failures) console.error("   ✗ " + f);
  process.exit(1);
}
console.log(`✓ bill topic bills: ${passed} checks passed`);
