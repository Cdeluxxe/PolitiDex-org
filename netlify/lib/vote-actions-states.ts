// ─────────────────────────────────────────────────────────────────────────────
// Action layer — state legislature roll calls (Open States), the state lane
// ─────────────────────────────────────────────────────────────────────────────
// WHY. Formal-vote coverage counts sitting legislators with at least one roll
// call on file (vr_member_votes ∪ pdx_vote_actions). The federal lanes cover
// Congress; the only state record was Utah's hand-curated floor record. So
// almost every one of the ~4,275 sitting state legislators on the roster had
// no roll call at all — not a matching failure, there was simply no pipeline.
//
// WHAT THIS DOES. Pages through each state's most recent legislative sessions
// on the Open States API v3 (/bills?include=votes), keeps the FLOOR roll calls
// (lower / upper chamber; Nebraska's unicameral counts as senate), and writes
// one raw row per member per roll call into pdx_vote_actions — the same table,
// the same row shape and the same upsert the federal vote-actions cron uses —
// with jurisdiction = the state's two-letter code.
//
// WHO IS WHO. Open States attaches its own person id (ocd-person/<uuid>) to
// each voter it recognises. db/openstates-person-map-2026-12.json maps those
// ids to roster ids (one clean name + state + chamber match, built offline by
// scripts/build-openstates-person-map-2026-12.mjs). A voter with no id, or an
// id the map does not hold, is kept with politician_id NULL — never guessed
// from the printed name (the only exceptions are the hand-reviewed entries in
// NAME_ONLY_ALIASES).
//
// WHAT IT NEVER DOES. No pdx_action_bills row is written for a state bill, so
// the publish gate (vote-actions-publish.ts, rule bill_record) holds every state
// roll call off public pages, and the federal cron's bill-text refresh and
// re-tag loops (which read pdx_action_bills) never see a state bill. The federal
// readers in vote-actions-db.ts, the vr overlay / reconcile and vr-derive all
// filter jurisdiction = 'us'. No score, stance, Locker item or vr_* row is
// written; no promotion is touched. Topic tags come from the same text tagger
// (tagMeasure) over the bill's own title and Open States subjects.
//
// ROW KEYS. pdx_vote_actions keys a roll call by (jurisdiction, chamber,
// congress, session, roll_number) — integers built for Congress. For a state
// roll call: congress = the vote's calendar year (≥ 1990, so it can never equal
// a Congress number), and session / roll_number are two 28-bit slices of the
// Open States vote UUID, so the key is stable across re-reads and two votes
// cannot share it in practice (56 bits). The raw payload (Blobs
// "raw-state-votes", key in raw_ref) keeps the Open States vote id itself.
//
// BUDGET. Free Open States keys allow 10 requests a minute and 250 a day
// (resets midnight UTC). Every request is RESERVED in the state doc before it
// is sent (conditional write on the doc's etag: two runs cannot spend the same
// slot; an unwritable doc means no request — fail closed). Default 200 a day
// (switch PDX_STATE_VOTES_DAILY_REQUESTS), at most 3 per run, ≥ 6.5 s apart.
//
// Pure: no database, no Blobs, no network of its own. Everything comes in
// through RunDeps (netlify/functions/vote-actions-states-cron.mts wires it).
import { tagMeasure, classifyVote, type VoteRow } from "./vote-actions-core.js";

export const STATE_LANE_VERSION = "va-states-v1";
export const STATES_STORE_NAME = "state-votes";
export const STATES_DOC_KEY = "state.json";
export const RAW_STATE_VOTES_STORE_NAME = "raw-state-votes";
export const API_BASE = "https://v3.openstates.org";
export const DEFAULT_DAILY_REQUESTS = 200;
export const REQUESTS_PER_RUN = 3;
export const MIN_GAP_MS = 6_500;          // 10 requests a minute on a free key
export const RUN_BUDGET_MS = 22_000;      // scheduled functions stop at ~30 s
export const FETCH_TIMEOUT_MS = 8_000;
export const PER_PAGE = 20;               // the API's maximum
export const PAGES_PER_VISIT = 2;         // pages read from one state before moving on
export const MAX_PAGE = 40;               // deepest page of one session before starting over
export const SESSIONS_BACK = 3;           // newest started sessions worked per state
export const SESSIONS_TTL_DAYS = 30;
export const RUNS_KEPT = 20;
export const ALL_STATES = ["al","ak","az","ar","ca","co","ct","de","fl","ga","hi","id","il","in","ia","ks","ky","la","me","md","ma","mi","mn","ms","mo","mt","ne","nv","nh","nj","nm","ny","nc","nd","oh","ok","or","pa","ri","sc","sd","tn","tx","ut","vt","va","wa","wv","wi","wy"];

