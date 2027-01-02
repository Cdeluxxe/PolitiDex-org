#!/usr/bin/env node
// Stance timelines, strength ratings, direction-based flips and their scoring.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { console.error("  ✗ " + name + "\n" + (e.stack || e)); process.exitCode = 1; }
}

const cards = {};
const w = { document: undefined };
w.window = w;
w._resolveStanceList = (pid) => cards[pid] || [];
w._polPositionMap = (pid) => {
  const m = {};
  for (const c of cards[pid] || []) m[c.issueKey] = { stance: c.issueStance || c.pos };
  return m;
};
const ctx = vm.createContext(w);
vm.runInContext(R("issue-scope.js"), ctx);
vm.runInContext(R("stance-timeline.js"), ctx);
const TL = w.PDXStanceTimeline;

const s = (date, direction, quote, extra = {}) => ({
  date, direction, quote,
  sourceUrl: "https://www.whitehouse.gov/example/" + date,
  sourceType: "official government page",
  ...extra,
});
const card = (timeline, key = "gov_transparency") => ({ issueKey: key, pos: timeline[0]?.direction || "support", timeline });
const tl = (entries) => TL.timelineOf(card(entries));
let n = 0;
function put(entries, key = "gov_transparency") {
  const pid = "person" + (++n);
  cards[pid] = [card(entries, key)];
  return pid;
}
const A = s("2024-01-10", "support", "The government should release all of these records.");
const B = s("2024-03-10", "support", "These records belong to the public.");
const C = s("2025-02-10", "oppose", "These records must stay sealed.");

test("a single-quote card becomes a one-entry timeline", () => {
  const old = { issueKey: "gov_transparency", pos: "support", text: "Open the records.", date: "2024-02-02",
    source: { label: "Campaign site", url: "https://example.com/issues" } };
  const t = TL.timelineOf(old);
  assert.equal(t.length, 1);
  assert.equal(t[0].quote, old.text);
  assert.equal(t[0].date, "2024-02-02");
  assert.equal(t[0].direction, "support");
  assert.equal(t[0].sourceUrl, old.source.url);
  assert.equal(TL.strength(t), "thin");
  assert.equal(TL.flipOf(t), null);
});

test("strength is Thin, Solid or Changed", () => {
  assert.equal(TL.strength(tl([A])), "thin");
  assert.equal(TL.strength(tl([A, { ...A }])), "thin");
  assert.equal(TL.strength(tl([A, B])), "solid");
  assert.equal(TL.strength(tl([A, B, C])), "changed");
});

test("timeline is sorted, keeps older quotes and uses the latest as current", () => {
  const t = tl([C, A, B]);
  assert.deepEqual(Array.from(t, (e) => e.quote), [A.quote, B.quote, C.quote]);
  assert.equal(TL.changed(t), true);
  assert.equal(TL.current(t).direction, "oppose");
});

test("an anchor with no promise wording still detects an opposite direction", () => {
  assert.equal(/promis|pledg/i.test(A.quote + C.quote), false);
  for (const campaign of [false, true]) {
    const t = tl([{ ...A, campaign }, C]);
    const f = TL.flipOf(t);
    assert.ok(f);
    assert.equal(f.promise.date, A.date);
    assert.equal(f.date, C.date);
    assert.equal(f.direction, "oppose");
  }
  const reverse = TL.flipOf(tl([
    s("2023-01-01", "oppose", "I am against this tax."),
    s("2025-01-01", "support", "I signed this bill because I now support this tax.", { sourceType: "official statement" }),
  ]));
  assert.equal(reverse.direction, "support");
  assert.equal(TL.flipOf(tl([s("2024-01-01", "support", "I promise to release them."), s("2025-01-01", "support", "I changed my wording, but release them.")])), null);
});

test("campaign statement before the action is the anchor; otherwise the earliest statement", () => {
  const early = s("2020-01-01", "oppose", "Some records should stay closed.");
  const camp1 = { ...A, campaign: true };
  const camp2 = { ...B, campaign: true };
  const t = tl([early, camp1, camp2]);
  assert.equal(TL.anchorFor(t, "2025-01-01").date, camp2.date);
  assert.equal(TL.anchorFor(t, "2024-02-01").date, camp1.date);
  assert.equal(TL.anchorFor(tl([early, C]), "2025-01-01").date, early.date);
});

