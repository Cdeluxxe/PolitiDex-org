// ─────────────────────────────────────────────────────────────────────────────
// Nebraska Legislature — the separate "State record (Nebraska Legislature)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-nebraska-bills.json is a hand-reviewed list of Nebraska bills (2025
// and 2026 regular sessions, 109th Legislature) whose official text points one way on an
// issue key. db/ne-legislature-votes.json (scripts/ne-legislature-votes-build.mjs)
// holds the official Final Reading passage and veto override floor votes for those
// bills only, from the Legislature's own vote records
// (nebraskalegislature.gov/bills/view_votes.php), with each senator matched
// deterministically to one sitting PolitiDex profile.
//
// COUNTING. Nebraska has a 49-seat unicameral Legislature (represented as chamber
// "senate" / "Nebraska Legislature"). For each mapped bill, ONE roll call counts:
// the last recorded Final Reading passage or veto override floor vote, skipped
// when the losing side is under 10% of yes + no. Only the senator's own Yes or
// No counts. NO WEIGHTS: each mapping row is one idea and counts 1 on its topic
// (the browser read, voting-record.js PDXStateRecord, adds rows on the same topic
// and side). Same shape as the Idaho, Colorado, Montana, and South Dakota records,
// so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import neData from "../../db/ne-legislature-votes.json" with { type: "json" };
import neBills from "../../db/vr-nebraska-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type NeRoll = { b: string; y: number; c: "S"; d: string; ts?: string; m: string | null; r: string | null; t: number[]; u?: string; v: Record<string, "Y" | "N" | "A">; unmatched?: { name: string; vote: string; why: string }[] };
export type NeData = { bills: Record<string, { title?: string | null; outcome?: string | null; sourceUrl?: string | null }>; rolls: NeRoll[] };
export type NeBillMapping = { bill: string; year: number; title?: string; sourceUrl: string; issues: StateRecordIssue[] };
export type NeBillsFile = { bills: NeBillMapping[]; _refused?: { bill: string; year: number; why: string }[] };

export const NE_SOURCE = "Nebraska Legislature floor vote records (nebraskalegislature.gov)";
export const NE_COUNTING_MOTION = "Last Final Reading or override floor vote";
export const NE_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const REF = /^LB \d+$/;

const LC: Record<string, string> = Object.fromEntries(
  Object.entries((neData as unknown as { bills: Record<string, { sourceUrl?: string }> }).bills || {}).map(([k, v]) => [k, String(v?.sourceUrl || "")])
);
/** Official bill page on nebraskalegislature.gov for a mapped bill, keyed by session year and number ("2025 LB 89"). */
export const neBillUrl = (ref: string) => LC[ref] || "https://nebraskalegislature.gov/";

/**
 * A mapping is usable only with an official source, and issues that each carry
 * exactly a key, a direction and a rationale. Any other field on an issue (a
 * weight, a level, a primary label) makes the whole mapping unusable.
 */
export function neMappingOk(m: NeBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !REF.test(m.bill)) return false;
  if (m.year !== 2025 && m.year !== 2026) return false;
  if (!/^https:\/\/nebraskalegislature\.gov\/bills\/view_bill\.php\?DocumentID=\d+$/.test(String(m.sourceUrl || ""))) return false;
  const iss = Array.isArray(m.issues) ? m.issues : [];
  return iss.length > 0 && iss.every((x) => x && Object.keys(x).every((k) => ISSUE_FIELDS.has(k)) && KEY.test(String(x.issueKey)) &&
    SUPPORT.test(String(x.supportMeaning)) && typeof x.rationale === "string" && x.rationale.trim().length >= 20);
}

export function neLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < NE_LOPSIDED_BELOW;
}

const when = (r: NeRoll) => {
  const t = Date.parse(r.ts || r.d);
  const seq = Number(r.u) || 0;
  return (Number.isNaN(t) ? 0 : t) * 1e6 + seq;
};
/** "2025 LB 89": bill identified by session year and bill number. */
export const neRollKey = (r: { b: string; y: number }) => r.y + " " + r.b;
const neMapKey = (m: { bill: string; year: number }) => m.year + " " + m.bill;

