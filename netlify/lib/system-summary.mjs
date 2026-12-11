// ─────────────────────────────────────────────────────────────────────────────
// system-summary.mjs — the /admin "System summary" card's numbers
// ─────────────────────────────────────────────────────────────────────────────
// The /admin "System summary" card's numbers. Pure: nothing here scores,
// promotes, pulls or writes. The admin handler may also append a tiny
// snapshot of locker / stance politician counts (rotation store key
// SYSTEM_SUMMARY_SNAPSHOT_KEY, last ~7 days) so the card can tell if coverage
// has gone flat — that is admin metadata, not a live candidate store.
// Inputs, all already maintained by the jobs (plus that optional snapshot
// and a read of the existing discovery-search budget):
//   roster      the raw-ingest roster (raw-ingest-core ROSTER, the full roster)
//   baseline    the Locker baseline-counts cache doc (rotation store,
//               "baseline-counts.json"; refreshed by raw-ingest at most every
//               30 min): "pid|topic" → { strong, weak }, + video/speech tally
//   stances     per-politician aggregate of active pdx_stated_positions rows
//   formalPids  politician ids holding at least one formal roll-call vote
//               (vr_member_votes ∪ pdx_vote_actions)
//   people      optional site-roster identity map (share-index `people`:
//               pid → { n, o, s }) used to count sitting legislators
//   ledger      the campaign-pages lane ledger (rotation store,
//               "campaign-pages/ledger.json"): per pair { at, locker_at, locker_written }
//   cpRuns      the lane's last per-run summaries (raw-ingest suggestions doc)
//   crec        the floor-remarks scoring state (latest pass + recently promoted)
//   floorTotals lifetime counts over crec_floor_remarks (one grouped count)
//   snapshots   recent { at, locker_politicians, stance_politicians } samples
//   discoveryBudget  { month, limit, used, remaining } from the shared search budget
//   promotionEnabled  STANCE_PROMOTION_ENABLED (unset / "true" = on); omit to skip
//   heartbeat   the raw-ingest start / finish doc (rotation store,
//               "raw-ingest/heartbeat.json"), written by the cron when a run
//               starts and when it actually finishes
// Each section is null when its input could not be read; the card says so.
// quality.stale also flags: no new active stances in 24 h, a flat or dropped
// Locker politician count over 24 h, a discovery budget that scheduled pacing will still exhaust
// before day 20 of the month (or already exhausted), a promotion kill
// switch that is off, and raw-ingest runs that have not finished in ~20 min
// (or a streak of hard-stop / slow finishes). Missing inputs produce no warning.
// quality.pct_with_formal_record uses sitting legislators (currently serving
// members of Congress or a state legislature, from the office title) as its
// denominator when office identity is available; otherwise it stays the
// full-roster share. The card also keeps the full-roster total for context.
// quality.weekly_growth is the change in Locker / stance politician counts
// versus the oldest snapshot still inside the last ~7 days (and at least
// 24 h old). Null when there is no baseline yet.

import { rawIngestStallWarnings, normaliseHeartbeat } from "./raw-ingest-heartbeat.mjs";
import { normaliseEngineHeartbeat } from "./engine-heartbeat.mjs";
import { projectedScheduledMonthUse, scheduledExhaustAt } from "./discovery-search-budget.mjs";

export const DAY_MS = 24 * 3600_000;
/** Rotation-store key for the admin coverage snapshot (handler write only). */
export const SYSTEM_SUMMARY_SNAPSHOT_KEY = "system-summary/snapshots.json";
export const SNAPSHOT_MAX_AGE_MS = 7 * DAY_MS;
export const SNAPSHOT_MIN_INTERVAL_MS = 15 * 60_000;
/** Flag when the monthly search budget is projected to run out before this UTC day. */
export const BUDGET_PACE_DAY = 20;

const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const pct = (n, d) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);
const within = (iso, nowMs, ms = DAY_MS) => {
  const t = Date.parse(iso || "");
  return Number.isFinite(t) && nowMs - t <= ms && nowMs - t >= -60_000;
};

/** Locker totals from the baseline cache doc. */
export function lockerSection(baseline, rosterSet = null) {
  if (!baseline || typeof baseline !== "object" || !baseline.counts || typeof baseline.counts !== "object") return null;
  let strong = 0, weak = 0;
  const pids = new Set();
  for (const [k, c] of Object.entries(baseline.counts)) {
    const i = k.indexOf("|");
    if (i < 0) continue;
    const s = num(c?.strong), w = num(c?.weak);
    if (!s && !w) continue;
    strong += s; weak += w;
    pids.add(k.slice(0, i));
  }
  let video = 0;
  for (const v of Object.values(baseline.video && typeof baseline.video === "object" ? baseline.video : {})) video += num(v?.items);
  const onRoster = rosterSet ? [...pids].filter((p) => rosterSet.has(p)).length : pids.size;
  return {
    total: strong + weak, strong, weak, politicians: onRoster,
    by_source: { video_or_speech: video, other: Math.max(0, strong + weak - video) },
    counted_at: baseline.computed_at || null,
  };
}

