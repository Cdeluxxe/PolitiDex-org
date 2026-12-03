// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — ingest engine (shared library) · Phase 7
// ─────────────────────────────────────────────────────────────────────────────
// Pulls roll-call votes from Congress.gov into the vr_* tables at scale and
// refreshes the affected members' offline packs. It is deliberately SEPARATE from
// the read path (netlify/functions/voting-record.mts): the UI ships against the
// curated seed and simply keeps working; this pipeline layers more FACTUAL records
// on top over time.
//
// SAFE BY DEFAULT (mirrors pdx-digest-cron's email posture): with no
// CONGRESS_GOV_API_KEY set, the fetcher is a clean no-op — it logs "unconfigured"
// and ingests nothing, so the deploy stays green and no secret is ever hard-coded.
//
// WHAT IT INGESTS (objective, verifiable facts only):
//   • measures   — the bill / amendment a vote is on
//   • actions    — the legislative-action timeline (vr_measure_actions): milestone
//                  steps (introduced → passed a chamber → enacted/vetoed/…), each
//                  dated and citable. Additive + idempotent; never clobbers a curated
//                  seed timeline. On for live runs, off for fixture-fed unit tests.
//   • rollcalls  — the recorded vote event (idempotent by chamber+congress+session+number)
//   • memberVotes— how each member voted, ONLY when the member id resolves via the
//                  curated bioguide→roster map (see loadMemberMap). Unmapped members
//                  are skipped and counted, never guessed — mis-attribution is worse
//                  than a gap.
// WHAT IT DOES NOT INVENT: issue mappings + supportMeaning are editorial judgments
// that drive the stance-vs-record verdict, so they stay a CURATION step (the seed).
// After each run, measures the run touched that have NO mapping row at all get
// automatic PROPOSALS (netlify/lib/vr-issue-proposals.ts): low weight, rationale
// "auto — review", review_status 'proposed', each with a 0..100 confidence. Those
// at or above the shared cutoff (default 70, VR_AUTO_APPROVE_MIN_CONFIDENCE) are
// auto-approved (reviewed_by 'auto', rationale "auto-approved …") unless
// VR_AUTO_APPROVE=0; everything below waits in the manual queue. Proposals never overwrite a curated
// or reviewed mapping and are skipped by every public read until a reviewer
// promotes them (POST /api/vr-ingest/proposals/:id/review), so the read path is
// never polluted with an unreviewed verdict signal.
//
// WHO DECIDES HOW A MEMBER VOTED: pdx_vote_actions (the vote-actions cron), not
// this file. Every RawVote this ingest is about to load has its member positions
// replaced with vote-actions' rows for the same roll call when it holds them
// (netlify/lib/vr-vote-source.ts); a roll call it does not hold yet keeps the
// positions it was read with. reconcileMemberVotes() (vr-vote-source-db.ts,
// run by vr-ingest-cron) brings rows stored before that rule into line. The
// editorial half (measures, mappings, packs) is still decided here.

