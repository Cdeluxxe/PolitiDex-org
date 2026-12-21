// ─────────────────────────────────────────────────────────────────────────────
// Vermont General Assembly — the separate "State record (Vermont General Assembly)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-vermont-bills.json is a hand-reviewed list of 20 Vermont General
// Assembly bills from the 2025-2026 Biennium (enacted Acts, adopted
// Constitutional Amendment Proposal 3, and major bills passed by both chambers
// and vetoed by the Governor) whose text points one way on an issue key.
// db/vt-legislature-votes.json (scripts/vt-legislature-votes-build.mjs) holds
// each chamber's final binding floor roll call picked for those bills only.
// Each active profiled Vermont legislator (180/180: 30 Senators + 150
// Representatives) is matched deterministically by official PersonID to one
// PolitiDex profile, with official tallies verified member-by-member against
// legislature.vermont.gov roll-call records. Every member row of each counting
// roll call (including resigned 2025-2026 members) is also kept in the roll's
// "members" map, keyed by chamber and official PersonID ("S:<id>" / "H:<id>"),
// with official names and districts in "memberNames".
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's final binding floor roll call, skipped when the losing side is
// under 10% of yes + no (or when a chamber passed by voice vote). Only the
// member's own Yes or No counts. Each mapping row is one idea and counts 1 on
// its topic.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import vtData from "../../db/vt-legislature-votes.json" with { type: "json" };
import vtBills from "../../db/vr-vermont-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type VtRoll = {
  b: string;
  s?: string;
  c: "H" | "S";
  d: string;
  vk?: string;
  m: string | null;
  r: string | null;
  t: number[];
  u?: string;
  v: Record<string, "Y" | "N" | "A">;
  members?: Record<string, "Y" | "N" | "A">;
};
export type VtData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: VtRoll[];
};
export type VtBillMapping = {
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
export type VtBillsFile = { bills: VtBillMapping[]; _refused?: { bill: string; why: string }[] };

export const VT_SOURCE =
  "Vermont General Assembly official bill status pages, enacted Acts archive, and official Senate and House roll-call vote records (legislature.vermont.gov) for the 2025-2026 Biennium: enacted Acts, adopted Constitutional Amendment Proposal 3, and major bills passed by both chambers and vetoed by the Governor";
export const VT_COUNTING_MOTION =
  "The final binding floor roll call in each chamber (when a recorded roll call was held)";
export const VT_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^(?:[HS]|PR)\.\d+$/;
const OFFICIAL_BILL_URL =
  /^https:\/\/legislature\.vermont\.gov\/bill\/status\/2026\/(?:[HS]|PR)\.\d+$/;
const OFFICIAL_VOTE_URL =
  /^https:\/\/legislature\.vermont\.gov\/bill\/roll-call\/2026\/\d+$/;

export const vtVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && (OFFICIAL_BILL_URL.test(rollUrl) || OFFICIAL_VOTE_URL.test(rollUrl)) ? rollUrl : fallback;

/**
 * A mapping is usable only with an official legislature.vermont.gov bill status URL, and
 * issues that each carry exactly a key, a direction and a rationale. Any extra
 * field on an issue makes the whole mapping unusable.
 */
export function vtMappingOk(m: VtBillMapping | null | undefined): boolean {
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

export function vtLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < VT_LOPSIDED_BELOW;
}

const mapKey = (session: string | undefined, bill: string) => (session ? session + "|" + bill : bill);
const rollOrder = (r: VtRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function vtCountingRolls(data: VtData, file: VtBillsFile): Map<number, VtBillMapping> {
  const byBill = new Map<string, VtBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) {
    if (!vtMappingOk(m)) continue;
    byBill.set(mapKey(m.session, m.bill), m);
  }
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    const mk = mapKey(r.s, r.b);
    if (!byBill.has(mk)) return;
    const k = mk + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, VtBillMapping>();
  for (const i of last.values()) {
    const r = data.rolls[i];
    if (!vtLopsided(r.t)) out.set(i, byBill.get(mapKey(r.s, r.b))!);
  }
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function vtStateRecordFrom(data: VtData, file: VtBillsFile, politicianId: string): StateRecord | null {
  const counting = vtCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[mapKey(r.s, r.b)] || data.bills?.[r.b];
    votes.push({
      key: "VT-" + (r.s ? r.s + "-" : "") + r.b.replace(/[^A-Za-z0-9]+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("VT", chamberOf(r.c)),
      motion: r.m || "Floor Vote",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: vtVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || m.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "VT",
    stateName: "Vermont",
    label: "State record (Vermont General Assembly)",
    source: VT_SOURCE,
    rule: VT_COUNTING_MOTION + ", when at least 10% of Yes/No votes are on the losing side. Each mapped issue counts 1.",
    lopsidedBelow: VT_LOPSIDED_BELOW,
    total: votes.length,
    votes,
  };
}

const billKey = (s: string | null | undefined) => String(s || "").replace(/\s+/g, "").toUpperCase();

/**
 * Attach Vermont's State record to a ?view=state-votes page for a Vermont
 * legislator; returns page unchanged for everyone else.
 */
export function vtAttachStateRecordFrom(
  data: VtData,
  file: VtBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = vtStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = vtCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "VT" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    id: v.key,
    state: "VT",
    stateName: "Vermont",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "Vermont General Assembly floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "Vermont General Assembly floor vote",
    billKey: "il-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    subjects: [],
    topics: [],
    counted: true,
    countsToward: v.issues.map((x) => x.issueKey),
  }));
  return {
    politicianId,
    kind: "state-legislature-votes",
    total: rec.votes.length,
    hiddenAsCurated: 0,
    capped: false,
    page: 1,
    pageSize: Math.max(1, opts.pageSize | 0),
    hasMore: rec.votes.length > items.length,
    states: [{ code: "VT", name: "Vermont" }],
    source: VT_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const vtAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null =>
  vtAttachStateRecordFrom(vtData as unknown as VtData, vtBills as unknown as VtBillsFile, page, politicianId, opts);

export const vtStateRecordFor = (politicianId: string): StateRecord | null =>
  vtStateRecordFrom(vtData as unknown as VtData, vtBills as unknown as VtBillsFile, politicianId);
