// ─────────────────────────────────────────────────────────────────────────────
// Idaho Legislature — the separate "State record (Idaho Legislature)"
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/vr-idaho-bills.json is a hand-reviewed list of Idaho bills (2025 and
// 2026 regular sessions) whose official text points one way on an issue key.
// db/id-legislature-votes.json (scripts/id-legislature-votes-build.mjs) holds
// the official floor votes on those bills only, from each bill's page on
// legislature.idaho.gov, with each printed name matched to one profile (a
// substitute's vote is never credited to the member).
//
// COUNTING. For each mapped bill, ONE roll call per chamber counts: that
// chamber's last recorded floor vote on the bill (passage, adoption or
// concurrence), skipped when the losing side is under 10% of yes + no. Only the
// member's own Yes or No counts. NO WEIGHTS: each mapping row is one idea and
// counts 1 on its topic (the browser read, voting-record.js PDXStateRecord, adds
// rows on the same topic and side). Same shape as the Wyoming record
// (the Wyoming pilot), so the profile draws it unchanged.
//
// WHAT IT NEVER DOES. No database, no Blobs, no vr_* or pdx_vote_actions row, no
// change to the federal Direction Match headline, Evidence Locker, ground truth,
// publish or promotion. Its output goes to the ?view=state-votes response only.

import idData from "../../db/id-legislature-votes.json" with { type: "json" };
import idBills from "../../db/vr-idaho-bills.json" with { type: "json" };
import { stateChamberLabel } from "./state-votes-read.js";
import type { StateVotesPage, StateVoteItem, StateRecord, StateRecordVote, StateRecordIssue } from "./state-votes-read.js";

export type IdRoll = { b: string; c: "H" | "S"; d: string; m: string | null; r: string | null; t: number[]; v: Record<string, "Y" | "N" | "A">; unmatched?: { name: string; vote: string; why: string }[] };
export type IdData = { bills: Record<string, { title?: string | null; outcome?: string | null }>; rolls: IdRoll[] };
export type IdBillMapping = { bill: string; title?: string; sourceUrl: string; textUrl?: string; sopUrl?: string; issues: StateRecordIssue[] };
export type IdBillsFile = { bills: IdBillMapping[]; _refused?: { bill: string; why: string }[] };

export const ID_SOURCE = "Idaho Legislature bill pages (legislature.idaho.gov)";
export const ID_COUNTING_MOTION = "Last floor vote in each chamber";
export const ID_LOPSIDED_BELOW = 0.1;
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);

/** "2026/H0516" → { year: "2026", label: "H 516" }. */
export function idBill(bk: string): { year: string; bill: string; label: string } {
  const [year, bill] = String(bk || "").split("/");
  const m = /^([A-Z]+)0*(\d+)$/.exec(bill || "");
  return { year, bill, label: m ? m[1] + " " + m[2] : bill || "" };
}
export const idBillUrl = (bk: string) => { const { year, bill } = idBill(bk); return "https://legislature.idaho.gov/sessioninfo/" + encodeURIComponent(year) + "/legislation/" + encodeURIComponent(bill) + "/"; };

/**
 * A mapping is usable only with an official source, and issues that each carry
 * exactly a key, a direction and a rationale. Any other field on an issue (a
 * weight, a level, a primary label) makes the whole mapping unusable.
 */
