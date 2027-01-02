#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-compass-source-labels.mjs — full source names for Compass direct answers
// ─────────────────────────────────────────────────────────────────────────────
// db/share-stances.json is built for share cards, so it caps each source label
// at 40 characters ("The American Presidency Project — 2024…"). Compass answers
// stance questions in chat and should name the whole source. This writes
// netlify/lib/compass-source-labels.json: "<pid>|<issueKey>" → the full source
// label from the same stance bundles, in the same person order, that
// scripts/gen-share-index.mjs reads, for every share entry whose label was cut.
//
//   node scripts/gen-compass-source-labels.mjs          write the file
//   node scripts/gen-compass-source-labels.mjs --check  exit 1 if it is stale
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { STANCE_FILES } from "./stance-bundle-files.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "netlify/lib/compass-source-labels.json");
const check = process.argv.includes("--check");

const w = {};
w.window = w;
const ctx = vm.createContext(w);
for (const f of STANCE_FILES) vm.runInContext(readFileSync(join(ROOT, f), "utf8"), ctx, { filename: f });
const DATA = w.ISSUE_STANCE_DATA || {};

const helpers = readFileSync(join(ROOT, "stance-helpers.js"), "utf8");
const aStart = helpers.indexOf("{", helpers.indexOf("var STANCE_ALIASES"));
let depth = 0, aEnd = aStart;
for (let i = aStart; i < helpers.length; i++) {
  if (helpers[i] === "{") depth++;
  else if (helpers[i] === "}" && --depth === 0) { aEnd = i + 1; break; }
}
const ALIASES = vm.runInNewContext("(" + helpers.slice(aStart, aEnd) + ")");

const shareIndex = JSON.parse(readFileSync(join(ROOT, "db/share-index.json"), "utf8"));
const roster = shareIndex.people || {};
const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
function resolveList(id) {
  if (id && DATA[id]) return DATA[id];
  if (id && ALIASES[id] && DATA[ALIASES[id]]) return DATA[ALIASES[id]];
  const p = roster[id];
  const nameSlug = p && p.name && id !== "stephen_miller_ut" ? slug(p.name) : "";
  if (nameSlug && DATA[nameSlug]) return DATA[nameSlug];
  if (nameSlug && ALIASES[nameSlug] && DATA[ALIASES[nameSlug]]) return DATA[ALIASES[nameSlug]];
  return null;
}

const share = JSON.parse(readFileSync(join(ROOT, "db/share-stances.json"), "utf8")).stances;
const labels = {};
let cut = 0, missing = 0;
for (const key of Object.keys(share).sort()) {
  const s = share[key] && share[key].s;
  if (!s || !s.endsWith("…")) continue;
  cut++;
  const bar = key.indexOf("|");
  const pid = key.slice(0, bar), ik = key.slice(bar + 1);
  const list = resolveList(pid) || [];
  // gen-share-index keeps the first stance on an issue, as the app does.
  const card = list.find((c) => c && c.issueKey === ik);
  const full = card && card.source && card.source.label ? String(card.source.label).replace(/\s+/g, " ").trim() : "";
  const stem = s.slice(0, -1).replace(/[\s,;:.\-—]+$/, "");
  const head = stem.slice(0, Math.min(stem.length, 20));
  if (full && full.startsWith(head)) { labels[key] = full; continue; }
  // A few roster ids reach their cards through the share index person aliases.
  // Accept a card on the same issue only when every candidate full label that
  // begins with the cut label is the same text.
  const cands = new Set();
  for (const l of Object.values(DATA)) for (const c of l || []) {
    const lab = c && c.issueKey === ik && c.source && c.source.label ? String(c.source.label).replace(/\s+/g, " ").trim() : "";
    if (lab && lab.startsWith(head)) cands.add(lab);
  }
  if (cands.size === 1) { labels[key] = [...cands][0]; continue; }
  missing++;
}
const out = JSON.stringify({
  _generatedBy: "scripts/gen-compass-source-labels.mjs",
  _note: "Full source label for each db/share-stances.json entry whose source label was cut at 40 characters.",
  labels,
}, null, 0) + "\n";
if (check) {
  const cur = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  if (cur !== out) { console.error("compass-source-labels.json is stale"); process.exit(1); }
  console.log("compass-source-labels.json is current (" + Object.keys(labels).length + " labels)");
} else {
  writeFileSync(OUT, out);
  console.log("wrote " + Object.keys(labels).length + " full labels of " + cut + " cut (" + missing + " not matched), " + out.length + " bytes");
}
