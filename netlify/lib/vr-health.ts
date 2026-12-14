// ─────────────────────────────────────────────────────────────────────────────
// Voting Record + Executive Record — engine health checks (pure)
// ─────────────────────────────────────────────────────────────────────────────
// Two read-only checks for the scheduled jobs (vr-ingest-cron, exec-fr-cron):
//
//   1. PARITY — compareRollcall / compareExecOrder put a stored row next to the
//      same item read live from Congress.gov / the Federal Register and list
//      every field that differs. They only REPORT. Nothing here (or in the
//      runner, vr-health-run.ts) writes to a vr_* table: a mismatch can be a
//      legitimate curation (an approved vote-correction overlay, a curated
//      title, a merged identity), so a human decides.
//
//   2. FAILURE VISIBILITY — evaluateHealth reads what the jobs already leave in
//      Blobs (vr-config: ingest-state, ingest-runs/*, backfill-runs/latest, and
//      the per-job run records under health/runs/*) and returns one record per
//      problem:
//        run_failed    a run threw, a chamber errored, the vote list could not
//                      be read ("cursor kept"), or the cursor could not be saved
//        run_errors    the run finished but logged errors (warning)
//        run_missing   no run has been recorded for longer than a daily job's
//                      cadence allows (VR_HEALTH_MISSED_RUN_HOURS, default 36)
//        cursor_stale  the cursor has not moved for more than
//                      VR_HEALTH_STALE_HOURS (default 48) WHILE the source has
//                      newer items (or that could not be established). A cursor
//                      that is caught up with the newest listed item is not
//                      stale — a recess, or a week with no executive orders, is
//                      not a failure.
//
// No database, Blobs or network import here, so the tests run it directly.

import type { RawVote } from "./vr-normalize.js";

// ── Keys (all in the existing vr-config store) ───────────────────────────────
export const HEALTH_STORE = "vr-config";
export const HEALTH_FAILURES_KEY = "health/failures";       // the current check: { checkedAt, ok, failures }
export const HEALTH_FAILURE_LOG_KEY = "health/failure-log"; // each failure's onset, newest first
export const HEALTH_FAILURE_LOG_MAX = 50;
export const healthRunKey = (job: string) => `health/runs/${job}`; // last outcome of one job
export const PARITY_LATEST_KEY = "health/parity/latest";
export const PARITY_HISTORY_KEY = "health/parity/history";
export const PARITY_HISTORY_MAX = 30;
// Raw API responses for the sampled items, kept for audit (separate store so
// vr-config stays small): <runId>/rollcall/house-119-1-123.json, <runId>/exec/2025-02636-m<measureId>.json
export const PARITY_RAW_STORE = "vr-parity-raw";

export const DEFAULT_STALE_HOURS = 48;
export const DEFAULT_MISSED_RUN_HOURS = 36;
const HOUR = 3600_000;

// ── Small helpers ────────────────────────────────────────────────────────────

// Never keep a credential in a stored URL or a log line.
export function redactUrl(url: string): string {
  return String(url || "").replace(/([?&]api_key=)[^&]*/gi, "$1REDACTED");
}

const norm = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();
// Result words compare without underscores or case: stored "Agreed_to" = live "Agreed to".
// Used for the parity comparison only; nothing stored is rewritten.
const normResult = (s: unknown) => norm(String(s ?? "").replace(/_/g, " "));
const looseText = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");

function easternDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
// Two timestamps name the same day if they agree on the UTC date or the Eastern
// date: seeded rows often carry midnight UTC, live rows the actual vote time.
export function sameVoteDay(a: unknown, b: unknown): boolean {
  const da = new Date(String(a ?? "")), db = new Date(String(b ?? ""));
  if (isNaN(da.getTime()) || isNaN(db.getTime())) return false;
  return da.toISOString().slice(0, 10) === db.toISOString().slice(0, 10) || easternDate(da) === easternDate(db);
}

// Deterministic shuffle-and-take with an injectable random source.
export function pickSample<T>(items: T[], n: number, random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.max(0, n));
}

// ── Parity: roll calls ───────────────────────────────────────────────────────

export type Mismatch = { field: string; stored: unknown; live: unknown; count?: number };
export type ParityResult = {
  kind: "rollcall" | "exec";
  item: string;
  status: "match" | "mismatch" | "missing_stored" | "missing_live" | "error";
  mismatches: Mismatch[];
  rawRef?: string | null;
  note?: string;
};

