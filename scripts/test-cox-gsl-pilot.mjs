#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-cox-gsl-pilot.mjs — Utah Pilot: Gov. Spencer Cox Great Salt Lake WvA
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log("  ✓ " + msg); }
  else { fail++; console.error("  ✗ " + msg); }
}

console.log("── Utah Pilot: Gov. Spencer Cox Great Salt Lake Word vs Action ──");

// 1. Load canonical issue keys
const issueKeysData = JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8"));
const validKeys = new Set(issueKeysData.keys.map(k => (typeof k === "string" ? k : k.key)));
ok(validKeys.size >= 200, "db/issue-keys.json loaded (" + validKeys.size + " canonical keys)");

// 2. Verify db/bill-docs.json Utah GSL/water bills, full timelines, and canonical issue keys
const billDocs = JSON.parse(fs.readFileSync(path.join(ROOT, "db/bill-docs.json"), "utf8")).docs;
const pilotBills = [
  ["2023GS|H.B. 491", 3, "2023-03-14"],
  ["2023GS|H.B. 349", 3, "2023-03-14"],
  ["2023GS|H.B. 220", 3, "2023-03-14"],
  ["2023GS|H.B. 307", 2, "2023-03-14"],
  ["2024GS|H.B. 453", 5, "2024-03-12"],
  ["2025GS|H.B. 446", 4, "2025-03-24"],
  ["2025GS|H.B. 285", 3, "2025-03-24"],
  ["2026GS|H.B. 392", 3, "2026-02-13"],
];

for (const [key, minIssues, signedDate] of pilotBills) {
  const doc = billDocs[key];
  ok(!!doc, key + " exists in db/bill-docs.json");
  if (!doc) continue;
  ok(doc.st === "enacted", key + " status is enacted");
  ok(Array.isArray(doc.m) && doc.m.length >= minIssues, key + " has >= " + minIssues + " canonical issue mappings (got " + (doc.m || []).length + ")");
  const allValid = (doc.m || []).every(m => validKeys.has(m.k) && /^https:\/\/le\.utah\.gov\//.test(m.u || ""));
  ok(allValid, key + " all issue keys valid in db/issue-keys.json and cited to le.utah.gov");
  const hist = doc.h || [];
  const hasIntro = hist.some(h => /Introduced/i.test(h.a || ""));
  const hasHouse = hist.some(h => /Passed the House/i.test(h.a || ""));
  const hasSenate = hist.some(h => /Passed the Senate/i.test(h.a || ""));
  const hasSigned = hist.some(h => /Signed by the Governor/i.test(h.a || "") && h.d === signedDate);
  ok(hist.length >= 8 && hasIntro && hasHouse && hasSenate && hasSigned, key + " has complete 8-step timeline ending with Governor Signed on " + signedDate);
}

// 3. Load real client runtime scripts in vm sandbox to test Say-vs-Do + Consistency scoring
const sandbox = {
  window: {},
  document: {
    readyState: "complete",
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementById: () => null,
    createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {} }),
  },
  navigator: { userAgent: "node" },
  location: { pathname: "/p/cox", search: "", hash: "", href: "https://politidex.fyi/p/cox" },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  console,
  setTimeout: () => 0,
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  CustomEvent: function(t, o) { this.type = t; this.detail = o && o.detail; },
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);

const loadScript = (rel) => {
  const code = fs.readFileSync(path.join(ROOT, rel), "utf8");
  vm.runInContext(code, ctx, { filename: rel });
};

for (const f of [
  "cmp-data.js",
  "politician-stances-core.js",
  // stance-helpers.js defines window._polPositionMap, which the live page loads
  // before consistency.js. Without it statedStance() cannot see curated cards
  // and returns null, so the issue drawer would list no evidence.
  "stance-helpers.js",
  "formal-index.js",
  "acct-spotlight-data.js",
  "say-vs-do.js",
  "consistency.js",
]) {
  loadScript(f);
}

