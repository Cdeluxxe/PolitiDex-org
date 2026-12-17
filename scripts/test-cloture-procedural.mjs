#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-cloture-procedural.mjs — CLOTURE IS PROCEDURAL (Colt, Dec 17, 2026)
// ─────────────────────────────────────────────────────────────────────────────
// A Senate cloture vote ("end debate") is a vote on floor process, not a yes/no on
// the bill. Every roll call carries an action type, and the read path turns that
// type into isProcedural with one list, PROCEDURAL_TYPES. That list held
// "procedural" and "motion" but never "cloture", so 52 stored cloture votes on 24
// bills read as substantive. Now cloture is on the list everywhere it is defined,
// and it takes exactly the path a motion already takes:
//   • it is never the bill's final (disposition) vote;
//   • a bill whose votes on file are all procedural / cloture carries the existing
//     0.25 procedural factor on its score weight;
//   • it is still counted — nothing is left unscored.
// Each bill is still scored only on the topics mapped to it (nothing here maps).
//
//   node scripts/test-cloture-procedural.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { ENGINE_FILES, makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + " — expected " + JSON.stringify(b) + ", got " + JSON.stringify(a));
const near = (a, b, m) => ok(Math.abs(a - b) < 1e-6, m + " — expected " + b + ", got " + a);
const section = (t) => console.log("\n   ── " + t);

// ── 1. ONE LIST, EVERYWHERE IT IS DEFINED ──────────────────────────────────
section("1. PROCEDURAL_TYPES lists cloture on every read path");
const listOf = (src, label) => {
  const m = /const PROCEDURAL_TYPES = \[([^\]]*)\]/.exec(src);
  ok(!!m, label + ": PROCEDURAL_TYPES not found");
  return m ? m[1].split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean) : [];
};
const live = listOf(R("netlify/functions/voting-record.mts"), "voting-record.mts");
const pack = listOf(R("netlify/lib/vr-pack.ts"), "vr-pack.ts");
const corp = listOf(R("scripts/vr-record-corpus.mjs"), "vr-record-corpus.mjs");
for (const [name, l] of [["voting-record.mts", live], ["vr-pack.ts", pack], ["vr-record-corpus.mjs", corp]]) {
  ok(l.includes("cloture"), name + " lists cloture as procedural");
  ok(l.includes("procedural") && l.includes("motion"), name + " still lists procedural and motion");
}
eq(JSON.stringify(pack), JSON.stringify(live), "the offline pack and the live read use the same list");
eq(JSON.stringify(corp), JSON.stringify(live), "the offline corpus quotes the same list");
ok(/PROCEDURAL_KINDS = new Set\(\[[^\]]*"cloture"/.test(R("netlify/lib/vote-actions-core.ts")), "pdx_vote_actions already treats cloture as procedural");
ok(/'#vk-cl1#'/.test(R("netlify/lib/vr-pack.ts")), "the pack key names the vote-kind rule, so packs cut before it retire");
ok(/if \(s\.indexOf\("cloture"\) !== -1\) return "cloture";/.test(R("netlify/lib/vr-normalize.ts")), "the classifier still files cloture questions as 'cloture'");
ok(/at === 'cloture'\) return \{ word: 'Cloture'/.test(R("consistency.js")), "the dossier still names a cloture vote 'Cloture'");

// ── 2. THE ENGINE: cloture follows the motion path exactly ──────────────────
const win = makeSandbox(); const ctx = vm.createContext(win);
for (const f of ENGINE_FILES) vm.runInContext(R(f), ctx, { filename: f });
const KEY = "israel_support";
let rc = 5000;
function vote(measureId, position, actionType, action) {
  rc++;
  return {
    kind: "vote", measureId, congress: 119, rollcallId: rc, number: "H.R. " + measureId, chamber: "senate",
    position, actionType, action, isProcedural: live.includes(actionType), advanceInverted: false,
    isAmendment: false, parentMeasureId: null, date: "2026-03-" + String(10 + (rc % 15)) + "T12:00:00.000Z",
    issues: [{ issueKey: KEY, supportMeaning: "yea_supports" }],
  };
}
const CLO = (id, pos) => vote(id, pos, "cloture", "On the Cloture Motion");
const MOT = (id, pos) => vote(id, pos, "motion", "On the Motion to Proceed");
const PAS = (id, pos) => vote(id, pos, "passage", "On Passage of the Bill");
const S = (recs) => win._issueRecordSummary(KEY, "support", recs);
const IX = (recs) => win._recordDirectionIndex(KEY, recs, {});

section("2. a cloture vote is procedural and is never the final vote");
ok(CLO(1, "yea").isProcedural === true, "a cloture roll call reads isProcedural");
ok(win._pdxIsDispositionVote(CLO(1, "yea")) === false, "cloture is not a disposition vote");

section("3. with a final vote on file, cloture takes the motion's place exactly");
{
  const c = S([PAS(10, "nay"), CLO(10, "yea")]), m = S([PAS(11, "nay"), MOT(11, "yea")]);
  near(c.contradicts, 0.5, "the final vote holds its 50%"); near(c.consistent, 0.5, "cloture sits in the other 50%, as a motion does");
  near(c.consistent, m.consistent, "same share as a motion"); near(c.consistentScore, m.consistentScore, "same score weight as a motion");
  eq(c.netVerdict, m.netVerdict, "same verdict as a motion");
  eq(c.judgedBills, 1, "still one bill");
}

section("4. cloture-only bill: counted, at the 0.25 procedural factor");
{
  const c = S([CLO(20, "yea")]), m = S([MOT(21, "yea")]), p = S([PAS(22, "yea")]);
  eq(c.judgedBills, 1, "a cloture-only bill is still judged (never left unscored)");
  near(c.consistent, 1, "it still carries the bill's whole share in the percentage");
  near(c.consistentScore, p.consistentScore * 0.25, "its score weight is the procedural quarter of a passage vote");
  near(c.consistentScore, m.consistentScore, "identical to a motion-only bill");
  const ci = IX([CLO(23, "yea")]), pi = IX([PAS(24, "yea")]);
  eq(ci.procedural, 1, "the direction index discloses it as procedural");
  near(ci.advanceScore, pi.advanceScore * 0.25, "the direction index weighs it at 0.25 too");
  eq(ci.advances, 1, "and still counts it as one act");
  const mix = S([CLO(25, "yea"), MOT(25, "nay")]);
  near(mix.consistentScore + mix.contradictScore, p.consistentScore * 0.25, "cloture + motion only: the whole bill at 0.25");
}

// ── 3. THE CORPUS: every cloture cell reads procedural ─────────────────────
section("5. every cloture cell in the shipped seeds reads procedural");
{
  const { byMember } = buildCorpus(ROOT);
  let n = 0, bad = 0;
  for (const recs of byMember.values()) for (const r of recs) if (r.actionType === "cloture") { n++; if (!r.isProcedural) bad++; }
  ok(n > 0, "the seeds hold at least one cloture cell");
  eq(bad, 0, "no cloture cell reads as substantive");
}

console.log("\n" + (failures.length ? "✗" : "✓") + " test-cloture-procedural: " + passed + " passed, " + failures.length + " failed");
for (const f of failures) console.log("   ✗ " + f);
process.exit(failures.length ? 1 : 0);