export type StoredRollcall = {
  id: number;
  chamber: string;
  congress: number;
  session: number;
  rollNumber: number;
  voteDate: string;
  question: string | null;
  result: string | null;
  totals: Record<string, number> | null;
  measureNumber: string | null;
  memberVotes: Record<string, string>; // politician_id → position
};

export const rollcallItemId = (k: { chamber: string; congress: number; session: number; rollNumber?: number; roll?: number }) =>
  `${k.chamber}:${k.congress}:${k.session}:${k.rollNumber ?? k.roll}`;

const MEMBER_SAMPLE = 10;

// `live` is the RawVote the normal ingest would build from the same Congress.gov
// responses (vr-ingest.ts buildHouseRawVote), so differences in parsing cannot
// show up as mismatches — only differences in data.
export function compareRollcall(
  stored: StoredRollcall | null,
  live: RawVote | null,
  memberMap: Record<string, string>,
): Omit<ParityResult, "rawRef"> {
  const item = stored ? rollcallItemId(stored) : live ? rollcallItemId(live) : "unknown";
  if (!stored) return { kind: "rollcall", item, status: "missing_stored", mismatches: [] };
  if (!live) return { kind: "rollcall", item, status: "missing_live", mismatches: [], note: "Congress.gov returned nothing usable for this roll call" };
  const mm: Mismatch[] = [];
  if (normResult(stored.result) !== normResult(live.result)) mm.push({ field: "result", stored: stored.result, live: live.result });
  if (norm(stored.question) !== norm(live.question)) mm.push({ field: "question", stored: stored.question, live: live.question });
  if (!sameVoteDay(stored.voteDate, live.voteDate)) mm.push({ field: "voteDate", stored: stored.voteDate, live: live.voteDate });
  if (norm(stored.measureNumber) !== norm(live.measure?.number)) mm.push({ field: "measureNumber", stored: stored.measureNumber, live: live.measure?.number ?? null });

  // Totals are only meaningful when the live read carried member positions.
  const hasLiveMembers = (live.memberVotes || []).length > 0;
  if (hasLiveMembers) {
    for (const k of ["yea", "nay", "present", "notVoting"]) {
      const s = Number(stored.totals?.[k] ?? 0) || 0;
      const l = Number(live.totals?.[k] ?? 0) || 0;
      if (s !== l) mm.push({ field: `totals.${k}`, stored: s, live: l });
    }
    // Member positions, mapped exactly as the ingest maps them (bioguide → roster
    // id via the curated member map; unmapped members are never stored, so they
    // are not compared).
    const livePos = new Map<string, string>();
    for (const m of live.memberVotes) {
      const pid = m.bioguideId ? memberMap[m.bioguideId] : null;
      if (pid) livePos.set(pid, m.position);
    }
    const differs: string[] = [], missing: string[] = [], extra: string[] = [];
    for (const [pid, pos] of livePos) {
      const s = stored.memberVotes[pid];
      if (s == null) missing.push(pid);
      else if (s !== pos) differs.push(`${pid}: stored ${s}, live ${pos}`);
    }
    for (const pid of Object.keys(stored.memberVotes)) if (!livePos.has(pid)) extra.push(pid);
    if (differs.length) mm.push({ field: "memberVotes.position", stored: differs.slice(0, MEMBER_SAMPLE), live: null, count: differs.length });
    if (missing.length) mm.push({ field: "memberVotes.missingStored", stored: null, live: missing.slice(0, MEMBER_SAMPLE), count: missing.length });
    if (extra.length) mm.push({ field: "memberVotes.notInLive", stored: extra.slice(0, MEMBER_SAMPLE), live: null, count: extra.length });
  }
  return {
    kind: "rollcall", item, status: mm.length ? "mismatch" : "match", mismatches: mm,
    ...(hasLiveMembers ? {} : { note: "live read had no member positions; totals and members not compared" }),
  };
}

// ── Parity: executive orders ─────────────────────────────────────────────────

export type StoredExec = {
  id: number;
  measureType: string; // executive_order | proclamation
  number: string | null; // "Executive Order 14206"
  title: string;
  introducedAt: string | null; // signing date
  sourceUrl: string;
  externalIds: Record<string, string> | null;
};