/** Promoted-stance totals from per-politician rows { politician_id, n, strong, recent, last_promoted_at? }. */
export function stancesSection(rows, rosterSet = null) {
  if (!Array.isArray(rows)) return null;
  let pairs = 0, strong = 0, recent = 0, politicians = 0, lastMs = null;
  for (const r of rows) {
    const n = num(r?.n);
    if (!n) continue;
    pairs += n; strong += num(r.strong); recent += num(r.recent);
    if (!rosterSet || rosterSet.has(r.politician_id)) politicians++;
    const t = Date.parse(r.last_promoted_at || r.lastPromotedAt || "");
    if (Number.isFinite(t) && (lastMs == null || t > lastMs)) lastMs = t;
  }
  return { pairs, strong, weak: pairs - strong, promoted_24h: recent, politicians, last_promoted_at: lastMs != null ? new Date(lastMs).toISOString() : null };
}

/** The campaign-pages lane: politicians on the discovery list, and 24-hour pulls / Locker writes from the ledger. */
export function campaignSection(ledger, runs, nowMs) {
  const list = Array.isArray(runs) ? runs : null;
  const last = list && list[0] ? list[0] : null;
  const pids = ledger && typeof ledger === "object" && ledger.pids && typeof ledger.pids === "object" ? ledger.pids : null;
  if (!pids && !last) return null;
  let pulled = 0, written = 0, lockerReads = 0, withPages = 0;
  // Lifetime, from the same ledger: every pair it has ever recorded.
  let pulledAll = 0, scoredAll = 0, writtenAll = 0;
  if (pids) {
    for (const e of Object.values(pids)) {
      const topics = e && typeof e.topics === "object" && e.topics ? Object.values(e.topics) : [];
      if (topics.some((t) => t && t.url)) withPages++;
      for (const t of topics) {
        if (!t) continue;
        if (t.url || t.at) pulledAll++;
        if (t.locker_at) { scoredAll++; writtenAll += num(t.locker_written); }
        if (within(t.at, nowMs)) pulled++;
        if (within(t.locker_at, nowMs)) { lockerReads++; written += num(t.locker_written); }
      }
    }
  }
  // Efficiency over the lane's kept run summaries (newest few runs).
  let recent = null;
  if (list) {
    recent = { runs: list.length, ok: 0, partial: 0, failed: 0, pages_pulled: 0, pages_failed: 0, locker_writes: 0, oldest_at: null };
    for (const x of list) {
      if (x.result === "ok") recent.ok++; else if (x.result === "partial") recent.partial++; else recent.failed++;
      recent.pages_pulled += num(x.pages_pulled); recent.pages_failed += num(x.pages_failed); recent.locker_writes += num(x.locker_writes);
      if (x.at && (!recent.oldest_at || x.at < recent.oldest_at)) recent.oldest_at = x.at;
    }
  }
  return {
    discovered_politicians: last && last.list_source === "blobs" ? num(last.blob_politicians) : null,
    list_source: last ? last.list_source || null : null,
    ledger_politicians: pids ? withPages : null,
    pages_pulled_24h: pids ? pulled : null,
    pages_scored_24h: pids ? lockerReads : null,
    locker_written_24h: pids ? written : null,
    last_run_at: last ? last.at || null : null,
    last_run_result: last ? last.result || null : null,
    pages_pulled_total: pids ? pulledAll : null,
    pages_scored_total: pids ? scoredAll : null,
    locker_written_total: pids ? writtenAll : null,
    recent_runs: recent,
  };
}

/** Floor-remarks scoring: the latest pass's clear vs no-clear reads, and Locker promotions in the last 24 h. */
export function floorSection(crec, nowMs, cap = 40) {
  if (!crec || typeof crec !== "object") return null;
  const l = crec.latest && typeof crec.latest === "object" ? crec.latest : null;
  const recent = Array.isArray(crec.recentPromoted) ? crec.recentPromoted : [];
  const promoted24 = recent.filter((p) => within(p?.promotedAt, nowMs)).length;
  const scored = l ? num(l.scored) : null, clear = l ? num(l.clear) : null;
  return {
    last_pass_at: l ? l.ranAt || null : null,
    scored, clear, no_clear: l ? Math.max(0, scored - clear) : null,
    promoted_last_pass: l ? num(l.promoted) : null,
    locker_promoted_24h: promoted24,
    // The state keeps only the newest `cap` promotions: a full list all inside
    // the window means "at least this many".
    locker_promoted_24h_capped: recent.length >= cap && promoted24 >= cap,
  };
}

/** Lifetime floor-remarks totals from one grouped count row { remarks, matched, politicians, record_days }. */
export function floorTotalsSection(row) {
  if (!row || typeof row !== "object") return null;
  return { remarks: num(row.remarks), matched: num(row.matched), politicians: num(row.politicians), record_days: num(row.record_days) };
}

/** Samples of a coverage snapshot doc, or []. */
export function snapshotSamples(doc) {
  return Array.isArray(doc?.samples) ? doc.samples : Array.isArray(doc) ? doc : [];
}

/**
 * Append one coverage sample, keeping the last ~7 days. Skips a write when the
 * newest sample is younger than minInterval and the counts have not changed.
 * Pure: the handler persists the result.
 */
