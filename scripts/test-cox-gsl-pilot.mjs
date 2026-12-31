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
  ["2026GS|H.B. 392", 2, "2026-02-13"],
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
const dec21 = "news-release-gov-cox-issues-proclamation-closing-additional-great-salt-lake-basin-areas-to-new-water-right-appropriations";
const coxDec21 = allReceipts.filter(r => r.pid === "cox" && r.source && String(r.source.url || "").includes(dec21));
ok(!allReceipts.some(r => r.pid === "cox" && r.verdict && r.verdict.key === "contradicts" &&
  (String(r.source && r.source.url || "").includes(dec21) || String(r.source && r.source.url || "").includes("utahnewsdispatch.com/2026/12/21"))),
  "Cox Dec. 21 water-rights pause is not presented as a contradiction");
ok(coxDcWaterReceipts.length === 0 && coxWaterReceipts.filter(r => String(r.source && r.source.url || "").includes(dec21)).length === 1,
  "Cox water receipts keep one backing receipt for the Dec. 21 proclamation");
const coxLake = allReceipts.filter(r => r.pid === "cox" && r.issueKey === "great_salt_lake");
ok(coxLake.length === 1 && coxLake[0].verdict && coxLake[0].verdict.key === "consistent" &&
  coxLake[0].said && coxLake[0].said.text && coxDec21.includes(coxLake[0]) &&
  new URL(coxLake[0].source.url).hostname === "governor.utah.gov",
  "Cox Great Salt Lake share receipt pairs his statement with the official Dec. 21 proclamation");
const coxDc = (coxStances || []).filter(s => ["datacenter_growth", "datacenter_water", "datacenter_power"].includes(s.issueKey));
ok(coxDc.length >= 3 && coxDc.every(s => !/deseret\.com|deseretnews\.com|utahnewsdispatch\.com|grist\.org|documentcloud\.org/.test(JSON.stringify(s))) &&
  coxDc.every(s => s.source && /youtube\.com/.test(s.source.url || "")),
  "Cox data center stances cite his own videos instead of news articles");
ok(coxDc.filter(s => s.issueKey !== "datacenter_growth").every(s =>
  (s.sources || []).some(x => String(x.link || "").startsWith("https://governor.utah.gov/") && /Executive Order 2026-03/.test(x.label || ""))),
  "Cox water and power stances cite Executive Order 2026-03 from governor.utah.gov");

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

// 8. H.B. 285 (2025GS) supports water administration; H.B. 392 is not a water bill, and the issue drawer stacks on phones
const hb285 = billDocs["2025GS|H.B. 285"];
const hb285Water = (hb285 && hb285.m || []).find(m => m.k === "water");
const hb285Storage = (hb285 && hb285.m || []).find(m => m.k === "water_storage");
const hb285Infra = (hb285 && hb285.m || []).find(m => m.k === "infrastructure");
ok(!!hb285Water && hb285Water.d === "s", "db/bill-docs.json maps 2025GS H.B. 285 water as supports (got " + (hb285Water && hb285Water.d) + ")");
const hb392 = billDocs["2026GS|H.B. 392"];
ok(!!hb392 && !(hb392.m || []).some(m => m.k === "water" || m.k === "great_salt_lake"), "2026GS H.B. 392 court procedure is not mapped to water or the Great Salt Lake");
for (const key of ["2025GS|H.B. 446", "2024GS|H.B. 453", "2023GS|H.B. 491", "2023GS|H.B. 349", "2026GS|H.B. 247", "2026GS|H.B. 296", "2026GS|H.B. 410", "2025S1|H.B. 1001"]) {
  ok((billDocs[key]?.m || []).some(m => m.k === "great_salt_lake" && m.d === "s"), key + " maps directly to great_salt_lake");
}
for (const key of ["2026GS|H.B. 76", "2026GS|H.B. 187", "2026GS|S.B. 46", "2026GS|S.B. 252"]) {
  const m = billDocs[key]?.m || [];
  ok(m.some(x => x.k === "water") && !m.some(x => x.k === "great_salt_lake"), key + " maps to statewide water, not great_salt_lake");
}
ok(!!hb285Storage && hb285Storage.d === "s" && !!hb285Infra && hb285Infra.d === "s", "2025GS H.B. 285 keeps water_storage and infrastructure as supports");

const idxSrc = fs.readFileSync(path.join(ROOT, "bill-search-index.js"), "utf8");
const idxWin = {};
vm.runInNewContext(idxSrc, { window: idxWin });
const idxRows = idxWin.PDX_BILL_SEARCH || [];
const idx285 = idxRows.find(r => r[0] === "2025GS" && r[1] === "H.B. 285");
const idxDir = idx285 && idx285[6];
ok(!!idxDir && idxDir.water === "s" && idxDir.water_storage === "s" && idxDir.infrastructure === "s",
  "bill-search-index.js maps 2025GS H.B. 285 water as s and keeps water_storage/infrastructure as s (got " + JSON.stringify(idxDir) + ")");

