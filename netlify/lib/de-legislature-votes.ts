// ─────────────────────────────────────────────────────────────────────────────
// Delaware General Assembly — the separate "State record (Delaware General Assembly)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-delaware-bills.json is a hand-reviewed list of Delaware General
// Assembly bills (153rd General Assembly, 2025-2026) whose official Title and
// synopsis point one way on an issue key.
// db/de-legislature-votes.json holds the official floor Final Passage / Veto
// Override votes for those bills only, from legis.delaware.gov, with each voter
// matched deterministically by official roll-call name to one profile (and
// departed 2025 House member Stell Parker Selby [HD 20, resigned 2025-06-24;
// succeeded by Alonna Berry via 2025-08-05 special election] isolated in
// roll.departed so votes never leak to her successor).
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's last recorded floor Final Passage / Veto Override vote, skipped
// when the losing side is under 10% of yes + no. Only the member's own Yes or
// No counts. NO WEIGHTS: each mapping row is one idea and counts 1 on its topic
// (the browser read, voting-record.js PDXStateRecord, adds rows on the same
// topic and side). Same shape as the ID/CO/MT/SD/NE/NV/ND/AZ/NM records, so
// the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import deData from "../../db/de-legislature-votes.json" with { type: "json" };
import deBills from "../../db/vr-delaware-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type DeRoll = {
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
export type DeData = {
  bills: Record<string, { title?: string | null; officialTitle?: string | null; session?: string | null; billNum?: string | null; legislationId?: number | null; outcome?: string | null; sourceUrl?: string | null }>;
  rolls: DeRoll[];
};
export type DeBillMapping = {
  bill: string;
  year?: number;
  session?: string;
  title?: string;
  sourceUrl: string;
  issues: StateRecordIssue[];
};
export type DeBillsFile = { bills: DeBillMapping[]; _refused?: { bill: string; why: string }[] };

export const DE_SOURCE = "Delaware General Assembly official floor roll calls (legis.delaware.gov)";
export const DE_COUNTING_MOTION = "Last floor Final Passage / Veto Override vote in each chamber";
export const DE_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^(?:(?:HS|SS)\s+\d+\s+for\s+)?(HB|SB|HJR|SJR)\s+\d+$/;

export const deVotesUrl = (rollUrl: string | null | undefined, fallback: string) =>
  rollUrl && /^https:\/\/legis\.delaware\.gov\//.test(rollUrl) ? rollUrl : fallback;

/**
 * A mapping is usable only with an official legis.delaware.gov source, and
 * issues that each carry exactly a key, a direction and a rationale. Any other
 * field on an issue (a weight, a level, a primary label) makes the whole
 * mapping unusable.
 */
export function deMappingOk(m: DeBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (!/^https:\/\/legis\.delaware\.gov\//.test(String(m.sourceUrl || ""))) return false;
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

export function deLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < DE_LOPSIDED_BELOW;
}

const rollOrder = (r: DeRoll) => r.d + "|" + String(r.vk || "");

/** roll index -> mapping, for every roll call that counts. */
export function deCountingRolls(data: DeData, file: DeBillsFile): Map<number, DeBillMapping> {
  const byBill = new Map<string, DeBillMapping>();
  for (const m of file && Array.isArray(file.bills) ? file.bills : []) if (deMappingOk(m)) byBill.set(m.bill, m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(r.b)) return;
    const k = r.b + "|" + r.c, j = last.get(k);
    if (j === undefined || rollOrder(data.rolls[j]) <= rollOrder(r)) last.set(k, i);
  });
  const out = new Map<number, DeBillMapping>();
  for (const i of last.values()) if (!deLopsided(data.rolls[i].t)) out.set(i, byBill.get(data.rolls[i].b)!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function deStateRecordFrom(data: DeData, file: DeBillsFile, politicianId: string): StateRecord | null {
  const counting = deCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const meta = data.bills?.[r.b];
    votes.push({
      key: "DE-" + r.b.replace(/\s+/g, "") + "-" + r.c + "-" + r.d + (r.vk ? "-" + r.vk : ""),
      billRef: r.b,
      bill: r.b,
      title: meta?.title || m.title || null,
      chamber: chamberOf(r.c),
      chamberLabel: stateChamberLabel("DE", chamberOf(r.c)),
      motion: r.m || "Final Passage",
      date: r.d,
      position: code === "Y" ? "yea" : "nay",
      voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null,
      tally: tallyOf(r.t || []),
      sourceUrl: deVotesUrl(r.u, m.sourceUrl),
      digestUrl: m.sourceUrl,
      outcome: meta?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record",
    state: "DE",
    stateName: "Delaware",
    label: "State record (Delaware General Assembly)",
    source: DE_SOURCE,
    mappingFile: "db/vr-delaware-bills.json",
    rules: {
      countingMotion: DE_COUNTING_MOTION,
      lopsidedBelow: DE_LOPSIDED_BELOW,
      mappedBills: (file?.bills || []).filter(deMappingOk).length,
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
 * Adds the Delaware State record to page 1 (unfiltered) of a member's
 * state-votes page, and marks the rows that are counting votes. When the member
 * has no Open States rows yet, the page is built from the official votes in the
 * file.
 */
export function deAttachStateRecordFrom(
  data: DeData,
  file: DeBillsFile,
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
): StateVotesPage | null {
  const rec = deStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = deCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i];
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey));
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "DE" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key,
    state: "DE",
    stateName: "Delaware",
    chamber: v.chamber,
    chamberLabel: v.chamberLabel,
    bill: v.bill,
    title: v.title,
    motion: "Delaware General Assembly floor vote · " + v.motion,
    date: v.date,
    vote: v.position === "yea" ? "yes" : "no",
    voteWord: v.voteWord,
    result: v.result,
    resultLabel: v.result,
    tally: v.tally,
    sourceUrl: v.sourceUrl,
    sourceName: "Delaware General Assembly floor vote",
    billKey: "de-" + v.billRef.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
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
    states: [{ code: "DE", name: "Delaware" }],
    source: DE_SOURCE,
    issue: null,
    topics: {},
    items,
    through: rec.votes[0]?.date || null,
    asOf: null,
    stateRecord: rec,
  };
}

export const deAttachStateRecord = (
  page: StateVotesPage | null,
  politicianId: string,
  opts: { page: number; pageSize: number; issue?: string | null }
) => deAttachStateRecordFrom(deData as unknown as DeData, deBills as unknown as DeBillsFile, page, politicianId, opts);