test("unclear, vague, joking and hedged-only remarks are not flips", () => {
  for (const mark of [{ unclear: true }, { vague: true }, { joking: true }, { hedged: true },
    { clarity: "unclear" }, { clarity: "vague" }, { clarity: "joking" }, { clarity: "hedged" }, { clarity: "hedged-only" }]) {
    const t = tl([A, { ...C, ...mark }]);
    assert.equal(TL.flipOf(t), null, JSON.stringify(mark));
    assert.equal(TL.changed(t), false, JSON.stringify(mark));
    assert.equal(TL.current(t).direction, "support");
  }
  assert.equal(TL.flipOf(tl([A, { ...C, direction: "" }])), null);
  assert.ok(TL.flipOf(tl([A, { ...C, quote: "If they keep asking, I will still keep every record sealed.", clarity: "clear" }])));
});

test("secondhand sources are not scored as flips", () => {
  assert.equal(TL.flipOf(tl([A, { ...C, sourceUrl: "https://www.nytimes.com/example" }])), null);
  assert.equal(TL.flipOf(tl([A, { ...C, sourceType: "news article" }])), null);
});

test("a flip weighs three times one action and is not applied twice", () => {
  const pid = put([A, C]);
  assert.equal(TL.FLIP_WEIGHT, 3);
  const input = { consistent: 3, contradicts: 0 };
  const out = TL.applyFlip(pid, "gov_transparency", input);
  assert.equal(out.consistent, 3);
  assert.equal(out.contradicts, 3);
  assert.equal(out.flipScore, 50);
  assert.equal(out.actionJudged, 3);
  assert.deepEqual(input, { consistent: 3, contradicts: 0 });
  assert.equal(TL.applyFlip(pid, "gov_transparency", out), out);
  assert.match(TL.flipHtml(pid, "gov_transparency"), /These records must stay sealed/);
});

test("a topic with a flip is capped at Mixed record, 69%", () => {
  const pid = put([A, C]);
  const out = TL.applyFlip(pid, "gov_transparency", { consistent: 30, contradicts: 0 });
  assert.equal(TL.FLIP_SCORE_CAP, 69);
  assert.equal(out.flipScore, 69);
  assert.equal(TL.tier(out.flipScore).label, "Mixed record");
  assert.equal(Math.round(100 * out.consistent / (out.consistent + out.contradicts)), 69);
});

test("turning back earns no credit, and a flip never raises a score", () => {
  const back = s("2025-06-01", "support", "Release all of the records after all.");
  const one = put([A, C]), two = put([A, C, back, { ...C, date: "2025-07-01" }]);
  const x = TL.applyFlip(one, "gov_transparency", { consistent: 2, contradicts: 1 });
  const y = TL.applyFlip(two, "gov_transparency", { consistent: 2, contradicts: 1 });
  assert.equal(y.flipScore, x.flipScore);
  assert.equal(TL.info(two, "gov_transparency").flip.date, C.date);
  for (const [c, o] of [[0, 2], [1, 1], [2, 0], [5, 3], [20, 0]]) {
    const before = 100 * c / (c + o);
    const after = TL.applyFlip(one, "gov_transparency", { consistent: c, contradicts: o }).flipScore;
    assert.ok(after <= before, [c, o, after, before].join(" "));
  }
});

test("scoring uses the anchor while the card shows the current position", () => {
  const pid = "anchor";
  cards[pid] = [{ issueKey: "gov_transparency", pos: "oppose", timeline: [{ ...A, campaign: true }, C] }];
  assert.equal(w._polPositionMap(pid).gov_transparency.stance, "support");
  assert.equal(TL.info(pid, "gov_transparency").current, "oppose");
  const html = TL.timelineHtml(TL.info(pid, "gov_transparency"));
  assert.match(html, /Changed position/);
  assert.ok(html.includes(A.quote) && html.includes(C.quote));
  assert.match(html, /three times/);
});

test("counter shows only when there are changed stances and lists both quotes", () => {
  const none = put([A, B]), changed = put([A, C]);
  assert.equal(TL.counterHtml(none), "");
  assert.match(TL.counterHtml(changed), /Changed stances: 1/);
  const list = TL.counterListHtml(changed);
  assert.ok(list.includes(A.quote) && list.includes(C.quote));
  assert.ok(list.includes(A.sourceUrl) && list.includes(C.sourceUrl));
});

test("Epstein directions are written in plain words", () => {
  assert.equal(TL.phrase("epstein_files_transparency", "support"), "Wants the files released");
  assert.equal(TL.phrase("epstein_files_transparency", "oppose"), "Against forcing the files out");
});