// 4. Verify Cox stances in window.ISSUE_STANCE_DATA
const coxStances = sandbox.window.ISSUE_STANCE_DATA && sandbox.window.ISSUE_STANCE_DATA.cox;
ok(Array.isArray(coxStances) && coxStances.length >= 15, "Cox has >= 15 curated stances in politician-stances-core.js (got " + (coxStances ? coxStances.length : 0) + ")");
const coxWater = (coxStances || []).find(s => s.issueKey === "water");
const coxStorage = (coxStances || []).find(s => s.issueKey === "water_storage");
const coxDcWater = (coxStances || []).find(s => s.issueKey === "datacenter_water");
ok(!!coxWater && /governor\.utah\.gov/.test(coxWater.source?.url || ""), "Cox water stance cites official governor.utah.gov Dec 2026 proclamation");
ok(!!coxStorage && /governor\.utah\.gov/.test(coxStorage.source?.url || ""), "Cox water_storage stance added and cites official governor.utah.gov FY28 budget");
ok(!!coxDcWater, "Cox datacenter_water stance present");
ok((coxStances || []).every(s => validKeys.has(s.issueKey)), "All Cox stance issueKeys are valid canonical keys");

// 5. Verify PDXReceipts.collect() resolves Cox's GSL receipts with both consistent & contradicts verdicts
const allReceipts = sandbox.window.PDXReceipts.collect();
const coxWaterReceipts = allReceipts.filter(r => r.pid === "cox" && r.issueKey === "water");
const coxDcWaterReceipts = allReceipts.filter(r => r.pid === "cox" && r.issueKey === "datacenter_water");

const waterConsistent = coxWaterReceipts.filter(r => r.verdict && r.verdict.key === "consistent");
const waterContradicts = coxWaterReceipts.filter(r => r.verdict && r.verdict.key === "contradicts");
ok(waterConsistent.length >= 4, "Cox water receipts include >= 4 backing-up-his-word (consistent) items (got " + waterConsistent.length + ")");
ok(waterContradicts.length >= 3, "Cox water receipts include >= 3 contradicting/tension items (got " + waterContradicts.length + ")");
ok(coxWaterReceipts.every(r => r.said && r.said.text), "Every Cox water receipt pairs DID with Cox's stated SAID position");
ok(coxDcWaterReceipts.some(r => r.verdict && r.verdict.key === "contradicts"), "Cox datacenter_water has contradicting receipt for ag-to-data-center carve-outs");

// 6. Verify PDXConsistency.sayVsDo + issueVerdict score Cox's Word vs Action on water
const C = sandbox.window.PDXConsistency;
const svdCox = C.sayVsDo("cox");
const ivWater = C.issueVerdict("cox", "water");
ok(!!ivWater && ivWater.hasStance === true && ivWater.curated && ivWater.curated.consistent >= 4 && ivWater.curated.contradicts >= 3,
  "PDXConsistency.issueVerdict('cox','water') tallies " + ivWater?.curated?.consistent + " consistent / " + ivWater?.curated?.contradicts + " contradicts");
const sd = svdCox && svdCox.saydoScore;
ok(!!sd && sd.enough === true && sd.thin === false && sd.pct > 0 && sd.pct < 100,
  "PDXConsistency.sayVsDo('cox') produces non-thin balanced Say-vs-Do score: " + sd?.pct + "% (" + sd?.supporting + "/" + sd?.judged + ")");