export function idMappingOk(m: IdBillMapping | null | undefined): boolean {
  if (!m || typeof m.bill !== "string" || !/^\d{4}\/[A-Z]+\d+$/.test(m.bill)) return false;
  if (!/^https:\/\/legislature\.idaho\.gov\//.test(String(m.sourceUrl || ""))) return false;
  const iss = Array.isArray(m.issues) ? m.issues : [];
  return iss.length > 0 && iss.every((x) => x && Object.keys(x).every((k) => ISSUE_FIELDS.has(k)) && KEY.test(String(x.issueKey)) &&
    SUPPORT.test(String(x.supportMeaning)) && typeof x.rationale === "string" && x.rationale.trim().length >= 20);
}

export function idLopsided(t: number[] | null | undefined): boolean {
  const y = (t && t[0]) || 0, n = (t && t[1]) || 0;
  if (y + n <= 0) return true;
  return Math.min(y, n) / (y + n) < ID_LOPSIDED_BELOW;
}

/** roll index → mapping, for every roll call that counts. */
export function idCountingRolls(data: IdData, file: IdBillsFile): Map<number, IdBillMapping> {
  const byBill = new Map<string, IdBillMapping>();
  for (const m of (file && Array.isArray(file.bills) ? file.bills : [])) if (idMappingOk(m)) byBill.set(m.bill, m);
  const last = new Map<string, number>();
  (data?.rolls || []).forEach((r, i) => {
    if (!byBill.has(r.b)) return;
    const k = r.b + "|" + r.c, j = last.get(k);
    if (j === undefined || data.rolls[j].d <= r.d) last.set(k, i);
  });
  const out = new Map<number, IdBillMapping>();
  for (const i of last.values()) if (!idLopsided(data.rolls[i].t)) out.set(i, byBill.get(data.rolls[i].b)!);
  return out;
}

const tallyOf = (t: number[]) => (t.length >= 2 ? { yes: t[0] || 0, no: t[1] || 0, other: t[2] || 0 } : null);
const chamberOf = (c: "H" | "S") => (c === "S" ? "senate" : "house");

export function idStateRecordFrom(data: IdData, file: IdBillsFile, politicianId: string): StateRecord | null {
  const counting = idCountingRolls(data, file);
  const votes: StateRecordVote[] = [];
  for (const [i, m] of counting) {
    const r = data.rolls[i], code = r.v && r.v[politicianId];
    if (code !== "Y" && code !== "N") continue;
    const b = idBill(r.b);
    votes.push({
      key: "ID-" + b.year + "-" + b.bill + "-" + r.c + "-" + r.d,
      billRef: r.b, bill: b.label, title: data.bills?.[r.b]?.title || m.title || null,
      chamber: chamberOf(r.c), chamberLabel: stateChamberLabel("ID", chamberOf(r.c)),
      motion: r.m || "Floor vote", date: r.d, position: code === "Y" ? "yea" : "nay", voteWord: code === "Y" ? "Yes" : "No",
      result: r.r || null, tally: tallyOf(r.t || []), sourceUrl: idBillUrl(r.b),
      digestUrl: typeof m.sopUrl === "string" && /^https:\/\/legislature\.idaho\.gov\//.test(m.sopUrl) ? m.sopUrl : null,
      outcome: data.bills?.[r.b]?.outcome || null,
      issues: m.issues.map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale })),
    });
  }
  if (!votes.length) return null;
  votes.sort((a, b) => b.date.localeCompare(a.date) || (a.key < b.key ? 1 : -1));
  return {
    kind: "state-record", state: "ID", stateName: "Idaho", label: "State record (Idaho Legislature)", source: ID_SOURCE,
    mappingFile: "db/vr-idaho-bills.json",
    rules: { countingMotion: ID_COUNTING_MOTION, lopsidedBelow: ID_LOPSIDED_BELOW, mappedBills: (file?.bills || []).filter(idMappingOk).length },
    votes,
  };
}

const norm = (s: unknown) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^([A-Z]+)0+/, "$1");

/**
 * Adds the Idaho State record to page 1 (unfiltered) of a member's state-votes
 * page, and marks the rows that are counting votes. When the member has no
 * Open States rows yet, the page is built from the official votes in the file.
 */
export function idAttachStateRecordFrom(data: IdData, file: IdBillsFile, page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }): StateVotesPage | null {
  const rec = idStateRecordFrom(data, file, politicianId);
  if (!rec) return page;
  const counting = idCountingRolls(data, file);
  const countKey = new Map<string, string[]>();
  for (const [i, m] of counting) { const r = data.rolls[i]; countKey.set(norm(idBill(r.b).bill) + "|" + chamberOf(r.c) + "|" + r.d, m.issues.map((x) => x.issueKey)); }
  const mark = (it: StateVoteItem): StateVoteItem => {
    if (it.state !== "ID" || (it.vote !== "yes" && it.vote !== "no")) return it;
    const keys = countKey.get(norm(it.bill) + "|" + it.chamber + "|" + it.date);
    return keys ? { ...it, counted: true, countsToward: keys } : it;
  };
  const first = Math.max(1, opts.page | 0) === 1 && !opts.issue;
  if (page && page.total > 0) return { ...page, items: page.items.map(mark), ...(first ? { stateRecord: rec } : {}) };
  if (!first) return page;
  const items: StateVoteItem[] = rec.votes.slice(0, Math.max(1, opts.pageSize | 0)).map((v) => ({
    key: v.key, state: "ID", stateName: "Idaho", chamber: v.chamber, chamberLabel: v.chamberLabel, bill: v.bill, title: v.title,
    motion: "Idaho Legislature floor vote · " + v.motion, date: v.date, vote: v.position === "yea" ? "yes" : "no", voteWord: v.voteWord,
    result: v.result, resultLabel: v.result, tally: v.tally, sourceUrl: v.sourceUrl, sourceName: "Idaho Legislature floor vote",
    billKey: "id-" + v.billRef.toLowerCase().replace("/", "-"), subjects: [], topics: [], counted: true, countsToward: v.issues.map((x) => x.issueKey),
  }));
  return {
    politicianId, kind: "state-legislature-votes", total: rec.votes.length, hiddenAsCurated: 0, capped: false, page: 1,
    pageSize: Math.max(1, opts.pageSize | 0), hasMore: rec.votes.length > items.length, states: [{ code: "ID", name: "Idaho" }],
    source: ID_SOURCE, issue: null, topics: {}, items, through: rec.votes[0]?.date || null, asOf: null, stateRecord: rec,
  };
}

export const idAttachStateRecord = (page: StateVotesPage | null, politicianId: string, opts: { page: number; pageSize: number; issue?: string | null }) =>
  idAttachStateRecordFrom(idData as unknown as IdData, idBills as unknown as IdBillsFile, page, politicianId, opts);