test("both issue maps have the same 14 core topics", () => {
  const read = (f) => {
    const m = R(f).match(/var CORE_NATIONAL_ISSUES = (\[[\s\S]*?\n    \]);/);
    assert.ok(m, f);
    return Array.from(vm.runInNewContext(m[1]));
  };
  const a = read("issue-map.js"), b = read("alignment-tool.js");
  assert.equal(a.length, 14);
  assert.deepEqual(a.map((c) => c.key), b.map((c) => c.key));
  for (const k of ["checks_and_balances", "transparency_ethics"]) {
    assert.deepEqual(Array.from(a.find((c) => c.key === k).keys), Array.from(b.find((c) => c.key === k).keys));
  }
  const t = a.find((c) => c.key === "transparency_ethics");
  const moved = ["gov_transparency", "epstein_files_transparency", "campaign_finance", "lobbying_revolving_door", "stock_trading_ban", "scotus_ethics", "one_subject_rule"];
  assert.deepEqual(Array.from(t.keys), moved);
  const checks = a.find((c) => c.key === "checks_and_balances");
  assert.equal(checks.keys.length, 20);
  for (const k of moved) assert.equal(checks.keys.includes(k), false);
});

test("Bitcoin 2019 oppose followed by a 2024 campaign support is a flip even though the anchor is the later statement", () => {
  const oppose2019 = s("2019-07-11", "oppose", "I am not a fan of Bitcoin and other Cryptocurrencies, which are not money.", { sourceUrl: "https://x.com/realDonaldTrump/status/1149472282584072192", sourceType: "X post" });
  const support2024 = s("2024-07-27", "support", "This afternoon, I'm laying out my plan to ensure that the United States will be the crypto capital of the planet and the bitcoin superpower of the world.", { campaign: true, sourceUrl: "https://rollcall.com/factbase/trump/transcript/donald-trump-speech-bitcoin-conference-nashville-july-27-2024/", sourceType: "speech transcript" });
  const t = tl([support2024, oppose2019]);
  assert.equal(TL.anchorFor(t, null).date, "2024-07-27");
  const f = TL.flipOf(t);
  assert.ok(f, "later opposite statement counts as a flip regardless of the anchor");
  assert.equal(f.promise.date, "2019-07-11");
  assert.equal(f.promise.direction, "oppose");
  assert.equal(f.date, "2024-07-27");
  assert.equal(f.direction, "support");
  assert.equal(f.weight, 3);
  const pid = put([support2024, oppose2019], "bitcoin_crypto_support");
  assert.equal(TL.flipsFor(pid).length, 1);
  assert.equal(TL.headlineMultiplier(pid, "bitcoin_crypto_support"), 4);
  const out = TL.applyFlip(pid, "bitcoin_crypto_support", { consistent: 30, contradicts: 0 });
  assert.equal(out.flipScore, 69);
});

test("executive orders and signed laws on a timeline are actions, not flips", () => {
  const said = s("2017-01-28", "support", "Appointees will not lobby their former agency for five years.");
  const eo = s("2021-01-19", "oppose", "Executive Order 13983 revokes the ethics commitments.", { sourceType: "executive order", sourceUrl: "https://www.federalregister.gov/documents/2021/01/25/2021-01713/revocation-of-executive-order-13770" });
  assert.equal(TL.flipOf(tl([said, eo])), null);
  const law = s("2025-07-04", "oppose", "The law cuts Medicaid.", { kind: "signed_law" });
  assert.equal(TL.flipOf(tl([said, law])), null);
});

test("methodology explains the changed-stance penalty", () => {
  const about = R("about.html");
  assert.match(about, /id="m-changed-stances"/);
  assert.match(about, /weighs three times as much as a single action/);
});

const { makeSandbox } = await import(pathToFileURL(join(ROOT, "scripts/gen-hero-showcase.mjs")));
const FILES = ["cmp-data.js","politician-stances-core.js","politician-stances-ext.js","politician-stances.js","state-senate-stances.js","stance-helpers.js","alignment-tool.js","acct-spotlight-data.js","say-vs-do.js","exec-action-data.js","exec-record.js","voting-record.js","consistency.js","word-action.js","issue-scope.js","wva-branch-fair.js","stance-timeline.js"];
function app(removeFlip = false) {
  const win = makeSandbox();
  const sb = vm.createContext(win);
  for (const f of FILES) vm.runInContext(R(f), sb, { filename: f });
  if (removeFlip) {
    const seen = new Set([...win._resolveStanceList("trump", null), ...win.ISSUE_STANCE_DATA.trump]);
    for (const c of seen) {
      if (c.issueKey === "epstein_files_transparency" && c.timeline) c.timeline = c.timeline.filter((e) => e.direction === "support");
    }
    win.PDXStanceTimeline.invalidate();
  }
  return win;
}
let withFlip, noFlip;
test("Trump Epstein topic scores 20%: one backing action, one contradiction, one triple-weight flip", () => {
  withFlip = app();
  noFlip = app(true);
  const ov = withFlip.PDXConsistency.officialRecord("trump", "epstein_files_transparency");
  assert.equal(ov.score, 20);
  assert.equal(withFlip.PDXStanceTimeline.tier(ov.score).label, "Says one thing, does another");
  assert.equal(noFlip.PDXConsistency.officialRecord("trump", "epstein_files_transparency").score, 50);
  // Epstein, Bitcoin & crypto adoption (2019->2024), No New Wars, Ukraine war result, and FISA Section 702 (2024->2026), DACA, Clinton special prosecutor, and TikTok.
  assert.match(withFlip.PDXStanceTimeline.counterHtml("trump"), /Changed stances: 8/);
  const inf = withFlip.PDXStanceTimeline.info("trump", "epstein_files_transparency");
  assert.equal(inf.flip.date, "2026-02-03");
  assert.equal(inf.timeline.length, 7);
  assert.equal(inf.timeline.find((e) => e.date === "2025-07-08").unclear, true);
  assert.match(withFlip.PDXStanceTimeline.timelineHtml(inf), /Are you still talking about Jeffrey Epstein/);
  // With the Epstein change removed, the Bitcoin and No New Wars flips still count.
  assert.match(noFlip.PDXStanceTimeline.counterHtml("trump"), /Changed stances: 7/);
});

