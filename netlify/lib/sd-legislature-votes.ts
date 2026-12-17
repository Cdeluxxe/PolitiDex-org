// ─────────────────────────────────────────────────────────────────────────────
// South Dakota Legislature — the separate "State record (South Dakota Legislature)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-south-dakota-bills.json is a hand-reviewed list of South Dakota bills (2025
// and 2026 regular sessions, 100th and 101st Legislature) whose official text points one way on an
// issue key. db/sd-legislature-votes.json (scripts/sd-legislature-votes-build.mjs)
// holds the official floor votes on passage for those bills only (Do Pass, Do Pass as
// amended, Concur in amendments, Conference Committee report adopted, Veto
// override), from the Legislature's own vote records (sdlegislature.gov/api/Votes),
// with each legislator matched by the Legislature's PersonId to one profile.
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's last recorded floor vote on passage (Do Pass, Do Pass as amended, Concur
// in amendments, Conference Committee report adopted, or Veto override), skipped when the losing side is under 10%
// of yes + no. Only the member's own Yes or No counts. NO WEIGHTS: each mapping
// row is one idea and counts 1 on its topic (the browser read, voting-record.js
// PDXStateRecord, adds rows on the same topic and side). Same shape as the
// Idaho, Colorado and Montana records, so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import sdData from "../../db/sd-legislature-votes.json" with { type: "json" };
import sdBills from "../../db/vr-south-dakota-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type SdRoll = { b: string; y: number; c: "H" | "S"; d: string; ts?: string; m: string | null; r: string | null; t: number[]; u?: string; v: Record<string, "Y" | "N" | "A">; unmatched?: { name: string; vote: string; why: string }[] };
export type SdData = { bills: Record<string, { title?: string | null; outcome?: string | null; sourceUrl?: string | null }>; rolls: SdRoll[] };
export type SdBillMapping = { bill: string; year: number; title?: string; sourceUrl: string; issues: StateRecordIssue[] };
export type SdBillsFile = { bills: SdBillMapping[]; _refused?: { bill: string; why: string }[] };

export const SD_SOURCE = "South Dakota Legislature floor vote records (sdlegislature.gov)";
export const SD_COUNTING_MOTION = "Last floor vote on passage in each chamber";
export const SD_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^[HS]B \d+$/;

const LC: Record<string, string> = Object.fromEntries(Object.entries((sdData as unknown as { bills: Record<string, { sourceUrl?: string }> }).bills || {}).map(([k, v]) => [k, String(v?.sourceUrl || "")]));
/** Official bill page on sdlegislature.gov for a mapped bill, keyed by session year and number ("2025 SB 190"). */
export const sdBillUrl = (ref: string) => LC[ref] || "https://sdlegislature.gov/";

/**
 * A mapping is usable only with an official source, and issues that each carry
 * exactly a key, a direction and a rationale. Any other field on an issue (a
 * weight, a level, a primary label) makes the whole mapping unusable.
 */
export function sdMappingOk(m: SdBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (m.year !== 2025 && m.year !== 2026) return false;
  if (!/^https:\/\/sdlegislature\.gov\/Session\/Bill\/\d+$/.test(String(m.sourceUrl || ""))) return false;
  const iss = Array.isArray(m.issues) ? m.issues : [];
  return iss.length > 0 && iss.every((x) => x && Object.keys(x).every((k) => ISSUE_FIELDS.has(k)) && KEY.test(String(x.issueKey)) &&
    SUPPORT.test(String(x.supportMeaning)) && typeof x.rationale === "string" && x.rationale.trim().length >= 20);
}

export function sdLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < SD_LOPSIDED_BELOW;
}

// Compare by instant: the official time carries its Central offset (-06:00 in winter, -05:00 in summer).
const when = (r: SdRoll) => { const t = Date.parse(r.ts || r.d); return Number.isNaN(t) ? 0 : t; };
/** "2025 SB 190": the same bill number can be used in both sessions. */
export const sdRollKey = (r: { b: string; y: number }) => r.y + " " + r.b;
const sdMapKey = (m: { bill: string; year: number }) => m.year + " " + m.bill;

