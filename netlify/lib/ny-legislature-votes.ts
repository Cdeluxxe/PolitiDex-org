// ─────────────────────────────────────────────────────────────────────────────
// New York State Legislature — the separate "State record (New York State Legislature)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-new-york-bills.json is a hand-reviewed list of New York State
// Legislature enacted bills (2025–2026 session) whose official enacted title and
// text point one way on an issue key.
// db/ny-legislature-votes.json (scripts/ny-legislature-votes-build.mjs) holds
// the official Senate & Assembly floor passage roll-call votes picked for those
// bills only, with each active profiled voter matched deterministically to one
// PolitiDex profile (full-chamber official tallies and member votes verified
// against the official NY Assembly pages and official NY Senate bill pages).
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's passing floor passage roll-call vote, skipped
// when the losing side is under 10% of yes + no. Only the member's own Yes or
// No counts. Each mapping row is one idea and counts 1 on its topic (the browser
// read, voting-record.js PDXStateRecord, adds rows on the same topic and side).
// Same shape as the NH/MO/MS/MN/MI/ME/IN/TX/OK/ID/CO/MT/SD/NE/NV/ND/AZ/NM/AK/HI/DE/RI/WV
// records, so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import nyData from "../../db/ny-legislature-votes.json" with { type: "json" };
import nyBills from "../../db/vr-new-york-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type NyRoll = {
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
export type NyData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: NyRoll[];
};
export type NyBillMapping = {
  bill: string;
  year?: number;
  session?: string;
  title?: string;
  officialTitle?: string;
  outcome?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type NyBillsFile = { bills: NyBillMapping[]; _refused?: { bill: string; why: string }[] };

export const NY_SOURCE = "New York State Legislature official floor roll calls: NY Assembly bill pages (nyassembly.gov/leg, Floor Votes) & NY Senate bill pages (nysenate.gov/legislation/bills)";
export const NY_COUNTING_MOTION = "The passing floor passage roll-call vote in each chamber";
export const NY_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^[AS]\d+$/;
const OFFICIAL_BILL_URL = /^https:\/\/(www\.|pub\.)?(?:nyassembly\.gov|www\.nysenate\.gov)\//;
const OFFICIAL_ROLL_URL = /^https:\/\/(www\.|pub\.)?(?:nyassembly\.gov|www\.nysenate\.gov)\//;

export const nyVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && OFFICIAL_ROLL_URL.test(rollUrl) ? rollUrl : fallback;

/**
 * A mapping is usable only with an official nyassembly.gov or nysenate.gov source, and issues
 * that each carry exactly a key, a direction and a rationale. Any extra field on
 * an issue makes the whole mapping unusable.
 */
export function nyMappingOk(m: NyBillMapping | null | undefined): boolean {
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

export function nyLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < NY_LOPSIDED_BELOW;
}

const mapKey = (session: string | undefined, bill: string) => (session ? session + "|" + bill : bill);
const rollOrder = (r: NyRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function nyCountingRolls(data: NyData, file: NyBillsFile): Map<number, NyBillMapping> {
  const byBill = new Map<string, NyBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) {
    if (!nyMappingOk(m)) continue;
    byBill.set(mapKey(m.session, m.bill), m);
  }
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    const mk = mapKey(r.s, r.b);
    if (!byBill.has(mk)) return;
    const k = mk + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, NyBillMapping>();
  for (const i of last.values()) {
    const r = data.rolls[i];
    if (!nyLopsided(r.t)) out.set(i, byBill.get(mapKey(r.s, r.b))!);
  }
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function nyStateRecordFrom(data: NyData, file: NyBillsFile, politicianId: string): StateRecord | null {
  const counting = nyCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[mapKey(r.s, r.b)] || data.bills?.[r.b];
    votes.push({
      key: "NY-" + (r.s ? r.s + "-" : "") + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("NY", chamberOf(r.c)),
      motion: r.m || "FLOOR PASSAGE",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: nyVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || m.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "NY",
    stateName: "New York",
    label: "State record (New York State Legislature)",
    source: NY_SOURCE,
    rule: NY_COUNTING_MOTION + ", when at least 10% of Yes/No votes are on the losing side. Each mapped issue counts 1.",
    lopsidedBelow: NY_LOPSIDED_BELOW,
    total: votes.length,
    votes,
  };
}

const billKey = (s: string | null | undefined) => String(s || "").replace(/\s+/g, "").toUpperCase();

/**
 * Attach New York's State record to a ?view=state-votes page for a New York
 * legislator; returns page unchanged for everyone else.
 */
export function nyAttachStateRecordFrom(
  data: NyData,
  file: NyBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = nyStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = nyCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "NY" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    id: v.key,
    state: "NY",
    stateName: "New York",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "New York State Legislature floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "New York State Legislature floor vote",
    billKey: "ny-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "NY", name: "New York" }],
    source: NY_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const nyAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => nyAttachStateRecordFrom(nyData as unknown as NyData, nyBills as unknown as NyBillsFile, page, politicianId, opts);