// The register document number for a stored instrument: externalIds first, then
// the federalregister.gov URL (/documents/2025/02/12/2025-02636/… or /d/2025-02636).
export function frDocumentNumberOf(s: Pick<StoredExec, "externalIds" | "sourceUrl">): string | null {
  const id = s.externalIds?.frDocumentNumber;
  if (id && /^[\w-]+$/.test(id)) return id;
  const m = String(s.sourceUrl || "").match(/federalregister\.gov\/(?:documents\/\d{4}\/\d{2}\/\d{2}|d)\/(\d{4}-\d{4,6})/);
  return m ? m[1] : null;
}

export function compareExecOrder(stored: StoredExec | null, doc: any | null): Omit<ParityResult, "rawRef"> {
  const item = stored ? `${stored.number || stored.id}` : String(doc?.document_number || "unknown");
  if (!stored) return { kind: "exec", item, status: "missing_stored", mismatches: [] };
  if (!doc || typeof doc !== "object") return { kind: "exec", item, status: "missing_live", mismatches: [], note: "Federal Register returned nothing usable for this document" };
  const mm: Mismatch[] = [];
  const isProc = stored.measureType === "proclamation";
  const liveNum = isProc ? doc.proclamation_number ?? doc.presidential_document_number : doc.executive_order_number ?? doc.presidential_document_number;
  const liveNumber = liveNum != null && String(liveNum).trim() ? `${isProc ? "Proclamation" : "Executive Order"} ${String(liveNum).trim()}` : null;
  if (norm(stored.number) !== norm(liveNumber)) mm.push({ field: "number", stored: stored.number, live: liveNumber });
  const storedSigned = stored.introducedAt ? new Date(stored.introducedAt).toISOString().slice(0, 10) : null;
  if ((storedSigned || null) !== (doc.signing_date || null)) mm.push({ field: "signingDate", stored: storedSigned, live: doc.signing_date ?? null });
  const storedDoc = stored.externalIds?.frDocumentNumber;
  if (storedDoc && storedDoc !== String(doc.document_number ?? "")) mm.push({ field: "frDocumentNumber", stored: storedDoc, live: doc.document_number ?? null });
  const storedCite = stored.externalIds?.frCitation;
  if (storedCite && doc.citation && norm(storedCite) !== norm(doc.citation)) mm.push({ field: "frCitation", stored: storedCite, live: doc.citation });
  if (looseText(stored.title) !== looseText(doc.title)) mm.push({ field: "title", stored: stored.title, live: doc.title ?? null });
  return { kind: "exec", item, status: mm.length ? "mismatch" : "match", mismatches: mm };
}

// A one-line, human-readable form of a mismatch for the function log.
export function mismatchLine(r: ParityResult): string {
  return `vr-parity: MISMATCH ${r.kind} ${r.item} — ` + r.mismatches
    .map((m) => `${m.field}${m.count != null ? ` (${m.count})` : ""} stored=${JSON.stringify(m.stored)} live=${JSON.stringify(m.live)}`)
    .join("; ");
}

// ── Failure visibility ───────────────────────────────────────────────────────

export type FailureKind = "run_failed" | "run_errors" | "run_missing" | "cursor_stale";
export type FailureRecord = {
  id: string;            // stable across checks: job:kind[:scope]
  job: string;           // vr-ingest-cron | vr-ingest-backfill | exec-fr-cron
  kind: FailureKind;
  scope?: string;        // house | senate | a backfill target
  severity: "error" | "warning";
  message: string;
  since?: string | null; // when the condition started, when known
  firstDetectedAt: string;
  detectedAt: string;
  details?: Record<string, unknown>;
};

// What the cron wrappers write under health/runs/<job>.
export type RunRecord = {
  job: string;
  at: string;
  ok: boolean;
  error?: string | null;
  errors?: string[];
  complete?: boolean;
  cursorBefore?: unknown;
  cursorAfter?: unknown;
  lastAdvancedAt?: string | null;
  lastSuccessAt?: string | null; // newest run that finished without failing
};

export type HealthInput = {
  now: number;
  staleHours?: number;
  missedRunHours?: number;
  previous?: FailureRecord[] | null;
  vr: {
    latest: any | null;     // ingest-runs/latest
    history: any[] | null;  // ingest-runs/history (newest first)
    run: RunRecord | null;  // health/runs/vr-ingest-cron
  };
  backfill?: { enabled: boolean; latest: any | null };
  exec: {
    disabled: boolean;
    run: RunRecord | null;  // health/runs/exec-fr-cron
    cursor: { cursor?: string; ranAt?: string } | null; // exec-fr-state / cursor-v1
  };
};