export function recordSummarySnapshot(existing, sample, { now = new Date(), maxAgeMs = SNAPSHOT_MAX_AGE_MS, minIntervalMs = SNAPSHOT_MIN_INTERVAL_MS } = {}) {
  const nowMs = now.getTime();
  const samples = snapshotSamples(existing)
    .filter((s) => {
      const t = Date.parse(s?.at || "");
      return Number.isFinite(t) && nowMs - t <= maxAgeMs && nowMs - t >= -60_000;
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const last = samples[samples.length - 1];
  const lastT = Date.parse(last?.at || "");
  const same = last
    && last.locker_politicians === sample.locker_politicians
    && last.stance_politicians === sample.stance_politicians;
  if (last && Number.isFinite(lastT) && nowMs - lastT < minIntervalMs && same) {
    return { samples, changed: false };
  }
  return {
    samples: [...samples, {
      at: sample?.at || now.toISOString(),
      locker_politicians: sample.locker_politicians ?? null,
      stance_politicians: sample.stance_politicians ?? null,
    }],
    changed: true,
  };
}

/** Newest sample that is at least `minAgeMs` old, or null. */
export function snapshotAsOf(doc, nowMs, minAgeMs = DAY_MS) {
  let best = null, bestT = -Infinity;
  for (const s of snapshotSamples(doc)) {
    const t = Date.parse(s?.at || "");
    if (!Number.isFinite(t)) continue;
    const age = nowMs - t;
    if (age >= minAgeMs && t > bestT) { best = s; bestT = t; }
  }
  return best;
}

/** No new active stance rows in 24 h. Null input → no warning. */
export function stanceFreshnessWarning(st, nowMs) {
  if (!st) return null;
  const last = Date.parse(st.last_promoted_at || "");
  if (Number.isFinite(last)) {
    const age = nowMs - last;
    if (age <= DAY_MS) return null;
    const hours = Math.round(age / 3600_000);
    return hours >= 48
      ? `no new active stance rows in ${Math.round(hours / 24)} days (last promoted ${hours} h ago)`
      : `no new active stance rows in 24 h (last promoted ${hours} h ago)`;
  }
  if (num(st.promoted_24h) === 0) return "no new active stance rows in 24 h";
  return null;
}

/** Locker politician count unchanged or down versus a sample ≥ 24 h old. */
export function lockerGrowthWarning(locker, snapshots, nowMs) {
  if (!locker || locker.politicians == null) return null;
  const then = snapshotAsOf(snapshots, nowMs);
  if (!then || then.locker_politicians == null) return null;
  const prev = Number(then.locker_politicians), cur = Number(locker.politicians);
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return null;
  const agoH = Math.max(1, Math.round((nowMs - Date.parse(then.at)) / 3600_000));
  if (cur < prev) return `Locker politician count dropped from ${prev} to ${cur} over ${agoH} h`;
  if (cur === prev) return `Locker politician count is unchanged at ${cur} for ${agoH} h`;
  return null;
}

/**
 * Discovery search budget exhausted, or scheduled pacing will still spend the
 * last search before BUDGET_PACE_DAY (fewer searches left than remaining
 * scheduled runs, so later runs send 1 until the month is gone). Day 1 is too
 * early for a stable pace, so only a remaining-0 flag fires then. The
 * projection is remaining-budget / remaining-runs, not the historical daily
 * rate, so a month that started fast but is now paced to fit does not warn.
 * Missing input → none.
 */
export function discoveryBudgetPaceWarning(status, now = new Date()) {
  if (!status || typeof status !== "object") return null;
  const limit = num(status.limit);
  if (!(limit > 0)) return null;
  const used = Math.max(0, num(status.used));
  const remaining = status.remaining == null ? Math.max(0, limit - used) : Math.max(0, num(status.remaining));
  const month = status.month || now.toISOString().slice(0, 7);
  if (remaining <= 0) return `discovery search budget is exhausted (${used} of ${limit} used in ${month})`;
  const day = now.getUTCDate();
  if (day < 2 || used <= 0) return null;
  const exhaustAt = scheduledExhaustAt(remaining, now);
  if (!exhaustAt) return null;
  const exhaustDay = exhaustAt.getUTCDate();
  if (exhaustDay < BUDGET_PACE_DAY) {
    const projected = projectedScheduledMonthUse(used, limit, now);
    return `discovery search budget is on pace to run out around day ${exhaustDay} of the month (${used} of ${limit} used by day ${day}; projected ${Math.round(projected)} for the month)`;
  }
  return null;
}

/** Promotion kill switch off. Undefined / null (not passed) → no warning. */
export function promotionSwitchWarning(promotionEnabled) {
  if (promotionEnabled !== false) return null;
  return 'stance promotion is off (STANCE_PROMOTION_ENABLED is not "true")';
}

/**
 * Current count minus the oldest snapshot within `maxAgeMs` that is at least
 * `minAgeMs` old. Null when the current count or a usable baseline is missing.
 */
export function coverageDelta(current, snapshots, field, nowMs, { minAgeMs = DAY_MS, maxAgeMs = SNAPSHOT_MAX_AGE_MS } = {}) {
  if (current == null || !Number.isFinite(Number(current))) return null;
  let oldest = null, oldestT = Infinity;
  for (const s of snapshotSamples(snapshots)) {
    const t = Date.parse(s?.at || "");
    if (!Number.isFinite(t)) continue;
    const age = nowMs - t;
    if (age < minAgeMs || age > maxAgeMs) continue;
    if (s[field] == null || !Number.isFinite(Number(s[field]))) continue;
    if (t < oldestT) { oldest = s; oldestT = t; }
  }
  if (!oldest) return null;
  const from = Number(oldest[field]), to = Number(current);
  const days = Math.max(1, Math.round((nowMs - oldestT) / DAY_MS));
  const g = { delta: to - from, from, to, since: oldest.at, days };
  g.label = coverageGrowthText(g);
  return g;
}

/** "+12 politicians this week" / "+8 politicians in last 3 days" / "−3 politicians in last 24 h". */
export function coverageGrowthText(g, noun = "politicians") {
  if (!g || !Number.isFinite(Number(g.delta))) return null;
  const abs = Math.abs(g.delta).toLocaleString("en-US");
  const signed = g.delta > 0 ? `+${abs}` : g.delta < 0 ? `−${abs}` : "0";
  const amount = `${signed} ${noun}`;
  if (g.days >= 7) return `${amount} this week`;
  if (g.days <= 1) return `${amount} in last 24 h`;
  return `${amount} in last ${g.days} days`;
}

/** Weekly Locker / stance politician growth from the coverage snapshot history. */
export function weeklyCoverageGrowth({ lockerPoliticians = null, stancePoliticians = null, snapshots = null, now = new Date(), minAgeMs = DAY_MS, maxAgeMs = SNAPSHOT_MAX_AGE_MS } = {}) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const opts = { minAgeMs, maxAgeMs };
  return {
    locker: coverageDelta(lockerPoliticians, snapshots, "locker_politicians", nowMs, opts),
    stance: coverageDelta(stancePoliticians, snapshots, "stance_politicians", nowMs, opts),
  };
}

/**
 * Currently sitting member of Congress or a state legislature, from the
 * site-roster office title. Candidates, former holders, governors,
 * executives and local offices return null. Chamber leadership titles
 * (Speaker, committee chairs, State Senate President, …) count as the
 * chamber they lead.
 */
export function sittingLegislatorKind(office) {
  const o = String(office || "").trim();
  if (!o) return null;
  if (/\bcandidate\b/i.test(o) || /\bformer\b/i.test(o)) return null;
  if (/u\.s\.\s+trade\s+representative/i.test(o)) return null;

  if (/^u\.s\.\s+senator\b/i.test(o) || /^u\.s\.\s+representative\b/i.test(o)) return "congress";
  if (/speaker of the u\.s\.\s+house/i.test(o)) return "congress";
  if (/u\.s\.\s+senate\s+(majority|minority)\s+(leader|whip)/i.test(o)) return "congress";
  if (/u\.s\.\s+house\s+(majority|minority)\s+leader/i.test(o)) return "congress";
  if (/^(assistant\s+)?senate\b.+\b(leader|whip|chair|ranking member|vice chair)\b/i.test(o)) return "congress";
  if (/^(assistant\s+)?house\b.+\b(leader|whip|chair|ranking member|vice chair|speaker)\b/i.test(o)) return "congress";
  if (/^congressional\b.+\bchair\b/i.test(o)) return "congress";
  if (/^(dccc|nrcc)\s+chair\b/i.test(o)) return "congress";
  if (/^(house|senate)\s+(democratic|republican)\s+(caucus|conference)/i.test(o)) return "congress";
  if (/^(republican study committee|house freedom caucus)\s+chair\b/i.test(o)) return "congress";

  if (/\b(state senate|state house|ut house|utah house)\b/i.test(o) && /\b(leader|speaker|whip|chair|president)\b/i.test(o)) return "state";
  if (/\bsenate president\b/i.test(o) && !/u\.s\./i.test(o)) return "state";
  if (/\bstate\s+(representative|senator|legislator|assembly|house delegate|house member|senate member|house of delegates)\b/i.test(o)) return "state";
  if (/\b(state )?assembly member\b/i.test(o) || /\bassemblymember\b/i.test(o)) return "state";
  if (/\bhouse of delegates\b/i.test(o)) return "state";
  return null;
}

/** USPS abbreviation → state name, for messy roster `s` values like "UT District 17" or "KY-04". */
const STATE_NAMES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
const STATE_BY_NAME = Object.fromEntries(Object.values(STATE_NAMES).map((n) => [n.toLowerCase(), n]));
const STATE_NAME_LIST = Object.values(STATE_NAMES).sort((a, b) => b.length - a.length);

/** "Florida · FL-04" or "UT District 17 (Davis County)" → "Florida" / "Utah". */
export function officeStateLabel(state, office = "") {
  const raw = String(state || "").trim();
  const left = raw.includes(" · ") ? raw.slice(0, raw.indexOf(" · ")).trim() : raw;
  if (STATE_BY_NAME[left.toLowerCase()]) return STATE_BY_NAME[left.toLowerCase()];
  const abbr = left.match(/^([A-Z]{2})(?=\s|-|$)/);
  if (abbr && STATE_NAMES[abbr[1]]) return STATE_NAMES[abbr[1]];
  const hay = `${left} ${office || ""}`;
  for (const name of STATE_NAME_LIST) {
    if (new RegExp(`(^|\\b)${name}\\b`, "i").test(hay)) return name;
  }
  if (/^UT\b/i.test(String(office || "").trim())) return "Utah";
  return left;
}

/**
 * Formal-vote coverage against sitting legislators on the roster.
 * `people` is the share-index identity map (pid → { o, s }); a row's own
 * office / state fields win when present. Returns null when no office
 * identity is available — the card then keeps the full-roster share.
 */
export function formalRecordCoverage(roster = [], formalPids = null, people) {
  const rows = roster || [];
  const hasIdentity = people != null || rows.some((r) => r?.office || r?.o);
  if (!hasIdentity) return null;

  const formalSet = Array.isArray(formalPids) ? new Set(formalPids) : null;
  const seen = new Set();
  const congress = { sitting: 0, with_record: formalSet ? 0 : null };
  const state = { sitting: 0, with_record: formalSet ? 0 : null };
  const byState = new Map();

  for (const r of rows) {
    const id = r?.politician_id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const ix = (people && people[id]) || {};
    const office = r.office || r.o || ix.o || "";
    const kind = sittingLegislatorKind(office);
    if (!kind) continue;
    const bucket = kind === "congress" ? congress : state;
    bucket.sitting++;
    const st = officeStateLabel(r.state_listed || r.state || r.s || ix.s, office);
    if (st) {
      const row = byState.get(st) || { state: st, sitting: 0, with_record: formalSet ? 0 : null };
      row.sitting++;
      byState.set(st, row);
    }
    if (formalSet && formalSet.has(id)) {
      bucket.with_record++;
      if (st) byState.get(st).with_record++;
    }
  }

  const sitting = congress.sitting + state.sitting;
  const with_record = formalSet ? congress.with_record + state.with_record : null;
  const missing_states = formalSet
    ? [...byState.values()]
      .map((x) => ({ ...x, missing: x.sitting - (x.with_record || 0) }))
      .filter((x) => x.missing > 0)
      .sort((a, b) => b.missing - a.missing || a.state.localeCompare(b.state))
      .slice(0, 8)
    : null;
  return { sitting, with_record, congress, state, missing_states };
}

/** The whole summary body. Pure. */
export function buildSystemSummary({ roster = [], people, baseline = null, stances = null, formalPids = null, ledger = null, cpRuns = null, cpHealth = null, crec = null, floorTotals = null, snapshots = null, discoveryBudget = null, promotionEnabled = undefined, heartbeat = null, engineJobs = null, youtubeUnits = null, youtubeGuard = null, now = new Date(), notes = [] } = {}) {
  const nowMs = now.getTime();
  const ids = [...new Set((roster || []).map((r) => r?.politician_id).filter(Boolean))];
  const rosterSet = new Set(ids);
  const total = ids.length;
  const locker = lockerSection(baseline, rosterSet);
  const st = stancesSection(stances, rosterSet);
  const formal = Array.isArray(formalPids) ? formalPids.filter((p) => rosterSet.has(p)).length : null;
  const coverage = formalRecordCoverage(roster, formalPids, people);
  const campaign = campaignSection(ledger, cpRuns, nowMs);
  const floor = floorSection(crec, nowMs);
  const lockerOld = locker && locker.counted_at ? nowMs - Date.parse(locker.counted_at) : null;
  const stale = [];
  if (locker && lockerOld != null && lockerOld > 2 * 3600_000) stale.push(`Locker counts are ${Math.round(lockerOld / 3600_000)} h old (refreshed by raw-ingest every 30 min)`);
  if (floor && floor.last_pass_at && nowMs - Date.parse(floor.last_pass_at) > 6 * 3600_000) stale.push(`last floor-remarks scoring pass with reads was ${Math.round((nowMs - Date.parse(floor.last_pass_at)) / 3600_000)} h ago`);
  for (const w of [
    stanceFreshnessWarning(st, nowMs),
    lockerGrowthWarning(locker, snapshots, nowMs),
    discoveryBudgetPaceWarning(discoveryBudget, now),
    promotionSwitchWarning(promotionEnabled),
    ...rawIngestStallWarnings(heartbeat, nowMs),
  ]) if (w) stale.push(w);
  return {
    checked_at: now.toISOString(),
    roster: {
      total,
      with_stance: st ? st.politicians : null,
      with_formal_record: formal,
      with_locker: locker ? locker.politicians : null,
      sitting_legislators: coverage ? coverage.sitting : null,
      sitting_with_formal_record: coverage ? coverage.with_record : null,
      formal_record: coverage ? { congress: coverage.congress, state: coverage.state, missing_states: coverage.missing_states } : null,
    },
    locker,
    stances: st,
    campaign_pages: campaign,
    floor_remarks: floor,
    floor_remarks_totals: floorTotalsSection(floorTotals),
    quality: {
      pct_with_stance: st ? pct(st.politicians, total) : null,
      pct_with_formal_record: formal == null ? null
        : (coverage && coverage.sitting > 0 && coverage.with_record != null ? pct(coverage.with_record, coverage.sitting) : pct(formal, total)),
      pct_with_locker: locker ? pct(locker.politicians, total) : null,
      campaign_pages_health: cpHealth || null,
      stale,
      weekly_growth: weeklyCoverageGrowth({
        lockerPoliticians: locker ? locker.politicians : null,
        stancePoliticians: st ? st.politicians : null,
        snapshots, now,
      }),
    },
    // Engines dashboard extras (display only): budget gauges, the raw-ingest
    // heartbeat, the promotion switch and a daily coverage series.
    budgets: budgetsSection(discoveryBudget, youtubeUnits, youtubeGuard),
    raw_ingest: heartbeat && typeof heartbeat === "object" ? normaliseHeartbeat(heartbeat) : null,
    promotion_enabled: promotionEnabled === undefined ? null : !!promotionEnabled,
    history: dailyCoverageSeries(snapshots, now),
    engine_jobs: engineJobsStatus(engineJobs, nowMs),
    campaign_pages_runs: Array.isArray(cpRuns) ? cpRuns.slice(0, 12).map((x) => ({ at: x.at || null, result: x.result || null, pages_pulled: num(x.pages_pulled), locker_writes: num(x.locker_writes) })) : null,
    ...(notes.length ? { notes } : {}),
  };
}

/** Tavily month + YouTube day gauges. Null parts when unread. */
export function budgetsSection(discovery, youtube, guard) {
  const d = discovery && typeof discovery === "object" && num(discovery.limit) > 0
    ? { month: discovery.month || null, limit: num(discovery.limit), used: Math.max(0, num(discovery.used)), remaining: discovery.remaining == null ? Math.max(0, num(discovery.limit) - num(discovery.used)) : Math.max(0, num(discovery.remaining)) }
    : null;
  const y = youtube && typeof youtube === "object" && num(guard) > 0
    ? { day: youtube.day || null, units: Math.max(0, num(youtube.units)), guard: num(guard), ...(num(youtube.pre_ledger) > 0 ? { pre_ledger: num(youtube.pre_ledger) } : {}) }
    : null;
  return { discovery: d, youtube: y };
}

/** Last coverage sample of each UTC day over the last 7 days (oldest first), for sparklines. */
export function dailyCoverageSeries(snapshots, now = new Date()) {
  const nowMs = now.getTime();
  const byDay = new Map();
  for (const s of snapshotSamples(snapshots)) {
    const t = Date.parse(s?.at || "");
    if (!Number.isFinite(t) || nowMs - t > SNAPSHOT_MAX_AGE_MS || nowMs - t < -60_000) continue;
    const day = new Date(t).toISOString().slice(0, 10);
    const cur = byDay.get(day);
    if (!cur || Date.parse(cur.at) < t) byDay.set(day, { day, at: s.at, locker_politicians: s.locker_politicians ?? null, stance_politicians: s.stance_politicians ?? null });
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}

// ── Money (FEC, trades, lobbying) and Bill provisions: run status ───────────
// Display only. Inputs (each null when it could not be read):
//   engineJobs.fec    { runs: [newest first, pdx_fec_runs rows: ranAt, attempted, ok, noData, failed, stoppedBy] }
//   engineJobs.ptr    { hb: engine-heartbeat/ptr-trades.json, db: { last_attempt_at, last_good_at, total, errors } }
//   engineJobs.lda    { hb: engine-heartbeat/lda-lobbying.json, db: { ... same ... } }
//   engineJobs.aipac  { hb: engine-heartbeat/aipac-fec.json } (daily; counts: rows, matched, unmatched, people)
//   engineJobs.bills  { hb: engine-heartbeat/bill-provisions.json, last_run: state/v1 lastRun }
// Tone rules: a run record older than max(2 × schedule, 10 min) is yellow and
// older than max(6 × schedule, 60 min) is red; a last run that failed is yellow
// (red after 3 in a row); a failed share of people / pulls is yellow. The
// lobbying job's runs with "nothing due" are normal. "Last good" comes from the
// per-person as_of column (the last good read), never from the attempt time.
const MIN = 60_000;
// Each job's cron interval (see SCHEDULES.md); a run is "late" past twice this.
const SCHEDULE_MS = { fec: 10 * MIN, ptr: 120 * MIN, lda: 30 * MIN, bills: 60 * MIN, stateVotes: 20 * MIN, aipac: 24 * 60 * MIN };
const staleYellowMs = (sched) => Math.max(2 * sched, 10 * MIN);
const staleRedMs = (sched) => Math.max(6 * sched, 60 * MIN);
const tsOf = (v) => { const t = Date.parse(v || ""); return Number.isFinite(t) ? t : null; };
const iso0 = (t) => (t == null ? null : new Date(t).toISOString());
const spanText = (ms) => { const m = Math.max(0, Math.round(ms / MIN)); return m < 1 ? "under a minute" : m < 120 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`; };
const RANK_T = { none: -1, green: 0, yellow: 1, red: 2 };
const worstTone = (a, b) => (RANK_T[b] > RANK_T[a] ? b : a);

function staleCheck(lastMs, sched, nowMs) {
  const age = nowMs - lastMs;
  if (age > staleRedMs(sched)) return { tone: "red", text: `no run recorded in ${spanText(age)}` };
  if (age > staleYellowMs(sched)) return { tone: "yellow", text: `no run recorded in ${spanText(age)} (expected every ${spanText(sched)})` };
  return null;
}

export function fecJobPart(fec, nowMs) {
  const base = { key: "fec", label: "Campaign finance (FEC)" };
  if (!fec || !Array.isArray(fec.runs)) return { ...base, tone: "none", status: "Run log not readable right now.", last_run_at: null, last_good_at: null };
  const runs = fec.runs.filter((r) => r && tsOf(r.ranAt) != null);
  if (!runs.length) return { ...base, tone: "none", status: "No run recorded yet.", last_run_at: null, last_good_at: null };
  const last = runs[0], lastMs = tsOf(last.ranAt);
  const good = runs.find((r) => num(r.ok) > 0 || (num(r.noData) > 0 && num(r.failed) === 0 && num(r.attempted) > 0));
  const out = { ...base, last_run_at: last.ranAt, last_good_at: good ? iso0(tsOf(good.ranAt)) : null, counts: { attempted: num(last.attempted), ok: num(last.ok), no_data: num(last.noData), failed: num(last.failed) } };
  const stale = staleCheck(lastMs, SCHEDULE_MS.fec, nowMs);
  if (stale) return { ...out, tone: stale.tone, status: `Pulls look stopped — ${stale.text}.` };
  const att = num(last.attempted), failed = num(last.failed);
  if (att > 0 && num(last.ok) + num(last.noData) === 0 && failed > 0) return { ...out, tone: "red", status: `Every pull in the last run failed (${failed} of ${att}).` };
  if (failed > 0) return { ...out, tone: "yellow", status: `${failed} of ${att} pulls failed in the last run (${spanText(nowMs - lastMs)} ago).` };
  return { ...out, tone: "green", status: `Pulling — last run ${spanText(nowMs - lastMs)} ago, ${num(last.ok)} ok${num(last.noData) ? `, ${num(last.noData)} no data` : ""}.` };
}

// trades / lobbying: a heartbeat (when present) plus the per-person columns.
export function dbJobPart({ key, label, sched, hb, db, nowMs, idleNormal = false }) {
  const h = normaliseEngineHeartbeat(hb);
  const d = db && typeof db === "object" ? db : null;
  const base = { key, label, last_good_at: d ? d.last_good_at || null : null };
  if (!h && !d) return { ...base, tone: "none", status: "No status yet.", last_run_at: null };
  const dbAttempt = d ? tsOf(d.last_attempt_at) : null;
  const errShare = d && num(d.total) > 0 ? num(d.errors) / num(d.total) : 0;
  const errNote = d && num(d.errors) > 0 ? ` ${num(d.errors)} of ${num(d.total)} people failed their last read.` : "";
  let tone = "green", status = "";
  let lastRunMs = null;
  if (h && h.last_finished) {
    lastRunMs = tsOf(h.last_finished);
    const stale = staleCheck(lastRunMs, sched, nowMs);
    const c = h.counts || {};
    const attempted = c.attempted != null ? c.attempted : c.checked;
    if (stale) { tone = stale.tone; status = `Looks stopped — ${stale.text}.`; }
    else if (h.deferred && h.ok !== false) {
      // A rate-limit wait is not a failure: it shows as waiting, and only turns yellow when no good run has landed for 36 h.
      const okMs = tsOf(h.last_ok_at);
      tone = okMs != null && nowMs - okMs > 36 * 3600_000 ? "yellow" : "green";
      status = `Waiting on a rate limit (${h.deferred}); it tries again next hour.${okMs != null ? ` Last good run ${spanText(nowMs - okMs)} ago.` : ""}`;
    } else if (h.ok === false) {
      tone = h.consecutive_failures >= 3 ? "red" : "yellow";
      status = `The last run failed${h.consecutive_failures > 1 ? ` (${h.consecutive_failures} in a row)` : ""}: ${h.error || "no reason recorded"}.`;
    } else if (num(attempted) > 0 && num(c.failed) / num(attempted) >= 0.5) {
      tone = "yellow"; status = `${num(c.failed)} of ${num(attempted)} reads failed in the last run.`;
    } else if (idleNormal && num(attempted) === 0) {
      status = `Running fine — last run ${spanText(nowMs - lastRunMs)} ago, nothing due (normal).${h.last_work_at ? ` Last read people ${spanText(nowMs - tsOf(h.last_work_at))} ago.` : ""}`;
    } else {
      status = `Running fine — last run ${spanText(nowMs - lastRunMs)} ago${attempted != null ? `, ${num(attempted)} read` : ""}.`;
    }
  } else if (d && dbAttempt != null) {
    // No run record yet (before the first run after this deploy): judge by the last read of any person.
    lastRunMs = dbAttempt;
    const limit = idleNormal ? 36 * 3600_000 : staleYellowMs(sched);
    if (nowMs - dbAttempt > limit) { tone = "yellow"; status = `Last read of anyone was ${spanText(nowMs - dbAttempt)} ago.`; }
    else status = `Last read ${spanText(nowMs - dbAttempt)} ago (the run log starts with the next run).`;
  } else {
    return { ...base, tone: "none", status: "No read recorded yet.", last_run_at: null };
  }
  if (errShare >= 0.25 && tone === "green") tone = "yellow";
  return { ...base, tone, status: status + errNote, last_run_at: iso0(lastRunMs), counts: h ? h.counts : undefined };
}

export function billsJobPart(bills, nowMs) {
  const base = { key: "bills", label: "Bill provisions" };
  const h = bills ? normaliseEngineHeartbeat(bills.hb) : null;
  const lr = bills && bills.last_run && typeof bills.last_run === "object" ? bills.last_run : null;
  if (!bills || (!h && !lr)) return { ...base, tone: "none", status: bills ? "No run recorded yet." : "Run record not readable right now.", last_run_at: null, last_good_at: null };
  const lastMs = h && h.last_finished ? tsOf(h.last_finished) : tsOf(lr && lr.at);
  const out = { ...base, last_run_at: iso0(lastMs), last_good_at: h && h.last_ok_at ? h.last_ok_at : iso0(tsOf(lr && lr.at)), counts: h ? h.counts : lr ? { pages: num(lr.pages), withSection: num(lr.withSection), generated: num(lr.generated), failed: num(lr.failed), pending: num(lr.pending) } : undefined };
  if (lastMs == null) return { ...out, tone: "none", status: "No run time recorded yet." };
  const stale = staleCheck(lastMs, SCHEDULE_MS.bills, nowMs);
  if (stale) return { ...out, tone: stale.tone, status: `Looks stopped — ${stale.text}.` };
  if (h && h.ok === false) return { ...out, tone: h.consecutive_failures >= 3 ? "red" : "yellow", status: `The last run failed${h.consecutive_failures > 1 ? ` (${h.consecutive_failures} in a row)` : ""}: ${h.error || "no reason recorded"}.` };
  const c = out.counts || {};
  if (num(c.failed) > 0) return { ...out, tone: "yellow", status: `${num(c.failed)} bill(s) failed their last try; they are retried on later runs.` };
  const more = num(c.pending) > 0 ? ` ${num(c.pending)} still queued.` : "";
  return { ...out, tone: "green", status: `Running fine — last run ${spanText(nowMs - lastMs)} ago${c.withSection != null ? `, ${num(c.withSection)} of ${num(c.pages)} pages have a section` : ""}.${more}` };
}

// State legislature votes (vote-actions-states-cron): its run record
// (engine-heartbeat/state-votes.json) plus whether OPENSTATES_API_KEY is set
// (a boolean only — the key itself never leaves the function). The lane is
// off by default; the dashboard card shows "Switched off" from the switch, so
// this only judges runs that happened. "Daily request budget used" is normal.
export function stateVotesJobPart(input, nowMs) {
  const base = { key: "state-votes", label: "State legislature votes" };
  const hasKey = input && typeof input.has_key === "boolean" ? input.has_key : null;
  const h = input ? normaliseEngineHeartbeat(input.hb) : null;
  const c = (h && h.counts) || {};
  const out = {
    ...base, has_key: hasKey, last_run_at: h ? h.last_finished : null, last_good_at: h ? h.last_ok_at : null,
    counts: h ? c : undefined,
    budget: h && c.budget_limit ? { used: num(c.budget_used), limit: num(c.budget_limit) } : null,
  };
  if (hasKey === false) return { ...out, tone: "red", status: "The Open States key is missing — no state votes can be pulled." };
  if (!h || !h.last_finished) return { ...out, tone: "none", status: "No run recorded yet." };
  const lastMs = tsOf(h.last_finished);
  const stale = staleCheck(lastMs, SCHEDULE_MS.stateVotes, nowMs);
  if (stale) return { ...out, tone: stale.tone, status: `Looks stopped — ${stale.text}.` };
  if (num(c.no_key) > 0) return { ...out, tone: "red", status: "The last run found no Open States key — nothing was pulled." };
  if (h.ok === false) return { ...out, tone: h.consecutive_failures >= 3 ? "red" : "yellow", status: `The last run had a problem${h.consecutive_failures > 1 ? ` (${h.consecutive_failures} in a row)` : ""}: ${h.error || "no reason recorded"}.` };
  const found = num(c.legislators_found);
  return { ...out, tone: "green", status: `Running fine — last run ${spanText(nowMs - lastMs)} ago. ${found.toLocaleString("en-US")} roster legislator${found === 1 ? "" : "s"} found in state roll calls so far.` };
}

/** { money: { tone, parts: [...] }, bills: {...} } or null when no input was provided. */
export function engineJobsStatus(input, nowMs) {
  if (!input || typeof input !== "object") return null;
  const parts = [
    fecJobPart(input.fec, nowMs),
    dbJobPart({ key: "ptr", label: "Stock trades", sched: SCHEDULE_MS.ptr, hb: input.ptr && input.ptr.hb, db: input.ptr && input.ptr.db, nowMs }),
    dbJobPart({ key: "lda", label: "Lobbying", sched: SCHEDULE_MS.lda, hb: input.lda && input.lda.hb, db: input.lda && input.lda.db, nowMs, idleNormal: true }),
    // AIPAC PAC / United Democracy Project daily pull: a run record only (no per-person table).
    dbJobPart({ key: "aipac", label: "AIPAC PAC and UDP filings", sched: SCHEDULE_MS.aipac, hb: input.aipac && input.aipac.hb, db: null, nowMs }),
  ];
  const tone = parts.reduce((t, p) => worstTone(t, p.tone), "none");
  const bills = billsJobPart(input.bills, nowMs);
  return { money: { tone, parts }, bills, state_votes: stateVotesJobPart(input.stateVotes, nowMs) };
}
