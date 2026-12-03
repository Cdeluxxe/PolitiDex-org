#!/usr/bin/env node
// test-admin-system-summary.mjs — the "System summary" card on /admin.
//   · The summary builder turns fixture status (roster, Locker baseline cache,
//     stance rows, formal-vote ids, campaign-pages ledger + runs, floor-remarks
//     scoring state) into the key totals and quality percentages.
//   · The API serves it only to the curator and survives a failed input.
//   · The card renders the key totals from fixture data, and Refresh reloads
//     them (new fixture → new numbers on screen).
//   · The card sits inside the admin template; the old Utah/Firestore stats are
//     and the bulk import section are gone; the admin page is not precached.
//   · The "Since launch" block renders lifetime totals and one efficiency
//     line per generator from fixture status data.
//   node scripts/test-admin-system-summary.mjs   (no network, no database)
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const S = await imp('netlify/lib/system-summary.mjs');
const HB = await imp('netlify/lib/raw-ingest-heartbeat.mjs');
const api = await imp('netlify/functions/system-summary-admin.mts');
const auth = await imp('netlify/lib/admin-auth.mjs');
const { BASELINE_CACHE_KEY } = await imp('netlify/lib/evidence-locker-core.mjs');
const { CAMPAIGN_PAGES_LEDGER_KEY } = await imp('netlify/lib/raw-ingest-campaign-pages.mjs');
const { SUGGESTIONS_KEY } = await imp('netlify/lib/raw-ingest-suggestions.mjs');
const { SCORE_STATE_KEY } = await imp('netlify/lib/crec-floor-score.mjs');

let failures = 0, passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { failures++; console.error('  ✗', name, '\n    ', e.message); }
};
const memStore = (init = {}) => {
  const data = new Map(Object.entries(init));
  return {
    data,
    async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async setJSON(k, v) { data.set(k, JSON.parse(JSON.stringify(v))); return { modified: true }; },
  };
};

const NOW = new Date('2026-12-01T19:00:00.000Z');
const H = (h) => new Date(NOW.getTime() - h * 3600_000).toISOString();
const roster = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((p) => ({ politician_id: p }));
const baseline = {
  computed_at: H(0.25),
  counts: { 'a|cost_living': { strong: 3, weak: 1 }, 'a|healthcare_costs': { strong: 1, weak: 0 }, 'b|cost_living': { strong: 0, weak: 2 }, 'c|guns': { strong: 0, weak: 0 }, 'zz|guns': { strong: 1, weak: 0 } },
  video: { a: { items: 2, topics: {} } },
};
const stances = [
  { politician_id: 'a', n: 2, strong: 2, recent: 1 },
  { politician_id: 'b', n: 1, strong: 0, recent: 0 },
  { politician_id: 'zz', n: 1, strong: 1, recent: 1 },
];
const formalPids = ['a', 'c', 'd', 'e', 'not_on_roster'];
const ledger = { pids: {
  a: { topics: { cost_living: { url: 'https://a.example', at: H(2), locker_at: H(2), locker_written: 2 }, healthcare_costs: { url: 'https://a.example/h', at: H(30), locker_at: H(30), locker_written: 5 } } },
  b: { topics: { cost_living: { url: 'https://b.example', at: H(5) } } },
} };
const cpRuns = [{ at: H(0.05), result: 'ok', list_source: 'blobs', blob_politicians: 7, pages_pulled: 1, locker_writes: 2, errors: [] }];
const floorTotals = { remarks: 5400, matched: 5000, politicians: 410, record_days: 120 };
const crec = { latest: { ranAt: H(1), scored: 20, clear: 6, promoted: 3 }, recentPromoted: [{ promotedAt: H(1) }, { promotedAt: H(3) }, { promotedAt: H(40) }] };

await t('the builder computes roster, Locker, stance, lane and quality totals', () => {
  const s = S.buildSystemSummary({ roster, baseline, stances, formalPids, ledger, cpRuns, crec, now: NOW });
  assert.deepEqual(s.roster, {
    total: 10, with_stance: 2, with_formal_record: 4, with_locker: 2,
    sitting_legislators: null, sitting_with_formal_record: null, formal_record: null,
  });
  assert.equal(s.locker.total, 8); // 4 + 1 + 2 + zz 1 (zero pair skipped)
  assert.equal(s.locker.strong, 5);
  assert.equal(s.locker.by_source.video_or_speech, 2);
  assert.deepEqual({ pairs: s.stances.pairs, strong: s.stances.strong, p24: s.stances.promoted_24h }, { pairs: 4, strong: 3, p24: 2 });
  assert.equal(s.campaign_pages.discovered_politicians, 7);
  assert.equal(s.campaign_pages.pages_pulled_24h, 2);
  assert.equal(s.campaign_pages.locker_written_24h, 2);
  assert.equal(s.floor_remarks.clear, 6);
  assert.equal(s.floor_remarks.no_clear, 14);
  assert.equal(s.floor_remarks.locker_promoted_24h, 2);
  assert.equal(s.quality.pct_with_stance, 20);
  assert.equal(s.quality.pct_with_formal_record, 40);
  assert.deepEqual(s.quality.stale, []);
});

await t('sittingLegislatorKind classifies sitting Congress and state legislators, including leadership', () => {
  const kind = S.sittingLegislatorKind;
  assert.equal(kind('U.S. Representative'), 'congress');
  assert.equal(kind('U.S. Senator'), 'congress');
  assert.equal(kind('U.S. Senator (Independent)'), 'congress');
  assert.equal(kind('Speaker of the U.S. House'), 'congress');
  assert.equal(kind('House Majority Whip'), 'congress');
  assert.equal(kind('U.S. Senate Minority Leader'), 'congress');
  assert.equal(kind('Senate Agriculture Chair'), 'congress');
  assert.equal(kind('DCCC Chair'), 'congress');
  assert.equal(kind('Congressional Progressive Caucus Chair'), 'congress');
  assert.equal(kind('Texas State Representative'), 'state');
  assert.equal(kind('New York State Assembly Member'), 'state');
  assert.equal(kind('Virginia State House Delegate'), 'state');
  assert.equal(kind('Nebraska State Senator'), 'state');
  assert.equal(kind('State Senate President'), 'state');
  assert.equal(kind('Utah Senate President'), 'state');
  assert.equal(kind('UT House Speaker'), 'state');
  assert.equal(kind('State Senate Majority Leader'), 'state');
  assert.equal(kind('U.S. House Candidate (TX-01)'), null);
  assert.equal(kind('Utah State Senate Candidate (District 18)'), null);
  assert.equal(kind('Former U.S. Rep'), null);
  assert.equal(kind('Former Utah House Speaker'), null);
  assert.equal(kind('Governor'), null);
  assert.equal(kind('Lieutenant Governor'), null);
  assert.equal(kind('U.S. Trade Representative'), null);
  assert.equal(kind('Mayor of Houston'), null);
  assert.equal(kind('Logan City School Board · President (District 4)'), null);
});

await t('officeStateLabel normalizes district and abbreviation state fields', () => {
  assert.equal(S.officeStateLabel('Florida · FL-04'), 'Florida');
  assert.equal(S.officeStateLabel('Texas'), 'Texas');
  assert.equal(S.officeStateLabel('UT District 17 (Davis County)', 'Utah State Representative'), 'Utah');
  assert.equal(S.officeStateLabel('KY-04', 'U.S. Representative'), 'Kentucky');
  assert.equal(S.officeStateLabel('', 'Utah Senate President'), 'Utah');
  assert.equal(S.officeStateLabel('', 'UT House Speaker'), 'Utah');
});


await t('the builder counts formal-vote coverage against sitting legislators when office identity is provided', () => {
  const people = {
    a: { o: 'U.S. Representative', s: 'Texas · TX-01' },
    b: { o: 'U.S. Senate Candidate', s: 'Texas' },
    c: { o: 'Texas State Representative', s: 'Texas' },
    d: { o: 'Governor', s: 'Texas' },
    e: { o: 'Utah State Senator', s: 'Utah' },
    f: { o: 'House Majority Whip', s: 'Florida' },
    g: { o: 'Mayor of Houston', s: 'Texas' },
  };
  const s = S.buildSystemSummary({ roster, people, formalPids, now: NOW });
  assert.equal(s.roster.total, 10);
  assert.equal(s.roster.with_formal_record, 4); // a, c, d, e (d is governor)
  assert.equal(s.roster.sitting_legislators, 4); // a, c, e, f
  assert.equal(s.roster.sitting_with_formal_record, 3); // a, c, e
  assert.equal(s.quality.pct_with_formal_record, 75);
  assert.deepEqual(s.roster.formal_record.congress, { sitting: 2, with_record: 1 });
  assert.deepEqual(s.roster.formal_record.state, { sitting: 2, with_record: 2 });
  assert.deepEqual(s.roster.formal_record.missing_states, [
    { state: 'Florida', sitting: 1, with_record: 0, missing: 1 },
  ]);
});

