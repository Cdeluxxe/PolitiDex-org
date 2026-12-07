#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// regen-bill-derived.mjs — rebuild every file derived from the bill data
// ─────────────────────────────────────────────────────────────────────────────
// REQUIRED after a tagger batch (db/vr-ingest-runbook.md, "After every batch"),
// and run by .github/workflows/generator-freshness.yml before its full check.
// A batch adds bills and sides; the files below are generated from those and
// go stale unless they are rebuilt in the same PR:
//
//   bill-docs.json, bill-official.json, bill-search-index.js   gen-bill-docs
//   bill-pages.js (the in-site bill door), person-bills.json   gen-bill-pages
//   the formal index, same-text and reader-rationale tables    gen-formal-index …
//   person-directional-keys.json                               gen-person-directional-keys
//   share-index / share-stances, stance-person-names           gen-share-index …
//   person-committees.json, cosponsorships.json                gen-committees / gen-cosponsorships (derive only)
//   congress-changes.json (the /changes feed's bill lanes)     gen-congress-changes
//   sitemap.xml                                                gen-sitemap (last)
//
// It runs exactly those generators through scripts/check-generators.mjs --fix
// (same commands, same order as scripts/generators.mjs), then checks them again
// and exits non-zero if any is still stale. Offline: no network, no key, no
// database, no Blobs. Roster, raw-ingest and AIPAC builders are left to the
// daily freshness job; a batch does not change their inputs.
//
//   node scripts/regen-bill-derived.mjs            rebuild, then verify
//   node scripts/regen-bill-derived.mjs --check    verify only (exit 1 when stale)
// ─────────────────────────────────────────────────────────────────────────────
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export const BILL_DERIVED = [
  "gen-bill-docs.mjs",
  "gen-bill-pages.mjs",
  "gen-formal-index.mjs",
  "gen-same-text.mjs",
  "gen-reader-rationale.mjs",
  "gen-person-directional-keys.mjs",
  "gen-share-index.mjs",
  "gen-stance-person-names.mjs",
  "gen-spotlight-index.mjs",
  "gen-committees.mjs",
  "gen-cosponsorships.mjs",
  "gen-congress-changes.mjs",
  "gen-sitemap.mjs",
];

function check(extra) {
  const r = spawnSync(process.execPath, [join(ROOT, "scripts/check-generators.mjs"), "--only", BILL_DERIVED.join(","), ...extra], { cwd: ROOT, stdio: "inherit" });
  return r.status ?? 2;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.includes("--check");
  if (!only) {
    const fixed = check(["--fix"]);
    if (fixed !== 0) { console.error("regen-bill-derived: a generator errored or did not converge"); process.exit(2); }
  }
  const status = check([]);
  console.log(status === 0 ? "regen-bill-derived: every bill-derived file is current" : "regen-bill-derived: still stale — see above");
  process.exit(status);
}