export type PersonMap = Record<string, { pid: string; state?: string; chamber?: string; name?: string }>;
export type StateCursor = {
  sessions: string[] | null; sessions_at: string | null; session_idx: number; page: number; visit_pages: number;
  rolls: number; rows: number; mapped_rows: number; pids: string[]; last_at: string | null; last_error: string | null; cycles: number;
};
export type StatesDoc = {
  version: string;
  budget: { day: string; used: number };
  idx: number;
  states: Record<string, StateCursor>;
  runs: RunSummary[];
};
export type RunSummary = {
  at: string; finished_at: string; requests: number; states: string[]; rolls: number; rows: number; inserted: number;
  revised: number; mapped_rows: number; skipped: Record<string, number>; errors: string[]; stopped_by: string;
};

// ── small pure helpers ───────────────────────────────────────────────────────
const str = (v: unknown) => String(v ?? "").trim();
export const jurisdictionId = (st: string) => `ocd-jurisdiction/country:us/state:${st.toLowerCase()}/government`;
export const dayKey = (now: Date) => now.toISOString().slice(0, 10);   // UTC: Open States resets at midnight UTC

/** Configured states: PDX_STATE_VOTES_STATES ("ga,pa,ny") or all 50. Unknown codes are dropped. */
export function statesFromEnv(raw: unknown): string[] {
  const list = str(raw).toLowerCase().split(/[\s,]+/).filter(Boolean);
  const ok = list.filter((s, i) => ALL_STATES.includes(s) && list.indexOf(s) === i);
  return ok.length ? ok : ALL_STATES.slice();
}

/** PDX_STATE_VOTES_DAILY_REQUESTS → whole number in [1, 5000], else the default. */
export function dailyLimitFromEnv(raw: unknown): number {
  const n = Number(str(raw));
  return Number.isInteger(n) && n >= 1 && n <= 5000 ? n : DEFAULT_DAILY_REQUESTS;
}

/** The roll-call key parts from an Open States vote id ("ocd-vote/<uuid>"), or null. */
export function voteKeyParts(id: unknown): { session: number; roll: number; uuid: string } | null {
  const m = /^ocd-vote\/([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})$/i.exec(str(id));
  if (!m) return null;
  const hex = (m[1] + m[2] + m[3] + m[4] + m[5]).toLowerCase();
  return { session: parseInt(hex.slice(0, 7), 16), roll: parseInt(hex.slice(7, 14), 16), uuid: hex };
}

/** "ga-2025_26-hb123": state, session and the bill identifier, lower-case, no spaces. */
export function stateBillKey(st: string, session: unknown, identifier: unknown): string | null {
  const s = str(session).toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
  const b = str(identifier).toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (!s || !b) return null;
  return `${st.toLowerCase()}-${s}-${b}`;
}

/**
 * An Open States vote option → one of the four stored values. Absent / excused
 * / not voting are all "did not vote" (not_voting); abstain is recorded as
 * present (a recorded non-vote, the federal "Present"). The original word is
 * kept in vote_raw. "other" and anything unknown → null: that member's row is
 * skipped rather than flattened into a value it may not mean.
 */
export function stateVoteValue(option: unknown): VoteRow["vote"] | null {
  const s = str(option).toLowerCase();
  if (s === "yes" || s === "yea" || s === "aye") return "yes";
  if (s === "no" || s === "nay") return "no";
  if (s === "abstain" || s === "present") return "present";
  if (s === "not voting" || s === "absent" || s === "excused" || s === "not_voting") return "not_voting";
  return null;
}

/** "house" | "senate" for a floor vote; null for committees and anything else. */
export function floorChamber(org: any, st: string): "house" | "senate" | null {
  const c = str(org?.classification).toLowerCase();
  if (c === "lower") return "house";
  if (c === "upper") return "senate";
  if (c === "legislature" && st.toLowerCase() === "ne") return "senate";
  return null;
}

