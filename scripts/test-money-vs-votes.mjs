#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-money-vs-votes.mjs — Data honesty, scoring, UI surfaces, and Compass
//                           tests for the Money vs. Votes feature
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { MIN_SCORED_VOTES, DISCLAIMER, scoreVote, billCitationRegex } from "./gen-money-vs-votes.mjs";
import { buildCompassMoneyVotesAnswerTurn } from "../netlify/lib/compass-money-votes.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

let passed = 0, failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log("  ✓ " + name); }
  catch (e) { failed++; console.log("  ✗ " + name + "\n     " + (e && e.message || e)); }
}

const data = JSON.parse(R("money-vs-votes.json"));
const WVA_LABELS = ["Backed up", "Mostly backs it up", "Mixed record", "Mostly contradicts", "Says one thing, does another"];

// ── 1. Data Honesty & Scoring Rules ─────────────────────────────────────────
await t("dataset carries required disclaimer, minScoredVotes=5, and primary sources", () => {
  assert.equal(data.disclaimer, DISCLAIMER);
  assert.equal(data.minScoredVotes, MIN_SCORED_VOTES);
  assert.equal(data.minScoredVotes, 5);
  assert.ok(Array.isArray(data.sources) && data.sources.length >= 3);
});

await t("pilot includes top-5 Congress member (jon_ossoff) plus Mike Lee and Ted Cruz", () => {
  for (const pid of ["jon_ossoff", "lee", "cruz"]) {
    assert.ok(data.members[pid], "missing pilot member: " + pid);
  }
  assert.ok(data.stats.billCount >= 20, "expected >= 20 federal bills");
  assert.ok(data.stats.topicCount >= 20, "expected >= 20 topics");
});