test("a flipped topic counts four times in the headline of every lens", () => {
  assert.ok(withFlip && noFlip);
  assert.equal(withFlip.PDXStanceTimeline.FLIP_HEADLINE_WEIGHT, 4);
  const r = withFlip.PDXWordAction.read("trump");
  const base = noFlip.PDXWordAction.read("trump");
  const slot = withFlip.PDXBranchFair.topicEqualScore(r.tested).slots.find((x) => x.issueKey === "epstein_files_transparency");
  const plain = noFlip.PDXBranchFair.topicEqualScore(base.tested).slots.find((x) => x.issueKey === "epstein_files_transparency");
  assert.equal(slot.ramp, plain.ramp * 4);
  const item = r.tested.find((x) => x.issueKey === "epstein_files_transparency");
  const item0 = base.tested.find((x) => x.issueKey === "epstein_files_transparency");
  assert.equal(item.appliedWeight, item0.appliedWeight * 4);

  const a = withFlip.PDXBranchFair.lensScores("trump");
  const b = noFlip.PDXBranchFair.lensScores("trump");
  for (const lens of ["focused", "bundled", "all"]) {
    assert.equal(typeof a[lens].pct, "number", lens);
    assert.ok(a[lens].pct <= b[lens].pct, lens);
    // The headline itself is not capped by one topic. Executives now read
    // 'bundled' as Bills Signed or Vetoed, which can sit at or under 69 on its
    // own record (Trump: 65 with no flip), so only lenses whose unflipped
    // headline is above 69 are checked against the cap.
    if (b[lens].pct > 69) assert.ok(a[lens].pct > 69, lens);
  }
  const others = (win, read) => Array.from(win.PDXBranchFair.topicEqualScore(read.tested).slots
    .filter((x) => x.issueKey !== "epstein_files_transparency"), (x) => [x.issueKey, x.value, x.ramp]);
  assert.deepEqual(others(withFlip, r), others(noFlip, base));
  assert.ok(r.pct < base.pct);
});

test("Trump No New Wars: 2024 promise, March 2025 flip, seven contradicting strikes", () => {
  const TL = withFlip.PDXStanceTimeline, k = "no_new_wars";
  const inf = TL.info("trump", k);
  assert.equal(inf.flip.promise.date, "2024-08-17");
  assert.equal(inf.flip.date, "2025-03-15");
  assert.match(inf.flip.sourceUrl, /DCPD-202500362/);
  assert.doesNotMatch(JSON.stringify(inf.card), /politico/i);
  assert.equal(TL.flipStanceLabel("trump", k), "Promised no new wars (2024), now says he never promised it (2026)");
  assert.equal(TL.flipBasisText("trump", k), "Scored against the 2024 campaign promise");
  assert.match(TL.flipStanceLabel("trump", "epstein_files_transparency"), /\(2024\), now .*\(2026\)$/);
  const ov = withFlip.PDXConsistency.officialRecord("trump", k);
  const rec = ov.record || ov.officialActions;
  assert.equal(rec.actionContradicts, 7);
  assert.ok(ov.score <= TL.FLIP_SCORE_CAP);
});

