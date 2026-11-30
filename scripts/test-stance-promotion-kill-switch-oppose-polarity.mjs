#!/usr/bin/env node
// test-stance-promotion-kill-switch-oppose-polarity.mjs
//
// 1. KILL SWITCH. STANCE_PROMOTION_ENABLED (default on) gates every write of a
//    new or changed stance to the live store (pdx_stated_positions):
//      · off (anything but exactly "true") → no upsert, each candidate is still
//        logged with the reason it was skipped — directly and through the
//        locker re-score pass;
//      · on (unset, or exactly "true") → normal promotion.
// 2. OPPOSE POLARITY (R22). Clear oppose statements read as oppose; genuine
//    support statements keep their reads; someone else's view is zero weight;
//    the Talarico cost-of-living ground truth stays support 0.85.
// 3. RUN RATIO. The re-score pass logs the support:oppose ratio of the
//    candidates each run produced.
// 4. The ground-truth file is byte-for-byte unchanged.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as S from "../netlify/lib/stance-score-core.mjs";
import * as SP from "../netlify/lib/stated-positions-core.mjs";
import * as RS from "../netlify/lib/locker-rescore.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GT_PATH = path.join(root, "db/stance-ground-truth-talarico-cost-of-living.json");
const GT_SHA256 = "f2889f2a8e30dbae8f4bd099719ed2c53f290a9fb1a017ca0a3601b46da59586";
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const GT_BYTES_BEFORE = readFileSync(GT_PATH);

let failed = 0, passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.log(`  ✗ ${name}\n     ${String(e?.stack || e).split("\n").slice(0, 4).join("\n     ")}`); }
};

// ── fakes (same surface as the production stores / adapter) ─────────────────
const memStore = () => {
  const m = new Map();
  return {
    m,
    async get(k) { return m.has(k) ? JSON.parse(m.get(k)) : null; },
    async setJSON(k, v) { m.set(k, JSON.stringify(v)); return { modified: true }; },
    async delete(k) { m.delete(k); },
    async list({ prefix = "", directories = false } = {}) {
      const keys = [...m.keys()].filter((k) => k.startsWith(prefix));
      if (directories) return { directories: [...new Set(keys.map((k) => k.split("/")[0] + "/"))] };
      return { blobs: keys.map((key) => ({ key })) };
    },
  };
};
const memDb = () => {
  const rows = new Map();
  const calls = { upsert: [], withdraw: [] };
  return {
    rows, calls,
    async rowsFor(pid) { return [...rows.values()].filter((r) => r.politicianId === pid).map((r) => ({ ...r })); },
    async upsert(pid, rec, at) {
      calls.upsert.push(`${pid}|${rec.issueKey}`);
      const { issueKey, ...rest } = rec;
      rows.set(`${pid}|${issueKey}`, { ...rest, politicianId: pid, issueKey, status: "active", provenance: SP.PROVENANCE, updatedAt: at });
    },
    async withdraw(pid, keys, at) {
      for (const k of keys) { calls.withdraw.push(`${pid}|${k}`); const r = rows.get(`${pid}|${k}`); if (r) rows.set(`${pid}|${k}`, { ...r, status: "withdrawn", updatedAt: at }); }
    },
    async activePoliticians() { return [...new Set([...rows.values()].filter((r) => r.status === "active").map((r) => r.politicianId))]; },
  };
};
// Two strong own-page items on one issue → a strong stance qualifies.
const lockerItem = (pid, sid, over = {}) => ({
  politician_id: pid, topic: "social_security", position: "support", confidence: 0.9, strength: "strong",
  link: `https://${pid}.house.gov/${sid}`, rules_version: S.RULES_VERSION, source_type: "official press release", source_id: sid,
  excerpt: `I will always protect Social Security for every senior (${sid}).`, attribution: "official press release", date: "2026-11-01", ...over,
});
const seedLocker = async (store, pid) => {
  for (const sid of ["a1", "a2"]) await store.setJSON(`${pid}/social_security/${sid}.json`, lockerItem(pid, sid));
};
const withEnv = async (value, fn) => {
  const had = Object.prototype.hasOwnProperty.call(process.env, SP.STANCE_PROMOTION_ENV);
  const before = process.env[SP.STANCE_PROMOTION_ENV];
  if (value === undefined) delete process.env[SP.STANCE_PROMOTION_ENV]; else process.env[SP.STANCE_PROMOTION_ENV] = value;
  try { return await fn(); }
  finally { if (had) process.env[SP.STANCE_PROMOTION_ENV] = before; else delete process.env[SP.STANCE_PROMOTION_ENV]; }
};

