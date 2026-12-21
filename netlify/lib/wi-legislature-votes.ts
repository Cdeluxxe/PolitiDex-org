// ─────────────────────────────────────────────────────────────────────────────
// Wisconsin Legislature — the separate "State record (Wisconsin Legislature)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-wisconsin-bills.json is a hand-reviewed list of Wisconsin
// Legislature bills of the 2025-2026 Regular Session (enacted 2025 Wisconsin
// Acts and major dual-chamber contested bills vetoed by the Governor) whose
// text points one way on a canonical PolitiDex issue key.
// db/wi-legislature-votes.json (scripts/wi-legislature-votes-build.mjs) holds
// each chamber's final binding floor passage or concurrence roll call picked
// for those bills only. Every active profiled Wisconsin state legislator is
// matched deterministically to one PolitiDex profile (official tallies verified
// member-by-member against the official docs.legis.wisconsin.gov Senate and
// Assembly roll-call vote pages). Every member row across all 33 Senators and
// 99 Assembly Representatives is also kept in the roll's "members" map, keyed
// by chamber and printed roll-call name, so future profiled Wisconsin
// legislators and crossover candidates can be matched without re-downloading
// official vote sheets.
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's final binding passage/concurrence floor roll call, skipped when
// the losing side is under 10% of yes + no. Only the member's own Yes or No
// counts (Absent, Not Voting, and Paired votes do not count). Each mapping row
// is one idea and counts 1 on its topic.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import wiData from "../../db/wi-legislature-votes.json" with { type: "json" };
import wiBills from "../../db/vr-wisconsin-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type WiRoll = {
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
export type WiData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: WiRoll[];
};
export type WiBillMapping = {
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
export type WiBillsFile = { bills: WiBillMapping[]; _refused?: { bill: string; why: string }[] };

export const WI_SOURCE =
  "Wisconsin State Legislature official proposal records and Senate/Assembly floor roll-call votes (docs.legis.wisconsin.gov, 2025-2026 Regular Session)";
export const WI_LOPSIDED_BELOW = 0.1;
export const WI_COUNTING_MOTION = "Final binding floor passage or concurrence vote in each chamber";

export function wiLopsided(t: number[]): boolean {
  const y = t[0] || 0, n = t[1] || 0;
  return y + n <= 0 ? true : Math.min(y, n) / (y + n) < WI_LOPSIDED_BELOW;
}

const VALID_SUPPORT = new Set(["yea_supports", "yea_opposes"]);

export function wiMappingOk(m: WiBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !m.bill.trim()) return false;
  if (typeof m.sourceUrl !== "string" || !m.sourceUrl.startsWith("https://docs.legis.wisconsin.gov/")) return false;
  if (!Array.isArray(m.issues) || !m.issues.length) return false;
  return m.issues.every(
    (x) =>
      x &&
      typeof x.issueKey === "string" &&
      x.issueKey.trim().length > 0 &&
      VALID_SUPPORT.has(x.supportMeaning) &&
      typeof x.rationale === "string" &&
      x.rationale.trim().length > 0
  );
}

const mapKey = (session: string | undefined, bill: string) =>
  (session ? session.trim() + "/" : "") + bill.trim().toUpperCase().replace(/\s+/g, " ");

const rollOrder = (r: WiRoll) => (r.d || "") + "|" + (r.vk || "");

export function wiVotesUrl(u: string | undefined, fallback: string): string {
  return typeof u === "string" && u.startsWith("https://docs.legis.wisconsin.gov/") ? u : fallback;
}

export function wiCountingRolls(data: WiData, file: WiBillsFile): Map<number, WiBillMapping> {
  const byBill = new Map<string, WiBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) {
    if (!wiMappingOk(m)) continue;
    byBill.set(mapKey(m.session, m.bill), m);
  }
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    const mk = mapKey(r.s, r.b);
    if (!byBill.has(mk)) return;
    const k = mk + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, WiBillMapping>();
  for (const i of last.values()) {
    const r = data.rolls[i];
    if (!wiLopsided(r.t)) out.set(i, byBill.get(mapKey(r.s, r.b))!);
  }
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function wiStateRecordFrom(data: WiData, file: WiBillsFile, politicianId: string): StateRecord | null {
  const counting = wiCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[mapKey(r.s, r.b)] || data.bills?.[r.b];
    votes.push({
      key: "WI-" + (r.s ? r.s + "-" : "") + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("WI", chamberOf(r.c)),
      motion: r.m || "Floor Vote",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: wiVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || m.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "WI",
    stateName: "Wisconsin",
    label: "State record (Wisconsin Legislature)",
    source: WI_SOURCE,
    rule: WI_COUNTING_MOTION + ", when at least 10% of Yes/No votes are on the losing side. Each mapped issue counts 1.",
    lopsidedBelow: WI_LOPSIDED_BELOW,
    total: votes.length,
    votes,
  };
}

const billKey = (s: string | null | undefined) => String(s || "").replace(/\s+/g, "").toUpperCase();

/**
 * Attach Wisconsin's State record to a ?view=state-votes page for a Wisconsin
 * legislator; returns page unchanged for everyone else.
 */
export function wiAttachStateRecordFrom(
  data: WiData,
  file: WiBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = wiStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = wiCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "WI" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    id: v.key,
    state: "WI",
    stateName: "Wisconsin",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "Wisconsin Legislature floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "Wisconsin Legislature floor vote",
    billKey: "wi-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "WI", name: "Wisconsin" }],
    source: WI_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const wiAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => wiAttachStateRecordFrom(wiData as unknown as WiData, wiBills as unknown as WiBillsFile, page, politicianId, opts);
