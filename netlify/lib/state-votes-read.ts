// ─────────────────────────────────────────────────────────────────────────────
// State legislature votes — the profile read path (display only)
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. One politician's recorded state floor votes, newest first, a page at a
// time, for the "State legislature votes" block on their profile. The rows are
// the ones the Open States lane (vote-actions-states.ts) writes into
// pdx_vote_actions with jurisdiction = the state's two-letter code.
//
// ISOLATION, BOTH WAYS. This path reads jurisdiction <> 'us' only (in SQL, in
// state-votes-db.ts, and again here row by row), and every federal read in
// vote-actions-db.ts reads jurisdiction = 'us' only. So a state vote can never
// reach a federal bill, roll-call or person page, and a Congress vote can never
// print under "State legislature votes".
//
// WHAT IT NEVER DOES. No stance, no score, no Locker item, no promotion, no
// publish gate, no pdx_action_bills row, no direction (for / against). It shapes
// rows for display and nothing else reads its output.
//
// TOPICS (display only). Each row carries the issue keys its BILL is filed under
// in db/state-bill-topics.json — a static, generated, reviewed file (see
// scripts/gen-state-bill-topics.mjs and scripts/state-bill-topic-rules.mjs: Open
// States subjects + bill-title rules, strong matches only; untagged is the
// default). `topics` names the subject a vote was about, never a side, so the
// issue drawer can list the vote under that topic as a state floor vote. The
// optional `issue` filter (?view=state-votes&issue=<key>) narrows the rows to one
// key. Nothing here or downstream turns a topic into a score, a Locker item, a
// conflict or an alignment.
//
// WYOMING OFFICIAL FEED (#1393). The Wyoming roll-call reader returns this same page
// shape. Its rows set billKey with topicBillKey(roll.b) ("2026/HB0116" →
// "wy-2026-hb116"), take topics from topicsFor, count topics over the member's
// whole list and apply ?issue= before paging, so its topic drawers and chips work
// exactly like the Open States rows.
//
// WHERE EACH FIELD COMES FROM. Everything but two fields is a pdx_vote_actions
// column: bill identifier (measure_number), motion (question), date
// (vote_date), the member's vote (vote / vote_raw), the chamber result
// (result), and the official source (source_url — the legislature's own vote
// page when Open States lists one, else the Open States bill page). The bill
// TITLE and the chamber TALLY are not columns; the lane already saves the whole
// Open States vote (bill title and vote counts included) to Blobs under
// raw_ref, so they are read from there for the rows on the page being shown —
// at most one read per bill per page, memoised. A row whose raw payload cannot
// be read still shows, with the identifier and no title.
//
// UTAH. Utah's hand-curated floor record lives in vr_* and already renders in
// the Voting Record section (chambers 'utah house' / 'utah senate'). When a
// legislator has both, a roll call already in the curated record (same
// chamber, same bill, vote date within a day) is left out here, so one vote is
// never shown twice; the response says how many were left out.
//
// Pure: no database, no Blobs. state-votes-db.ts wires the reads. Its one import
// is the static topic file.
import stateBillTopicsFile from "../../db/state-bill-topics.json" with { type: "json" };