const ts = (s: unknown) => { const t = new Date(String(s ?? "")).getTime(); return isNaN(t) ? null : t; };
const sameCursor = (a: any, b: any) => (a?.session ?? null) === (b?.session ?? null) && (a?.roll ?? null) === (b?.roll ?? null);
const cursorText = (c: any) => (c && c.session != null ? `${c.session}:${c.roll}` : "none");
const hours = (ms: number) => Math.round(ms / HOUR);

// When a chamber's cursor last moved, from the run history: the newest run whose
// cursorAfter differs from its cursorBefore. `oldest` is the earliest run on
// record, the lower bound when no run in the window moved it.
export function lastCursorAdvance(runs: any[], chamber: string): { at: number | null; oldest: number | null } {
  let at: number | null = null, oldest: number | null = null;
  for (const r of runs) {
    const t = ts(r?.ranAt);
    if (t == null) continue;
    if (oldest == null || t < oldest) oldest = t;
    const c = r?.chambers?.[chamber];
    if (c && !c.error && c.cursorAfter && !sameCursor(c.cursorBefore, c.cursorAfter) && (at == null || t > at)) at = t;
  }
  return { at, oldest };
}

export function evaluateHealth(input: HealthInput): FailureRecord[] {
  const now = input.now;
  const nowIso = new Date(now).toISOString();
  const staleMs = (input.staleHours ?? DEFAULT_STALE_HOURS) * HOUR;
  const missedMs = (input.missedRunHours ?? DEFAULT_MISSED_RUN_HOURS) * HOUR;
  const prev = new Map((input.previous || []).map((f) => [f.id, f]));
  const out: FailureRecord[] = [];
  const add = (f: Omit<FailureRecord, "id" | "firstDetectedAt" | "detectedAt">) => {
    const id = [f.job, f.kind, f.scope].filter(Boolean).join(":");
    if (out.some((o) => o.id === id)) return;
    out.push({ id, ...f, firstDetectedAt: prev.get(id)?.firstDetectedAt || nowIso, detectedAt: nowIso });
  };

  // ── vr-ingest-cron ──
  const VR = "vr-ingest-cron";
  const latest = input.vr.latest && typeof input.vr.latest === "object" ? input.vr.latest : null;
  const latestAt = latest ? ts(latest.finishedAt) ?? ts(latest.ranAt) : null;
  const run = input.vr.run;
  if (run && !run.ok && (latestAt == null || (ts(run.at) ?? 0) >= latestAt)) {
    add({ job: VR, kind: "run_failed", severity: "error", since: run.at, message: `The voting-record ingest run at ${run.at} threw before writing its summary: ${run.error || "unknown error"}`, details: { error: run.error || null } });
  }
  if (!latest) {
    add({ job: VR, kind: "run_missing", severity: "error", message: "No voting-record ingest run summary has been recorded (vr-config / ingest-runs/latest is empty)." });
  } else {
    if (latestAt != null && now - latestAt > missedMs) {
      add({ job: VR, kind: "run_missing", severity: "error", since: latest.ranAt, message: `The last voting-record ingest run was ${hours(now - latestAt)} h ago (${latest.ranAt}); the job runs daily.` });
    }
    if (latest.configured && latest.stateSaved === false) {
      add({ job: VR, kind: "run_failed", scope: "cursor", severity: "error", since: latest.ranAt, message: `The voting-record ingest run at ${latest.ranAt} could not save its cursor (ingest-state unreadable or unwritable); the next run will redo the same work.` });
    }
    for (const [chamber, c] of Object.entries<any>(latest.chambers || {})) {
      if (c?.error) {
        add({ job: VR, kind: "run_failed", scope: chamber, severity: "error", since: latest.ranAt, message: `The ${chamber} ingest failed at ${latest.ranAt}: ${c.error}`, details: { error: c.error } });
        continue;
      }
      const errs: string[] = Array.isArray(c?.errors) ? c.errors : [];
      if (!errs.length || c?.configured === false) continue;
      const blocking = errs.find((e) => /cursor kept/i.test(e));
      if (blocking) add({ job: VR, kind: "run_failed", scope: chamber, severity: "error", since: latest.ranAt, message: `The ${chamber} ingest at ${latest.ranAt} could not read its source and kept the cursor: ${blocking}`, details: { errors: errs.slice(0, 5) } });
      else add({ job: VR, kind: "run_errors", scope: chamber, severity: "warning", since: latest.ranAt, message: `The ${chamber} ingest at ${latest.ranAt} finished with ${errs.length} error(s); first: ${errs[0]}`, details: { errors: errs.slice(0, 5) } });
    }
    if (latest.reconcile?.error) {
      add({ job: VR, kind: "run_errors", scope: "reconcile", severity: "warning", since: latest.ranAt, message: `Reconcile failed at ${latest.ranAt}: ${latest.reconcile.error}` });
    }
    // Cursor progress (only meaningful when the ingest actually ran).
    if (latest.configured) {
      const runs = [latest, ...(Array.isArray(input.vr.history) ? input.vr.history : [])];
      for (const chamber of Object.keys(latest.chambers || {})) {
        const c = latest.chambers[chamber] || {};
        const { at, oldest } = lastCursorAdvance(runs, chamber);
        const ref = at ?? oldest;
        if (ref == null || now - ref <= staleMs) continue;
        if (c.caughtUp === true) continue; // nothing newer upstream — not a failure
        add({
          job: VR, kind: "cursor_stale", scope: chamber, severity: "error",
          since: new Date(ref).toISOString(),
          message: at != null
            ? `The ${chamber} cursor has not advanced in ${hours(now - at)} h (last moved ${new Date(at).toISOString()}, now at ${cursorText(c.cursorAfter)}) although newer roll calls are listed (newest ${cursorText(c.newestListed)}).`
            : `The ${chamber} cursor has not advanced in any recorded run since ${new Date(oldest!).toISOString()} (now at ${cursorText(c.cursorAfter)}; newest listed ${cursorText(c.newestListed)}).`,
          details: { cursor: c.cursorAfter ?? null, newestListed: c.newestListed ?? null, backlog: c.backlog ?? null, caughtUp: c.caughtUp ?? null },
        });
      }
    }
  }

  // ── vr-ingest-backfill (only when it is switched on) ──
  if (input.backfill?.enabled && input.backfill.latest) {
    const b = input.backfill.latest;
    for (const [target, r] of Object.entries<any>(b.runs || {})) {
      if (r?.error) add({ job: "vr-ingest-backfill", kind: "run_failed", scope: target, severity: "error", since: b.ranAt, message: `The backfill of ${target} failed at ${b.ranAt}: ${r.error}` });
      else if (Array.isArray(r?.errors) && r.errors.length) add({ job: "vr-ingest-backfill", kind: "run_errors", scope: target, severity: "warning", since: b.ranAt, message: `The backfill of ${target} at ${b.ranAt} finished with ${r.errors.length} error(s); first: ${r.errors[0]}` });
    }
  }

  // ── exec-fr-cron ──
  if (!input.exec.disabled) {
    const EX = "exec-fr-cron";
    const er = input.exec.run;
    const cursorAt = ts(input.exec.cursor?.ranAt);
    if (!er) {
      if (cursorAt == null || now - cursorAt > missedMs) {
        add({ job: EX, kind: "run_missing", severity: "error", since: input.exec.cursor?.ranAt ?? null, message: cursorAt == null ? "No executive-action (Federal Register) run has been recorded." : `The last recorded executive-action run was ${hours(now - cursorAt)} h ago (${input.exec.cursor!.ranAt}); the job runs daily.` });
      }
    } else {
      const at = ts(er.at);
      if (at != null && now - at > missedMs) {
        add({ job: EX, kind: "run_missing", severity: "error", since: er.at, message: `The last executive-action run was ${hours(now - at)} h ago (${er.at}); the job runs daily.` });
      }
      const errs = er.errors || [];
      if (!er.ok) add({ job: EX, kind: "run_failed", severity: "error", since: er.at, message: `The executive-action run at ${er.at} threw: ${er.error || "unknown error"}` });
      else if (errs.length && er.complete === false) add({ job: EX, kind: "run_failed", severity: "error", since: er.at, message: `The executive-action run at ${er.at} did not finish reading the register: ${errs[0]}`, details: { errors: errs.slice(0, 5) } });
      else if (errs.length) add({ job: EX, kind: "run_errors", severity: "warning", since: er.at, message: `The executive-action run at ${er.at} finished with ${errs.length} error(s); first: ${errs[0]}`, details: { errors: errs.slice(0, 5) } });
      // Stale: cursor unchanged past the threshold while the last pull did not
      // reach the end of the register (complete=true means nothing newer exists).
      const adv = ts(er.lastAdvancedAt);
      if (adv != null && now - adv > staleMs && er.complete !== true) {
        add({ job: EX, kind: "cursor_stale", severity: "error", since: er.lastAdvancedAt!, message: `The Federal Register cursor has not advanced in ${hours(now - adv)} h (still ${String(er.cursorAfter ?? "none")}) and the last pull did not reach the end of the register.`, details: { cursor: er.cursorAfter ?? null, complete: er.complete ?? null } });
      }
    }
  }
  return out;
}

