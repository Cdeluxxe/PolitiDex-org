// ─────────────────────────────────────────────────────────────────────────────
// Montana Legislature — the separate "State record (Montana Legislature)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-montana-bills.json is a hand-reviewed list of Montana bills (2025
// regular session, 69th Legislature) whose official text points one way on an
// issue key. db/mt-legislature-votes.json (scripts/mt-legislature-votes-build.mjs)
// holds the official 3rd-reading floor votes on passage for those bills only,
// from the Legislature's own vote records (api.legmt.gov), with each legislator
// matched by the Legislature's legislator id to one profile.
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's last recorded 3rd-reading floor vote on passage (3rd Reading, 3rd
// Reading on the other chamber's amendments, or 3rd Reading on a conference or
// free conference committee report), skipped when the losing side is under 10%
// of yes + no. Only the member's own Yes or No counts. NO WEIGHTS: each mapping
// row is one idea and counts 1 on its topic (the browser read, voting-record.js
// PDXStateRecord, adds rows on the same topic and side). Same shape as the
// Idaho and Colorado records, so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import mtData from "../../db/mt-legislature-votes.json" with { type: "json" };
import mtBills from "../../db/vr-montana-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type MtRoll = { b: string; c: "H" | "S"; d: string; ts?: string; m: string | null; r: string | null; t: number[]; u?: string; v: Record<string, "Y" | "N" | "A">; unmatched?: { name: string; vote: string; why: string }[] };
export type MtData = { bills: Record<string, { title?: string | null; outcome?: string | null; sourceUrl?: string | null }>; rolls: MtRoll[] };
export type MtBillMapping = { bill: string; title?: string; sourceUrl: string; issues: StateRecordIssue[] };
export type MtBillsFile = { bills: MtBillMapping[]; _refused?: { bill: string; why: string }[] };

export const MT_SOURCE = "Montana Legislature floor vote records (api.legmt.gov)";
export const MT_COUNTING_MOTION = "Last floor vote on passage in each chamber";
export const MT_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^[HS]B \d+$/;

const LC: Record<string, string> = Object.fromEntries(Object.entries((mtData as unknown as { bills: Record<string, { sourceUrl?: string }> }).bills || {}).map(([k, v]) => [k, String(v?.sourceUrl || "")]));
/** Official bill page on bills.legmt.gov for a mapped bill ("HB 809"). */
export const mtBillUrl = (ref: string) => LC[ref] || "https://bills.legmt.gov/";

/**
 * A mapping is usable only with an official source, and issues that each carry
 * exactly a key, a direction and a rationale. Any other field on an issue (a
 * weight, a level, a primary label) makes the whole mapping unusable.
 */
export function mtMappingOk(m: MtBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (!/^https:\/\/bills\.legmt\.gov\//.test(String(m.sourceUrl || ""))) return false;
  const iss = Array.isArray(m.issues) ? m.issues : [];
  return iss.length > 0 && iss.every((x) => x && Object.keys(x).every((k) => ISSUE_FIELDS.has(k)) && KEY.test(String(x.issueKey)) &&
    SUPPORT.test(String(x.supportMeaning)) && typeof x.rationale === "string" && x.rationale.trim().length >= 20);
}

export function mtLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < MT_LOPSIDED_BELOW;
}

const when = (r: MtRoll) => r.ts || r.d;

/** roll index → mapping, for every roll call that counts. */
export function mtCountingRolls(data: MtData, file: MtBillsFile): Map<number, MtBillMapping> {
  const byBill = new Map<string, MtBillMapping>();
  for (const m of (file && Array.isArray(file.bills) ? file.bills : [])) if (mtMappingOk(m)) byBill.set(m.bill, m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(r.b)) return;
    const k = r.b + "|" + r.c, j = last.get(k);
    if (j === undefined || when(data.rolls[j]) <= when(r)) last.set(k, i);
  });
  const out = new Map<number, MtBillMapping>();
  for (const i of last.values()) if (!mtLopsided(data.rolls[i].t)) out.set(i, byBill.get(data.rolls[i].b)!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");
/** UTC calendar day of a Montana local time ("2025-03-06T18:23:28"), or null. */
function utcDay(ts: string | undefined): string | null {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)$/.exec(String(ts || ""));
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  // US Mountain time: daylight time (UTC-6) from the second Sunday in March to the first Sunday in November.
  const nthSunday = (month: number, n: number) => { const first = new Date(Date.UTC(y, month - 1, 1)).getUTCDay(); return 1 + ((7 - first) % 7) + 7 * (n - 1); };
  const start = nthSunday(3, 2), end = nthSunday(11, 1);
  const after = (mm: number, dd: number, hh: number) => mm > 3 || (mm === 3 && (dd > start || (dd === start && hh >= 2)));
  const before = (mm: number, dd: number, hh: number) => mm < 11 || (mm === 11 && (dd < end || (dd === end && hh < 2)));
  const off = after(mo, d, +m[4]) && before(mo, d, +m[4]) ? 6 : 7;
  return new Date(Date.UTC(y, mo - 1, d, +m[4] + off, +m[5], +m[6])).toISOString().slice(0, 10);
}