const EXPLICIT_MOTION = /\b(pass|passage|third reading|final reading|final passage|concur|adopt|veto|override|amend|motion|reconsider|table|recommit|cloture|confirm)/i;
/**
 * Vote kind from Open States' own motion classification first, then the
 * federal classifier over the motion text — but only when the text names the
 * decision (the federal catch-all reads any text as passage; a state motion
 * like "Second Reading" or "Do Pass" is not that, so it stays unknown).
 */
export function stateVoteKind(ev: any): { voteKind: string; isProcedural: boolean | null } {
  const cls: string[] = Array.isArray(ev?.motion_classification) ? ev.motion_classification.map((x: any) => str(x).toLowerCase()) : [];
  if (cls.includes("veto-override")) return { voteKind: "veto_override", isProcedural: false };
  if (cls.includes("amendment-passage") || cls.includes("amendment-amendment-passage")) return { voteKind: "amendment", isProcedural: false };
  if (cls.includes("passage") || cls.includes("reading-3")) return { voteKind: "passage", isProcedural: false };
  const text = str(ev?.motion_text);
  if (!text || !EXPLICIT_MOTION.test(text)) return { voteKind: "unknown", isProcedural: null };
  return classifyVote(text, "bill");
}

function voteDateIso(v: unknown): string | null {
  const s = str(v);
  if (!s) return null;
  const t = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00Z` : s);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

const sourceUrlOf = (ev: any, bill: any) => {
  const srcs = Array.isArray(ev?.sources) ? ev.sources : [];
  const u = srcs.map((x: any) => str(x?.url)).find((x: string) => /^https?:\/\//.test(x));
  return u || str(bill?.openstates_url) || `https://openstates.org/`;
};

export type ParsedRoll = { key: string; voteId: string; rows: VoteRow[]; payload: any; mappedRows: number; pids: string[] };
export type ParseResult = { rolls: ParsedRoll[]; skipped: Record<string, number> };

/**
 * One Open States bill (with include=votes) → its floor roll calls as
 * pdx_vote_actions rows. Pure. `rawRefFor(voteUuid)` gives the raw_ref the
 * caller will store the payload under (null when no raw store).
 */
/**
 * NAME-ONLY VOTERS, reviewed by hand. Open States prints a few members with no
 * ocd-person id, only a surname with the district the journal adds. Each entry
 * below was checked against the official roster (one member, one seat) and the
 * Legislature's own vote pages. Keyed by state, then by the stored memberId
 * ("<chamber>:<printed name, lower case>"). Nothing else is ever matched by name.
 * A substitute is never listed here.
 */
export const NAME_ONLY_ALIASES: Record<string, Record<string, string>> = {
  ID: {
    "house:crane(12)": "crane_id",          // Jaron Crane, House LD 12
    "house:crane(13)": "brent_crane_id",    // Brent Crane, House LD 13
    "house:tanner(13)": "tanner_id",        // Steve Tanner, House LD 13
    "house:tanner(14)": "josh_tanner_id",   // Josh Tanner, House LD 14
    "house:haws": "henderson_haws_id",      // Annie Henderson Haws, House LD 16
  },
  CO: {
    "house:garcia": "garcia_co",            // Lorena García, House HD 35 (Lori Garcia Sander is printed "Garcia Sander")
    "senate:president": "james_coleman",    // James Coleman, President of the Senate, SD 33
  },
};

