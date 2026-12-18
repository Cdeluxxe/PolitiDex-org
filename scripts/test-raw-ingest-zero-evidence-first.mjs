#!/usr/bin/env node
// test-raw-ingest-zero-evidence-first.mjs — E3: planRun reserves up to
// ZERO_EVIDENCE_PER_RUN of a run's politician slots for politicians who have a
// plannable source but no Locker evidence, keeps the caps, falls back to the
// normal order, rotates (no starvation) and can be switched off.
// These tests cover the planner lanes that existed before the focus list (db/priority-people.json),
// so they run with the focus lane off; scripts/test-priority-people.mjs covers the lane itself.
process.env.PDX_RAW_INGEST_NO_FOCUS_LIST = "1";
process.env.PDX_RAW_INGEST_NO_TIER0 = "1";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const log = console.log; console.log = () => {};
const core = await import(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href);
console.log = log;

let failures = 0, passed = 0;
const t = async (name, body) => {
  try { await body(); passed++; console.log("  ✓", name); }
  catch (e) { failures++; console.error("  ✗", name, "\n    ", e.message); }
};

// Synthetic roster: p01..pNN, one tier-3 page each (a few pages for some).
const row = (id, tier = 3, pages = 1) => ({ politician_id: id, tier, sources: Array.from({ length: pages }, (_, k) => ({ politician_id: id, url: `https://example.gov/${id}/${k}`, topic: "cost_living", name: id })) });
const mkRoster = (n, tier = 3) => Array.from({ length: n }, (_, i) => row(`p${String(i + 1).padStart(2, "0")}`, tier));
// weak:1 is evidence but below the baseline (3 weak), so these politicians stay "open" (band 0) like most real ones.
const ev = (...ids) => Object.fromEntries(ids.map((p) => [`${p}|cost_living`, { weak: 1 }]));
const BASE = { priorityPerRun: 0 }; // the newsroom lane is tested in its own suite

await t("constants: 4 reserved of 12 by default, kill switch is on by default", () => {
  assert.equal(core.MAX_POLITICIANS_PER_RUN_DEFAULT, 12);
  assert.equal(core.MAX_POLITICIANS_PER_RUN_REVERT, 8);
  assert.equal(core.MAX_POLITICIANS_PER_RUN, 12);
  assert.equal(core.ZERO_EVIDENCE_PER_RUN, 4);
  assert.equal(core.ZERO_EVIDENCE_FIRST_APPLIED, true);
});

await t("pidsWithEvidence: any strong or weak item counts, mentions do not", () => {
  const s = core.pidsWithEvidence({ "a|x": { strong: 1 }, "b|x": { weak: 1 }, "c|x": { weak: 0, strong: 0 }, "d|y": {} });
  assert.deepEqual([...s].sort(), ["a", "b"]);
});

await t("reservation: 4 zero-evidence politicians go first even when later in roster order", () => {
  const roster = mkRoster(20);
  const counts = ev(...roster.slice(0, 10).map((r) => r.politician_id)); // p01..p10 have evidence
  const p = core.planRun({}, { roster, counts, ...BASE });
  assert.equal(p.politicians.length, 12);
  assert.deepEqual(p.zero_evidence.planned, ["p11", "p12", "p13", "p14"]);
  assert.deepEqual(p.politicians.slice(0, 4), ["p11", "p12", "p13", "p14"], "lane first");
  assert.deepEqual(p.politicians.slice(4), ["p01", "p02", "p03", "p04", "p05", "p06", "p07", "p08"], "normal order for the other slots");
});

await t("tier then roster order inside the lane", () => {
  const roster = [row("t3a", 3), row("t2a", 2), row("t3b", 3), row("t1a", 1), row("t3c", 3), row("t2b", 2)];
  const p = core.planRun({}, { roster, counts: {}, ...BASE });
  assert.deepEqual(p.zero_evidence.planned, ["t1a", "t2a", "t2b", "t3a"]);
});

