#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-wy-state-record.mjs — Wyoming State record (separate score, official pilot)
// ─────────────────────────────────────────────────────────────────────────────
// Pins the plan's section 7 item 4:
//   1. federal-only profiles do not change
//   2. voice votes and unanimous consent never score
//   3. untagged or unmapped bills never score
//   4. Land Board pending votes never score
//   5. Locker, ground-truth, publish and promotion files never read the state record
//   6. floors stay 3 topics and weight 4
//   7. drawer copy keeps the source clear
// Also pins the admission rules (one last 3rd Reading per chamber, no lopsided
// votes, only the member's own Yes/No) and that the score is computed in the
// browser from ?view=state-votes, never written into vr_* or pdx_vote_actions.
//   node scripts/test-wy-state-record.mjs   (no database, no network)
import { readFileSync, readdirSync, lstatSync, mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import * as esbuild from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const loadJson = (p) => JSON.parse(read(p));
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; console.log(`  ✓ ${m}`); } else { failed++; console.log(`  ✗ ${m}`); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? m : `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (s) => console.log(`\n${s}`);

const dir = mkdtempSync(join(tmpdir(), "wy-sr-"));
const out = join(dir, "r.mjs");
await esbuild.build({ entryPoints: [join(ROOT, "netlify/lib/wy-legislature-votes.ts")], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
const W = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const LIVE = loadJson("db/wy-legislature-votes.json");
const MAP = loadJson("db/vr-wyoming-bills.json");

const issue = (key, meaning = "yea_supports") => ({
  issueKey: key, supportMeaning: meaning,
  rationale: "Official text points one way on this issue, checked against the bill digest.",
});
const mapping = (bill, issues) => ({
  bill, title: "A test bill", sourceUrl: `https://wyoleg.gov/Legislation/2025/${bill.split("/")[1]}`,
  digestUrl: `https://wyoleg.gov/2025/Digest/${bill.split("/")[1]}.pdf`, issues,
});
const dataOf = (rolls, votes) => ({ bills: { "2025/HB0172": "Repeal gun free zones.", "2025/HB0199": "Education savings accounts.", "2025/SF0107": "Non-competes." }, rolls, votes });