export type StateVoteRow = {
  id: number;
  jurisdiction: string;
  chamber: string;
  voteDate: string | Date;
  billKey: string;
  measureNumber: string | null;
  vote: string;
  voteRaw: string | null;
  question: string | null;
  result: string | null;
  sourceUrl: string;
  sourceLabel: string | null;
  rawRef: string | null;
  /** When this row was ingested. Optional so mocked reads without it still work. */
  ingestedAt?: string | Date | null;
};
export type CuratedRoll = { chamber: string; number: string | null; voteDate: string | Date };
export type RawInfo = { title: string | null; subjects?: string[]; tally: { yes: number; no: number; other: number } | null };
export type StateVoteItem = {
  key: string;
  state: string;
  stateName: string;
  chamber: string;
  chamberLabel: string;
  bill: string | null;
  title: string | null;
  motion: string | null;
  date: string;
  vote: "yes" | "no" | "other";
  voteWord: string;
  result: string | null;
  resultLabel: string | null;
  tally: { yes: number; no: number; other: number } | null;
  sourceUrl: string;
  sourceName: string;
  billKey: string;
  subjects: string[];
  topics: string[];
  /** The legislature's own long title ("AN ACT relating to …"), word for word; absent when the source has none. */
  longTitle?: string | null;
  /** Wyoming pilot: true when this roll call is the bill's counting vote in db/vr-wyoming-bills.json and the member voted Yes or No. */
  counted?: boolean;
  /** The issue keys that counting vote is mapped to (only with counted). */
  countsToward?: string[];
};
export type StateRecordIssue = { issueKey: string; supportMeaning: "yea_supports" | "yea_opposes"; rationale: string };
export type StateRecordVote = {
  key: string; billRef: string; bill: string; title: string | null; chamber: string; chamberLabel: string; motion: string; date: string;
  position: "yea" | "nay"; voteWord: "Yes" | "No"; result: string | null; tally: { yes: number; no: number; other: number } | null;
  sourceUrl: string; digestUrl: string | null; outcome: string | null; issues: StateRecordIssue[];
};
/** A member's counting votes for the separate State record (Wyoming pilot). Scored in the browser, never stored. */
export type StateRecord = {
  kind: "state-record"; state: string; stateName: string; label: string; source: string; mappingFile: string;
  rules: { countingMotion: string; lopsidedBelow: number; mappedBills: number };
  votes: StateRecordVote[];
};
export type StateVotesPage = {
  politicianId: string;
  kind: "state-legislature-votes";
  total: number;
  hiddenAsCurated: number;
  capped: boolean;
  page: number;
  pageSize: number;
  hasMore: boolean;
  states: { code: string; name: string }[];
  source: string;
  issue: string | null;
  topics: Record<string, number>;
  items: StateVoteItem[];
  /** Calendar day of the newest vote on this page's set (YYYY-MM-DD). */
  through?: string | null;
  /** Calendar day the file was last ingested, when a row carries ingestedAt (YYYY-MM-DD). */
  asOf?: string | null;
  /** Wyoming pilot: the member's counting votes for the separate State record (page 1, unfiltered only). */
  stateRecord?: StateRecord;
};

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 25;
export const ROW_CAP = 2000;   // one member's newest rows considered per read

export const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan",
  MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
  NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma",
  OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee",
  TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  DC: "District of Columbia", PR: "Puerto Rico",
};
// What each legislature calls its lower chamber when it is not "House".
const LOWER_NAME: Record<string, string> = {
  CA: "Assembly", NV: "Assembly", NY: "Assembly", WI: "Assembly", NJ: "General Assembly",
  MD: "House of Delegates", VA: "House of Delegates", WV: "House of Delegates",
};

const str = (v: unknown) => String(v ?? "").trim();

// ── Topics: bill key → issue keys, from the generated file ───────────────────
export const ISSUE_PARAM = /^[a-z][a-z0-9_]{1,47}$/;
type TopicFile = { bills?: Record<string, string[]> };
let TOPICS: Record<string, string[]> = ((stateBillTopicsFile as TopicFile)?.bills) || {};
/** Test hook: swap the topic table. */
export function setTopicsForTest(t: Record<string, string[]> | null) { TOPICS = t || ((stateBillTopicsFile as TopicFile)?.bills) || {}; }
/**
 * Canonical key for the topic file. Open States writes "wy-2026-hb116"
 * (session + identifier, punctuation stripped). The Wyoming LSO feed uses
 * "2026/HB0116". Both, and a zero-padded "wy-2026-hb0116", become
 * "wy-2026-hb116" so a topic filed under one still hits the other. Federal
 * "us-…" keys are empty and never tagged.
 *
 * The Wyoming roll-call reader sets each row's billKey with this, so its rows
 * and the Open States rows share one topic table. It only looks keys up; it
 * does not change scores.
 */