await t('a row office field wins over the people map, and coverage is omitted without identity', () => {
  const people = { a: { o: 'Governor', s: 'Texas' } };
  const rows = [{ politician_id: 'a', office: 'U.S. Senator', state: 'Texas' }, { politician_id: 'b' }];
  const s = S.buildSystemSummary({ roster: rows, people, formalPids: ['a'], now: NOW });
  assert.equal(s.roster.sitting_legislators, 1);
  assert.equal(s.roster.sitting_with_formal_record, 1);
  assert.equal(s.roster.formal_record.congress.sitting, 1);
  const bare = S.buildSystemSummary({ roster, formalPids, now: NOW });
  assert.equal(bare.roster.sitting_legislators, null);
  assert.equal(bare.quality.pct_with_formal_record, 40);
});


await t('the builder derives lifetime lane totals and recent-run efficiency from the same inputs', () => {
  const runs = [
    { at: H(0.05), result: 'ok', list_source: 'blobs', blob_politicians: 7, pages_pulled: 4, pages_failed: 0, locker_writes: 3 },
    { at: H(0.15), result: 'partial', list_source: 'blobs', pages_pulled: 2, pages_failed: 1, locker_writes: 1 },
    { at: H(0.25), result: 'failed', list_source: null, pages_pulled: 0, pages_failed: 2, locker_writes: 0 },
  ];
  const s = S.buildSystemSummary({ roster, ledger, cpRuns: runs, floorTotals, now: NOW });
  // Lifetime: every pair on the ledger, not only the last 24 h.
  assert.equal(s.campaign_pages.pages_pulled_total, 3);
  assert.equal(s.campaign_pages.pages_scored_total, 2);
  assert.equal(s.campaign_pages.locker_written_total, 7);
  assert.equal(s.campaign_pages.pages_pulled_24h, 2); // unchanged
  assert.deepEqual(s.campaign_pages.recent_runs, { runs: 3, ok: 1, partial: 1, failed: 1, pages_pulled: 6, pages_failed: 3, locker_writes: 4, oldest_at: H(0.25) });
  assert.deepEqual(s.floor_remarks_totals, floorTotals);
  // Missing inputs stay null rather than reading as zero.
  const empty = S.buildSystemSummary({ roster, now: NOW });
  assert.equal(empty.floor_remarks_totals, null);
  assert.equal(empty.campaign_pages, null);
});

await t('missing inputs come back null, and old Locker counts are flagged stale', () => {
  const s = S.buildSystemSummary({ roster, baseline: { ...baseline, computed_at: H(5) }, now: NOW });
  assert.equal(s.stances, null);
  assert.equal(s.roster.with_stance, null);
  assert.equal(s.roster.with_formal_record, null);
  assert.equal(s.campaign_pages, null);
  assert.ok(s.quality.stale.some((x) => /Locker counts are 5 h old/.test(x)));
  // Missing stance / snapshot / budget / kill-switch inputs do not add warnings.
  assert.ok(!s.quality.stale.some((x) => /stance rows|Locker politician count|discovery search budget|stance promotion is off|raw-ingest:/.test(x)));
});

// ── Freshness flags (stances, Locker growth, discovery budget, kill switch) ──
const MID = new Date('2026-12-10T19:00:00.000Z'); // UTC day 10, for budget-pace cases
const agoIso = (ms, now = NOW) => new Date(now.getTime() - ms).toISOString();

await t('stance freshness: flags when the last promotion is older than 24 h, and stays quiet otherwise', () => {
  const staleOf = (rows, now = NOW) => S.buildSystemSummary({ roster, stances: rows, now }).quality.stale;
  assert.equal(S.stanceFreshnessWarning(null, NOW.getTime()), null);
  assert.ok(staleOf([{ politician_id: 'a', n: 1, strong: 1, recent: 0, last_promoted_at: agoIso(36 * 3600_000) }]).some((x) => /no new active stance rows in 24 h \(last promoted 36 h ago\)/.test(x)));
  assert.ok(!staleOf([{ politician_id: 'a', n: 1, strong: 1, recent: 1, last_promoted_at: agoIso(2 * 3600_000) }]).some((x) => /no new active stance rows/.test(x)));
  // Date objects (as a SQL driver may return) and the no-timestamp fallback.
  assert.ok(staleOf([{ politician_id: 'a', n: 1, strong: 1, recent: 0, last_promoted_at: new Date(NOW.getTime() - 36 * 3600_000) }]).some((x) => /last promoted 36 h ago/.test(x)));
  assert.ok(staleOf([{ politician_id: 'a', n: 1, strong: 1, recent: 0 }]).some((x) => x === 'no new active stance rows in 24 h'));
  assert.ok(!staleOf([{ politician_id: 'a', n: 1, strong: 1, recent: 1 }]).some((x) => /no new active stance rows/.test(x)));
  assert.ok(staleOf([{ politician_id: 'a', n: 1, strong: 1, recent: 0, last_promoted_at: agoIso(72 * 3600_000) }]).some((x) => /no new active stance rows in 3 days \(last promoted 72 h ago\)/.test(x)));
  assert.ok(!S.buildSystemSummary({ roster, now: NOW }).quality.stale.some((x) => /stance rows/.test(x)));
});

await t('Locker growth: flags a flat or dropped politician count versus a 24 h-old snapshot', () => {
  const withSnap = (snapshots) => S.buildSystemSummary({ roster, baseline, snapshots, now: NOW }).quality.stale.filter((x) => /Locker politician count/.test(x));
  assert.deepEqual(withSnap(null), []);
  assert.deepEqual(withSnap({ samples: [{ at: H(5), locker_politicians: 2, stance_politicians: 2 }] }), []);
  assert.deepEqual(withSnap({ samples: [{ at: H(24), locker_politicians: 2, stance_politicians: 2 }] }), ['Locker politician count is unchanged at 2 for 24 h']);
  assert.ok(withSnap({ samples: [{ at: H(30), locker_politicians: 5, stance_politicians: 2 }] })[0].includes('dropped from 5 to 2 over 30 h'));
  assert.deepEqual(withSnap({ samples: [{ at: H(24), locker_politicians: 1, stance_politicians: 1 }] }), []); // grew 1 → 2
});

await t('discovery budget: flags exhaustion and a paced run-out before day 20, not a historical burn rate', () => {
  const w = (status, now) => S.discoveryBudgetPaceWarning(status, now);
  assert.equal(w(null, MID), null);
  assert.equal(w({ limit: 3000, used: 3000, remaining: 0, month: '2026-12' }, MID), 'discovery search budget is exhausted (3000 of 3000 used in 2026-12)');
  // Day 10 19:00 UTC, 84 scheduled runs left. A fast start that pacing can still
  // spread over those runs does not warn (the old used/day projection would have).
  assert.equal(w({ limit: 3000, used: 2000, remaining: 1000, month: '2026-12' }, MID), null);
  assert.equal(w({ limit: 3000, used: 1000, remaining: 2000, month: '2026-12' }, MID), null);
  assert.equal(w({ limit: 5000, used: 2000, remaining: 3000, month: '2026-12' }, MID), null);
  assert.equal(w({ limit: 5000, used: 4000, remaining: 1000, month: '2026-12' }, MID), null);
  // 800 of 5,000 by Dec 3: historical pace ran out around the 19th; scheduled
  // pacing (4,200 / 112 runs) fits the month, so the card stays quiet.
  assert.equal(w({ limit: 5000, used: 800, remaining: 4200, month: '2026-12' }, new Date('2026-12-03T18:26:00Z')), null);
  // Fewer searches left than runs: later runs send 1 until empty. 36 left from
  // Dec 11 00:00 exhausts on Dec 19 18:00, before day 20. 37 left lands on day 20.
  assert.match(w({ limit: 3000, used: 2964, remaining: 36, month: '2026-12' }, MID), /on pace to run out around day 19 of the month \(2964 of 3000 used by day 10; projected 3000 for the month\)/);
  assert.equal(w({ limit: 3000, used: 2963, remaining: 37, month: '2026-12' }, MID), null);
  // Day 1: pace is too noisy, even with a high burn; remaining 0 still flags.
  assert.equal(w({ limit: 3000, used: 800, remaining: 2200, month: '2026-12' }, NOW), null);
  assert.match(w({ limit: 3000, used: 3000, remaining: 0, month: '2026-12' }, NOW), /exhausted/);
  const s = S.buildSystemSummary({ roster, discoveryBudget: { limit: 3000, used: 2964, remaining: 36, month: '2026-12' }, now: MID });
  assert.ok(s.quality.stale.some((x) => /on pace to run out around day 19/.test(x)));
  const ok = S.buildSystemSummary({ roster, discoveryBudget: { limit: 5000, used: 800, remaining: 4200, month: '2026-12' }, now: MID });
  assert.ok(!ok.quality.stale.some((x) => /discovery search budget is on pace/.test(x)));
});