// A run record for the next check. lastAdvancedAt carries forward until the
// cursor actually moves.
export function nextRunRecord(prev: RunRecord | null, r: Omit<RunRecord, "lastAdvancedAt">): RunRecord {
  const moved = r.cursorAfter != null && JSON.stringify(r.cursorAfter) !== JSON.stringify(r.cursorBefore ?? null);
  // A run that threw reports no cursor; keep the last known one.
  const cursorAfter = r.cursorAfter !== undefined ? r.cursorAfter : prev?.cursorAfter;
  // complete=false means this run did not reach the end of the register. That is
  // a failure when there were errors, but a planned budget stop (catch-up spread
  // across several daily runs) is a successful run — lastSuccessAt should move so
  // the admin page does not show "did not succeed" while the cursor is advancing.
  const succeeded = r.ok && (r.complete !== false || !(r.errors && r.errors.length));
  return {
    ...r, ...(cursorAfter !== undefined ? { cursorAfter } : {}),
    lastAdvancedAt: moved ? r.at : prev?.lastAdvancedAt ?? r.at,
    lastSuccessAt: succeeded ? r.at : prev?.lastSuccessAt ?? null,
  };
}

// A voting-record run summary (ingest-runs/*) that succeeded: the ingest ran, no
// chamber threw or kept its cursor because the source was unreadable, and the
// cursor was saved. Per-roll-call warnings do not make a run unsuccessful.
export function isSuccessfulVrRun(r: any): boolean {
  if (!r || typeof r !== "object" || !r.configured || r.stateSaved === false) return false;
  for (const c of Object.values<any>(r.chambers || {})) {
    if (c?.error) return false;
    if (Array.isArray(c?.errors) && c.errors.some((e: string) => /cursor kept/i.test(e))) return false;
  }
  return true;
}