export function topicBillKey(billKey: unknown): string {
  const raw = str(billKey).toLowerCase().replace(/\s+/g, "");
  if (!raw || raw.startsWith("us-")) return "";
  const lso = /^(\d{4})\/([a-z]+0*\d+[a-z]*)$/.exec(raw);
  if (lso) return `wy-${lso[1]}-${normBillNumber(lso[2])}`;
  const st = /^([a-z]{2})-([a-z0-9_]+)-([a-z0-9]+)$/.exec(raw);
  if (st) return `${st[1]}-${st[2]}-${normBillNumber(st[3])}`;
  return raw;
}

/** The issue keys a state bill is filed under ([] when untagged). Never a 'us-' bill. */
export function topicsFor(billKey: unknown): string[] {
  const k = topicBillKey(billKey);
  if (!k) return [];
  const t = TOPICS[k] || TOPICS[str(billKey).toLowerCase()];
  return Array.isArray(t) ? t.filter((x) => typeof x === "string" && ISSUE_PARAM.test(x)) : [];
}

/** True for a state row; 'us' (Congress) and anything not a two-letter code are not. */
export function isStateJurisdiction(j: unknown): boolean {
  const s = str(j).toUpperCase();
  return /^[A-Z]{2}$/.test(s) && s !== "US";
}

export const stateName = (code: string) => STATE_NAMES[str(code).toUpperCase()] || str(code).toUpperCase();

/** "Georgia House", "California Assembly", "Nebraska Legislature", "Ohio Senate". */
export function stateChamberLabel(code: string, chamber: string): string {
  const st = str(code).toUpperCase();
  const name = stateName(st);
  if (st === "NE") return `${name} Legislature`;
  if (str(chamber).toLowerCase() === "senate") return `${name} Senate`;
  return `${name} ${LOWER_NAME[st] || "House"}`;
}

/** Stored vote → the three display buckets. Present / not voting / anything else → other. */
export function stateVoteChoice(vote: unknown): "yes" | "no" | "other" {
  const v = str(vote).toLowerCase();
  if (v === "yes") return "yes";
  if (v === "no") return "no";
  return "other";
}

/** The word the chip prints: Yes / No, or the source's own word for anything else. */
export function stateVoteWord(vote: unknown, raw: unknown): string {
  const c = stateVoteChoice(vote);
  if (c === "yes") return "Yes";
  if (c === "no") return "No";
  const r = str(raw);
  if (r && !/^(other)$/i.test(r)) return r.charAt(0).toUpperCase() + r.slice(1).toLowerCase();
  return str(vote).toLowerCase() === "present" ? "Present" : "Did not vote";
}

/** "pass" → "Passed", "fail" → "Failed"; anything else title-cased; empty → null. */
export function resultLabel(result: unknown): string | null {
  const r = str(result).toLowerCase();
  if (!r) return null;
  if (/^(pass|passed|adopted|agreed)/.test(r)) return "Passed";
  if (/^(fail|failed|rejected|lost|defeated)/.test(r)) return "Failed";
  return r.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** "H.B. 77", "HB 0077", "hb77" → "hb77". Letters, then the number without leading zeros. */
export function normBillNumber(n: unknown): string {
  const s = str(n).toLowerCase().replace(/[^a-z0-9]+/g, "");
  const m = /^([a-z]*)0*(\d+)([a-z]*)$/.exec(s);
  return m ? `${m[1]}${m[2]}${m[3]}` : s;
}

const dayOf = (d: string | Date) => {
  const t = d instanceof Date ? d.getTime() : Date.parse(String(d));
  return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : "";
};
const dayNum = (day: string) => (day ? Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000) : NaN);
const maxDayOf = (vals: Array<string | Date | null | undefined>) => {
  let best = "";
  for (const v of vals) {
    if (v == null || v === "") continue;
    const d = dayOf(v);
    if (d && d > best) best = d;
  }
  return best || null;
};