import { and, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import { getStore } from "@netlify/blobs";
import { db } from "../../db/index.js";
import {
  vrMeasureActions,
  vrMeasureIssues,
  vrMeasureProvisions,
  vrMeasures,
  vrMemberVotes,
  vrRollcalls,
} from "../../db/schema.js";
import memberMapSeed from "../../db/vr-member-map.json" with { type: "json" };
import issueSeedData from "../../db/vr-issue-seed.json" with { type: "json" };
import measureIdentityData from "../../db/vr-measure-identity.json" with { type: "json" };
import { writeMemberPack, resetMappingVersionMemo } from "./vr-pack.js";
import { proposeIssuesForMeasures } from "./vr-issue-proposals-db.js";
import { autoApproveEnabled } from "./vr-auto-approve.js";
import { fetchSenateRollcalls } from "./vr-senate-source.js";
import { readHouseMembers } from "./vr-house-members-source.js";
import { applyClerkLegis, clerkYearOf, enrichHouseVoteFromClerk, fetchClerkRoll } from "./vr-clerk-legis.js";
import { RAW_VOTES_STORE_NAME, type RawStore } from "./vote-actions-core.js";
import { overlayFromVoteActions, senateRollcallsFromVoteActions } from "./vr-vote-source-db.js";
import {
  advanceState,
  budget,
  cmpRoll,
  fetchWithTimeout,
  planBatch,
  rollId,
  rollKeyOf,
  type BatchOutcome,
  type ChamberState,
  type RetryEntry,
  type RollKey,
} from "./vr-ingest-cursor.js";
import {
  ISSUE_KEYS,
  canonicalMeasureNumber,
  canonicalizePidMap,
  crossoverFlags,
  normalizeCongressActions,
  normalizeCongressVote,
  normalizePosition,
  originatingChamber,
  splitMeasureNumber,
  type RawAction,
  type RawMemberVote,
  type RawVote,
} from "./vr-normalize.js";

// Re-export the pure helpers/types so existing importers of this module keep working.
export {
  ISSUE_KEYS,
  canonicalMeasureNumber,
  canonicalPid,
  normalizeCongressVote,
  originatingChamber,
} from "./vr-normalize.js";
export type { RawMemberVote, RawVote } from "./vr-normalize.js";

// Committed fallback for the bioguide→roster map. The Blobs override (vr-config /
// member-map) wins when present, but shipping the map in the repo means the ingest
// attributes votes correctly out of the box — no manual Blobs write required to go
// live. Regenerate with scripts/vr-gen-member-map.mjs; push to Blobs (optional
// override) with scripts/vr-load-member-map.mjs.
const SEED_MEMBER_MAP: Record<string, string> =
  (memberMapSeed as { map?: Record<string, string> }).map || {};

const CONGRESS_API_BASE = "https://api.congress.gov/v3";
const MEMBER_MAP_STORE = "vr-config";
const MEMBER_MAP_KEY = "member-map"; // { [bioguideId]: rosterSlug }

// ── Types ────────────────────────────────────────────────────────────────────
export type IngestReport = {
  configured: boolean;
  fetched: number;
  measuresUpserted: number;
  rollcallsUpserted: number;
  memberVotesUpserted: number;
  membersUnmapped: number;
  issuesSuggested: number;
  // Automatic mapping proposals (review_status 'proposed') written this run, the
  // measures that received them, and pattern keys the issue-keys guard rejected.
  issuesProposed: number;
  // Of those: auto-approved at or above the confidence cutoff, and left for review.
  issuesAutoApproved: number;
  issuesQueuedForReview: number;
  measuresProposed: number[];
  proposalKeysRejected: string[];
  actionsUpserted: number;
  curatedTitlesResolved: number;
  curatedMeasuresMatched: number;
  curatedIssuesUpserted: number;
  packsWritten: number;
  skipped: number;
  errors: string[];
  // Of the upserts above, how many actually changed a stored row (insert or a
  // real difference). updatedAt only moves for these.
  measuresChanged?: number;
  rollcallsChanged?: number;
  memberVotesChanged?: number;
  // Packs not rewritten because the time budget ran out. Safe: the read path
  // rebuilds a missing pack under the current mapping version on demand.
  packsDeferred?: number;
  // The run stopped at its time budget before finishing the batch.
  stoppedEarly?: boolean;
  // Per-roll-call outcome ("session:roll"), for the incremental cursor.
  rollsDone?: string[];
  rollsFailed?: Array<{ id: string; error: string }>;
  // Insert-only (backfill) runs: rows that did not exist and were created. Existing
  // rows are never updated in that mode.
  measuresInserted?: number;
  rollcallsInserted?: number;
  memberVotesInserted?: number;
};

// Every Congress.gov request gets a hard timeout, so one hung call cannot hold the
// run until the platform kills it (a killed run saves no progress).
const FETCH_TIMEOUT_MS = Math.max(1000, Number(process.env.VR_INGEST_FETCH_TIMEOUT_MS) || 8000);
const timedFetch = (ms = FETCH_TIMEOUT_MS) => fetchWithTimeout((...a: Parameters<typeof fetch>) => fetch(...a), ms);

// ── Congress.gov fetcher (key-gated, no-op + defensive) ──────────────────────
// Returns [] (and logs) when unconfigured or on any error, so a flaky upstream or
// a missing key never breaks the caller. Parsing is intentionally defensive: the
// engine below is source-agnostic and can be fed by any fetcher producing RawVote[].
//
// The live Congress.gov `{chamber}-vote/{congress}` endpoint returns vote SUMMARIES
// only — no chamber field and no per-member positions. Those positions live in a
// separate `/{congress}/{session}/{rollNumber}/members` sub-resource, so this is a
// TWO-STEP fetch: list the roll calls, then pull each one's members, tally the totals
// from them, and hand the enriched object (with an explicit chamber) to the normalizer.
function tallyMemberPositions(members: any[]): Record<string, number> {
  const t: Record<string, number> = { yea: 0, nay: 0, present: 0, notVoting: 0 };
  for (const m of members || []) {
    const p = normalizePosition(m.voteCast || m.votePosition || m.position || m.vote);
    if (p === "yea") t.yea++;
    else if (p === "nay") t.nay++;
    else if (p === "present") t.present++;
    else if (p === "not_voting") t.notVoting++;
  }
  return t;
}
// The list endpoint is NOT sorted by date — offset 0 of house-vote/119 returns rolls
// 240, 306, 241, 116, 122… in an order the API does not document. So `limit: 20` means
// "20 arbitrary roll calls", NOT "the 20 most recent", and re-running it re-fetches the
// same arbitrary slice forever. `offset` pages past it; `recent: true` fixes the ordering
// properly by walking the (cheap, summary-only) list pages, sorting by vote date, and
// keeping the newest `limit` — the expensive per-roll `/members` call is then made ONLY
// for the selected roll calls, so "newest 20" costs the same member fetches as before.
const LIST_PAGE = 250; // the API's max page size, and its own documented ceiling

function voteDateOf(row: any): string {
  return String(row?.startDate || row?.date || row?.voteDate || row?.updateDate || "");
}

async function fetchVoteListPage(
  chamber: string,
  congress: number,
  apiKey: string,
  limit: number,
  offset: number,
  fetchImpl: typeof fetch = timedFetch()
): Promise<{ rows: any[]; count: number; ok: boolean }> {
  const url =
    `${CONGRESS_API_BASE}/${chamber}-vote/${congress}` +
    `?format=json&limit=${limit}&offset=${offset}&api_key=${encodeURIComponent(apiKey)}`;
  const res = await fetchImpl(url, { headers: { accept: "application/json" } });
  if (!res.ok) {
    console.warn(`vr-ingest: Congress.gov ${res.status} for ${chamber}/${congress} @${offset}`);
    return { rows: [], count: 0, ok: false };
  }
  const data: any = await res.json();
  const rows: any[] =
    data?.[`${chamber}RollCallVotes`] ||
    data?.houseRollCallVotes ||
    data?.senateRollCallVotes ||
    data?.votes ||
    [];
  return { rows, count: Number(data?.pagination?.count ?? rows.length), ok: true };
}

// Every summary row of a chamber's vote list (cheap: one request per 250 roll
// calls, no member sub-fetches). Stops at the budget; `complete` says whether the
// whole list was read. A partial list is still safe for the cursor — it only
// means this run sees fewer of the newest roll calls, never a wrong one.
export async function listAllRollcalls(opts: {
  chamber: string; congress: number; apiKey: string; fetchImpl?: typeof fetch;
  expired?: () => boolean; maxRows?: number;
}): Promise<{ rows: any[]; complete: boolean; error: string | null }> {
  const all: any[] = [];
  let seen = 0;
  let total = Infinity;
  const max = opts.maxRows ?? 5000;
  try {
    while (seen < total && all.length < max) {
      if (opts.expired?.()) return { rows: all, complete: false, error: "time budget reached while listing" };
      const page = await fetchVoteListPage(opts.chamber, opts.congress, opts.apiKey, LIST_PAGE, seen, opts.fetchImpl);
      if (!page.ok) return { rows: all, complete: false, error: `vote list request failed at offset ${seen}` };
      if (!page.rows.length) break;
      all.push(...page.rows);
      seen += page.rows.length;
      total = page.count || seen;
    }
    return { rows: all, complete: true, error: null };
  } catch (e: any) {
    return { rows: all, complete: false, error: `vote list: ${e?.name === "TimeoutError" ? "timed out" : e?.message || String(e)}` };
  }
}

// One list row + its members read → a RawVote (null when it cannot be normalized).
export function buildHouseRawVote(row: any, container: Record<string, any> | null, chamber: string): RawVote | null {
  const c = container || {};
  const members: any[] = Array.isArray(c?.results) ? c.results : [];
  const { results: _drop, ...rest } = c as Record<string, any>;
  // The members sub-resource ALSO returns per-vote metadata the list endpoint omits
  // entirely — voteQuestion, amendmentNumber/amendmentType. `meta` is spread AFTER
  // `row` so the richer sub-resource fields win, but only where present.
  const meta = container ? rest || {} : {};
  return normalizeCongressVote({ ...row, ...meta, members, voteTotals: tallyMemberPositions(members) }, chamber);
}

export async function fetchRollcallsFromCongress(opts: {
  congress: number;
  chamber: string;
  limit?: number;
  offset?: number;
  recent?: boolean;
  // Blobs "raw-ingest-votes" (written by the vote-actions cron). A roll call whose
  // member votes are stored there is read from it instead of Congress.gov.
  rawStore?: RawStore | null;
}): Promise<RawVote[]> {
  const apiKey = process.env.CONGRESS_GOV_API_KEY;
  if (!apiKey) {
    console.log("vr-ingest: CONGRESS_GOV_API_KEY not set — ingest is a no-op.");
    return [];
  }
  const chamber = opts.chamber === "senate" ? "senate" : "house";
  const limit = Math.min(Math.max(opts.limit || 20, 1), 250);
  const offset = Math.max(Number(opts.offset) || 0, 0);
  const fetchImpl = timedFetch();
  try {
    let rows: any[];
    if (opts.recent) {
      // Walk every summary page, then take the newest `limit` after `offset`. This
      // is the only way to get a date-ordered window out of an endpoint that returns
      // no documented order.
      const all = (await listAllRollcalls({ chamber, congress: opts.congress, apiKey, fetchImpl })).rows;
      all.sort((a, b) => voteDateOf(b).localeCompare(voteDateOf(a)));
      rows = all.slice(offset, offset + limit);
    } else {
      rows = (await fetchVoteListPage(chamber, opts.congress, apiKey, limit, offset, fetchImpl)).rows;
    }

    const out: RawVote[] = [];
    const sources = { raw_store: 0, congress_gov: 0, none: 0 };
    for (const row of rows) {
      const session = Number(row.sessionNumber ?? row.session ?? 1);
      const num = Number(row.rollCallNumber ?? row.rollNumber ?? row.number);
      // Pull the per-member positions (sequentially, so a bulk run doesn't hammer the
      // API). A failed sub-fetch degrades to no member votes rather than dropping the
      // roll call — the measure + roll call are still worth recording.
      let container: Record<string, any> | null = null;
      if (Number.isFinite(session) && Number.isFinite(num)) {
        // Raw store first (the vote-actions cron's unmodified copy of this exact
        // response), Congress.gov only when none is stored. See vr-house-members-source.ts.
        const read = await readHouseMembers({ store: opts.rawStore, fetch: fetchImpl, apiKey, chamber, congress: opts.congress, session, roll: num });
        sources[read.source]++;
        container = read.container;
      }
      let normalized = buildHouseRawVote(row, container, chamber);
      // Congress.gov attaches a roll call's bill some time after it lists the vote;
      // when it has not, the House Clerk's own roll-call XML names it (vr-clerk-legis.ts).
      if (normalized && chamber === "house") normalized = await enrichHouseVoteFromClerk(normalized, fetchImpl, clerkYearOf);
      if (normalized) out.push(normalized);
    }
    console.log(`vr-ingest: ${chamber} member votes — ${sources.raw_store} from ${RAW_VOTES_STORE_NAME}, ${sources.congress_gov} from Congress.gov, ${sources.none} unavailable`);
    return out;
  } catch (e: any) {
    console.warn("vr-ingest: fetch failed —", e?.message || String(e));
    return [];
  }
}

// ── Legislative actions fetcher (the "how it moved" timeline) ────────────────
// Pulls a measure's action history from Congress.gov and reduces it to milestone
// rows for vr_measure_actions. Key-gated + defensive: returns [] (never throws) when
// unconfigured, on a non-bill number (nominations have no bill-actions endpoint), or
// on any upstream error, so a flaky call never breaks an ingest run.
export async function fetchMeasureActions(m: {
  measureType: string;
  congress: number;
  number: string | null;
}): Promise<RawAction[]> {
  const apiKey = process.env.CONGRESS_GOV_API_KEY;
  if (!apiKey) return [];
  const parts = splitMeasureNumber(m.number);
  if (!parts) return []; // e.g. a nomination label — no bill-actions endpoint
  const billPage = `https://www.congress.gov/bill/${m.congress}th-congress/${
    { hr: "house-bill", s: "senate-bill", hres: "house-resolution", sres: "senate-resolution",
      hjres: "house-joint-resolution", sjres: "senate-joint-resolution",
      hconres: "house-concurrent-resolution", sconres: "senate-concurrent-resolution" }[parts.billType] ||
    "house-bill"
  }/${parts.num}/all-actions`;
  const url =
    `${CONGRESS_API_BASE}/bill/${m.congress}/${parts.billType}/${parts.num}/actions` +
    `?format=json&limit=250&api_key=${encodeURIComponent(apiKey)}`;
  try {
    const res = await timedFetch()(url, { headers: { accept: "application/json" } });
    if (!res.ok) return [];
    const data: any = await res.json();
    return normalizeCongressActions(data?.actions || [], { fallbackSourceUrl: billPage });
  } catch (e: any) {
    console.warn("vr-ingest: actions fetch failed —", e?.message || String(e));
    return [];
  }
}

// Idempotent upsert of a measure's action timeline. vr_measure_actions has no natural
// unique index (a measure can legitimately have two same-stage rows historically), so
// idempotency is a per-(measure, stage, date) existence check: a stage already present
// with the same date is left untouched. Additive — never deletes an existing row (so
// curated seed timelines are never clobbered by a later live pull).
export async function upsertMeasureActions(measureId: number, actions: RawAction[]): Promise<number> {
  let written = 0;
  for (const a of actions) {
    if (!a.sourceUrl) continue;
    const dateVal = a.actionDate ? new Date(a.actionDate) : null;
    const existing = await db
      .select({ id: vrMeasureActions.id })
      .from(vrMeasureActions)
      .where(
        and(
          eq(vrMeasureActions.measureId, measureId),
          eq(vrMeasureActions.stage, a.stage),
          dateVal ? eq(vrMeasureActions.actionDate, dateVal) : sql`${vrMeasureActions.actionDate} IS NULL`
        )
      )
      .limit(1);
    if (existing.length) continue;
    await db.insert(vrMeasureActions).values({
      measureId,
      stage: a.stage,
      chamber: a.chamber,
      actionDate: dateVal,
      text: a.text || "",
      sourceUrl: a.sourceUrl,
      sourceLabel: a.sourceLabel || "Congress.gov",
      sortOrder: ({
        introduced: 10, referred_committee: 15, reported_committee: 20, passed_house: 30,
        passed_senate: 40, resolving_differences: 50, to_president: 60, enacted: 70,
        vetoed: 71, veto_overridden: 72, failed: 80,
      } as Record<string, number>)[a.stage] ?? 90,
    });
    written++;
  }
  return written;
}

// ── Member resolution (curated map; never guesses) ───────────────────────────
// Blobs override (vr-config / member-map) wins when present and non-empty; otherwise
// the committed seed map (db/vr-member-map.json) is used. Either way, a bioguide the
// map doesn't know is skipped, never guessed.
//
// Whichever source wins, every slug is then run through db/vr-pid-aliases.json. A
// retired id (one a merge migration has already folded into another) resolves to its
// canonical id here, at the single point where a bioguide becomes a politician_id —
// so the ingest cannot re-open a split the merge just closed, not even from a stale
// Blobs override written before the merge.
export async function loadMemberMap(): Promise<Record<string, string>> {
  let map: Record<string, string> | null = null;
  try {
    const override = (await getStore(MEMBER_MAP_STORE).get(MEMBER_MAP_KEY, { type: "json" })) as
      | Record<string, string>
      | null;
    if (override && typeof override === "object" && Object.keys(override).length) map = override;
  } catch {
    /* fall through to the committed seed */
  }
  return canonicalizePidMap(map || SEED_MEMBER_MAP);
}

// Find-or-create a measure (there is no natural unique index on measures, so this
// is a manual idempotent upsert keyed by type+congress+chamber+number).
//
// NUMBERLESS VOTES: a few roll calls have no measure at all (Speaker elections,
// approving the Journal, quorum calls). Matching those on `number IS NULL` made every
// one of them collapse into whichever numberless row existed first — so a Speaker
// election, an amendment and an unrelated vote ended up sharing one measure row, and
// any issue mapping on it would have been attributed to all three. When there is no
// number, key on the title too: it is derived from the vote question, so it is stable
// across re-runs (still idempotent) but distinct per kind of vote.
// A title the vote feed had to invent because the roll-call endpoints carry no measure
// title: the bare legal citation ("H.R. 4758") or a "Roll call 78" fallback. Real titles
// (seeded, curated, or backfilled from the bill resource) must never be overwritten by
// one of these on a re-ingest — otherwise every re-run silently degrades the measure list.
function isProvisionalTitle(title: string | null | undefined, number: string | null | undefined): boolean {
  const t = String(title || "").trim();
  if (!t) return true;
  if (/^Roll call \d+$/i.test(t)) return true;
  return !!number && t === String(number).trim();
}

// What a re-ingest would change on an existing measure — or null when nothing
// differs. updated_at is the digest's "this measure changed" signal (netlify/lib/
// digest.ts reads it as a correction when the row is older than the watermark), so
// it must move ONLY when a stored value really changes. Re-reading the same roll
// call every day used to stamp every measure it touched, and every follower got a
// "record corrected" alert for a bill nobody had touched.
export function measureUpdatePatch(
  existing: { title: string | null; sourceUrl: string | null; sourceLabel: string | null },
  m: { title: string; number: string | null; sourceUrl: string; sourceLabel?: string | null; titleFromClerk?: boolean }
): Record<string, unknown> | null {
  const keepTitle = (isProvisionalTitle(m.title, m.number) || !!m.titleFromClerk) && !isProvisionalTitle(existing.title, m.number);
  const patch: Record<string, unknown> = {};
  if (!keepTitle && m.title !== existing.title) patch.title = m.title;
  if (m.sourceUrl !== existing.sourceUrl) patch.sourceUrl = m.sourceUrl;
  const label = m.sourceLabel || "Congress.gov";
  if (label !== existing.sourceLabel) patch.sourceLabel = label;
  if (!Object.keys(patch).length) return null;
  patch.updatedAt = new Date();
  return patch;
}

async function upsertMeasure(m: RawVote["measure"]): Promise<{ id: number; changed: boolean }> {
  const existing = await db
    .select({ id: vrMeasures.id, title: vrMeasures.title, sourceUrl: vrMeasures.sourceUrl, sourceLabel: vrMeasures.sourceLabel })
    .from(vrMeasures)
    .where(
      and(
        eq(vrMeasures.measureType, m.measureType),
        eq(vrMeasures.congress, m.congress),
        eq(vrMeasures.chamber, m.chamber),
        m.number
          ? eq(vrMeasures.number, m.number)
          : and(sql`${vrMeasures.number} IS NULL`, eq(vrMeasures.title, m.title))
      )
    )
    .limit(1);
  if (existing.length) {
    const patch = measureUpdatePatch(existing[0], m);
    if (patch) await db.update(vrMeasures).set(patch).where(eq(vrMeasures.id, existing[0].id));
    return { id: existing[0].id, changed: !!patch };
  }
  const [row] = await db
    .insert(vrMeasures)
    .values({
      measureType: m.measureType,
      congress: m.congress,
      chamber: m.chamber,
      number: m.number,
      title: m.title,
      sourceUrl: m.sourceUrl,
      sourceLabel: m.sourceLabel || "Congress.gov",
      externalIds: m.externalIds || {},
      status: "pending",
    })
    .returning({ id: vrMeasures.id });
  return { id: row.id, changed: true };
}

// ── Curated measure identity (what the bill IS; keyed by natural identity) ────
// The roll-call endpoints carry no measure title, so a measure first seen through a
// vote lands as "Roll call 310" and stays unmappable — nobody can judge a vote on a
// bill nobody can name. db/vr-measure-identity.json holds identities read from the
// GPO BILLSTATUS bulk-data record for each measure's own (congress, type, number) and
// verified against the bill number, roll-call number and vote date we already hold.
//
// This is IDENTITY ONLY: it never writes an issue mapping. Naming a bill and deciding
// which issues it speaks to are separate judgements, and applyCuratedIssueSeed() owns
// the second one. It also never creates a measure, so an entry matching nothing is a
// harmless no-op.
//
// Non-destructive by construction: the title is replaced only while it is still
// provisional (isProvisionalTitle), and summary/introducedAt are filled only when
// empty. A better human-written title always wins, and re-running changes nothing.
type CuratedMeasureIdentity = {
  measures: Array<{
    congress: number;
    chamber: string;
    number: string;
    title: string;
    officialTitle?: string;
    identityTitleType?: string;
    summary?: string;
    summarySource?: string;
    introducedAt?: string;
    sponsorName?: string;
    policyArea?: string;
    laws?: string[];
    congressGovUrl?: string;
    source?: { label?: string; url?: string };
  }>;
};

const MEASURE_IDENTITY = (measureIdentityData as CuratedMeasureIdentity).measures || [];

// The identity fields an entry would still add to a row, or null when the row
// already carries all of them. Existing externalIds keys win (as before), so the
// merge only changes the row when the provenance has a key the row lacks.
export function identityPatch(
  row: { title: string | null; summary: string | null; introducedAt: Date | string | null; externalIds: unknown },
  entry: { title: string; summary?: string; introducedAt?: string },
  number: string,
  provenance: Record<string, unknown>
): Record<string, unknown> | null {
  const patch: Record<string, unknown> = {};
  const ext = (row.externalIds as Record<string, unknown>) || {};
  if (Object.keys(provenance).some((k) => !(k in ext))) patch.externalIds = { ...provenance, ...ext };
  if (isProvisionalTitle(row.title, number) && entry.title !== row.title) patch.title = entry.title;
  if (entry.summary && !String(row.summary || "").trim()) patch.summary = entry.summary;
  if (entry.introducedAt && !row.introducedAt) patch.introducedAt = new Date(`${entry.introducedAt}T00:00:00Z`);
  if (!Object.keys(patch).length) return null;
  patch.updatedAt = new Date();
  return patch;
}

export async function applyCuratedMeasureIdentity(
  seed: CuratedMeasureIdentity["measures"] = MEASURE_IDENTITY
): Promise<{ measuresMatched: number; measuresSkipped: number; titlesResolved: number }> {
  const out = { measuresMatched: 0, measuresSkipped: 0, titlesResolved: 0 };
  for (const entry of seed) {
    const number = canonicalMeasureNumber(entry.number);
    if (!number || !entry.title) continue;
    // Match on (congress, canonical number) across EVERY matching row — not
    // measureType, because the roll-call feeds and Congress.gov disagree about how to
    // type a resolution, and not chamber, because a measure number already names its
    // originating chamber while the row may have been created from the other
    // chamber's roll call. Not LIMIT 1, because the same number can legitimately
    // exist twice while a merge is pending; both rows deserve the real title.
    const found = await db
      .select({
        id: vrMeasures.id,
        title: vrMeasures.title,
        summary: vrMeasures.summary,
        introducedAt: vrMeasures.introducedAt,
        externalIds: vrMeasures.externalIds,
      })
      .from(vrMeasures)
      .where(and(eq(vrMeasures.congress, entry.congress), eq(vrMeasures.number, number)));
    if (!found.length) { out.measuresSkipped++; continue; }
    out.measuresMatched++;

    const provenance: Record<string, unknown> = {};
    if (entry.source?.label) provenance.identitySource = entry.source.label;
    if (entry.source?.url) provenance.billStatusUrl = entry.source.url;
    if (entry.officialTitle) provenance.officialTitle = entry.officialTitle;
    if (entry.identityTitleType) provenance.identityTitleType = entry.identityTitleType;
    if (entry.summarySource) provenance.summarySource = entry.summarySource;
    if (entry.congressGovUrl) provenance.congressGovUrl = entry.congressGovUrl;
    if (entry.sponsorName) provenance.sponsorName = entry.sponsorName;
    if (entry.policyArea) provenance.policyArea = entry.policyArea;
    if (entry.laws?.length) provenance.laws = entry.laws;

    for (const row of found) {
      const patch = identityPatch(row, entry, number, provenance);
      if (!patch) continue; // already applied on an earlier run — leave updated_at alone
      await db.update(vrMeasures).set(patch).where(eq(vrMeasures.id, row.id));
      if (patch.title) out.titlesResolved++;
    }
  }
  return out;
}

// ── Curated issue mappings (editorial; keyed by natural measure identity) ─────
// issue mappings + supportMeaning drive the stance-vs-record verdict, so they are a
// human CURATION step, never auto-invented. This applies db/vr-issue-seed.json onto
// measures that ALREADY EXIST (from the seed migration or a live ingest), matched by
// (measureType, congress, chamber, canonical number). An entry that matches nothing
// yet is a harmless no-op — it can never create a measure — so a mistyped bill number
// simply never takes effect. Curated rows are authoritative: they overwrite an
// earlier auto-suggestion for the same (measure, issue). Unknown issue keys are
// rejected so the read path only ever sees allow-listed keys.
type CuratedIssueSeed = {
  measures: Array<{
    measureType: string;
    congress: number;
    chamber: string;
    number: string;
    sourceUrl?: string;
    issues: Array<{
      issueKey: string;
      weight?: number;
      // A legacy `isPrimary` on a seed entry is ignored: the leaf flag is retired
      // and new mappings do not write it (the column keeps its default).
      supportMeaning?: string;
      rationale?: string;
      sourceUrl?: string;
    }>;
  }>;
};

const ISSUE_SEED = (issueSeedData as CuratedIssueSeed).measures || [];

export async function applyCuratedIssueSeed(
  seed: CuratedIssueSeed["measures"] = ISSUE_SEED
): Promise<{ measuresMatched: number; measuresSkipped: number; issuesUpserted: number; issuesChanged: number; badKeys: string[]; matchedMeasureIds: number[]; changedMeasureIds: number[] }> {
  const out = { measuresMatched: 0, measuresSkipped: 0, issuesUpserted: 0, issuesChanged: 0, badKeys: [] as string[], matchedMeasureIds: [] as number[], changedMeasureIds: [] as number[] };
  const changed = new Set<number>();
  for (const entry of seed) {
    const number = canonicalMeasureNumber(entry.number);
    // Match on (congress, chamber, canonical number) — NOT measureType, and NOT
    // limited to one row. Congress.gov and the roll-call feeds disagree about how
    // to type a measure (a House resolution arrives typed 'bill' often enough),
    // and the same number can exist twice while a merge is pending. Matching on
    // type made a curated mapping silently no-op in both cases; matching every
    // row means the worst case is an idempotent re-upsert. The null-number branch
    // still needs the type to identify anything at all, so it keeps it.
    const found = await db
      .select({ id: vrMeasures.id })
      .from(vrMeasures)
      .where(
        number
          ? and(
              eq(vrMeasures.congress, entry.congress),
              eq(vrMeasures.chamber, entry.chamber),
              eq(vrMeasures.number, number)
            )
          : and(
              eq(vrMeasures.measureType, entry.measureType),
              eq(vrMeasures.congress, entry.congress),
              eq(vrMeasures.chamber, entry.chamber),
              sql`${vrMeasures.number} IS NULL`
            )
      );
    if (!found.length) { out.measuresSkipped++; continue; } // not ingested yet — no-op
    out.measuresMatched++;
    for (const row of found) {
      const measureId = row.id;
      out.matchedMeasureIds.push(measureId);
      // The directions this entry gives each key. The unique index is one row
      // per (measure, key, direction). When the index was per key, a seed that
      // named a key in ONE direction overwrote that key's row, direction and
      // all; the same happens here by flipping the row in place — never by
      // deleting — and only when no row in the seed's direction exists yet. A
      // key the entry names in both directions keeps both rows, and a row the
      // seed does not name is left exactly as it is.
      const dirs = new Map<string, Set<string>>();
      for (const iss of entry.issues) {
        const sm = iss.supportMeaning === "yea_opposes" ? "yea_opposes" : "yea_supports";
        if (!dirs.has(iss.issueKey)) dirs.set(iss.issueKey, new Set());
        dirs.get(iss.issueKey)!.add(sm);
      }
      for (const iss of entry.issues) {
        if (!ISSUE_KEYS.has(iss.issueKey)) { out.badKeys.push(iss.issueKey); continue; }
        const supportMeaning = iss.supportMeaning === "yea_opposes" ? "yea_opposes" : "yea_supports";
        if (dirs.get(iss.issueKey)!.size === 1) {
          const flipped = await db
            .update(vrMeasureIssues)
            .set({ supportMeaning })
            .where(and(
              eq(vrMeasureIssues.measureId, measureId),
              eq(vrMeasureIssues.issueKey, iss.issueKey),
              ne(vrMeasureIssues.supportMeaning, supportMeaning),
              sql`NOT EXISTS (SELECT 1 FROM vr_measure_issues x
                   WHERE x.measure_id = ${measureId} AND x.issue_key = ${iss.issueKey}
                     AND x.support_meaning = ${supportMeaning})`,
            ))
            .returning({ id: vrMeasureIssues.id });
          if (flipped.length) changed.add(measureId);
        }
        const values = {
          measureId,
          issueKey: iss.issueKey,
          weight: typeof iss.weight === "number" ? iss.weight : 100,
          supportMeaning,
          rationale: iss.rationale || "",
          sourceUrl: iss.sourceUrl || entry.sourceUrl || null,
        };
        // A curated seed row is curated. If an earlier run had left an automatic
        // proposal on this same (measure, issue) pair, the seed's upsert replaces
        // its values below and must also take it out of the review queue —
        // otherwise the curated mapping would stay hidden as 'proposed'.
        // Re-applying an unchanged seed is a no-op: the conflict branch only fires
        // (and RETURNING only yields a row) on an insert or a real difference, so
        // the caller can refresh packs for the measures that actually moved.
        const wrote = await db
          .insert(vrMeasureIssues)
          .values(values)
          .onConflictDoUpdate({
            target: [vrMeasureIssues.measureId, vrMeasureIssues.issueKey, vrMeasureIssues.supportMeaning],
            set: {
              weight: values.weight,
              rationale: values.rationale,
              sourceUrl: values.sourceUrl,
              reviewStatus: "curated",
            },
            setWhere: sql`${vrMeasureIssues.weight} IS DISTINCT FROM excluded.weight
              OR ${vrMeasureIssues.rationale} IS DISTINCT FROM excluded.rationale
              OR ${vrMeasureIssues.sourceUrl} IS DISTINCT FROM excluded.source_url
              OR ${vrMeasureIssues.reviewStatus} IS DISTINCT FROM 'curated'`,
          })
          .returning({ id: vrMeasureIssues.id });
        out.issuesUpserted++;
        if (wrote.length) { out.issuesChanged++; changed.add(measureId); }
      }
    }
  }
  out.changedMeasureIds = [...changed];
  return out;
}

// ── Core loader: idempotent upserts. No network — unit-testable with fixtures. ─
export async function ingestVotes(
  rawVotes: RawVote[],
  opts: {
    // Deprecated alias: the old inline keyword suggester wrote verdict-bearing rows.
    // It now routes to the reviewed proposal lane below, which is on by default.
    classifyIssues?: boolean;
    // Automatic mapping proposals for unmapped measures (default on).
    proposeIssues?: boolean;
    memberMap?: Record<string, string>;
    applyIssueSeed?: boolean;
    ingestActions?: boolean;
    // Epoch ms. Past it (minus a small reserve) the loader stops taking new roll
    // calls, skips the global curated re-apply, and defers pack writes — so it
    // returns cleanly instead of being killed mid-write.
    deadline?: number | null;
    now?: () => number;
    // Backfill: create only what is missing — measures, roll calls and member votes
    // that do not exist yet. An existing row is never updated (no repair, no
    // refresh); the daily ingest owns that. See insertMissingVote() below.
    insertOnly?: boolean;
  } = {}
): Promise<IngestReport> {
  const report: IngestReport = {
    configured: true, fetched: rawVotes.length, measuresUpserted: 0, rollcallsUpserted: 0,
    memberVotesUpserted: 0, membersUnmapped: 0, issuesSuggested: 0,
    issuesProposed: 0, issuesAutoApproved: 0, issuesQueuedForReview: 0, measuresProposed: [], proposalKeysRejected: [], actionsUpserted: 0,
    curatedTitlesResolved: 0, curatedMeasuresMatched: 0, curatedIssuesUpserted: 0, packsWritten: 0, skipped: 0, errors: [],
    measuresChanged: 0, rollcallsChanged: 0, memberVotesChanged: 0, packsDeferred: 0, stoppedEarly: false,
    rollsDone: [], rollsFailed: [],
  };
  if (opts.insertOnly) Object.assign(report, { measuresInserted: 0, rollcallsInserted: 0, memberVotesInserted: 0 });
  const clock = budget(opts.deadline, opts.now);
  const memberMap = opts.memberMap || (await loadMemberMap());
  const affectedMembers = new Set<string>();
  const touchedMeasures = new Set<number>();

  for (const v of rawVotes) {
    // Stop taking new roll calls with a little room left for proposals + packs.
    if (clock.expired(INGEST_RESERVE_MS)) { report.stoppedEarly = true; break; }
    const rid = rollId({ session: v.session, roll: v.rollNumber });
    try {
      if (!v.sourceUrl || !v.measure?.sourceUrl) { report.skipped++; report.rollsDone!.push(rid); continue; } // verifiability gate

      if (opts.insertOnly) {
        await insertMissingVote(v, memberMap, report, affectedMembers, touchedMeasures, !!opts.ingestActions);
        report.rollsDone!.push(rid);
        continue;
      }

      const { id: measureId, changed: measureChanged } = await upsertMeasure(v.measure);
      report.measuresUpserted++;
      if (measureChanged) report.measuresChanged!++;
      touchedMeasures.add(measureId);

      // Optional: backfill the legislative-action timeline from Congress.gov for this
      // measure (idempotent + additive; never clobbers a curated seed timeline). On by
      // default for live runs, off for fixture-fed unit tests (no network).
      if (opts.ingestActions) {
        try {
          const acts = await fetchMeasureActions({
            measureType: v.measure.measureType, congress: v.measure.congress, number: v.measure.number,
          });
          if (acts.length) report.actionsUpserted += await upsertMeasureActions(measureId, acts);
        } catch (e: any) {
          report.errors.push(`actions ${v.measure.number ?? measureId}: ${e?.message || String(e)}`);
        }
      }

      // Roll call — idempotent on (chamber, congress, session, rollNumber).
      //
      // The conflict branch is a REPAIR path, not a plain refresh. Before it existed a
      // row written by an earlier, buggier pull kept its defects forever: every House
      // roll call ingested while the classifier read voteType instead of the question
      // landed with question = NULL and action_type = 'passage', and no later pull —
      // however correct — could overwrite either field. So a motion to recommit stayed
      // recorded as a full-weight passage vote until someone wrote a migration for that
      // one row by hand. Now a correct later pull heals it.
      //
      // Non-destructive by construction, in both directions:
      //   • question is filled ONLY when the stored one is NULL/blank and the incoming
      //     one is present. A stored question is never replaced and never blanked — an
      //     incoming NULL leaves the row alone, so a pull from an endpoint that omits
      //     the question cannot erase text an earlier pull (or a migration) supplied.
      //   • action_type follows the question. It is re-derived only when the stored
      //     value provably came from no information: the stored question was blank, or
      //     the type is the explicit 'unknown', or it is the weak 'passage' default
      //     sitting on a question IDENTICAL to the incoming one whose own derivation
      //     says otherwise. That last case is the pre-fix classifier's signature, and
      //     matching on identical text is what makes the re-derivation sound —
      //     excluded.action_type IS mapActionType() of that same string. A curated or
      //     migration-corrected type on a row with a real question is left alone.
      // Nothing here invents text: every value written is either already in the row or
      // came from the incoming record.
      const storedQ = sql`coalesce(btrim(${vrRollcalls.question}), '')`;
      const incomingQ = sql`coalesce(btrim(excluded.question), '')`;
      const nextQuestion = sql`CASE WHEN ${storedQ} = '' AND ${incomingQ} <> ''
                               THEN excluded.question
                               ELSE ${vrRollcalls.question} END`;
      const nextActionType = sql`CASE
                 WHEN ${incomingQ} = '' THEN ${vrRollcalls.actionType}
                 WHEN ${storedQ} = '' THEN excluded.action_type
                 WHEN ${vrRollcalls.actionType} = 'unknown' THEN excluded.action_type
                 WHEN ${vrRollcalls.actionType} = 'passage'
                  AND lower(${storedQ}) = lower(${incomingQ})
                  AND excluded.action_type <> 'passage' THEN excluded.action_type
                 ELSE ${vrRollcalls.actionType} END`;
      // updated_at moves only when one of the values this branch writes really
      // differs from what is stored (every SET expression reads the OLD row).
      // `stamp` is written on insert too, so RETURNING tells us which happened.
      const stamp = new Date();
      const [rc] = await db
        .insert(vrRollcalls)
        .values({
          measureId, chamber: v.chamber, congress: v.congress, session: v.session,
          rollNumber: v.rollNumber, voteDate: new Date(v.voteDate), question: v.question,
          actionType: v.actionType, result: v.result, requiredMajority: v.requiredMajority || "simple",
          totals: v.totals || {}, sourceUrl: v.sourceUrl, sourceLabel: v.sourceLabel || "Congress.gov",
          updatedAt: stamp,
        })
        .onConflictDoUpdate({
          target: [vrRollcalls.chamber, vrRollcalls.congress, vrRollcalls.session, vrRollcalls.rollNumber],
          set: {
            result: v.result,
            totals: v.totals || {},
            measureId,
            question: nextQuestion,
            actionType: nextActionType,
            updatedAt: sql`CASE WHEN ${vrRollcalls.result} IS DISTINCT FROM excluded.result
                  OR ${vrRollcalls.totals} IS DISTINCT FROM excluded.totals
                  OR ${vrRollcalls.measureId} IS DISTINCT FROM excluded.measure_id
                  OR ${vrRollcalls.question} IS DISTINCT FROM (${nextQuestion})
                  OR ${vrRollcalls.actionType} IS DISTINCT FROM (${nextActionType})
                THEN ${stamp.toISOString()}::timestamptz ELSE ${vrRollcalls.updatedAt} END`,
          },
        })
        .returning({ id: vrRollcalls.id, updatedAt: vrRollcalls.updatedAt });
      report.rollcallsUpserted++;
      const rollcallChanged = new Date(rc.updatedAt as any).getTime() === stamp.getTime();
      if (rollcallChanged) report.rollcallsChanged!++;

      // Member votes — only for resolvable members (never guess an attribution),
      // written in batches instead of one round trip per member. The conflict
      // branch fires only on a real difference, so RETURNING yields exactly the
      // inserted + changed rows: only those members' packs need rewriting —
      // unless the roll call or its measure itself changed, which every voter's
      // pack shows.
      const { rows, unmapped } = memberVoteRows(rc.id, v.memberVotes, memberMap, crossoverFlags(v.memberVotes));
      report.membersUnmapped += unmapped;
      for (let i = 0; i < rows.length; i += MEMBER_VOTE_BATCH) {
        const chunk = rows.slice(i, i + MEMBER_VOTE_BATCH);
        const wrote = await db
          .insert(vrMemberVotes)
          .values(chunk)
          .onConflictDoUpdate({
            target: [vrMemberVotes.rollcallId, vrMemberVotes.politicianId],
            set: { position: sql`excluded.position`, isParty: sql`excluded.is_party` },
            setWhere: sql`${vrMemberVotes.position} IS DISTINCT FROM excluded.position
              OR ${vrMemberVotes.isParty} IS DISTINCT FROM excluded.is_party`,
          })
          .returning({ pid: vrMemberVotes.politicianId });
        report.memberVotesUpserted += chunk.length;
        report.memberVotesChanged! += wrote.length;
        for (const r of wrote) affectedMembers.add(r.pid);
      }
      if (rollcallChanged || measureChanged) for (const r of rows) affectedMembers.add(r.politicianId);
      report.rollsDone!.push(rid);
    } catch (e: any) {
      report.errors.push(e?.message || String(e));
      report.rollsFailed!.push({ id: rid, error: e?.message || String(e) });
    }
  }

  // Apply the curated measure→issue mappings (H.R. 1 above all) onto the measures
  // that now exist, and refresh the packs of everyone whose verdict-bearing issue
  // data therefore changed. Idempotent; skip only when a caller opts out (unit tests).
  if (opts.applyIssueSeed !== false && clock.expired(INGEST_RESERVE_MS)) {
    // Global and idempotent: the next run re-applies it. Nothing is lost by skipping.
    report.errors.push("curated identity/issue seed skipped: time budget reached (re-applied next run)");
  } else if (opts.applyIssueSeed !== false) {
    try {
      // Identity first, mapping second: a curated mapping is only reviewable once the
      // measure has a real name, and applyCuratedMeasureIdentity() writes no mappings.
      const idRes = await applyCuratedMeasureIdentity();
      report.curatedTitlesResolved = idRes.titlesResolved;
    } catch (e: any) {
      report.errors.push(`curated measure identity failed: ${e?.message || e}`);
    }
    try {
      const seedRes = await applyCuratedIssueSeed();
      report.curatedMeasuresMatched = seedRes.measuresMatched;
      report.curatedIssuesUpserted = seedRes.issuesUpserted;
      if (seedRes.badKeys.length) {
        report.errors.push(`curated issue seed had unknown keys: ${[...new Set(seedRes.badKeys)].join(", ")}`);
      }
      // Only measures whose mapping the seed actually changed: re-applying an
      // unchanged seed used to re-pack every voter on every matched measure, daily.
      if (seedRes.changedMeasureIds.length) {
        const voters = await db
          .selectDistinct({ pid: vrMemberVotes.politicianId })
          .from(vrMemberVotes)
          .innerJoin(vrRollcalls, eq(vrMemberVotes.rollcallId, vrRollcalls.id))
          .where(inArray(vrRollcalls.measureId, seedRes.changedMeasureIds));
        for (const r of voters) affectedMembers.add(r.pid);
      }
    } catch (e: any) {
      report.errors.push(`curated issue seed: ${e?.message || String(e)}`);
    }
  }

  // Automatic mapping PROPOSALS for touched measures that still have no mapping
  // row at all — after the curated seed, so a measure the seed covers is mapped
  // (and skipped) first. Proposals are not verdict-bearing until reviewed; their
  // voters join the pack refresh below because the mapping version moves.
  if (opts.proposeIssues !== false && touchedMeasures.size) {
    try {
      // High-confidence proposals (≥ the shared cutoff, default 70) are
      // auto-approved unless VR_AUTO_APPROVE=0; everything below waits in the
      // queue for a person. See vr-auto-approve.ts.
      const prop = await proposeIssuesForMeasures([...touchedMeasures], {
        refreshPacks: false,
        autoApprove: autoApproveEnabled(),
      });
      report.issuesProposed = prop.proposalsWritten;
      report.issuesSuggested = prop.proposalsWritten;
      report.issuesAutoApproved = prop.autoApproved;
      report.issuesQueuedForReview = prop.queuedForReview;
      report.measuresProposed = prop.measuresProposed;
      report.proposalKeysRejected = prop.rejectedKeys;
      for (const pid of prop.affectedMembers) affectedMembers.add(pid);
      report.errors.push(...prop.errors);
    } catch (e: any) {
      report.errors.push(`issue proposals: ${e?.message || String(e)}`);
    }
  }

  // Refresh the offline packs for everyone whose record changed.
  //
  // THE VERSION IS RE-READ FIRST. writeMemberPack resolves the current mapping
  // version itself, and mappingVersion() memoises for a few seconds — so a warm
  // instance running a second wave inside that window would write this wave's
  // packs under the PREVIOUS wave's key. Nothing stale would ever be served (the
  // read path computes the true version and misses), but every eager write here
  // would be wasted and every reader would pay a lazy rebuild that this loop
  // exists to spare them. The upserts above are done; drop the memo so the keys
  // below are the ones the next read will ask for.
  resetMappingVersionMemo();

  for (const pid of affectedMembers) {
    // Out of time: leave the rest to the read path's lazy rebuild (never stale —
    // the pack key carries the mapping version).
    if (clock.expired(PACK_RESERVE_MS)) { report.packsDeferred!++; report.stoppedEarly = true; continue; }
    try { await writeMemberPack(pid); report.packsWritten++; }
    catch (e: any) { report.errors.push(`pack ${pid}: ${e?.message || String(e)}`); }
  }

  return report;
}

const MEMBER_VOTE_BATCH = 500;
const INGEST_RESERVE_MS = 2500;
const PACK_RESERVE_MS = 500;

// The vr_member_votes rows for one roll call: mapped members only, ONE row per
// politician (a single INSERT … ON CONFLICT cannot touch the same row twice, and a
// feed or a pid alias can list one member twice — the last listing wins, as the
// old row-at-a-time loop's final write did).
export function memberVoteRows(
  rollcallId: number,
  memberVotes: RawMemberVote[],
  memberMap: Record<string, string>,
  flags: Map<RawMemberVote, string | null>
): { rows: Array<{ rollcallId: number; politicianId: string; position: string; isParty: string | null }>; unmapped: number } {
  const byPid = new Map<string, { rollcallId: number; politicianId: string; position: string; isParty: string | null }>();
  let unmapped = 0;
  for (const mv of memberVotes || []) {
    const pid = mv.bioguideId ? memberMap[mv.bioguideId] : null;
    if (!pid) { unmapped++; continue; }
    byPid.delete(pid);
    byPid.set(pid, { rollcallId, politicianId: pid, position: mv.position, isParty: flags.get(mv) ?? null });
  }
  return { rows: [...byPid.values()], unmapped };
}

// ── Insert-only load (backfill) ──────────────────────────────────────────────
// One roll call, written without touching anything that already exists:
//   • the measure is looked up by the same identity upsertMeasure uses and created
//     only when absent — an existing measure is never patched;
//   • the roll call is INSERT … ON CONFLICT DO NOTHING on its natural key; when it
//     already exists its id is read back so missing member votes can still be added;
//   • member votes are INSERT … ON CONFLICT DO NOTHING per (roll call, member) — a
//     stored position is never replaced.
// Action timelines and issue proposals are only attempted for measures this run
// created, so an existing (possibly curated) measure is left exactly as it was.
async function insertMissingVote(
  v: RawVote,
  memberMap: Record<string, string>,
  report: IngestReport,
  affectedMembers: Set<string>,
  touchedMeasures: Set<number>,
  ingestActions: boolean
): Promise<void> {
  const m = v.measure;
  const found = await db
    .select({ id: vrMeasures.id })
    .from(vrMeasures)
    .where(
      and(
        eq(vrMeasures.measureType, m.measureType),
        eq(vrMeasures.congress, m.congress),
        eq(vrMeasures.chamber, m.chamber),
        m.number ? eq(vrMeasures.number, m.number) : and(sql`${vrMeasures.number} IS NULL`, eq(vrMeasures.title, m.title))
      )
    )
    .limit(1);
  let measureId: number;
  if (found.length) {
    measureId = found[0].id;
  } else {
    const [row] = await db
      .insert(vrMeasures)
      .values({
        measureType: m.measureType, congress: m.congress, chamber: m.chamber, number: m.number, title: m.title,
        sourceUrl: m.sourceUrl, sourceLabel: m.sourceLabel || "Congress.gov", externalIds: m.externalIds || {}, status: "pending",
      })
      .returning({ id: vrMeasures.id });
    measureId = row.id;
    report.measuresInserted!++;
    report.measuresChanged!++;
    touchedMeasures.add(measureId);
    if (ingestActions) {
      try {
        const acts = await fetchMeasureActions({ measureType: m.measureType, congress: m.congress, number: m.number });
        if (acts.length) report.actionsUpserted += await upsertMeasureActions(measureId, acts);
      } catch (e: any) {
        report.errors.push(`actions ${m.number ?? measureId}: ${e?.message || String(e)}`);
      }
    }
  }
  report.measuresUpserted++;

  const inserted = await db
    .insert(vrRollcalls)
    .values({
      measureId, chamber: v.chamber, congress: v.congress, session: v.session,
      rollNumber: v.rollNumber, voteDate: new Date(v.voteDate), question: v.question,
      actionType: v.actionType, result: v.result, requiredMajority: v.requiredMajority || "simple",
      totals: v.totals || {}, sourceUrl: v.sourceUrl, sourceLabel: v.sourceLabel || "Congress.gov",
    })
    .onConflictDoNothing({ target: [vrRollcalls.chamber, vrRollcalls.congress, vrRollcalls.session, vrRollcalls.rollNumber] })
    .returning({ id: vrRollcalls.id });
  let rollcallId: number;
  if (inserted.length) {
    rollcallId = inserted[0].id;
    report.rollcallsInserted!++;
    report.rollcallsChanged!++;
  } else {
    const [ex] = await db
      .select({ id: vrRollcalls.id })
      .from(vrRollcalls)
      .where(and(
        eq(vrRollcalls.chamber, v.chamber), eq(vrRollcalls.congress, v.congress),
        eq(vrRollcalls.session, v.session), eq(vrRollcalls.rollNumber, v.rollNumber),
      ))
      .limit(1);
    if (!ex) throw new Error(`roll call ${v.session}:${v.rollNumber} neither inserted nor found`);
    rollcallId = ex.id;
  }
  report.rollcallsUpserted++;

  const { rows, unmapped } = memberVoteRows(rollcallId, v.memberVotes, memberMap, crossoverFlags(v.memberVotes));
  report.membersUnmapped += unmapped;
  for (let i = 0; i < rows.length; i += MEMBER_VOTE_BATCH) {
    const chunk = rows.slice(i, i + MEMBER_VOTE_BATCH);
    const wrote = await db
      .insert(vrMemberVotes)
      .values(chunk)
      .onConflictDoNothing({ target: [vrMemberVotes.rollcallId, vrMemberVotes.politicianId] })
      .returning({ pid: vrMemberVotes.politicianId });
    report.memberVotesUpserted += chunk.length;
    report.memberVotesInserted! += wrote.length;
    report.memberVotesChanged! += wrote.length;
    for (const r of wrote) affectedMembers.add(r.pid);
  }
}

// Roll calls already stored for one chamber + Congress, with how many member votes
// each has ("session:roll" → count). The backfill skips any with at least one.
export async function existingRollcallCounts(congress: number, chamber: string): Promise<Map<string, number>> {
  const rows = await db
    .select({
      session: vrRollcalls.session,
      roll: vrRollcalls.rollNumber,
      n: sql<number>`count(${vrMemberVotes.politicianId})::int`,
    })
    .from(vrRollcalls)
    .leftJoin(vrMemberVotes, eq(vrMemberVotes.rollcallId, vrRollcalls.id))
    .where(and(eq(vrRollcalls.chamber, chamber), eq(vrRollcalls.congress, congress)))
    .groupBy(vrRollcalls.session, vrRollcalls.rollNumber);
  const out = new Map<string, number>();
  for (const r of rows) out.set(rollId({ session: Number(r.session), roll: Number(r.roll) }), Number(r.n) || 0);
  return out;
}

// ── Top-level: fetch from the chamber's source, then load. ────────────────────
// The House pull requires a Congress.gov API key and is a clean no-op without one.
// The Senate pull is served by the curated seed (netlify/lib/vr-senate-source.ts),
// which needs NO key — so only the House is gated on the key here.
export async function runIngest(opts: {
  congress: number;
  chamber: string;
  limit?: number;
  offset?: number;
  recent?: boolean;
  classifyIssues?: boolean;
}): Promise<IngestReport> {
  const chamber = String(opts.chamber).toLowerCase();
  const hasCongressKey = !!process.env.CONGRESS_GOV_API_KEY;
  if (chamber !== "senate" && !hasCongressKey) {
    return {
      configured: false, fetched: 0, measuresUpserted: 0, rollcallsUpserted: 0,
      memberVotesUpserted: 0, membersUnmapped: 0, issuesSuggested: 0,
    issuesProposed: 0, issuesAutoApproved: 0, issuesQueuedForReview: 0, measuresProposed: [], proposalKeysRejected: [], actionsUpserted: 0,
      curatedTitlesResolved: 0, curatedMeasuresMatched: 0, curatedIssuesUpserted: 0, packsWritten: 0, skipped: 0,
      errors: ["CONGRESS_GOV_API_KEY not configured — House ingest skipped"],
    };
  }
  const raw = await fetchChamberRollcalls(opts);
  // The action-timeline backfill hits Congress.gov, so only attempt it when a key is
  // present; without one it is a no-op regardless (fetchMeasureActions is key-gated).
  return ingestVotes(raw, { classifyIssues: opts.classifyIssues, ingestActions: hasCongressKey });
}

// Chamber router: the House pulls from the Congress.gov API; the Senate has no such
// API resource, so it pulls from the dedicated Senate source layer (curated seed today,
// live senate.gov XML next). Both return the same RawVote[] shape, so ingestVotes and
// everything downstream stay chamber-agnostic.
async function fetchChamberRollcalls(opts: {
  congress: number;
  chamber: string;
  limit?: number;
  offset?: number;
  recent?: boolean;
}): Promise<RawVote[]> {
  let rawStore: RawStore | null = null;
  try { rawStore = getStore(RAW_VOTES_STORE_NAME) as unknown as RawStore; }
  catch (e: any) { console.log(`vr-ingest: raw store unavailable — ${opts.chamber === "senate" ? "no stored Senate XML" : "fetching every roll call"} (${e?.message || e})`); }
  const read = String(opts.chamber).toLowerCase() === "senate"
    ? await fetchSenateRollcalls({
        congress: opts.congress, limit: opts.limit,
        // The live Senate path (VR_SENATE_XML=1) reads the senate.gov XML the
        // vote-actions cron already fetched and stored, instead of fetching it again.
        stored: () => senateRollcallsFromVoteActions({ store: rawStore, congress: opts.congress, limit: opts.limit }),
      })
    : await fetchRollcallsFromCongress({ ...opts, rawStore });
  // Member positions: pdx_vote_actions wins wherever it holds the roll call.
  return (await overlayFromVoteActions(read)).votes;
}

// ── Verification: an integrity report over the vr_* tables ────────────────────
export async function verify(): Promise<{
  ok: boolean;
  counts: Record<string, number>;
  issues: string[];
}> {
  const problems: string[] = [];
  const counts: Record<string, number> = {};
  const count = async (label: string, q: any): Promise<number> => {
    const [r] = await q;
    counts[label] = Number(r?.n ?? 0);
    return counts[label];
  };

  await count("measures", db.select({ n: sql<number>`count(*)` }).from(vrMeasures));
  await count("rollcalls", db.select({ n: sql<number>`count(*)` }).from(vrRollcalls));
  await count("memberVotes", db.select({ n: sql<number>`count(*)` }).from(vrMemberVotes));
  await count("measureIssues", db.select({ n: sql<number>`count(*)` }).from(vrMeasureIssues));
  // Automatic proposals awaiting review (visibility, not a failure — they are
  // skipped by every public read until promoted).
  await count(
    "proposedMappings",
    db.select({ n: sql<number>`count(*)` }).from(vrMeasureIssues).where(eq(vrMeasureIssues.reviewStatus, "proposed"))
  );
  await count("measureActions", db.select({ n: sql<number>`count(*)` }).from(vrMeasureActions));
  await count("measureProvisions", db.select({ n: sql<number>`count(*)` }).from(vrMeasureProvisions));

  // Verifiability: no measure/rollcall may lack a source (schema enforces NOT NULL,
  // but empty strings would slip through — check for those too).
  const unsourcedMeasures = await count(
    "unsourcedMeasures",
    db.select({ n: sql<number>`count(*)` }).from(vrMeasures).where(sql`coalesce(${vrMeasures.sourceUrl}, '') = ''`)
  );
  if (unsourcedMeasures > 0) problems.push(`${unsourcedMeasures} measures with no source URL`);

  const unsourcedRollcalls = await count(
    "unsourcedRollcalls",
    db.select({ n: sql<number>`count(*)` }).from(vrRollcalls).where(sql`coalesce(${vrRollcalls.sourceUrl}, '') = ''`)
  );
  if (unsourcedRollcalls > 0) problems.push(`${unsourcedRollcalls} rollcalls with no source URL`);

  const unsourcedActions = await count(
    "unsourcedActions",
    db.select({ n: sql<number>`count(*)` }).from(vrMeasureActions).where(sql`coalesce(${vrMeasureActions.sourceUrl}, '') = ''`)
  );
  if (unsourcedActions > 0) problems.push(`${unsourcedActions} measure actions with no source URL`);

  // Every mapped issue key must be in the shipped allow-list.
  const issueRows = await db.selectDistinct({ k: vrMeasureIssues.issueKey }).from(vrMeasureIssues);
  const badKeys = issueRows.map((r) => r.k).filter((k) => !ISSUE_KEYS.has(k));
  if (badKeys.length) problems.push(`unknown issue keys in vr_measure_issues: ${badKeys.join(", ")}`);

  // No two measures may share a natural identity (type, congress, chamber, number) —
  // a duplicate means measure-number canonicalization let a bill split across rows.
  const dups = await db
    .select({
      t: vrMeasures.measureType, c: vrMeasures.congress, ch: vrMeasures.chamber,
      num: vrMeasures.number, n: sql<number>`count(*)`,
    })
    .from(vrMeasures)
    .where(sql`${vrMeasures.number} is not null`)
    .groupBy(vrMeasures.measureType, vrMeasures.congress, vrMeasures.chamber, vrMeasures.number)
    .having(sql`count(*) > 1`);
  counts.duplicateMeasureGroups = dups.length;
  if (dups.length) {
    problems.push(
      `duplicate measures: ${dups.map((d) => `${d.num} (${d.ch}/${d.c}) ×${d.n}`).join(", ")}`
    );
  }

  // Member-vote attribution health (visibility, not a hard failure).
  await count(
    "distinctMembersWithVotes",
    db.select({ n: sql<number>`count(distinct ${vrMemberVotes.politicianId})` }).from(vrMemberVotes)
  );
  counts.memberMapEntries = Object.keys(SEED_MEMBER_MAP).length;

  // The flagship measure must stay mapped so its verdict signal never goes dark.
  const hr1Issues = await count(
    "flagshipHr1Issues",
    db
      .select({ n: sql<number>`count(*)` })
      .from(vrMeasureIssues)
      .innerJoin(vrMeasures, eq(vrMeasureIssues.measureId, vrMeasures.id))
      .where(and(eq(vrMeasures.number, "H.R. 1"), eq(vrMeasures.congress, 119)))
  );
  if (counts.measures > 0 && hr1Issues === 0) {
    problems.push("flagship H.R. 1 (119) has no issue mappings");
  }

  return { ok: problems.length === 0, counts, issues: problems };
}

// ── Incremental (cursor-driven) ingest — what the scheduled cron runs ─────────
// runIngest() above takes "a slice"; this takes "what is new since last time".
// It lists the chamber's roll calls, plans a batch against the stored cursor
// (netlify/lib/vr-ingest-cursor.ts: retries first, then everything after the
// cursor, oldest first, capped at `limit`), fetches member positions only for
// that batch, loads it, and returns the advanced cursor for the caller to save.
//
// Stops cleanly at `deadline`: the batch is handled in ascending order, so what
// got done is a prefix and the cursor moves past exactly that prefix. The next
// run starts at the first roll call this one did not reach.
//
// Every dependency is injectable, so scripts/test-vr-ingest-cursor.mjs runs two
// consecutive runs end to end with no network and no database.
export type IncrementalReport = IngestReport & {
  chamber: string;
  mode: "bootstrap" | "resume" | "backfill" | "none";
  listed: number;
  batchSize: number;
  retrying: number;
  backlog: number;
  membersMissing: number;
  cursorBefore: RollKey | null;
  cursorAfter: RollKey | null;
  newestListed: RollKey | null;
  retryPending: number;
  gaveUp: RetryEntry[];
  durationMs: number;
  // Backfill only: roll calls skipped because they are already stored with member
  // votes, and the missing roll calls still ahead of the cursor after this run.
  alreadyPresent?: number;
  remaining?: number;
};

export type IncrementalDeps = {
  fetch?: typeof fetch;
  apiKey?: string | null;
  rawStore?: RawStore | null;
  now?: () => number;
  overlay?: (votes: RawVote[]) => Promise<RawVote[]>;
  ingest?: typeof ingestVotes;
  senate?: () => Promise<RawVote[]>;
  fetchTimeoutMs?: number;
  // Backfill: what is already stored (defaults to existingRollcallCounts).
  existing?: (congress: number, chamber: string) => Promise<Map<string, number>>;
};

function emptyReport(): IngestReport {
  return {
    configured: true, fetched: 0, measuresUpserted: 0, rollcallsUpserted: 0,
    memberVotesUpserted: 0, membersUnmapped: 0, issuesSuggested: 0,
    issuesProposed: 0, issuesAutoApproved: 0, issuesQueuedForReview: 0, measuresProposed: [], proposalKeysRejected: [], actionsUpserted: 0,
    curatedTitlesResolved: 0, curatedMeasuresMatched: 0, curatedIssuesUpserted: 0, packsWritten: 0, skipped: 0, errors: [],
    measuresChanged: 0, rollcallsChanged: 0, memberVotesChanged: 0, packsDeferred: 0, stoppedEarly: false, rollsDone: [], rollsFailed: [],
  };
}

export async function runIncrementalIngest(
  opts: {
    congress: number;
    chamber: string;
    limit: number;
    state: ChamberState | null;
    deadline?: number | null;
    applyIssueSeed?: boolean;
    // BACKFILL MODE (off unless passed; the daily cron never passes it). Walks the
    // chamber's roll calls OLDEST first from the cursor instead of bootstrapping on
    // the newest, skips roll calls already stored with member votes, stops at
    // `ceiling` (inclusive) when given, and loads insert-only.
    backfill?: { ceiling?: RollKey | null } | null;
  },
  deps: IncrementalDeps = {}
): Promise<{ report: IncrementalReport; state: ChamberState | null }> {
  const now = deps.now || Date.now;
  const started = now();
  const clock = budget(opts.deadline, now);
  const chamber = String(opts.chamber).toLowerCase() === "senate" ? "senate" : "house";
  const prev = opts.state;
  const base = (): IncrementalReport => ({
    ...emptyReport(), chamber, mode: "none", listed: 0, batchSize: 0, retrying: 0, backlog: 0, membersMissing: 0,
    cursorBefore: prev?.cursor ? { session: prev.cursor.session, roll: prev.cursor.roll } : null,
    cursorAfter: prev?.cursor ? { session: prev.cursor.session, roll: prev.cursor.roll } : null,
    newestListed: null, retryPending: prev?.retry.length || 0, gaveUp: [], durationMs: 0,
  });
  const finish = (r: IncrementalReport, state: ChamberState | null) => {
    r.durationMs = now() - started;
    return { report: r, state };
  };

  let rawStore = deps.rawStore;
  if (rawStore === undefined) {
    try { rawStore = getStore(RAW_VOTES_STORE_NAME) as unknown as RawStore; } catch { rawStore = null; }
  }

  // 1. LIST + PLAN
  type Item = { key: RollKey; voteDate: string | null; row?: any; vote?: RawVote | null };
  let items: Item[] = [];
  const report = base();
  const apiKey = deps.apiKey !== undefined ? deps.apiKey : process.env.CONGRESS_GOV_API_KEY || null;
  const fetchImpl = fetchWithTimeout(deps.fetch || ((...a: Parameters<typeof fetch>) => fetch(...a)), deps.fetchTimeoutMs ?? FETCH_TIMEOUT_MS);

  if (chamber === "house") {
    if (!apiKey) {
      report.configured = false;
      report.errors.push("CONGRESS_GOV_API_KEY not configured — House ingest skipped");
      return finish(report, prev);
    }
    const list = await listAllRollcalls({ chamber, congress: opts.congress, apiKey, fetchImpl, expired: () => clock.expired(INGEST_RESERVE_MS) });
    report.listed = list.rows.length;
    // A partial list is NOT safe to plan from: the API's order is arbitrary, so a
    // missing page could hold a roll call between the cursor and the ones we can
    // see, and advancing past it would skip it for good. Keep the cursor; retry.
    if (!list.complete) {
      report.errors.push(`${list.error || "vote list incomplete"} — cursor kept, next run retries`);
      report.stoppedEarly = clock.expired(INGEST_RESERVE_MS);
      return finish(report, prev);
    }
    for (const row of list.rows) {
      const key = rollKeyOf(row);
      if (key) items.push({ key, voteDate: voteDateOf(row) || null, row });
    }
  } else {
    try {
      const votes = deps.senate
        ? await deps.senate()
        : await fetchSenateRollcalls({
            congress: opts.congress, limit: 250,
            stored: () => senateRollcallsFromVoteActions({ store: rawStore ?? null, congress: opts.congress, limit: 250 }),
          });
      for (const v of votes) {
        const key = rollKeyOf(v);
        if (key) items.push({ key, voteDate: v.voteDate || null, vote: v });
      }
      report.listed = items.length;
    } catch (e: any) {
      report.errors.push(`senate source: ${e?.message || String(e)} — cursor kept`);
      return finish(report, prev);
    }
  }

  const backfill = opts.backfill || null;
  if (backfill) {
    const ceiling = backfill.ceiling || null;
    if (ceiling) items = items.filter((i) => cmpRoll(i.key, ceiling) <= 0);
    let existing: Map<string, number>;
    try {
      existing = await (deps.existing || existingRollcallCounts)(opts.congress, chamber);
    } catch (e: any) {
      report.errors.push(`existing roll calls unreadable: ${e?.message || String(e)} — cursor kept`);
      return finish(report, prev);
    }
    const before = items.length;
    items = items.filter((i) => !((existing.get(rollId(i.key)) || 0) > 0));
    report.alreadyPresent = before - items.length;
  }

  const plan = planBatch(items, (i) => i.key, prev, { limit: opts.limit, fromOldest: !!backfill });
  Object.assign(report, { mode: backfill ? "backfill" : plan.mode, batchSize: plan.batch.length, retrying: plan.retrying, backlog: plan.backlog, newestListed: plan.newest });

  // 2. MEMBER POSITIONS for the batch only (House; the Senate source carries them).
  const reached: Item[] = [];
  for (const item of plan.batch) {
    if (chamber === "house") {
      if (clock.expired(INGEST_RESERVE_MS)) { report.stoppedEarly = true; break; }
      const read = await readHouseMembers({
        store: rawStore, fetch: fetchImpl, apiKey: apiKey!, chamber, congress: opts.congress,
        session: item.key.session, roll: item.key.roll,
      });
      item.vote = buildHouseRawVote(item.row, read.container, chamber);
      // The bill the feed had not attached yet, from the Clerk's roll-call XML.
      if (item.vote) item.vote = await enrichHouseVoteFromClerk(item.vote, fetchImpl, clerkYearOf);
    }
    reached.push(item);
  }

  // 3. LOAD
  const raw = reached.map((i) => i.vote).filter((v): v is RawVote => !!v);
  const overlay = deps.overlay || (async (v: RawVote[]) => (await overlayFromVoteActions(v)).votes);
  const votes = raw.length ? await overlay(raw) : [];
  const ingest = deps.ingest || ingestVotes;
  const loaded = await ingest(votes, {
    ingestActions: !!apiKey,
    // The curated seed re-applies (updates) mappings; a backfill writes nothing
    // but missing rows, so it never runs the seed.
    applyIssueSeed: backfill ? false : opts.applyIssueSeed !== false,
    deadline: opts.deadline ?? null,
    now,
    ...(backfill ? { insertOnly: true } : {}),
  });
  Object.assign(report, loaded, {
    chamber, mode: report.mode, listed: report.listed, batchSize: report.batchSize, retrying: report.retrying,
    backlog: report.backlog, newestListed: report.newestListed,
    stoppedEarly: !!(report.stoppedEarly || loaded.stoppedEarly),
    errors: [...report.errors, ...loaded.errors],
  });

  // 4. OUTCOME → CURSOR. Walk the batch in order; the first roll call the loader
  // did not reach ends the handled prefix.
  const done = new Set(loaded.rollsDone || []);
  const failed = new Map((loaded.rollsFailed || []).map((f) => [f.id, f.error]));
  const byId = new Map(votes.map((v) => [rollId({ session: v.session, roll: v.rollNumber }), v]));
  const outcome: BatchOutcome = { done: [], incomplete: [] };
  for (const item of reached) {
    const id = rollId(item.key);
    const v = byId.get(id);
    if (!item.vote || !v) { outcome.done.push({ ...item.key, voteDate: item.voteDate }); continue; } // nothing loadable — never will be
    if (failed.has(id)) { outcome.incomplete.push({ ...item.key, voteDate: item.voteDate, reason: `error: ${failed.get(id)}`.slice(0, 200) }); continue; }
    if (!done.has(id)) break; // not reached — stays ahead of the cursor
    if (!v.memberVotes?.length) {
      report.membersMissing++;
      outcome.incomplete.push({ ...item.key, voteDate: item.voteDate, reason: "no member positions yet" });
    } else {
      outcome.done.push({ ...item.key, voteDate: item.voteDate });
    }
  }
  const adv = advanceState(prev, opts.congress, outcome, new Date(now()));
  report.cursorAfter = adv.state.cursor ? { session: adv.state.cursor.session, roll: adv.state.cursor.roll } : null;
  report.retryPending = adv.state.retry.length;
  report.gaveUp = adv.gaveUp;
  report.fetched = reached.length;
  if (backfill) {
    const handled = outcome.done.length + outcome.incomplete.length;
    report.remaining = plan.backlog + Math.max(0, plan.batch.length - handled);
  }
  return finish(report, adv.state);
}


// ── Repair: House roll calls stored without their bill ───────────────────────
// Roll calls ingested before the Clerk fallback existed were stored with
// number = NULL and a measure titled by the vote question ("On Passage"), and
// every such roll call of the same question shares ONE measure row. The daily
// cursor never revisits them, so this walks them newest first, reads the bill
// from the Clerk's roll-call XML, and loads each through the normal ingestVotes
// path — whose roll-call upsert already re-points measure_id. Nothing is deleted
// (the old shared measure row is left in place), the vote question, result,
// totals and every member position are passed through unchanged, and a second
// run finds nothing to do. A roll call whose Clerk record names no bill (a
// quorum call, a Journal vote) is remembered in `checked` so it is not re-fetched
// every run. No key is needed for the Clerk; Congress.gov is used only by the
// ordinary load (measure action timeline), exactly as for a new vote.
export type RepairReport = {
  candidates: number; checked: number; repaired: number; noBill: number; fetchFailed: number;
  skippedKnown: number; packsWritten: number; stoppedEarly: boolean; errors: string[];
  rollsRepaired: string[];
};

export async function repairNumberlessHouseVotes(
  opts: { congress: number; limit?: number; deadline?: number | null; checked?: string[] },
  deps: {
    fetch?: typeof fetch; now?: () => number; ingest?: typeof ingestVotes;
    candidates?: (congress: number) => Promise<Array<{ rollcallId: number; vote: RawVote }>>;
    voters?: (rollcallIds: number[]) => Promise<string[]>;
    writePack?: (pid: string) => Promise<unknown>;
  } = {}
): Promise<{ report: RepairReport; checked: string[] }> {
  const now = deps.now || Date.now;
  const clock = budget(opts.deadline, now);
  const limit = Math.max(1, opts.limit ?? 12);
  const checked = new Set(opts.checked || []);
  const report: RepairReport = {
    candidates: 0, checked: 0, repaired: 0, noBill: 0, fetchFailed: 0, skippedKnown: 0,
    packsWritten: 0, stoppedEarly: false, errors: [], rollsRepaired: [],
  };
  const fetchImpl = fetchWithTimeout(deps.fetch || ((...a: Parameters<typeof fetch>) => fetch(...a)), FETCH_TIMEOUT_MS);

  let cands: Array<{ rollcallId: number; vote: RawVote }>;
  try {
    cands = await (deps.candidates || numberlessHouseRollcalls)(opts.congress);
  } catch (e: any) {
    report.errors.push(`numberless roll calls unreadable: ${e?.message || String(e)}`);
    return { report, checked: [...checked] };
  }
  report.candidates = cands.length;

  const fixed: Array<{ rollcallId: number; vote: RawVote }> = [];
  for (const c of cands) {
    const id = rollId({ session: c.vote.session, roll: c.vote.rollNumber });
    if (checked.has(id)) { report.skippedKnown++; continue; }
    if (report.checked >= limit) break;
    if (clock.expired(INGEST_RESERVE_MS + 4000)) { report.stoppedEarly = true; break; }
    report.checked++;
    const clerk = await fetchClerkRoll(fetchImpl, clerkYearOf(c.vote), c.vote.rollNumber);
    if (!clerk) { report.fetchFailed++; continue; } // not remembered: retried next run
    const next = applyClerkLegis(c.vote, clerk);
    if (!next.measure.number) { checked.add(id); report.noBill++; continue; }
    fixed.push({ rollcallId: c.rollcallId, vote: next });
  }

  if (fixed.length) {
    const ingest = deps.ingest || ingestVotes;
    const loaded = await ingest(fixed.map((f) => f.vote), {
      ingestActions: !!process.env.CONGRESS_GOV_API_KEY, deadline: opts.deadline ?? null, now,
    });
    report.errors.push(...loaded.errors);
    const done = new Set(loaded.rollsDone || []);
    const ok = fixed.filter((f) => done.has(rollId({ session: f.vote.session, roll: f.vote.rollNumber })));
    const failed = new Set((loaded.rollsFailed || []).map((x) => x.id));
    report.repaired = ok.filter((f) => !failed.has(rollId({ session: f.vote.session, roll: f.vote.rollNumber }))).length;
    report.rollsRepaired = ok.map((f) => rollId({ session: f.vote.session, roll: f.vote.rollNumber }));
    // The members who voted on a repaired roll call have a pack that names the old
    // measure. Rewrite what the time allows; the rest rebuild lazily on read.
    try {
      const pids = await (deps.voters || votersOfRollcalls)(ok.map((f) => f.rollcallId));
      resetMappingVersionMemo();
      for (const pid of pids) {
        if (clock.expired(PACK_RESERVE_MS)) { report.stoppedEarly = true; break; }
        try { await (deps.writePack || writeMemberPack)(pid); report.packsWritten++; }
        catch (e: any) { report.errors.push(`pack ${pid}: ${e?.message || String(e)}`); }
      }
    } catch (e: any) { report.errors.push(`packs: ${e?.message || String(e)}`); }
  }
  return { report, checked: [...checked] };
}

// Newest first. Numberless = the measure the roll call points at has no number and
// is a plain bill-typed row (amendments and nominations are never touched).
async function numberlessHouseRollcalls(congress: number): Promise<Array<{ rollcallId: number; vote: RawVote }>> {
  const rows = await db
    .select({
      id: vrRollcalls.id, congress: vrRollcalls.congress, session: vrRollcalls.session, roll: vrRollcalls.rollNumber,
      voteDate: vrRollcalls.voteDate, question: vrRollcalls.question, actionType: vrRollcalls.actionType,
      result: vrRollcalls.result, requiredMajority: vrRollcalls.requiredMajority, totals: vrRollcalls.totals,
      sourceUrl: vrRollcalls.sourceUrl, sourceLabel: vrRollcalls.sourceLabel, mTitle: vrMeasures.title,
    })
    .from(vrRollcalls)
    .innerJoin(vrMeasures, eq(vrRollcalls.measureId, vrMeasures.id))
    .where(and(
      eq(vrRollcalls.chamber, "house"), eq(vrRollcalls.congress, congress),
      sql`${vrMeasures.number} IS NULL`, sql`${vrRollcalls.rollNumber} IS NOT NULL`,
      notInArray(vrMeasures.measureType, ["amendment", "nomination", "litigation"]),
    ))
    .orderBy(desc(vrRollcalls.voteDate))
    .limit(400);
  return rows.map((r) => ({
    rollcallId: r.id,
    vote: {
      chamber: "house", congress: r.congress as number, session: (r.session ?? 1) as number, rollNumber: r.roll as number,
      voteDate: new Date(r.voteDate as any).toISOString(), question: r.question, actionType: r.actionType,
      result: r.result, requiredMajority: r.requiredMajority || "simple", totals: (r.totals || {}) as Record<string, number>,
      sourceUrl: r.sourceUrl, sourceLabel: r.sourceLabel || "U.S. House Clerk",
      measure: {
        measureType: "bill", number: null, title: r.mTitle, congress: r.congress as number, chamber: "house",
        sourceUrl: `https://www.congress.gov/roll-call-vote/${r.congress}/house/${r.roll}`, sourceLabel: "Congress.gov",
      },
      memberVotes: [],
    } as RawVote,
  }));
}

async function votersOfRollcalls(ids: number[]): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await db.selectDistinct({ pid: vrMemberVotes.politicianId }).from(vrMemberVotes).where(inArray(vrMemberVotes.rollcallId, ids));
  return rows.map((r) => r.pid);
}