test("issue sheet Changed stance block shows both positions and explains the flip penalty", () => {
  const oppose2019 = s("2019-07-11", "oppose", "I am not a fan of Bitcoin and other Cryptocurrencies, which are not money.", { sourceUrl: "https://x.com/realDonaldTrump/status/1149472282584072192", sourceType: "X post", sourceLabel: "His own X post, July 11, 2019" });
  const support2024 = s("2024-07-27", "support", "This afternoon, I'm laying out my plan to ensure that the United States will be the crypto capital of the planet.", { campaign: true, sourceUrl: "https://www.youtube.com/watch?v=9UxAUryUKXM&t=880s", sourceType: "video of campaign speech", sourceLabel: "Bitcoin 2024 Keynote Speech, July 27, 2024" });
  const pid = put([oppose2019, support2024], "bitcoin_crypto_support");
  const html = TL.sheetFlipHtml(pid, "bitcoin_crypto_support", { backs: 4, judged: 4, score: 57 });
  assert.match(html, /data-pdxtl-sheetflip=/);
  assert.match(html, /Changed stance/);
  assert.match(html, /Earlier position · 2019/);
  assert.match(html, /Against Bitcoin and crypto/);
  assert.match(html, /I am not a fan of Bitcoin/);
  assert.match(html, /His own X post, July 11, 2019/);
  assert.match(html, /Later position · 2024/);
  assert.match(html, /Backs Bitcoin and crypto/);
  // The 2019 post was not a campaign statement, so the sentence does not say "ran on".
  assert.match(html, /They took the earlier position first, so the changed stance counts against them twice\./);
  assert.doesNotMatch(html, /ran on/);
  assert.match(html, /It weighs three times as much as one action inside this topic, so this topic reads Mixed record even though all 4 actions back the current stance \(Backs Bitcoin and crypto\), and the topic counts four times as much in their overall score\./);
  assert.doesNotMatch(html, /promise/i);
  assert.match(html, /no higher than Mixed record \(69%\)/);
  assert.ok(html.indexOf("Earlier position") < html.indexOf("Later position"));
  const pill = TL.flipPillHtml(pid, "bitcoin_crypto_support");
  assert.match(pill, /Changed stance/);
  // Not flipped: nothing is added.
  const plain = put([support2024], "bitcoin_crypto_support");
  assert.equal(TL.sheetFlipHtml(plain, "bitcoin_crypto_support"), "");
  assert.equal(TL.flipPillHtml(plain, "bitcoin_crypto_support"), "");
  // Split record: the sentence does not claim every action backs the stance.
  const split = TL.sheetFlipHtml(pid, "bitcoin_crypto_support", { backs: 1, judged: 3, score: 20 });
  assert.match(split, /1 of 3 actions backs the current stance/);
  assert.doesNotMatch(split, /all 3/);
});

test("the earlier position is the earliest clear primary statement of the original direction", () => {
  const before = [
    s("2023-01-01", "support", "Reported remark.", { sourceType: "news article" }),
    s("2023-02-01", "support", "Signed into law.", { kind: "signed_law" }),
    s("2023-03-01", "support", "Maybe.", { vague: true }),
  ];
  const f = TL.flipOf(tl([C, B, ...before, A, s("2025-06-01", "support", "Release them after all.")]));
  assert.equal(f.promise.date, A.date);
  assert.equal(f.date, C.date);
  assert.equal(f.reversals, 2);
  assert.equal(f.weight, 3);
});

test("'ran on' is used only when the earlier position was a campaign statement", () => {
  const o = { advances: 3, opposes: 0, score: 50 };
  assert.match(TL.sheetFlipHtml(put([{ ...A, campaign: true }, B, C]), "gov_transparency", o), /They ran on the earlier position, so the changed stance counts against them twice\./);
  assert.match(TL.sheetFlipHtml(put([{ ...A, sourceType: "campaign website" }, C]), "gov_transparency", o), /They ran on the earlier position/);
  const plain = TL.sheetFlipHtml(put([{ ...A, sourceLabel: "Campaign finance hearing" }, C]), "gov_transparency", o);
  assert.match(plain, /They took the earlier position first, so the changed stance counts against them twice\./);
  assert.doesNotMatch(plain, /ran on/);
});