await t('promotion kill switch off is flagged; unset or on is not', () => {
  assert.equal(S.promotionSwitchWarning(undefined), null);
  assert.equal(S.promotionSwitchWarning(true), null);
  assert.equal(S.promotionSwitchWarning(false), 'stance promotion is off (STANCE_PROMOTION_ENABLED is not "true")');
  const s = S.buildSystemSummary({ roster, promotionEnabled: false, now: NOW });
  assert.ok(s.quality.stale.includes('stance promotion is off (STANCE_PROMOTION_ENABLED is not "true")'));
  assert.deepEqual(S.buildSystemSummary({ roster, promotionEnabled: true, now: NOW }).quality.stale, []);
});

await t('raw-ingest heartbeat: a fresh finish is quiet, a stale or missing-finish start warns, and a missing doc does not', () => {
  const staleOf = (heartbeat, now = NOW) => S.buildSystemSummary({ roster, heartbeat, now }).quality.stale.filter((x) => /raw-ingest:/.test(x));
  assert.deepEqual(staleOf(null), []);
  assert.deepEqual(staleOf({}), []);
  assert.deepEqual(HB.rawIngestStallWarnings(null, NOW.getTime()), []);
  const fresh = HB.recordHeartbeatFinish(null, { at: agoIso(5 * 60_000), duration_ms: 12_000, outcome: 'ok', started_at: agoIso(5 * 60_000 + 12_000) });
  assert.deepEqual(staleOf(fresh), []);
  const stale = HB.recordHeartbeatFinish(null, { at: agoIso(25 * 60_000), duration_ms: 12_000, outcome: 'ok' });
  assert.deepEqual(staleOf(stale), ['raw-ingest: no run has finished in 25 min (runs may be timing out)']);
  // A start with no finish uses the start time; first deploy with neither stays quiet.
  assert.deepEqual(staleOf(HB.recordHeartbeatStart(null, { at: agoIso(28 * 60_000) })), ['raw-ingest: no run has finished in 28 min (runs may be timing out)']);
  assert.deepEqual(staleOf(HB.recordHeartbeatStart(null, { at: agoIso(5 * 60_000) })), []);
  const hours = HB.recordHeartbeatFinish(null, { at: agoIso(5 * 3600_000), duration_ms: 12_000, outcome: 'ok' });
  assert.deepEqual(staleOf(hours), ['raw-ingest: no run has finished in 5 h (runs may be timing out)']);
  // A cluster of hard-stop / slow finishes, even with a recent last finish.
  let clustered = null;
  for (let i = 12; i >= 1; i--) {
    const outcome = i <= 4 ? 'hard_stop' : (i === 5 ? 'slow' : 'ok');
    clustered = HB.recordHeartbeatFinish(clustered, { at: agoIso(i * 5 * 60_000), duration_ms: outcome === 'slow' ? 30_000 : 12_000, outcome });
  }
  assert.ok(staleOf(clustered).includes('raw-ingest: 5 of last 12 runs hit the hard stop or were slow'));
  assert.ok(!staleOf(clustered).some((x) => /no run has finished/.test(x)));
  assert.equal(HB.heartbeatOutcome({ hard_stop: { at_ms: 36_000 } }), 'hard_stop');
  assert.equal(HB.heartbeatOutcome({ score_gate: { deferred: 2 }, duration_ms: 10_000, budget_ms: 25_000 }), 'deferred');
  assert.equal(HB.heartbeatOutcome({ duration_ms: 30_000, budget_ms: 25_000 }), 'slow');
  assert.equal(HB.heartbeatOutcome({ ok: true, duration_ms: 12_000, budget_ms: 25_000 }), 'ok');
});

await t('coverage snapshot keeps ~7 days of samples and skips a write inside the interval when counts are unchanged', () => {
  const a = S.recordSummarySnapshot(null, { at: H(30), locker_politicians: 2, stance_politicians: 1 }, { now: NOW });
  assert.equal(a.changed, true);
  assert.equal(a.samples.length, 1);
  const b = S.recordSummarySnapshot({ samples: [{ at: H(0.1), locker_politicians: 2, stance_politicians: 1 }, { at: H(8 * 24), locker_politicians: 1, stance_politicians: 0 }] }, { at: NOW.toISOString(), locker_politicians: 2, stance_politicians: 1 }, { now: NOW });
  assert.equal(b.changed, false); // 0.1 h ago, same counts; 8-day sample pruned
  assert.equal(b.samples.length, 1);
  const c = S.recordSummarySnapshot({ samples: [{ at: H(0.1), locker_politicians: 2, stance_politicians: 1 }] }, { at: NOW.toISOString(), locker_politicians: 3, stance_politicians: 1 }, { now: NOW });
  assert.equal(c.changed, true); // counts changed, even inside the interval
  assert.equal(c.samples.at(-1).locker_politicians, 3);
});

await t('weekly growth: current minus the oldest snapshot in the last ~7 days (at least 24 h old)', () => {
  const snap = (hoursAgo, locker, stance) => ({ at: H(hoursAgo), locker_politicians: locker, stance_politicians: stance });
  // Two baselines in the window: 7 days and 3 days — use the oldest (7d).
  const g = S.weeklyCoverageGrowth({
    lockerPoliticians: 14, stancePoliticians: 7,
    snapshots: { samples: [snap(3 * 24, 10, 5), snap(7 * 24, 2, 2), snap(5, 14, 7)] },
    now: NOW,
  });
  assert.deepEqual({ delta: g.locker.delta, from: g.locker.from, to: g.locker.to, days: g.locker.days }, { delta: 12, from: 2, to: 14, days: 7 });
  assert.equal(g.locker.label, '+12 politicians this week');
  assert.deepEqual({ delta: g.stance.delta, from: g.stance.from, days: g.stance.days }, { delta: 5, from: 2, days: 7 });
  assert.equal(g.stance.label, '+5 politicians this week');
  // Wired through the builder (fixture Locker/stance counts are both 2).
  const s = S.buildSystemSummary({
    roster, baseline, stances,
    snapshots: { samples: [snap(7 * 24, 1, 0)] },
    now: NOW,
  });
  assert.equal(s.quality.weekly_growth.locker.label, '+1 politicians this week');
  assert.equal(s.quality.weekly_growth.stance.label, '+2 politicians this week');
});