await t("every scored vote has a verified primary-source URL and FEC PAC donation; unstated & split votes stay unscored", () => {
  for (const m of Object.values(data.members)) {
    let scored = 0, matched = 0;
    for (const v of m.votes) {
      const documented = v.donorGroups.filter((g) => g.position === "support" || g.position === "oppose");
      const dirs = new Set(documented.map((g) => g.position));
      if (documented.length === 0) {
        assert.equal(v.voteScored, false, m.pid + " " + v.billKey + " unstated must be unscored");
        assert.equal(v.voteMatched, null);
      } else if (dirs.size > 1) {
        assert.equal(v.voteScored, false, m.pid + " " + v.billKey + " donor-split must be unscored");
        assert.equal(v.donorsSplit, true);
        assert.equal(v.voteMatched, null);
      } else {
        assert.equal(v.voteScored, true);
        scored++;
        if (v.voteMatched) matched++;
        for (const g of documented) {
          assert.ok(/^https:\/\//.test(g.positionUrl || ""), "scored position missing https URL: " + g.name + " on " + v.billKey);
          assert.ok(g.donated > 0, "scored group missing FEC PAC donation");
          assert.ok(g.ldaReports > 0, "scored group missing LDA reports");
        }
      }
    }
    assert.equal(m.scoredVotes, scored);
    assert.equal(m.matchedVotes, matched);
    if (scored < 5) {
      assert.equal(m.hasEnoughData, false);
      assert.equal(m.matchPct, null);
    } else {
      assert.equal(m.hasEnoughData, true);
      assert.equal(m.matchPct, Math.round((matched / scored) * 100));
    }
  }
});

await t("scoreVote unit logic handles support/oppose/unstated/split", () => {
  assert.deepEqual(scoreVote("yea", [{ position: "support" }]), { voteScored: true, voteMatched: true, donorsSplit: false, reason: "matched" });
  assert.deepEqual(scoreVote("nay", [{ position: "support" }]), { voteScored: true, voteMatched: false, donorsSplit: false, reason: "opposite" });
  assert.deepEqual(scoreVote("nay", [{ position: "oppose" }]),  { voteScored: true, voteMatched: true, donorsSplit: false, reason: "matched" });
  assert.deepEqual(scoreVote("yea", [{ position: "unstated" }]), { voteScored: false, voteMatched: null, donorsSplit: false, reason: "position_not_stated" });
  assert.deepEqual(scoreVote("yea", [{ position: "support" }, { position: "oppose" }]), { voteScored: false, voteMatched: null, donorsSplit: true, reason: "donors_split" });
  assert.ok(billCitationRegex("S.J.Res. 18").test("Lobbying on S.J.Res. 18 CFPB rule"));
  assert.ok(!billCitationRegex("H.R. 1").test("Lobbying on H.R. 100"));
});

// ── 2. Client Module UI & Honesty Checks ────────────────────────────────────
await t("money-vs-votes.js renders badges, Follow the Money, Topic, Bill, Compare, and Rep HTML without Word vs Action labels", async () => {
  const win = {
    location: { pathname: "/p/cruz", hash: "" },
    document: { readyState: "complete", addEventListener: () => {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null },
    addEventListener: () => {},
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(data) }),
    ISSUE_MAP: { gov_regulation: { label: "Government Regulation" } },
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(R("money-vs-votes.js"), ctx, { filename: "money-vs-votes.js" });
  await win.PDXMoneyVotes.load();

  const cruz = win.PDXMoneyVotes.getMember("cruz");
  const lee = win.PDXMoneyVotes.getMember("lee");
  const cruzBadge = win.PDXMoneyVotes.badgeHtml(cruz);
  const leeBadge = win.PDXMoneyVotes.badgeHtml(lee);
  {
    const badges = [win.PDXMoneyVotes.badgeHtml(cruz), leeBadge];
    for (const badge of badges) {
      assert.equal((badge.match(/<svg /g) || []).length, 2);
      assert.ok(badge.includes('Shows alignment, not proof of influence.'));
      assert.ok(badge.includes('href="#pdxsec-money-votes"'));
    }
  }
  assert.ok(cruzBadge.includes("Votes match donor lobbying: " + cruz.matchPct + "%"));
  assert.ok(cruzBadge.includes("Matched " + cruz.matchedVotes + " of " + cruz.scoredVotes + " scored votes"));
  assert.ok(leeBadge.includes("Not enough data yet"));

  const secHtml = win.PDXMoneyVotes.renderProfileSection(cruz, "");
  assert.ok(secHtml.includes(DISCLAIMER));
  assert.ok(secHtml.includes("#pdx-topic-lobbying"), "profile links to topic lobbying");
  assert.ok(secHtml.includes("Lobbied, position not stated"), "unstated filings honestly labeled");

  const topicHtml = win.PDXMoneyVotes.renderTopicSection("gov_regulation");
  assert.ok(topicHtml.includes("#pdxsec-money-votes"), "topic page links back to profile Follow the Money");
  assert.ok(topicHtml.includes(DISCLAIMER));

  const billHtml = win.PDXMoneyVotes.renderBillEnhancementHtml(data.bills["119|S.J.Res. 18"]);
  assert.ok(billHtml.includes("American Bankers Association"));
  assert.ok(billHtml.includes("#pdxsec-money-votes"));

  const cmpHtml = win.PDXMoneyVotes.compareCellHtml("cruz");
  assert.ok(cmpHtml.includes(cruz.matchPct + "%") && cmpHtml.includes("scored votes"));

  const repHtml = win.PDXMoneyVotes.repBadgeHtml("lee");
  assert.ok(repHtml.includes("Not enough data yet"));

  for (const forbidden of WVA_LABELS) {
    assert.ok(!cruzBadge.includes(forbidden), "badge must not reuse WvA label: " + forbidden);
    assert.ok(!cmpHtml.includes(forbidden), "compare cell must not reuse WvA label: " + forbidden);
  }
});

// ── 3. Compass Direct Answers ───────────────────────────────────────────────
await t("Compass answers bill lobbying and member Money vs. Votes questions with sources and links", () => {
  const bAns = buildCompassMoneyVotesAnswerTurn("Who lobbied on S.J.Res. 18?");
  assert.ok(bAns && bAns.direct_answer_kind === "money_vs_votes_bill");
  assert.ok(bAns.reply.includes("American Bankers Association"));
  assert.ok(bAns.reply.includes(DISCLAIMER));
  assert.ok(bAns.reply.includes("/b/119/sjres-18"));

  const mAns = buildCompassMoneyVotesAnswerTurn("Does Ted Cruz vote with donor lobbying?");
  assert.ok(mAns && mAns.direct_answer_kind === "money_vs_votes_member");
  assert.ok(mAns.reply.includes("Ted Cruz"));
  assert.ok(mAns.reply.includes(DISCLAIMER));
  assert.ok(mAns.reply.includes("/p/cruz#pdxsec-money-votes"));

  const leeAns = buildCompassMoneyVotesAnswerTurn("Money vs votes for Mike Lee");
  assert.ok(leeAns && leeAns.reply.includes("Not enough data yet"));
});

// ── 4. Page & Module Wiring ─────────────────────────────────────────────────
await t("all target HTML pages, Compare, and Compass wire money-vs-votes cleanly", () => {
  for (const page of ["person.html", "issue.html", "bill.html", "index.html", "find.html", "reps.html"]) {
    const html = R(page);
    assert.ok(html.includes("/money-vs-votes.css"), page + " missing CSS");
    assert.ok(html.includes("/money-vs-votes.js"), page + " missing JS");
  }
  assert.ok(R("compare-table.js").includes("PDXMoneyVotes"));
  assert.ok(R("netlify/lib/compass-direct-answers.mjs").includes("buildCompassMoneyVotesAnswerTurn"));
});

await t('Money vs. Votes chip sits below the whole Word vs Action card and topic chips reuse shared issue colors', async () => {
  const win = {
    location: { pathname: '/p/lee', hash: '' },
    document: { readyState: 'complete', addEventListener: () => {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null },
    addEventListener: () => {},
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(data) }),
    PDXIssueColors: { skin: (k) => k === 'climate_action'
      ? { on: true, style: '--pdx-ic:#22c55e;', attr: ' data-ic="on" style="--pdx-ic:#22c55e;"' }
      : { on: false, style: '', attr: '' } },
    setTimeout, clearTimeout, console,
  };
  win.window = win;
  vm.runInContext(R('money-vs-votes.js'), vm.createContext(win), { filename: 'money-vs-votes.js' });
  await win.PDXMoneyVotes.load();
  for (const m of Object.values(data.members)) {
    const html = win.PDXMoneyVotes.renderProfileSection(m, '');
    assert.equal((html.match(/<li class="pdxmvv-vote /g) || []).length, m.votes.length, m.pid + ' keeps every vote');
    assert.equal((html.match(/<li class="pdxmvv-donor"/g) || []).length, Math.min(8, m.topDonors.length));
  }
  const html = win.PDXMoneyVotes.renderProfileSection(data.members.lee, '');
  assert.ok(html.includes('data-pdxmvv-chip="climate_action" data-ic="on" style="--pdx-ic:#22c55e;"'));
  assert.ok(html.includes('pdxmvv-list-more'));
  assert.ok(R('money-vs-votes.js').includes("wvaBlock.insertAdjacentElement('afterend', existingWrap)"));
  const index = R('index.html').replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(index.includes('<script defer src="/money-vs-votes.js"></script>'), 'homepage loads the script outside comments');
});

console.log("\n" + passed + " passed, " + failed + " failed");
if (failed) process.exit(1);