test("the Changed stance block counts actions against the scored side", () => {
  const early = put([{ ...A, campaign: true }, C]);
  assert.equal(TL.scoredSide(early, "gov_transparency"), "support");
  const h = TL.sheetFlipHtml(early, "gov_transparency", { basis: "support", advances: 2, opposes: 1, score: 29 });
  assert.match(h, /2 of 3 actions back the earlier position \(Supports\)/);
  assert.doesNotMatch(h, /current stance/);
  assert.ok(h.indexOf('data-pdxtl-scored="support"') < h.indexOf("Later position"));
  const late = put([s("2020-01-01", "oppose", "Keep these records closed."), { ...B, campaign: true }]);
  assert.match(TL.sheetFlipHtml(late, "gov_transparency", { advances: 2, opposes: 1, score: 29 }), /2 of 3 actions back the current stance \(Supports\)/);
  const returned = put([{ ...A, campaign: true }, s("2020-01-01", "oppose", "Keep these records closed."), C]);
  assert.match(TL.sheetFlipHtml(returned, "gov_transparency", { advances: 2, opposes: 1, score: 29 }), /2 of 3 actions back the later position \(Supports\)/);
  assert.equal(TL.proofFor(early, "gov_transparency", "support").quote, A.quote);
  assert.equal(TL.proofFor(early, "gov_transparency", "oppose").quote, C.quote);
  assert.equal(TL.proofFor(put([A, B]), "gov_transparency", "support").quote, A.quote);
  cards.nocardtimeline = [{ issueKey: "gov_transparency", pos: "support", text: "Open the records." }];
  assert.equal(TL.proofFor("nocardtimeline", "gov_transparency", "support"), null);
});

test("Trump issue sheets agree across header, Changed stance block and Quick Proof", () => {
  const lead = (h) => (/data-pdxgap-qp-quote="1"[^>]*>([\s\S]*?)<\/blockquote>/.exec(h) || [])[1] || "";
  const ep = withFlip.PDXConsistency.gapViewHtml("trump", "epstein_files_transparency");
  assert.match(ep, /Stated: Wanted the files released \(2024\), now against forcing them out \(2026\)/);
  assert.doesNotMatch(ep, /Stated: Supports/);
  assert.match(ep, /Earlier position · 2024/);
  assert.match(ep, /data-pdxtl-scored="support"/);
  assert.match(ep, /They ran on the earlier position/);
  assert.match(ep, /1 of 2 actions backs the earlier position\./);
  assert.match(ep, /twice\. It weighs three times as much as one action, so this topic reads/);
  assert.equal(((/<p class="pdxtl-sheetflip-why">([^<]*)<\/p>/.exec(ep) || [])[1].match(/It weighs/g) || []).length, 1);
  assert.match(ep, /Scored against the 2024 campaign promise/);
  assert.doesNotMatch(ep, /Scored against the earlier position/);
  assert.match(lead(ep), /Yeah\. Yeah, I would\./);
  assert.doesNotMatch(ep, /No quote of their own words/);
  const bt = withFlip.PDXConsistency.gapViewHtml("trump", "bitcoin_crypto_support");
  assert.match(bt, /data-pdxtl-scored="support"/);
  assert.match(lead(bt), /crypto capital of the planet/);
  assert.doesNotMatch(lead(bt), /not a fan of Bitcoin/);
});