/** roll index → mapping, for every roll call that counts. */
export function sdCountingRolls(data: SdData, file: SdBillsFile): Map<number, SdBillMapping> {
  const byBill = new Map<string, SdBillMapping>();
  for (const m of (file && Array.isArray(file.bills) ? file.bills : [])) if (sdMappingOk(m)) byBill.set(sdMapKey(m), m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(sdRollKey(r))) return;
    const k = sdRollKey(r) + "|" + r.c, j = last.get(k);
    if (j === undefined || when(data.rolls[j]) <= when(r)) last.set(k, i);
  });
  const out = new Map<number, SdBillMapping>();
  for (const i of last.values()) if (!sdLopsided(data.rolls[i].t)) out.set(i, byBill.get(sdRollKey(data.rolls[i]))!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");
/** UTC calendar day of an official South Dakota time, which carries its Central offset ("2025-03-12T10:00:00-05:00"), or null. */
export function sdUtcDay(ts: string | undefined): string | null {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(String(ts || ""))) return null;
  const d = new Date(String(ts));
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

export function sdStateRecordFrom(data: SdData, file: SdBillsFile, politicianId: string): StateRecord | null {
  const counting = sdCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    votes.push({
      key: "SD-" + r.y + "-" + r.b + "-" + r.c + "-" + r.d + (r.u ? "-" + r.u : ""),
      billRef: r.b, bill: r.b + " (" + r.y + ")", title: data.bills?.[sdRollKey(r)]?.title || m.title || null,
      chamber: chamberOf(r.c), chamberLabel: stateChamberLabel("SD", chamberOf(r.c)),
      motion: r.m || "Floor vote", date: r.d, position: code === "Y" ? "yea" : "nay", voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null, tally: tallyOf(r.t || []),
      sourceUrl: sdBillUrl(sdRollKey(r)),
      digestUrl: null,
      outcome: data.bills?.[sdRollKey(r)]?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record", state: "SD", stateName: "South Dakota", label: "State record (South Dakota Legislature)", source: SD_SOURCE,
    mappingFile: "db/vr-south-dakota-bills.json",
    rules: { countingMotion: SD_COUNTING_MOTION, lopsidedBelow: SD_LOPSIDED_BELOW, mappedBills: (file?.bills || []).filter(sdMappingOk).length },
    votes,
  };
}

const norm = (s: unknown) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Open States prints South Dakota bills as "HB 809" (or "HB809"); both → "HB809". */
const billKey = (s: unknown) => {
  const m = /^([A-Z]+)\s*(\d+)$/.exec(String(s || "").toUpperCase().trim());
  return m ? m[1] + String(+m[2]) : norm(s);
};

/**
 * Adds the South Dakota State record to page 1 (unfiltered) of a member's state-votes
 * page, and marks the rows that are counting votes. When the member has no
 * Open States rows yet, the page is built from the official votes in the file.
 */
export function sdAttachStateRecordFrom(data: SdData, file: SdBillsFile, page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }): StateVotesPage | null {
  const rec = sdStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = sdCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i], keys = m.issues.map((x) => x.issueKey), base = billKey(r.b) + "|" + chamberOf(r.c) + "|";
    countKey.set(base + r.d, keys);
    // Open States may date a vote in UTC. A South Dakota evening vote after 6 PM
    // local time (7 PM in winter) falls on the next UTC day, so that day is matched too.
    const utc = sdUtcDay(r.ts);
    if (utc && utc !== r.d) countKey.set(base + utc, keys);
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "SD" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key, state: "SD", stateName: "South Dakota", chamber: v.chamber, chamberLabel: v.chamberLabel, bill: v.bill, title: v.title,
    motion: "South Dakota Legislature floor vote · " + v.motion, date: v.date, vote: v.position === "yea" ? "yes" : "no", voteWord: v.voteWord,
    result: v.result, resultLabel: v.result, tally: v.tally, sourceUrl: v.sourceUrl, sourceName: "South Dakota Legislature floor vote",
    billKey: "sd-" + v.date.slice(0, 4) + "-" + v.billRef.toLowerCase().replace(/\s+/g, ""), subjects: [], topics: [], counted: true, countsToward: v.issues.map((x) => x.issueKey),
  }));
  return {
    politicianId, kind: "state-legislature-votes", total: rec.votes.length, hiddenAsCurated: 0, capped: false, page: 1,
    pageSize: Math.max(1, opts.pageSize | 0), hasMore: rec.votes.length > items.length, states: [{ code: "SD", name: "South Dakota" }],
    source: SD_SOURCE, issue: null, topics: {}, items, through: rec.votes[0]?.date || null, asOf: null, stateRecord: rec,
  };
}

export const sdAttachStateRecord = (page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }) =>
  sdAttachStateRecordFrom(sdData as unknown as SdData, sdBills as unknown as SdBillsFile, page, politicianId, opts);