await t("fallback: nobody qualifies → identical to the normal order", () => {
  const roster = mkRoster(20);
  const counts = ev(...roster.map((r) => r.politician_id));
  const on = core.planRun({}, { roster, counts, ...BASE });
  const off = core.planRun({}, { roster, counts, ...BASE, zeroEvidencePerRun: 0 });
  assert.deepEqual(on.zero_evidence.planned, []);
  assert.deepEqual(on.politicians, off.politicians);
  assert.deepEqual(on.sources.map((s) => s.url), off.sources.map((s) => s.url));
});

await t("fallback: fewer qualifying than reserved → unused slots use the normal order", () => {
  const roster = mkRoster(20);
  const counts = ev(...roster.filter((r) => r.politician_id !== "p15").map((r) => r.politician_id));
  const p = core.planRun({}, { roster, counts, ...BASE });
  assert.deepEqual(p.zero_evidence.planned, ["p15"]);
  assert.equal(p.politicians.length, 12);
  assert.deepEqual(p.politicians, ["p15", "p01", "p02", "p03", "p04", "p05", "p06", "p07", "p08", "p09", "p10", "p11"]);
});

await t("only plannable rows: a roster row with no source is never picked", () => {
  const roster = [{ politician_id: "nosrc", tier: 1, sources: [] }, ...mkRoster(6)];
  const p = core.planRun({}, { roster, counts: {}, ...BASE });
  assert.ok(!p.politicians.includes("nosrc"));
  assert.ok(!p.zero_evidence.planned.includes("nosrc"));
});

await t("kill switch: zeroEvidencePerRun 0 restores the old order exactly; env switch is read at load", () => {
  const roster = mkRoster(20);
  const counts = ev(...roster.slice(0, 10).map((r) => r.politician_id));
  const off = core.planRun({}, { roster, counts, ...BASE, zeroEvidencePerRun: 0 });
  assert.deepEqual(off.politicians, ["p01", "p02", "p03", "p04", "p05", "p06", "p07", "p08", "p09", "p10", "p11", "p12"]);
  assert.deepEqual(off.zero_evidence.planned, []);
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", `const c = await import(${JSON.stringify(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href)}); console.error(JSON.stringify([c.ZERO_EVIDENCE_FIRST_APPLIED, c.planRun({}, { roster: ${JSON.stringify(roster)}, counts: ${JSON.stringify(counts)}, priorityPerRun: 0 }).politicians.slice(0, 3)]))`], { env: { ...process.env, PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST: "1" }, encoding: "utf8" });
  assert.deepEqual(JSON.parse(r.stderr.trim().split("\n").pop()), [false, ["p01", "p02", "p03"]]);
});

await t("caps: total politicians ≤ 12, sources ≤ 36 and ≤ 6 per politician, even with big zero-evidence rows", () => {
  const roster = Array.from({ length: 30 }, (_, i) => row(`q${String(i + 1).padStart(2, "0")}`, 3, 9));
  const p = core.planRun({}, { roster, counts: {}, ...BASE });
  assert.ok(p.politicians.length <= core.MAX_POLITICIANS_PER_RUN);
  assert.ok(p.size <= core.MAX_SOURCES_PER_RUN);
  for (const pid of p.politicians) assert.ok([...p.sources, ...p.patterns].filter((s) => s.politician_id === pid).length <= core.MAX_SOURCES_PER_POLITICIAN, pid);
  const small = core.planRun({}, { roster, counts: {}, ...BASE, max: 10 });
  assert.ok(small.size <= 10);
  const cap = core.planRun({}, { roster: mkRoster(30), counts: {}, ...BASE, maxPoliticians: 2 });
  assert.equal(cap.politicians.length, 2);
  assert.ok(cap.zero_evidence.planned.length <= 2);
});

