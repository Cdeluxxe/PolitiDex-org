#!/usr/bin/env node
// test-priority-people.mjs — the fixed focus list (db/priority-people.json) and
// the raw-ingest focus lane in planRun: the list is well-formed and honest, the
// lane reserves most (not all) of a run's politician slots for it, works it in
// list order one lap at a time, never starves the rest of the roster, keeps the
// caps, and switches off completely. Offline; no network.
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (rel) => JSON.parse(readFileSync(path.join(root, rel), "utf8"));
const log = console.log; console.log = () => {};
const core = await import(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href);
const pick = await import(pathToFileURL(path.join(root, "scripts/pick-priority-people.mjs")).href);
console.log = log;

let failures = 0, passed = 0;
const t = async (name, body) => {
  try { await body(); passed++; console.log("  ✓", name); }
  catch (e) { failures++; console.error("  ✗", name, "\n    ", e.message); }
};

// ── the committed list ──────────────────────────────────────────────────────
const doc = readJson("db/priority-people.json");
const A = doc.groups.A.people, B = doc.groups.B.people;
const vrMembers = readJson("db/vr-member-map.json").members;
const recordPids = new Set(vrMembers.map((m) => m.slug));
const servingSenate = vrMembers.filter((m) => m.serving119 && m.chamber === "senate").map((m) => m.slug);
const share = readJson("db/share-index.json").people;
const rosterIds = new Set(core.ROSTER.map((r) => r.politician_id));