console.log("stance promotion kill switch + oppose polarity (R22)");

// ── 1. kill switch ───────────────────────────────────────────────────────────
console.log(" 1 · kill switch");

await t("the flag: unset → on; exactly \"true\" → on; anything else → off", () => {
  assert.equal(SP.STANCE_PROMOTION_ENV, "STANCE_PROMOTION_ENABLED");
  assert.equal(SP.stancePromotionEnabled({}), true, "default is on");
  assert.equal(SP.stancePromotionEnabled({ STANCE_PROMOTION_ENABLED: "true" }), true);
  for (const v of ["false", "0", "", "TRUE", "True", " true", "yes", "1"]) assert.equal(SP.stancePromotionEnabled({ STANCE_PROMOTION_ENABLED: v }), false, JSON.stringify(v));
});

await t("kill switch OFF → no live stance write; the candidate is logged with the reason it was skipped", async () => {
  const locker = memStore(), db = memDb(), logs = [];
  await seedLocker(locker, "pz");
  const entries = await SP.lockerEntriesFor(locker, "pz");
  const r = await SP.syncPolitician("pz", entries, { db, log: (l) => logs.push(l), promotionEnabled: false });
  assert.equal(r.error, undefined);
  assert.deepEqual(db.calls.upsert, [], "nothing written to the live store");
  assert.equal(db.rows.size, 0);
  assert.deepEqual(r.upserts, []);
  assert.deepEqual(r.skipped.map((s) => `${s.issueKey}:${s.stance}/${s.strength}`), ["social_security:support/strong"]);
  assert.equal(r.skipped[0].reason, SP.PROMOTION_DISABLED_REASON);
  const line = logs.find((l) => l.startsWith("stated-positions: PROMOTION SKIPPED pz"));
  assert.ok(line, `a skipped-candidate line (logs: ${JSON.stringify(logs)})`);
  assert.match(line, /candidate social_security:support\/strong@0\.9 not written — STANCE_PROMOTION_ENABLED is not "true"/);
});

await t("kill switch OFF via the environment (no explicit option) → no live stance write", async () => {
  await withEnv("false", async () => {
    const locker = memStore(), db = memDb(), logs = [];
    await seedLocker(locker, "pz");
    const r = await SP.syncPolitician("pz", await SP.lockerEntriesFor(locker, "pz"), { db, log: (l) => logs.push(l) });
    assert.deepEqual(db.calls.upsert, []);
    assert.equal(r.skipped.length, 1);
    assert.ok(logs.some((l) => l.includes("PROMOTION SKIPPED")));
  });
});

await t("kill switch ON (unset or \"true\") → normal promotion, nothing skipped, same plan as before", async () => {
  for (const v of [undefined, "true"]) {
    await withEnv(v, async () => {
      const locker = memStore(), db = memDb(), logs = [];
      await seedLocker(locker, "pz");
      const r = await SP.syncPolitician("pz", await SP.lockerEntriesFor(locker, "pz"), { db, log: (l) => logs.push(l) });
      assert.deepEqual(db.calls.upsert, ["pz|social_security"], `flag ${JSON.stringify(v)}`);
      assert.equal(db.rows.get("pz|social_security").stance, "support");
      assert.equal(r.skipped, undefined, "no skipped list when the switch is on");
      assert.ok(!logs.some((l) => l.includes("PROMOTION SKIPPED")));
      assert.ok(logs.some((l) => /^stated-positions: pz — 1 promoted\/updated \(social_security:support\/strong\)/.test(l)));
    });
  }
});

