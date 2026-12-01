// ─────────────────────────────────────────────────────────────────────────────
// system-summary.mjs — the /admin "System summary" card's numbers
// ─────────────────────────────────────────────────────────────────────────────
// READ-ONLY. Boils status the generators already keep down to one compact
// overview of how much data there is and how good it is. Nothing here scores,
// promotes, pulls or writes. Inputs, all already maintained by the jobs:
//   roster      the raw-ingest roster (raw-ingest-core ROSTER, the full roster)
//   baseline    the Locker baseline-counts cache doc (rotation store,
//               "baseline-counts.json"; refreshed by raw-ingest at most every
//               30 min): "pid|topic" → { strong, weak }, + video/speech tally
//   stances     per-politician aggregate of active pdx_stated_positions rows
//   formalPids  politician ids holding at least one formal roll-call vote
//               (vr_member_votes ∪ pdx_vote_actions)
//   ledger      the campaign-pages lane ledger (rotation store,
//               "campaign-pages/ledger.json"): per pair { at, locker_at, locker_written }
//   cpRuns      the lane's last per-run summaries (raw-ingest suggestions doc)
//   crec        the floor-remarks scoring state (latest pass + recently promoted)
//   floorTotals lifetime counts over crec_floor_remarks (one grouped count)
// Each section is null when its input could not be read; the card says so.

export const DAY_MS = 24 * 3600_000;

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

/** Promoted-stance totals from per-politician rows { politician_id, n, strong, recent }. */
export function stancesSection(rows, rosterSet = null) {
  if (!Array.isArray(rows)) return null;
  let pairs = 0, strong = 0, recent = 0, politicians = 0;
  for (const r of rows) {
    const n = num(r?.n);
    if (!n) continue;
    pairs += n; strong += num(r.strong); recent += num(r.recent);
    if (!rosterSet || rosterSet.has(r.politician_id)) politicians++;
  }
  return { pairs, strong, weak: pairs - strong, promoted_24h: recent, politicians };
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

/** The whole summary body. Pure. */
export function buildSystemSummary({ roster = [], baseline = null, stances = null, formalPids = null, ledger = null, cpRuns = null, cpHealth = null, crec = null, floorTotals = null, now = new Date(), notes = [] } = {}) {
  const nowMs = now.getTime();
  const ids = [...new Set((roster || []).map((r) => r?.politician_id).filter(Boolean))];
  const rosterSet = new Set(ids);
  const total = ids.length;
  const locker = lockerSection(baseline, rosterSet);
  const st = stancesSection(stances, rosterSet);
  const formal = Array.isArray(formalPids) ? formalPids.filter((p) => rosterSet.has(p)).length : null;
  const campaign = campaignSection(ledger, cpRuns, nowMs);
  const floor = floorSection(crec, nowMs);
  const lockerOld = locker && locker.counted_at ? nowMs - Date.parse(locker.counted_at) : null;
  const stale = [];
  if (locker && lockerOld != null && lockerOld > 2 * 3600_000) stale.push(`Locker counts are ${Math.round(lockerOld / 3600_000)} h old (refreshed by raw-ingest every 30 min)`);
  if (floor && floor.last_pass_at && nowMs - Date.parse(floor.last_pass_at) > 6 * 3600_000) stale.push(`last floor-remarks scoring pass with reads was ${Math.round((nowMs - Date.parse(floor.last_pass_at)) / 3600_000)} h ago`);
  return {
    checked_at: now.toISOString(),
    roster: {
      total,
      with_stance: st ? st.politicians : null,
      with_formal_record: formal,
      with_locker: locker ? locker.politicians : null,
    },
    locker,
    stances: st,
    campaign_pages: campaign,
    floor_remarks: floor,
    floor_remarks_totals: floorTotalsSection(floorTotals),
    quality: {
      pct_with_stance: st ? pct(st.politicians, total) : null,
      pct_with_formal_record: formal == null ? null : pct(formal, total),
      pct_with_locker: locker ? pct(locker.politicians, total) : null,
      campaign_pages_health: cpHealth || null,
      stale,
    },
    ...(notes.length ? { notes } : {}),
  };
}
