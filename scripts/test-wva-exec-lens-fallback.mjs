// Each lens, including the curated executive-action fallback, counts only actions
// that belong to that lens. Curated H.R. 4 and S. 1582 mappings match live data.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = f => fs.readFileSync(path.join(ROOT, f), "utf8");
function boot() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const f of ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js",
    "stance-helpers.js", "alignment-tool.js", "pdx-issue-family.js", "acct-spotlight-data.js", "say-vs-do.js",
    "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "issue-colors.js", "consistency.js",
    "voting-record.js", "word-action.js", "wva-branch-fair.js"]) vm.runInContext(R(f), ctx, { filename: f });
  win.PROFILES = win.CMP_DATA;
  return win;
}
const seed = JSON.parse(R("db/exec-action-seed.json")).actions.trump;
const keysOf = a => [...new Set((a.issues || []).map(i => i.issueKey))];
const asLive = (a, i) => ({
  kind: "position", measureId: 80000 + i,
  measureType: a.actionClass === "signed_law" || a.actionClass === "vetoed_law" ? "bill" : "executive_order",
  number: a.measureNumber || a.documentId, congress: a.congress ?? null,
  title: a.title, date: a.actedAt, chamber: a.chamber || "executive",
  action: a.actionClass === "signed_law" ? "signed" : a.actionClass === "vetoed_law" ? "vetoed" : "issued",
  issues: (a.issues || []).map(m => ({ issueKey: m.issueKey, supportMeaning: m.direction === "opposes" ? "yea_opposes" : "yea_supports" }))
});
let checks = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };

// Curated data for the two laws matches the live voting-record mappings.
{
  const win = boot(), VR = win.PDXVotingRecord;
  const expected = {
    "Public Law 119-28": {
      america_first: "advances", america_first_fp: "advances", audit_spending: "advances",
      cut_spending: "advances", free_speech: "opposes", gov_services: "opposes",
      gov_waste: "advances", national_debt: "advances", usaid_foreign_aid: "advances"
    },
    "Public Law 119-27": {
      crypto_cbdc: "advances", financial_regulation: "advances", states_federal_power: "advances",
      tech_balance: "advances", tech_innovation: "advances"
    }
  };
  for (const [id, want] of Object.entries(expected)) {
    for (const a of [seed.find(x => x.documentId === id), win.EXEC_ACTIONS.trump.find(x => x.documentId === id)]) {
      assert.ok(a, id + " exists");
      eq(Object.fromEntries(a.issues.map(m => [m.issueKey, m.direction])), want, id);
      eq(a.issues.some(m => "weight" in m), false, id + " has no mapping weights");
      eq(VR.execActionLens("trump", a), "bundled", id + " is Bills Signed or Vetoed before live records load");
    }
  }
}

function pools(win) {
  const VR = win.PDXVotingRecord, CS = win.PDXConsistency;
  const out = {};
  const keys = [...new Set(seed.flatMap(keysOf))];
  for (const l of ["focused", "bundled", "all"]) {
    VR.withBillFocusLens(l, () => {
      out[l] = [];
      for (const k of keys) {
        const ov = CS.officialRecord("trump", k);
        for (const it of (ov && ov.record && ov.record.execPool && ov.record.execPool.items) || [])
          out[l].push({ k, id: it.documentId });
      }
    });
  }
  return out;
}
for (const loaded of [false, true]) {
  const win = boot(), VR = win.PDXVotingRecord;
  // Load the other lens's actions as live records for each side: topics without
  // live records must still not borrow actions from the opposite lens.
  if (loaded) {
    const subset = seed.filter(a => keysOf(a).length >= 4);
    VR.noteMember("trump", subset.map(asLive));
  }
  const p = pools(win), byId = new Map(seed.map(a => [a.documentId, a]));
  assert.ok(loaded ? p.focused.length > 0 : p.focused.length > 0 && p.bundled.length > 0, "the curated fallback is exercised"); checks++;
  eq(JSON.stringify(p.focused), JSON.stringify(p.all), "a legacy Focused selection reads all executive actions");
  for (const x of p.bundled) {
    const a = byId.get(x.id);
    eq(["signed_law", "vetoed_law"].includes(a.actionClass), true, "bills fallback " + x.k + " " + x.id + " is a signing or veto");
  }
  const before = JSON.stringify(p.all);
  const again = pools(win);
  eq(JSON.stringify(again.all), before, "switching lenses does not change All");
}

// Loaded live data decides the lens when it differs from the curated copy.
{
  const win = boot(), VR = win.PDXVotingRecord;
  const a = seed.find(x => x.documentId === "Public Law 119-27");
  const stale = { ...a, issues: a.issues.slice(0, 1) };
  const live = asLive(a, 0);
  VR.noteMember("trump", [live]);
  eq(VR.execActionLens("trump", stale), "bundled", "live five-key record overrides curated one-key copy");
  VR.noteMember("trump", [{ ...live, issues: live.issues.slice(0, 3) }]);
  eq(VR.measureTopicCount(VR._records.trump[0], "trump"), 3, "reloaded record has three topics");
  eq(VR.execActionLens("trump", stale), "bundled", "a reloaded signed law remains Bills Signed or Vetoed");
  VR.noteMember("trump", [{ ...live, issues: [] }]);
  eq(VR.execActionLens("trump", stale), "", "an unmapped live action belongs to neither lens");
}
console.log("✓ executive lens fallback: " + checks + " checks passed");
