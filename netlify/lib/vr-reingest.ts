// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — one-shot re-ingest of a single roll call or a single bill
// ─────────────────────────────────────────────────────────────────────────────
// Backs POST /api/vr-ingest/reingest (bearer-gated). Runs ONE item through the
// same INSERT-ONLY load the backfill uses (ingestVotes with insertOnly: true):
// a missing measure, roll call or member vote is created; nothing that already
// exists is updated. No cursor is read or moved, and the curated seed is not run.
//
//   { "rollcall": "house:119:1:123" }   (chamber:congress:session:roll; also
//                                        119:house:1:123 or house/119/1/123)
//   { "bill": "H.R. 1234", "congress": 119 }
//        every recorded vote on the bill's Congress.gov action list
//
// House roll calls are read exactly as the daily ingest reads them: the
// Congress.gov vote record, member positions from the raw store first
// (raw-ingest-votes) and Congress.gov second, then member positions from
// pdx_vote_actions wherever it holds the roll call. Senate roll calls come from
// the Senate source layer (curated seed + stored senate.gov XML); one it does
// not hold is reported, not invented.
//
// REFRESH (House roll call only; { "rollcall": "house:119:2:329", "refresh": true }):
// the repair for a roll call that was stored from an INCOMPLETE read — Congress.gov
// had not finished publishing it (a member missing, the bill number not yet attached)
// and the daily cursor never revisits a roll call it has finished. It
//   • reads the roll call LIVE from Congress.gov, skipping the stored raw payload
//     (the daily read prefers that payload, which is the stale copy);
//   • compares it with the stored row using the parity check's own comparison and
//     returns the differences — and, unless the body also says "write": true, STOPS
//     THERE (a dry run: nothing is written);
//   • with "write": true runs the same upsert the daily ingest uses, so the totals,
//     result, measure link and member positions are brought up to the live record and
//     missing member votes are added. Nothing is deleted; the measure the roll call
//     used to point at is left in place. A roll call that already matches, one that is
//     not stored (use the plain re-ingest), and a live read without member positions
//     are all refused rather than written.
// Idempotent: a second write finds nothing different and writes nothing.

import { getStore } from "@netlify/blobs";
import { buildHouseRawVote, ingestVotes, loadMemberMap, type RawVote } from "./vr-ingest.js";
import { readHouseMembers } from "./vr-house-members-source.js";
import { fetchSenateRollcalls } from "./vr-senate-source.js";
import { overlayFromVoteActions, senateRollcallsFromVoteActions } from "./vr-vote-source-db.js";
import { RAW_VOTES_STORE_NAME, type RawStore } from "./vote-actions-core.js";
import { canonicalMeasureNumber, splitMeasureNumber } from "./vr-normalize.js";
import { fetchWithTimeout, rollId } from "./vr-ingest-cursor.js";
import { compareRollcall, type StoredRollcall } from "./vr-health.js";
import { dbLoadRollcall } from "./vr-health-run.js";

const API = "https://api.congress.gov/v3";
const MAX_BILL_ROLLCALLS = 25;

export type RollcallRef = { chamber: "house" | "senate"; congress: number; session: number; roll: number };

export function parseRollcallRef(input: unknown): RollcallRef | null {
  const parts = String(input ?? "").trim().toLowerCase().split(/[\s:/,-]+/).filter(Boolean);
  if (parts.length !== 4) return null;
  const ci = parts.findIndex((p) => p === "house" || p === "senate");
  if (ci !== 0 && ci !== 1) return null;
  const chamber = parts[ci] as "house" | "senate";
  const nums = parts.filter((_, i) => i !== ci).map(Number);
  const [congress, session, roll] = nums;
  if (![congress, session, roll].every((n) => Number.isInteger(n) && n > 0)) return null;
  if (congress < 80 || congress > 200 || session > 3) return null;
  return { chamber, congress, session, roll };
}

export type ReingestDeps = {
  fetch?: typeof fetch;
  apiKey?: string | null;
  rawStore?: RawStore | null;
  senate?: (congress: number) => Promise<RawVote[]>;
  overlay?: (votes: RawVote[]) => Promise<RawVote[]>;
  ingest?: typeof ingestVotes;
  deadline?: number | null;
  fetchTimeoutMs?: number;
  // Refresh mode (House roll call): see the header. `write` is false unless set.
  refresh?: boolean;
  write?: boolean;
  readStored?: (ref: RollcallRef) => Promise<StoredRollcall | null>;
  memberMap?: Record<string, string>;
};