await t('weekly growth: shorter span, no baseline, a decline, and a zero change', () => {
  const snap = (hoursAgo, locker, stance) => ({ at: H(hoursAgo), locker_politicians: locker, stance_politicians: stance });
  const at = (hoursAgo, locker, stance) => S.weeklyCoverageGrowth({ lockerPoliticians: locker, stancePoliticians: stance, snapshots: { samples: [snap(hoursAgo, 5, 5)] }, now: NOW });
  // 3-day baseline, current 13 / 5.
  const short = S.weeklyCoverageGrowth({ lockerPoliticians: 13, stancePoliticians: 5, snapshots: { samples: [snap(3 * 24, 5, 5)] }, now: NOW });
  assert.equal(short.locker.days, 3);
  assert.equal(short.locker.label, '+8 politicians in last 3 days');
  assert.equal(short.stance.label, '0 politicians in last 3 days');
  // 24 h exactly.
  const day = S.weeklyCoverageGrowth({ lockerPoliticians: 7, stancePoliticians: 5, snapshots: { samples: [snap(24, 5, 5)] }, now: NOW });
  assert.equal(day.locker.label, '+2 politicians in last 24 h');
  // Decline uses a minus sign, not a hyphen.
  const down = S.weeklyCoverageGrowth({ lockerPoliticians: 2, stancePoliticians: 1, snapshots: { samples: [snap(4 * 24, 5, 5)] }, now: NOW });
  assert.equal(down.locker.label, '−3 politicians in last 4 days');
  assert.equal(down.stance.label, '−4 politicians in last 4 days');
  assert.equal(down.locker.delta, -3);
  // No snapshot, or only a too-recent one, or a too-old one: no baseline.
  assert.deepEqual(S.weeklyCoverageGrowth({ lockerPoliticians: 2, stancePoliticians: 2, snapshots: null, now: NOW }), { locker: null, stance: null });
  assert.deepEqual(at(5, 2, 2), { locker: null, stance: null }); // 5 h < 24 h
  assert.deepEqual(S.weeklyCoverageGrowth({ lockerPoliticians: 2, stancePoliticians: 2, snapshots: { samples: [snap(8 * 24, 1, 1)] }, now: NOW }), { locker: null, stance: null });
  // Missing current counts, or a snapshot missing one field, stay null on that side.
  assert.equal(S.weeklyCoverageGrowth({ lockerPoliticians: null, stancePoliticians: 4, snapshots: { samples: [snap(7 * 24, 1, 1)] }, now: NOW }).locker, null);
  const partial = S.weeklyCoverageGrowth({ lockerPoliticians: 4, stancePoliticians: 4, snapshots: { samples: [snap(3 * 24, 2, null)] }, now: NOW });
  assert.equal(partial.locker.label, '+2 politicians in last 3 days');
  assert.equal(partial.stance, null);
  // Builder with no snapshots leaves weekly_growth null on both sides.
  const empty = S.buildSystemSummary({ roster, baseline, stances, now: NOW });
  assert.deepEqual(empty.quality.weekly_growth, { locker: null, stance: null });
});

