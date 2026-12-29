#!/usr/bin/env node
// Formal Record rows must never print internal mapping notes (auto-approved
// confidence lines, "The direction recorded here describes the MEASURE…" veto
// notes, "Rider audit wave…" notes). Fixtures are the rows that showed those
// notes on Massie's profile (8) and Cox's profile (4), copied from the live
// voting-record read. The real consistency.js helpers are lifted out and run.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(ROOT, "consistency.js"), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  ✗ " + m); } };

const INTERNAL = /auto-approved|confidence \d|audit wave|stored text|direction recorded here|\bthe MEASURE\b|yea_(?:supports|opposes)|nay_(?:supports|opposes)|record engine/i;

function slice(startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a + startMarker.length);
  if (a < 0 || b < 0) throw new Error("marker missing: " + startMarker);
  return src.slice(a, b);
}
const first = slice("  function _dosFirstSentence(raw) {", "  function _dosPlainNoun(d) {");
const noun = slice("  function _dosPlainNoun(d) {", "  function _dosExecLead(d) {");
const boiler = slice("  var _DOS_BOILER_TITLE =", "  function _dosActLead(d) {");
const lead = slice("  function _dosActLead(d) {", "  function _dosPlainWhy(d, issueKey) {");
const effKey = slice("  function _dosEffectKey(item, issueKey) {", "  // The item is already a row");
const why = slice("  function _dosWhySentence(d, issueKey) {", "  // The other issues this same act is mapped to");

const ctx = vm.createContext({
  _dosMapping: (item, key) => ((item && item.issues) || []).find((m) => m.issueKey === key) || null,
  _dosIsExecRow: () => false,
  _dosNoun: () => "action",
});
vm.runInContext([first, noun, boiler, lead, effKey, why].join("\n"), ctx);

const F = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/fixtures/formal-record-internal-notes.json"), "utf8"));
ok(F.filter((f) => f.pid === "massie").length === 8, "fixture has Massie's 8 rows");
ok(F.filter((f) => f.pid === "cox").length === 4, "fixture has Cox's 4 rows");

for (const f of F) {
  const item = {
    kind: f.kind, number: f.number, congress: f.congress, measureType: f.measureType,
    actionType: f.actionType, position: f.position, title: f.title,
    measureIdent: f.session ? { session: f.session } : null,
    issues: [{ issueKey: f.issueKey, rationale: f.rationale, supportMeaning: f.supportMeaning || "" }],
  };
  const d = {
    lane: "record", item, title: f.title, billNum: f.number,
    billSit: f.session || (f.congress ? String(f.congress) : ""),
    ident: f.number, plain: "", effLine: "", ptrLine: "",
    rationale: f.rationale, fineFromMapping: true, execAct: f.kind === "position",
    act: f.kind === "position" ? "Signed" : "",
  };
  ok(INTERNAL.test(f.rationale), f.pid + " " + f.number + " " + f.issueKey + ": fixture rationale is an internal note");
  const line = vm.runInContext("_dosPlainDid(d, k)", Object.assign(ctx, { d, k: f.issueKey }));
  ok(line && !INTERNAL.test(line), f.pid + " " + f.number + " " + f.issueKey + ": Formal Record line is plain, got: " + line);
  ok(line && !/^This was a vote on (?:H\.|S\.)/.test(line), f.pid + " " + f.number + " " + f.issueKey + ": line says more than the bill number, got: " + line);
  const w = vm.runInContext("_dosWhySentence(d, k)", Object.assign(ctx, { d, k: f.issueKey }));
  ok(!INTERNAL.test(w || ""), f.pid + " " + f.number + " " + f.issueKey + ": method note is plain, got: " + w);
  if (process.env.VERBOSE) console.log(f.pid, f.issueKey, f.number, "=>", line, "| why:", w);
}


// Ordinary curated rationales that merely mention yea_supports or secondary
// later on are not internal notes and must keep their own first sentence.
const ordinary = "The 225,504 acres the resolution returns to disposition are returned specifically under the mineral leasing laws. A yea reopens the acreage, which is yea_supports. This row is a secondary for the mirrored reason.";
ok(!vm.runInContext("_dosInternalNote(t)", Object.assign(ctx, { t: ordinary })), "curated rationale mentioning yea_supports is not treated as an internal note");
for (const f of F) ok(vm.runInContext("_dosInternalNote(t)", Object.assign(ctx, { t: f.rationale })), f.number + " " + f.issueKey + ": internal note is recognised");

// Source guard: the row renderer and the rationale fallback both screen notes.
ok(/_dosInternalNote\(noteRaw\)/.test(src), "_dosPlainDid screens internal rationales");
ok(!/\x08/.test(src), "consistency.js has no literal backspace");

if (fail) { console.error(`✗ formal record plain notes: ${fail} failed, ${pass} passed`); process.exit(1); }
console.log(`✓ formal record plain notes: ${pass} passed`);
