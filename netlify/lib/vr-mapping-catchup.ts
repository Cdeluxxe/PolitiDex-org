// ─────────────────────────────────────────────────────────────────────────────
// vr-mapping-catchup — re-offer unmapped House and Senate bills to the suggester
// ─────────────────────────────────────────────────────────────────────────────
// Why this exists. The daily ingest (vr-ingest.ts) suggests issue keys only for
// measures it CREATED in that run, and a measure first seen through a roll call
// is usually created with a placeholder title ("H.R. 4758", "Roll call 310"):
// the roll-call feed carries no bill title. The suggester reads nothing in a bare
// citation, so it proposes nothing, and the bill is never offered again. Meanwhile
// vote-actions-cron has already stored the bill's real Congress.gov title and
// summary in pdx_action_bills. This pass joins the two.
//
// EACH RUN (netlify/functions/vr-mapping-catchup-cron.mts):
//   1. FIND up to CATCHUP_LIMIT (25) House + Senate bills/resolutions of the
//      current Congress that have NO vr_measure_issues row at all (curated,
//      reviewed, proposed or rejected), newest vote first. A bill already tried
//      with exactly the same title/summary/source text (the ledger) is skipped,
//      so a bill the suggester can find no topic in does not block the queue —
//      it comes back by itself the moment its text changes.
//   2. FILL a placeholder title from the bill's pdx_action_bills row (same
//      Congress + canonical number), only when that title is itself real. The
//      update is guarded on the title still being the placeholder it read, so a
//      curated identity or a concurrent ingest always wins. Summary and short
//      title are filled only when empty. Nothing else on the measure is touched.
//   3. SUGGEST through the existing proposer (proposeForMeasures): it re-checks
//      that the measure has no mapping row, validates every key against
//      db/issue-keys.json and inserts ON CONFLICT DO NOTHING — so a curated or
//      reviewed mapping is never overwritten. At or above the shared cutoff
//      (vr-auto-approve.ts, default 70) a key is auto-approved; below it, it waits
//      in the review queue for a person.
//   4. FLAG every bill whose title is still a placeholder with no real title
//      stored by vote-actions yet: `placeholderPending` in the run summary. These
//      are re-checked on every run, and picked up as soon as vote-actions stores
//      a title.
//
// Pure: no database, no Blobs, no env. The drizzle repo is vr-mapping-catchup-db.ts.
import { createHash } from "node:crypto";

export const CATCHUP_VERSION = "vr-catchup-v1";
export const CATCHUP_LIMIT = 25;
export const CATCHUP_CHAMBERS = ["house", "senate"] as const;
// Bills and resolutions. Amendments inherit their parent bill's subject;
// nominations and litigation are not read by the pattern proposer at all.
export const CATCHUP_MEASURE_TYPES = ["bill", "resolution"] as const;
export const PENDING_REPORT_MAX = 25;
export const LEDGER_MAX = 5000;

const str = (v: unknown) => String(v ?? "").trim();
const alnum = (v: unknown) => str(v).toLowerCase().replace(/[^a-z0-9]/g, "");

// A title that names a roll call or a citation rather than the bill. Mirrors
// vr-ingest.ts isProvisionalTitle (empty, "Roll call N", the bare number) and
// also catches the same citation written differently ("H.R.4758" for
// "H.R. 4758") and a vote question standing in for a title ("On Passage").
// The SQL in vr-mapping-catchup-db.ts carries the same rules (PLACEHOLDER_SQL).
export const VOTE_QUESTION_TITLE = /^on\s+(?:the\s+)?(?:passage|motion|agreeing|concurring|cloture|ordering|suspending|joint resolution|resolution|bill|amendment|conference report|veto override)\b/i;
export function isPlaceholderTitle(title: string | null | undefined, number: string | null | undefined): boolean {
  const t = str(title);
  if (!t) return true;
  if (/^roll call \d+$/i.test(t)) return true;
  const n = alnum(number);
  if (n && alnum(t) === n) return true;
  return VOTE_QUESTION_TITLE.test(t);
}

