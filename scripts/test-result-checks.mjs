#!/usr/bin/env node
// Result checks, their weight, the drawer section and topic tree roll-ups.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { build, embed, evaluate, judge } from "./gen-result-checks.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { console.error("  ✗ " + name + "\n" + (e.stack || e)); process.exitCode = 1; }
}
const seed = JSON.parse(R("db/result-checks-seed.json")), doc = JSON.parse(R("db/result-checks.json"));
const topic = (k) => doc.topics.find((t) => t.key === k);

test("generated data matches the seed and stored official readings", () => {
  const again = build(seed, doc.data, doc.asOf);
  assert.deepEqual(again, doc);
  assert.equal(embed(R("stance-timeline.js"), again), R("stance-timeline.js"));
  assert.ok(!/"average"|"baseline"/.test(R("db/result-checks-seed.json")));
});
test("baselines are inauguration day and Year 1 is a full year", () => {
  assert.equal(topic("result_grocery_prices").baseline.period, "2025-01");
  assert.equal(topic("result_gas_prices").baseline.period, "2025-01-20");
  for (const k of ["result_grocery_prices", "result_gas_prices"]) {
    const t = topic(k), y = t.checkpoints[0];
    assert.deepEqual([y.start, y.end], ["2025-01-20", "2026-01-19"]);
    assert.equal(y.status, judge(t.rule, y.average, t.baseline.value) ? "delivered" : "not_delivered");
    assert.equal(t.parent, "cost_living");
  }
  assert.equal(topic("result_end_ukraine_war").parent, "ukraine_policy");
});
test("a year in progress and a future deadline are too early", () => {
  const g = seed.topics.find((t) => t.key === "result_gas_prices");
  const mid = evaluate(g, seed.series, doc.data.gas, "2025-08-01");
  assert.deepEqual(mid.checkpoints.map((c) => c.status), ["too_early"]);
  const u = seed.topics.find((t) => t.key === "result_end_ukraine_war");
  assert.equal(evaluate(u, seed.series, [], "2025-01-01").checkpoints[0].status, "too_early");
});
test("rules: lower than baseline, and under the promised target", () => {
  const g = seed.topics.find((t) => t.key === "result_grocery_prices");
  const obs = [{ period: "2025-01", value: 100 }];
  for (let i = 1; i <= 12; i++) obs.push({ period: (i === 12 ? 2026 : 2025) + "-" + String(i === 12 ? 1 : i + 1).padStart(2, "0"), value: 98 });
  const out = evaluate(g, seed.series, obs, "2026-03-01");
  assert.equal(out.checkpoints[0].status, "delivered");
  assert.equal(out.checkpoints[0].average, 98);
  assert.equal(out.checkpoints[1].status, "too_early");
  assert.equal(judge({ type: "below_target", target: 2 }, 2.5, 3), false);
  assert.equal(judge({ type: "below_target", target: 2 }, 1.9, 3), true);
});

const FILES = ["cmp-data.js","politician-stances-core.js","politician-stances-ext.js","state-senate-stances.js","stance-helpers.js","alignment-tool.js","pdx-issue-family.js","acct-spotlight-data.js","say-vs-do.js","exec-action-data.js","exec-record.js","exec-record-ui.js","issue-colors.js","voting-record.js","consistency.js","word-action.js","wva-branch-fair.js","stance-timeline.js","stance-tree.js"];
const w = makeSandbox(), ctx = vm.createContext(w);
for (const f of FILES) vm.runInContext(R(f), ctx, { filename: f });
w.PROFILES = w.CMP_DATA;
const TL = w.PDXStanceTimeline, WA = w.PDXWordAction, BF = w.PDXBranchFair, T = w.PDXStanceTree;
WA.scoreHold = () => false;
const read = WA.read("trump");

