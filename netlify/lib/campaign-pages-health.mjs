// ─────────────────────────────────────────────────────────────────────────────
// campaign-pages-health.mjs — the campaign-pages lane's health signals for the
// Engine Health block on /admin.
// ─────────────────────────────────────────────────────────────────────────────
// READ-ONLY OVER THE JOB. Nothing here changes the raw-ingest cron, discovery,
// scoring, the Locker writer or promotion. After each run the cron already hands
// its own log lines and JSON report to the suggestions log
// (raw-ingest-suggestions.mjs → appendRunSuggestions); this module boils those
// down to one small summary of the campaign-pages lane, which the suggestions
// doc keeps for the last few runs (`campaign_pages_runs`, newest first).
//
//   list_source       "blobs" | "deploy_file" | null (no "campaign-pages: list"
//                     line this run — the list was not read)
//   blob_politicians  politicians that came from the discovery Blobs list
//   result            "ok" | "partial" | "failed" — the same split as the run's
//                     HTTP status (200 / 207 / 502)
//   pages_pulled      campaign pages stored as raw records this run
//   locker_writes     Locker items written by the lane (replay counted apart)
//   stances_promoted  stance records promoted for politicians the lane wrote for
//
// campaignPagesHealth() turns the newest summary into a traffic light:
//   green  — Blobs list used, and pages were pulled or the lane was idle
//   yellow — the lane fell back to the deploy-time file
//   red    — the run failed, no list was readable, the lane errored, or no run
//            has been recorded recently
// ─────────────────────────────────────────────────────────────────────────────

export const CAMPAIGN_PAGES_RUNS_KEPT = 6;
// The cron runs every 5 minutes; six missed runs in a row is a stopped job.
export const CAMPAIGN_PAGES_STALE_MS = 30 * 60_000;
export const RAW_INGEST_LOGS_URL = "https://app.netlify.com/projects/politidex-org/logs/functions/raw-ingest-cron";

const BLOBS_RE = /^campaign-pages: list — discovery Blobs \((\d+) politician\(s\) from Blobs, (\d+) not in the deploy-time file; results updated ([^)]*)\)/;
const FILE_RE = /^campaign-pages: list — deploy-time campaign-pages file \((.*)\)$/;
const LANE_ERROR_RE = /^campaign-pages: (selection failed|pass failed|replay failed) — (.*)$/;
const LANES = new Set(["campaign_pages", "campaign_pages_replay"]);

/** One run's lane summary from its log lines + report. Never throws. */
export function campaignPagesRunStatus({ lines = [], report = {}, now = new Date() } = {}) {
  const r = report && typeof report === "object" ? report : {};
  let list = { source: null, blob_politicians: 0, added: 0, results_updated_at: null, reason: null };
  const errors = [];
  for (const raw of Array.isArray(lines) ? lines : []) {
    const l = String(raw ?? "");
    let m;
    if ((m = l.match(BLOBS_RE))) list = { source: "blobs", blob_politicians: Number(m[1]), added: Number(m[2]), results_updated_at: m[3] && m[3] !== "?" ? m[3] : null, reason: null };
    else if ((m = l.match(FILE_RE))) list = { source: "deploy_file", blob_politicians: 0, added: 0, results_updated_at: null, reason: m[1] };
    else if ((m = l.match(LANE_ERROR_RE))) errors.push(`${m[1]}: ${m[2]}`.slice(0, 240));
  }
  const results = Array.isArray(r.results) ? r.results : [];
  const okCount = results.filter((x) => x?.ok).length;
  const result = r.ok ? "ok" : okCount > 0 ? "partial" : "failed";
  const cp = r.campaign_pages && typeof r.campaign_pages === "object" ? r.campaign_pages : null;
  const cpResults = Array.isArray(cp?.results) ? cp.results : [];
  const writes = (Array.isArray(r.locker_writes) ? r.locker_writes : []).filter((w) => LANES.has(w?.lane));
  const pids = new Set(writes.map((w) => w.politician_id).filter(Boolean));
  const sp = r.stated_positions && typeof r.stated_positions === "object" ? r.stated_positions : null;
  const moved = (Array.isArray(sp?.moved) ? sp.moved : []).filter((m) => pids.has(m?.politician_id));
  return {
    at: (now instanceof Date ? now : new Date(now)).toISOString(),
    result,
    baseline_refresh: !!r.baseline_refreshed,
    list_source: list.source,
    blob_politicians: list.blob_politicians,
    blob_only_politicians: list.added,
    blobs_updated_at: list.results_updated_at,
    fallback_reason: list.reason,
    lane_ran: !!cp,
    pairs: cp ? Number(cp.pairs) || 0 : 0,
    pages_pulled: cpResults.filter((x) => x?.ok).length,
    pages_failed: cpResults.filter((x) => x && !x.ok).length,
    pending: cp ? Number(cp.pending) || 0 : 0,
    locker_writes: cp ? Number(cp.locker_writes) || 0 : writes.filter((w) => w.lane === "campaign_pages").length,
    replay_locker_writes: cp?.replay ? Number(cp.replay.locker_writes) || 0 : 0,
    recompute_triggered: !!(sp && pids.size),
    stances_promoted: moved.reduce((n, m) => n + (Array.isArray(m.promoted) ? m.promoted.length : 0), 0),
    errors: errors.slice(0, 5),
  };
}

/** The kept summaries with this run's in front (newest first, capped). */
export function foldCampaignPagesRuns(prior, run, { keep = CAMPAIGN_PAGES_RUNS_KEPT } = {}) {
  const list = Array.isArray(prior) ? prior.filter((x) => x && typeof x === "object" && x.at) : [];
  return [campaignPagesRunStatus(run), ...list].slice(0, keep);
}

/** Traffic light for the newest summary: { tone: green|yellow|red, label, reasons }. */
export function campaignPagesHealth(runs, { now = new Date(), staleMs = CAMPAIGN_PAGES_STALE_MS } = {}) {
  const last = Array.isArray(runs) ? runs[0] : null;
  if (!last) return { tone: "red", label: "No run recorded", reasons: ["no raw-ingest run has recorded campaign-pages status yet"] };
  const red = [], yellow = [];
  const age = now.getTime() - new Date(last.at).getTime();
  if (!(age <= staleMs)) red.push(`last run recorded ${Math.round(age / 60_000)} min ago (runs every 5 min)`);
  if (last.result === "failed") red.push("the last run failed (no source stored)");
  if (!last.list_source) red.push("no campaign-pages list was readable this run");
  if (Array.isArray(last.errors) && last.errors.length) red.push(...last.errors);
  if (last.list_source === "deploy_file") yellow.push(`fell back to the deploy-time file${last.fallback_reason ? ` (${last.fallback_reason})` : ""}`);
  if (red.length) return { tone: "red", label: last.result === "failed" ? "Run failed" : !last.list_source ? "No list readable" : "Needs attention", reasons: [...red, ...yellow] };
  if (yellow.length) return { tone: "yellow", label: "Deploy-time fallback", reasons: yellow };
  return { tone: "green", label: last.pages_pulled ? "Pulling from Blobs" : "Idle · healthy", reasons: [] };
}