export function rollsFromBill(bill: any, st: string, map: PersonMap, rawRefFor: (uuid: string) => string | null = () => null): ParseResult {
  const skipped: Record<string, number> = {};
  const skip = (why: string, n = 1) => { skipped[why] = (skipped[why] || 0) + n; };
  const rolls: ParsedRoll[] = [];
  const ST = st.toUpperCase();
  const billKey = stateBillKey(st, bill?.session, bill?.identifier);
  const events = Array.isArray(bill?.votes) ? bill.votes : [];
  if (!billKey) { if (events.length) skip("bill without a session or identifier", events.length); return { rolls, skipped }; }
  const classification: string[] = Array.isArray(bill?.classification) ? bill.classification : [];
  const measureType = classification.some((c) => /resolution/i.test(c)) ? "resolution" : "bill";
  const subjects: string[] = Array.isArray(bill?.subject) ? bill.subject.map(str).filter(Boolean) : [];
  const tags = tagMeasure({ measureType, title: str(bill?.title), subjects, summary: subjects.join("; ") });
  for (const ev of events) {
    const chamber = floorChamber(ev?.organization, st);
    if (!chamber) { skip("not a floor vote (committee or other body)"); continue; }
    const parts = voteKeyParts(ev?.id);
    if (!parts) { skip("vote without an Open States vote id"); continue; }
    const voteDate = voteDateIso(ev?.start_date);
    if (!voteDate) { skip("vote without a date"); continue; }
    const year = Number(voteDate.slice(0, 4));
    if (!(year >= 1990 && year <= 2100)) { skip("vote date out of range"); continue; }
    const members = Array.isArray(ev?.votes) ? ev.votes : [];
    if (!members.length) { skip("vote without a member list"); continue; }
    const kind = stateVoteKind(ev);
    const rawRef = rawRefFor(parts.uuid);
    const seen = new Set<string>();
    const rows: VoteRow[] = [];
    const pids = new Set<string>();
    let mappedRows = 0;
    for (const m of members) {
      const vote = stateVoteValue(m?.option);
      if (!vote) { skip("member vote word outside yes / no / present / not voting"); continue; }
      const osId = str(m?.voter?.id);
      const name = str(m?.voter_name) || str(m?.voter?.name) || null;
      const scheme = /^ocd-person\//.test(osId) ? "openstates" : "openstates-name";
      const memberId = scheme === "openstates" ? osId : `${chamber}:${str(name).toLowerCase()}`;
      if (scheme === "openstates-name" && !name) { skip("member with neither an id nor a name"); continue; }
      if (seen.has(`${scheme}|${memberId}`)) { skip("member listed twice on one roll call"); continue; }
      seen.add(`${scheme}|${memberId}`);
      const hit = scheme === "openstates" ? map[osId] : undefined;
      // A mapped id must also be in this state (a map row from another state is never used).
      const pid = hit && (!hit.state || hit.state.toUpperCase() === ST) ? hit.pid
        : scheme === "openstates-name" ? (NAME_ONLY_ALIASES[ST]?.[memberId] ?? null) : null;
      if (pid) { mappedRows++; pids.add(pid); }
      rows.push({
        jurisdiction: st.toLowerCase(), chamber, congress: year, session: parts.session, rollNumber: parts.roll, voteDate,
        billKey, parentBillKey: null, measureNumber: str(bill?.identifier) || null, politicianId: pid,
        memberIdScheme: scheme, memberId, bioguideId: null, memberName: name,
        party: str(m?.voter?.party) || null, state: ST, vote, voteRaw: str(m?.option), question: str(ev?.motion_text) || null,
        voteKind: kind.voteKind, isProcedural: kind.isProcedural, result: str(ev?.result) || null, topicTags: tags.tags,
        taggerVersion: tags.version, sourceUrl: sourceUrlOf(ev, bill), sourceLabel: `Open States (${ST} Legislature record)`, rawRef,
      });
    }
    if (!rows.length) { skip("roll call with no usable member rows"); continue; }
    rolls.push({
      key: `${st.toLowerCase()}|${chamber}|${year}|${parts.session}|${parts.roll}`, voteId: str(ev.id), rows, mappedRows, pids: [...pids],
      payload: {
        kind: "openstates_vote", lane: STATE_LANE_VERSION, state: ST,
        bill: { id: bill?.id ?? null, identifier: bill?.identifier ?? null, session: bill?.session ?? null, title: bill?.title ?? null, classification, subject: subjects, openstates_url: bill?.openstates_url ?? null },
        vote: ev,
      },
    });
  }
  return { rolls, skipped };
}

/** The newest `n` sessions that have started (start_date ≤ today), newest first. */
export function pickSessions(sessions: any[], now: Date, n = SESSIONS_BACK): string[] {
  const today = dayKey(now);
  const list = Array.isArray(sessions) ? sessions : [];
  // A jurisdiction that lists no start dates at all: Open States lists sessions
  // oldest first, so take the last ones listed.
  if (list.length && !list.some((s) => /^\d{4}-\d{2}-\d{2}/.test(str(s?.start_date)))) {
    return list.map((s) => str(s?.identifier)).filter(Boolean).reverse().slice(0, n);
  }
  return list
    .filter((s) => str(s?.identifier) && /^\d{4}-\d{2}-\d{2}/.test(str(s?.start_date)) && str(s.start_date).slice(0, 10) <= today)
    .sort((a, b) => str(b.start_date).localeCompare(str(a.start_date)) || str(b.identifier).localeCompare(str(a.identifier)))
    .slice(0, n)
    .map((s) => str(s.identifier));
}

