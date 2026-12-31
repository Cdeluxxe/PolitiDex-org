#!/usr/bin/env node
// Crossover candidates in Maryland, Oregon and South Carolina keep their
// candidate title and get their state voting record through heldOffice /
// heldDistrict, as the Louisiana crossovers did in #1907.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import { CROSSOVERS, crossoverCode, linkCrossovers, loadCmp } from "./link-crossover-state-votes.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const CMP = loadCmp(ROOT);
// id: [candidate title, held office, held district, stored rows, counted votes]
const EXPECTED = {
 "adrian_boafo": ["U.S. House Candidate (MD-5)", "Maryland State Delegate", "HD 23", 20, 16],
 "david_smith": ["U.S. Senate Candidate", "Oregon State Senator", "SD 1", 20, 18],
 "christine_drazan": ["Governor Candidate", "Oregon State Senator", "SD 26", 20, 11],
 "wes_climer": ["U.S. House Candidate (SC-5)", "South Carolina State Senator", "SD 5", 8, 8],
 "jermaine_johnson": ["Governor Candidate", "South Carolina State Representative", "HD 52", 20, 10]
};
const BILLS = { md: "maryland", or: "oregon", sc: "south-carolina" };

const vr = read("voting-record.js");
const gate = vm.runInNewContext(vr.slice(vr.indexOf("var SV_FED_OR_OTHER"), vr.indexOf("function svInjectStyles")) + ";(p) => svIsStateSeat(svSeatOffice(p));");

let seen = 0;
for (const [st, list] of Object.entries(CROSSOVERS)) {
  const votes = JSON.parse(read("db/" + st + "-legislature-votes.json"));
  const audit = JSON.parse(read("db/" + st + "-legislature-audit.json"));
  const bills = JSON.parse(read("db/vr-" + BILLS[st] + "-bills.json"));
  const out = path.join(os.tmpdir(), "xover-" + st + "-" + process.pid + ".mjs");
  buildSync({ entryPoints: [path.join(ROOT, "netlify/lib/" + st + "-legislature-votes.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
  const mod = await import(pathToFileURL(out).href);
  fs.rmSync(out, { force: true });
  assert.ok(read("scripts/" + st + "-legislature-votes-build.mjs").includes('linkCrossovers("' + st + '"'), st + " build keeps the links");
  const v2 = structuredClone(votes), a2 = structuredClone(audit);
  linkCrossovers(st, v2, a2, CMP);
  assert.deepEqual(v2, votes, st + " linking is idempotent");
  assert.deepEqual(a2, audit);
  for (const c of list) {
    seen++;
    const [office, held, district, rows, counted] = EXPECTED[c.id];
    const p = CMP[c.id];
    assert.equal(p.office, office, c.id + " keeps the candidate title");
    assert.equal(p.candidate, true);
    assert.equal(p.heldOffice, held);
    assert.equal(p.heldDistrict, district);
    assert.ok(gate(p), c.id + " shows the state votes block");
    for (const r of votes.rolls) assert.equal(r.v[c.id], crossoverCode(c, r), c.id + " " + r.b);
    const stored = votes.rolls.filter((r) => c.id in r.v).length;
    const rec = mod[st + "StateRecordFrom"](votes, bills, c.id);
    console.log(c.id + ": " + stored + " rows linked, " + rec.total + " counted votes");
    assert.equal(stored, rows, c.id + " rows");
    assert.equal(rec.total, counted, c.id + " counted");
    assert.equal(rec.state, st.toUpperCase());
    const a = (audit.candidateProfilesOnRollCalls || audit.crossoverCandidates).find((x) => (x.id || x.politicianId) === c.id);
    assert.equal(a.linked, true);
    assert.equal(a.linkedRollCalls, rows);
    if (c.id === "christine_drazan") {
      const mine = votes.rolls.filter((r) => c.id in r.v);
      assert.deepEqual([...new Set(mine.map((r) => r.s + r.c))].sort(), ["2025H", "2026S"]);
      assert.equal(new Set(rec.votes.map((v) => v.chamber)).size, 2, "both chambers count");
    }
  }
}
assert.equal(seen, 5);
console.log("crossover state votes: all 5 linked");