const mig1057 = fs.readFileSync(path.join(ROOT, "netlify/database/migrations/20270101001057_vr_utah_cox_gsl_pilot.sql"), "utf8");
const hb285Block = mig1057.slice(mig1057.indexOf("-- 2025GS H.B. 285"), mig1057.indexOf("-- 2026GS H.B. 392"));
const waterInsert = hb285Block.slice(hb285Block.indexOf("issue_key = 'water'"), hb285Block.indexOf("issue_key = 'infrastructure'"));
ok(waterInsert.includes("'yea_supports'"),
  "20270101001057 stays as applied and still inserts 2025GS H.B. 285 water as yea_supports; 20270101001058 flips it");
ok(hb285Block.includes("issue_key = 'water_storage'") && hb285Block.includes("issue_key = 'infrastructure'") && (hb285Block.match(/'yea_supports'/g) || []).length === 3,
  "20270101001057 keeps 2025GS H.B. 285 water_storage and infrastructure as yea_supports");

const mig1058Path = path.join(ROOT, "netlify/database/migrations/20270101001058_fix_hb285_water_direction.sql");
const mig1058 = fs.existsSync(mig1058Path) ? fs.readFileSync(mig1058Path, "utf8") : "";
ok(/UPDATE\s+vr_measure_issues/i.test(mig1058) && mig1058.includes("support_meaning = 'yea_opposes'") && mig1058.includes("H.B. 285") && mig1058.includes("2025GS") && mig1058.includes("issue_key = 'water'"),
  "20270101001058 updates 2025GS H.B. 285 water to yea_opposes for databases that already applied 20270101001057");

const cssSrc = fs.readFileSync(path.join(ROOT, "consistency.js"), "utf8");
const stackNeedle = ".pdxgap-sheet .pdxgap-body{grid-template-columns:minmax(0,1fr);}";
const stackAt = cssSrc.indexOf(stackNeedle);
const mediaBefore = stackAt >= 0 ? cssSrc.lastIndexOf("@media", stackAt) : -1;
const mediaRule = mediaBefore >= 0 ? cssSrc.slice(mediaBefore, stackAt + 420) : "";
ok(mediaRule.startsWith("@media (max-width:640px)") && mediaRule.includes("pdxgap-qp{order:13;}") && mediaRule.includes("grid-column:1 / -1"),
  "Issue drawer .pdxgap-body stacks into one column at max-width 640px, with Quick proof under the stated summary");
ok(!cssSrc.includes("@media (max-width:339px){.pdxgap-sheet .pdxgap-body{grid-template-columns:minmax(0,1fr);}"),
  "Issue drawer no longer waits until 339px before stacking .pdxgap-body");


