// ─────────────────────────────────────────────────────────────────────────────
// South Carolina General Assembly — the separate "State record (South Carolina General Assembly)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-south-carolina-bills.json is a hand-reviewed list of enacted Acts
// of the 126th South Carolina General Assembly (2025-2026), signed by Governor
// Henry McMaster (including budget Acts with line-item vetoes) or enacted over
// the Governor's veto, whose enacted content points one way on an issue key.
// db/sc-legislature-votes.json (scripts/sc-legislature-votes-build.mjs) holds
// each chamber's final binding floor roll call picked for those bills only:
// each chamber's successful veto override vote for overridden bills, or the
// chamber's last passage, concurrence, or conference report adoption vote on
// the enacted text. Each active profiled voter is matched deterministically to
// one PolitiDex profile (official tallies verified member-by-member against the
// named voter lists in the official scstatehouse.gov roll-call PDFs). Every
// member row of every counting roll call is also kept in the roll's "members"
// map, keyed by chamber and printed roll-call name (with "memberNames" lookup),
// so unprofiled legislators and crossover candidates can be matched without
// re-downloading the official PDFs.
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's final binding passage floor roll call, skipped when the losing side
// is under 10% of yes + no. Only the member's own Yes or No counts. Each
// mapping row is one idea and counts 1 on its topic.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import scData from "../../db/sc-legislature-votes.json" with { type: "json" };
import scBills from "../../db/vr-south-carolina-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type ScRoll = {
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
export type ScData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; actNumber?: number | null; outcome?: string | null; sourceUrl?: string | null }>;
  memberNames?: Record<string, string>;
  rolls: ScRoll[];
};
export type ScBillMapping = {
  bill: string;
  billNumber?: number;
  year?: number;
  session?: string;
  actNumber?: number;
  title?: string;
  officialTitle?: string;
  outcome?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type ScBillsFile = { bills: ScBillMapping[]; _refused?: { bill: string; why: string }[] };

export const SC_SOURCE =
  "South Carolina General Assembly official bill status pages, Acts lists, and Senate and House roll-call vote PDFs (scstatehouse.gov) for the 126th General Assembly (2025-2026): enacted Acts, including veto overrides, and official Senate and House floor roll-call votes";
export const SC_COUNTING_MOTION =
  "The final binding floor roll call in each chamber (the veto override vote for bills enacted over a veto, otherwise the chamber's last passage, concurrence, or conference report vote on the enacted text)";
export const SC_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^[HS] \d+$/;
const OFFICIAL_BILL_URL =
  /^https:\/\/www\.scstatehouse\.gov\/billsearch\.php\?billnumbers=\d+&session=126&summary=B$/;
const OFFICIAL_VOTE_URL =
  /^https:\/\/www\.scstatehouse\.gov\/votehistory\.php\?KEY=\d+$/;

export const scVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && (OFFICIAL_BILL_URL.test(rollUrl) || OFFICIAL_VOTE_URL.test(rollUrl)) ? rollUrl : fallback;

/**
 * A mapping is usable only with an official scstatehouse.gov 126th General Assembly
 * bill status page source, and issues that each carry exactly a key, a direction,
 * and a rationale. Any extra field on an issue makes the whole mapping unusable.
 */
export function scMappingOk(m: ScBillMapping | null | undefined): boolean {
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

export function scLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < SC_LOPSIDED_BELOW;
}

const mapKey = (session: string | undefined, bill: string) => (session ? session + "|" + bill : bill);
const rollOrder = (r: ScRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function scCountingRolls(data: ScData, file: ScBillsFile): Map<number, ScBillMapping> {
  const byBill = new Map<string, ScBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) {
    if (!scMappingOk(m)) continue;
    byBill.set(mapKey(m.session, m.bill), m);
  }
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    const mk = mapKey(r.s, r.b);
    if (!byBill.has(mk)) return;
    const k = mk + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, ScBillMapping>();
  for (const i of last.values()) {
    const r = data.rolls[i];
    if (!scLopsided(r.t)) out.set(i, byBill.get(mapKey(r.s, r.b))!);
  }
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function scStateRecordFrom(data: ScData, file: ScBillsFile, politicianId: string): StateRecord | null {
  const counting = scCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[mapKey(r.s, r.b)] || data.bills?.[r.b];
    votes.push({
      key: "SC-" + (r.s ? r.s + "-" : "") + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("SC", chamberOf(r.c)),
      motion: r.m || "Floor Vote",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: scVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || m.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "SC",
    stateName: "South Carolina",
    label: "State record (South Carolina General Assembly)",
    source: SC_SOURCE,
    rule: SC_COUNTING_MOTION + ", when at least 10% of Yes/No votes are on the losing side. Each mapped issue counts 1.",
    lopsidedBelow: SC_LOPSIDED_BELOW,
    total: votes.length,
    votes,
  };
}

const billKey = (s: string | null | undefined) => String(s || "").replace(/\s+/g, "").toUpperCase();

/**
 * Attach South Carolina's State record to a ?view=state-votes page for a
 * South Carolina legislator; returns page unchanged for everyone else.
 */
export function scAttachStateRecordFrom(
  data: ScData,
  file: ScBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = scStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = scCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "SC" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    id: v.key,
    state: "SC",
    stateName: "South Carolina",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "South Carolina General Assembly floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "South Carolina General Assembly floor vote",
    billKey: "sc-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "SC", name: "South Carolina" }],
    source: SC_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const scAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => scAttachStateRecordFrom(scData as unknown as ScData, scBills as unknown as ScBillsFile, page, politicianId, opts);