// The ledger signature: what the suggester would read. Computed the same way in
// SQL (md5 of the four fields joined by chr(1)) so the candidate query can skip
// ledgered rows itself.
export function textSignature(r: { title?: string | null; shortTitle?: string | null; summary?: string | null; sourceTitle?: string | null }): string {
  const sep = String.fromCharCode(1);
  return createHash("md5")
    .update([r.title ?? "", r.shortTitle ?? "", r.summary ?? "", r.sourceTitle ?? ""].join(sep), "utf8")
    .digest("hex");
}

export type CatchupSource = {
  billKey: string;
  title: string | null;
  shortTitle: string | null;
  summary: string | null;
  metaSource: string | null;
};
export type CatchupRow = {
  id: number;
  congress: number;
  chamber: string;
  number: string | null;
  measureType: string;
  title: string | null;
  shortTitle: string | null;
  summary: string | null;
  externalIds: Record<string, unknown> | null;
  source: CatchupSource | null;
};
export type TitlePatch = {
  title: string;
  shortTitle?: string;
  summary?: string;
  externalIds: Record<string, unknown>;
  updatedAt: Date;
};
export type CatchupProposeResult = {
  proposalsWritten: number;
  autoApproved: number;
  queuedForReview: number;
  measuresProposed: number[];
  rejectedKeys: string[];
  affectedMembers: string[];
  errors: string[];
};

export interface CatchupRepo {
  // Unmapped House/Senate measures of `congress`, newest vote first, excluding
  // ledgered (id, signature) pairs and rows whose only titles are placeholders.
  candidates(o: { congress: number; limit: number; ledger: Record<string, string> }): Promise<CatchupRow[]>;
  // Unmapped measures whose title AND stored source title are both placeholders.
  pendingPlaceholders(o: { congress: number; limit: number }): Promise<{ total: number; rows: CatchupRow[] }>;
  // Guarded: only while vr_measures.title is still `expectTitle`. True when written.
  fillTitle(id: number, expectTitle: string | null, patch: TitlePatch): Promise<boolean>;
  propose(ids: number[], o: { autoApprove: boolean }): Promise<CatchupProposeResult>;
}

// What a placeholder measure should take from its vote-actions row, or null.
export function titlePatchFor(row: CatchupRow, now: Date = new Date()): TitlePatch | null {
  if (!isPlaceholderTitle(row.title, row.number)) return null;
  const src = row.source;
  if (!src || isPlaceholderTitle(src.title, row.number)) return null;
  const patch: TitlePatch = { title: str(src.title), externalIds: { ...(row.externalIds || {}) }, updatedAt: now };
  if (!str(row.shortTitle) && str(src.shortTitle) && !isPlaceholderTitle(src.shortTitle, row.number)) patch.shortTitle = str(src.shortTitle);
  if (!str(row.summary) && str(src.summary)) patch.summary = str(src.summary);
  // Provenance: add, never replace.
  const prov: Record<string, unknown> = { titleSource: "pdx_action_bills", titleSourceBillKey: src.billKey, titleSourceMeta: src.metaSource || null };
  for (const [k, v] of Object.entries(prov)) if (!(k in patch.externalIds)) patch.externalIds[k] = v;
  return patch;
}

export type CatchupState = { ledger: Record<string, string> };
export type CatchupReport = {
  version: string;
  congress: number;
  considered: number;
  titlesFilled: Array<{ id: number; number: string | null; chamber: string; from: string | null; to: string }>;
  suggested: number[]; // measure ids handed to the proposer
  proposalsWritten: number;
  autoApproved: number;
  queuedForReview: number;
  measuresProposed: number[];
  noTopicFound: number[]; // had a real title, proposer wrote nothing — ledgered
  rejectedKeys: string[];
  placeholderPending: { total: number; sample: Array<{ id: number; number: string | null; chamber: string; title: string | null }> };
  affectedMembers: string[];
  stoppedEarly: boolean;
  errors: string[];
};

