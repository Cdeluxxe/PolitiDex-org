#!/usr/bin/env node
// pipeline-two-calibration.mjs — how the Pipeline Two gates score against the
// locked ground truth, as precision on direction (support, oppose, mixed).
//
// Set: the 27 locked oppose / mixed records for Boebert, Owens, Cole,
// Thompson, Lee and Trump (db/stance-ground-truth-six-oppose-mixed-2026-11.json,
// commit f3d057bc2), read through netlify/lib/locked-ground-truth.mjs.
//
// Each record becomes one candidate card per source: the source excerpt is the
// quote, and the direction is the existing stance scorer's read of that
// excerpt (scoreRawRecord, the same read as the re-score reports). The card
// runs through evaluateCard() with the excerpt as the source text. Two runs:
//   · gate off — the ground-truth check is disabled, so precision is what the
//     other gates and the confidence threshold alone would publish;
//   · gate on  — the shipped pipeline, where a contradiction goes to review.
// Also: each record's locked direction fed as the card direction must pass
// the ground-truth check, and every other direction must be routed to review.
//
//   node scripts/pipeline-two-calibration.mjs [--json]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as S from "../netlify/lib/stance-score-core.mjs";
import { GROUND_TRUTH_FILES, recordsOf, isLocked, LOCKED_GROUND_TRUTH_INDEX } from "../netlify/lib/locked-ground-truth.mjs";
import { evaluateCard, directionPrecision } from "../netlify/lib/pipeline-two-gates.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const idx = read("db/share-index.json");
const issueKeys = new Set(read("db/issue-keys.json").keys);
const curatedPairs = new Set(read("netlify/lib/pipeline-two-curated-pairs.json"));
const SIX = "stance-ground-truth-six-oppose-mixed-2026-11.json";

const cleanExcerpt = (e) => String(e || "").split(/\s*\.\.\.\s*/).map((f) => f.trim().replace(/^["“]|["”]$/g, "")).filter(Boolean).join(" ... ");
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const toBody = (excerpt) => String(excerpt).split(/\s*\.\.\.\s*/).map((f) => f.trim()).filter(Boolean)
  .map((f) => `<p>${esc(f.replace(/^["“]|["”]$/g, "").replace(/,$/, "."))}</p>`).join("\n");

export function calibration({ file = SIX, set = null } = {}) {
  const recs = (set || recordsOf(GROUND_TRUTH_FILES[file]).filter(isLocked));
  // Calibration isolates the gates that bear on direction: the summary title is
  // the issue label (ground-truth records carry no drip title), and dedupe
  // against curated cards is off, since these locked pairs are curated by design.
  const base = { people: idx.people, personAliases: idx.personAliases, issueKeys, issueLabels: idx.issues, curatedPairs: new Set(), sourceIsHtml: false };
  const runs = { gateOff: [], gateOn: [] };
  const detail = [];
  for (const r of recs) {
    for (const s of r.sources || []) {
      const scored = S.scoreRawRecord({ url: s.link, fetched_at: "2026-11-26T00:00:00.000Z", source_type: s.type, politician_id: r.politician_id, topic: r.topic, body: toBody(s.excerpt) }, r.topic);
      const quote = cleanExcerpt(s.excerpt);
      const card = { personId: r.politician_id, issueKey: r.topic, polarity: scored.position, title: String(idx.issues[r.topic] || r.topic).replace(/^[^\p{L}\p{N}]+/u, ""), quote, url: s.link, sourceType: s.type, speakerCheck: "ground truth source" };
      const off = evaluateCard(card, { ...base, sourceText: quote, groundTruth: new Map(), batchSeen: new Map() });
      const on = evaluateCard(card, { ...base, sourceText: quote, batchSeen: new Map() });
      runs.gateOff.push({ locked: r.position, predicted: scored.position, decision: off.decision });
      runs.gateOn.push({ locked: r.position, predicted: scored.position, decision: on.decision, reasons: on.reasons });
      detail.push({ pid: r.politician_id, key: r.topic, locked: r.position, scorer: scored.position, gateOff: off.decision, gateOn: on.decision, reasons: on.reasons });
    }
  }
  // The contradiction check itself: locked direction passes, the others route.
  let agree = 0, agreeOk = 0, contra = 0, contraRouted = 0;
  for (const r of recs) {
    const s = (r.sources || [])[0];
    if (!s) continue;
    const quote = cleanExcerpt(s.excerpt);
    for (const d of ["support", "oppose", "mixed"]) {
      const res = evaluateCard({ personId: r.politician_id, issueKey: r.topic, polarity: d, title: String(idx.issues[r.topic] || r.topic).replace(/^[^\p{L}\p{N}]+/u, ""), quote, url: s.link, sourceType: s.type, speakerCheck: "x" }, { ...base, sourceText: quote, batchSeen: new Map() });
      const routed = res.decision === "review" && res.reasons.some((x) => /locked ground-truth/.test(x));
      if (d === r.position) { agree++; if (!routed) agreeOk++; }
      else { contra++; if (routed) contraRouted++; }
    }
  }
  return {
    set: file,
    records: recs.length,
    candidates: runs.gateOn.length,
    scorerAbstains: runs.gateOn.filter((x) => !["support", "oppose", "mixed"].includes(x.predicted)).length,
    gateOff: directionPrecision(runs.gateOff),
    gateOn: directionPrecision(runs.gateOn),
    contradictionCheck: { agreeingDirectionPasses: `${agreeOk}/${agree}`, contradictingDirectionRouted: `${contraRouted}/${contra}` },
    detail,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = calibration();
  if (process.argv.includes("--json")) console.log(JSON.stringify(out, null, 2));
  else {
    const { detail, ...rest } = out;
    console.log(JSON.stringify(rest, null, 2));
    for (const d of detail) console.log(`${d.pid}|${d.key} locked ${d.locked} scorer ${d.scorer} off ${d.gateOff} on ${d.gateOn} ${d.reasons.join("; ").slice(0, 140)}`);
  }
}