/** A curated (vr_*) state roll call → "house|hb77" plus its day, or null when it is not a state floor vote. */
export function curatedRollKey(r: CuratedRoll): { key: string; day: number } | null {
  const m = /^([a-z][a-z .]*?)\s+(house|senate)$/.exec(str(r.chamber).toLowerCase());
  if (!m) return null;
  const num = normBillNumber(r.number);
  const day = dayNum(dayOf(r.voteDate));
  if (!num || !Number.isFinite(day)) return null;
  return { key: `${m[2]}|${num}`, day };
}

export function curatedIndex(rolls: CuratedRoll[]): Map<string, number[]> {
  const idx = new Map<string, number[]>();
  for (const r of rolls || []) {
    const k = curatedRollKey(r);
    if (!k) continue;
    const list = idx.get(k.key) || [];
    list.push(k.day);
    idx.set(k.key, list);
  }
  return idx;
}

/** True when this Open States row is a roll call the curated record already shows. */
export function isCuratedDuplicate(row: StateVoteRow, idx: Map<string, number[]>): boolean {
  if (!idx.size) return false;
  const days = idx.get(`${str(row.chamber).toLowerCase()}|${normBillNumber(row.measureNumber)}`);
  if (!days) return false;
  const d = dayNum(dayOf(row.voteDate));
  return days.some((x) => Math.abs(x - d) <= 1);
}

/** Title + tally from a raw Open States payload saved by the lane. */
export function rawInfoFrom(payload: any): RawInfo {
  const title = str(payload?.bill?.title) || null;
  const subjects = Array.isArray(payload?.bill?.subject) ? payload.bill.subject.map(str).filter(Boolean).slice(0, 20) : [];
  const counts = Array.isArray(payload?.vote?.counts) ? payload.vote.counts : [];
  if (!counts.length) return { title, subjects, tally: null };
  let yes = 0, no = 0, other = 0;
  for (const c of counts) {
    const n = Number(c?.value);
    if (!Number.isFinite(n) || n < 0) continue;
    const o = str(c?.option).toLowerCase();
    if (o === "yes" || o === "yea" || o === "aye") yes += n;
    else if (o === "no" || o === "nay") no += n;
    else other += n;
  }
  return { title, subjects, tally: yes + no + other > 0 ? { yes, no, other } : null };
}