/** roll index -> mapping, for every roll call that counts. */
export function neCountingRolls(data: NeData, file: NeBillsFile): Map<number, NeBillMapping> {
  const byBill = new Map<string, NeBillMapping>();
  for (const m of (file && Array.isArray(file.bills) ? file.bills : [])) if (neMappingOk(m)) byBill.set(neMapKey(m), m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(neRollKey(r))) return;
    const k = neRollKey(r) + "|" + r.c, j = last.get(k);
    if (j === undefined || when(data.rolls[j]) <= when(r)) last.set(k, i);
  });
  const out = new Map<number, NeBillMapping>();
  for (const i of last.values()) if (!neLopsided(data.rolls[i].t)) out.set(i, byBill.get(neRollKey(data.rolls[i]))!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (_c: "S") => "senate";

export function neStateRecordFrom(data: NeData, file: NeBillsFile, politicianId: string): StateRecord | null {
  const counting = neCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    votes.push({
      key: "NE-" + r.y + "-" + r.b + "-" + r.c + "-" + r.d + (r.u ? "-" + r.u : ""),
      billRef: r.b, bill: r.b + " (" + r.y + ")", title: data.bills?.[neRollKey(r)]?.title || m.title || null,
      chamber: chamberOf(r.c), chamberLabel: stateChamberLabel("NE", chamberOf(r.c)),
      motion: r.m || "Final Reading", date: r.d, position: code === "Y" ? "yea" : "nay", voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null, tally: tallyOf(r.t || []),
      sourceUrl: neBillUrl(neRollKey(r)),
      digestUrl: null,
      outcome: data.bills?.[neRollKey(r)]?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record", state: "NE", stateName: "Nebraska", label: "State record (Nebraska Legislature)", source: NE_SOURCE,
    mappingFile: "db/vr-nebraska-bills.json",
    rules: { countingMotion: NE_COUNTING_MOTION, lopsidedBelow: NE_LOPSIDED_BELOW, mappedBills: (file?.bills || []).filter(neMappingOk).length },
    votes,
  };
}

const norm = (s: unknown) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Open States prints Nebraska bills as "LB 89" (or "LB89"); both -> "LB89". */
const billKey = (s: unknown) => {
  const m = /^([A-Z]+)\s*(\d+)$/.exec(String(s || "").toUpperCase().trim());
  return m ? m[1] + String(+m[2]) : norm(s);
};

/**
 * Adds the Nebraska State record to page 1 (unfiltered) of a member's state-votes
 * page, and marks the rows that are counting votes. When the member has no
 * Open States rows yet, the page is built from the official votes in the file.
 */
export function neAttachStateRecordFrom(data: NeData, file: NeBillsFile, page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }): StateVotesPage | null {
  const rec = neStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = neCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) {
    const r = data.rolls[i], keys = m.issues.map((x) => x.issueKey);
    countKey.set(billKey(r.b) + "|" + chamberOf(r.c) + "|" + r.d, keys);
  }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "NE" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(billKey(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key, state: "NE", stateName: "Nebraska", chamber: v.chamber, chamberLabel: v.chamberLabel, bill: v.bill, title: v.title,
    motion: "Nebraska Legislature floor vote · " + v.motion, date: v.date, vote: v.position === "yea" ? "yes" : "no", voteWord: v.voteWord,
    result: v.result, resultLabel: v.result, tally: v.tally, sourceUrl: v.sourceUrl, sourceName: "Nebraska Legislature floor vote",
    billKey: "ne-" + v.date.slice(0, 4) + "-" + v.billRef.toLowerCase().replace(/\s+/g, ""), subjects: [], topics: [], counted: true, countsToward: v.issues.map((x) => x.issueKey),
  }));
  return {
    politicianId, kind: "state-legislature-votes", total: rec.votes.length, hiddenAsCurated: 0, capped: false, page: 1,
    pageSize: Math.max(1, opts.pageSize | 0), hasMore: rec.votes.length > items.length, states: [{ code: "NE", name: "Nebraska" }],
    source: NE_SOURCE, issue: null, topics: {}, items, through: rec.votes[0]?.date || null, asOf: null, stateRecord: rec,
  };
}

export const neAttachStateRecord = (page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }) =>
  neAttachStateRecordFrom(neData as unknown as NeData, neBills as unknown as NeBillsFile, page, politicianId, opts);
