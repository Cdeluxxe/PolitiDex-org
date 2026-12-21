// ─────────────────────────────────────────────────────────────────────────────
// Louisiana Legislature — the separate "State record (Louisiana Legislature)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-louisiana-bills.json is a hand-reviewed list of Louisiana Legislature
// enacted Acts of the 2025 and 2026 Regular Sessions, all signed by the
// Governor, whose enacted content points one way on an issue key.
// db/la-legislature-votes.json (scripts/la-legislature-votes-build.mjs) holds
// each chamber's final binding floor roll call picked for those bills only: the
// chamber's last passage vote on the enacted text (final passage, concurrence
// in the other chamber's amendments, or adoption of a conference committee
// report). Each active
// profiled voter is matched deterministically to one PolitiDex profile (official
// tallies verified member-by-member against the named member lists on the
// official legis.la.gov roll-call vote documents). Every member row of each
// selected roll call is also kept in the roll's "members" map, keyed by chamber
// and the name printed on the roll call, so future profiled Louisiana
// legislators can be matched without re-downloading the official pages.
//
// LINKED CANDIDATE PROFILES. Five sitting Louisiana legislators are profiled as
// U.S. House candidates (edmonds, blake_miguez, stewart_cathey, firment,
// michael_echols). Their roll-call rows are also written into each roll's "v"
// map by the build, so laStateRecordFrom returns their Louisiana State record
// when their politicianId is requested. cmp-data.js names the seat each holds
// today in heldOffice / heldDistrict (display office stays the candidacy), so
// the profile's state-votes block renders it. Nothing here reads or changes
// the federal record.
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's final binding passage floor roll call, skipped
// when the losing side is under 10% of yes + no. Only the member's own Yes or
// No counts. Each mapping row is one idea and counts 1 on its topic (the browser
// read, voting-record.js PDXStateRecord, adds rows on the same topic and side).
// Same shape as the GA/VA/PA/OH/NC/NY/NJ/NH/MO/MS/MN/MI/ME/IN/TX/OK/ID/CO/MT/SD/NE/NV/ND/AZ/NM/AK/HI/DE/RI/WV
// records, so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import laData from "../../db/la-legislature-votes.json" with { type: "json" };
import laBills from "../../db/vr-louisiana-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type LaRoll = {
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
export type LaData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: LaRoll[];
};
export type LaBillMapping = {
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
export type LaBillsFile = { bills: LaBillMapping[]; _refused?: { bill: string; why: string }[] };

export const LA_SOURCE =
  "Louisiana Legislature official bill pages, legislative histories, enrolled Act documents and Senate and House roll-call vote documents (legis.la.gov) for the 2025 and 2026 Regular Sessions: enacted Acts and official Senate and House floor roll-call votes";
export const LA_COUNTING_MOTION = "The final binding floor roll call in each chamber (the chamber's last passage vote on the enacted text: final passage, concurrence in the other chamber's amendments, or adoption of a conference committee report)";
export const LA_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^[HS]B \d+$/;
const OFFICIAL_BILL_URL =
  /^https:\/\/legis\.la\.gov\/legis\/BillInfo\.aspx\?i=\d+$/;
const OFFICIAL_VOTE_URL =
  /^https:\/\/legis\.la\.gov\/legis\/ViewDocument\.aspx\?d=\d+$/;

export const laVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && (OFFICIAL_BILL_URL.test(rollUrl) || OFFICIAL_VOTE_URL.test(rollUrl)) ? rollUrl : fallback;

/**
 * A mapping is usable only with an official legis.la.gov bill page source, and
 * issues that each carry exactly a key, a direction and a rationale. Any extra
 * field on an issue makes the whole mapping unusable.
 */
export function laMappingOk(m: LaBillMapping | null | undefined): boolean {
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

export function laLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < LA_LOPSIDED_BELOW;
}

const mapKey = (session: string | undefined, bill: string) => (session ? session + "|" + bill : bill);
const rollOrder = (r: LaRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function laCountingRolls(data: LaData, file: LaBillsFile): Map<number, LaBillMapping> {
  const byBill = new Map<string, LaBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) {
    if (!laMappingOk(m)) continue;
    byBill.set(mapKey(m.session, m.bill), m);
  }
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    const mk = mapKey(r.s, r.b);
    if (!byBill.has(mk)) return;
    const k = mk + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, LaBillMapping>();
  for (const i of last.values()) {
    const r = data.rolls[i];
    if (!laLopsided(r.t)) out.set(i, byBill.get(mapKey(r.s, r.b))!);
  }
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function laStateRecordFrom(data: LaData, file: LaBillsFile, politicianId: string): StateRecord | null {
  const counting = laCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[mapKey(r.s, r.b)] || data.bills?.[r.b];
    votes.push({
      key: "LA-" + (r.s ? r.s + "-" : "") + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("LA", chamberOf(r.c)),
      motion: r.m || "Floor Vote",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: laVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || m.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "LA",
    stateName: "Louisiana",
    label: "State record (Louisiana Legislature)",
    source: LA_SOURCE,
    rule: LA_COUNTING_MOTION + ", when at least 10% of Yes/No votes are on the losing side. Each mapped issue counts 1.",
    lopsidedBelow: LA_LOPSIDED_BELOW,
    total: votes.length,
    votes,
  };
}

const billKey = (s: string | null | undefined) => String(s || "").replace(/\s+/g, "").toUpperCase();

/**
 * Attach Louisiana's State record to a ?view=state-votes page for a Louisiana
 * legislator; returns page unchanged for everyone else.
 */
export function laAttachStateRecordFrom(
  data: LaData,
  file: LaBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = laStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = laCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "LA" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    id: v.key,
    state: "LA",
    stateName: "Louisiana",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "Louisiana Legislature floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "Louisiana Legislature floor vote",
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
    states: [{ code: "LA", name: "Louisiana" }],
    source: LA_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const laAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => laAttachStateRecordFrom(laData as unknown as LaData, laBills as unknown as LaBillsFile, page, politicianId, opts);
