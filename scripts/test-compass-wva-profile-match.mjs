#!/usr/bin/env node
// Compass must quote the same default-lens Word vs Action figure the profile prints.
// db/compass-wva-live-snapshot.json is the live-profile engine read
// (stated positions + member record). db/compass-wva-scores.json is what Compass quotes.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lookupPoliticianWvaSummary, wvaLensLabel } from "../netlify/lib/compass-site-knowledge.mjs";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scores = JSON.parse(fs.readFileSync(path.join(ROOT, "db/compass-wva-scores.json"), "utf8"));
const live = JSON.parse(fs.readFileSync(path.join(ROOT, "db/compass-wva-live-snapshot.json"), "utf8"));

let passed = 0;
let failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  PASS " + name); }
  else { failed++; console.log("  FAIL " + name + (detail ? " — " + detail : "")); }
}

const spot = [
  ["trump", "president"],
  ["cox", "governor"],
  ["gavin_newsom", "governor"],
  ["ron_desantis", "governor"],
  ["lee", "senator"],
  ["massie", "representative"],
  ["chip_roy", "representative"],
  ["aoc", "representative"],
  ["candice_pierucci", "state legislator"],
  ["cassidy", "senator"],
];

console.log("Default lens matches the live profile snapshot");
for (const [pid, branch] of spot) {
  const quoted = scores.people[pid];
  const profile = live.people[pid];
  const def = profile && profile.def;
  const a = quoted && quoted.lenses && quoted.def ? quoted.lenses[quoted.def] : null;
  const b = profile && profile.lenses && def ? profile.lenses[def] : null;
  check(
    branch + " " + pid + " default lens " + (def || "?"),
    !!(a && b && quoted.def === def && a[0] === b[0] && a[1] === b[1]),
    JSON.stringify({ quotedDef: quoted && quoted.def, quoted: a, profile: b })
  );
}

const cox = scores.people.cox;
check("Cox default Signed lens is 88% across 44 scored stance checks, not the old offline 95% / 35",
  cox && cox.def === "bundled" && cox.lenses.bundled[0] === 88 && cox.lenses.bundled[1] === 44,
  JSON.stringify(cox && cox.lenses));
check("Cox Ordered lens is named and stored", cox && cox.lenses.gov_ordered && cox.lenses.gov_ordered[0] === 100);
check("Cox Board-approved lens is named and stored", cox && cox.lenses.gov_board && cox.lenses.gov_board[0] === 96);
check("governor lens labels name Ordered and Board-approved",
  wvaLensLabel("gov_ordered", true, true) === "Ordered" && wvaLensLabel("gov_board", true, true) === "Board-approved" && wvaLensLabel("bundled", true, true) === "Bills Signed or Vetoed");

const summary = await lookupPoliticianWvaSummary("cox");
check("Compass summary quotes Cox 88% on Bills Signed or Vetoed",
  summary.overallScore === 88 && summary.testedCount === 44 && summary.defaultLensLabel === "Bills Signed or Vetoed",
  JSON.stringify({ score: summary.overallScore, tested: summary.testedCount, lens: summary.defaultLensLabel }));

const answer = await handleAgentRequest(
  { mode: "turn", message: "What is Spencer Cox's Word vs Action score?" },
  { frictionLogging: false, callThinkingModel: async (opts) => JSON.stringify({ reply: String(opts.systemPrompt || ""), actions: [], stage_directions: {} }) }
);
const text = String(answer.reply || "");
check("Cox score answer includes 88% and does not quote the stale 95%",
  text.includes("88%") && !/\b95%\b/.test(text.split("Board")[0] || text),
  text.replace(/\s+/g, " ").slice(0, 400));

console.log("Stance page route");
const toml = fs.readFileSync(path.join(ROOT, "netlify.toml"), "utf8");
check("/my-stances is mapped to my-stances.html", /from = "\/my-stances"[\s\S]{0,80}to = "\/my-stances.html"/.test(toml));
check("my-stances.html exists", fs.existsSync(path.join(ROOT, "my-stances.html")));
const nav = fs.readFileSync(path.join(ROOT, "netlify/lib/compass-page-nav.mjs"), "utf8");
check("Compass stance navigation points at /my-stances", nav.includes('route: "/my-stances"'));

console.log("\nCompass profile-match: " + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