// ── the state doc ────────────────────────────────────────────────────────────
const emptyCursor = (): StateCursor => ({ sessions: null, sessions_at: null, session_idx: 0, page: 1, visit_pages: 0, rolls: 0, rows: 0, mapped_rows: 0, pids: [], last_at: null, last_error: null, cycles: 0 });
const nonNeg = (v: unknown, d = 0) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : d);

export function normaliseStatesDoc(doc: any): StatesDoc {
  if (typeof doc === "string") { try { doc = JSON.parse(doc); } catch { doc = null; } }
  const d = doc && typeof doc === "object" ? doc : {};
  const states: Record<string, StateCursor> = {};
  for (const [k, v] of Object.entries(d.states && typeof d.states === "object" ? d.states : {})) {
    if (!ALL_STATES.includes(k) || !v || typeof v !== "object") continue;
    const x: any = v;
    states[k] = {
      ...emptyCursor(),
      sessions: Array.isArray(x.sessions) ? x.sessions.map(str).filter(Boolean) : null,
      sessions_at: x.sessions_at || null,
      session_idx: nonNeg(x.session_idx), page: Math.max(1, nonNeg(x.page, 1)), visit_pages: nonNeg(x.visit_pages),
      rolls: nonNeg(x.rolls), rows: nonNeg(x.rows), mapped_rows: nonNeg(x.mapped_rows),
      pids: Array.isArray(x.pids) ? [...new Set(x.pids.map(str).filter(Boolean))] as string[] : [],
      last_at: x.last_at || null, last_error: x.last_error ? String(x.last_error).slice(0, 300) : null, cycles: nonNeg(x.cycles),
    };
  }
  return {
    version: STATE_LANE_VERSION,
    budget: { day: str(d.budget?.day), used: nonNeg(d.budget?.used) },
    idx: nonNeg(d.idx),
    states,
    runs: Array.isArray(d.runs) ? d.runs.slice(-RUNS_KEPT) : [],
  };
}

/** Requests left today. Pure. */
export function budgetLeft(doc: StatesDoc, limit: number, now: Date): number {
  const used = doc.budget.day === dayKey(now) ? doc.budget.used : 0;
  return Math.max(0, limit - used);
}

/** Totals for the dashboard. Pure. */
export function lanePids(doc: StatesDoc): string[] {
  const s = new Set<string>();
  for (const c of Object.values(doc.states)) for (const p of c.pids) s.add(p);
  return [...s];
}

// ── the run ──────────────────────────────────────────────────────────────────
export type DocStore = {
  load(): Promise<{ doc: any; etag: string | null }>;
  // Conditional write: false when the doc changed since `etag` (another run).
  save(doc: StatesDoc, etag: string | null): Promise<{ ok: boolean; etag: string | null }>;
};
export type RunDeps = {
  apiKey: string | null | undefined;
  fetch: typeof fetch;
  docs: DocStore;
  upsertVotes(rows: VoteRow[]): Promise<{ inserted: number; revised: number }>;
  rawStore?: { setJSON(key: string, value: unknown): Promise<unknown> } | null;
  personMap: PersonMap;
  states?: string[];
  dailyLimit?: number;
  requestsPerRun?: number;
  budgetMs?: number;
  gapMs?: number;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  log?: (l: string) => void;
};

export const rawKeyFor = (st: string, uuid: string, fetchedAt: string) => `openstates/${st.toLowerCase()}/${uuid}/${fetchedAt.replace(/[:.]/g, "-")}.json`;

class RateLimited extends Error { daily: boolean; constructor(msg: string, daily: boolean) { super(msg); this.daily = daily; } }

