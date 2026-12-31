#!/usr/bin/env node
// Regenerates the bundled curated stance reference used by Pipeline Two:
// direction for every curated pair, plus the snapshot needed to record conflicts.
// Run from the repository root: node scripts/build-pipeline-two-curated.mjs
import fs from "node:fs";
import { pathToFileURL } from "node:url";

export function buildCurated(root = process.cwd()) {
  const pairs = JSON.parse(fs.readFileSync(root + "/netlify/lib/pipeline-two-curated-pairs.json", "utf8"));
  const known = new Set(pairs);
  const byPair = new Map();
  const add = (k, v) => {
    if (!known.has(k)) return;
    if (!byPair.has(k)) byPair.set(k, []);
    const list = byPair.get(k);
    if (!list.some((x) => JSON.stringify(x) === JSON.stringify(v))) list.push(v);
  };
  for (const f of ["politician-stances.js", "politician-stances-core.js", "politician-stances-ext.js"]) {
    const win = { ISSUE_STANCE_DATA: {} };
    const d = new Function("window", fs.readFileSync(root + "/" + f, "utf8") + "\nreturn window.ISSUE_STANCE_DATA;")(win);
    for (const [pid, arr] of Object.entries(d)) for (const c of arr || []) {
      if (!c?.issueKey) continue;
      const s = c.source && typeof c.source === "object" ? c.source : { url: typeof c.source === "string" ? c.source : null };
      const first = Array.isArray(c.sources) ? c.sources.find((x) => x && typeof x === "object") : null;
      const url = s.url || s.link || first?.url || first?.link || null;
      const matching = (Array.isArray(c.sources) ? c.sources : []).find((x) => x && typeof x === "object" && (x.url || x.link) === url) || first;
      add(pid + "|" + c.issueKey, {
        stance: String(c.issueStance || c.pos || "unknown").toLowerCase(),
        quote: String(matching?.excerpt || c.text || ""),
        sourceUrl: url,
        sourceLabel: s.label || matching?.label || null,
        date: s.date || matching?.date || c.date || null,
      });
    }
  }
  const ss = JSON.parse(fs.readFileSync(root + "/db/share-stances.json", "utf8"));
  for (const p of pairs) if (!byPair.has(p) && ss.stances[p]) {
    add(p, { stance: ss.stances[p].w || "unknown", quote: ss.stances[p].t || "", sourceUrl: null, sourceLabel: null, date: null });
  }
  const codes = { support: "s", oppose: "o", mixed: "m" };
  const directions = pairs.map((p) => {
    const set = new Set((byPair.get(p) || []).map((x) => x.stance));
    return set.size === 1 ? codes[[...set][0]] || "?" : "?";
  }).join("");

  // Every curated card, not only conflicting directions: a later live change
  // cannot affect this, but any disagreeing incoming card needs the original.
  // Store compact tuples aligned with pipeline-two-curated-pairs.json.
  const evidence = pairs.map((p) => (byPair.get(p) || []).map((x) => [x.stance, x.quote, x.sourceUrl, x.sourceLabel, x.date]));
  return { directions, evidence };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.cwd();
  const data = buildCurated(root);
  // --only pid|issueKey refreshes one pair's evidence and leaves the rest as stored.
  const only = process.argv.indexOf("--only");
  if (only > 0) {
    const pair = process.argv[only + 1];
    const i = JSON.parse(fs.readFileSync(root + "/netlify/lib/pipeline-two-curated-pairs.json", "utf8")).indexOf(pair);
    if (i < 0) throw new Error("unknown pair " + pair);
    const file = root + "/netlify/lib/pipeline-two-curated-evidence.json";
    const stored = JSON.parse(fs.readFileSync(file, "utf8"));
    stored[i] = data.evidence[i];
    fs.writeFileSync(file, JSON.stringify(stored) + String.fromCharCode(10));
    console.log("refreshed", pair, JSON.stringify(stored[i]));
    process.exit(0);
  }
  fs.writeFileSync(root + "/netlify/lib/pipeline-two-curated-directions.json", JSON.stringify({ directions: data.directions }) + String.fromCharCode(10));
  // Intake only: the existing card's words and source, stored when a conflict is recorded.
  fs.writeFileSync(root + "/netlify/lib/pipeline-two-curated-evidence.json", JSON.stringify(data.evidence) + String.fromCharCode(10));
  console.log("curated pairs:", data.directions.length);
}
