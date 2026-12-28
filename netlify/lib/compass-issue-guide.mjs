// compass-issue-guide.mjs — lets Compass explain any canonical issue.
// db/issue-guide.json is generated from issue-scope.js (the locked scope and
// polarity sentences) and the issue tree snapshot, so Compass reads the same
// definitions, directions and families the Issue Guide on /stances shows.
import GUIDE from "../../db/issue-guide.json" with { type: "json" };

const ISSUES = (GUIDE && GUIDE.issues) || {};

function norm(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function stripEmoji(s) {
  return String(s || "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
}

export function matchIssueGuideKeys(text, limit = 3) {
  const raw = String(text || "");
  const t = " " + norm(raw) + " ";
  const hits = [];
  for (const [key, e] of Object.entries(ISSUES)) {
    let score = 0;
    if (new RegExp("\\b" + key + "\\b", "i").test(raw)) score = 100;
    const lab = norm(stripEmoji(e.label));
    if (!score && lab.length >= 4 && t.includes(" " + lab + " ")) score = 50 + lab.length;
    const words = norm(key.replace(/_/g, " "));
    if (!score && words.length >= 6 && t.includes(" " + words + " ")) score = 40 + words.length;
    if (score) hits.push([score, key]);
  }
  return hits.sort((a, b) => b[0] - a[0]).slice(0, limit).map((h) => h[1]);
}

export function issueGuidePromptBlock(text) {
  const keys = matchIssueGuideKeys(text);
  if (!keys.length) return "";
  const lines = [
    "",
    "POLITIDEX ISSUE GUIDE (canonical definitions — use these, do not invent a different meaning):",
  ];
  for (const key of keys) {
    const e = ISSUES[key];
    lines.push(`- ${key}: ${stripEmoji(e.label)}. Core topic family: ${stripEmoji(e.core)}${e.parent && e.parent !== key ? "; branches off " + e.parent : ""}.`);
    if (e.inn) lines.push(`  What it covers: ${e.inn}`);
    else if (e.def) lines.push(`  What it means: ${e.def}`);
    if (e.out) lines.push(`  What it does not cover: ${e.out}`);
    if (e.nopole) lines.push("  This key has no for-or-against direction; it names a blend or a subject.");
    else if (e.pole) lines.push(`  Directions: ${e.pole}`);
    else lines.push(`  Directions: the label "${stripEmoji(e.label)}" is the direction. Supporting / advancing it moves toward that label; opposing it moves away.`);
    lines.push(`  Issue file: /i/${key}`);
  }
  lines.push("Explain the issue in plain English, lay out both sides fairly, and offer to help the visitor set their own stance on /stances or /align, or compare politicians on it. Never save a stance for them.");
  return lines.join("\n");
}
