// vr-frozen-issue-weights.mjs — legacy weight / is_primary values for HISTORICAL generators only.
//
// db/vr-issue-seed.json no longer carries weight or isPrimary (no weights, ever).
// The historical migration generators read that seed and reproduce migrations that
// were already applied, and those applied files contain the old weight and
// is_primary values. To keep a re-run from producing a diff against an applied
// migration, those generators refill the legacy values from
// scripts/vr-frozen-issue-weights.json, in memory only, before they emit.
//
// A seed row with no frozen entry is left without weight / isPrimary, exactly as a
// row that never had them on main. Nothing here is read by scoring.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let TABLE = null;
function table() {
  if (TABLE) return TABLE;
  TABLE = new Map();
  const doc = JSON.parse(readFileSync(join(ROOT, "scripts", "vr-frozen-issue-weights.json"), "utf8"));
  for (const [congress, chamber, number, issueKey, sm, weight, isPrimary] of doc.rows) {
    TABLE.set([congress, chamber, number, issueKey, sm || "yea_supports"].join("|"), { weight, isPrimary });
  }
  return TABLE;
}

export function withFrozenIssueWeights(seed) {
  const t = table();
  const measures = Array.isArray(seed) ? seed : (seed && seed.measures) || [];
  for (const m of measures) {
    for (const i of m.issues || []) {
      const hit = t.get([m.congress, m.chamber, m.number, i.issueKey, i.supportMeaning || "yea_supports"].join("|"));
      if (!hit) continue;
      if (i.weight === undefined && hit.weight !== undefined && hit.weight !== null) i.weight = hit.weight;
      if (i.isPrimary === undefined && hit.isPrimary !== undefined && hit.isPrimary !== null) i.isPrimary = hit.isPrimary;
    }
  }
  return seed;
}