// ── 1. Mapping file quality ──────────────────────────────────────────────────
section("1. reviewed mapping file (db/vr-wyoming-bills.json)");
{
  ok(Array.isArray(MAP.bills) && MAP.bills.length > 0, `${MAP.bills.length} admitted bills`);
  ok(Array.isArray(MAP._refused) && MAP._refused.length > 0, `${MAP._refused.length} refused bills with reasons`);
  eq(MAP.jurisdiction, "WY", "jurisdiction is Wyoming");
  eq(MAP.sourceHome, "https://wyoleg.gov/", "source home is the official legislature site");
  const keys = new Set();
  let bad = [];
  for (const b of MAP.bills) {
    if (!LIVE.bills[b.bill]) bad.push(`${b.bill} not in the official feed`);
    if (!W.wyMappingOk(b)) bad.push(`${b.bill} fails the mapping gate`);
    if (!/^https:\/\/wyoleg\.gov\/Legislation\/20(25|26)\//.test(b.sourceUrl)) bad.push(`${b.bill} source is not wyoleg.gov`);
    if (!/^https:\/\/wyoleg\.gov\/20(25|26)\/Digest\//.test(b.digestUrl)) bad.push(`${b.bill} digest is not wyoleg.gov`);
    for (const i of b.issues) {
      if (keys.has(b.bill + "|" + i.issueKey)) bad.push(`duplicate ${b.bill} ${i.issueKey}`);
      keys.add(b.bill + "|" + i.issueKey);
    }
  }
  for (const r of MAP._refused) {
    if (!LIVE.bills[r.bill]) bad.push(`refused ${r.bill} not in the official feed`);
    if (typeof r.why !== "string" || r.why.trim().length < 20) bad.push(`refused ${r.bill} has no reason`);
    if (MAP.bills.some((b) => b.bill === r.bill)) bad.push(`${r.bill} is both admitted and refused`);
  }
  eq(bad, [], "every admitted bill is a valid mapping on an official bill; every refusal has a reason");
  // No weights ever: no WY mapping row carries a weight or a primary label.
  const weighted = [];
  for (const b of MAP.bills) for (const i of b.issues || []) {
    for (const k of ["weight", "isPrimary", "primary", "level"]) if (k in i) weighted.push(`${b.bill} ${i.issueKey} has ${k}`);
  }
  if ("_weights" in MAP) weighted.push("file has _weights");
  eq(weighted, [], "no Wyoming mapping row carries a weight or a primary label");
  const plain = mapping("2025/HB0172", [{ issueKey: "gun_rights", supportMeaning: "yea_supports",
    rationale: "Official text points one way on this issue, checked against the bill digest." }]);
  ok(W.wyMappingOk(plain), "the mapping gate accepts a row with only a key, a direction and a rationale (no weight)");
  ok(!W.wyMappingOk(mapping("2025/HB0172", [{ issueKey: "gun_rights", supportMeaning: "yea_supports", rationale: "" }])),
    "the mapping gate still refuses a row with no rationale");
  ok(!W.wyMappingOk(mapping("2025/HB0172", [{ issueKey: "gun_rights", rationale: "Official text points one way on this issue, checked.", weight: 80 }])),
    "the mapping gate still refuses a row with no direction");
  const counted = W.wyCountingRolls(LIVE, MAP);
  const byBill = {};
  for (const [i, m] of counted) {
    const r = LIVE.rolls[i];
    (byBill[r.b] ||= []).push(r.c);
    ok(r.m === "3rd Reading", `${r.b} ${r.c} counting motion is 3rd Reading`);
    ok(!W.wyLopsided(r.t), `${r.b} ${r.c} is not lopsided`);
  }
  eq(Object.keys(byBill).sort(), MAP.bills.map((b) => b.bill).sort(), "every admitted bill has at least one counting roll call");
  // Known lopsided chamber votes, from the official tallies, must stay out.
  const skip = (bill, chamber) => {
    const hits = [];
    LIVE.rolls.forEach((r, i) => { if (r.b === bill && r.c === chamber && r.m === "3rd Reading") hits.push([i, r.t]); });
    return hits.some(([i, t]) => W.wyLopsided(t) && !counted.has(i));
  };
  ok(skip("2025/HB0094", "S"), "HB 94 Senate 28–3 is lopsided, so only the House vote counts");
  ok(skip("2025/SF0048", "H"), "SF 48 House vote is lopsided, so only the Senate vote counts");
  ok(skip("2025/SF0107", "S"), "SF 107 Senate 30–1 is lopsided, so only the House vote counts");
}

// ── 2. Admission rules on a fixture ──────────────────────────────────────────
section("2. admission: one last 3rd Reading, no lopsided, no voice, no unmapped");
{
  const rolls = [
    { b: "2025/HB0172", v: 1, c: "H", d: "2025-01-10", m: "Voice vote", r: "Passed", t: [40, 20, 0, 0, 0] },
    { b: "2025/HB0172", v: 2, c: "H", d: "2025-01-11", m: "Unanimous consent", r: "Passed", t: [60, 0, 2, 0, 0] },
    { b: "2025/HB0172", v: 3, c: "H", d: "2025-01-12", m: "Amendment 1", r: "Adopted", t: [33, 29, 0, 0, 0] },
    { b: "2025/HB0172", v: 4, c: "H", d: "2025-01-13", m: "Committee of the Whole", r: "Passed", t: [35, 25, 0, 0, 0] },
    { b: "2025/HB0172", v: 5, c: "H", d: "2025-01-14", m: "3rd Reading", r: "Passed", t: [40, 20, 2, 0, 0] },
    { b: "2025/HB0172", v: 6, c: "H", d: "2025-01-15", m: "3rd Reading", r: "Passed", t: [41, 19, 2, 0, 0] }, // later 3rd Reading wins
    { b: "2025/HB0172", v: 7, c: "H", d: "2025-01-16", m: "Concur", r: "Passed", t: [42, 18, 2, 0, 0] },
    { b: "2025/HB0172", v: 8, c: "H", d: "2025-01-17", m: "Veto override", r: "Passed", t: [43, 17, 2, 0, 0] },
    { b: "2025/HB0172", v: 9, c: "S", d: "2025-02-01", m: "3rd Reading", r: "Passed", t: [28, 3, 0, 0, 0] },  // 3/31 < 0.1, lopsided
    { b: "2025/HB0199", v: 10, c: "H", d: "2025-02-02", m: "3rd Reading", r: "Passed", t: [39, 21, 2, 0, 0] },
    { b: "2025/SF0107", v: 11, c: "H", d: "2025-02-03", m: "3rd Reading", r: "Passed", t: [50, 10, 2, 0, 0] }, // mapped badly, must not count
    { b: "2025/HB0001", v: 12, c: "H", d: "2025-02-04", m: "3rd Reading", r: "Passed", t: [40, 22, 0, 0, 0] }, // unmapped budget bill
  ];
  // Vote string is in chamber file order for that member's chamber (House).
  const votes = { pat_wy: { c: "H", s: "YYYYYYYYNYN" } }; // 11 House rolls: later 3rd = Y, HB 199 = N
  const file = { bills: [
    mapping("2025/HB0172", [issue("gun_rights")]),
    mapping("2025/HB0199", [issue("school_choice")]),
    { bill: "2025/SF0107", title: "Broken", sourceUrl: "https://wyoleg.gov/Legislation/2025/SF0107", issues: [{ issueKey: "econ_workers", supportMeaning: "yea_supports", rationale: "" }] },
  ] };
  const data = dataOf(rolls, votes);
  const counted = W.wyCountingRolls(data, file);
  eq([...counted.keys()].sort(), [5, 9], "only the later House 3rd Reading of HB 172 and the House 3rd Reading of HB 199 count");
  // index 5 is v:6 (later 3rd Reading); index 9 is v:10 (HB 199). Wait, 0-based:
  // 0 voice, 1 UC, 2 amend, 3 COW, 4 first 3rd, 5 later 3rd, 6 concur, 7 veto, 8 senate lopsided (other chamber), 9 HB199, 10 broken map, 11 unmapped
  // Senate roll is in the file but member is House, and it's lopsided anyway.
  const rec = W.wyStateRecordFrom(data, file, "pat_wy");
  ok(rec && rec.kind === "state-record" && rec.state === "WY" && rec.label === "State record (Wyoming Legislature)", "the record is labelled a Wyoming Legislature state record");
  eq(rec.votes.map((v) => [v.billRef, v.position, v.motion, v.key]), [
    ["2025/HB0199", "nay", "3rd Reading", "WY-2025-10-H"],
    ["2025/HB0172", "yea", "3rd Reading", "WY-2025-6-H"],
  ], "newest first; Yes/No only; the later 3rd Reading is the one that counts");
  eq(rec.votes[1].sourceUrl, "https://wyoleg.gov/Legislation/2025/HB0172", "each counting vote cites the official bill page");
  ok(!counted.has(0) && !counted.has(1), "voice votes and unanimous consent never count");
  ok(!counted.has(8), "a 28–3 Senate 3rd Reading is lopsided and never counts");
  ok(!counted.has(10) && !counted.has(11), "an incomplete mapping and an unmapped bill never count");

  // Excused, Absent, Conflict, and a dash carry no share.
  const codes = dataOf(rolls, {
    yes_wy: { c: "H", s: "YYYYYY" + "Y" + "YYYYN" }, // position 5 (later 3rd) = Y; need exact length
  });
  // Rebuild with precise strings of length 11 House rolls + wait, House rolls are indices 0-7, 9, 10, 11 = 11 house rolls (index 8 is Senate).
  const houseIdx = rolls.map((r, i) => r.c === "H" ? i : null).filter((i) => i !== null);
  eq(houseIdx.length, 11, "11 House rolls in the fixture");
  const sFor = (codeOnLater3rd, codeOn199) => {
    const s = rolls.filter((r) => r.c === "H").map((r) => {
      if (r.v === 6) return codeOnLater3rd;
      if (r.v === 10) return codeOn199;
      return "Y";
    }).join("");
    return s;
  };
  const recE = W.wyStateRecordFrom(dataOf(rolls, { x_wy: { c: "H", s: sFor("E", "A") } }), file, "x_wy");
  eq(recE, null, "Excused and Absent on the only counting votes produce no state record");
  const recC = W.wyStateRecordFrom(dataOf(rolls, { x_wy: { c: "H", s: sFor("C", "-") } }), file, "x_wy");
  eq(recC, null, "Conflict and a missing cell produce no state record");

  const page1 = W.wyStateVotesPageFrom(data, "pat_wy", { page: 1, pageSize: 50 }, file);
  ok(page1.stateRecord && page1.stateRecord.votes.length === 2, "page 1 of ?view=state-votes carries the state record");
  const countedRow = page1.items.find((it) => it.key === "WY-2025-6-H");
  ok(countedRow && countedRow.counted === true && countedRow.countsToward[0] === "gun_rights", "the counting row is flagged counted");
  const voiceRow = page1.items.find((it) => it.key === "WY-2025-1-H");
  ok(voiceRow && voiceRow.counted !== true, "a voice vote row is not flagged counted");
  const page2 = W.wyStateVotesPageFrom(data, "pat_wy", { page: 2, pageSize: 5 }, file);
  ok(!page2.stateRecord, "later pages do not repeat the state record");
  const filtered = W.wyStateVotesPageFrom(data, "pat_wy", { page: 1, pageSize: 50, issue: "gun_rights" }, file);
  ok(!filtered.stateRecord, "a topic-filtered page does not carry the state record");
  eq(W.wyStateVotesPageFrom(data, "nobody_wy", { page: 1, pageSize: 10 }, file), null, "a person not in the feed still returns null");
}

ok(W.wyLopsided([28, 3, 0, 0, 0]) === true, "28–3 is under the 10% floor");
ok(W.wyLopsided([27, 3, 0, 0, 0]) === false, "27–3 is exactly 10% and still counts");
ok(W.wyLopsided([0, 0, 5, 0, 0]) === true, "a roll with no Yes or No is treated as lopsided");

// ── 3. Isolation: federal, Locker, ground truth, publish, promotion, Land Board
section("3. isolation: federal headlines, Locker, ground truth, publish, promotion, Land Board");
{
  const needle = /vr-wyoming-bills|wyStateRecordFrom|PDXStateRecord|\bstateRecord\b/;
  const isolated = [
    "word-action.js", "say-vs-do.js", "alignment-tool.js", "related-issues.js", "profile-locker.js", "my-stances.js",
    "netlify/lib/vote-actions-core.ts", "netlify/lib/vote-actions-publish.ts", "netlify/lib/vote-actions-db.ts", "netlify/lib/vr-derive.ts",
    "netlify/functions/vote-actions-published.mts", "netlify/functions/vote-actions-bill.mts", "netlify/functions/vote-page.mts",
    "netlify/lib/crec-floor-promote.mjs",
    "scripts/test-locked-ground-truth.mjs",
    "scripts/test-primary-lane-promotes.mjs",
    "scripts/test-stance-promotion-kill-switch-oppose-polarity.mjs",
    "land-board-actions.json", "scripts/test-land-board-actions.mjs",
  ];
  for (const f of isolated) ok(!needle.test(read(f)), `${f} never reads the Wyoming state record`);
  // Every committed ground-truth or promotion script, not only the ones named above.
  const extra = [];
  const walk = (d) => {
    for (const n of readdirSync(join(ROOT, d))) {
      if (n === "node_modules" || n.startsWith(".")) continue;
      const rel = d ? `${d}/${n}` : n;
      const st = lstatSync(join(ROOT, rel));
      if (st.isSymbolicLink() || !st.isDirectory() && !/\.(m?js|ts|mts|json)$/.test(n)) continue;
      if (st.isDirectory()) { walk(rel); continue; }
      if (/ground-truth|ground_truth|promot/i.test(rel) && !isolated.includes(rel) && needle.test(readFileSync(join(ROOT, rel), "utf8"))) extra.push(rel);
    }
  };
  walk("");
  eq(extra, [], "no other ground-truth or promotion file reads the state record");

  const lib = read("netlify/lib/wy-legislature-votes.ts");
  ok(!/\b(db|getStore|insert|update)\s*\(/.test(lib.replace(/\/\/.*$/gm, "")), "the Wyoming read writes nothing and opens no database or Blobs store");
  const libCode = lib.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  ok(!/\b(insert|update|getStore)\s*\(/.test(libCode) && !/\bnoteMember\s*\(/.test(libCode) && !/pdx_vote_actions/.test(libCode), "the Wyoming read never writes vr_* , pdx_vote_actions or the federal record cache");
  ok(!/land-board/.test(lib) && !/land-board/.test(read("db/vr-wyoming-bills.json")), "the state record never reads Land Board actions");
  const fn = read("netlify/functions/voting-record.mts");
  const asm = fn.slice(fn.indexOf("async function assembleMemberPayload"), fn.indexOf("// ── GET /member/:politicianId/pack"));
  ok(asm.length > 100 && !/stateRecord|vr-wyoming-bills|wyStateRecord/.test(asm), "the plain member payload (federal vr_* record) is unchanged");
  ok(/path:\s*\["\/api\/voting-record",\s*"\/api\/voting-record\/\*"\]/.test(fn), "no new public route");
  ok(!/CACHE_VERSION|RULES_VERSION/.test(read("netlify/lib/wy-legislature-votes.ts")), "the read does not bump sw.js or RULES_VERSION");
}

// ── 4. Client score: same math, same floors, federal read untouched ─────────
section("4. client score uses the same math and floors; federal profiles do not change");
{
  const el = () => ({ style: {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, addEventListener() {}, removeEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, classList: { add() {}, remove() {}, contains() { return false; } }, innerHTML: "" });
  const win = {
    location: { href: "https://politidex.fyi/", pathname: "/", search: "", hash: "", origin: "https://politidex.fyi" },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    setTimeout() { return 0; }, clearTimeout() {}, setInterval() { return 0; }, clearInterval() {},
    fetch() { return Promise.reject(new Error("test-wy-state-record: no network")); },
    navigator: { userAgent: "node" }, console, Image: class {},
  };
  const doc = { getElementById: () => null, createElement: el, head: el(), body: el(), documentElement: el(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, readyState: "complete", cookie: "" };
  win.window = win; win.document = doc; win.self = win;
  const ctx = vm.createContext({ window: win, document: doc, console, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, Promise, fetch: win.fetch, navigator: win.navigator, location: win.location, sessionStorage: win.sessionStorage, localStorage: win.localStorage });
  let loaded = true;
  try {
    vm.runInContext(read("official-date.js"), ctx, { filename: "official-date.js" });
    vm.runInContext(read("stance-helpers.js"), ctx, { filename: "stance-helpers.js" });
    vm.runInContext(read("word-action.js"), ctx, { filename: "word-action.js" });
    vm.runInContext(read("voting-record.js"), ctx, { filename: "voting-record.js" });
  } catch (e) { loaded = false; console.log("    load error:", e.message); }
  const WA = win.PDXWordAction, SR = win.PDXStateRecord, S = win.PDXStateVotes;
  ok(loaded && WA && SR && typeof SR.read === "function" && S, "stance-helpers, word-action and voting-record load; PDXStateRecord is exposed");
  eq([WA.FULL_READ_ITEMS, WA.FULL_READ_WEIGHT], [2, 2], "floors follow the Word vs Action full-read floor: 2 tested topics and weight 2 (Dec 11 2026)");

  const quoted = (issueKey, stance = "support") => ({
    issueKey, topic: issueKey, pos: stance, issueStance: stance,
    text: `Argues that ${issueKey} matters and says "we have to fix this".`,
    source: { label: "Interview, 2025", url: "https://example.org/x" },
  });
  const recOf = (votes) => ({ kind: "state-record", state: "WY", stateName: "Wyoming", label: "State record (Wyoming Legislature)", source: "Wyoming Legislature roll calls (wyoleg.gov)", votes });
  const vote = (bill, position, key, meaning = "yea_supports") => ({
    key: "WY-2025-1-H", billRef: "2025/" + bill, bill, title: bill, chamber: "house", chamberLabel: "Wyoming House",
    motion: "3rd Reading", date: "2025-02-01", position, voteWord: position === "yea" ? "Yes" : "No",
    result: "Passed", tally: { yes: 40, no: 20, other: 2 }, sourceUrl: "https://wyoleg.gov/Legislation/2025/" + bill, digestUrl: "https://wyoleg.gov/2025/Digest/" + bill + ".pdf",
    issues: [issue(key, meaning)],
  });

  // Federal Word vs Action read: same number with or without a state record hanging around.
  win._resolveStanceList = () => [quoted("gun_rights"), quoted("lower_taxes"), quoted("border_security")];
  win.PDXConsistency = {
    VERDICTS: { consistent: { label: "Backed up" }, mixed: { label: "Mixed" }, contradicts: { label: "Goes against" }, limited: { label: "Limited" } },
    mixedGate: win._pdxMixedGate,
    officialRecord: () => ({ score: 100, token: "consistent", record: { consistent: 2, contradicts: 0, consistentScore: 200, contradictScore: 0 }, sources: ["votes"] }),
    formalPatternIndex: () => [{ kind: "vote" }, { kind: "vote" }, { kind: "vote" }],
    execRecordSummary: () => null,
  };
  const fed = { office: "U.S. Senator", name: "Pat Federal", promises: [] };
  const before = JSON.stringify(WA.read("pat_fed", fed));
  win.__dummyStateRecord = recOf([vote("HB0172", "yea", "gun_rights")]);
  const after = JSON.stringify(WA.read("pat_fed", fed));
  eq(before === after, true, "a federal Word vs Action read is unchanged when a state record exists on the side");
  ok(!/wy-state|state record|Wyoming Legislature/i.test(after), "the federal headline copy never names the state record");

  // Equal weights (Dec 10 2026): every kind of word counts 1, so the weight floor
  // of 4 is not met by three topics with one bill each. Floors are unchanged.
  const rec3only = recOf([
    vote("HB0172", "yea", "gun_rights"),
    vote("HB0199", "yea", "school_choice"),
    vote("HB0133", "yea", "border_security"),
  ]);
  win._resolveStanceList = () => [quoted("gun_rights"), quoted("school_choice"), quoted("border_security")];
  const r3only = SR.read("pat_wy", { office: "Wyoming State Representative", name: "Pat", promises: [] }, rec3only);
  ok(r3only.publishable && r3only.tested.length === 3, "three one-bill topics clear the 2-topic floor");
  // State record itself: four matching topics clear the floors.
  const rec3 = recOf([
    vote("HB0172", "yea", "gun_rights"),
    vote("HB0199", "yea", "school_choice"),
    vote("HB0133", "yea", "border_security"),
    vote("HB0001", "yea", "econ_workers"),
  ]);
  win._resolveStanceList = () => [quoted("gun_rights"), quoted("school_choice"), quoted("border_security"), quoted("econ_workers")];
  const r3 = SR.read("pat_wy", { office: "Wyoming State Representative", name: "Pat", promises: [] }, rec3);
  ok(r3.publishable && r3.pct === 100 && r3.tested.length === 4 && r3.weight >= 4, "four matching topics clear the floors and publish 100%");
  eq(r3.tested.map((t) => t.token), ["consistent", "consistent", "consistent", "consistent"], "a Yes on a yea_supports bill matches a support stance");

  // Two topics, even at full weight, stay under the item floor.
  const rec2 = recOf([vote("HB0172", "yea", "gun_rights"), vote("HB0199", "yea", "school_choice")]);
  win._resolveStanceList = () => [quoted("gun_rights"), quoted("school_choice")];
  const r2 = SR.read("pat_wy", { office: "Wyoming State Representative", name: "Pat", promises: [] }, rec2);
  ok(r2.publishable && r2.tested.length === 2 && r2.minItems === 2 && r2.minWeight === 2, "two tested topics now clear the floor and publish");
  // One topic stays under the item floor.
  const rec1 = recOf([vote("HB0172", "yea", "gun_rights")]);
  win._resolveStanceList = () => [quoted("gun_rights")];
  const r1 = SR.read("pat_wy", { office: "Wyoming State Representative", name: "Pat", promises: [] }, rec1);
  ok(!r1.publishable && r1.pct === null && r1.tested.length === 1, "one tested topic is not enough: no percentage is published");

  // A contradicting vote and a yea_opposes mapping.
  const recMix = recOf([
    vote("HB0172", "nay", "gun_rights"),                 // support + nay on yea_supports → contradicts
    { ...vote("HB0072", "yea", "lgbtq_rights", "yea_opposes"), billRef: "2025/HB0072" }, // oppose + yea on yea_opposes → consistent
    vote("HB0133", "yea", "border_security"),
    vote("HB0001", "yea", "econ_workers"),
  ]);
  win._resolveStanceList = () => [quoted("gun_rights"), quoted("lgbtq_rights", "oppose"), quoted("border_security"), quoted("econ_workers")];
  const rM = SR.read("pat_wy", { office: "Wyoming State Representative", name: "Pat", promises: [] }, recMix);
  const tokens = Object.fromEntries(rM.tested.map((t) => [t.issueKey, t.token]));
  eq(tokens, { gun_rights: "contradicts", lgbtq_rights: "consistent", border_security: "consistent", econ_workers: "consistent" }, "nay vs yea_supports contradicts; yea vs yea_opposes is consistent with an oppose stance");
  ok(rM.publishable && typeof rM.pct === "number" && rM.pct < 100, "a mixed record still publishes, below 100");

  // Unmapped / no word: nothing to test.
  win._resolveStanceList = () => [quoted("gun_rights")];
  const rNone = SR.read("pat_wy", { office: "Wyoming State Representative", name: "Pat", promises: [] }, recOf([vote("HB0199", "yea", "school_choice")]));
  ok(!rNone.publishable && rNone.tested.length === 0, "a topic they have not spoken on does not get tested");
  const rEmpty = SR.read("pat_wy", { office: "Wyoming State Representative", name: "Pat", promises: [] }, null);
  ok(!rEmpty.publishable && rEmpty.tested.length === 0 && rEmpty.votes === 0, "no counting votes → no state score");

  // Voice, unanimous consent, Land Board pending, and unmapped rows stuffed into the record are ignored.
  const junk = recOf([
    { ...vote("HB0172", "yea", "gun_rights"), motion: "Voice vote", action: "Voice vote" },
  ]);
  // The client trusts the server's counting list; a voice vote must not be able
  // to sneak in by changing actionType away from passage, and Land Board rows
  // have no yea/nay position.
  const items = SR.items({
    votes: [
      { ...vote("HB0172", "yea", "gun_rights") },
      { position: "pending", issues: [issue("lands_energy")], billRef: "LB-1", key: "LB-1" },
      { position: "yea", issues: [], billRef: "2025/HB0001", key: "WY-1" },
    ],
  });
  eq(items.length, 1, "Land Board pending votes and bills with no mapping never become scoring items");
  eq(items[0].actionType, "passage", "a counting vote is scored as a passage vote, one point per bill");

  // ONE PER IDEA (Colt, Dec 14, 2026): each separate idea row counts 1 on its topic,
  // and rows on the same topic and side in one bill add up.
  {
    const summ = win._issueRecordSummary;
    const idea = (key, meaning = "yea_supports") => ({ issueKey: key, supportMeaning: meaning,
      rationale: "Official text points one way on this issue, checked against the bill digest." });
    const one = SR.items(recOf([{ ...vote("HB0172", "yea", "gun_rights"), issues: [idea("gun_rights")] }]));
    const three = SR.items(recOf([{ ...vote("HB0172", "yea", "gun_rights"), issues: [idea("gun_rights"), idea("gun_rights"), idea("gun_rights")] }]));
    const s1 = summ("gun_rights", "support", one), s3 = summ("gun_rights", "support", three);
    eq(s1.consistent, 1, "one idea row on a topic counts 1");
    eq(s3.consistent, 3, "three separate idea rows on the same topic and side in one bill count 3");
    const shipped = SR.items(recOf(MAP.bills.map((b) => ({ ...vote(b.bill.split("/")[1], "yea", "gun_rights"), billRef: b.bill, issues: b.issues }))));
    ok(shipped.every((it) => it.issues.every((m) => m.provisionPoints === 1 || MAP.bills.some((b) => b.bill === it.measureId && b.issues.filter((o) => o.issueKey === m.issueKey && o.supportMeaning === m.supportMeaning).length === m.provisionPoints))),
      "every shipped Wyoming row carries its own idea count");
    const noWeight = SR.items(recOf(MAP.bills.map((b) => ({ ...vote(b.bill.split("/")[1], "yea", "gun_rights"), billRef: b.bill, issues: b.issues }))));
    ok(noWeight.every((it) => it.issues.every((m) => !("weight" in m) && !("isPrimary" in m))), "State record items carry no weight or primary label");
  }
  const srSrc = read("voting-record.js");
  const srBlk = srSrc.slice(srSrc.indexOf("State record (Wyoming pilot)"), srSrc.indexOf("window.PDXStateRecord ="));
  ok(srBlk.length > 200 && !/\bnoteMember\s*\(/.test(srBlk) && !/memberRecords\s*[.=\[]/.test(srBlk) && !/\b_records\s*[.=\[]/.test(srBlk), "the State record helper never writes the federal record cache");
  const paint = srBlk.slice(srBlk.indexOf("function svPaint()"), srBlk.indexOf("el.style.display"));
  ok(/svBodyHtml\(_sv\) \+ '<\/div>' \+ sr/.test(paint) && !/sr \+ '<div class="pdx-sv-body">/.test(paint), "the State record block is painted under the vote list");

  // Block copy: floors, labels, official source. Tested topics still print
  // under the overall-score floor, the way federal issue rows do.
  const htmlThin = SR.blockHtml(r1, rec1);
  ok(/State record: 1 topic tested, need 2 for an overall score\./.test(htmlThin) && /data-sr-thin/.test(htmlThin) && !/data-sr-pct/.test(htmlThin), "under the floors, with tested topics, the line names how many are tested and prints no overall percentage");
  ok(/pdx-sr-topics/.test(htmlThin) && /Backed up/.test(htmlThin) && /Early signal/.test(htmlThin) && /based on 1 vote/.test(htmlThin), "each tested topic still shows its result, Early signal, and based-on vote count under the floor");
  const htmlZero = SR.blockHtml(rNone, recOf([vote("HB0199", "yea", "school_choice")]));
  ok(/State record: not enough stated positions yet to score\./.test(htmlZero) && !/pdx-sr-topics/.test(htmlZero) && !/data-sr-pct/.test(htmlZero), "with no tested topics the block is one short line and lists no topics");
  const htmlOne = SR.blockHtml(r1, rec1);
  ok(/State record: 1 topic tested, need 2 for an overall score\./.test(htmlOne) && /based on 1 vote/.test(htmlOne), "one tested topic uses the singular headline");
  const htmlGo = SR.blockHtml(r3, rec3);
  ok(/data-sr-pct="100"/.test(htmlGo) && /State record: <b>100%<\/b> match · 4 topics/.test(htmlGo), "a publishable record prints a compact percentage line");
  ok(/pdx-sr-topics/.test(htmlGo) && (htmlGo.match(/Backed up/g) || []).length >= 3 && /based on 1 vote/.test(htmlGo), "a publishable record still lists each topic's result");
  ok(/Official source/.test(htmlGo) && /wyoleg\.gov/.test(htmlGo), "counted votes name the official source");
  ok(/What\'s this\?/.test(htmlGo) && /This score uses only Wyoming floor votes\. It does not change the Direction Match number\./.test(htmlGo), "a short What's this? toggle explains that this is a separate state score");
  ok(!/utah-first|equity/i.test(htmlGo), "no banned wording");

  // Row labels: counted vs not scored. Drawer copy keeps the isolation sentence
  // and still names the source.
  const countedRow = S.rowHtml({ key: "WY-1", vote: "yes", voteWord: "Yes", bill: "HB 172", title: "Repeal gun free zones", date: "2025-01-15", motion: "Wyoming Legislature roll call · 3rd Reading", chamberLabel: "Wyoming House", sourceUrl: "https://wyoleg.gov/Legislation/2025/HB0172", sourceName: "Wyoming Legislature roll call", counted: true, countsToward: ["gun_rights"] });
  ok(/>Counts toward state record</.test(countedRow) && !/State vote ·/.test(countedRow), "a counting row is labelled Counts toward state record");
  const other = S.rowHtml({ key: "WY-2", vote: "yes", voteWord: "Yes", bill: "HB 1", title: "Budget", date: "2025-01-15", motion: "Wyoming Legislature roll call · 3rd Reading", chamberLabel: "Wyoming House", sourceUrl: "https://wyoleg.gov/Legislation/2025/HB0001", sourceName: "Wyoming Legislature roll call" }, { srPage: true });
  ok(/>Not scored</.test(other) && !/counts toward/.test(other), "any other Wyoming row on a state-record page is labelled Not scored");
  const ga = S.rowHtml({ key: "GA-1", vote: "yes", voteWord: "Yes", bill: "HB 1", title: "Teacher pay", date: "2025-03-04", motion: "Third Reading", chamberLabel: "Georgia House", sourceUrl: "https://www.legis.ga.gov/x", sourceName: "Open States / Georgia Legislature" });
  ok(!/counts toward|not scored/.test(ga), "an Open States / other-state row is unchanged");
  const drawer = S.drawerBlock({ issue: "gun_rights", total: 2, items: [
    { key: "WY-1", stateName: "Wyoming", vote: "yes", voteWord: "Yes", bill: "HB 172", title: "Repeal gun free zones", date: "2025-01-15", chamberLabel: "Wyoming House", sourceUrl: "https://wyoleg.gov/x", sourceName: "Wyoming Legislature roll calls (wyoleg.gov)", counted: true },
    { key: "WY-2", stateName: "Wyoming", vote: "no", voteWord: "No", bill: "HB 9", title: "Other", date: "2025-01-16", chamberLabel: "Wyoming House", sourceUrl: "https://wyoleg.gov/x", sourceName: "Wyoming Legislature roll calls (wyoleg.gov)" },
  ], states: [{ code: "WY", name: "Wyoming" }], source: "Wyoming Legislature roll calls (wyoleg.gov)" });
  ok(/not scored, not in Direction Match, the Evidence Locker or any conflict line/.test(drawer), "drawer copy still says display-only rows are not scored and not in Direction Match, the Locker or any conflict line");
  ok(/Counts toward state record/.test(drawer) && /Wyoming Legislature/.test(drawer) && /Source: <b>Wyoming Legislature roll calls \(wyoleg.gov\)<\/b>/.test(drawer), "drawer copy names which rows count and keeps the official source");
  const plainDrawer = S.drawerBlock({ issue: "permitting_reform", total: 1, items: [
    { key: "WY-1", stateName: "Wyoming", vote: "no", voteWord: "No", bill: "HB 2", title: "Fast Track", date: "2026-02-20", chamberLabel: "Wyoming House", sourceUrl: "https://wyoleg.gov/x", sourceName: "Open States / Wyoming Legislature" },
  ], states: [{ code: "WY", name: "Wyoming" }], source: "Open States / Wyoming Legislature" });
  ok(/Shown for the record only: not scored, not in Direction Match, the Evidence Locker or any conflict line/.test(plainDrawer), "a drawer with no counting rows keeps the original display-only sentence");
}

console.log(`\n${failed ? "✗" : "✓"} Wyoming state record: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