await t("kill switch OFF leaves an existing live card exactly as it was (no update with the new read)", async () => {
  const locker = memStore(), db = memDb();
  await seedLocker(locker, "pz");
  await SP.syncPolitician("pz", await SP.lockerEntriesFor(locker, "pz"), { db, log: () => {}, promotionEnabled: true });
  const before = JSON.stringify(db.rows.get("pz|social_security"));
  // The evidence now reads the other side; with the switch off the card is not rewritten.
  for (const sid of ["a1", "a2"]) await locker.setJSON(`pz/social_security/${sid}.json`, lockerItem("pz", sid, { position: "oppose", excerpt: `I will vote to privatize Social Security (${sid}).` }));
  const r = await SP.syncPolitician("pz", await SP.lockerEntriesFor(locker, "pz"), { db, log: () => {}, promotionEnabled: false });
  assert.equal(JSON.stringify(db.rows.get("pz|social_security")), before);
  assert.deepEqual(r.skipped.map((s) => `${s.issueKey}:${s.stance}`), ["social_security:oppose"]);
});

// The re-score pass: an old-rules item on a page that now reads oppose.
const OPPOSE_BODY = "<h1>Child care</h1><p>I oppose universal child care.</p><p>I voted against federal funding for Head Start.</p>";
const rescoreFixture = async () => {
  const locker = memStore(), raws = memStore(), retired = memStore();
  const pid = "pq", sid = "cc1", link = `https://${pid}.house.gov/${sid}`;
  await raws.setJSON(`${pid}/child_care/${sid}/2026-11-20T10-00-00Z.json`, {
    url: link, final_url: link, fetched_at: "2026-11-20T10:00:00Z", source_type: "official press release",
    politician_id: pid, topic: "child_care", http_status: 200, source_id: sid, body: OPPOSE_BODY,
  });
  await locker.setJSON(`${pid}/child_care/${sid}.json`, {
    politician_id: pid, topic: "child_care", position: "support", confidence: 0.9, strength: "strong", link,
    rules_version: "phase9-v2", source_type: "official press release", source_id: sid, excerpt: "I oppose universal child care.",
    attribution: "official press release", date: "2026-11-01",
  });
  await locker.setJSON(`${pid}/child_care/cc2.json`, {
    politician_id: pid, topic: "child_care", position: "oppose", confidence: 0.9, strength: "strong", link: `https://${pid}.house.gov/cc2`,
    rules_version: S.RULES_VERSION, source_type: "official press release", source_id: "cc2", excerpt: "I am against universal pre-K.",
    attribution: "official press release", date: "2026-11-02",
  });
  return { locker, raws, retired, pid };
};
const runPass = async (promotionEnabled) => {
  const { locker, raws, retired, pid } = await rescoreFixture();
  const db = memDb(), logs = [];
  const log = (l) => logs.push(l);
  const sync = async (p) => { const r = await SP.syncPolitician(p, await SP.lockerEntriesFor(locker, p), { db, log, promotionEnabled }); if (r.error) throw new Error(r.error); };
  let st = null;
  for (let i = 0; i < 20 && !st?.complete; i++) st = await RS.rescoreStep(st, { lockerStore: locker, rawStore: raws, retiredStore: retired, budgetMs: 10_000, log, sync });
  return { st, db, logs, locker, pid };
};

