// ─────────────────────────────────────────────────────────────────────────────
// Massachusetts General Court — the separate "State record (Massachusetts General Court)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-massachusetts-bills.json is a hand-reviewed list of 20 enacted
// Massachusetts Acts of the 194th General Court (10 from the 2025 Acts and 10
// from the 2026 Acts), each mapped to canonical PolitiDex issue keys.
// db/ma-legislature-votes.json (scripts/ma-legislature-votes-build.mjs) stores
// EVERY verified final binding floor roll call of those Acts, in both chambers
// wherever one was recorded. Each roll is tagged contested: true when the losing
// side has at least 5% of the Yea + Nay votes cast, contested: false otherwise.
// Every member row of each stored roll call is kept in the roll's "members" map.
//
// VIEW. votes = the member's Yes/No votes on contested roll calls (the default
// profile view). fullVotes = the member's Yes/No votes on every stored roll call
// (the "Full record" view). The profile score is read from votes only.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import maData from "../../db/ma-legislature-votes.json" with { type: "json" };
import maBills from "../../db/vr-massachusetts-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type MaRoll = {
  b: string;
  s?: string;
  c: "H" | "S";
  d: string;
  vk?: string;
  m: string | null;
  r: string | null;
  t: number[];
  u?: string;
  contested?: boolean;
  losingShare?: number;
  votedOn?: string;
  note?: string;
  v: Record<string, "Y" | "N" | "A">;
  members?: Record<string, "Y" | "N" | "A">;
};
export type MaData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: MaRoll[];
};
export type MaBillMapping = {
  bill: string;
  billNumber?: number;
  year?: number;
  session?: string;
  title?: string;
  officialTitle?: string;
  outcome?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type MaBillsFile = { bills: MaBillMapping[] };
export type MaStateRecordVote = StateRecordVote & { contested: boolean; note?: string };
export type MaStateRecord = Omit<StateRecord, "votes"> & {
  rule: string;
  contestedAt: number;
  total: number;
  fullTotal: number;
  defaultView: "contested";
  votes: MaStateRecordVote[];
  fullVotes: MaStateRecordVote[];
};

export const MA_SOURCE =
  "Massachusetts General Court official Session Laws Acts lists, bill history pages, and House and Senate roll call PDFs (malegislature.gov) for the 194th General Court (2025-2026): enacted Acts signed by the Governor and official floor roll-call votes";
export const MA_COUNTING_MOTION = "Each chamber's last recorded floor roll call on passage of the enacted text";
export const MA_CONTESTED_AT = 0.05;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^[HS]\. \d+$/;
const OFFICIAL_BILL_URL = /^https:\/\/malegislature\.gov\/Bills\/194\/[HS]\d+$/;
const OFFICIAL_VOTE_URL = /^https:\/\/malegislature\.gov\/RollCall\/194\/(House|Senate)RollCall\d+\.pdf$/;

export const maVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && (OFFICIAL_BILL_URL.test(rollUrl) || OFFICIAL_VOTE_URL.test(rollUrl)) ? rollUrl : fallback;

export function maMappingOk(m: MaBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (!OFFICIAL_BILL_URL.test(String(m.sourceUrl || ""))) return false;
  const iss = Array.isArray(m.issues) ? m.issues : [];
  return (
    iss.length > 0 &&
    iss.every(
      (x) =>
        x &&
        Object.keys(x).every((k) => ISSUE_FIELDS.has(k)) &&
        KEY.test(String(x.issueKey)) &&
        SUPPORT.test(String(x.supportMeaning)) &&
        typeof x.rationale === "string" &&
        x.rationale.trim().length >= 20
    )
  );
}

/** Contested when the losing side has at least 5% of the Yea + Nay votes cast. */
export function maContested(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return false;
  return Math.min(y, n) / (y + n) >= MA_CONTESTED_AT - 1e-9;
}

const mapKey = (session: string | undefined, bill: string) => (session ? session + "|" + bill : bill);
const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

/** Every stored roll call of a mapped Act, with its mapping: roll index -> mapping. */
export function maStoredRolls(data: MaData, file: MaBillsFile): Map<number, MaBillMapping> {
  const byBill = new Map<string, MaBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) {
    if (!maMappingOk(m)) continue;
    byBill.set(mapKey(m.session, m.bill), m);
  }
  const out = new Map<number, MaBillMapping>();
  (data?.rolls || []).forEach((r, i) => {
    const m = byBill.get(mapKey(r.s, r.b));
    if (m) out.set(i, m);
  });
  return out;
}