function resolveDeps(deps: ReingestDeps) {
  let rawStore = deps.rawStore;
  if (rawStore === undefined) {
    try { rawStore = getStore(RAW_VOTES_STORE_NAME) as unknown as RawStore; } catch { rawStore = null; }
  }
  const apiKey = deps.apiKey !== undefined ? deps.apiKey : process.env.CONGRESS_GOV_API_KEY || null;
  const fetchImpl = fetchWithTimeout(deps.fetch || ((...a: Parameters<typeof fetch>) => fetch(...a)), deps.fetchTimeoutMs ?? 8000);
  const senate = deps.senate || ((congress: number) => fetchSenateRollcalls({
    congress, limit: 250,
    stored: () => senateRollcallsFromVoteActions({ store: rawStore ?? null, congress, limit: 250 }),
  }));
  const overlay = deps.overlay || (async (v: RawVote[]) => (await overlayFromVoteActions(v)).votes);
  return { rawStore: rawStore ?? null, apiKey, fetchImpl, senate, overlay, ingest: deps.ingest || ingestVotes };
}

type Resolved = { ref: RollcallRef; vote: RawVote | null; source: string; note?: string };

async function readRollcall(ref: RollcallRef, d: ReturnType<typeof resolveDeps>, senateCache: Map<number, RawVote[]>, live = false): Promise<Resolved> {
  if (ref.chamber === "senate") {
    if (!senateCache.has(ref.congress)) senateCache.set(ref.congress, await d.senate(ref.congress));
    const v = senateCache.get(ref.congress)!.find((x) => x.session === ref.session && x.rollNumber === ref.roll) || null;
    return { ref, vote: v, source: "senate_source", ...(v ? {} : { note: "not held by the Senate source (curated seed / stored senate.gov XML)" }) };
  }
  if (!d.apiKey) return { ref, vote: null, source: "none", note: "CONGRESS_GOV_API_KEY not configured" };
  const base = `${API}/house-vote/${ref.congress}/${ref.session}/${ref.roll}`;
  let detail: any = null, note: string | undefined;
  try {
    const res = await d.fetchImpl(`${base}?format=json&api_key=${encodeURIComponent(d.apiKey)}`, { headers: { accept: "application/json" } });
    if (res.ok) detail = (await res.json())?.houseRollCallVote || null;
    else note = `vote record HTTP ${res.status}`;
  } catch (e: any) { note = `vote record: ${e?.message || e}`; }
  // `live`: skip the stored raw payload (refresh reads exactly what Congress.gov holds now).
  const read = await readHouseMembers({ store: live ? null : d.rawStore, fetch: d.fetchImpl, apiKey: d.apiKey, chamber: "house", congress: ref.congress, session: ref.session, roll: ref.roll });
  if (!detail && !read.container) return { ref, vote: null, source: read.source, note: note || read.note || "nothing returned" };
  const row = { congress: ref.congress, sessionNumber: ref.session, rollCallNumber: ref.roll, ...(detail || {}), url: detail?.url || base };
  const vote = buildHouseRawVote(row, read.container, "house");
  return { ref, vote, source: read.source, ...(vote ? {} : { note: "could not be normalized (no date or source on the record)" }) };
}

function compact(report: any) {
  return {
    fetched: report.fetched, skipped: report.skipped,
    measuresInserted: report.measuresInserted ?? 0, rollcallsInserted: report.rollcallsInserted ?? 0,
    memberVotesInserted: report.memberVotesInserted ?? 0, membersUnmapped: report.membersUnmapped,
    actionsUpserted: report.actionsUpserted, issuesProposed: report.issuesProposed, packsWritten: report.packsWritten,
    rollsDone: report.rollsDone || [], rollsFailed: report.rollsFailed || [], errors: (report.errors || []).slice(0, 20),
  };
}

async function load(resolved: Resolved[], d: ReturnType<typeof resolveDeps>, deadline: number | null | undefined) {
  const raw = resolved.map((r) => r.vote).filter((v): v is RawVote => !!v);
  const votes = raw.length ? await d.overlay(raw) : [];
  // The normal insert-only path (the backfill's): never updates an existing row.
  const report = votes.length
    ? await d.ingest(votes, { insertOnly: true, applyIssueSeed: false, ingestActions: !!d.apiKey, deadline: deadline ?? null })
    : null;
  return {
    items: resolved.map((r) => ({
      rollcall: `${r.ref.chamber}:${r.ref.congress}:${r.ref.session}:${r.ref.roll}`,
      found: !!r.vote, source: r.source, memberPositions: r.vote?.memberVotes?.length ?? 0,
      loaded: !!report?.rollsDone?.includes(rollId({ session: r.ref.session, roll: r.ref.roll })),
      ...(r.note ? { note: r.note } : {}),
    })),
    report: report ? compact(report) : null,
  };
}

