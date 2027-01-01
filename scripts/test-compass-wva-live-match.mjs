#!/usr/bin/env node
// Fails when Compass and the live profile disagree on the default-lens Word vs Action figure.
// The profile figure is recomputed here from the same two inputs the profile loads:
//   GET /api/stated-positions?pid=<pid>
//   GET /api/voting-record/member/<pid>?pageSize=1000
// Compass is asked through handleAgentRequest with the request-time live loader.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "../netlify/lib/pdx-engine-sandbox.mjs";
import { createCompassWvaLoader, readProfileScore, LIVE_WVA_ENGINE_FILES } from "../netlify/lib/compass-wva-live.mjs";
import { handleAgentRequest } from "../netlify/lib/stance-guide-agent-core.mjs";
import { lookupPoliticianWvaSummary } from "../netlify/lib/compass-site-knowledge.mjs";
import { runWithCompassWva } from "../netlify/lib/compass-wva-store.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = process.env.PDX_ORIGIN || "https://deploy-preview-2042--politidex-org.netlify.app";

let passed = 0;
let failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  PASS " + name); }
  else { failed++; console.log("  FAIL " + name + (detail ? " — " + detail : "")); }
}

const spot = [
  ["trump", "What is Donald Trump's Word vs Action score?"],
  ["cox", "What is Spencer Cox's Word vs Action score?"],
  ["gavin_newsom", "What is Gavin Newsom's Word vs Action score?"],
  ["ron_desantis", "What is Ron DeSantis's Word vs Action score?"],
  ["lee", "What is Senator Mike Lee's Word vs Action score?"],
  ["massie", "What is Thomas Massie's Word vs Action score?"],
  ["chip_roy", "What is Chip Roy's Word vs Action score?"],
  ["aoc", "What is AOC's Word vs Action score?"],
  ["candice_pierucci", "What is Candice Pierucci's Word vs Action score?"],
  ["cassidy", "What is Bill Cassidy's Word vs Action score?"],
];

async function getJson(url) {
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(url + " " + res.status);
  return res.json();
}

function boot() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  for (const f of LIVE_WVA_ENGINE_FILES) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  }
  win.PROFILES = win.CMP_DATA;
  return win;
}

async function profileRow(pid) {
  const win = boot();
  win.location = { ...win.location, href: ORIGIN + "/p/" + pid, pathname: "/p/" + pid, origin: ORIGIN };
  win.URL = URL;
  win.URLSearchParams = URLSearchParams;
  const positions = await getJson(ORIGIN + "/api/stated-positions?pid=" + encodeURIComponent(pid));
  if (!positions || !positions.cards) throw new Error("stated positions unavailable for " + pid);
  win.PDXPipelineStances.ingest(positions);
  const vr = await getJson(ORIGIN + "/api/voting-record/member/" + encodeURIComponent(pid) + "?pageSize=1000");
  if (!vr || !Array.isArray(vr.items)) throw new Error("voting record unavailable for " + pid);
  win.PDXVotingRecord.noteMember(pid, vr.items);
  return readProfileScore(win, pid);
}

function scoreLine(prompt) {
  return String(prompt || "").split("\n").find((l) => l.includes("Word vs Action Score on the profile")) || "";
}

const load = createCompassWvaLoader({ origin: ORIGIN, isolated: true, timeoutMs: 20000 });

console.log("Compass live score vs profile, origin " + ORIGIN);
for (const [pid, question] of spot) {
  let profile;
  try { profile = await profileRow(pid); }
  catch (err) {
    check(pid + " profile inputs load", false, String(err.message || err));
    continue;
  }
  const def = profile && profile.def;
  const expected = profile && profile.lenses && def ? profile.lenses[def] : null;
  let prompt = "";
  await handleAgentRequest(
    { mode: "turn", message: question },
    {
      frictionLogging: false,
      loadLiveWva: load,
      callThinkingModel: async (opts) => {
        prompt = String(opts.systemPrompt || "");
        const line = scoreLine(prompt);
        return JSON.stringify({ reply: line || "No score on file.", actions: [], stage_directions: {} });
      },
    }
  );
  const summary = await runWithCompassWva(load, () => lookupPoliticianWvaSummary(pid));
  const line = scoreLine(prompt);
  const quoted = summary && summary.hasVerdict ? [summary.overallScore, summary.testedCount] : null;
  const same = !!(expected && quoted && quoted[0] === expected[0] && quoted[1] === expected[1] && summary.defaultLens === def);
  const lineOk = !expected || (line.includes(expected[0] + "%") && line.includes("across " + expected[1] + " tested"));
  check(
    pid + " Compass " + JSON.stringify(quoted) + " matches profile " + JSON.stringify(expected) + " on " + (def || "?"),
    same && lineOk,
    JSON.stringify({ summary: quoted, lens: summary && summary.defaultLens, line: line.slice(0, 220) })
  );
}

console.log("Fallback when the live read fails");
{
  let prompt = "";
  await handleAgentRequest(
    { mode: "turn", message: "What is Spencer Cox's Word vs Action score?" },
    {
      frictionLogging: false,
      loadLiveWva: async () => { throw new Error("simulated live failure"); },
      callThinkingModel: async (opts) => {
        prompt = String(opts.systemPrompt || "");
        return JSON.stringify({ reply: "ok", actions: [], stage_directions: {} });
      },
    }
  );
  const snap = JSON.parse(fs.readFileSync(path.join(ROOT, "db/compass-wva-scores.json"), "utf8")).people.cox;
  const def = snap.def;
  const expected = snap.lenses[def];
  const line = scoreLine(prompt);
  check(
    "failed live read falls back to the committed snapshot for Cox",
    line.includes(expected[0] + "%") && line.includes("across " + expected[1] + " tested"),
    line.slice(0, 240)
  );
}

console.log("\nCompass live profile match: " + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