await t("no starvation: with-evidence politicians are planned every cycle, and every politician once per cycle", () => {
  const roster = mkRoster(120);
  // Evidence on the first 100; the last 20 are zero-evidence and stay zero (their pages yield nothing).
  // A longer roster keeps the "sooner than the plain order" gap visible at 12 per run
  // (the last 20 would otherwise sit in the final two runs either way).
  const counts = ev(...roster.slice(0, 100).map((r) => r.politician_id));
  let st = { cycle: 0, done: [] };
  const seen = new Map();
  let runs = 0, firstWithEvidence = null;
  for (; runs < 120 && st.cycle === 0; runs++) {
    const p = core.planRun(st, { roster, counts, ...BASE });
    if (p.cycle !== 0) break; // the planner moved on to the next cycle
    assert.ok(p.politicians.length > 0 && p.politicians.length <= 12);
    // with-evidence politicians get at least 5 slots from the normal rotation until the lane empties (8 of 12 are normal)
    if (st.cycle === 0 && p.zero_evidence.planned.length) assert.ok(p.politicians.filter((x) => !p.zero_evidence.planned.includes(x)).length >= 5 || p.politicians.length < 12);
    for (const pid of p.politicians) { assert.ok(!seen.has(pid), `${pid} planned twice in one cycle`); seen.set(pid, runs); }
    if (firstWithEvidence === null && p.politicians.some((x) => counts[`${x}|cost_living`])) firstWithEvidence = runs;
    st = p.state;
  }
  assert.equal(firstWithEvidence, 0, "with-evidence politicians are in the very first run");
  assert.equal(seen.size, 120, "everyone planned exactly once in the cycle");
  // Lane order: the 20 zero-evidence politicians are all reached in the first 5 runs (20 / 4), vs. the last two runs of 12 without the lane.
  const lastZero = Math.max(...roster.slice(100).map((r) => seen.get(r.politician_id)));
  assert.ok(lastZero <= 4, `zero-evidence politicians done by run ${lastZero}`);
  const offSeen = new Map(); let s2 = { cycle: 0, done: [] };
  for (let i = 0; i < 120; i++) { const p = core.planRun(s2, { roster, counts, ...BASE, zeroEvidencePerRun: 0 }); if (p.cycle !== 0) break; p.politicians.forEach((x) => offSeen.set(x, i)); s2 = p.state; }
  assert.ok(Math.max(...roster.slice(100).map((r) => offSeen.get(r.politician_id))) > lastZero, "lane reaches them sooner than the plain order");
});

await t("rotation: a zero-evidence politician who stays at zero is retried next cycle, not every run", () => {
  const roster = mkRoster(30);
  let st = { cycle: 0, done: [] };
  const hits = {};
  for (let i = 0; i < 30; i++) { const p = core.planRun(st, { roster, counts: {}, ...BASE }); p.politicians.forEach((x) => (hits[`${p.cycle}:${x}`] = (hits[`${p.cycle}:${x}`] || 0) + 1)); st = p.state; }
  assert.ok(Object.values(hits).every((n) => n === 1), "once per cycle");
  assert.ok(st.cycle >= 6, `cycled ${st.cycle} times`);
});

await t("newsroom lane preserved: its picks come first and count toward the reserved 4", () => {
  const nr = core.OWN_SITE_NEWSROOMS.map((s) => s.politician_id);
  const p = core.planRun({}, { counts: {} });
  assert.equal(p.priority.planned.length, 2);
  assert.deepEqual(p.politicians.slice(0, 2), p.priority.planned);
  assert.ok(p.priority.planned.every((x) => nr.includes(x)));
  assert.equal(p.zero_evidence.picked.length, 2, "lane tops up to 4 in total");
  // The real roster's first rows often have enough pages that the 36-source cap
  // binds before all 12 politician slots fill; the politician cap still holds.
  assert.ok(p.politicians.length <= 12 && p.politicians.length >= 4);
  assert.ok(p.size <= 36);
  const noNr = core.planRun({}, { counts: {}, priorityPerRun: 0 });
  assert.equal(noNr.zero_evidence.picked.length, 4);
  const off = core.planRun({}, { counts: {}, zeroEvidencePerRun: 0 });
  assert.deepEqual(off.priority.planned, p.priority.planned, "newsroom picks do not depend on the lane");
});