export function mtStateRecordFrom(data: MtData, file: MtBillsFile, politicianId: string): StateRecord | null {
  const counting = mtCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    votes.push({
      key: "MT-" + r.b + "-" + r.c + "-" + r.d + (r.u ? "-" + r.u : ""),
      billRef: r.b, bill: r.b, title: data.bills?.[r.b]?.title || m.title || null,
      chamber: chamberOf(r.c), chamberLabel: stateChamberLabel("MT", chamberOf(r.c)),
      motion: r.m || "Floor vote", date: r.d, position: code === "Y" ? "yea" : "nay", voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null, tally: tallyOf(r.t || []),
      sourceUrl: mtBillUrl(r.b),
      digestUrl: null,
      outcome: data.bills?.[r.b]?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record", state: "MT", stateName: "Montana", label: "State record (Montana Legislature)", source: MT_SOURCE,
    mappingFile: "db/vr-montana-bills.json",
    rules: { countingMotion: MT_COUNTING_MOTION, lopsidedBelow: MT_LOPSIDED_BELOW, mappedBills: (file?.bills || []).filter(mtMappingOk).length },
    votes,
  };
}

const norm = (s: unknown) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Open States prints Montana bills as "HB 809" (or "HB809"); both → "HB809". */
const billKey = (s: unknown) => {
  const m = /^([A-Z]+)\s*(\d+)$/.exec(String(s || "").toUpperCase().trim());
  return m ? m[1] + String(+m[2]) : norm(s);
};

/**
 * Adds the Montana State record to page 1 (unfiltered) of a member's state-votes
 * page, and marks the rows that are counting votes. When the member has no
 * Open States rows yet, the page is built from the official votes in the file.
 */
export function mtAttachStateRecordFrom(data: MtData, file: MtBillsFile, page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }): StateVotesPage | null {
  const rec = mtStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = mtCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i], keys = m.issues.map((x) => x.issueKey), base = billKey(r.b) + "|" + chamberOf(r.c) + "|";
    countKey.set(base + r.d, keys);
    // Open States dates a vote in UTC. A Montana evening vote after 5 PM local time
    // (for example SB 437 in the Senate, March 6, 2025, 6:23 PM) falls on the next UTC
    // day, so that day is matched too.
    const utc = utcDay(r.ts);
    if (utc && utc !== r.d) countKey.set(base + utc, keys);
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "MT" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key, state: "MT", stateName: "Montana", chamber: v.chamber, chamberLabel: v.chamberLabel, bill: v.bill, title: v.title,
    motion: "Montana Legislature floor vote · " + v.motion, date: v.date, vote: v.position === "yea" ? "yes" : "no", voteWord: v.voteWord,
    result: v.result, resultLabel: v.result, tally: v.tally, sourceUrl: v.sourceUrl, sourceName: "Montana Legislature floor vote",
    billKey: "mt-" + v.billRef.toLowerCase(), subjects: [], topics: [], counted: true, countsToward: v.issues.map((x) => x.issueKey),
  }));
  return {
    politicianId, kind: "state-legislature-votes", total: rec.votes.length, hiddenAsCurated: 0, capped: false, page: 1,
    pageSize: Math.max(1, opts.pageSize | 0), hasMore: rec.votes.length > items.length, states: [{ code: "MT", name: "Montana" }],
    source: MT_SOURCE, issue: null, topics: {}, items, through: rec.votes[0]?.date || null, asOf: null, stateRecord: rec,
  };
}

export const mtAttachStateRecord = (page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }) =>
  mtAttachStateRecordFrom(mtData as unknown as MtData, mtBills as unknown as MtBillsFile, page, politicianId, opts);
