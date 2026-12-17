// ─────────────────────────────────────────────────────────────────────────────
// Colorado General Assembly — the separate "State record (Colorado General Assembly)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-colorado-bills.json is a hand-reviewed list of Colorado bills (2025
// and 2026 regular sessions) whose official summary points one way on an issue
// key. db/co-legislature-votes.json (scripts/co-legislature-votes-build.mjs)
// holds the official floor votes on passage for those bills only, from each
// bill's vote records on leg.colorado.gov, with each printed name matched to one
// profile.
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's last recorded floor vote on passage (Third Reading, repass,
// concurrence, conference report or veto consideration), skipped when the losing
// side is under 10% of yes + no. Only the member's own Yes or No counts. NO
// WEIGHTS: each mapping row is one idea and counts 1 on its topic (the browser
// read, voting-record.js PDXStateRecord, adds rows on the same topic and side).
// Same shape as the Idaho record, so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import coData from "../../db/co-legislature-votes.json" with { type: "json" };
import coBills from "../../db/vr-colorado-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type CoRoll = { b: string; c: "H" | "S"; d: string; ts?: string; m: string | null; r: string | null; t: number[]; u?: string; v: Record<string, "Y" | "N" | "A">; unmatched?: { name: string; vote: string; why: string }[] };
export type CoData = { bills: Record<string, { title?: string | null; outcome?: string | null }>; rolls: CoRoll[] };
export type CoBillMapping = { bill: string; title?: string; sourceUrl: string; issues: StateRecordIssue[] };
export type CoBillsFile = { bills: CoBillMapping[]; _refused?: { bill: string; why: string }[] };

export const CO_SOURCE = "Colorado General Assembly vote records (leg.colorado.gov)";
export const CO_COUNTING_MOTION = "Last floor vote on passage in each chamber";
export const CO_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^[A-Z]+\d\d-\d+$/;

/** "HB25-1133" → { year: "2025", label: "HB25-1133" }. */
export function coBill(ref: string): { year: string; bill: string; label: string } {
  const m = /^[A-Z]+(\d\d)-\d+$/.exec(String(ref || ""));
  return { year: m ? "20" + m[1] : "", bill: ref, label: ref };
}
export const coBillUrl = (ref: string) => "https://leg.colorado.gov/bills/" + encodeURIComponent(String(ref).toLowerCase());

/**
 * A mapping is usable only with an official source, and issues that each carry
 * exactly a key, a direction and a rationale. Any other field on an issue (a
 * weight, a level, a primary label) makes the whole mapping unusable.
 */
export function coMappingOk(m: CoBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (!/^https:\/\/leg\.colorado\.gov\//.test(String(m.sourceUrl || ""))) return false;
  const iss = Array.isArray(m.issues) ? m.issues : [];
  return iss.length > 0 && iss.every((x) => x && Object.keys(x).every((k) => ISSUE_FIELDS.has(k)) && KEY.test(String(x.issueKey)) &&
    SUPPORT.test(String(x.supportMeaning)) && typeof x.rationale === "string" && x.rationale.trim().length >= 20);
}

export function coLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < CO_LOPSIDED_BELOW;
}

const when = (r: CoRoll) => r.ts || r.d;

/** roll index → mapping, for every roll call that counts. */
export function coCountingRolls(data: CoData, file: CoBillsFile): Map<number, CoBillMapping> {
  const byBill = new Map<string, CoBillMapping>();
  for (const m of (file && Array.isArray(file.bills) ? file.bills : [])) if (coMappingOk(m)) byBill.set(m.bill, m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(r.b)) return;
    const k = r.b + "|" + r.c, j = last.get(k);
    if (j === undefined || when(data.rolls[j]) <= when(r)) last.set(k, i);
  });
  const out = new Map<number, CoBillMapping>();
  for (const i of last.values()) if (!coLopsided(data.rolls[i].t)) out.set(i, byBill.get(data.rolls[i].b)!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function coStateRecordFrom(data: CoData, file: CoBillsFile, politicianId: string): StateRecord | null {
  const counting = coCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    votes.push({
      key: "CO-" + r.b + "-" + r.c + "-" + r.d + (r.u ? "-" + r.u : ""),
      billRef: r.b, bill: r.b, title: data.bills?.[r.b]?.title || m.title || null,
      chamber: chamberOf(r.c), chamberLabel: stateChamberLabel("CO", chamberOf(r.c)),
      motion: r.m || "Floor vote", date: r.d, position: code === "Y" ? "yea" : "nay", voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null, tally: tallyOf(r.t || []),
      sourceUrl: r.u && /^\d+$/.test(r.u) ? "https://leg.colorado.gov/bill_votes/" + r.u : coBillUrl(r.b),
      digestUrl: null,
      outcome: data.bills?.[r.b]?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record", state: "CO", stateName: "Colorado", label: "State record (Colorado General Assembly)", source: CO_SOURCE,
    mappingFile: "db/vr-colorado-bills.json",
    rules: { countingMotion: CO_COUNTING_MOTION, lopsidedBelow: CO_LOPSIDED_BELOW, mappedBills: (file?.bills || []).filter(coMappingOk).length },
    votes,
  };
}

const norm = (s: unknown) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Open States prints Colorado bills as "HB 1133" or "HB25-1133"; both → "HB1133". */
const billKey = (s: unknown) => {
  const t = String(s || "").toUpperCase().trim();
  let m = /^([A-Z]+)\s*\d\d-(\d+)$/.exec(t);            // HB26-1272
  if (!m) m = /^([A-Z]+)\s*(\d+)$/.exec(t);               // HB 1272 / HB1272
  return m ? m[1] + String(+m[2]) : norm(t);
};

/**
 * Adds the Colorado State record to page 1 (unfiltered) of a member's state-votes
 * page, and marks the rows that are counting votes. When the member has no
 * Open States rows yet, the page is built from the official votes in the file.
 */
export function coAttachStateRecordFrom(data: CoData, file: CoBillsFile, page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }): StateVotesPage | null {
  const rec = coStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = coCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) { const r = data.rolls[i]; countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey)); }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "CO" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key, state: "CO", stateName: "Colorado", chamber: v.chamber, chamberLabel: v.chamberLabel, bill: v.bill, title: v.title,
    motion: "Colorado General Assembly floor vote · " + v.motion, date: v.date, vote: v.position === "yea" ? "yes" : "no", voteWord: v.voteWord,
    result: v.result, resultLabel: v.result, tally: v.tally, sourceUrl: v.sourceUrl, sourceName: "Colorado General Assembly floor vote",
    billKey: "co-" + v.billRef.toLowerCase(), subjects: [], topics: [], counted: true, countsToward: v.issues.map((x) => x.issueKey),
  }));
  return {
    politicianId, kind: "state-legislature-votes", total: rec.votes.length, hiddenAsCurated: 0, capped: false, page: 1,
    pageSize: Math.max(1, opts.pageSize | 0), hasMore: rec.votes.length > items.length, states: [{ code: "CO", name: "Colorado" }],
    source: CO_SOURCE, issue: null, topics: {}, items, through: rec.votes[0]?.date || null, asOf: null, stateRecord: rec,
  };
}

export const coAttachStateRecord = (page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }) =>
  coAttachStateRecordFrom(coData as unknown as CoData, coBills as unknown as CoBillsFile, page, politicianId, opts);
