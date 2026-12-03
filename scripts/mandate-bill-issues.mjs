// ─────────────────────────────────────────────────────────────────────────────
// mandate-bill-issues.mjs — the issues and the bill text of a mandate bill, read
// from its official record
// ─────────────────────────────────────────────────────────────────────────────
// scripts/fetch-mandate-bill-records.mjs calls this once per bill, with the bill's
// GovInfo BILLSTATUS XML in hand. It adds two fields to the bill's entry in
// db/mandate-bill-record.json:
//
//   m   the issues the bill is mapped to: [{ k: issue key, l?: effect line }].
//       The mapping is the one the scheduled bill job (vote-actions-core.ts) runs
//       on every bill it publishes a page for — NOT a second engine. It reads the
//       bill the way that job reads it from the Congress.gov API: the official
//       title, the latest CRS summary (tags stripped, first 6,000 characters),
//       the legislative subject terms; tagMeasure() tags it with the register's
//       keys; the page lists the high-tier tags (pageTags(): every tag only when
//       none is high, none for a private-relief or naming bill); and each key's
//       effect line is the first sentence of the CRS summary that names that
//       topic and passes the hand-built pages' line rule (effectLinesFor()).
//       Nothing is composed, scored or given a direction. A bill with no CRS
//       summary and no subject terms yet (BILLSTATUS has none for a bill that is
//       new) is mapped from its title alone — the same as the job does — and a
//       title that names no topic maps to nothing, which is printed as nothing.
//
//   tx  the bill text: { v: the newest text version's own label ("Introduced in
//       House", "Reported to Senate"), d: its date }. The page links the text on
//       Congress.gov (<record page>/text); the words of the bill are never copied.
//
// The CRS summary itself is read, to tag and to find the effect lines; it is not
// stored and not printed. (The hand-built pages say no summary, by design.)
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import * as esbuild from "esbuild";
import { tag, unx } from "./gen-mandate-bills.mjs";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");

// vote-actions-core.ts / vote-actions-pages.ts, bundled the way the tests bundle
// them (the job is TypeScript; this script is not).
let _lib = null;
export async function loadTagger() {
  if (_lib) return _lib;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mandate-issues-"));
  const entry = path.join(dir, "entry.ts");
  fs.writeFileSync(entry,
    `export { tagMeasure, effectLinesFor } from ${JSON.stringify(path.join(ROOT, "netlify/lib/vote-actions-core.ts"))};\n` +
    `export { pageTags, effectLineOk } from ${JSON.stringify(path.join(ROOT, "netlify/lib/vote-actions-pages.ts"))};\n`);
  const out = path.join(dir, "lib.mjs");
  await esbuild.build({ entryPoints: [entry], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  _lib = await import(url.pathToFileURL(out).href);
  return _lib;
}

const stripHtml = (s) => unx(String(s || "").replace(/<[^>]+>/g, " "));
const block = (xml, t) => { const m = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(xml); return m ? m[1] : ""; };
const items = (b) => [...String(b || "").matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);

// What the tagger reads, out of one BILLSTATUS file.
export function readBillText(xml) {
  // Amendments, related bills, committee reports and the like carry their own
  // text versions, summaries and titles; the bill's are what is left.
  const bill = ((/<bill>[\s\S]*<\/bill>/.exec(xml) || [xml])[0])
    .replace(/<(relatedBills|amendments|committees|committeeReports|cboCostEstimates|laws|notes)>[\s\S]*?<\/\1>/g, "");
  // The bill's own <title>: the one directly under <bill>, not a title in a block.
  const top = bill.replace(/<(titles|textVersions|summaries|subjects|actions|sponsors|cosponsors)>[\s\S]*?<\/\1>/g, "");
  const sums = [...block(bill, "summaries").matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => ({
    at: tag(m[1], "updateDate") || tag(m[1], "actionDate"),
    text: stripHtml(block(m[1], "text")),
  })).filter((s) => s.text).sort((a, b) => b.at.localeCompare(a.at));
  const texts = items(block(bill, "textVersions")).map((it) => ({ v: tag(it, "type"), d: tag(it, "date").slice(0, 10), u: tag(it, "url") }))
    .filter((t) => t.v && /^\d{4}-\d{2}-\d{2}$/.test(t.d)).sort((a, b) => b.d.localeCompare(a.d));
  return {
    title: tag(top, "title"),
    summary: sums.length ? sums[0].text.slice(0, 6000) : "",
    policyArea: tag(block(bill, "policyArea"), "name") || null,
    subjects: items(block(block(bill, "subjects"), "legislativeSubjects")).map((it) => tag(it, "name")).filter(Boolean),
    text: texts[0] ? { v: texts[0].v, d: texts[0].d } : null,
  };
}

// A bill the tagger sends to more issues than the longest hand-built page lists
// (H.R. 1, the reconciliation act: 25) is an omnibus — a continuing resolution,
// an appropriations act. Its keywords name everything it funds, and a list that
// long says nothing about what the bill is. It is mapped to nothing here, as the
// bill job does for a private-relief or naming bill; its page keeps its title,
// status, sponsors and history.
export const MAX_ISSUES_LISTED = 25;

// → { m?: [{ k, l? }], tx?: { v, d } } for one bill.
export async function issuesAndText(xml, billKey) {
  const { tagMeasure, effectLinesFor, pageTags, effectLineOk } = await loadTagger();
  const t = readBillText(xml);
  const res = tagMeasure({ billKey, measureType: "bill", title: t.title, shortTitle: null, summary: t.summary, policyArea: t.policyArea, subjects: t.subjects });
  const tagged = pageTags({ topicTags: res.tags, tagDetail: res.detail });
  const keys = tagged.length > MAX_ISSUES_LISTED ? [] : tagged;
  const lines = effectLinesFor({ measureType: "bill", title: t.title, summary: t.summary }, keys);
  const m = keys.map((k) => { const l = effectLineOk(lines[k]); return l ? { k, l } : { k }; });
  return { ...(m.length ? { m } : {}), ...(t.text ? { tx: t.text } : {}), _read: { summary: !!t.summary, subjects: t.subjects.length, policyArea: t.policyArea } };
}