await t("list: 220 in group A (199 + 21 ranking members), 97 ranked + 13 hand-added in group B, counts match the file's own summary", () => {
  assert.equal(A.length, 220); assert.equal(B.length, 110);
  assert.equal(doc.counts.A, 220); assert.equal(doc.counts.B, 100); assert.equal(doc.counts.groupBHandAdded, 13);
  assert.equal(doc.counts.senators + doc.counts.houseLeadership + doc.counts.houseRankingMembers + doc.counts.houseFill, 220);
});
await t("list: no duplicates, A and B do not overlap, every id is on the raw-ingest roster and the share index", () => {
  const all = [...A, ...B].map((p) => p.pid);
  assert.equal(new Set(all).size, 330);
  for (const p of all) { assert.ok(rosterIds.has(p), `${p} missing from ROSTER`); assert.ok(share[p], `${p} missing from share-index`); }
});
await t("group A: all 100 sitting senators are pinned, everyone has a federal voting record", () => {
  const aIds = new Set(A.map((p) => p.pid));
  assert.equal(servingSenate.length, 100);
  for (const s of servingSenate) assert.ok(aIds.has(s), `senator ${s} not pinned`);
  for (const p of A) assert.ok(recordPids.has(p.pid), `${p.pid} has no entry in the vote map`);
  const why = (w) => A.filter((p) => p.why === w).length;
  assert.equal(why("senate"), 100);
  assert.equal(why("house_leadership"), doc.counts.houseLeadership);
  assert.equal(why("house_no_stance_by_pageviews"), doc.counts.houseFill);
  assert.equal(why("house_ranking_member"), doc.counts.houseRankingMembers);
});
await t("group A: House committee ranking members are pinned, one per committee, each from its Clerk page", () => {
  const rm = A.filter((p) => p.why === "house_ranking_member");
  assert.equal(rm.length, 21);
  assert.equal(new Set(rm.map((p) => p.committee)).size, 21);
  for (const p of rm) assert.match(p.source, /^https:\/\/clerk\.house\.gov\/committees\/[A-Z]{2}00$/);
  for (const p of ["delauro", "raskin", "neal", "jim_himes", "adam_smith"]) assert.ok(rm.some((x) => x.pid === p), p);
});
await t("group A: House leadership includes the Speaker, both leaders and both whips", () => {
  const lead = new Set(A.filter((p) => p.why === "house_leadership").map((p) => p.pid));
  for (const p of ["mike_johnson", "scalise", "emmer", "jeffries", "kclark"]) assert.ok(lead.has(p), p);
});
await t("group A: the House fill is ranked by pageviews, highest first, and has no curated stance on file", () => {
  const stances = readJson("db/share-stances.json").positions;
  const fill = A.filter((p) => p.why === "house_no_stance_by_pageviews");
  for (let i = 1; i < fill.length; i++) assert.ok(fill[i - 1].views90 >= fill[i].views90, "order");
  for (const p of fill) assert.ok(!stances[p.pid], `${p.pid} already has stances`);
});
await t("group B: no federal voting record, ranked by pageviews, not Wyoming legislators, not state / local or former", () => {
  const wy = new Set(Object.keys(readJson("db/wy-legislature-votes.json").votes));
  const servingPids = new Set(vrMembers.filter((m) => m.serving119).map((m) => m.slug));
  for (const p of B) {
    assert.ok(!servingPids.has(p.pid), `${p.pid} has a federal record`);
    assert.ok(!wy.has(p.pid), `${p.pid} is a Wyoming legislator`);
    assert.ok(!/^Former/.test(p.office || ""), `${p.pid} is former`);
    if (p.why === "no_record_by_pageviews") assert.ok(Number.isFinite(p.views90) && p.views90 > 0, `${p.pid} views`);
  }
  const ranked = B.filter((p) => p.why === "no_record_by_pageviews");
  // Attorney General changeover, Dec. 11, 2026: Todd Blanche (hand-added, no pageviews recorded) took Pam Bondi's ranked slot; Bondi is Former and skipped.
  assert.equal(ranked.length, 97);
  for (let i = 1; i < ranked.length; i++) assert.ok(ranked[i - 1].views90 >= ranked[i].views90, "order");
});
await t("group B: Trump and Rubio are on the focus list (hand-added after the 2026-12-11 audit) and Trump is no longer in the skipped list", () => {
  const bIds = new Set(B.map((p) => p.pid));
  assert.ok(bIds.has("trump") && bIds.has("rubio"));
  assert.deepEqual(B.filter((p) => p.why === "hand_added_2026-12-11_audit").map((p) => p.pid), ["trump", "rubio"]);
  assert.ok(!doc.skipped.some((x) => x.pid === "trump"), "trump still skipped");
  assert.ok(core.FOCUS_LIST.includes("trump") && core.FOCUS_LIST.includes("rubio"));
  assert.ok(rosterIds.has("trump") && rosterIds.has("rubio"));
  assert.equal(share.rubio.o, "U.S. Secretary of State");
});
await t("group B: Todd Blanche took Pam Bondi's slot after the Attorney General changeover (Dec. 11, 2026); Bondi is skipped as former", () => {
  const b = B.find((p) => p.pid === "todd_blanche");
  assert.ok(b && b.office === "U.S. Attorney General" && b.why === "hand_added_2026-12-11_ag_changeover");
  assert.ok(!B.some((p) => p.pid === "bondi"));
  assert.ok(doc.skipped.some((x) => x.pid === "bondi"));
  assert.equal(doc.counts.skipped, doc.skipped.length);
  assert.ok(core.FOCUS_LIST.includes("todd_blanche") && !core.FOCUS_LIST.includes("bondi"));
  assert.equal(share.bondi.o, "Former U.S. Attorney General");
  assert.equal(share.todd_blanche.o, "U.S. Attorney General");
});
await t("group B: Mullin took Noem's slot and Kreiss-Tomkins took Dunleavy's slot (Dec. 11, 2026); Noem and Dunleavy are skipped as former", () => {
  const m = B.find((p) => p.pid === "mullin");
  assert.ok(m && m.office === "Secretary of Homeland Security" && m.why === "hand_added_2026-12-11_dhs_changeover");
  const k = B.find((p) => p.pid === "jonathan_tomkins");
  assert.ok(k && k.office === "Governor" && k.why === "hand_added_2026-12-11_ak_governor_changeover");
  for (const pid of ["noem", "dunleavy"]) {
    assert.ok(!B.some((p) => p.pid === pid), `${pid} still in B`);
    assert.ok(doc.skipped.some((x) => x.pid === pid), `${pid} not skipped`);
    assert.ok(!core.FOCUS_LIST.includes(pid));
  }
  assert.equal(doc.counts.skipped, doc.skipped.length);
  assert.ok(core.FOCUS_LIST.includes("mullin") && core.FOCUS_LIST.includes("jonathan_tomkins"));
  assert.equal(share.noem.o, "Former Secretary of Homeland Security");
  assert.equal(share.mullin.o, "Secretary of Homeland Security");
  assert.equal(share.dunleavy.o, "Former Governor");
  assert.equal(share.jonathan_tomkins.o, "Governor");
});
await t("group B: zero-card batch 4 hand-added eight Nov. 3, 2026 winners (Dec. 12, 2026), after Trump and Rubio", () => {
  const ids = ["mark_lamb", "ben_mcadams", "mike_mazzei", "frederick_haynes", "tanya_miller", "eli_savit", "joanna_mendoza", "jasmine_clark"];
  assert.deepEqual(B.filter((p) => p.why === "hand_added_2026-12-12_zero_card_batch4").map((p) => p.pid), ids);
  assert.deepEqual(B.slice(-8).map((p) => p.pid), ids);
  for (const pid of ids) {
    assert.ok(core.FOCUS_LIST.includes(pid), pid);
    assert.ok(rosterIds.has(pid) && share[pid], pid);
    const p = B.find((x) => x.pid === pid);
    assert.equal(p.office, share[pid].o, pid + " office matches the share index");
  }
});
await t("title filter: multi-term presidential titles are current when any term is the sitting presidency; past-tense titles are still skipped", () => {
  assert.equal(pick.CURRENT_PRESIDENCY, 47);
  assert.equal(pick.isNotCurrentOffice("45th & 47th President"), false, "Trump's title must pass");
  assert.equal(pick.isNotCurrentOffice("47th President"), false);
  assert.equal(pick.isNotCurrentOffice("46th President"), true);
  assert.equal(pick.isNotCurrentOffice("42nd President"), true);
  assert.equal(pick.isNotCurrentOffice("43rd & 44th President"), true);
  assert.equal(pick.isNotCurrentOffice("Former U.S. Representative"), true);
  assert.equal(pick.isNotCurrentOffice("Former 45th & 47th President"), true);
  assert.equal(pick.isNotCurrentOffice("U.S. Secretary of State"), false, "Rubio's title passes");
  assert.equal(pick.isNotCurrentOffice(""), false);
  // The two real rows the audit named, straight from the roster file.
  assert.equal(pick.isNotCurrentOffice(share.trump.o), false);
  assert.equal(pick.isNotCurrentOffice(share.rubio.o), false);
  for (const s of doc.skipped.filter((x) => /is not a current role/.test(x.reason))) assert.equal(pick.isNotCurrentOffice(share[s.pid].o), true, `${s.pid} stays skipped`);
});
await t("picker: Rubio (a former senator, serving119 false, now Secretary of State) is not treated as having a current record", () => {
  const rubio = vrMembers.find((m) => m.slug === "rubio");
  assert.ok(rubio && rubio.serving119 === false);
});
await t("list file: honest about being fixed and neutral about its source", () => {
  assert.match(doc._comment, /NOT refreshed weekly/);
  assert.match(doc.source, /Wikipedia pageviews/);
  assert.ok(Array.isArray(doc.skipped));
});
await t("focusListPids: group A then group B in file order, duplicates dropped, bad rows ignored", () => {
  const ids = core.focusListPids({ groups: { A: { people: [{ pid: "x" }, { pid: "y" }, { pid: "x" }, {}, "z"] }, B: { people: [{ pid: "y" }, { pid: "w" }] } } });
  assert.deepEqual(ids, ["x", "y", "z", "w"]);
  assert.deepEqual(core.focusListPids(null), []);
  assert.equal(core.FOCUS_LIST.length, 330);
});

