// ─────────────────────────────────────────────────────────────────────────────
// Nevada Legislature — the separate "State record (Nevada Legislature)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-nevada-bills.json is a hand-reviewed list of Nevada bills (83rd
// Regular Session 2025 and 36th Special Session Nov 2025) whose official Title
// and Digest point one way on an issue key. db/nv-legislature-votes.json
// (scripts/nv-legislature-votes-build.mjs) holds the official Final Passage
// floor votes for those bills only, from each bill's NELIS vote records on
// leg.state.nv.us, with each printed "Last, First" voter matched deterministically
// to one profile (and departed members Ken Gray and Toby Yurek never credited
// to their successors).
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's last recorded Final Passage floor vote, skipped when the losing
// side is under 10% of yes + no. Only the member's own Yes or No counts. NO
// WEIGHTS: each mapping row is one idea and counts 1 on its topic (the browser
// read, voting-record.js PDXStateRecord, adds rows on the same topic and side).
// Same shape as the Idaho/Colorado/Montana/South Dakota/Nebraska records, so
// the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import nvData from "../../db/nv-legislature-votes.json" with { type: "json" };
import nvBills from "../../db/vr-nevada-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type NvRoll = {
  b: string;
  s?: string;
  bk?: number;
  c: "H" | "S";
  d: string;
  vk?: number;
  m: string | null;
  r: string | null;
  t: number[];
  v: Record<string, "Y" | "N" | "A">;
  departed?: { name: string; vote: string; why: string }[];
};
export type NvData = {
  bills: Record<string, { title?: string | null; session?: string | null; billKey?: number | null; outcome?: string | null }>;
  rolls: NvRoll[];
};
export type NvBillMapping = {
  bill: string;
  year?: number;
  session?: string;
  billKey?: number;
  title?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type NvBillsFile = { bills: NvBillMapping[]; _refused?: { bill: string; why: string }[] };

export const NV_SOURCE = "Nevada Legislature NELIS roll call records (leg.state.nv.us)";
export const NV_COUNTING_MOTION = "Last Final Passage floor vote in each chamber";
export const NV_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^(AB|SB|AJR|SJR)\s+\d+(?:\s+\(36th Sp\.\))?$/;

export const nvVotesUrl = (session: string | null | undefined, billKey: number | null | undefined, fallback: string) =>
  session && billKey ? "https://www.leg.state.nv.us/App/NELIS/REL/" + encodeURIComponent(session) + "/Bill/" + billKey + "/Votes" : fallback;

/**
 * A mapping is usable only with an official leg.state.nv.us source, and issues
 * that each carry exactly a key, a direction and a rationale. Any other field
 * on an issue (a weight, a level, a primary label) makes the whole mapping unusable.
 */
export function nvMappingOk(m: NvBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (!/^https:\/\/(?:www\.)?leg\.state\.nv\.us\//.test(String(m.sourceUrl || ""))) return false;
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

export function nvLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < NV_LOPSIDED_BELOW;
}

const rollOrder = (r: NvRoll) => r.d + "|" + String(r.vk || 0).padStart(8, "0");

/** roll index -> mapping, for every roll call that counts. */
export function nvCountingRolls(data: NvData, file: NvBillsFile): Map<number, NvBillMapping> {
  const byBill = new Map<string, NvBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) if (nvMappingOk(m)) byBill.set(m.bill, m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(r.b)) return;
    const k = r.b + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, NvBillMapping>();
  for (const i of last.values()) if (!nvLopsided(data.rolls[i].t)) out.set(i, byBill.get(data.rolls[i].b)!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function nvStateRecordFrom(data: NvData, file: NvBillsFile, politicianId: string): StateRecord | null {
  const counting = nvCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[r.b];
    votes.push({
      key: "NV-" + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("NV", chamberOf(r.c)),
      motion: r.m || "Final Passage",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: nvVotesUrl(r.s || meta?.session || m.session, r.bk || meta?.billKey || m.billKey, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "NV",
    stateName: "Nevada",
    label: "State record (Nevada Legislature)",
    source: NV_SOURCE,
    mappingFile: "db/vr-nevada-bills.json",
    rules: {
      countingMotion: NV_COUNTING_MOTION,
      lopsidedBelow: NV_LOPSIDED_BELOW,
      mappedBills: (file?.bills || []).filter(nvMappingOk).length,
    },
    votes,
  };
}

const norm = (s: unknown) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Normalizes "AB 15", "AB15", "AB 4 (36th Sp.)" -> "AB15" / "AB4". */
const billKey = (s: unknown) => {
  const t = String(s || "").toUpperCase().replace(/\(36TH\s+SP\.?\)/g, "").trim();
  const m = /^([A-Z]+)\s*0*(\d+)$/.exec(t);
  return m ? m[1] + String(+m[2]) : norm(t);
};

/**
 * Adds the Nevada State record to page 1 (unfiltered) of a member's state-votes
 * page, and marks the rows that are counting votes. When the member has no
 * Open States rows yet, the page is built from the official votes in the file.
 */
export function nvAttachStateRecordFrom(
  data: NvData,
  file: NvBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = nvStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = nvCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "NV" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key,
    state: "NV",
    stateName: "Nevada",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "Nevada Legislature floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "Nevada Legislature floor vote",
    billKey: "nv-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "NV", name: "Nevada" }],
    source: NV_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const nvAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => nvAttachStateRecordFrom(nvData as unknown as NvData, nvBills as unknown as NvBillsFile, page, politicianId, opts);
