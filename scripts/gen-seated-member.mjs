#!/usr/bin/env node
// gen-seated-member.mjs — one source for the Utah seat tables
//
// The Utah U.S. House table is derived from the roster (cmp-data.js) through
// window._pdxUsHouseSeat, the same join every other House lookup uses, and
// written into ballot-breakdown.js. seated-member.js, the small copy that lean
// documents load instead of ballot-breakdown.js, is then derived from
// ballot-breakdown.js for all three tables and the lookup.
//
//   node scripts/gen-seated-member.mjs
//   node scripts/gen-seated-member.mjs --check
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const check = process.argv.includes("--check");

const BLOCKS = [
  "    var KR_CONGRESSIONAL_INCUMBENTS = {",
  "    var KR_STATE_HOUSE_INCUMBENTS = {",
  "    var KR_STATE_SENATE_INCUMBENTS = {",
  "    function _pdxSeatKeyOf(raw) {",
];
const END = "\n    };";

export function blockOf(src, start, file) {
  const a = src.indexOf(start);
  if (a < 0) throw new Error(file + " no longer declares " + start.trim());
  if (src.indexOf(start, a + start.length) >= 0) throw new Error(file + " declares " + start.trim() + " twice");
  const b = src.indexOf(END, a);
  if (b < 0) throw new Error(file + " has no closing line for " + start.trim());
  return { a, b: b + END.length, text: src.slice(a, b + END.length) };
}

const win = makeSandbox();
const ctx = vm.createContext(win);
for (const f of ["cmp-data.js", "voter-hub-location.js", "seated-member.js"])
  vm.runInContext(R(f), ctx, { filename: f });

const rows = [];
for (let n = 1; n <= 4; n++) {
  const pid = win._pdxUsHouseSeat("Utah", n);
  if (!pid) throw new Error("Utah U.S. House district " + n + " has no single sitting member on the roster");
  if (!/^[a-z0-9_]+$/.test(pid)) throw new Error("Unexpected roster id " + pid);
  rows.push("      " + n + ": { pid: '" + pid + "', label: 'Incumbent — current Utah U.S. Representative' }");
}
const house = BLOCKS[0] + "\n" + rows.join(",\n") + END;

const oldBB = R("ballot-breakdown.js");
const oldSM = R("seated-member.js");
const bbHouse = blockOf(oldBB, BLOCKS[0], "ballot-breakdown.js");

// Keep existing formatting when the members are already the same.
const parse = (text) => vm.runInNewContext("(" + text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1) + ")");
const sameHouse = JSON.stringify(parse(bbHouse.text)) === JSON.stringify(parse(house));
const BB = sameHouse ? oldBB : oldBB.slice(0, bbHouse.a) + house + oldBB.slice(bbHouse.b);

let SM = oldSM;
const lineOf = (src, idx) => src.slice(0, idx).split("\n").length;
for (const start of BLOCKS) {
  const src = blockOf(BB, start, "ballot-breakdown.js");
  const dst = blockOf(SM, start, "seated-member.js");
  SM = SM.slice(0, dst.a) + src.text + SM.slice(dst.b);
  const at = SM.indexOf(start);
  const lineStart = SM.lastIndexOf("\n", at - 1) + 1;
  const prevStart = SM.lastIndexOf("\n", lineStart - 2) + 1;
  const prev = SM.slice(prevStart, lineStart);
  if (!/COPIED VERBATIM FROM ballot-breakdown\.js LINES \d+–\d+/.test(prev))
    throw new Error("seated-member.js has no source comment above " + start.trim());
  const comment = prev.replace(/LINES \d+–\d+/, "LINES " + lineOf(BB, src.a) + "–" + lineOf(BB, src.b - 1));
  SM = SM.slice(0, prevStart) + comment + SM.slice(lineStart);
}

const changed = [["ballot-breakdown.js", oldBB, BB], ["seated-member.js", oldSM, SM]].filter(([, a, b]) => a !== b);
if (check) {
  if (changed.length) {
    console.error("stale Utah seat tables: " + changed.map(([f]) => f).join(", ") + " — run node scripts/gen-seated-member.mjs");
    process.exit(1);
  }
  console.log("Utah seat tables are up to date");
} else {
  for (const [f, , text] of changed) fs.writeFileSync(path.join(ROOT, f), text);
  console.log(changed.length ? "wrote " + changed.map(([f]) => f).join(", ") : "Utah seat tables are up to date");
}