export function pageParams(url: URL | { searchParams: URLSearchParams }): { page: number; pageSize: number; issue: string | null } {
  const p = parseInt(url.searchParams.get("page") || "1", 10);
  const s = parseInt(url.searchParams.get("pageSize") || String(DEFAULT_PAGE_SIZE), 10);
  const iss = str(url.searchParams.get("issue")).toLowerCase();
  return {
    page: Number.isFinite(p) && p >= 1 ? Math.min(p, 1000) : 1,
    pageSize: Number.isFinite(s) && s >= 1 ? Math.min(s, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE,
    issue: ISSUE_PARAM.test(iss) ? iss : null,
  };
}

export type ReadDeps = {
  /** This member's state rows (jurisdiction <> 'us'), newest first, at most `cap`. */
  loadRows(politicianId: string, cap: number): Promise<StateVoteRow[]>;
  /** This member's curated vr_* state roll calls (Utah). Empty when none / unreadable. */
  loadCurated(politicianId: string): Promise<CuratedRoll[]>;
  /** The raw Open States payload saved under raw_ref, or null. */
  loadRaw(rawRef: string): Promise<any | null>;
};

export async function readStateVotes(deps: ReadDeps, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }): Promise<StateVotesPage> {
  const page = Math.max(1, opts.page | 0), pageSize = Math.max(1, Math.min(MAX_PAGE_SIZE, opts.pageSize | 0));
  const fetched = await deps.loadRows(politicianId, ROW_CAP);
  // Defence in depth: the SQL already says jurisdiction <> 'us'.
  const stateRows = (fetched || []).filter((r) => isStateJurisdiction(r.jurisdiction));
  stateRows.sort((a, b) => dayOf(b.voteDate).localeCompare(dayOf(a.voteDate)) || +new Date(b.voteDate) - +new Date(a.voteDate) || b.id - a.id);
  let curated: CuratedRoll[] = [];
  try { curated = await deps.loadCurated(politicianId); } catch { curated = []; }
  const idx = curatedIndex(curated);
  const all = stateRows.filter((r) => !isCuratedDuplicate(r, idx));
  // Topic counts over every kept row (static lookup, no reads), then the
  // optional one-topic filter.
  const topicCounts: Record<string, number> = {};
  for (const r of all) for (const k of topicsFor(r.billKey)) topicCounts[k] = (topicCounts[k] || 0) + 1;
  const issue = opts.issue && ISSUE_PARAM.test(opts.issue) ? opts.issue : null;
  const kept = issue ? all.filter((r) => topicsFor(r.billKey).includes(issue)) : all;
  const start = (page - 1) * pageSize;
  const slice = kept.slice(start, start + pageSize);

  // One raw read per bill on this page.
  const refByBill = new Map<string, string>();
  for (const r of slice) if (r.rawRef && !refByBill.has(r.billKey)) refByBill.set(r.billKey, r.rawRef);
  const infoByRef = new Map<string, RawInfo>();
  await Promise.all([...new Set(slice.map((r) => r.rawRef).filter(Boolean) as string[])].map(async (ref) => {
    try { const p = await deps.loadRaw(ref); if (p) infoByRef.set(ref, rawInfoFrom(p)); } catch { /* title stays empty */ }
  }));
  const titleByBill = new Map<string, string>();
  for (const [bk, ref] of refByBill) { const t = infoByRef.get(ref)?.title; if (t) titleByBill.set(bk, t); }

  const items: StateVoteItem[] = slice.map((r) => {
    const st = str(r.jurisdiction).toUpperCase();
    const info = r.rawRef ? infoByRef.get(r.rawRef) : undefined;
    return {
      key: `${st}-${r.id}`,
      state: st,
      stateName: stateName(st),
      chamber: str(r.chamber).toLowerCase(),
      chamberLabel: stateChamberLabel(st, r.chamber),
      bill: str(r.measureNumber) || null,
      title: titleByBill.get(r.billKey) || info?.title || null,
      motion: str(r.question) || null,
      date: r.voteDate instanceof Date ? r.voteDate.toISOString() : (r.voteDate ? String(r.voteDate) : ""),
      vote: stateVoteChoice(r.vote),
      voteWord: stateVoteWord(r.vote, r.voteRaw),
      result: str(r.result) || null,
      resultLabel: resultLabel(r.result),
      tally: info?.tally ?? null,
      sourceUrl: /^https?:\/\//.test(str(r.sourceUrl)) ? str(r.sourceUrl) : "https://openstates.org/",
      sourceName: `Open States / ${stateName(st)} Legislature`,
      billKey: str(r.billKey),
      subjects: info?.subjects ?? [],
      topics: topicsFor(r.billKey),
    };
  });
  const codes = [...new Set((kept.length ? kept : all).map((r) => str(r.jurisdiction).toUpperCase()))];
  return {
    politicianId,
    kind: "state-legislature-votes",
    total: kept.length,
    hiddenAsCurated: stateRows.length - all.length,
    capped: (fetched || []).length >= ROW_CAP,
    page,
    pageSize,
    hasMore: start + pageSize < kept.length,
    states: codes.map((c) => ({ code: c, name: stateName(c) })),
    source: codes.length === 1 ? `Open States / ${stateName(codes[0])} Legislature` : "Open States / state legislatures",
    issue,
    topics: topicCounts,
    items,
    through: maxDayOf(kept.map((r) => r.voteDate)),
    asOf: maxDayOf(stateRows.map((r) => r.ingestedAt)),
  };
}