await t("planning stays cheap on the real roster with a large counts map", () => {
  const counts = {};
  core.ROSTER.slice(0, 1500).forEach((r, i) => { counts[`${r.politician_id}|cost_living`] = { strong: 1 }; counts[`${r.politician_id}|health`] = { weak: 1 }; });
  const t0 = Date.now();
  for (let i = 0; i < 20; i++) core.planRun({ cycle: 0, done: [] }, { counts });
  const ms = (Date.now() - t0) / 20;
  assert.ok(ms < 400, `${ms} ms per planRun`);
});


await t("env switch: PDX_RAW_INGEST_MAX_POLITICIANS=8 reverts the cap to 8 and the zero-evidence reserve to 3", () => {
  const roster = mkRoster(20);
  const counts = ev(...roster.slice(0, 10).map((r) => r.politician_id));
  const href = pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", `const c = await import(${JSON.stringify(href)}); const p = c.planRun({}, { roster: ${JSON.stringify(roster)}, counts: ${JSON.stringify(counts)}, priorityPerRun: 0 }); console.error(JSON.stringify({ cap: c.MAX_POLITICIANS_PER_RUN, zero: c.ZERO_EVIDENCE_PER_RUN, politicians: p.politicians, planned: p.zero_evidence.planned }));`], { env: { ...process.env, PDX_RAW_INGEST_MAX_POLITICIANS: "8" }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stderr.trim().split("\n").pop());
  assert.equal(out.cap, 8);
  assert.equal(out.zero, 3);
  assert.equal(out.politicians.length, 8);
  assert.deepEqual(out.planned, ["p11", "p12", "p13"]);
  assert.deepEqual(out.politicians, ["p11", "p12", "p13", "p01", "p02", "p03", "p04", "p05"]);
});

await t("rotation advances by 12: a 24-row roster is finished in exactly 2 runs, then the next cycle starts", () => {
  const roster = mkRoster(24);
  const counts = ev(...roster.map((r) => r.politician_id));
  const p1 = core.planRun({}, { roster, counts, ...BASE });
  assert.equal(p1.politicians.length, 12);
  assert.deepEqual(p1.politicians, roster.slice(0, 12).map((r) => r.politician_id));
  assert.equal(p1.state.done.length, 12);
  assert.equal(p1.cycle, 0);
  const p2 = core.planRun(p1.state, { roster, counts, ...BASE });
  assert.equal(p2.politicians.length, 12);
  assert.deepEqual(p2.politicians, roster.slice(12).map((r) => r.politician_id));
  assert.equal(p2.cycle, 0);
  assert.equal(p2.state.done.length, 24);
  const p3 = core.planRun(p2.state, { roster, counts, ...BASE });
  assert.equal(p3.cycle, 1, "next cycle begins once everyone has been planned");
  assert.equal(p3.politicians.length, 12);
  assert.deepEqual(p3.politicians, roster.slice(0, 12).map((r) => r.politician_id));
});

await t("env switch: invalid or over-max PDX_RAW_INGEST_MAX_POLITICIANS values stay at 12", () => {
  const href = pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href;
  for (const val of ["0", "99", "nope", "  "]) {
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", `const c = await import(${JSON.stringify(href)}); console.error(JSON.stringify(c.MAX_POLITICIANS_PER_RUN));`], { env: { ...process.env, PDX_RAW_INGEST_MAX_POLITICIANS: val }, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(r.stderr.trim().split("\n").pop()), 12, `value ${JSON.stringify(val)}`);
  }
});

console.log(`\n${passed} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