test("issue sheet and topic row render the Changed stance block from the timeline", () => {
  const c = R("consistency.js");
  assert.match(c, /_gapSignalHtml\(_st, pid, issueKey\) \+\s*(\/\/[^\n]*\n\s*)*_gapChangedStanceHtml\(pid, issueKey, _dosRow, _lgT\)/);
  assert.match(c, /_gapFlipPillHtml\(r && r\.pid, r && r\.key\)/);
  const tlSrc = R("stance-timeline.js");
  assert.match(tlSrc, /body\.insertAdjacentHTML\('afterbegin', sheetFlipHtml\(pid, key\)\)/);
  assert.match(tlSrc, /sumPills\.insertAdjacentHTML\('beforeend', flipPillHtml\(pid, key\)\)/);
  assert.match(tlSrc, /issue\.insertAdjacentHTML\('beforeend', flipPillHtml\(pid, key\)\)/);
  assert.match(tlSrc, /pdxtl-sheetflip\{order:9;grid-column/);
});

test("flipped topic label names both positions with years; unflipped topics are unchanged", () => {
  const oppose2019 = s("2019-07-11", "oppose", "I am not a fan of Bitcoin and other Cryptocurrencies.", { sourceUrl: "https://x.com/realDonaldTrump/status/1149472282584072192", sourceType: "X post" });
  const support2024 = s("2024-07-27", "support", "The crypto capital of the planet.", { campaign: true });
  const btc = put([oppose2019, support2024], "bitcoin_crypto_support");
  assert.equal(TL.flipStanceLabel(btc, "bitcoin_crypto_support"), "Was against Bitcoin and crypto (2019), now backs Bitcoin and crypto (2024)");
  assert.equal(TL.flipBasisText(btc, "bitcoin_crypto_support"), "Scored against the 2024 campaign promise");
  // Generic wording when the issue has no plain direction phrase.
  const gen = put([s("2019-07-11", "oppose", "Not a fan."), { ...s("2024-07-27", "support", "Now I back it."), campaign: true }]);
  assert.equal(TL.flipStanceLabel(gen, "gov_transparency"), "Was against (2019), now supports (2024)");
  assert.equal(TL.flipBasisText(gen, "gov_transparency"), "Scored against the 2024 campaign promise");
  const back = put([{ ...s("2018-01-01", "support", "Open them."), campaign: true }, s("2021-01-01", "oppose", "Keep them closed.")]);
  assert.equal(TL.flipStanceLabel(back, "gov_transparency"), "Was supporting (2018), now opposes (2021)");
  assert.equal(TL.flipBasisText(back, "gov_transparency"), "Scored against the 2018 campaign promise");
  // No campaign statement: scored against the first stated position.
  const first = put([s("2019-07-11", "oppose", "Not a fan."), s("2024-07-27", "support", "Now I back it.")]);
  assert.equal(TL.flipBasisText(first, "gov_transparency"), "Scored against the first stated position");
  assert.doesNotMatch(TL.flipBasisText(first, "gov_transparency"), /\b(his|her)\b/);
  // Not flipped: nothing changes.
  const plain = put([support2024], "bitcoin_crypto_support");
  assert.equal(TL.flipStanceLabel(plain, "bitcoin_crypto_support"), "");
  assert.equal(TL.flipBasisText(plain, "bitcoin_crypto_support"), "");
  assert.equal(TL.flipBasisHtml(plain, "bitcoin_crypto_support"), "");
});

test("Trump issue sheet header shows both positions on flipped topics only", () => {
  assert.ok(withFlip);
  const T = withFlip.PDXStanceTimeline;
  assert.equal(T.flipStanceLabel("trump", "bitcoin_crypto_support"), "Was against Bitcoin and crypto (2019), now backs Bitcoin and crypto (2024)");
  assert.equal(T.flipBasisText("trump", "bitcoin_crypto_support"), "Scored against the 2024 campaign promise");
  assert.equal(T.flipStanceLabel("trump", "epstein_files_transparency"), "Wanted the files released (2024), now against forcing them out (2026)");
  assert.equal(T.flipBasisText("trump", "epstein_files_transparency"), "Scored against the 2024 campaign promise");
  const bt = withFlip.PDXConsistency.gapViewHtml("trump", "bitcoin_crypto_support");
  assert.match(bt, /Was against Bitcoin and crypto \(2019\), now backs Bitcoin and crypto \(2024\)/);
  assert.match(bt, /pdxtl-flip-label/);
  assert.match(bt, /Scored against the 2024 campaign promise/);
  const blk = (/<section class="pdxtl-sheetflip[^"]*"[\s\S]*?<\/section>/.exec(bt) || [""])[0];
  assert.ok(blk.indexOf("pdxtl-flip-label") > 0 && blk.indexOf("pdxtl-flip-label") < blk.indexOf("pdxtl-flip-basis"), "basis line sits under the label inside the Changed stance card");
  const ep = withFlip.PDXConsistency.gapViewHtml("trump", "epstein_files_transparency");
  assert.equal((ep.match(/Scored against the 2024 campaign promise/g) || []).length, 1);
  // A topic with no flip keeps its plain stated stance.
  assert.equal(T.flipStanceLabel("trump", "no_tax_on_tips"), "");
  const tips = withFlip.PDXConsistency.gapViewHtml("trump", "no_tax_on_tips");
  assert.doesNotMatch(tips, /pdxtl-flip-label|pdxtl-flip-basis/);
  assert.equal(withFlip.PDXConsistency.officialRecord("trump", "bitcoin_crypto_support").score, 63);
  assert.equal(T.flipStanceLabel("trump", "fisa_surveillance"), "Was against (2024), now supports (2026)");
  assert.equal(withFlip.PDXConsistency.officialRecord("trump", "fisa_surveillance").score, 0);
  assert.equal(withFlip.PDXConsistency.officialRecord("trump", "epstein_files_transparency").score, 20);
});

test("compact Changed stance card holds the label and a folded explanation, not the quotes", () => {
  const pid = put([{ ...A, campaign: true }, C]);
  const h = TL.sheetFlipHtml(pid, "gov_transparency", { compact: true, basis: "support", noteAbove: true, advances: 2, opposes: 1, score: 29 });
  assert.match(h, /pdxtl-sheetflip-compact/);
  assert.match(h, /Changed stance/);
  assert.match(h, /Stated: Was supporting \(2024\), now opposes \(2025\)/);
  assert.match(h, /Scored against the 2024 campaign promise/);
  assert.match(h, /<details class="pdxtl-sheetflip-how" data-pdxtl-how="1"><summary>How this is scored/);
  assert.doesNotMatch(h, /<details[^>]* open/);
  assert.match(h, /<details[\s\S]*They ran on the earlier position[\s\S]*<\/details>/);
  assert.ok(!h.includes(A.quote) && !h.includes(C.quote));
  assert.match(TL.sheetFlipHtml(pid, "gov_transparency"), /data-pdxtl-how="1"/);
});

test("Quick proof flip items carry both positions with dates, pills and sources", () => {
  const pid = put([{ ...A, campaign: true }, C]);
  const h = TL.flipProofHtml(pid, "gov_transparency", { basis: "support" });
  assert.ok(h.indexOf("Earlier position · 2024") > 0 && h.indexOf("Earlier position · 2024") < h.indexOf("Later position · 2025"));
  assert.match(h, /pdxtl-dir d-support/);
  assert.match(h, /pdxtl-dir d-oppose/);
  assert.ok(h.includes(A.sourceUrl) && h.includes(C.sourceUrl));
  assert.match(h, /Jan\. 10, 2024/);
  assert.match(h, /data-pdxgap-qp-quote="1"[^>]*>“The government should release all of these records\.”/);
  assert.equal((h.match(/data-pdxgap-qp-quote="1"/g) || []).length, 1);
  const plain = put([A, B]);
  assert.equal(TL.flipProofHtml(plain, "gov_transparency"), "");
  assert.equal(TL.repeatsFlipQuote(plain, "gov_transparency", A.sourceUrl, A.quote), false);
});

test("repeatsFlipQuote spots copies of either flip quote", () => {
  const long = s("2025-02-10", "oppose", "I think these records must stay sealed for the safety of everyone involved in this matter.");
  const pid = put([{ ...A, campaign: true }, long]);
  const rep = (u, t) => TL.repeatsFlipQuote(pid, "gov_transparency", u, t);
  assert.equal(rep(A.sourceUrl, ""), true);
  assert.equal(rep("", "He said: “The government should release all of these records.”"), true);
  assert.equal(rep("", "Later: these records must stay sealed for the safety of everyone…"), true);
  assert.equal(rep(B.sourceUrl, B.quote), false);
});

test("Trump flipped sheets show each flip quote once, inside Quick proof", () => {
  const qp = (h) => (/<section class="pdxgap-qp"[\s\S]*?<!--\/pdxgap-qp-->/.exec(h) || [""])[0];
  for (const [key, bits] of [["bitcoin_crypto_support", ["not a fan of Bitcoin", "crypto capital of the planet"]], ["epstein_files_transparency", ["Yeah, I would", "really time for the country"]]]) {
    const h = withFlip.PDXConsistency.gapViewHtml("trump", key);
    const q = qp(h);
    assert.match(q, /Quick proof<\/div><div class="pdxgap-qp-g" data-pdxgap-qp-g="evidence"><div class="pdxgap-qp-lead pdxtl-flipproof"/);
    for (const b of bits) assert.equal(q.split(b).length - 1, 1, key + ": " + b);
    const blk = (/<section class="pdxtl-sheetflip[^"]*"[\s\S]*?<\/section>/.exec(h) || [""])[0];
    assert.doesNotMatch(blk, /pdxtl-quote/);
    assert.equal((h.match(/class="pdxgap-stance/g) || []).length, 1);
  }
  const tips = withFlip.PDXConsistency.gapViewHtml("trump", "no_tax_on_tips");
  assert.doesNotMatch(tips, /pdxtl-flipproof|pdxtl-sheetflip|data-pdxtl-how/);
  assert.match(tips, /<div class="pdxgap-qp-lead" data-pdxgap-qp-lead="1"><blockquote class="pdxgap-qp-quote"/);
});

test("issue sheet header shows the core topic above the issue", () => {
  const win = makeSandbox();
  const sb = vm.createContext(win);
  for (const f of [...FILES, "issue-map.js", "issue-colors.js", "pdx-issue-family.js"]) vm.runInContext(R(f), sb, { filename: f });
  const h = win.PDXConsistency.gapViewHtml("trump", "epstein_files_transparency");
  assert.match(h, /<span class="pdxgap-branch pdxc-ic pdxgap-tree" data-pdxgap-branch="transparency_ethics"[^>]*><a class="pdxgap-tree-core" href="\/i\/transparency_ethics/);
  assert.ok(h.indexOf("Core Topic") > 0 && h.indexOf("Core Topic") < h.indexOf('class="pdxgap-title'));
  assert.match(R("consistency.js"), /\.pdxgap-tree\+\.pdxgap-titlerow::before/);
  const self = win.PDXConsistency.gapViewHtml("trump", "election_integrity");
  assert.match(self, /pdxgap-tree-self/);
  assert.doesNotMatch(self, /pdxgap-tree-name/);
});

console.log((process.exitCode ? "✗" : "✓") + " stance timeline: " + passed + " tests passed");
process.exit(process.exitCode || 0);