async function getJson(deps: RunDeps, url: string): Promise<any> {
  const res = await deps.fetch(url, { headers: { "X-API-KEY": String(deps.apiKey), accept: "application/json", "user-agent": "PolitiDex state-votes (+https://politidex.fyi/crawler)" }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) } as any);
  if (res.status === 429) {
    const body = await res.text().catch(() => "");
    throw new RateLimited(`Open States rate limit (HTTP 429) ${body.slice(0, 120)}`, /day|daily/i.test(body));
  }
  if (!res.ok) { const e: any = new Error(`Open States HTTP ${res.status} for ${url.replace(API_BASE, "")}`); e.status = res.status; throw e; }
  return res.json();
}

export const billsUrl = (st: string, session: string, page: number) =>
  `${API_BASE}/bills?jurisdiction=${encodeURIComponent(jurisdictionId(st))}&session=${encodeURIComponent(session)}&sort=latest_action_desc&include=votes&per_page=${PER_PAGE}&page=${page}`;
// The documented path form: the ocd id unencoded (".../jurisdictions/ocd-jurisdiction/country:us/state:nc/government").
export const sessionsUrl = (st: string) => `${API_BASE}/jurisdictions/${jurisdictionId(st)}?include=legislative_sessions`;

export async function runStatesLane(deps: RunDeps): Promise<{ summary: RunSummary; doc: StatesDoc | null }> {
  const now = deps.now ?? (() => new Date());
  const log = deps.log ?? ((l: string) => console.log(l));
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const started = now();
  const t0 = started.getTime();
  const budgetMs = deps.budgetMs ?? RUN_BUDGET_MS;
  const gapMs = deps.gapMs ?? MIN_GAP_MS;
  const limit = deps.dailyLimit ?? DEFAULT_DAILY_REQUESTS;
  const perRun = deps.requestsPerRun ?? REQUESTS_PER_RUN;
  const states = deps.states && deps.states.length ? deps.states : ALL_STATES;
  const summary: RunSummary = { at: started.toISOString(), finished_at: started.toISOString(), requests: 0, states: [], rolls: 0, rows: 0, inserted: 0, revised: 0, mapped_rows: 0, skipped: {}, errors: [], stopped_by: "done" };
  const finish = (why: string) => { summary.stopped_by = why; summary.finished_at = now().toISOString(); return summary; };
  if (!deps.apiKey) return { summary: finish("no OPENSTATES_API_KEY"), doc: null };

  let loaded: { doc: any; etag: string | null };
  try { loaded = await deps.docs.load(); }
  catch (e: any) { summary.errors.push(`state doc unreadable — ${e?.message || e}`); return { summary: finish("state doc unreadable"), doc: null }; }
  const doc = normaliseStatesDoc(loaded.doc);
  let etag = loaded.etag;
  const save = async (): Promise<boolean> => {
    try {
      const r = await deps.docs.save(doc, etag);
      if (!r.ok) return false;
      etag = r.etag;
      return true;
    } catch (e: any) { summary.errors.push(`state doc not saved — ${e?.message || e}`); return false; }
  };
  const advanceState = () => { doc.idx = (doc.idx + 1) % states.length; };

  let lastRequestAt = 0;
  for (let i = 0; i < perRun; i++) {
    if (now().getTime() - t0 > budgetMs - FETCH_TIMEOUT_MS) { finish("time budget"); break; }
    if (budgetLeft(doc, limit, now()) <= 0) { finish("daily request budget used"); break; }
    const st = states[doc.idx % states.length];
    const cur = doc.states[st] ||= emptyCursor();
    const sessionsStale = !cur.sessions || !cur.sessions_at || now().getTime() - Date.parse(cur.sessions_at) > SESSIONS_TTL_DAYS * 86_400_000;
    // Reserve the request before sending it. A failed reservation = no request.
    const today = dayKey(now());
    if (doc.budget.day !== today) doc.budget = { day: today, used: 0 };
    doc.budget.used++;
    if (!(await save())) { doc.budget.used--; summary.errors.push("request not reserved (another run holds the state doc, or it is unwritable)"); finish("could not reserve a request"); break; }
    const wait = lastRequestAt ? gapMs - (now().getTime() - lastRequestAt) : 0;
    if (wait > 0) await sleep(wait);
    lastRequestAt = now().getTime();
    summary.requests++;
    if (!summary.states.includes(st)) summary.states.push(st);
    try {
      if (sessionsStale) {
        const j = await getJson(deps, sessionsUrl(st));
        cur.sessions = pickSessions(j?.legislative_sessions, now());
        cur.sessions_at = now().toISOString();
        if (cur.session_idx >= cur.sessions.length) { cur.session_idx = 0; cur.page = 1; }
        cur.last_error = null;
        if (!cur.sessions.length) { cur.last_error = "no started sessions listed"; advanceState(); }
        await save();
        continue;
      }
      if (!cur.sessions!.length) { advanceState(); await save(); continue; }
      const session = cur.sessions![Math.min(cur.session_idx, cur.sessions!.length - 1)];
      const fetchedAt = now().toISOString();
      const j = await getJson(deps, billsUrl(st, session, cur.page));
      const bills = Array.isArray(j?.results) ? j.results : [];
      for (const bill of bills) {
        const parsed = rollsFromBill(bill, st, deps.personMap, (uuid) => (deps.rawStore ? rawKeyFor(st, uuid, fetchedAt) : null));
        for (const [k, v] of Object.entries(parsed.skipped)) summary.skipped[k] = (summary.skipped[k] || 0) + v;
        for (const roll of parsed.rolls) {
          if (deps.rawStore) {
            const key = roll.rows[0].rawRef as string;
            try { await deps.rawStore.setJSON(key, { ...roll.payload, fetched_at: fetchedAt, source: billsUrl(st, session, cur.page) }); }
            catch (e: any) { for (const r of roll.rows) r.rawRef = null; log(`vote-actions-states: raw payload not stored (${e?.message || e}); continuing`); }
          }
          const w = await deps.upsertVotes(roll.rows);
          summary.rolls++; summary.rows += roll.rows.length; summary.inserted += w.inserted; summary.revised += w.revised; summary.mapped_rows += roll.mappedRows;
          cur.rolls += 1; cur.rows += roll.rows.length; cur.mapped_rows += roll.mappedRows;
          if (roll.pids.length) cur.pids = [...new Set([...cur.pids, ...roll.pids])];
        }
      }
      cur.last_at = now().toISOString();
      cur.last_error = null;
      cur.visit_pages++;
      const maxPage = Number(j?.pagination?.max_page) || null;
      const ended = bills.length < PER_PAGE || (maxPage != null && cur.page >= maxPage) || cur.page >= MAX_PAGE;
      if (ended) {
        cur.page = 1;
        cur.session_idx++;
        if (cur.session_idx >= cur.sessions!.length) { cur.session_idx = 0; cur.cycles++; }
      } else cur.page++;
      if (ended || cur.visit_pages >= PAGES_PER_VISIT) { cur.visit_pages = 0; advanceState(); }
      await save();
    } catch (e: any) {
      const msg = String(e?.message || e).slice(0, 300);
      cur.last_error = msg;
      summary.errors.push(`${st.toUpperCase()}: ${msg}`);
      // A rejected key fails the same way for every state: stop instead of spending the day's budget.
      if (e?.status === 401 || e?.status === 403) { await save(); finish("Open States rejected the key (check OPENSTATES_API_KEY)"); break; }
      if (e instanceof RateLimited) {
        if (e.daily) doc.budget.used = Math.max(doc.budget.used, limit);
        await save();
        finish(e.daily ? "Open States daily limit" : "Open States rate limit");
        break;
      }
      // A 4xx on one state (renamed session, bad page) must not stall the rotation:
      // forget its sessions (re-read next visit) and move on. 5xx / network: move on too.
      if (e?.status && e.status >= 400 && e.status < 500) { cur.sessions = null; cur.session_idx = 0; cur.page = 1; }
      cur.visit_pages = 0;
      advanceState();
      await save();
    }
  }
  if (summary.stopped_by === "done") finish(summary.requests >= perRun ? "requests per run" : "done");
  doc.runs = [...doc.runs, summary].slice(-RUNS_KEPT);
  await save();
  log(`vote-actions-states: ${summary.requests} request(s) · ${summary.states.map((s) => s.toUpperCase()).join(", ") || "no state"} · ${summary.rolls} roll call(s), ${summary.rows} row(s) (${summary.inserted} new, ${summary.mapped_rows} on the roster) · stopped: ${summary.stopped_by}${summary.errors.length ? ` · errors: ${summary.errors.join(" | ")}` : ""}`);
  return { summary, doc };
}
