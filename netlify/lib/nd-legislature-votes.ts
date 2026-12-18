// ─────────────────────────────────────────────────────────────────────────────
// North Dakota Legislative Assembly — the separate "State record (North Dakota Legislative Assembly)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-north-dakota-bills.json is a hand-reviewed list of North Dakota
// bills (69th Regular Session 2025 and Jan 2026 Special Session) whose official
// Title and text point one way on an issue key. db/nd-legislature-votes.json
// (scripts/nd-legislature-votes-build.mjs) holds the official Final Passage
// floor votes for those bills only, from each bill's ndlegis.gov action records,
// with each voter matched deterministically by official biography slug to one
// profile (and departed members Liz Conmy, Jared C. Hagert, Cynthia
// Schreiber-Beck, Jeremy L. Olson, Josh Christy, Emily O'Brien, and Josh
// Boschee never credited to their successors).
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's last recorded Final Passage floor vote, skipped when the losing
// side is under 10% of yes + no. Only the member's own Yes or No counts. NO
// WEIGHTS: each mapping row is one idea and counts 1 on its topic (the browser
// read, voting-record.js PDXStateRecord, adds rows on the same topic and side).
// Same shape as the Idaho/Colorado/Montana/South Dakota/Nebraska/Nevada records,
// so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import ndData from "../../db/nd-legislature-votes.json" with { type: "json" };
import ndBills from "../../db/vr-north-dakota-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type NdRoll = {
  b: string;
  s?: string;
  c: "H" | "S";
  d: string;
  vk?: string;
  m: string | null;
  r: string | null;
  t: number[];
  v: Record<string, "Y" | "N" | "A">;
  departed?: { name: string; slug?: string; vote: string; why: string }[];
};
export type NdData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; outcome?: string | null }>;
  rolls: NdRoll[];
};
export type NdBillMapping = {
  bill: string;
  year?: number;
  session?: string;
  title?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type NdBillsFile = { bills: NdBillMapping[]; _refused?: { bill: string; why: string }[] };

export const ND_SOURCE = "North Dakota Legislative Branch roll call records (ndlegis.gov)";
export const ND_COUNTING_MOTION = "Last Final Passage floor vote in each chamber";
export const ND_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^(HB|SB|HCR|SCR)\s+\d+(?:\s+\(Jan 2026 Sp\.\))?$/;

export const ndVotesUrl = (session: string | null | undefined, billNum: string | null | undefined, fallback: string) =>
  session && billNum
    ? "https://ndlegis.gov/assembly/69-2025/" + encodeURIComponent(session) + "/bill-actions/ba" + encodeURIComponent(billNum) + ".html"
    : fallback;

/**
 * A mapping is usable only with an official ndlegis.gov source, and issues
 * that each carry exactly a key, a direction and a rationale. Any other field
 * on an issue (a weight, a level, a primary label) makes the whole mapping unusable.
 */
export function ndMappingOk(m: NdBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (!/^https:\/\/(?:www\.)?ndlegis\.gov\//.test(String(m.sourceUrl || ""))) return false;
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

export function ndLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < ND_LOPSIDED_BELOW;
}

const rollOrder = (r: NdRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function ndCountingRolls(data: NdData, file: NdBillsFile): Map<number, NdBillMapping> {
  const byBill = new Map<string, NdBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) if (ndMappingOk(m)) byBill.set(m.bill, m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(r.b)) return;
    const k = r.b + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, NdBillMapping>();
  for (const i of last.values()) if (!ndLopsided(data.rolls[i].t)) out.set(i, byBill.get(data.rolls[i].b)!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function ndStateRecordFrom(data: NdData, file: NdBillsFile, politicianId: string): StateRecord | null {
  const counting = ndCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[r.b];
    const billNum = meta?.billNum || (/^[A-Z]+\s+(\d+)/.exec(r.b)?.[1] ?? null);
    votes.push({
      key: "ND-" + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("ND", chamberOf(r.c)),
      motion: r.m || "Final Passage",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: ndVotesUrl(r.s || meta?.session || m.session, billNum, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "ND",
    stateName: "North Dakota",
    label: "State record (North Dakota Legislative Assembly)",
    source: ND_SOURCE,
    mappingFile: "db/vr-north-dakota-bills.json",
    rules: {
      countingMotion: ND_COUNTING_MOTION,
      lopsidedBelow: ND_LOPSIDED_BELOW,
      mappedBills: (file?.bills || []).filter(ndMappingOk).length,
    },
    votes,
  };
}

const norm = (s: unknown) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Normalizes "HB 1540", "HB1540", "HB 1624 (Jan 2026 Sp.)" -> "HB1540" / "HB1624". */
const billKey = (s: unknown) => {
  const t = String(s || "").toUpperCase().replace(/\(JAN\s+2026\s+SP\.?\)/g, "").trim();
  const m = /^([A-Z]+)\s*0*(\d+)$/.exec(t);
  return m ? m[1] + String(+m[2]) : norm(t);
};

/**
 * Adds the North Dakota State record to page 1 (unfiltered) of a member's
 * state-votes page, and marks the rows that are counting votes. When the member
 * has no Open States rows yet, the page is built from the official votes in the
 * file.
 */
export function ndAttachStateRecordFrom(
  data: NdData,
  file: NdBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = ndStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = ndCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "ND" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key,
    state: "ND",
    stateName: "North Dakota",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "North Dakota Legislative Assembly floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "North Dakota Legislative Assembly floor vote",
    billKey: "nd-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "ND", name: "North Dakota" }],
    source: ND_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const ndAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => ndAttachStateRecordFrom(ndData as unknown as NdData, ndBills as unknown as NdBillsFile, page, politicianId, opts);
