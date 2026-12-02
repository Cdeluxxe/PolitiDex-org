#!/usr/bin/env node
// report-stance-coverage.mjs — READ-ONLY coverage-ceiling report for the
// admin "Roster with a stance" metric (netlify/lib/system-summary.mjs
// pct_with_stance = roster pids with ≥1 active pdx_stated_positions row ÷ raw-ingest ROSTER).
// Nothing is fetched or written. Uses only committed repo data:
//   · ROSTER + RESOLUTION from netlify/lib/raw-ingest-core.mjs (the denominator)
//   · curated cards (window.ISSUE_STANCE_DATA) via stance-check.mjs loadCuratedStances
//   · offices from db/share-index.json
// Optional: --stances FILE  JSON array of politician ids (or [{politician_id}])
//   holding an active pipeline row, e.g. exported with
//   SELECT DISTINCT politician_id FROM pdx_stated_positions WHERE status='active';
// Flags: --json (machine output).
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function officeCategory(o = "") {
  if (/candidate|nominee|challenger/i.test(o)) return /State|County|City|Mayor|Council|Local|School/i.test(o) ? "candidate_state_local" : "candidate_federal_or_gov";
  if (/State (House|Senate|Assembly|Representative|Senator|Delegate)|Assembly ?member|House of Delegates|Legislat/i.test(o)) return "state_legislator";
  if (/^Former/i.test(o)) return "former";
  if (/U\.S\. (Rep|Sen)|Delegate|Resident Commissioner|House|Senate/i.test(o)) return "congress";
  if (/Governor|Attorney General|Secretary of State|Treasurer|Comptroller|Lieutenant/i.test(o)) return "statewide_exec";
  if (/Mayor|Council|County|Commission|Sheriff|Clerk|School Board|Board of/i.test(o)) return "local";
  return "other";
}

export function unresolvedBucket(why = "") {
  let m;
  if ((m = why.match(/no (\w\w) legislature directory/))) return { bucket: "no_legislature_directory", state: m[1] };
  if ((m = why.match(/no (\w\w) (house|senate) member named/))) return { bucket: "chamber_not_in_directory", state: m[1] };
  if (/member-page pattern/.test(why)) return { bucket: "no_member_page_pattern" };
  if (/shares the name|another politician's surname|is on .*'s row/.test(why)) return { bucket: "name_collision" };
  if (/^not on the site roster/.test(why)) return { bucket: "not_on_site_roster" };
  if (/^no sitting federal office on the site roster$/.test(why)) return { bucket: "no_resolver_step_applies" };
  return { bucket: "other" };
}

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null);
const inc = (o, k, by = 1) => { o[k] = (o[k] || 0) + by; };

/** Pure. roster rows, curated pid set, offices map, unresolved [{politician_id, why}], optional pipeline pid set. */
export function coverageReport({ roster, curated = new Set(), offices = {}, unresolved = [], pipeline = null }) {
  const ids = [...new Set(roster.map((r) => r.politician_id))];
  const plannable = new Set(roster.filter((r) => (r.sources || []).length || r.official).map((r) => r.politician_id));
  const byCat = {};
  for (const r of roster) {
    const c = officeCategory(offices[r.politician_id]?.o);
    const row = byCat[c] || (byCat[c] = { total: 0, plannable: 0, sourceless: 0, curated: 0, sourceless_not_curated: 0, ...(pipeline ? { pipeline: 0 } : {}) });
    const p = r.politician_id;
    row.total++;
    if (plannable.has(p)) row.plannable++; else { row.sourceless++; if (!curated.has(p)) row.sourceless_not_curated++; }
    if (curated.has(p)) row.curated++;
    if (pipeline && pipeline.has(p)) row.pipeline++;
  }
  const buckets = {}, noDirByState = {};
  for (const u of unresolved) { const b = unresolvedBucket(u.why); inc(buckets, b.bucket); if (b.bucket === "no_legislature_directory") inc(noDirByState, b.state); }
  const curatedOn = ids.filter((p) => curated.has(p));
  const curatedSourceless = curatedOn.filter((p) => !plannable.has(p)).length;
  const out = {
    denominator: ids.length,
    plannable: plannable.size, pct_plannable_ceiling: pct(plannable.size, ids.length),
    sourceless: ids.length - plannable.size,
    curated_on_roster: curatedOn.length, pct_curated: pct(curatedOn.length, ids.length),
    curated_sourceless: curatedSourceless,
    by_office: byCat,
    unresolved_buckets: buckets,
    no_directory_by_state: Object.fromEntries(Object.entries(noDirByState).sort((a, b) => b[1] - a[1])),
  };
  if (pipeline) {
    const pOn = ids.filter((p) => pipeline.has(p));
    const union = ids.filter((p) => pipeline.has(p) || curated.has(p));
    out.pipeline = {
      with_stance: pOn.length, pct_with_stance: pct(pOn.length, ids.length),
      plannable_without_stance: [...plannable].filter((p) => !pipeline.has(p)).length,
      curated_or_pipeline: union.length, pct_curated_or_pipeline: pct(union.length, ids.length),
    };
  }
  return out;
}

async function main(argv) {
  const C = await import(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href);
  const { loadCuratedStances } = await import(pathToFileURL(path.join(root, "netlify/lib/stance-check.mjs")).href);
  const data = loadCuratedStances({ root });
  const curated = new Set(Object.keys(data).filter((k) => Array.isArray(data[k]) && data[k].length));
  const offices = JSON.parse(readFileSync(path.join(root, "db/share-index.json"), "utf8")).people || {};
  const i = argv.indexOf("--stances");
  let pipeline = null;
  if (i >= 0) pipeline = new Set(JSON.parse(readFileSync(argv[i + 1], "utf8")).map((x) => (typeof x === "string" ? x : x.politician_id)));
  const rep = coverageReport({ roster: C.ROSTER, curated, offices, unresolved: C.RESOLUTION?.unresolved || [], pipeline });
  if (argv.includes("--json")) { console.log(JSON.stringify(rep, null, 2)); return; }
  console.log(`roster (denominator): ${rep.denominator}`);
  console.log(`plannable (≥1 source or official pattern): ${rep.plannable} (${rep.pct_plannable_ceiling}%) — pipeline ceiling with today's sources`);
  console.log(`sourceless (never planned): ${rep.sourceless}`);
  console.log(`curated cards on roster: ${rep.curated_on_roster} (${rep.pct_curated}%), ${rep.curated_sourceless} of them sourceless (not counted by the metric)`);
  if (rep.pipeline) console.log(`pipeline: ${rep.pipeline.with_stance} (${rep.pipeline.pct_with_stance}%) · plannable without a stance ${rep.pipeline.plannable_without_stance} · curated ∪ pipeline ${rep.pipeline.curated_or_pipeline} (${rep.pipeline.pct_curated_or_pipeline}%)`);
  console.table(rep.by_office);
  console.log("unresolved (sourceless) reasons:", rep.unresolved_buckets);
  console.log("no legislature directory, by state:", rep.no_directory_by_state);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