await t("locker re-score with the kill switch OFF: the item is re-read, the candidate logged, no live stance written", async () => {
  const { st, db, logs, locker, pid } = await runPass(false);
  assert.equal(st.complete, true);
  const item = await locker.get(`${pid}/child_care/cc1.json`);
  assert.equal(item.position, "oppose", "the Locker item takes today's (oppose) read");
  assert.deepEqual(db.calls.upsert, [], "no write to the live store");
  assert.ok(logs.some((l) => /^stated-positions: PROMOTION SKIPPED pq — candidate child_care:oppose\/strong/.test(l)), logs.join("\n"));
});

await t("locker re-score with the kill switch ON: normal promotion", async () => {
  const { db, logs } = await runPass(true);
  assert.deepEqual(db.calls.upsert, ["pq|child_care"]);
  assert.equal(db.rows.get("pq|child_care").stance, "oppose");
  assert.ok(!logs.some((l) => l.includes("PROMOTION SKIPPED")));
});

await t("each run logs the support:oppose ratio of the candidates it produced", async () => {
  const { st, logs } = await runPass(true);
  const line = logs.find((l) => l.startsWith("locker-rescore: candidates this run"));
  assert.ok(line, logs.join("\n"));
  assert.match(line, /support 0, oppose 1, mixed 0 — support:oppose 0:1 \(oppose share 100\.0%\)/);
  assert.deepEqual(st.tallies.candidates, { support: 0, oppose: 1, mixed: 0, other: 0 });
  assert.match(RS.rescoreSummaryLine(st), /candidates this pass: support 0, oppose 1/);
  assert.deepEqual(SP.sideRatio([{ stance: "support" }, { position: "support" }, { stance: "oppose" }, { stance: "mixed" }]),
    { support: 2, oppose: 1, mixed: 1, other: 0, oppose_share: 0.333 });
});

// ── 2. oppose polarity ───────────────────────────────────────────────────────
console.log(" 2 · oppose polarity (R22)");
const read = (topic, s, pid = null) => { const r = S.classify(s, topic, pid); return r.kind === "clear" ? r.side : r.kind || "none"; };

await t("clear oppose statements now read as oppose (they read support or a mention before)", () => {
  const cases = [
    ["child_care", "I oppose universal child care."], // was: support
    ["child_care", "I am against universal pre-K."], // was: mention
    ["child_care", "I reject the push to expand universal child care."], // was: support
    ["housing", "I oppose building more affordable housing in our neighborhood."], // was: support
    ["infrastructure", "I oppose the infrastructure bill."], // was: mention
    ["infrastructure", "I voted against the infrastructure package because it was bloated."], // was: mention
    ["infrastructure", "I will not support more spending on infrastructure."], // was: mention (negated)
    ["broadband", "I oppose federal broadband subsidies."], // was: mention
    ["stock_trading_ban", "I will vote against the stock trading ban."], // was: support
    ["stock_trading_ban", "I oppose a stock trading ban for members of Congress."], // was: support
    ["campaign_finance", "I am against limits on super PACs."], // was: support
  ];
  for (const [topic, s] of cases) assert.equal(read(topic, s), "oppose", `${topic}: ${s}`);
});

await t("a whole page of clear oppose statements scores as an oppose candidate", () => {
  const raw = { url: "https://pq.house.gov/cc", final_url: "https://pq.house.gov/cc", fetched_at: "2026-11-20T10:00:00Z", source_type: "official press release",
    politician_id: "pat_quinn", topic: "child_care", http_status: 200, body: OPPOSE_BODY };
  const c = S.scoreAllTopics(raw).find((x) => x.topic === "child_care");
  assert.ok(c, "a child_care candidate");
  assert.equal(c.position, "oppose");
});

await t("genuine support and defending statements keep their reads", () => {
  const cases = [
    ["child_care", "I support universal child care.", "support"],
    ["child_care", "We will make child care affordable for every family.", "support"],
    ["infrastructure", "I will rebuild our roads and bridges.", "support"],
    ["broadband", "I will expand rural broadband access.", "support"],
    ["free_speech", "I will always fight against government censorship.", "support"],
    ["social_security", "I oppose cuts to Social Security.", "support"],
    ["social_security", "I will fight every attempt to privatize Social Security.", "support"],
    ["campaign_finance", "I oppose dark money in our elections.", "support"],
    ["child_care", "I will fight against sky-high child care costs.", "support"],
  ];
  for (const [topic, s, want] of cases) assert.equal(read(topic, s), want, `${topic}: ${s}`);
});