// ── API ──
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'k1';
const authOpts = { getCerts: async () => ({ [KID]: publicKey.export({ type: 'spki', format: 'pem' }) }) };
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (claims = {}) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${enc({ aud: auth.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${auth.FIREBASE_PROJECT_ID}`, sub: 'uid1', exp: now + 600, email: auth.ADMIN_EMAILS[0], ...claims })}`;
  return `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
};
const deps = (over = {}) => ({
  auth: authOpts, now: () => NOW, roster,
  rotationStore: memStore({ [BASELINE_CACHE_KEY]: baseline, [CAMPAIGN_PAGES_LEDGER_KEY]: ledger }),
  suggestionsStore: memStore({ [SUGGESTIONS_KEY]: { campaign_pages_runs: cpRuns } }),
  crecStore: memStore({ [SCORE_STATE_KEY]: crec }),
  stances: async () => stances, formalPids: async () => formalPids, floorTotals: async () => floorTotals,
  discoveryBudget: async () => null, ...over,
});
const call = (tok, d = deps()) => api.handle(new Request('https://politidex.fyi/api/admin/system-summary', { headers: tok ? { authorization: `Bearer ${tok}` } : {} }), d);

await t('the API is curator-only and serves the summary', async () => {
  assert.equal((await call(null)).status, 401);
  assert.equal((await call(token({ email: 'someone@example.com' }))).status, 403);
  const res = await call(token());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const b = await res.json();
  assert.equal(b.roster.total, 10);
  assert.equal(b.locker.total, 8);
  assert.equal(b.quality.campaign_pages_health.tone, 'green');
});

await t('the API carries the lifetime floor-remarks totals, and survives their failure', async () => {
  const b = await (await call(token())).json();
  assert.deepEqual(b.floor_remarks_totals, floorTotals);
  assert.equal(b.campaign_pages.locker_written_total, 7);
  const f = await (await call(token(), deps({ floorTotals: async () => { throw new Error('db down'); } }))).json();
  assert.equal(f.floor_remarks_totals, null);
  assert.equal(f.locker.total, 8);
  assert.ok(f.notes.some((n) => /floor-remarks totals unavailable — db down/.test(n)));
});

await t('a failed database read leaves the rest of the summary standing', async () => {
  const b = await (await call(token(), deps({ stances: async () => { throw new Error('db down'); } }))).json();
  assert.equal(b.stances, null);
  assert.equal(b.locker.total, 8);
  assert.ok(b.notes.some((n) => /stated positions unavailable — db down/.test(n)));
});

await t('the API records a coverage snapshot and surfaces budget / kill-switch flags', async () => {
  const written = [];
  const past = { samples: [{ at: new Date(MID.getTime() - 24 * 3600_000).toISOString(), locker_politicians: 2, stance_politicians: 2 }] };
  const b = await (await call(token(), deps({
    snapshots: async () => past,
    writeSnapshots: async (doc) => { written.push(doc); },
    discoveryBudget: async () => ({ month: '2026-12', limit: 3000, used: 3000, remaining: 0 }),
    promotionEnabled: false,
    now: () => MID,
  }))).json();
  assert.ok(b.quality.stale.some((x) => /Locker politician count is unchanged at 2/.test(x)));
  assert.ok(b.quality.stale.some((x) => /discovery search budget is exhausted/.test(x)));
  assert.ok(b.quality.stale.some((x) => /stance promotion is off/.test(x)));
  assert.equal(written.length, 1);
  assert.equal(written[0].samples.at(-1).locker_politicians, 2);
  assert.equal(written[0].samples.at(-1).stance_politicians, 2);
});

await t('the API surfaces a stale raw-ingest heartbeat and stays quiet when it is missing or fresh', async () => {
  const missing = await (await call(token())).json();
  assert.ok(!missing.quality.stale.some((x) => /raw-ingest:/.test(x)));
  const freshDoc = HB.recordHeartbeatFinish(null, { at: agoIso(3 * 60_000), duration_ms: 14_000, outcome: 'ok' });
  const fresh = await (await call(token(), deps({
    heartbeat: async () => freshDoc,
  }))).json();
  assert.ok(!fresh.quality.stale.some((x) => /raw-ingest:/.test(x)));
  const staleDoc = HB.recordHeartbeatFinish(null, { at: agoIso(45 * 60_000), duration_ms: 14_000, outcome: 'ok' });
  const stale = await (await call(token(), deps({
    heartbeat: async () => staleDoc,
  }))).json();
  assert.ok(stale.quality.stale.includes('raw-ingest: no run has finished in 45 min (runs may be timing out)'));
  // Also readable from the rotation store under the heartbeat key.
  const fromStore = await (await call(token(), deps({
    rotationStore: memStore({
      [BASELINE_CACHE_KEY]: baseline,
      [CAMPAIGN_PAGES_LEDGER_KEY]: ledger,
      [HB.RAW_INGEST_HEARTBEAT_KEY]: staleDoc,
    }),
  }))).json();
  assert.ok(fromStore.quality.stale.includes('raw-ingest: no run has finished in 45 min (runs may be timing out)'));
});

// ── The browser card ──
const fakeEl = () => ({ innerHTML: '', textContent: '', handlers: {}, addEventListener(ev, fn) { this.handlers[ev] = fn; } });
function mountCard(responses, { withEngines = false } = {}) {
  const els = { 'sys-summary': fakeEl(), 'sys-summary-meta': fakeEl(), 'sys-summary-refresh': fakeEl() };
  const calls = [];
  const sandbox = {
    window: {}, console,
    document: { getElementById: (id) => els[id] || null },
    auth: { currentUser: { getIdToken: async () => 'tok' } },
    fetch: async (url, init) => {
      calls.push({ url, auth: init?.headers?.authorization });
      const r = responses.current[url];
      if (!r) return { ok: false, status: 500, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(r)) };
    },
  };
  if (withEngines) vm.runInNewContext(readFileSync(path.join(root, 'admin-engines.js'), 'utf8'), sandbox);
  vm.runInNewContext(readFileSync(path.join(root, 'admin-system-summary.js'), 'utf8'), sandbox);
  return { els, calls, card: sandbox.window.pdxSystemSummary, engines: sandbox.window.pdxEngines };
}
const valueOf = (html, key) => {
  const i = html.indexOf(`data-sys="${key}"`);
  assert.ok(i >= 0, `no ${key} tile`);
  const m = html.slice(i).match(/data-sys-value>([^<]*)</);
  return m && m[1];
};
const summary = S.buildSystemSummary({ roster, baseline, stances, formalPids, ledger, cpRuns, crec, now: NOW });
const voteActions = { lastRun: { at: H(0.5), done: 12, votesInserted: 4350, errors: [] }, bills: { bills: 812, tagged: 700 }, votes: { roll_calls: 1460, newest_vote: '2026-11-30' } };
const vrHealth = { health: { ok: false, failures: [{ job: 'vr-ingest-cron' }], lastSuccessfulRuns: {} } };

await t('the card renders the key totals from fixture data', () => {
  const { card } = mountCard({ current: {} });
  const html = card.render({ summary, voteActions, vrHealth }, NOW.getTime());
  assert.equal(valueOf(html, 'roster-total'), '10');
  assert.equal(valueOf(html, 'roster-stance'), '2');
  assert.equal(valueOf(html, 'roster-formal'), '4');
  assert.equal(valueOf(html, 'roster-locker'), '2');
  assert.equal(valueOf(html, 'locker-total'), '8');
  assert.equal(valueOf(html, 'locker-24h'), '4'); // 2 campaign pages + 2 floor remarks
  assert.equal(valueOf(html, 'stance-pairs'), '4');
  assert.equal(valueOf(html, 'stance-24h'), '2');
  assert.equal(valueOf(html, 'stance-clear'), '6');
  assert.equal(valueOf(html, 'stance-noclear'), '14');
  assert.equal(valueOf(html, 'cp-discovered'), '7');
  assert.equal(valueOf(html, 'cp-pulled'), '2');
  assert.equal(valueOf(html, 'vr-bills'), '812');
  assert.equal(valueOf(html, 'vr-rollcalls'), '1,460');
  assert.equal(valueOf(html, 'pct-stance'), '20%');
  assert.equal(valueOf(html, 'pct-formal'), '40%');
  assert.ok(/1 current voting-record \/ executive-action failure/.test(html), 'failure not surfaced');
  assert.ok(html.includes('href="#vr-health"'), 'no Engine Health link');
  // No snapshot history on the default fixture: a quiet note, not a number.
  assert.ok(html.includes('data-sys-growth="stance">not enough history yet'));
  assert.ok(html.includes('data-sys-growth="locker">not enough history yet'));
  assert.ok(html.includes('PAGES &amp; OTHER SOURCES') || /Pages &amp; other sources/i.test(html), 'Pages & other sources label missing');
  assert.ok(!html.includes('&amp;amp;'), 'a label is double-escaped');
  assert.ok(/Voting record &amp; bills/i.test(html), 'Voting record & bills label missing');
});

await t('the formal-vote tile uses sitting legislators as the denominator and keeps the full roster as context', () => {
  const { card } = mountCard({ current: {} });
  const people = {
    a: { o: 'U.S. Representative', s: 'Texas · TX-01' },
    b: { o: 'U.S. Senate Candidate', s: 'Texas' },
    c: { o: 'Texas State Representative', s: 'Texas' },
    d: { o: 'Governor', s: 'Texas' },
    e: { o: 'Utah State Senator', s: 'Utah' },
    f: { o: 'House Majority Whip', s: 'Florida' },
  };
  const s = S.buildSystemSummary({ roster, people, baseline, stances, formalPids, ledger, cpRuns, crec, now: NOW });
  const html = card.render({ summary: s, voteActions, vrHealth }, NOW.getTime());
  assert.equal(valueOf(html, 'roster-formal'), '3');
  assert.ok(html.includes('of 4 sitting legislators · 75%'), 'sitting denominator missing');
  assert.ok(html.includes('10 on full roster'), 'full-roster context missing');
  assert.ok(html.includes('Congress 1 of 2 · state 2 of 2'), 'Congress / state breakdown missing');
  assert.ok(html.includes('Biggest gaps: Florida'), 'missing-state line missing');
  assert.equal(valueOf(html, 'pct-formal'), '75%');
  assert.ok(html.includes('Sitting legislators with a formal record'), 'meter label not updated');
  assert.ok(!html.includes('&amp;amp;'), 'a label is double-escaped');
});

await t('the card renders weekly growth under the roster tiles and coverage meters', () => {
  const { card } = mountCard({ current: {} });
  const grown = S.buildSystemSummary({
    roster, baseline, stances, formalPids, ledger, cpRuns, crec, now: NOW,
    snapshots: { samples: [
      { at: H(7 * 24), locker_politicians: 1, stance_politicians: 0 },
      { at: H(3 * 24), locker_politicians: 2, stance_politicians: 1 },
    ] },
  });
  const html = card.render({ summary: grown, voteActions, vrHealth }, NOW.getTime());
  assert.equal(grown.quality.weekly_growth.locker.label, '+1 politicians this week');
  assert.equal(grown.quality.weekly_growth.stance.label, '+2 politicians this week');
  assert.ok(html.includes('data-sys-growth="stance">+2 politicians this week'));
  assert.ok(html.includes('data-sys-growth="locker">+1 politicians this week'));
  assert.ok(html.includes('data-sys-growth="stance-meter">+2 politicians this week'));
  assert.ok(html.includes('data-sys-growth="locker-meter">+1 politicians this week'));
  // A decline uses the minus sign; a 3-day window is labeled as such.
  const down = S.buildSystemSummary({
    roster, baseline, stances, now: NOW,
    snapshots: { samples: [{ at: H(3 * 24), locker_politicians: 5, stance_politicians: 5 }] },
  });
  const htmlDown = card.render({ summary: down }, NOW.getTime());
  assert.equal(down.quality.weekly_growth.locker.label, '−3 politicians in last 3 days');
  assert.ok(htmlDown.includes('data-sys-growth="locker">−3 politicians in last 3 days'));
  assert.ok(htmlDown.includes('data-sys-growth="stance">−3 politicians in last 3 days'));
});

await t('an empty or partial load degrades instead of throwing', () => {
  const { card } = mountCard({ current: {} });
  assert.ok(card.render({}).includes('No summary loaded'));
  const html = card.render({ summary: S.buildSystemSummary({ roster, now: NOW }), voteActionsError: 'HTTP 500', vrHealthError: 'HTTP 500' }, NOW.getTime());
  assert.equal(valueOf(html, 'roster-total'), '10');
  assert.ok(html.includes('Engine health unavailable'));
});

// ── Since launch: lifetime totals + efficiency ──
const lifeOf = (html, key) => { const m = html.match(new RegExp(`data-life="${key}">([^<]*)<`)); return m && m[1]; };
const effOf = (html, key) => { const m = html.match(new RegExp(`data-life-eff="${key}">([^<]*)<`)); return m && m[1]; };
const lifeFixture = () => {
  const runs = [
    { at: H(0.05), result: 'ok', list_source: 'blobs', blob_politicians: 7, pages_pulled: 4, locker_writes: 3 },
    { at: H(0.15), result: 'ok', list_source: 'blobs', pages_pulled: 2, locker_writes: 1 },
    { at: H(0.25), result: 'failed', list_source: null, pages_pulled: 0, locker_writes: 0 },
  ];
  return {
    summary: S.buildSystemSummary({ roster, baseline, stances, formalPids, ledger, cpRuns: runs, crec, floorTotals, now: NOW }),
    voteActions: { ...voteActions, votes: { ...voteActions.votes, votes: 652000 } },
    vrHealth: { health: { ok: true, failures: [], lastSuccessfulRuns: {}, recentFailures: [
      { job: 'vr-ingest-cron', firstDetectedAt: H(30) },
      { job: 'vr-ingest-cron', firstDetectedAt: H(24 * 9) }, // older than a week
      { job: 'exec-fr-cron', firstDetectedAt: H(2) },        // another job
    ] } },
    crec: { runs: [{ ranAt: H(0.2), errors: [], remarks_stored: 12 }, { ranAt: H(0.5), errors: [], remarks_stored: 6 }, { ranAt: H(0.8), errors: ['granule 404'], remarks_stored: 0 }],
      scoring: { ranAt: H(0.1), scored: 12, clear: 4, promoted: 2, errors: 0, promoteErrors: 1 } },
  };
};

await t('the card renders lifetime totals per generator from fixture status data', () => {
  const { card } = mountCard({ current: {} });
  const html = card.render(lifeFixture(), NOW.getTime());
  assert.ok(html.includes('data-sys="lifetime"') && html.includes('Since launch'), 'no Since launch block');
  assert.equal(card.lifetime(lifeFixture(), NOW.getTime()).map((r) => r.key).join(','), 'campaign,vr,floor,scoring');
  // Campaign pages
  assert.equal(lifeOf(html, 'cp-pages'), '3');
  assert.equal(lifeOf(html, 'cp-scored'), '2');
  assert.equal(lifeOf(html, 'cp-locker'), '7');
  assert.equal(lifeOf(html, 'cp-politicians'), '2');
  // Voting record & bills
  assert.equal(lifeOf(html, 'vr-politicians'), '4');
  assert.equal(lifeOf(html, 'vr-bills'), '812');
  assert.equal(lifeOf(html, 'vr-rollcalls'), '1,460');
  assert.equal(lifeOf(html, 'vr-votes'), '652,000');
  // Floor remarks
  assert.equal(lifeOf(html, 'floor-remarks'), '5,400');
  assert.equal(lifeOf(html, 'floor-matched'), '5,000');
  assert.equal(lifeOf(html, 'floor-politicians'), '410');
  assert.equal(lifeOf(html, 'floor-days'), '120');
  // Stance scoring & Locker
  assert.equal(lifeOf(html, 'st-locker'), '8');
  assert.equal(lifeOf(html, 'st-locker-politicians'), '2');
  assert.equal(lifeOf(html, 'st-pairs'), '4');
  assert.equal(lifeOf(html, 'st-politicians'), '2');
});

await t('each generator gets an efficiency line from fixture status data', () => {
  const { card } = mountCard({ current: {} });
  const html = card.render(lifeFixture(), NOW.getTime());
  assert.equal(effOf(html, 'campaign'), '2 of 3 recent runs succeeded (67%) · 1 failed · 3 pages and 2 Locker writes per successful run');
  assert.equal(effOf(html, 'vr'), '1 failure(s) in last 7 days · last run 12 roll call(s), 4,350 votes added');
  assert.equal(effOf(html, 'floor'), '2 of 3 recent pulls clean (67%) · 9 remarks stored per clean pull');
  assert.equal(effOf(html, 'scoring'), 'latest pass: 4 of 12 reads clear (33%) · 2 promoted · 1 error(s)');
});

await t('the lifetime block sits below the 24 h numbers, collapsed, and degrades without data', () => {
  const { card } = mountCard({ current: {} });
  const html = card.render(lifeFixture(), NOW.getTime());
  const life = html.indexOf('data-sys="lifetime"');
  for (const key of ['engines', 'roster-total', 'locker-24h', 'stance-24h', 'cp-pulled', 'vr-lastrun', 'problems']) {
    const i = html.indexOf(`data-sys="${key}"`);
    assert.ok(i >= 0 && i < life, `${key} is not above the lifetime block`);
  }
  assert.ok(/<details id="sys-lifetime"[^>]*>/.test(html) && !/<details id="sys-lifetime"[^>]*\bopen\b/.test(html), 'lifetime block is not collapsed by default');
  assert.ok(/<details id="sys-lifetime"[^>]*\bopen\b/.test(card.render(lifeFixture(), NOW.getTime(), { lifetimeOpen: true })), 'open state not kept');
  // A summary with nothing else loaded: dashes and honest "unavailable" lines, no throw.
  const bare = card.render({ summary: S.buildSystemSummary({ roster, now: NOW }) }, NOW.getTime());
  assert.equal(lifeOf(bare, 'floor-remarks'), '—');
  assert.equal(lifeOf(bare, 'cp-pages'), '—');
  assert.equal(effOf(bare, 'campaign'), 'no run summaries recorded');
  assert.equal(effOf(bare, 'vr'), 'failure history unavailable');
  assert.equal(effOf(bare, 'floor'), 'pull history unavailable');
  assert.equal(effOf(bare, 'scoring'), 'scoring status unavailable');
  // A full failure log all inside the week reads as "at least".
  const d = lifeFixture();
  d.vrHealth.health.recentFailures = Array.from({ length: 10 }, (_, i) => ({ job: 'vr-ingest-cron', firstDetectedAt: H(i + 1) }));
  assert.match(effOf(card.render(d, NOW.getTime()), 'vr'), /^10\+ failure\(s\) in last 7 days/);
});

// ── Engines status indicator ──
const okVr = { health: { ok: true, failures: [], lastSuccessfulRuns: { 'vr-ingest-cron': { lastSuccessAt: H(3), lastRunAt: H(3) } } } };
const okCrec = { runs: [{ ranAt: H(0.2), errors: [], remarks_stored: 12 }, { ranAt: H(0.5), errors: [], remarks_stored: 0 }], scoring: { ranAt: H(0.1), scored: 12, clear: 4, errors: 0, promoteErrors: 0 } };
const greenData = () => JSON.parse(JSON.stringify({ summary: S.buildSystemSummary({ roster, cpRuns, now: NOW, cpHealth: { tone: 'green', label: 'Pulling from Blobs', reasons: [] } }), vrHealth: okVr, crec: okCrec }));
const engineTone = (es, key) => es.engines.find((e) => e.key === key).tone;
const es = (d) => mountCard({ current: {} }).card.engineStatus(d, NOW.getTime());

await t('engines indicator: green when all four had a recent success', () => {
  const r = es(greenData());
  assert.equal(r.tone, 'green');
  assert.equal(r.label, 'All engines running');
  assert.equal(r.engines.map((e) => e.key).join(','), 'campaign,vr,floor,scoring');
  assert.ok(r.engines.every((e) => e.tone === 'green'));
});

await t('engines indicator: yellow when one is stale, partial or missing a recent success', () => {
  let d = greenData(); d.summary.quality.campaign_pages_health = { tone: 'yellow', label: 'Deploy-time fallback', reasons: ['fell back'] };
  assert.equal(es(d).tone, 'yellow'); assert.equal(engineTone(es(d), 'campaign'), 'yellow');
  d = greenData(); d.vrHealth.health.lastSuccessfulRuns['vr-ingest-cron'].lastRunAt = H(1);
  assert.equal(es(d).tone, 'yellow'); assert.equal(engineTone(es(d), 'vr'), 'yellow');
  d = greenData(); d.vrHealth.health.failures = [{ job: 'vr-ingest-cron', kind: 'run_missing', severity: 'error', since: H(40), message: 'late' }];
  assert.equal(engineTone(es(d), 'vr'), 'yellow');
  d = greenData(); d.crec.runs[0].ranAt = H(2); d.crec.runs[1].ranAt = H(2.3);
  assert.equal(engineTone(es(d), 'floor'), 'yellow');
  d = greenData(); d.crec.runs[0].errors = ['granule 404'];
  assert.equal(engineTone(es(d), 'floor'), 'yellow');
  d = greenData(); d.crec.scoring.ranAt = H(3);
  assert.equal(engineTone(es(d), 'scoring'), 'yellow'); // remarks stored after the last pass
  d = greenData(); delete d.crec;
  assert.equal(es(d).tone, 'yellow'); // unreadable status is not a failure
  assert.match(es(d).label, /2 engine\(s\) need a look/);
});

await t('engines indicator: red when one is failing or has no recorded run', () => {
  let d = greenData(); d.summary.quality.campaign_pages_health = { tone: 'red', label: 'Run failed', reasons: ['the last run failed'] };
  assert.equal(es(d).tone, 'red'); assert.equal(engineTone(es(d), 'campaign'), 'red');
  d = greenData(); d.vrHealth.health.failures = [{ job: 'vr-ingest-cron', kind: 'run_failed', severity: 'error', message: 'threw' }];
  assert.equal(engineTone(es(d), 'vr'), 'red');
  d = greenData(); d.vrHealth.health.lastSuccessfulRuns = {};
  assert.equal(engineTone(es(d), 'vr'), 'red');
  d = greenData(); d.crec.runs = [];
  assert.equal(engineTone(es(d), 'floor'), 'red');
  d = greenData(); d.crec.scoring = null;
  assert.equal(engineTone(es(d), 'scoring'), 'red');
  d = greenData(); d.crec.scoring = { ranAt: H(0.1), scored: 0, errors: 3 };
  assert.equal(engineTone(es(d), 'scoring'), 'red');
  // red outranks yellow
  d.summary.quality.campaign_pages_health = { tone: 'yellow', label: 'x', reasons: [] };
  assert.equal(es(d).tone, 'red'); assert.match(es(d).label, /1 engine\(s\) failing/);
});

await t('engines indicator: quality.stale turns the badge yellow via a Data freshness entry', () => {
  const d = greenData();
  assert.ok(!es(d).engines.some((e) => e.key === 'freshness'));
  d.summary.quality.stale = ['no new active stance rows in 24 h', 'discovery search budget is exhausted (3000 of 3000 used in 2026-12)'];
  const r = es(d);
  assert.equal(r.tone, 'yellow');
  assert.equal(engineTone(r, 'freshness'), 'yellow');
  assert.match(r.engines.find((e) => e.key === 'freshness').reason, /no new active stance rows in 24 h \(\+1 more\)/);
  assert.match(r.label, /1 engine\(s\) need a look/);
});

await t('engines indicator: a stale raw-ingest heartbeat turns the badge yellow via Data freshness', () => {
  const d = greenData();
  d.summary = S.buildSystemSummary({
    roster, cpRuns, now: NOW, cpHealth: { tone: 'green', label: 'Pulling from Blobs', reasons: [] },
    heartbeat: HB.recordHeartbeatFinish(null, { at: agoIso(40 * 60_000), duration_ms: 12_000, outcome: 'ok' }),
  });
  const r = es(d);
  assert.equal(r.tone, 'yellow');
  assert.equal(engineTone(r, 'freshness'), 'yellow');
  assert.match(r.engines.find((e) => e.key === 'freshness').reason, /raw-ingest: no run has finished in 40 min/);
  const fresh = greenData();
  fresh.summary = S.buildSystemSummary({
    roster, cpRuns, now: NOW, cpHealth: { tone: 'green', label: 'Pulling from Blobs', reasons: [] },
    heartbeat: HB.recordHeartbeatFinish(null, { at: agoIso(3 * 60_000), duration_ms: 12_000, outcome: 'ok' }),
  });
  assert.ok(!es(fresh).engines.some((e) => e.key === 'freshness'));
  assert.equal(es(fresh).tone, 'green');
});

await t('the indicator renders at the top of the card with its tone', () => {
  const { card } = mountCard({ current: {} });
  const html = card.render(greenData(), NOW.getTime());
  const at = html.indexOf('data-sys="engines"');
  assert.ok(at >= 0 && at < html.indexOf('data-sys="roster-total"'), 'indicator is not above the totals');
  assert.ok(html.includes('data-sys="engines" data-tone="green"'));
  assert.equal(valueOf(html, 'engines'), 'All engines running');
  const d = greenData(); d.crec.runs = [];
  assert.ok(card.render(d, NOW.getTime()).includes('data-sys="engines" data-tone="red"'));
});

await t('it loads on mount and Refresh updates the displayed numbers', async () => {
  const responses = { current: { [api.config.path]: summary, '/api/admin/vote-actions': voteActions, '/api/admin/vr-health': vrHealth, '/api/admin/crec-floor': okCrec } };
  const { els, calls, card } = mountCard(responses);
  await card.load(); // the mount-time load is in flight too; this settles it
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(valueOf(els['sys-summary'].innerHTML, 'roster-total'), '10');
  assert.ok(calls.every((c) => c.auth === 'Bearer tok'));
  assert.deepEqual([...new Set(calls.map((c) => c.url))].sort(), ['/api/admin/crec-floor', '/api/admin/engines', '/api/admin/system-summary', '/api/admin/vote-actions', '/api/admin/vr-health']);
  // New data on the server, then the button.
  const bigger = S.buildSystemSummary({ roster: [...roster, { politician_id: 'k' }, { politician_id: 'l' }], baseline, stances, formalPids, ledger, cpRuns, crec, now: NOW });
  responses.current[api.config.path] = bigger;
  const before = calls.length;
  els['sys-summary-refresh'].handlers.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(calls.length > before, 'Refresh did not fetch');
  assert.equal(valueOf(els['sys-summary'].innerHTML, 'roster-total'), '12');
  assert.ok(/^Updated /.test(els['sys-summary-meta'].textContent));
  assert.ok(els['sys-summary'].innerHTML.includes('data-sys="engines"'), 'indicator missing after a load');
});

await t('the card is inside the admin template; the bulk import section is gone; no precache', () => {
  const html = readFileSync(path.join(root, 'admin.html'), 'utf8');
  const tpl = html.indexOf('<template id="pdx-admin-tools">'), end = html.indexOf('</template>', tpl);
  const box = html.indexOf('id="sys-summary"'), src = html.indexOf('src="/admin-system-summary.js"');
  assert.ok(tpl > 0 && box > tpl && box < end && src > tpl && src < end, 'card or script outside the admin template');
  // The legacy Utah stats lived inside the bulk import section and left with it:
  // removed outright, not collapsed or hidden.
  const markup = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const id of ['database-expansion', 'legacy-utah-stats', 'stats-utah-total', 'stats-refresh-btn', 'expansion-trigger-btn', 'expansion-paste-list', 'expansion-results-list']) {
    assert.ok(!markup.includes(`id="${id}"`), `#${id} is still on the admin page`);
  }
  assert.ok(!/Suggested Discoveries|Bulk Import Mode/.test(markup), 'bulk import copy is still on the admin page');
  const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('admin-system-summary.js') && !/['"]\/admin(\.html)?['"]/.test(sw));
  assert.equal(api.config.path, '/api/admin/system-summary');
});

// ── raw-ingest cron heartbeat write ──
const cron = await imp('netlify/functions/raw-ingest-cron.mts');
const quiet = async (fn) => {
  const orig = console.log; const lines = [];
  console.log = (...a) => lines.push(a.join(' '));
  try { return { value: await fn(), lines }; } finally { console.log = orig; }
};
const stubScheduled = (rotationStore, report = { ok: true, results: [{ ok: true }], duration_ms: 1200, budget_ms: 25_000 }, over = {}) => quiet(() => cron.scheduled({
  run: async () => new Response(JSON.stringify(report), { status: 200, headers: { 'content-type': 'application/json' } }),
  store: memStore(), lockerStore: memStore(), rotationStore, suggestionsStore: memStore(),
  triggerTranscriber: async () => {}, statedDb: null, wordGaps: null, ...over,
}));

await t('the cron writes a heartbeat on finish, and a write failure never breaks the run', async () => {
  const rotationStore = memStore();
  const { value: res } = await stubScheduled(rotationStore);
  assert.equal(res.status, 200);
  const hb = rotationStore.data.get(HB.RAW_INGEST_HEARTBEAT_KEY);
  assert.ok(hb && hb.last_finish_at && hb.last_start_at, 'finish heartbeat not written');
  assert.equal(hb.last_outcome, 'ok');
  assert.ok(Number.isFinite(hb.last_duration_ms) && hb.last_duration_ms >= 0);
  assert.equal(hb.recent.length, 1);
  assert.equal(hb.recent[0].outcome, 'ok');
  const { value: res2 } = await stubScheduled(rotationStore, { ok: true, results: [], hard_stop: { at_ms: 36_000, limit_ms: 36_000, pending: 2 }, duration_ms: 36_100, budget_ms: 25_000 });
  assert.equal(res2.status, 200);
  const again = rotationStore.data.get(HB.RAW_INGEST_HEARTBEAT_KEY);
  assert.equal(again.last_outcome, 'hard_stop');
  assert.equal(again.recent.length, 2);
  assert.equal(again.recent[1].outcome, 'hard_stop');

  const broken = { async get() { throw new Error('boom'); }, async setJSON() { throw new Error('boom'); } };
  const { value: res3 } = await stubScheduled(broken);
  assert.equal(res3.status, 200, 'a broken heartbeat store must not fail the run');
});


// ── Single source of truth: the summary badge IS the dashboard banner ──
await t('the System summary badge and the engines banner always agree (count and list)', () => {
  const m = mountCard({ current: {} }, { withEngines: true });
  const data = () => JSON.parse(JSON.stringify({
    summary: S.buildSystemSummary({ roster, cpRuns, now: NOW, cpHealth: { tone: 'green', label: 'Pulling from Blobs', reasons: [] } }),
    vrHealth: { health: { ok: true, failures: [], lastSuccessfulRuns: { 'vr-ingest-cron': { lastSuccessAt: H(3), lastRunAt: H(3) }, 'exec-fr-cron': { lastSuccessAt: H(34), lastRunAt: H(1) } } } },
    crec: { runs: [{ ranAt: H(0.2), errors: ['x: HTTP 502'], remarksStored: 0 }], scoring: { ranAt: H(0.1), scored: 1, errors: 0, promoteErrors: 0 } },
    voteActions: { lastRun: { at: H(0.5), errors: ['bad bill'] }, bills: { bills: 1 }, votes: { roll_calls: 1 } },
  }));
  const scenarios = [data(), (() => { const d = data(); d.crec.runs[0].errors = []; d.voteActions.lastRun.errors = []; d.vrHealth.health.lastSuccessfulRuns['exec-fr-cron'].lastRunAt = H(34); return d; })(), (() => { const d = data(); d.crec = null; return d; })()];
  for (const d of scenarios) {
    const banner = m.engines.banner(m.engines.cards(d, NOW.getTime()));
    const es = m.card.engineStatus(d, NOW.getTime());
    assert.equal(es.label, banner.label, 'label differs');
    assert.equal(es.tone, banner.tone);
    const needNow = es.engines.filter((e) => e.tone === 'yellow' || e.tone === 'red').map((e) => e.key).sort();
    assert.deepEqual(needNow, banner.need.map((x) => x.key).sort(), 'list differs');
    const html = m.card.render(d, NOW.getTime());
    assert.equal(valueOf(html, 'engines'), banner.label);
  }
  // Engines the old summary omitted are now listed: video, executive orders, vote actions.
  const keys = m.card.engineStatus(scenarios[0], NOW.getTime()).engines.map((e) => e.key);
  for (const k of ['video', 'exec-fr', 'vote-actions', 'floor', 'campaign']) assert.ok(keys.includes(k), k + ' missing from the summary badge');
});

await t('remarksStored (camelCase) is read by the dashboard and the summary; remarks_stored still works', () => {
  const m = mountCard({ current: {} }, { withEngines: true });
  const base = () => ({ summary, vrHealth: okVr, crec: { runs: [{ ranAt: H(0.2), errors: [], remarksStored: 7 }, { ranAt: H(0.5), errors: [], remarksStored: 3 }], scoring: { ranAt: H(0.1), scored: 1, errors: 0 } } });
  const card = m.engines.cards(base(), NOW.getTime()).find((c) => c.key === 'floor');
  assert.equal(card.numbers.find((x) => x.label === 'Remarks stored last pull').value, '7');
  assert.deepEqual(Array.from(card.spark.values), [3, 7]);
  const old = base(); old.crec.runs.forEach((r) => { r.remarks_stored = r.remarksStored; delete r.remarksStored; });
  assert.equal(m.engines.cards(old, NOW.getTime()).find((c) => c.key === 'floor').numbers.find((x) => x.label === 'Remarks stored last pull').value, '7');
  // The scoring-lag check sees camelCase pulls: stored remarks long after the last pass → yellow.
  const lag = base(); lag.crec.scoring.ranAt = H(3);
  assert.equal(m.card.engineStatus(lag, NOW.getTime()).engines.length > 0, true);
  const legacy = mountCard({ current: {} }).card.engineStatus(lag, NOW.getTime());
  assert.equal(engineTone(legacy, 'scoring'), 'yellow');
});

await t('floor card: a clean "nothing new" check says so, clears an old error, and goes stale after an hour', () => {
  const m = mountCard({ current: {} }, { withEngines: true });
  const floor = (crec) => m.engines.cards({ summary, vrHealth: okVr, crec }, NOW.getTime()).find((c) => c.key === 'floor');
  const runs = [{ ranAt: H(5), errors: ['x: HTTP 502'], remarksStored: 0 }];
  const sc = { ranAt: H(0.1), scored: 1, errors: 0 };
  let c = floor({ runs, scoring: sc, check: { at: H(0.1), ok: true, upToDate: true, errors: 0, packageId: 'CREC-2026-12-01' } });
  assert.equal(c.tone, 'green'); assert.match(c.status, /^Checked 6 min ago, nothing new/);
  c = floor({ runs, scoring: sc, check: { at: H(0.1), ok: false, upToDate: false, errors: 2 } });
  assert.equal(c.tone, 'yellow'); // a failed check does not clear the error
  c = floor({ runs, scoring: sc, check: { at: H(2), ok: true, upToDate: true, errors: 0 } });
  assert.equal(c.tone, 'yellow'); // a check older than an hour is not "fresh"
  c = floor({ runs: [{ ranAt: H(0.1), errors: [], remarksStored: 4 }], scoring: sc, check: { at: H(0.2), ok: true, upToDate: true } });
  assert.equal(c.tone, 'green'); assert.match(c.status, /^Running fine — last pull/); // check older than the last pull → ordinary text
});

await t('/api/admin/crec-floor: pullCheck reads the saved checkedAt; the cron saves it on every run', async () => {
  const adminSrc = readFileSync(path.join(root, 'netlify/functions/crec-floor-admin.mts'), 'utf8');
  assert.ok(/pullCheck\(\)/.test(adminSrc) && /recentPromoted, wrongReads, check/.test(adminSrc), 'route does not return check');
  const cronSrc = readFileSync(path.join(root, 'netlify/functions/crec-floor-cron.mts'), 'utf8');
  assert.ok(/checkedAt: report\.checkedAt/.test(cronSrc) && !/if \(next\) \{\s*try \{ await store\.setJSON/.test(cronSrc), 'cron saves state only when there is a new cursor');
  try {
    const adm = await imp('netlify/functions/crec-floor-admin.mts');
    const store = { get: async () => ({ packageId: 'CREC-2026-12-01', complete: true, checkedAt: H(0.1), lastCheck: { ok: true, upToDate: true, errors: 0 } }) };
    assert.deepEqual(await adm.pullCheck(store), { at: H(0.1), ok: true, upToDate: true, errors: 0, packageId: 'CREC-2026-12-01', complete: true });
    assert.equal(await adm.pullCheck({ get: async () => ({ packageId: 'x' }) }), null);
    assert.equal(await adm.pullCheck({ get: async () => { throw new Error('down'); } }), null);
  } catch (e) { if (/DATABASE_URL|Cannot find|drizzle|neon/i.test(String(e && e.message))) console.log('    (route import skipped: ' + e.message.slice(0, 80) + ')'); else throw e; }
});

await t('daily jobs: "No run recorded since …" once a run is more than 26 h late; fresh runs stay green', () => {
  const m = mountCard({ current: {} }, { withEngines: true });
  const exec = (lastMin, extra = {}) => m.engines.cards({ summary, vrHealth: { health: { ok: true, failures: [], lastSuccessfulRuns: { 'vr-ingest-cron': { lastSuccessAt: H(3), lastRunAt: H(3) }, 'exec-fr-cron': { lastSuccessAt: H(lastMin / 60), lastRunAt: H(lastMin / 60), ...extra } } } } }, NOW.getTime()).find((c) => c.key === 'exec-fr');
  assert.equal(exec(60 * 25).tone, 'green');
  const late = exec(60 * 27);
  assert.equal(late.tone, 'yellow'); assert.match(late.status, /^No run recorded since .*\(27 h ago\); it should run once a day\.$/);
  const failedLate = exec(60 * 34, { lastSuccessAt: H(40) });
  assert.match(failedLate.status, /No run recorded since .* That last run did not succeed\./);
  assert.ok(late.todo);
  const src = readFileSync(path.join(root, 'netlify/functions/exec-fr-cron.mts'), 'utf8');
  assert.ok(!/60s/.test(src) && /30s limit/.test(src), 'exec-fr comments still say 60 s');
});

await t('budgets: the YouTube gauge carries the units counted before the safe counter existed', () => {
  const b = S.budgetsSection(null, { day: '2026-12-02', units: 6800, pre_ledger: 6800 }, 6000);
  assert.deepEqual(b.youtube, { day: '2026-12-02', units: 6800, guard: 6000, pre_ledger: 6800 });
  assert.equal('pre_ledger' in S.budgetsSection(null, { day: '2026-12-03', units: 100 }, 6000).youtube, false);
});

console.log(`\n${failures ? '✗' : '✓'} admin system summary: ${passed} passed, ${failures} failed`);
if (failures) process.exit(1);
