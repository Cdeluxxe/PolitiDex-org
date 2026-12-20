// ─────────────────────────────────────────────────────────────────────────────
// Pennsylvania General Assembly — the separate "State record (Pennsylvania General Assembly)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-pennsylvania-bills.json is a hand-reviewed list of Pennsylvania General Assembly
// enacted 2025–2026 Regular Session acts whose official enacted title
// and text point one way on an issue key.
// db/pa-legislature-votes.json (scripts/pa-legislature-votes-build.mjs) holds
// each chamber's latest passing floor roll call (final passage, the vote after
// reconsideration, or concurrence in the other chamber's amendments) picked for those
// bills only, with each active profiled voter matched deterministically to one
// PolitiDex profile (full-chamber official tallies and member votes verified
// directly against official palegis.us Roll Call Vote Summaries).
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's latest passing floor roll call on or before enactment, skipped
// when the losing side is under 10% of yes + no. Only the member's own Yes or
// No counts. Each mapping row is one idea and counts 1 on its topic (the browser
// read, voting-record.js PDXStateRecord, adds rows on the same topic and side).
// Same shape as the NC/NY/NJ/NH/MO/MS/MN/MI/ME/IN/TX/OK/ID/CO/MT/SD/NE/NV/ND/AZ/NM/AK/HI/DE/RI/WV
// records, so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import paData from "../../db/pa-legislature-votes.json" with { type: "json" };
import paBills from "../../db/vr-pennsylvania-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type PaRoll = {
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
};
export type PaData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: PaRoll[];
};
export type PaBillMapping = {
  bill: string;
  year?: number;
  session?: string;
  title?: string;
  officialTitle?: string;
  outcome?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type PaBillsFile = { bills: PaBillMapping[]; _refused?: { bill: string; why: string }[] };

export const PA_SOURCE = "Pennsylvania General Assembly official floor roll calls: palegis.us bill roll calls (palegis.us/{senate|house}/roll-calls/bybill) & member-by-member Roll Call Vote Summaries (palegis.us/{senate|house}/roll-calls/summary)";
export const PA_COUNTING_MOTION = "The latest passing floor roll call in each chamber";
export const PA_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^[HS]B\d+$/;
const OFFICIAL_BILL_URL = /^https:\/\/www\.palegis\.us\/legislation\/bills\/2025\/[hs]b\d+$/;
const OFFICIAL_ROLL_URL = /^https:\/\/www\.palegis\.us\/(senate|house)\/roll-calls\/summary\?sessYr=2025&sessInd=0&rcNum=\d+$/;

export const paVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && OFFICIAL_ROLL_URL.test(rollUrl) ? rollUrl : fallback;

/**
 * A mapping is usable only with an official palegis.us bill source, and
 * issues that each carry exactly a key, a direction and a rationale. Any extra
 * field on an issue makes the whole mapping unusable.
 */
export function paMappingOk(m: PaBillMapping | null | undefined): boolean {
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

export function paLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < PA_LOPSIDED_BELOW;
}

const mapKey = (session: string | undefined, bill: string) => (session ? session + "|" + bill : bill);
const rollOrder = (r: PaRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function paCountingRolls(data: PaData, file: PaBillsFile): Map<number, PaBillMapping> {
  const byBill = new Map<string, PaBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) {
    if (!paMappingOk(m)) continue;
    byBill.set(mapKey(m.session, m.bill), m);
  }
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    const mk = mapKey(r.s, r.b);
    if (!byBill.has(mk)) return;
    const k = mk + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, PaBillMapping>();
  for (const i of last.values()) {
    const r = data.rolls[i];
    if (!paLopsided(r.t)) out.set(i, byBill.get(mapKey(r.s, r.b))!);
  }
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function paStateRecordFrom(data: PaData, file: PaBillsFile, politicianId: string): StateRecord | null {
  const counting = paCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[mapKey(r.s, r.b)] || data.bills?.[r.b];
    votes.push({
      key: "PA-" + (r.s ? r.s + "-" : "") + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("PA", chamberOf(r.c)),
      motion: r.m || "FLOOR PASSAGE",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: paVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || m.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "PA",
    stateName: "Pennsylvania",
    label: "State record (Pennsylvania General Assembly)",
    source: PA_SOURCE,
    rule: PA_COUNTING_MOTION + ", when at least 10% of Yes/No votes are on the losing side. Each mapped issue counts 1.",
    lopsidedBelow: PA_LOPSIDED_BELOW,
    total: votes.length,
    votes,
  };
}

const billKey = (s: string | null | undefined) => String(s || "").replace(/\s+/g, "").toUpperCase();

/**
 * Attach Pennsylvania's State record to a ?view=state-votes page for a Pennsylvania
 * legislator; returns page unchanged for everyone else.
 */
export function paAttachStateRecordFrom(
  data: PaData,
  file: PaBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = paStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = paCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "PA" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    id: v.key,
    state: "PA",
    stateName: "Pennsylvania",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "Pennsylvania General Assembly floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "Pennsylvania General Assembly floor vote",
    billKey: "pa-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "PA", name: "Pennsylvania" }],
    source: PA_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const paAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => paAttachStateRecordFrom(paData as unknown as PaData, paBills as unknown as PaBillsFile, page, politicianId, opts);