await t("negated, conditional and other people's opposition is not the speaker's oppose", () => {
  assert.equal(read("child_care", "I would never oppose universal child care."), "mention");
  assert.notEqual(read("child_care", "If we do not support universal child care, families fall behind."), "oppose");
  assert.notEqual(read("child_care", "Those who oppose universal child care are wrong."), "oppose");
  assert.equal(read("child_care", "Democrats want to expand universal child care."), "mention");
});

await t("third-party attribution no longer leaks into the speaker's voice", () => {
  for (const s of [
    "Critics say we must expand universal child care.",
    "Activists demand we expand child care.",
    "Many people believe we should expand child care.",
    "The radical left wants to expand child care.",
    "Supporters of the bill say it will expand child care.",
  ]) assert.equal(read("child_care", s), "mention", s);
  for (const s of ["Washington bureaucrats want to fund broadband with your tax dollars.", "Liberals keep pushing to expand broadband subsidies."]) assert.equal(read("broadband", s), "mention", s);
  // …while the speaker's own words are unchanged.
  assert.equal(read("child_care", "Critics say it cannot be done, but I will expand universal child care."), "support");
});

// ── 3. ground truth ──────────────────────────────────────────────────────────
console.log(" 3 · ground truth");
// The Talarico page fixture is the one test-stance-score.mjs scores (read from that file, not copied).
const scoreSrc = readFileSync(path.join(root, "scripts/test-stance-score.mjs"), "utf8");
const PAGE = scoreSrc.slice(scoreSrc.indexOf("const PAGE = `") + "const PAGE = `".length, scoreSrc.indexOf("`;", scoreSrc.indexOf("const PAGE = `")));
const TALARICO = Object.freeze({ url: "https://jamestalarico.com/issue/taxes-cost-of-living/", final_url: "https://jamestalarico.com/issue/taxes-cost-of-living/",
  fetched_at: "2026-11-07T08:00:00.000Z", source_type: "campaign issue page", politician_id: "james_talarico", topic: "cost_living",
  http_status: 200, content_type: "text/html; charset=UTF-8", body_chars: PAGE.length, body: PAGE });

await t("Talarico cost of living stays support 0.85 (Δ 0.00 against the ground truth)", () => {
  assert.ok(PAGE.includes("Taxes &amp; Cost of Living"), "the page fixture was found");
  const gt = JSON.parse(readFileSync(GT_PATH, "utf8"));
  assert.equal(gt.position, "support"); assert.equal(gt.confidence, 0.85);
  const r = S.scoreAgainstGroundTruth(TALARICO, gt, { log: () => {} });
  assert.equal(r.candidate.position, "support");
  assert.equal(r.candidate.confidence, 0.85);
  assert.equal(r.comparison.delta, 0);
  const all = S.scoreAllTopics(TALARICO).find((c) => c.topic === "cost_living");
  assert.equal(all.position, "support"); assert.equal(all.confidence, 0.85);
});

await t("the ground-truth file is byte-for-byte unchanged", () => {
  assert.equal(sha(GT_PATH), GT_SHA256);
  assert.ok(readFileSync(GT_PATH).equals(GT_BYTES_BEFORE), "not modified during this run");
});

await t("the rules version is unchanged (no Locker-wide re-score is triggered by R22)", () => {
  assert.equal(S.RULES_VERSION, "phase9-v3");
});

console.log(failed ? `✗ kill switch + oppose polarity: ${passed} passed, ${failed} failed` : `✓ kill switch + oppose polarity: ${passed} passed, 0 failed`);
process.exit(failed ? 1 : 0);