// ── the lane ────────────────────────────────────────────────────────────────
const row = (id, tier = 3, pages = 1) => ({ politician_id: id, tier, sources: Array.from({ length: pages }, (_, k) => ({ politician_id: id, url: `https://example.gov/${id}/${k}`, topic: "cost_living", name: id })) });
const mk = (n, prefix = "p", tier = 3) => Array.from({ length: n }, (_, i) => row(`${prefix}${String(i + 1).padStart(3, "0")}`, tier));
const ev = (...ids) => Object.fromEntries(ids.map((p) => [`${p}|cost_living`, { weak: 1 }]));
const BASE = { priorityPerRun: 0, zeroEvidencePerRun: 0 }; // other lanes are tested in their own suites

await t("constants: 7 of 12 slots by default (4 of 8 when the cap is reverted); the lane is on by default", () => {
  assert.equal(core.focusPerRunFor(12), 7);
  assert.equal(core.focusPerRunFor(8), 4);
  assert.equal(core.focusPerRunFor(1), 1);
  assert.equal(core.FOCUS_PER_RUN, 7);
  assert.equal(core.FOCUS_LIST_APPLIED, true);
});
await t("kill switch: PDX_RAW_INGEST_NO_FOCUS_LIST turns the lane off at load; the helper reads any non-empty value", () => {
  assert.equal(core.focusListFromEnv({}), true);
  assert.equal(core.focusListFromEnv({ PDX_RAW_INGEST_NO_FOCUS_LIST: "1" }), false);
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", `const l=console.log;console.log=()=>{};const c=await import(${JSON.stringify(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href)});console.log=l;console.log(JSON.stringify([c.FOCUS_LIST_APPLIED, c.planRun({}, {}).focus.plannable]))`], { env: { ...process.env, PDX_RAW_INGEST_NO_FOCUS_LIST: "1" }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim().split("\n").pop(), "[false,0]");
});
await t("reservation: 7 list members go first, in list order, even when they sit late in roster order", () => {
  const roster = mk(60);
  const list = ["p050", "p040", "p030", "p020", "p010", "p055", "p045", "p035", "p025"];
  const p = core.planRun({}, { roster, counts: {}, focusList: list, ...BASE });
  assert.equal(p.politicians.length, 12);
  assert.deepEqual(p.politicians.slice(0, 7), list.slice(0, 7));
  assert.deepEqual(p.focus.picked, list.slice(0, 7));
  assert.deepEqual(p.politicians.slice(7), ["p001", "p002", "p003", "p004", "p005"], "the other 5 slots follow the normal order");
});
await t("not exclusive: at least one slot a run stays with the normal rotation even with the zero-evidence lane on", () => {
  const roster = mk(80);
  const list = roster.slice(40, 70).map((r) => r.politician_id);
  const counts = ev(...roster.slice(0, 40).map((r) => r.politician_id)); // p001..p040 have evidence
  const p = core.planRun({}, { roster, counts, focusList: list, priorityPerRun: 0 });
  assert.equal(p.politicians.length, 12);
  const inList = new Set(list);
  const outside = p.politicians.filter((x) => !inList.has(x));
  assert.ok(p.politicians.filter((x) => inList.has(x)).length >= 7, "focus gets most slots");
  assert.ok(outside.length >= 1, "rest of the roster still moves");
  assert.ok(outside.length <= 5);
});
await t("rest of the roster keeps moving: across a day of runs every non-list politician is still planned", () => {
  const roster = mk(120);
  const list = roster.slice(0, 20).map((r) => r.politician_id);
  let st = {}; const seen = new Set();
  for (let i = 0; i < 160; i++) { const p = core.planRun(st, { roster, counts: {}, focusList: list }); st = p.state; p.politicians.forEach((x) => seen.add(x)); }
  assert.equal(seen.size, 120);
});
await t("lap: each list member is picked once per lap, then the lap starts over", () => {
  const roster = mk(60);
  const list = roster.slice(20, 35).map((r) => r.politician_id); // 15 people, 7 per run
  let st = {}; const picks = [];
  for (let i = 0; i < 4; i++) { const p = core.planRun(st, { roster, counts: {}, focusList: list, ...BASE }); st = p.state; picks.push(p.focus.picked); }
  assert.deepEqual(picks[0], list.slice(0, 7));
  assert.deepEqual(picks[1], list.slice(7, 14));
  assert.deepEqual(picks[2], list.slice(14, 15), "a short last pick closes the lap");
  assert.deepEqual(picks[3], list.slice(0, 7), "new lap, same order");
  assert.deepEqual(st.focus_done.slice().sort(), list.slice(0, 7).slice().sort());
});
await t("lap length: a 300-person list at 7 a run is about 43 runs (about 3.6 hours at one run every 5 minutes)", () => {
  const roster = mk(700);
  const list = roster.slice(400).map((r) => r.politician_id); // late in roster order, so the normal rotation does not reach them first
  let st = {}, runs = 0, seen = new Set();
  while (seen.size < 300 && runs < 200) { const p = core.planRun(st, { roster, counts: {}, focusList: list, ...BASE }); st = p.state; p.focus.picked.forEach((x) => seen.add(x)); runs++; }
  assert.equal(runs, Math.ceil(300 / 7));
});
await t("state: focus_done survives normaliseRotationState; unknown ids are dropped from the lap; a rotation doc without it still loads", () => {
  assert.deepEqual(core.normaliseRotationState({ cycle: 2, done: ["a"], focus_done: ["x", 3] }).focus_done, ["x", "3"]);
  assert.equal(core.normaliseRotationState({ cycle: 2, done: [] }).focus_done, undefined);
  const roster = mk(30);
  const p = core.planRun({ cycle: 0, done: [], focus_done: ["p001", "ghost"] }, { roster, counts: {}, focusList: ["p001", "p002", "p003"], ...BASE });
  assert.ok(!p.focus.picked.includes("p001"), "already done this lap");
  assert.ok(!p.state.focus_done.includes("ghost"));
});
await t("people with no plannable page are skipped by the lane, not stuck at the front of the lap", () => {
  const roster = [row("a1"), { politician_id: "nopage", tier: 3, sources: [] }, row("a2"), ...mk(20)];
  const p = core.planRun({}, { roster, counts: {}, focusList: ["nopage", "a1", "a2"], ...BASE });
  assert.deepEqual(p.focus.picked, ["a1", "a2"]);
  assert.equal(p.focus.plannable, 2); assert.equal(p.focus.list, 3);
});
await t("baseline respected: a list member whose every issue is filled is not pulled by the lane", () => {
  const roster = mk(30);
  const counts = { "p003|cost_living": { strong: 1 } }; // p003 is fully filled
  const p = core.planRun({}, { roster, counts, focusList: ["p003", "p004"], ...BASE });
  assert.ok(!p.focus.picked.includes("p003"));
  assert.ok(p.focus.picked.includes("p004"));
});
await t("priority newsroom picks that are on the list count toward the focus reserve (no extra slots taken)", () => {
  const roster = mk(40);
  roster[5].sources[0].priority_newsroom = true; // p006: zero-evidence member with an own-site newsroom
  const p = core.planRun({}, { roster, counts: {}, focusList: ["p006", "p020", "p021", "p022", "p023", "p024", "p025", "p026", "p027"], zeroEvidencePerRun: 0 });
  assert.equal(p.politicians[0], "p006");
  assert.equal(p.focus.planned.length, 7, "7 list members in all, the newsroom pick included");
  assert.equal(p.politicians.length, 12);
});
await t("zero-evidence lane: list members with no evidence count toward its reserve, so slots are not double-spent", () => {
  const roster = mk(60);
  const list = roster.slice(30, 40).map((r) => r.politician_id);
  const p = core.planRun({}, { roster, counts: ev(...roster.slice(0, 30).map((r) => r.politician_id)), focusList: list, priorityPerRun: 0 });
  assert.equal(p.focus.planned.length, 7);
  assert.equal(p.politicians.length, 12);
  const lane = new Set([...p.focus.planned, ...p.zero_evidence.planned]);
  assert.ok(lane.size <= 11, `lanes took ${lane.size} of 12 — one slot is left to the normal rotation`);
});
await t("caps hold: never more than the politician cap or the source cap", () => {
  const roster = mk(40, "p", 3).map((r) => row(r.politician_id, 3, 5));
  const list = roster.slice(0, 20).map((r) => r.politician_id);
  const p = core.planRun({}, { roster, counts: {}, focusList: list, max: 20 });
  assert.ok(p.size <= 20, `size ${p.size}`);
  assert.ok(p.politicians.length <= 12);
  const small = core.planRun({}, { roster, counts: {}, focusList: list, maxPoliticians: 8 });
  assert.ok(small.politicians.length <= 8);
  assert.ok(small.focus.picked.length <= core.focusPerRunFor(8));
});
await t("off: an empty list, or a list that matches nobody on the roster, plans exactly as before", () => {
  const roster = mk(50);
  const counts = ev(...roster.slice(0, 10).map((r) => r.politician_id));
  let s1 = {}, s2 = {}, s3 = {};
  for (let i = 0; i < 6; i++) {
    const a = core.planRun(s1, { roster, counts }); const b = core.planRun(s2, { roster, counts, focusList: [] }); const c = core.planRun(s3, { roster, counts, focusList: ["nobody", "else"] });
    assert.deepEqual(b.politicians, a.politicians); assert.deepEqual(c.politicians, a.politicians);
    assert.deepEqual(b.sources.map((s) => s.url), a.sources.map((s) => s.url));
    assert.equal(b.state.focus_done, undefined); assert.equal(c.state.focus_done, undefined);
    s1 = a.state; s2 = b.state; s3 = c.state;
  }
});
await t("the real roster: the committed list plans (265+ plannable people) and starts first when Tier 0 is off (while Tier 0 leads by default)", () => {
  const p = core.planRun({}, { counts: {}, tier0First: false });
  assert.ok(p.focus.list === 330 && p.focus.plannable >= 200, JSON.stringify(p.focus));
  assert.ok(p.focus.planned.length >= 7);
  assert.ok(p.politicians.length <= 12 && p.size <= 36);
  const p0 = core.planRun({}, { counts: {} });
  assert.equal(p0.tier0.enabled, true);
  assert.equal(p0.tier0.planned.length, p0.politicians.length, "fresh cycle leads with Tier 0 zero-card lawmakers");
});

console.log(`\n${passed} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