test("RESULT_CHECK_WEIGHT is 1, the same as one action", () => {
  assert.equal(TL.RESULT_CHECK_WEIGHT, 1);
  assert.ok(TL.RESULT_CHECK_WEIGHT < TL.FLIP_WEIGHT);
  const s = TL.scoreResultChecks([{ status: "delivered" }, { status: "not_delivered" }, { status: "too_early" }], false);
  assert.deepEqual([s.consistent, s.contradicts, s.pct], [1, 1, 50]);
  assert.equal(TL.scoreResultChecks([{ status: "too_early" }], false), null);
  assert.equal(TL.scoreResultChecks([{ status: "delivered" }], true).pct, 25);
});
test("completed checks are scored in the headline read", () => {
  for (const t of doc.topics) {
    if (t.pid !== "trump") continue;
    const it = read.tested.find((x) => x.issueKey === t.key);
    assert.ok(it, t.key);
    assert.equal(it.test.judged, t.checkpoints.filter((c) => c.status !== "too_early").length);
  }
  assert.equal(TL.resultTests("lee").length, 0);
});
const trumpTopics = doc.topics.filter((t) => t.pid === "trump");
test("Cox lake check shows the promise and elevation, and is not scored before 2034", () => {
  const t = topic("result_gsl_4198_2034");
  assert.equal(t.pid, "cox");
  assert.equal(t.parent, "great_salt_lake");
  assert.equal(t.deadline, "2034-12-31");
  assert.equal(t.promise.sourceUrl, "https://www.youtube.com/watch?v=SIkXDA3DrvA&t=63s");
  assert.deepEqual(t.checkpoints.map((c) => c.status), ["too_early"]);
  assert.equal(TL.resultScore("cox", t.key), null);
  assert.equal(TL.resultTests("cox").length, 0);
  for (const lens of ["all", "bundled"]) w.PDXVotingRecord.withBillFocusLens(lens, () => {
    const h = TL.resultsHtml("cox", "great_salt_lake");
    for (const x of ["Too early", "4,191.1", "4,190.7", "7.3 ft", "GSL-2034-Charter"]) assert.ok(h.includes(x), x);
    assert.doesNotMatch(h, /Counts \d/);
  });
});
test("result checks count at 1x in every lens, including the default Bills Signed or Vetoed lens", () => {
  assert.equal(TL.RESULT_CHECK_WEIGHT_DEFAULT, undefined);
  assert.equal(TL.resultCheckWeight, undefined);
  w.PDXVotingRecord.withBillFocusLens("all", () => {
    const all = WA.read("trump");
    for (const t of trumpTopics) assert.equal(all.tested.find((x) => x.issueKey === t.key).test.judged, t.checkpoints.filter((c) => c.status !== "too_early").length);
    assert.match(TL.resultsHtml("trump", "cost_living"), /Counts 1×/);
    assert.doesNotMatch(TL.resultsHtml("trump", "cost_living"), /Counts 2×/);
  });
  assert.deepEqual([TL.FLIP_WEIGHT, TL.FLIP_SCORE_CAP, TL.FLIP_HEADLINE_WEIGHT], [3, 69, 4]);
  w.PDXVotingRecord.withBillFocusLens("bundled", () => {
    const bills = WA.read("trump");
    for (const t of trumpTopics) {
      const it = bills.tested.find((x) => x.issueKey === t.key);
      assert.ok(it, t.key + " counts on the bills lens");
      assert.equal(it.test.judged, t.checkpoints.filter((c) => c.status !== "too_early").length);
    }
    const without = BF.topicEqualScore(bills.tested.filter((x) => x.kind !== "result-check"));
    const withR = BF.topicEqualScore(bills.tested);
    assert.equal(withR.slotCount, without.slotCount + trumpTopics.length);
    assert.ok(withR.exactPct < without.exactPct);
    assert.equal(BF.lensScores("trump").bundled.pct, withR.pct);
    assert.match(TL.resultsHtml("trump", "cost_living"), /overall, with these results[\s\S]*Counts 1×/);
    assert.match(TL.resultsHtml("trump", "ukraine_policy"), /counts 3× against/);
    assert.match(TL.resultTreeHtml("trump", "ukraine_policy", ""), /overall, with results/);
  });
});
test("the Ukraine walk-back is a flip on its own topic", () => {
  const k = "result_end_ukraine_war", f = TL.flipFor("trump", k);
  assert.equal(f.promise.date, "2023-05-10");
  assert.equal(f.date, "2025-03-16");
  assert.match(TL.flipStanceLabel("trump", k), /\(2023\), now .*\(2025\)$/);
  assert.equal(TL.flipBasisText("trump", k), "Scored against the 2024 campaign promise");
  assert.equal(TL.flipFor("trump", "ukraine_policy"), null);
  assert.equal(read.tested.find((x) => x.issueKey === k).test.flip, true);
});
test("the drawer section shows quote, numbers, status and basis", () => {
  const h = TL.resultsHtml("trump", "cost_living");
  for (const s of ["Results promised", "Grocery Prices", "Gas Prices", "groceries will be cheaper", "Baseline", "Year 1 average", "Measured against:</b> inauguration-day baseline, year-long average", "data.bls.gov", "eia.gov"]) assert.ok(h.includes(s), s);
  assert.match(h, /Too early|Delivered|Not delivered/);
  assert.match(TL.resultsHtml("trump", "ukraine_policy"), /Not delivered[\s\S]*/);
  assert.match(TL.resultsHtml("trump", "ukraine_policy"), /Scored against/);
  assert.equal(TL.resultsHtml("trump", "no_new_wars"), "");
  assert.match(R("consistency.js"), /TLrc\.resultsHtml\(pid, issueKey\)/);
});
test("tree root equals the headline and nodes use the same weighting, on both lenses", () => {
  const ls = BF.lensScores("trump");
  for (const lens of ["all", "bundled"]) w.PDXVotingRecord.withBillFocusLens(lens, () => {
    const roll = T.rollup("trump");
    assert.equal(roll.root.pct, ls[lens].pct);
    const r = WA.read("trump");
    const core = T.placeOf("cost_living").topic;
    const mine = r.tested.filter((x) => T.placeOf(x.test.parentKey || x.issueKey).topic === core);
    assert.equal(roll.groups[core] ? roll.groups[core].pct : null, BF.topicEqualScore(mine).pct);
  });
  assert.equal(BF.groupScore("trump", () => false), null);
});
test("tree markup prints node percentages and child topics", () => {
  const html = T.html("trump", { uid: "t" });
  assert.match(html, /data-pdxtree-root="\d+"/);
  assert.match(html, /data-pdxrc-kid="result_gas_prices"/);
  assert.match(html, /data-pdxrc-kid="result_end_ukraine_war"/);
  const roll = T.rollup("trump");
  for (const g of T.groups("trump")) assert.equal(html.includes('data-pdxtree-nodepct="' + g.key + '"'), !!roll.groups[g.key], g.key);
});
test("one quote, two scored checks: manufacturing jobs and factories, each Year 1 average vs January 2025", () => {
  const keys = ["result_manufacturing_jobs", "result_factory_construction"];
  assert.equal(doc.topics.filter((t) => t.key === "result_manufacturing_return").length, 0);
  assert.equal(Object.values(doc.quotes).filter((q) => /roaring back/.test(q.quote)).length, 1);
  for (const k of keys) {
    const t = topic(k);
    assert.equal(t.pid, "trump");
    assert.equal(t.parent, "tariffs_growth");
    assert.equal(t.promise, undefined);
    assert.equal(t.quoteId, "trump_liberation_day_jobs_factories");
    assert.equal(t.baseline.period, "2025-01");
    assert.equal(t.rule.type, "above_baseline");
    const y = t.checkpoints[0];
    assert.deepEqual([y.start, y.end], ["2025-01-20", "2026-01-19"]);
    assert.deepEqual([y.firstReading, y.lastReading, y.readings], ["2025-02", "2026-01", 12]);
    assert.equal(y.status, judge(t.rule, y.average, t.baseline.value) ? "delivered" : "not_delivered");
    assert.equal(TL.resultScore("trump", k).pct, y.status === "delivered" ? 100 : 0);
    assert.ok(t.latest && t.latest.period > "2026-01");
  }
  assert.equal(topic(keys[0]).seriesInfo.id, "CES3000000001");
  assert.equal(topic(keys[1]).seriesInfo.id, "C30-total-manufacturing");
  const q = doc.quotes.trump_liberation_day_jobs_factories;
  assert.equal(q.date, "2025-04-02");
  assert.match(q.quote, /Jobs and factories will come roaring back into our country/);
  assert.match(q.sourceUrl, /govinfo\.gov/);
  // A rise above the baseline is delivered.
  const seedT = seed.topics.find((x) => x.key === keys[0]);
  const up = doc.data.mfg_jobs.map((o) => ({ ...o, value: o.period === "2025-01" ? 100 : 110 }));
  assert.equal(evaluate(seedT, seed.series, up, doc.asOf).checkpoints[0].status, "delivered");
});
test("both checks count at 1x on both lenses, show the shared quote, baseline, Year 1 average, latest and direction", () => {
  for (const lens of ["bundled", "all"]) w.PDXVotingRecord.withBillFocusLens(lens, () => {
    const read = WA.read("trump");
    for (const k of ["result_manufacturing_jobs", "result_factory_construction"]) {
      const it = read.tested.find((x) => x.issueKey === k);
      assert.ok(it, lens + " " + k);
      assert.equal(it.test.judged, 1);
      assert.match(it.text, /roaring back/);
    }
    const h = TL.resultsHtml("trump", "tariffs_growth");
    for (const x of ["Manufacturing Jobs", "Factories: Manufacturing Construction Spending", "Baseline (Jan. 2025)", "Year 1 average", "Latest (Nov. 2026)", "Latest (Oct. 2026)", "12.673 million jobs", "$237.5 billion a year", "nominal dollars", "data.bls.gov", "census.gov", "Counts 1×", "One quote, two checks"]) assert.ok(h.includes(x), lens + ": " + x);
    assert.equal(h.split("Jobs and factories will come roaring back into our country").length - 1, 2);
    assert.match(h, /down|up/);
    const tree = TL.resultTreeHtml("trump", "tariffs_growth", "");
    assert.match(tree, /data-pdxrc-kid="result_manufacturing_jobs"/);
    assert.match(tree, /data-pdxrc-kid="result_factory_construction"/);
  });
});
test("the cost and who paid panel is shown next to the checks and is not scored", () => {
  const c = doc.context.find((x) => x.parent === "tariffs_growth");
  assert.equal(c.pid, "trump");
  assert.deepEqual(c.items.map((i) => i.series || i.label), ["mfg_jobs", "mfg_pay_hourly", "mfg_pay_weekly", "mfg_construction", "steel_ppi", "customs_duties", "IEEPA tariff refunds certified by CBP", "goods_balance", "Who can receive IEEPA refunds"]);
  const before = JSON.stringify(BF.lensScores("trump"));
  for (const lens of ["bundled", "all"]) w.PDXVotingRecord.withBillFocusLens(lens, () => {
    const h = TL.resultsHtml("trump", "tariffs_growth");
    for (const x of ["What it cost and who paid", "Not scored", "$37.33/hr", "$130.94 billion", "importer of record", "storage.courtlistener.com", "cbp.gov", "WPU1017"]) assert.ok(h.includes(x), lens + ": " + x);
    assert.equal(WA.read("trump").tested.filter((x) => /context|what_it_cost/i.test(x.issueKey || "")).length, 0);
  });
  assert.equal(JSON.stringify(BF.lensScores("trump")), before);
});
test("Compass snapshots include every completed result check", () => {
  for (const f of ["db/compass-wva-live-snapshot.json", "db/compass-wva-scores.json"]) {
    const snap = JSON.parse(R(f));
    for (const tp of doc.topics) {
      if (!tp.checkpoints || !tp.checkpoints.some((c) => c.status !== "too_early")) continue;
      const row = snap.people[tp.pid];
      assert.ok(row && row.topics && row.topics[tp.key], f + " is missing " + tp.pid + " " + tp.key + "; refresh with scripts/snapshot-compass-wva-live.mjs --only " + tp.pid);
      const want = w.PDXVotingRecord.withBillFocusLens(row.def, () => WA.read(tp.pid).tested.find((x) => x.issueKey === tp.key));
      assert.ok(want, tp.key);
      assert.equal(row.topics[tp.key][0], Math.round(want.test.score), f + " " + tp.key);
    }
  }
});
console.log(passed + " passed");
