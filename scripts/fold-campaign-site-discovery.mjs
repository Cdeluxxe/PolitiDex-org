#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// fold-campaign-site-discovery.mjs — the build step that brings the SCHEDULED
// campaign-site discovery run's finds into the deploy.
//
// The scheduled run (netlify/functions/discover-campaign-sites-cron.mts →
// discover-campaign-sites-run.mts) cannot write repo files, so it keeps its
// merged results in Netlify Blobs (store "discovery-results", key
// campaign-sites.json). Before the site and its functions are bundled, this
// folds that document into the same two files the offline job writes:
//   · db/raw-ingest-discovered-2026-11.json — a scheduled entry fills a person
//     the committed file gives no page, or replaces an entry the committed
//     file last wrote before the scheduled run found it. Nothing is removed.
//   · ftm-data.js — the FTM_FEC_SUMMARY rows, merged by the existing rule
//     (a newer coverage date wins; a hand-verified filing is never replaced).
// Each file is written once, through a temp file and a rename. If the store
// cannot be read the files are left exactly as committed and the build goes
// on: this step never fails a deploy.
//
//   node scripts/fold-campaign-site-discovery.mjs
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "db/raw-ingest-discovered-2026-11.json");
const FTM = path.join(root, "ftm-data.js");
const tag = "fold-campaign-site-discovery";
const writeAtomic = (file, text) => { const tmp = `${file}.tmp-${process.pid}`; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); };

try {
  const RUN = await import(pathToFileURL(path.join(root, "netlify/lib/campaign-site-discovery-run.mjs")).href);
  const { getStore } = await import("@netlify/blobs");
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID;
  const token = process.env.NETLIFY_AUTH_TOKEN || process.env.NETLIFY_API_TOKEN;
  let results = null;
  try { results = await getStore({ name: RUN.RESULTS_STORE, consistency: "strong" }).get(RUN.RESULTS_KEY, { type: "json" }); }
  catch (e) {
    if (!siteID || !token) throw e;
    results = await getStore({ name: RUN.RESULTS_STORE, siteID, token, consistency: "strong" }).get(RUN.RESULTS_KEY, { type: "json" });
  }
  if (!results) console.log(`${tag}: no scheduled results yet — files left as committed`);
  else {
    const committed = JSON.parse(fs.readFileSync(OUT, "utf8"));
    const f = RUN.foldResults(committed, results);
    if (f.added || f.replaced) {
      const out = { ...f.doc, summary: { ...(committed.summary || {}), ...RUN.totalsOf(f.doc.politicians) },
        scheduled_fold: { at: new Date().toISOString(), added: f.added, replaced: f.replaced, results_updated_at: results.updated_at || null } };
      writeAtomic(OUT, JSON.stringify(out, null, 1) + "\n");
    }
    const ftm = fs.readFileSync(FTM, "utf8");
    const m = RUN.foldFecMoney(ftm, results.fec_summary);
    if (m.src !== ftm) writeAtomic(FTM, m.src);
    console.log(`${tag}: ${f.added} person(s) added, ${f.replaced} replaced in ${path.relative(root, OUT)}; ${m.attached.length} FEC money row(s) attached in ftm-data.js (results updated ${results.updated_at || "?"})`);
  }
} catch (e) {
  console.log(`${tag}: skipped, files left as committed — ${String(e?.message || e).slice(0, 200)}`);
}