// 6b. Verify Cox cards carry the strongest timestamped video receipts, and the
// water card names both the actions that support and the actions that cut against saving the lake
const yt = (s) => (s && Array.isArray(s.sources) ? s.sources : []).filter(x => /youtube\.com\/watch/.test(x.link || "")).map(x => x.link);
const expectYt = {
  water: ["Zlyy6lEdwyI&t=826s", "SIkXDA3DrvA&t=63s", "39Tm5Zqb7rM&t=240s"],
  datacenter_water: ["ATUxfN_lEVo&t=160s", "IfVsB0-GsXw&t=98s"],
  datacenter_growth: ["ajz47dZhLqM&t=16s", "EASExFD5uLg&t=33s", "ATUxfN_lEVo&t=80s"],
  datacenter_power: ["ATUxfN_lEVo&t=181s"],
  water_storage: ["wGiJHigwdMk&t=192s"],
  enviro_energy: ["FuE8BTUd51I&t=19s"],
};
for (const [key, ids] of Object.entries(expectYt)) {
  const card = (coxStances || []).find(s => s.issueKey === key);
  const links = yt(card);
  ok(!!card && ids.every(id => links.some(l => l.includes("v=" + id))) && links.length === ids.length && links.every(l => /[?&]t=\d+s/.test(l)),
    "Cox " + key + " card carries its " + ids.length + " timestamped YouTube receipt(s) (got " + links.length + ")");
  ok(!!card && ids.every(id => String(card.evidence || "").length > 0) && /video/i.test(card.evidence || ""),
    "Cox " + key + " card shows its video proof on the card's Record line");
}
ok(!!coxWater && /Actions that support saving the lake:/.test(coxWater.detail || "") && /Actions that cut against saving the lake:/.test(coxWater.detail || ""),
  "Cox water card detail shows actions that support and actions that cut against saving the Great Salt Lake");
ok(!!coxWater && /saving the Great Salt Lake is not optional/.test(coxWater.evidence || ""), "Cox water card quotes the PBS Utah 'not optional' video line");
const CS2 = sandbox.window.PDXConsistency;
if (CS2 && typeof CS2.statedStanceSources === "function" && typeof CS2.statedStance === "function") {
  const st = CS2.statedStance("cox", "water");
  const evs = st ? (CS2.statedStanceSources("cox", "water", st) || []) : [];
  const vids = evs.filter(x => x.video && /youtube/.test(x.video.url || ""));
  ok(!!st && vids.length >= 3, "Issue drawer evidence for Cox water lists the timestamped video receipts (got " + vids.length + " of " + evs.length + ")");
  // The assembled drawer sheet itself (the HTML openGap paints) must link each receipt.
  let sheet = "";
  try { sheet = String(CS2.gapViewHtml("cox", "water") || ""); } catch (e) { sheet = ""; }
  const evHtml = (sheet.match(/<section class="pdxgap-ev"[\s\S]*?<\/section>/) || [""])[0];
  const sheetVids = expectYt.water.filter(id => evHtml.includes("youtube.com/watch?v=" + id.replace("&", "&amp;")) || evHtml.includes("youtube.com/watch?v=" + id));
  ok(sheetVids.length === expectYt.water.length && (evHtml.match(/data-pdxgap-ev-video="1"/g) || []).length >= 3,
    "Rendered issue drawer for Cox water links all " + expectYt.water.length + " timestamped video receipts (got " + sheetVids.length + ")");
} else {
  ok(false, "PDXConsistency.statedStanceSources available");
}

// 7. Verify formal-index.js still carries Cox's 140 formal gubernatorial acts
const fi = sandbox.window.PDXFormalIndex || sandbox.window.PDX_FORMAL_INDEX || sandbox.window.FORMAL_INDEX;
const coxFormal = fi && (fi.byId?.cox || fi.counts?.cox || fi.cox || (typeof fi.get === "function" && fi.get("cox")) || (typeof fi.forPerson === "function" && fi.forPerson("cox")) || (typeof fi.has === "function" && fi.has("cox")));
ok(!!fi && !!coxFormal, "formal-index.js resolves Cox formal record (" + JSON.stringify(coxFormal) + ")");

console.log("\nResult: " + pass + " passed, " + fail + " failed");
if (fail > 0) process.exit(1);