export async function runCatchup(
  repo: CatchupRepo,
  opts: { congress: number; state: CatchupState; autoApprove: boolean; limit?: number; deadline?: number | null; now?: () => number }
): Promise<{ report: CatchupReport; state: CatchupState }> {
  const now = opts.now || Date.now;
  const limit = Math.max(1, Math.min(100, Math.floor(Number(opts.limit ?? CATCHUP_LIMIT)) || CATCHUP_LIMIT));
  const ledger: Record<string, string> = { ...(opts.state?.ledger || {}) };
  const report: CatchupReport = {
    version: CATCHUP_VERSION, congress: opts.congress, considered: 0, titlesFilled: [], suggested: [],
    proposalsWritten: 0, autoApproved: 0, queuedForReview: 0, measuresProposed: [], noTopicFound: [], rejectedKeys: [],
    placeholderPending: { total: 0, sample: [] }, affectedMembers: [], stoppedEarly: false, errors: [],
  };
  const expired = () => opts.deadline != null && now() >= opts.deadline;

  const rows = await repo.candidates({ congress: opts.congress, limit, ledger });
  const ready: CatchupRow[] = [];
  const sigOf = new Map<number, string>();
  const pendingHere: CatchupRow[] = [];

  for (const row of rows.slice(0, limit)) {
    if (expired()) { report.stoppedEarly = true; break; }
    report.considered++;
    let title = row.title, shortTitle = row.shortTitle, summary = row.summary;
    if (isPlaceholderTitle(row.title, row.number)) {
      const patch = titlePatchFor(row, new Date(now()));
      if (!patch) { pendingHere.push(row); continue; }
      try {
        const wrote = await repo.fillTitle(row.id, row.title, patch);
        if (!wrote) continue; // the title moved under us — next run reads the new one
        report.titlesFilled.push({ id: row.id, number: row.number, chamber: row.chamber, from: row.title, to: patch.title });
        title = patch.title;
        if (patch.shortTitle) shortTitle = patch.shortTitle;
        if (patch.summary) summary = patch.summary;
      } catch (e: any) {
        report.errors.push(`fill title ${row.id}: ${e?.message || String(e)}`);
        continue;
      }
    }
    ready.push(row);
    sigOf.set(row.id, textSignature({ title, shortTitle, summary, sourceTitle: row.source?.title ?? "" }));
  }

  if (ready.length && !expired()) {
    const ids = ready.map((r) => r.id);
    report.suggested = ids;
    try {
      const p = await repo.propose(ids, { autoApprove: opts.autoApprove });
      report.proposalsWritten = p.proposalsWritten;
      report.autoApproved = p.autoApproved;
      report.queuedForReview = p.queuedForReview;
      report.measuresProposed = p.measuresProposed;
      report.rejectedKeys = p.rejectedKeys;
      report.affectedMembers = p.affectedMembers;
      report.errors.push(...p.errors);
      const proposed = new Set(p.measuresProposed);
      const failed = new Set(p.errors.map((e) => Number((/^propose (\d+):/.exec(e) || [])[1])).filter(Boolean));
      for (const id of ids) {
        if (proposed.has(id) || failed.has(id)) continue;
        report.noTopicFound.push(id);
        delete ledger[String(id)]; // re-insert so the newest entries sit last (pruning order)
        ledger[String(id)] = sigOf.get(id)!;
      }
    } catch (e: any) {
      report.errors.push(`propose: ${e?.message || String(e)}`);
    }
  } else if (ready.length) {
    report.stoppedEarly = true;
  }

  // Bills still waiting on a title: the full count and a sample, for the summary.
  try {
    const pend = await repo.pendingPlaceholders({ congress: opts.congress, limit: PENDING_REPORT_MAX });
    const seen = new Set(pend.rows.map((r) => r.id));
    const extra = pendingHere.filter((r) => !seen.has(r.id));
    report.placeholderPending = {
      total: pend.total + extra.length,
      sample: [...pend.rows, ...extra].slice(0, PENDING_REPORT_MAX).map((r) => ({ id: r.id, number: r.number, chamber: r.chamber, title: r.title })),
    };
  } catch (e: any) {
    report.errors.push(`pending placeholders: ${e?.message || String(e)}`);
    report.placeholderPending = { total: pendingHere.length, sample: pendingHere.slice(0, PENDING_REPORT_MAX).map((r) => ({ id: r.id, number: r.number, chamber: r.chamber, title: r.title })) };
  }

  const keys = Object.keys(ledger);
  if (keys.length > LEDGER_MAX) for (const k of keys.slice(0, keys.length - LEDGER_MAX)) delete ledger[k];
  return { report, state: { ledger } };
}