// Last successful run time per job, from what the jobs already store.
export function lastSuccessfulRuns(input: {
  vrLatest: any | null; vrHistory: any[] | null; vrRun: RunRecord | null;
  execRun: RunRecord | null; execCursor: { cursor?: string; ranAt?: string } | null;
}) {
  const runs = [input.vrLatest, ...(Array.isArray(input.vrHistory) ? input.vrHistory : [])].filter(Boolean);
  const vrOk = runs.filter(isSuccessfulVrRun).map((r) => r.finishedAt || r.ranAt).filter(Boolean).sort().pop() || null;
  const vrLast = input.vrLatest ? input.vrLatest.finishedAt || input.vrLatest.ranAt || null : null;
  // exec-fr-cron saves its cursor (with ranAt) only after a pull, so that is the
  // fallback for runs recorded before the health run record existed.
  const execOk = input.execRun?.lastSuccessAt || input.execCursor?.ranAt || null;
  return {
    "vr-ingest-cron": { lastSuccessAt: vrOk, lastRunAt: vrLast && input.vrRun?.at && input.vrRun.at > vrLast ? input.vrRun.at : vrLast || input.vrRun?.at || null },
    "exec-fr-cron": { lastSuccessAt: execOk, lastRunAt: input.execRun?.at || input.execCursor?.ranAt || null, cursor: input.execCursor?.cursor ?? (input.execRun?.cursorAfter as string | undefined) ?? null },
  };
}


/**
 * Failure onsets with a "resolved" mark: an onset whose job has had a successful
 * run AFTER the onset was detected, and that is not still failing now, is shown as
 * resolved (with when) instead of as a live problem. Display only: the stored
 * failure log is not rewritten.
 */
export function markResolvedOnsets(log: any[] | null | undefined, runs: Record<string, { lastSuccessAt?: string | null }> | null | undefined, activeIds: string[] = []) {
  const active = new Set(activeIds);
  return (Array.isArray(log) ? log : []).map((f) => {
    const ok = runs && f && runs[f.job] ? Date.parse(runs[f.job].lastSuccessAt || "") : NaN;
    const at = Date.parse((f && (f.detectedAt || f.firstDetectedAt)) || "");
    if (f && Number.isFinite(ok) && Number.isFinite(at) && ok > at && !active.has(f.id)) return { ...f, resolved: true, resolvedAt: runs![f.job].lastSuccessAt };
    return f;
  });
}
