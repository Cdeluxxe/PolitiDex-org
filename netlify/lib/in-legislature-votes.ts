// ─────────────────────────────────────────────────────────────────────────────
// Indiana General Assembly — the separate "State record (Indiana General Assembly)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-indiana-bills.json is a hand-reviewed list of Indiana General
// Assembly bills (124th General Assembly, 2025–2026 Regular Sessions) whose
// official Title and digest point one way on an issue key.
// db/in-legislature-votes.json (scripts/in-legislature-votes-build.mjs) holds
// the official floor Third Reading / Conference Committee Report / Concurrence
// / Veto Override votes for those bills only, from iga.in.gov House & Senate
// roll-call PDFs, with each voter matched deterministically to one profile
// (and departed or off-roster 124th General Assembly members isolated in
// roll.departed so votes never leak to successors).
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's last recorded floor Third Reading / Conference Committee Report /
// Concurrence / Veto Override vote, skipped when the losing side is under 10%
// of yes + no. Only the member's own Yes or No counts. NO WEIGHTS: each mapping
// row is one idea and counts 1 on its topic (the browser read, voting-record.js
// PDXStateRecord, adds rows on the same topic and side). Same shape as the
// ID/CO/MT/SD/NE/NV/ND/AZ/NM/AK/OK records, so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import inData from "../../db/in-legislature-votes.json" with { type: "json" };
import inBills from "../../db/vr-indiana-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type InRoll = {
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
  departed?: { name: string; vote: string; why: string }[];
};
export type InData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: InRoll[];
};
export type InBillMapping = {
  bill: string;
  year?: number;
  session?: string;
  title?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type InBillsFile = { bills: InBillMapping[]; _refused?: { bill: string; why: string }[] };

export const IN_SOURCE = "Indiana General Assembly official House & Senate roll-call votes (iga.in.gov)";
export const IN_COUNTING_MOTION = "Last floor Third Reading / Conference Committee Report / Concurrence / Veto Override vote in each chamber";
export const IN_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^(HB|SB|HJR|SJR)\s+\d+$/;

export const inVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && /^https:\/\/(?:www\.)?iga\.in\.gov\//.test(rollUrl) ? rollUrl : fallback;

/**
 * A mapping is usable only with an official iga.in.gov source, and issues
 * that each carry exactly a key, a direction and a rationale. Any other field
 * on an issue (a weight, a level, a primary label) makes the whole mapping unusable.
 */
export function inMappingOk(m: InBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (!/^https:\/\/(?:www\.)?iga\.in\.gov\//.test(String(m.sourceUrl || ""))) return false;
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

export function inLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < IN_LOPSIDED_BELOW;
}

const rollOrder = (r: InRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function inCountingRolls(data: InData, file: InBillsFile): Map<number, InBillMapping> {
  const byBill = new Map<string, InBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) if (inMappingOk(m)) byBill.set(m.bill, m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(r.b)) return;
    const k = r.b + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, InBillMapping>();
  for (const i of last.values()) if (!inLopsided(data.rolls[i].t)) out.set(i, byBill.get(data.rolls[i].b)!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function inStateRecordFrom(data: InData, file: InBillsFile, politicianId: string): StateRecord | null {
  const counting = inCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[r.b];
    votes.push({
      key: "IN-" + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("IN", chamberOf(r.c)),
      motion: r.m || "Final Passage",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: inVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "IN",
    stateName: "Indiana",
    label: "State record (Indiana General Assembly)",
    source: IN_SOURCE,
    mappingFile: "db/vr-indiana-bills.json",
    rules: {
      countingMotion: IN_COUNTING_MOTION,
      lopsidedBelow: IN_LOPSIDED_BELOW,
      mappedBills: (file?.bills || []).filter(inMappingOk).length,
    },
    votes,
  };
}

const norm = (s: unknown) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const billKey = (s: unknown) => {
  const t = String(s || "").toUpperCase().trim();
  const m = /^([A-Z]+)\s*0*(\d+)$/.exec(t);
  return m ? m[1] + String(+m[2]) : norm(t);
};

/**
 * Adds the Indiana State record to page 1 (unfiltered) of a member's
 * state-votes page, and marks the rows that are counting votes. When the member
 * has no Open States rows yet, the page is built from the official votes in the
 * file.
 */
export function inAttachStateRecordFrom(
  data: InData,
  file: InBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = inStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = inCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "IN" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key,
    state: "IN",
    stateName: "Indiana",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "Indiana General Assembly floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "Indiana General Assembly floor vote",
    billKey: "in-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "IN", name: "Indiana" }],
    source: IN_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const inAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => inAttachStateRecordFrom(inData as unknown as InData, inBills as unknown as InBillsFile, page, politicianId, opts);