// Refresh one stored House roll call from the live record: dry run by default.
async function refreshRollcall(ref: RollcallRef, deps: ReingestDeps) {
  const d = resolveDeps(deps);
  const item = `${ref.chamber}:${ref.congress}:${ref.session}:${ref.roll}`;
  const refused = (note: string, extra: Record<string, unknown> = {}) =>
    ({ kind: "rollcall-refresh", item, dryRun: !deps.write, wrote: false, refused: true, note, ...extra });
  if (ref.chamber !== "house") return refused("refresh reads Congress.gov, which has no Senate vote resource — House roll calls only");
  const resolved = await readRollcall(ref, d, new Map(), true);
  const live = resolved.vote;
  if (!live) return refused(resolved.note || "Congress.gov returned nothing usable for this roll call", { source: resolved.source });
  if (!live.memberVotes?.length) {
    return refused("the live read has no member positions yet — writing it would zero the totals; try again later", { source: resolved.source });
  }
  const stored = await (deps.readStored || dbLoadRollcall)(ref);
  if (!stored) return refused("this roll call is not stored — use the plain re-ingest (it creates what is missing)", { source: resolved.source });
  const voted = (await d.overlay([live]))[0] || live;
  const memberMap = deps.memberMap || (await loadMemberMap());
  const diff = compareRollcall(stored, voted, memberMap);
  const out = {
    kind: "rollcall-refresh", item, source: resolved.source, dryRun: !deps.write,
    live: { totals: voted.totals, result: voted.result, measureNumber: voted.measure?.number ?? null, memberPositions: voted.memberVotes.length },
    stored: { totals: stored.totals, result: stored.result, measureNumber: stored.measureNumber, memberCells: Object.keys(stored.memberVotes).length },
    status: diff.status, mismatches: diff.mismatches,
  };
  if (diff.status === "match") return { ...out, wrote: false, note: "stored row already matches the live record — nothing to write" };
  if (!deps.write) return { ...out, wrote: false, note: "dry run — send \"write\": true to bring the stored row up to the live values above (nothing is deleted; a stored question is never replaced)" };
  // The daily ingest's own upsert (insertOnly: false): totals/result/measure link are
  // updated, member votes inserted or corrected. The curated issue seed is not run.
  const report = await d.ingest([voted], { applyIssueSeed: false, ingestActions: !!d.apiKey, deadline: deps.deadline ?? null });
  return {
    ...out, wrote: true,
    loaded: !!report?.rollsDone?.includes(rollId({ session: ref.session, roll: ref.roll })),
    report: compact(report),
  };
}

export async function reingestRollcall(ref: RollcallRef, deps: ReingestDeps = {}) {
  if (deps.refresh) return refreshRollcall(ref, deps);
  const d = resolveDeps(deps);
  const resolved = await readRollcall(ref, d, new Map());
  return { kind: "rollcall", ...(await load([resolved], d, deps.deadline)) };
}

// Every recorded vote on a bill's (or amendment's) Congress.gov action list.
export function recordedVotesFromActions(actions: any[]): RollcallRef[] {
  const out = new Map<string, RollcallRef>();
  for (const a of actions || []) {
    for (const rv of a?.recordedVotes || []) {
      const chamber = String(rv?.chamber || "").toLowerCase();
      const ref = parseRollcallRef(`${chamber}:${rv?.congress}:${rv?.sessionNumber}:${rv?.rollNumber}`);
      if (ref) out.set(`${ref.chamber}:${ref.congress}:${ref.session}:${ref.roll}`, ref);
    }
  }
  return [...out.values()].sort((a, b) => a.congress - b.congress || a.chamber.localeCompare(b.chamber) || a.session - b.session || a.roll - b.roll);
}

export async function reingestBill(input: { bill: string; congress: number }, deps: ReingestDeps = {}) {
  const d = resolveDeps(deps);
  const number = canonicalMeasureNumber(input.bill);
  const split = splitMeasureNumber(number);
  if (!split) return { ok: false as const, status: 400, error: `"${input.bill}" is not a bill or amendment number (e.g. "H.R. 1234", "S.J.Res. 7", "H.Amdt. 12")` };
  if (!d.apiKey) return { ok: false as const, status: 503, error: "CONGRESS_GOV_API_KEY not configured — a bill's roll calls cannot be listed" };
  const path = /amdt$/.test(split.billType) ? "amendment" : "bill";
  const url = `${API}/${path}/${input.congress}/${split.billType}/${split.num}/actions?format=json&limit=250&api_key=${encodeURIComponent(d.apiKey)}`;
  let actions: any[] = [];
  try {
    const res = await d.fetchImpl(url, { headers: { accept: "application/json" } });
    if (res.status === 404) return { ok: false as const, status: 404, error: `${number} (${input.congress}th Congress) was not found on Congress.gov` };
    if (!res.ok) return { ok: false as const, status: 502, error: `Congress.gov actions HTTP ${res.status}` };
    actions = (await res.json())?.actions || [];
  } catch (e: any) {
    return { ok: false as const, status: 502, error: `Congress.gov actions: ${e?.message || e}` };
  }
  const refs = recordedVotesFromActions(actions);
  const truncated = refs.length > MAX_BILL_ROLLCALLS;
  const senateCache = new Map<number, RawVote[]>();
  const resolved: Resolved[] = [];
  for (const ref of refs.slice(0, MAX_BILL_ROLLCALLS)) {
    if (deps.deadline != null && Date.now() > deps.deadline) break;
    resolved.push(await readRollcall(ref, d, senateCache));
  }
  return {
    ok: true as const, kind: "bill", bill: number, congress: input.congress,
    recordedVotes: refs.length, truncated, ...(await load(resolved, d, deps.deadline)),
  };
}
