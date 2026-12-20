// ─────────────────────────────────────────────────────────────────────────────
// New Hampshire General Court — the separate "State record (New Hampshire General Court)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-new-hampshire-bills.json is a hand-reviewed list of New Hampshire
// General Court bills (2025–2026 Regular Sessions) whose official enacted title
// and text point one way on an issue key.
// db/nh-legislature-votes.json (scripts/nh-legislature-votes-build.mjs) holds
// the official House & Senate floor roll-call votes (gc.nh.gov) picked for
// those bills only, with each active profiled voter matched deterministically
// to one PolitiDex profile (and full-chamber official tallies verified against
// gc.nh.gov roll-call records).
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's recorded floor roll-call vote, skipped when the losing side is
// under 10% of yes + no. Only the member's own Yes or No counts. Each mapping
// row is one idea and counts 1 on its topic (the browser read, voting-record.js
// PDXStateRecord, adds rows on the same topic and side).
// Same shape as the MO/MS/MN/MI/ME/IN/TX/OK/ID/CO/MT/SD/NE/NV/ND/AZ/NM/AK/HI/DE/RI/WV
// records, so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import nhData from "../../db/nh-legislature-votes.json" with { type: "json" };
import nhBills from "../../db/vr-new-hampshire-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type NhRoll = {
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
export type NhData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; chapter?: string | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: NhRoll[];
};
export type NhBillMapping = {
  bill: string;
  year?: number;
  session?: string;
  lsr?: string;
  chapter?: string;
  title?: string;
  officialTitle?: string;
  outcome?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type NhBillsFile = { bills: NhBillMapping[]; _refused?: { bill: string; why: string }[] };

export const NH_SOURCE = "New Hampshire General Court official bill status & House/Senate floor roll-call records (gc.nh.gov)";
export const NH_COUNTING_MOTION = "The last floor passage, concurrence, or conference committee report roll-call vote in each chamber";
export const NH_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^(HB|SB) \d+$/;
const OFFICIAL_BILL_URL = /^https:\/\/(www\.)?(gc\.nh\.gov|gencourt\.state\.nh\.us)\//;
const OFFICIAL_ROLL_URL = /^https:\/\/(www\.)?(gc\.nh\.gov|gencourt\.state\.nh\.us)\//;

export const nhVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && OFFICIAL_ROLL_URL.test(rollUrl) ? rollUrl : fallback;

/**
 * A mapping is usable only with an official gc.nh.gov / gencourt.state.nh.us
 * source, and issues that each carry exactly a key, a direction and a
 * rationale. Any extra field on an issue makes the whole mapping unusable.
 */
export function nhMappingOk(m: NhBillMapping | null | undefined): boolean {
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

export function nhLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < NH_LOPSIDED_BELOW;
}

const rollOrder = (r: NhRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function nhCountingRolls(data: NhData, file: NhBillsFile): Map<number, NhBillMapping> {
  const byBill = new Map<string, NhBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) if (nhMappingOk(m)) byBill.set(m.bill, m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(r.b)) return;
    const k = r.b + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, NhBillMapping>();
  for (const i of last.values()) if (!nhLopsided(data.rolls[i].t)) out.set(i, byBill.get(data.rolls[i].b)!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function nhStateRecordFrom(data: NhData, file: NhBillsFile, politicianId: string): StateRecord | null {
  const counting = nhCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[r.b];
    votes.push({
      key: "NH-" + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("NH", chamberOf(r.c)),
      motion: r.m || "Final Passage",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: nhVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "NH",
    stateName: "New Hampshire",
    label: "State record (New Hampshire General Court)",
    source: NH_SOURCE,
    rule: NH_COUNTING_MOTION + ", when at least 10% of Yes/No votes are on the losing side. Each mapped issue counts 1.",
    lopsidedBelow: NH_LOPSIDED_BELOW,
    total: votes.length,
    votes,
  };
}

const billKey = (s: string | null | undefined) => String(s || "").replace(/\s+/g, "").toUpperCase();

/**
 * Attach New Hampshire's State record to a ?view=state-votes page for a New
 * Hampshire legislator; returns page unchanged for everyone else.
 */
export function nhAttachStateRecordFrom(
  data: NhData,
  file: NhBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = nhStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = nhCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "NH" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    id: v.key,
    state: "NH",
    stateName: "New Hampshire",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "New Hampshire General Court floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "New Hampshire General Court floor vote",
    billKey: "nh-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "NH", name: "New Hampshire" }],
    source: NH_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const nhAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => nhAttachStateRecordFrom(nhData as unknown as NhData, nhBills as unknown as NhBillsFile, page, politicianId, opts);
