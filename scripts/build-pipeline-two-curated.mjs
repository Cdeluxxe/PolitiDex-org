#!/usr/bin/env node
// Regenerates the bundled curated stance reference used by Pipeline Two:
// every curated person|issue pair, its direction, and the snapshot needed to
// record conflicts.
//   node scripts/build-pipeline-two-curated.mjs           rewrite the index
//   node scripts/build-pipeline-two-curated.mjs --check   exit 1 when stale
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { STANCE_FILES } from "./stance-bundle-files.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILES = {
  pairs: "netlify/lib/pipeline-two-curated-pairs.json",
  directions: "netlify/lib/pipeline-two-curated-directions.json",
  evidence: "netlify/lib/pipeline-two-curated-evidence.json",
};
const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

function evidenceOf(c) {
  const s = c.source && typeof c.source === "object" ? c.source : { url: typeof c.source === "string" ? c.source : null };
  const first = Array.isArray(c.sources) ? c.sources.find((x) => x && typeof x === "object") : null;
  const url = s.url || s.link || first?.url || first?.link || null;
  const matching = (Array.isArray(c.sources) ? c.sources : []).find((x) => x && typeof x === "object" && (x.url || x.link) === url) || first;
  return {
    stance: String(c.issueStance || c.pos || "unknown").toLowerCase(),
    quote: String(matching?.excerpt || c.text || ""),
    sourceUrl: url,
    sourceLabel: s.label || matching?.label || null,
    date: s.date || matching?.date || c.date || null,
  };
}

export function buildCurated(root = ROOT) {
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  const referenced = new Set(Array.from(
    read("index.html").matchAll(/<script[^>]+src="\/?((?:politician|state-senate)-stances[^"]*\.js)"/g),
    (m) => m[1],
  ));
  for (const f of referenced) {
    if (!STANCE_FILES.includes(f)) throw new Error("index.html loads a stance file missing from STANCE_FILES: " + f);
  }

  const data = Object.create(null);
  for (const f of STANCE_FILES) {
    const win = { ISSUE_STANCE_DATA: {} };
    const d = new Function("window", read(f) + "\nreturn window.ISSUE_STANCE_DATA;")(win);
    for (const [pid, arr] of Object.entries(d)) (data[pid] ||= []).push(...(arr || []));
  }

  const byPair = new Map();
  for (const [pid, arr] of Object.entries(data)) for (const c of arr) {
    if (!c?.issueKey) continue;
    const k = pid + "|" + c.issueKey;
    if (!byPair.has(k)) byPair.set(k, []);
    const list = byPair.get(k);
    const v = evidenceOf(c);
    if (!list.some((x) => JSON.stringify(x) === JSON.stringify(v))) list.push(v);
  }
  if (!byPair.size) throw new Error("no curated stance cards found; refusing to write an empty index");

  // Also index the roster ids under which the profile resolves the same cards.
  // Same precedence as _resolveStanceList in stance-helpers.js.
  const aliasMatch = /var\s+STANCE_ALIASES\s*=\s*(\{[\s\S]*?\n\s*\});?/.exec(read("stance-helpers.js"));
  if (!aliasMatch) throw new Error("STANCE_ALIASES not found in stance-helpers.js");
  const aliases = vm.runInNewContext("(" + aliasMatch[1] + ")");
  const roster = vm.runInNewContext(read("cmp-data.js") + "\n;window.CMP_DATA;", { window: {} }) || {};
  for (const id of Object.keys(roster).sort()) {
    const p = roster[id];
    const name = p && p.name ? slug(p.name) : "";
    const list = data[id]
      || (aliases[id] && data[aliases[id]])
      || (name && data[name])
      || (name && aliases[name] && data[aliases[name]]);
    if (!Array.isArray(list)) continue;
    for (const c of list) {
      if (!c?.issueKey) continue;
      const k = id + "|" + c.issueKey;
      if (!byPair.has(k)) byPair.set(k, [evidenceOf(c)]);
    }
  }

  const pairs = [...byPair.keys()].sort();
  const codes = { support: "s", oppose: "o", mixed: "m" };
  const directions = pairs.map((p) => {
    const set = new Set(byPair.get(p).map((x) => x.stance));
    return set.size === 1 ? codes[[...set][0]] || "?" : "?";
  }).join("");

  // Every curated card, including agreeing ones, so a later disagreement can
  // record the original. Compact tuples are aligned with the pair list.
  const evidence = pairs.map((p) => byPair.get(p).map((x) => [x.stance, x.quote, x.sourceUrl, x.sourceLabel, x.date]));
  return { pairs, directions, evidence };
}

function serialize(data) {
  return {
    pairs: JSON.stringify(data.pairs),
    directions: JSON.stringify({ directions: data.directions }) + "\n",
    evidence: JSON.stringify(data.evidence) + "\n",
  };
}

function stored(root) {
  const load = (f) => JSON.parse(fs.readFileSync(path.join(root, FILES[f]), "utf8"));
  return { pairs: load("pairs"), directions: load("directions").directions, evidence: load("evidence") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.cwd();
  let data = buildCurated(root);
  const args = process.argv.slice(2);

  if (args.includes("--check")) {
    const output = serialize(data);
    const stale = Object.keys(FILES).filter((k) => {
      const file = path.join(root, FILES[k]);
      return !fs.existsSync(file) || fs.readFileSync(file, "utf8") !== output[k];
    });
    if (stale.length) {
      console.error("stale curated index: " + stale.map((k) => FILES[k]).join(", ") + "; run node scripts/build-pipeline-two-curated.mjs");
      process.exit(1);
    }
    console.log("curated index current:", data.pairs.length);
    process.exit(0);
  }

  // --only pid|issueKey updates one pair, including a newly added or removed one,
  // while keeping the other three files aligned and other pairs as stored.
  const only = args.indexOf("--only");
  if (only >= 0) {
    const pair = args[only + 1];
    const old = stored(root);
    const oldIndex = old.pairs.indexOf(pair);
    const newIndex = data.pairs.indexOf(pair);
    if (!pair || (oldIndex < 0 && newIndex < 0)) throw new Error("unknown pair " + pair);
    const merged = new Map(old.pairs.map((p, i) => [p, { direction: old.directions[i], evidence: old.evidence[i] }]));
    if (newIndex < 0) merged.delete(pair);
    else merged.set(pair, { direction: data.directions[newIndex], evidence: data.evidence[newIndex] });
    const pairs = [...merged.keys()].sort();
    data = {
      pairs,
      directions: pairs.map((p) => merged.get(p).direction).join(""),
      evidence: pairs.map((p) => merged.get(p).evidence),
    };
    console.log("refreshed", pair);
  }

  for (const [k, content] of Object.entries(serialize(data))) fs.writeFileSync(path.join(root, FILES[k]), content);
  console.log("curated pairs:", data.pairs.length);
}