// 9. Issue drawer cleanups on Cox water: Quick proof source count + topic evidence
// link, Latest measures under the Formal record table, no "Votes: all N in the
// table" door, and no "Technical detail" block in an opened ledger row.
{
  const load2 = (rel) => { try { vm.runInContext(fs.readFileSync(path.join(ROOT, rel), "utf8"), ctx, { filename: rel }); } catch (e) { /* optional surface */ } };
  for (const f of ["politician-stances-ext.js", "state-senate-stances.js", "alignment-tool.js", "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "voting-record.js", "word-action.js", "profile-spine.js", "profiles-full.js"]) load2(f);
  const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
  const shipped = new Map();
  for (const [ses, f] of [["2025GS", "db/vr-utah-bills.json"], ["2024GS", "db/vr-utah-bills-2024GS.json"], ["2023GS", "db/vr-utah-bills-2023GS.json"], ["2025GS", "db/vr-utah-committee-bills-2025GS.json"], ["2024GS", "db/vr-utah-committee-bills-2024GS.json"], ["2023GS", "db/vr-utah-committee-bills-2023GS.json"], ["2025GS", "db/vr-utah-exec-bills.json"]]) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    for (const b of (J(f).bills || [])) { const k = ses + "|" + b.bill; if (!shipped.has(k)) shipped.set(k, b.issues || []); }
  }
  let mid = 800000;
  const acts = J("db/vr-utah-exec-seed.json").acts.map((a) => {
    const iss = (shipped.get(a.session + "|" + a.bill) || []).map((i) => ({ issueKey: i.issueKey, supportMeaning: i.supportMeaning || "yea_supports", rationale: i.rationale || "" }));
    const d = billDocs[a.session + "|" + a.bill];
    if (d && Array.isArray(d.m)) for (const m of d.m) if (!iss.some((x) => x.issueKey === m.k)) iss.push({ issueKey: m.k, supportMeaning: m.d === "o" ? "yea_opposes" : "yea_supports", rationale: "" });
    return { kind: "position", measureId: ++mid, measureType: "bill", number: a.number, title: a.title, chamber: a.chamber, status: null, date: a.actedAt + "T00:00:00.000Z", action: a.actionType, actionType: a.actionType, position: a.actionType, result: null, isParty: null, supports: a.supports, isProcedural: false, advanceInverted: false, isAmendment: false, parentMeasureId: null, rollcallId: null, congress: null, session: a.session, rollNumber: null, issues: iss, source: { url: a.sourceUrl, label: "Utah bill status" } };
  });
  try { sandbox.window.PDXVotingRecord.noteMember("cox", acts); } catch (e) { ok(false, "voting record accepts Cox acts: " + e.message); }
  const CS3 = sandbox.window.PDXConsistency;
  let sheet = "";
  try { sheet = String(CS3.gapViewHtml("cox", "water") || ""); } catch (e) { sheet = ""; }
  const qp = (sheet.match(/<section class="pdxgap-qp"[\s\S]*?<!--\/pdxgap-qp-->/) || [""])[0];
  const ledgerAt = sheet.indexOf('data-pdxgap-record="ledger"');
  ok(ledgerAt > 0, "Cox water drawer renders the Formal record ledger table");

  // 1. Quick proof count + link to all evidence for this topic
  const cnt = qp.match(/data-pdxgap-qp-count="(\d+)" data-pdxgap-qp-total="(\d+)">· ([^<]+)</);
  const qpItems = (qp.match(/<li class="pdxgap-qp-ev"/g) || []).length;
  const evSec = (sheet.match(/<section class="pdxgap-ev"[\s\S]*?<\/section>/) || [""])[0];
  const evItems = (evSec.match(/<li class="pdxgap-ev-item"/g) || []).length;
  ok(!!cnt && Number(cnt[1]) === qpItems && Number(cnt[2]) === evItems && evItems > 0 &&
    (Number(cnt[1]) < Number(cnt[2]) ? cnt[3] === "Showing " + cnt[1] + " of " + cnt[2] : cnt[3] === evItems + (evItems === 1 ? " source" : " sources")),
    "Quick proof shows its source count against the topic's Evidence section (got " + (cnt ? cnt[3] : "none") + "; quick proof " + qpItems + ", evidence " + evItems + ")");
  ok(/data-pdxgap-qp-to="evidence"[^>]*data-pdxgap-qp-topic="water"/.test(qp) && /See all evidence for this topic/.test(qp) && evSec.length > 0,
    "Quick proof links to all evidence for this topic, inside the drawer");
  ok(!/Full evidence on the page/.test(sheet), "The old 'Full evidence on the page' jump is gone from the drawer");

  // 2. Latest measures underneath the Formal record table
  const latestAt = sheet.indexOf('data-pdxgap-latest="1"');
  const ledgerEnd = ledgerAt > 0 ? sheet.indexOf("</table>", ledgerAt) : -1;
  ok(latestAt > 0 && ledgerEnd > 0 && latestAt > ledgerEnd && /Latest measures/.test(sheet.slice(latestAt, latestAt + 300)),
    "Latest measures sits underneath the Formal record table");
  ok(!/Latest measures/.test(qp) && !/data-pdxgap-qp-vote=/.test(qp), "Latest measures no longer sits inside Quick proof");

  // 3. Redundant votes door removed
  ok(!/in the table/.test(qp) && !/data-pdxgap-qp-to="record"/.test(sheet), "The redundant 'Votes: all N in the table' button is removed");
  const src = fs.readFileSync(path.join(ROOT, "consistency.js"), "utf8");
  ok(/data-pdxgap-qp-to'\) === 'evidence'/.test(src) && /\[data-pdxgap-sec="evidence"\]/.test(src),
    "The topic evidence link scrolls to the drawer's own Evidence section for this topic");

  // 4. Opened ledger rows: plain-English reading + bill door, no technical coding block
  let rows = 0, coded = 0, plain = 0, doors = 0;
  for (let i = 0; i < 12; i++) {
    let mh = "";
    try { mh = String(CS3.dossierLedgerMoreHtml("cox", "water", i) || ""); } catch (e) { mh = ""; }
    if (!mh) continue;
    rows++;
    if (/data-pdxdos-coded|Technical detail|how this row was coded/.test(mh)) coded++;
    if (/data-pdxlg-plain="1"/.test(mh) && /Why this (counts as|is not counted)/.test(mh)) plain++;
    if (/pdxlg-more-door/.test(mh)) doors++;
  }
  ok(rows > 0 && coded === 0, "Opened Formal record rows no longer show the 'Technical detail · how this row was coded' block (" + coded + " of " + rows + ")");
  ok(rows > 0 && plain === rows && doors === rows, "Opened Formal record rows keep the plain-English reading and the bill link (" + plain + "/" + doors + " of " + rows + ")");
}

console.log("\nResult: " + pass + " passed, " + fail + " failed");
if (fail > 0) process.exit(1);