function voteOf(r: MaRoll, m: MaBillMapping, data: MaData, code: "Y" | "N"): MaStateRecordVote {
  const meta = data.bills?.[mapKey(r.s, r.b)] || data.bills?.[r.b];
  const v: MaStateRecordVote = {
    key: "MA-" + (r.s ? r.s + "-" : "") + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
    billRef: r.b,
    bill: r.b,
    title: meta?.title || m.title || null,
    chamber: chamberOf(r.c),
    chamberLabel: stateChamberLabel("MA", chamberOf(r.c)),
    motion: (r.m || "Floor Vote") + (r.note ? ". Note: " + r.note : ""),
    date: r.d,
    position: code === "Y" ? "yea" : "nay",
    voteWord: code === "Y" ? "Yes" : "No",
    result: r.r || null,
    tally: tallyOf(r.t || []),
    sourceUrl: maVotesUrl(r.u, m.sourceUrl),
    digestUrl: m.sourceUrl,
    outcome: meta?.outcome || m.outcome || null,
    issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    contested: maContested(r.t),
  };
  if (r.note) v.note = r.note;
  return v;
}

const byNewest = (a: MaStateRecordVote, b: MaStateRecordVote) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1);

export function maStateRecordFrom(data: MaData, file: MaBillsFile, politicianId: string): MaStateRecord | null {
  const stored = maStoredRolls(data, file);
  const fullVotes: MaStateRecordVote[] = [];
  for (const [i, m] of stored) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    fullVotes.push(voteOf(r, m, data, code));
  }
  if (!fullVotes.length) return null;
  fullVotes.sort(byNewest);
  const votes = fullVotes.filter((v) => v.contested);
  return {
    kind: "state-record",
    state: "MA",
    stateName: "Massachusetts",
    label: "State record (Massachusetts General Court)",
    source: MA_SOURCE,
    mappingFile: "db/vr-massachusetts-bills.json",
    rules: { countingMotion: MA_COUNTING_MOTION, lopsidedBelow: MA_CONTESTED_AT, mappedBills: (file?.bills || []).filter(maMappingOk).length },
    rule: MA_COUNTING_MOTION + ". The default view shows contested roll calls, where at least 5% of Yes/No votes are on the losing side; Full record shows every stored roll call. Each mapped issue counts 1.",
    contestedAt: MA_CONTESTED_AT,
    defaultView: "contested",
    total: votes.length,
    fullTotal: fullVotes.length,
    votes,
    fullVotes,
  };
}

const billKey = (s: string | null | undefined) => String(s || "").replace(/\s+/g, "").toUpperCase();

export function maAttachStateRecordFrom(
  data: MaData,
  file: MaBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = maStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const stored = maStoredRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of stored) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "MA" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  const asRecord = rec as unknown as StateRecord;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: asRecord } : {}) };
  if (!first) return page;
  const size = Math.max(1, opts.pageSize | 0);
  const items: StateVoteItem[] = rec.fullVotes.slice(0, size).map((v) => ({
    id: v.key,
    state: "MA",
    stateName: "Massachusetts",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "Massachusetts General Court floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "Massachusetts General Court floor vote",
    billKey: "ma-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    subjects: [],
    topics: [],
    counted: true,
    countsToward: v.issues.map((x) => x.issueKey),
  }));
  return {
    politicianId,
    kind: "state-legislature-votes",
    total: rec.fullVotes.length,
    hiddenAsCurated: 0,
    capped: false,
    page: 1,
    pageSize: size,
    hasMore: rec.fullVotes.length > items.length,
    states: [{ code: "MA", name: "Massachusetts" }],
    source: MA_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.fullVotes[0]?.date || null,
    asOf: null,
    stateRecord: asRecord,
  };
}

export const maAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => maAttachStateRecordFrom(maData as unknown as MaData, maBills as unknown as MaBillsFile, page, politicianId, opts);
