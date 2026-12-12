// ─────────────────────────────────────────────────────────────────────────────
// Action layer v1 — bill topic sorter + raw vote mapping generator
// ─────────────────────────────────────────────────────────────────────────────
// Runs PARALLEL to the stance generator (raw-ingest-cron), never inside it. The
// stance generator reads what politicians SAY; this reads what they DID: federal
// roll calls, each voted-on measure tagged with the issue keys it touches, one
// raw record per member per roll call, and a public bill page per measure.
//
// WHICH ROLL CALLS — CONGRESS BY CONGRESS, RE-DISCOVERED EVERY RUN. Each run
// lists EVERY roll call of the target Congress (Congress.gov's House vote list,
// senate.gov's per-session Senate menus) and works the ones the ledger does not
// hold as final, newest first. The sitting Congress (119th now) is always first,
// because new roll calls land there. When it has nothing left, the run moves to
// the newest ended Congress that is not complete (118th, then 117th …, down to
// FLOOR_CONGRESS). An ended Congress whose lists were read in full, whose every
// roll call is final and whose every bill has a current page is marked
// "complete" (state.congresses) and never queried again. Progress per Congress
// lives in the Blobs state doc — no table.
//
// THE BILL PAGE. After a bill's tags and votes are written, its page record
// (vote-actions-pages.ts — the db/bill-docs.json shape the /b/ template already
// renders) is built from that bill row plus its official Congress.gov record and
// stored in Blobs "bill-pages". A bill whose page is current (same signature) or
// that the build-time snapshot already pages is skipped.
//
// WHAT IT WRITES (pdx_action_bills, pdx_vote_actions — see db/schema.ts):
//   • one bill row per voted-on measure: raw title / summary / official subjects
//     and every issue key the bill's own text matches (presence only — no
//     score, ranking, threshold or cap; the matching signals are kept per key)
//   • one vote row per member per roll call: politician, bill, vote
//     (yes / no / present / not_voting), date, source, question, vote kind and
//     the bill's topic tags
//   • one page record per bill (Blobs "bill-pages"), read by the /b/ document
// WHAT IT NEVER DOES: score, pick a support/oppose direction, flag a
// contradiction, or write any other table / store a public read uses (vr_*, packs,
// pdx_stated_positions, curated stance files). Tags come from the bill's own
// text only — no vote-derived signal and no curated mapping is read.
//
// SOURCES (federal only in v1):
//   House  — Congress.gov API house-vote list + /members (bioguide ids). Needs
//            CONGRESS_GOV_API_KEY; without it the House side is a logged no-op.
//   Senate — senate.gov LIS XML (vote menu + per-vote document). No key. LIS ids
//            resolve to bioguide through the public congress-legislators dataset;
//            an id that does not resolve keeps its LIS id and no politician.
//   Bill text — Congress.gov bill / subjects / summaries / amendment endpoints
//            when the key is set; otherwise the vote document's own title.
//
// INCOMPLETE / DELAYED DATA:
//   • a roll call whose member list is missing or empty is NOT marked done — it
//     is retried on later runs (MAX_ATTEMPTS), then parked as "incomplete"
//   • a roll call with no linked bill (Congress.gov lists some House votes
//     before the measure is attached) is marked "no_measure" and re-checked
//     later with backoff (NO_MEASURE_*) for up to 14 days / 8 attempts, then
//     left as "no_measure" and never retried (Journal / quorum calls stay here)
//   • a roll call with a vote word outside yes/no/present/not voting (Speaker
//     elections, impeachment "Guilty") is parked "unsupported" — nothing is
//     flattened into the four values
//   • a bill read without a CRS summary (summaries lag passage by weeks) is
//     refetched later (META_REFRESH_*) and re-tagged; its vote rows' tags follow
//   • a re-read that shows a different vote updates the row and stamps revised_at
//
// Pure logic over injected deps (fetch, repo, state store, clock) so
// scripts/test-vote-actions.mjs runs it with no network and no database.

import { BILL_KEY_PATTERNS, MAPPED_KEYS } from "./bill-key-patterns.mjs";
import { ISSUE_KEYS, ISSUE_KEYWORDS, mapActionType, canonicalMeasureNumber } from "./vr-normalize.js";
import { ISSUE_TOPIC_VOCAB, DIRECTIONAL_TOPIC_VOCAB, buildTopicRules, buildDirectionalTopicRules } from "./stance-topic-vocab.mjs";
import { RELATED_ISSUE_KEYS } from "./related-issue-keys.mjs";
import { runQuality, pctText } from "./vote-actions-quality.js";
import { type PageBill, PAGES_PER_RUN, PAGE_REFRESH_DAYS, PAGE_REFRESH_MOVING_DAYS, PAGE_MOVING_STATUS, PAGE_MAX_ATTEMPTS, buildBillPage, pageSignature, pageStoreKey, billPageUrl, docKey, wantsPage, pageTags, effectLineOk } from "./vote-actions-pages.js";
import coreCategories from "../../db/issue-core-categories.json" with { type: "json" };
import tagCorrectionsFile from "../../db/vote-actions-tag-corrections.json" with { type: "json" };
import { BODY_SECTION_SEP, stripBoilerplate, stripCitedLaws, stripForTopics, TOPIC_PHRASES, TOPIC_PHRASES_RAW, TEXT_KEY_STOP_TERMS, TEXT_KEY_WEAK_TERMS, stripNonOperativeSubsections, subjectIsAmbiguousOnly, isNonOperativeSection, AMBIGUOUS_TEXT_TERMS, sectionsNeeded, TEXT_MAX_CHARS, billTextFromXml, bodySections, pickTextVersion, govinfoXmlUrl, textFromResponses } from "./bill-text.js";
import { denoise, resolveTitles, titlesShareWords, tariffsAreUtilityOnly, mailBallotRule, topicDirection, evidenceDirection, mirrorKey, oppositeSide, parseCited, citedSectionIndexes, isOperativeSection, sectionLabel, type Side } from "./tagger-side-rules.js";
export { titlesShareWords };
export { BODY_SECTION_SEP, stripBoilerplate, stripCitedLaws, stripForTopics, TOPIC_PHRASES, TOPIC_PHRASES_RAW, TEXT_KEY_STOP_TERMS, TEXT_KEY_WEAK_TERMS, stripNonOperativeSubsections, subjectIsAmbiguousOnly, isNonOperativeSection, AMBIGUOUS_TEXT_TERMS, sectionsNeeded, TEXT_MAX_CHARS, billTextFromXml, bodySections, pickTextVersion, govinfoXmlUrl, textFromResponses };

// ── Knobs ────────────────────────────────────────────────────────────────────
export const TAGGER_VERSION = "va-tagger-v17"; // v17: body first: the bill's own text decides its topics; title / summary / CRS subject-term matches count only where the body is silent on that topic (or no text is on file), never outrank the body's topics, and can be dropped where the body sets the words aside (DROP_BODY_CONTRADICTED_HINTS, off by default); a short display name that shares no real word with the newest official title is not read (the official title is, in its place) · v16: add-only full text: every v15 topic stays (title, summary, CRS subject terms) and the bill's own text (GovInfo XML, one operative section is enough, boilerplate / agency names / cited laws / definitions / boundary text ignored) plus tagger-only topic phrases add topics on top; rolls out a few text reads per run · v15: key-sweep batch 1 (new keys dc_home_rule, pesticide_rules, farm_programs, food_drug_safety; vote rows on measures already on file, no topic-key corrections) · v14: batch-9 sides on new 119th bills (the batch 8 close calls) and the new doge key (data rows, no topic-key corrections) · v13: batch-8 Opposes-first sides on new 119th bills, plus Medicare and Healthcare Supports for H.R. 7909 and S. 5700 (data rows, no topic-key corrections) · v12: batch-7 Opposes and Supports on new 119th bills (data rows, no topic-key corrections) · v11: batch-6 Opposes and Supports on new 119th bills (data rows, no topic-key corrections) · v10: batch-5 reviewed topic-key corrections (stock trading bans, health price transparency, S. 1096, S. 154) · v10: batch-5 reviewed topic-key corrections (stock trading bans, health price transparency, S. 1096, S. 154) · v9: batch-4 corrections · v8: batch-3 reviewed topic-key corrections (mandate-card bills: campaign-finance amendments, term limits, SAVE Act, REINS, DISCLOSE and others) · v7: batch-2 reviewed topic-key corrections (omnibus, defense and foreign-policy bills, China bills) · v6: 55 reviewed wrong-key corrections (db/vote-actions-tag-corrections.json) · v2: no tag-count cap · v3: presence-only · v4: high / low impact tiers · v5: whole-word keywords, measure stoplist, amendments inherit the parent bill, one subject term no longer forces high, reviewed corrections
export const STATE_STORE_NAME = "vote-actions-state";
export const STATE_KEY = "state.json";
export const RUN_BUDGET_MS = 22_000;          // scheduled functions stop at ~30 s
export const FETCH_TIMEOUT_MS = 8_000;
export const MAX_ROLLS_PER_RUN = 12;          // detail fetches per run (both chambers)
export const LOOKBACK_DAYS = 120;             // retired: discovery reads the whole target Congress
export const MAX_ATTEMPTS = 6;                // empty / failed detail fetches before "incomplete"
export const META_REFRESH_PER_RUN = 3;        // bills refetched for a late summary per run
export const META_REFRESH_AFTER_DAYS = 3;
export const META_MAX_ATTEMPTS = 6;
export const RETAG_PER_RUN = 200;             // local re-tags after a tagger version bump
export const TEXT_BACKFILL_PER_RUN = 4;       // bills whose text is read (and stored) per run during a v16+ re-tag
export const TEXT_READ_MIN_LEFT_MS = 12_000;  // start a text read only with this much run budget left
export const LIS_INDEX_MAX_AGE_DAYS = 7;
export const MULTI_TOPIC_CATEGORIES = 3;
// A roll with no linked bill is re-fetched later: the House list often names
// the vote before it names the measure. Backoff hours are after attempt 1, 2, …
// (then the last value repeats). The per-run cap keeps retries from using up
// MAX_ROLLS_PER_RUN — new rolls still get the remaining slots. This job talks
// to Congress.gov / senate.gov, not Open States, so the 200/day state cap is
// not in play; the bound is the function budget and this cap.
export const NO_MEASURE_WINDOW_DAYS = 14;
export const NO_MEASURE_MAX_ATTEMPTS = 8;
export const NO_MEASURE_RETRY_PER_RUN = 4;
export const NO_MEASURE_BACKOFF_HOURS = [1, 3, 6, 12, 24, 48, 72] as const;

const CONGRESS_API = "https://api.congress.gov/v3";
const SENATE_LIS = "https://www.senate.gov/legislative/LIS";
export const LEGISLATORS_URL = "https://unitedstates.github.io/congress-legislators/legislators-current.json";
const UA = "PolitiDex vote-actions/1 (+https://politidex.fyi/crawler)";

// The tag allow-list: the issue-key register the related-issues map relates.
// Both lists are generated from the same register and must agree.
export const TAG_KEYS = new Set<string>((RELATED_ISSUE_KEYS as string[]).filter((k) => ISSUE_KEYS.has(k)));
const CATEGORY_OF: Record<string, string> = (coreCategories as any).categoryOf || {};

// ── Types ────────────────────────────────────────────────────────────────────
export type Vote = "yes" | "no" | "present" | "not_voting";
export type MemberCast = {
  scheme: "bioguide" | "lis";
  id: string;
  name?: string | null;
  party?: string | null;
  state?: string | null;
  vote: Vote;
  voteRaw: string;
};
export type MeasureRef = {
  billKey: string;
  billType: string;         // hr, s, hamdt, pn …
  num: string;
  number: string | null;    // canonical citation
  measureType: "bill" | "resolution" | "amendment" | "nomination";
  parentBillKey: string | null;
  parentBillType?: string | null;
  parentNum?: string | null;
  feedTitle?: string | null; // whatever title / purpose the vote document carries
};
export type RollRecord = {
  jurisdiction: "us";
  chamber: "house" | "senate";
  congress: number;
  session: number;
  roll: number;
  voteDate: string;          // ISO
  question: string | null;
  voteKind: string;
  isProcedural: boolean | null;
  result: string | null;
  sourceUrl: string;
  sourceLabel: string;
  measure: MeasureRef | null;
  members: MemberCast[];
  unsupported: string[];     // vote words outside the four values
};
export type BillMeta = {
  title: string;
  shortTitle?: string | null;
  summary?: string | null;
  policyArea?: string | null;
  subjects?: string[];
  sourceUrl: string;
  metaSource: "congress_gov" | "senate_xml" | "vote_feed";
  parentBillKey?: string | null;
  // TEXT FIRST (va-tagger-v16). The bill's own operative text (the newest text
  // version GovInfo publishes, sections joined by BODY_SECTION_SEP; short-title
  // and table-of-contents sections left out) and its newest official long title.
  // Read from the stored raw payload, never written to a table column.
  text?: string | null;
  textVersion?: string | null;
  officialTitle?: string | null;
  textShortTitle?: string | null;
  textRead?: boolean;   // true once a text read was tried (found or not) for this payload
};
export type ImpactTier = "high" | "low";
// confidence is used ONLY to pick the tier; it never drops or ranks a tag.
export type TagDetail = { key: string; category: string | null; signals: string[]; confidence: number; impactTier: ImpactTier; tierReasons: string[] };
export type TagResult = {
  tags: string[]; highTags: string[]; lowTags: string[]; detail: TagDetail[]; multiTopic: boolean; version: string; untagged?: string;
  bodyContradicted?: string[]; // v17: hint keys the bill's own text set aside (dropped when DROP_BODY_CONTRADICTED_HINTS)
  billImpact: { majorBill: string | null; scale: string | null; minorBill: string | null };
};
export type BillRow = {
  billKey: string; congress: number; measureType: string; billType: string; number: string | null;
  parentBillKey: string | null; title: string; shortTitle: string | null; summary: string; policyArea: string | null;
  officialSubjects: string[]; topicTags: string[]; tagDetail: TagDetail[]; multiTopic: boolean; taggerVersion: string;
  metaSource: string; hasSummary: boolean; metaAttempts: number; metaFetchedAt: string | null; sourceUrl: string;
  rawRef?: string | null;   // raw-ingest-votes key of the bill-metadata payload
};
export type VoteRow = {
  jurisdiction: string; chamber: string; congress: number; session: number; rollNumber: number; voteDate: string;
  billKey: string; parentBillKey: string | null; measureNumber: string | null; politicianId: string | null;
  memberIdScheme: string; memberId: string; bioguideId: string | null; memberName: string | null;
  party: string | null; state: string | null; vote: Vote; voteRaw: string; question: string | null;
  voteKind: string; isProcedural: boolean | null; result: string | null; topicTags: string[];
  taggerVersion: string; sourceUrl: string; sourceLabel: string;
  rawRef?: string | null;   // raw-ingest-votes key of the roll-call payload
};
export interface VoteActionsRepo {
  getBill(billKey: string): Promise<BillRow | null>;
  upsertBill(row: BillRow): Promise<void>;
  // Upsert by the unique roll/member key; returns how many rows were new and how
  // many changed vote on re-read (revised).
  upsertVotes(rows: VoteRow[]): Promise<{ inserted: number; revised: number }>;
  // Copy a bill's (re-)computed tags onto its vote rows.
  retagVotes(billKey: string, tags: string[], version: string): Promise<number>;
  billsNeedingMeta(opts: { olderThan: string; maxAttempts: number; limit: number }): Promise<BillRow[]>;
  billsWithStaleTags(version: string, limit: number): Promise<BillRow[]>;
  // Roster catch-up (optional): bioguide ids on rows with no politician, and a
  // fill of politician_id for the ones the member map now knows. Only rows whose
  // politician_id IS NULL are touched — the value a fresh ingest would write.
  unmappedBioguides?(): Promise<string[]>;
  mapMembers?(pairs: Array<[string, string]>): Promise<number>;
  // LIS catch-up (optional): Senate LIS ids on rows that never got a bioguide id,
  // and a fill of bioguide_id (+ politician_id when the member map knows it) for
  // the ones the LIS index now resolves. Only rows whose bioguide_id IS NULL are touched.
  unresolvedLisIds?(): Promise<string[]>;
  resolveLisMembers?(triples: Array<[string, string, string | null]>): Promise<number>;
  // Every stored bill of one Congress, for its page (vote-actions-pages.ts).
  // Absent → no page is generated and no Congress is marked complete.
  billsForPages?(congress: number): Promise<PageBill[]>;
}

// ── Small helpers ────────────────────────────────────────────────────────────
const str = (v: unknown) => String(v ?? "").trim();
const pad3 = (n: number) => String(n).padStart(3, "0");
const pad5 = (n: number) => String(n).padStart(5, "0");
const DAY = 86_400_000;

export function congressForDate(d: Date): number {
  // A Congress starts on Jan 3 of an odd year; the first two days belong to the outgoing one.
  const y = d.getUTCFullYear();
  const early = d.getUTCMonth() === 0 && d.getUTCDate() < 3;
  const yy = early ? y - 1 : y;
  return Math.floor((yy - 1789) / 2) + 1;
}
export function sessionForDate(d: Date): number {
  const c = congressForDate(d);
  const start = 1789 + 2 * (c - 1);
  const early = d.getUTCMonth() === 0 && d.getUTCDate() < 3;
  return (early ? d.getUTCFullYear() - 1 : d.getUTCFullYear()) - start + 1;
}
export const sessionYear = (congress: number, session: number) => 1789 + 2 * (congress - 1) + (session - 1);

export function normalizeVoteCast(raw: unknown): Vote | null {
  const s = str(raw).toLowerCase();
  if (s === "yea" || s === "aye" || s === "yes") return "yes";
  if (s === "nay" || s === "no") return "no";
  if (s === "present") return "present";
  if (s === "not voting" || s === "not_voting" || s === "notvoting") return "not_voting";
  return null; // "Guilty", a Speaker candidate's name, "Present, Giving Live Pair" …
}

const PROCEDURAL_KINDS = new Set(["procedural", "motion", "cloture"]);
export function classifyVote(question: string | null, measureType?: string | null): { voteKind: string; isProcedural: boolean | null } {
  let kind = mapActionType(question || "");
  if (measureType === "nomination" && kind === "passage") kind = "nomination";
  if (kind === "unknown") return { voteKind: kind, isProcedural: null };
  return { voteKind: kind, isProcedural: PROCEDURAL_KINDS.has(kind) };
}

const TYPE_MEASURE: Record<string, MeasureRef["measureType"]> = {
  hr: "bill", s: "bill", hres: "resolution", sres: "resolution", hjres: "resolution", sjres: "resolution",
  hconres: "resolution", sconres: "resolution", hamdt: "amendment", samdt: "amendment", suamdt: "amendment", pn: "nomination",
};
// "H.R." → hr, "S.J.Res." → sjres, "S.Amdt." → samdt, "PN" → pn
export const typeCode = (t: unknown) => str(t).toLowerCase().replace(/[^a-z]/g, "");

export function measureRef(congress: number, type: unknown, num: unknown, parent?: { type?: unknown; num?: unknown } | null, feedTitle?: string | null): MeasureRef | null {
  const code = typeCode(type);
  const n = str(num).replace(/^0+(?=\d)/, "");
  if (!code || !n || !TYPE_MEASURE[code]) return null;
  // Nomination numbers carry a part suffix ("PN12-3"); keep it in the key.
  const safeNum = n.replace(/[^0-9a-z-]/gi, "").toLowerCase();
  if (!safeNum) return null;
  const pCode = parent ? typeCode(parent.type) : "";
  const pNum = parent ? str(parent.num).replace(/[^0-9]/g, "") : "";
  const parentBillKey = pCode && pNum && TYPE_MEASURE[pCode] ? `us-${congress}-${pCode}-${pNum}` : null;
  return {
    billKey: `us-${congress}-${code}-${safeNum}`,
    billType: code,
    num: safeNum,
    number: code === "pn" ? `PN ${n}` : canonicalMeasureNumber(`${code}${safeNum}`),
    measureType: TYPE_MEASURE[code],
    parentBillKey,
    parentBillType: parentBillKey ? pCode : null,
    parentNum: parentBillKey ? pNum : null,
    feedTitle: feedTitle ? str(feedTitle) : null,
  };
}

// "S. 5" / "H.R. 1" / "S.Amdt. 13" → { type, num }
export function splitCitation(s: unknown): { type: string; num: string } | null {
  const m = str(s).match(/^([A-Za-z.\s]+?)\s*([0-9][0-9-]*)$/);
  return m ? { type: m[1], num: m[2] } : null;
}

// THE SHARED BILL KEY. pdx_action_bills.bill_key is "us-<congress>-<type>-<num>";
// vr_measures has no key column — its identity is (congress, number) where
// number is canonicalMeasureNumber's citation ("H.R. 5000", "H.Amdt. 90"), the
// same helper that fills pdx_action_bills.number. This derives one from the
// other, so both tables join on one canonical id with no new column:
//   vrMeasureBillKey({ congress: 119, number: "H.R. 5000" }) → "us-119-hr-5000"
// Null for a numberless measure (Speaker election, quorum call).
export function vrMeasureBillKey(m: { congress: number | null | undefined; number: string | null | undefined }): string | null {
  const congress = m && m.congress != null ? Number(m.congress) : NaN;
  if (!Number.isInteger(congress) || congress < 1) return null;
  const c = splitCitation(m.number);
  return c ? measureRef(congress, c.type, c.num)?.billKey || null : null;
}

// House "rules" (H.Res. "Providing for consideration of the bill (H.R. 2102) …")
// set floor terms for other bills. Adopting one is a procedural vote, and the
// measure it really concerns is the first bill it names.
export const RULE_TITLE = /^\s*providing for (?:the )?consideration of\b/i;
export function isRuleResolution(billType: string, title: string | null | undefined): boolean {
  return billType === "hres" && RULE_TITLE.test(str(title));
}
export function ruleTarget(congress: number, title: string | null | undefined): string | null {
  const m = str(title).match(/\((H\.\s?R\.|S\.|H\.\s?J\.\s?Res\.|S\.\s?J\.\s?Res\.|H\.\s?Res\.|H\.\s?Con\.\s?Res\.|S\.\s?Con\.\s?Res\.)\s*(\d+)\)/i);
  return m ? measureRef(congress, m[1], m[2])?.billKey || null : null;
}

// ── House (Congress.gov) parsing ─────────────────────────────────────────────
export function houseVoteListRows(data: any): any[] {
  return data?.houseRollCallVotes || data?.votes || [];
}
export function parseHouseVote(row: any, container: any, congress: number): RollRecord | null {
  const session = Number(row?.sessionNumber ?? row?.session ?? container?.sessionNumber);
  const roll = Number(row?.rollCallNumber ?? row?.rollNumber ?? container?.rollCallNumber);
  const date = row?.startDate || container?.startDate || row?.date;
  if (!Number.isFinite(session) || !Number.isFinite(roll) || !date) return null;
  const voteDate = new Date(date);
  if (Number.isNaN(voteDate.getTime())) return null;
  const c = { ...(row || {}), ...(container || {}) };
  const amdt = c.amendmentNumber != null && str(c.amendmentNumber) !== "";
  const measure = amdt
    ? measureRef(congress, c.amendmentType, c.amendmentNumber, { type: c.legislationType, num: c.legislationNumber }, c.amendmentPurpose || null)
    : measureRef(congress, c.legislationType, c.legislationNumber, null, c.legislationTitle || null);
  const question = str(c.voteQuestion ?? c.question) || null;
  const members: MemberCast[] = [];
  const unsupported: string[] = [];
  for (const m of (Array.isArray(container?.results) ? container.results : [])) {
    const id = str(m.bioguideID || m.bioguideId);
    const rawCast = str(m.voteCast ?? m.votePosition);
    const vote = normalizeVoteCast(rawCast);
    if (!vote) { unsupported.push(rawCast || "(blank)"); continue; }
    if (!id) continue;
    members.push({
      scheme: "bioguide", id, vote, voteRaw: rawCast,
      name: [m.firstName, m.lastName].filter(Boolean).join(" ") || m.name || null,
      party: m.voteParty || m.party || null, state: m.voteState || m.state || null,
    });
  }
  const year = voteDate.getUTCFullYear();
  const sourceUrl = str(container?.sourceDataURL) || `https://clerk.house.gov/evs/${sessionYear(congress, session) || year}/roll${pad3(roll)}.xml`;
  return {
    jurisdiction: "us", chamber: "house", congress, session, roll, voteDate: voteDate.toISOString(),
    question, ...classifyVote(question, measure?.measureType), result: str(c.result) || null,
    sourceUrl, sourceLabel: "Office of the Clerk, U.S. House of Representatives",
    measure, members, unsupported,
  };
}

// ── Senate (senate.gov LIS XML) parsing ──────────────────────────────────────
const decodeXml = (s: string) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&");
export function xmlTag(xml: string, name: string): string {
  const m = String(xml || "").match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decodeXml(m[1]).trim() : "";
}
const xmlBlocks = (xml: string, name: string) => String(xml || "").match(new RegExp(`<${name}>[\\s\\S]*?</${name}>`, "g")) || [];

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
// Wall-clock time in Washington → UTC, honouring daylight time.
export function easternToUtc(y: number, mo: number, d: number, h = 12, mi = 0): Date {
  const guess = Date.UTC(y, mo, d, h + 5, mi);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23", day: "numeric" }).formatToParts(new Date(guess));
  const hh = Number(parts.find((p) => p.type === "hour")?.value);
  const dd = Number(parts.find((p) => p.type === "day")?.value);
  let diff = hh - h;
  if (dd !== d) diff += dd > d || (d > 25 && dd === 1) ? 24 : -24;
  return new Date(guess - diff * 3_600_000);
}
// "January 9, 2025, 02:57 PM"
export function parseSenateDate(s: string): Date | null {
  const m = str(s).match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})(?:,?\s*(\d{1,2}):(\d{2})\s*([AP]M))?/i);
  if (!m) return null;
  const mo = MONTHS[m[1].slice(0, 3).toLowerCase()];
  if (mo == null) return null;
  let h = m[4] ? Number(m[4]) % 12 : 12;
  if (m[6] && m[6].toUpperCase() === "PM") h += 12;
  return easternToUtc(Number(m[3]), mo, Number(m[2]), h, m[5] ? Number(m[5]) : 0);
}
// Vote menu rows → { roll, date (noon ET, year from the session) }
export function parseSenateMenu(xml: string, congress: number, session: number): Array<{ roll: number; date: string }> {
  const year = sessionYear(congress, session);
  const out: Array<{ roll: number; date: string }> = [];
  for (const b of xmlBlocks(xml, "vote")) {
    const roll = Number(xmlTag(b, "vote_number"));
    const dm = xmlTag(b, "vote_date").match(/^(\d{1,2})-([A-Za-z]{3})/);
    if (!Number.isFinite(roll) || roll <= 0 || !dm) continue;
    const mo = MONTHS[dm[2].toLowerCase()];
    if (mo == null) continue;
    out.push({ roll, date: easternToUtc(year, mo, Number(dm[1])).toISOString() });
  }
  return out;
}
export const senateXmlUrl = (c: number, s: number, roll: number) => `${SENATE_LIS}/roll_call_votes/vote${c}${s}/vote_${c}_${s}_${pad5(roll)}.xml`;
export const senateHtmUrl = (c: number, s: number, roll: number) => `${SENATE_LIS}/roll_call_votes/vote${c}${s}/vote_${c}_${s}_${pad5(roll)}.htm`;
export const senateMenuUrl = (c: number, s: number) => `${SENATE_LIS}/roll_call_lists/vote_menu_${c}_${s}.xml`;

export function parseSenateVote(xml: string, congress: number, session: number, roll: number): RollRecord | null {
  if (!/<roll_call_vote[\s>]/.test(String(xml || ""))) return null;
  const docC = Number(xmlTag(xml, "congress"));
  const docS = Number(xmlTag(xml, "session"));
  const docR = Number(xmlTag(xml, "vote_number"));
  // The document must be the roll it claims to be — a mismatch is dropped whole.
  if ((docC && docC !== congress) || (docS && docS !== session) || (docR && docR !== roll)) return null;
  const voteDate = parseSenateDate(xmlTag(xml, "vote_date"));
  if (!voteDate) return null;
  const question = xmlTag(xml, "vote_question_text") || xmlTag(xml, "question") || null;
  const doc = xmlBlocks(xml, "document")[0] || "";
  const am = xmlBlocks(xml, "amendment")[0] || "";
  const amdtNo = splitCitation(xmlTag(am, "amendment_number"));
  let measure: MeasureRef | null = null;
  if (amdtNo) {
    const parent = splitCitation(xmlTag(am, "amendment_to_document_number"));
    measure = measureRef(congress, amdtNo.type, amdtNo.num, parent ? { type: parent.type, num: parent.num } : null, xmlTag(am, "amendment_purpose") || null);
  } else {
    const dtype = xmlTag(doc, "document_type");
    const dnum = xmlTag(doc, "document_number");
    measure = measureRef(congress, dtype, dnum, null, xmlTag(doc, "document_title") || xmlTag(doc, "document_short_title") || xmlTag(xml, "vote_title") || null);
  }
  const members: MemberCast[] = [];
  const unsupported: string[] = [];
  for (const b of xmlBlocks(xml, "member")) {
    const id = xmlTag(b, "lis_member_id");
    const rawCast = xmlTag(b, "vote_cast");
    const vote = normalizeVoteCast(rawCast);
    if (!vote) { unsupported.push(rawCast || "(blank)"); continue; }
    if (!id) continue;
    members.push({
      scheme: "lis", id, vote, voteRaw: rawCast,
      name: [xmlTag(b, "first_name"), xmlTag(b, "last_name")].filter(Boolean).join(" ") || xmlTag(b, "member_full") || null,
      party: xmlTag(b, "party") || null, state: xmlTag(b, "state") || null,
    });
  }
  return {
    jurisdiction: "us", chamber: "senate", congress, session, roll, voteDate: voteDate.toISOString(),
    question, ...classifyVote(question, measure?.measureType), result: xmlTag(xml, "vote_result") || null,
    sourceUrl: senateHtmUrl(congress, session, roll), sourceLabel: "U.S. Senate (LIS roll-call vote)",
    measure, members, unsupported,
  };
}

// LIS ids the current-legislators file no longer carries. That file lists
// SITTING senators only, so a senator who leaves drops out of it — and any of
// their roll calls stored while the index was missing them keep an LIS id with
// no bioguide forever, which holds every roll call they voted on. Each pair was
// checked against legislators-historical.json (id.lis → id.bioguide) and against
// the member name the Senate's own roll-call XML prints on the stored rows.
// The index merged below also keeps every senator an earlier refresh resolved,
// so a departure never un-resolves an id again; this seed covers the two that
// had already fallen out before that.
export const LIS_SEED: Record<string, string> = {
  S293: "G000359", // Lindsey Graham — Sen, SC (left 2026-07-11)
  S419: "M001190", // Markwayne Mullin — Sen, OK (left 2026-03-23)
};

// LIS id → bioguide, from the public congress-legislators dataset.
export function lisIndexFrom(legislators: any[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of legislators || []) {
    const lis = p?.id?.lis, bio = p?.id?.bioguide;
    if (lis && bio && !out[lis]) out[lis] = bio;
  }
  return out;
}

// ── The topic sorter ─────────────────────────────────────────────────────────
// PRESENCE ONLY. A key is a tag when any content signal in the bill's own text
// matches it — no threshold, no ranking, no tag cap. Each tag is then given an
// impact tier (high / low, see "Impact tiers" below); the tier never drops a tag.
// Signals (and only these):
//   pattern  — the bill-key patterns (subject + instrument (+ facet), not ceded)
//              read over the title / short title / summary
//   keyword  — the existing keyword matcher (suggestIssue) over the title + summary
//              and over each legislative subject term
//   vocab    — the stance generator's topic vocabulary MENTION rules (no direction)
//              over the title and over the summary
//   subject  — a legislative subject term the vocabulary or keyword matcher reads
// Nothing vote-derived and no curated mapping is consulted; the policy area is
// stored on the bill but is not a signal.
// A pattern field is a RegExp OR a predicate object with .test() (healthcare's
// `cedes` is one). Only a real RegExp is rebuilt without g / y; a predicate is
// used as-is; anything else counts as absent rather than throwing.
type Tester = { test: (t: string) => boolean };
const stateless = (re: RegExp | Tester | undefined | null): Tester | null => {
  if (re instanceof RegExp) return new RegExp(re.source, String(re.flags || "").replace(/g|y/g, ""));
  return re && typeof (re as Tester).test === "function" ? (re as Tester) : null;
};

export function patternHits(text: string, bodyText = false): string[] {
  const hits: string[] = [];
  if (!text) return hits;
  for (const key of MAPPED_KEYS as string[]) {
    const P: any = (BILL_KEY_PATTERNS as any)[key];
    if (!P) continue;
    const subject = stateless(P.subject), instrument = stateless(P.instrument);
    if (!subject || !instrument || !subject.test(text) || !instrument.test(text)) continue;
    const facet = stateless(P.facet);
    if (facet && !facet.test(text)) continue;
    const cedes = stateless(P.cedes);
    if (cedes && cedes.test(text)) continue;
    // Body text only: one ambiguous subject word ("immigration", "sentence") is not enough.
    if (bodyText && subjectIsAmbiguousOnly(P.subject, text, key)) continue;
    hits.push(key);
  }
  return hits;
}

// ── The keyword matcher, for measures ───────────────────────────────────────
// The same rule as vr-normalize.ts suggestIssue (ONE issue, only when exactly
// one issue's keywords match), over the same keyword lists, with two fixes for
// bill text. suggestIssue itself is unchanged (it is shared with the formal
// record's proposal path, and fenced).
//
// WHOLE WORDS ONLY. A keyword matches only as a word (or phrase) of its own, with
// an optional plural "s"/"es": "land" no longer fires inside "Homeland", "ranch"
// inside "branch", "fire" inside "firearms", "dust" inside "industry", "va"
// inside "private", "life" inside "nonproliferation".
//
// A MEASURE STOPLIST. The keyword lists come from the client's ISSUE_MAP, where
// they read a politician's own statements. A bill title, summary or CRS subject
// term is a different kind of text, so the words below are not used to classify
// a MEASURE (the client's lists are unchanged). Each is either too generic to
// name an issue in a bill ("state", "life", "rules", "benefits", "employment") or
// hits ordinary drafting language ("carry out", "removal of", "funding for").
export const MEASURE_KEYWORD_STOPLIST: ReadonlySet<string> = new Set([
  "state", "life", "land", "ranch", "tent", "rules", "family", "funding", "benefits", "data",
  "social", "services", "investment", "development", "growth", "business", "industry", "cost",
  "supply", "construction", "transfer", "county", "removal", "remove", "enforcement", "emergency",
  "recovery", "treatment", "crisis", "safety", "secure", "accessible", "bipartisan", "reform",
  "balance", "balanced", "responsible", "fair", "fairness", "respect", "liberty", "tolerance",
  "common sense", "common ground", "moderate", "exceptions", "viability", "carry", "fiscal",
  "appropriation", "spending", "budget", "audit", "fraud", "waste", "efficiency", "accountability",
  "transparency", "oversight", "testimony", "confirmation", "constitution", "delegation", "leverage",
  "exemptions", "carve-out", "supplemental", "strategic", "allies", "engagement", "judicial",
  "judiciary", "justices", "contempt", "injunction", "court order", "district court", "merit",
  "equity", "inclusion", "diversity", "speech", "expression", "viewpoint", "conscience", "senior",
  "seniors", "dependent", "parents", "utilities", "prices", "affordable", "opportunity", "clinic",
  "underserved", "shelter", "transient", "tenure", "at-will", "cooling", "dust", "permit", "sunset",
  "compliance", "bureaucracy", "modernize", "modernization", "mitigation", "preparedness",
  "resilience", "dark money", "disclosure", "special interests", "rule of law", "emergency powers",
  "licensing", "employment", "democracy",
  // "specie" (coin money) is a sound_money word; in a bill it is the plural of "species" ("Endangered and threatened species").
  "specie",
]);
const KEYWORD_RE = new Map<string, RegExp>();
export function keywordMatches(text: string, kw: string): boolean {
  const k = String(kw || "").toLowerCase().trim();
  if (!k || MEASURE_KEYWORD_STOPLIST.has(k)) return false;
  let re = KEYWORD_RE.get(k);
  if (!re) {
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    re = new RegExp(`(?<![a-z0-9])${esc}(?:s|es)?(?![a-z0-9])`, "i");
    KEYWORD_RE.set(k, re);
  }
  return re.test(text);
}
export function suggestIssue(text: string): string | null {
  const t = String(text || "").toLowerCase();
  if (!t) return null;
  const hits: string[] = [];
  for (const key of Object.keys(ISSUE_KEYWORDS)) {
    if ((ISSUE_KEYWORDS[key] || []).some((kw) => keywordMatches(t, String(kw)))) hits.push(key);
  }
  return hits.length === 1 && ISSUE_KEYS.has(hits[0]) ? hits[0] : null;
}

let _rules: Record<string, RegExp> | null = null;
export function mentionRules(): Record<string, RegExp> {
  if (_rules) return _rules;
  const out: Record<string, RegExp> = {};
  for (const [k, r] of Object.entries({ ...buildTopicRules(ISSUE_TOPIC_VOCAB), ...buildDirectionalTopicRules(DIRECTIONAL_TOPIC_VOCAB) }) as Array<[string, any]>) {
    if (TAG_KEYS.has(k) && r?.mention) out[k] = new RegExp(r.mention.source, "gi");
  }
  return (_rules = out);
}

// Words the stance vocabulary counts as a mention in a politician's statement
// but that, in a bill's title or CRS summary, are ordinary drafting language:
// "exceptions" (repro_balance), "as appropriate" / "funds appropriated"
// (power_of_purse), "investment" (econ_growth), "removal of" (deportations),
// "public access" (lands_keep_public), "fraud" (gov_waste). A vocabulary rule
// still tags the key when it matches any OTHER word in the same text. The
// vocabulary itself (stance-topic-vocab.mjs, which scores statements) is not
// changed; this filter applies to measures only.
export const VOCAB_MEASURE_STOP_TERMS: ReadonlySet<string> = new Set([
  "exceptions", "exception", "appropriate", "appropriated", "appropriation", "investment", "investments",
  "removal", "removals", "public access", "fraud", "fraudulent",
]);
export function mentionHit(re: RegExp, text: string): boolean {
  if (!text) return false;
  re.lastIndex = 0;
  for (const m of String(text).matchAll(re)) {
    if (!VOCAB_MEASURE_STOP_TERMS.has(String(m[0]).toLowerCase().replace(/\s+/g, " "))) return true;
  }
  return false;
}

// Reviewed corrections (db/vote-actions-tag-corrections.json): per bill key, the
// keys a curator found the text-derived tagger got clearly wrong ("drop") or
// missed ("add"), each with why. Applied after the text signals, by bill key
// only, so every other bill is tagged from its own text exactly as before.
type TagCorrection = { drop?: string[]; add?: string[]; why?: string };
export const TAG_CORRECTIONS: Record<string, TagCorrection> = ((tagCorrectionsFile as any)?.bills || {}) as Record<string, TagCorrection>;

export type TagInput = {
  measureType: string; title?: string | null; shortTitle?: string | null; summary?: string | null;
  policyArea?: string | null; subjects?: string[] | null;
  billKey?: string | null; // only used to look up a reviewed correction
  text?: string | null;          // the bill's own operative text (billTextFromXml), sections joined by BODY_SECTION_SEP
  officialTitle?: string | null; // the newest official long title ("To amend …"), the title fallback
  textShortTitle?: string | null; // the short title the bill's own text gives itself ("may be cited as"); a stored display title that does not match it is not read
};

// ── The bill's own text decides (va-tagger-v17, body first) ─────────────────
// The bill's own text (the newest version GovInfo publishes) is read SECTION BY
// SECTION (a pattern's subject and instrument must sit in the same section, so
// two words from far-apart sections never make a topic); one operative section
// naming a topic is enough. The titles, CRS summary, each CRS subject term and
// the tagger-only topic phrases are HINTS on a bill with text on file: a hint
// counts only for a topic the body is silent on, never outranks the body's own
// topics, and is dropped where the body uses the words but sets them aside
// (DROP_BODY_CONTRADICTED_HINTS). With no text on file (short resolutions, a
// text read not yet made) the hints tag the bill as before. Titles are read
// from the newest official title, the short display name only when there is none.
// The short title, the table of contents and any "may be cited as" sentence are
// left out of the text, so a bill's name never tags it from inside its own text.

// ── Impact tiers ─────────────────────────────────────────────────────────────
// Every matched key is still a tag (topic_tags holds them all and vote rows copy
// the full list). The tier only says how prominently a later surface should show
// it. A tag is HIGH when ANY of these holds, otherwise LOW:
//   1. its confidence is at or above HIGH_TIER_MIN_CONFIDENCE (25)
//   2. the bill is an appropriations / NDAA / reconciliation / major authorization bill
//   3. the bill's text carries large-scale language or a dollar figure ≥ $10 million
//   4. TWO OR MORE official legislative subject terms name it (one subject term
//      alone no longer promotes a key: CRS files "Congressional oversight",
//      "Legislative rules and procedure" and the like on almost every bill)
// Exception: a private relief bill or a single-facility naming bill is LOW
// whatever else matched — those are the incidental-noise shape the tiers exist for.
//
// Confidence (tiering only — never a filter, never a rank). The strongest signal:
//   pattern over the title 40 · pattern over title + summary 30 · keyword over the
//   title 20 · keyword over title + summary 15 · vocabulary mention in the title 15
//   · vocabulary mention in the summary 10 · a subject term 20 (below the high
//   bar on its own) · a reviewed correction 40
// plus 10 for each further text LOCATION (title / summary / subjects) that names
// the key. Two matchers reading the same word in the same place are one piece of
// evidence, so they add nothing.
export const HIGH_TIER_MIN_CONFIDENCE = 25;
// Body first (v17): a title / summary / subject-term hint whose words the bill's
// own text does use, but only where the body reading sets them aside (agency
// names, cited laws, definitions, findings, boundary text, a lone ambiguous or
// weak word), on a bill whose body names at least one topic of its own, is
// CONTRADICTED by the body. true: the hint is dropped. false (default): it is
// kept like a hint the body is silent on, with its confidence capped below the
// body's topics. Default false because the boilerplate filter was built to keep
// incidental words from ADDING topics, not to rule topics out: on the 502-bill
// set, dropping would remove 503 tags, 84 of them hand-picked topics (recall
// 0.899 -> 0.799). Either way the keys are listed as bodyContradicted.
export const DROP_BODY_CONTRADICTED_HINTS = false;
export const SIGNAL_POINTS: Record<string, number> = {
  "pattern:title": 40, "pattern:text": 30, "keyword:title": 20, "keyword:text": 15,
  "vocab:title": 15, "vocab:summary": 10, subject: 20, correction: 40, parent: 0,
  // v16 text first: the bill's own text (section by section), else the summary alone.
  "pattern:body": 40, "vocab:body": 15,
  "pattern:summary": 30, "keyword:summary": 15, "body-sections": 0,
  // Tagger-only topic phrases score like vocabulary.
  "phrase:title": 15, "phrase:summary": 10, "phrase:body": 15,
};
// A key the text names in this many separate sections gets EXTRA_LOCATION_POINTS more.
export const BODY_SECTIONS_FOR_BONUS = 3;
export const SUBJECT_TERMS_FOR_HIGH = 2;
export const EXTRA_LOCATION_POINTS = 10;
export const SCALE_DOLLARS_MIN = 10_000_000;

const signalKind = (sig: string) => (sig.startsWith("subject:") ? "subject" : sig.startsWith("correction:") ? "correction" : sig.startsWith("parent:") ? "parent" : sig.startsWith("body-sections:") ? "body-sections" : sig);
const signalLocations = (sig: string): string[] => {
  if (sig.startsWith("subject:")) return ["subjects"];
  if (sig.startsWith("correction:") || sig.startsWith("parent:") || sig.startsWith("body-sections:")) return [];
  if (sig.endsWith(":title")) return ["title"];
  if (sig.endsWith(":body")) return ["body"];
  if (sig.endsWith(":summary")) return ["summary"];
  return ["title", "summary"]; // pattern:text / keyword:text read both
};
export function signalConfidence(signals: string[]): number {
  let best = 0;
  const locs = new Set<string>();
  for (const sig of signals) {
    best = Math.max(best, SIGNAL_POINTS[signalKind(sig)] || 0);
    // A text-wide match only proves a location when it is the only reading there.
    if (sig === "pattern:text" || sig === "keyword:text") locs.add("text"); else signalLocations(sig).forEach((l) => locs.add(l));
  }
  if (locs.has("text")) { locs.delete("text"); if (!locs.has("title") && !locs.has("summary")) locs.add("summary"); }
  const sections = Number((signals.find((x) => x.startsWith("body-sections:")) || "").split(":")[1] || 0);
  const spread = sections >= BODY_SECTIONS_FOR_BONUS ? EXTRA_LOCATION_POINTS : 0;
  return Math.min(100, best + spread + EXTRA_LOCATION_POINTS * Math.max(0, locs.size - 1));
}

export const MAJOR_BILL = [
  { kind: "appropriations", re: /\bappropriations?\b|\bcontinuing resolution\b|\bminibus\b|\bomnibus\b/i },
  { kind: "ndaa", re: /\bnational defense authorization\b|\bNDAA\b/i },
  { kind: "reconciliation", re: /\breconciliation\b|\bOne Big Beautiful Bill\b/i },
  { kind: "major_authorization", re: /\b(?:re)?authorization act\b|\bfarm bill\b|\bagriculture improvement act\b|\bsurface transportation\b|\bwater resources development act\b/i },
];
export function majorBillKind(title: string): string | null {
  for (const m of MAJOR_BILL) if (m.re.test(title)) return m.kind;
  return null;
}

// "every" counts as scale language except in a time / interval phrase ("every 2 years").
export const SCALE_LANGUAGE =
  /\b(?:nationwide|nation-wide|national(?:ly)? in scope|all (?:50 )?states|each state|every (?:state|american|individual|person|household|family|citizen|resident|taxpayer|county|community|school|worker|employer)s?|every(?:one|body)|every\b(?!\s+(?:\d|one\b|two\b|three\b|four\b|five\b|ten\b|other\b|year|month|week|day|fiscal|quarter|calendar|session|congress))|all (?:individuals|americans|persons|people|citizens|residents|taxpayers|households|workers|employers|eligible)|throughout the united states|across the (?:country|nation|united states))\b/i;

export function largestDollarAmount(text: string): number {
  let max = 0;
  const re = /\$\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(thousand|million|billion|trillion|[mbt]n?)?\b/gi;
  for (const m of String(text || "").matchAll(re)) {
    const n = Number(m[1].replace(/,/g, ""));
    const u = String(m[2] || "").toLowerCase();
    const mult = u === "thousand" ? 1e3 : u.startsWith("m") ? 1e6 : u.startsWith("b") ? 1e9 : u.startsWith("t") ? 1e12 : 1;
    if (Number.isFinite(n)) max = Math.max(max, n * mult);
  }
  return max;
}
export function scaleSignal(text: string): string | null {
  const m = String(text || "").match(SCALE_LANGUAGE);
  if (m) return `scale-language:${m[0].toLowerCase()}`;
  const d = largestDollarAmount(text);
  return d >= SCALE_DOLLARS_MIN ? `dollar-amount:${d}` : null;
}

export const MINOR_BILL = [
  { kind: "private_bill", re: /^\s*(?:a bill )?for the relief of\b/i },
  { kind: "facility_rename", re: /\b(?:to )?(?:designate|rename|redesignate)\b[^.]{0,160}\b(?:post office|postal (?:service )?facility|facility of the united states postal service|courthouse|federal building|(?:va |veterans affairs )?(?:clinic|medical center|outpatient clinic)|community[- ]based outpatient clinic|station|highway|bridge|building)\b|\bas the [^.]{0,80}\b(?:post office|clinic|courthouse|federal building)\b/i },
];
export function minorBillKind(title: string): string | null {
  for (const m of MINOR_BILL) if (m.re.test(title)) return m.kind;
  return null;
}

// ── Bill text: boilerplate and how many sections must name a topic ─────────
// Statute text is full of words that mean something ordinary in law ("as
// appropriate", "regulations", "Secretary of Defense", "section 8"). These are
// removed / ignored before topic matching on body text only.
export const TEXT_STOP_TERMS = new Set<string>([
  "appropriate", "appropriately", "appropriation", "appropriations", "appropriated",
  "regulation", "regulations", "regulatory", "sentence", "exceptions", "removal",
  "accessible", "article i", "partners", "permit", "permits", "audits", "competition",
  "coverage", "investment", "oversight", "fraud", "section 8", "faith",
]);
export function textMentionHit(re: RegExp, text: string, key?: string): boolean {
  if (!text) return false;
  const terms = new Set<string>();
  re.lastIndex = 0;
  for (const m of String(text).matchAll(re)) {
    const term = String(m[0]).toLowerCase().replace(/\s+/g, " ");
    if (!VOCAB_MEASURE_STOP_TERMS.has(term) && !TEXT_STOP_TERMS.has(term) && !(key && TEXT_KEY_STOP_TERMS[key]?.has(term))) terms.add(term);
  }
  if (!terms.size) return false;
  // Only ambiguous short words, and only one distinct one: not enough on its own.
  if (terms.size < 2 && [...terms].every((t) => AMBIGUOUS_TEXT_TERMS.has(t))) return false;
  // Per-key weak words ("audit", "testimony", bare "officers" ...) count only next to
  // a strong word of the same key; weak words alone do not tag it from bill text.
  const weak = key ? TEXT_KEY_WEAK_TERMS[key] : undefined;
  if (weak && ![...terms].some((t) => !weak.has(t))) return false;
  return true;
}
// Every key any signal matches becomes a tag; detail lists the signals per key,
// a confidence and the impact tier. Tags that span 3+ topic categories mark the
// bill multi_topic (unchanged — counted over all tags).
// (titlesShareWords — does the short display name share a real word with the official
// title; an audit found 163 display names that share none, which are not read — now
// lives in tagger-side-rules.ts and is re-exported above.)
// One pass over a bill's sections: for each section, the topics it names and the
// signal that named them (pattern / vocab / phrase, all ':body'). Shared by
// tagMeasure and proposeSides so both read a section the same way.
export function readSectionTopics(sections: string[]): { perSection: Array<Map<string, string>>; operative: boolean[] } {
  const clean = sections.map(stripForTopics);
  const rawOperative = sections.map((sec) => stripNonOperativeSubsections(sec));
  const operative = sections.map((sec) => !isNonOperativeSection(sec));
  const whole = clean.join(" ");
  const rules = Object.entries(mentionRules()).filter(([, re]) => textMentionHit(re, whole));
  const perSection = clean.map((sec, i) => {
    const inSec = new Map<string, string>();
    for (const k of patternHits(sec, true)) inSec.set(k, "pattern:body");
    for (const [k, re] of rules) if (!inSec.has(k) && textMentionHit(re, sec, k)) inSec.set(k, "vocab:body");
    for (const [k, re] of Object.entries(TOPIC_PHRASES)) if (!inSec.has(k) && re.test(sec)) inSec.set(k, "phrase:body");
    for (const [k, re] of Object.entries(TOPIC_PHRASES_RAW)) if (!inSec.has(k) && re.test(rawOperative[i])) inSec.set(k, "phrase:body");
    // A rule that a ballot cast other than in person (mail, absentee) needs photo ID, or the last four
    // Social Security digits plus an affidavit, is a mail-voting rule the word lists do not read.
    if (!inSec.has("mail_voting") && operative[i] && mailBallotRule(rawOperative[i]).hit) inSec.set("mail_voting", "phrase:body");
    return inSec;
  });
  return { perSection, operative };
}
export function tagMeasure(m: TagInput): TagResult {
  const base = { version: TAGGER_VERSION };
  if (m.measureType === "nomination") return { ...base, tags: [], highTags: [], lowTags: [], detail: [], multiTopic: false, billImpact: { majorBill: null, scale: null, minorBill: null }, untagged: "nomination" };
  const found = new Map<string, Set<string>>();
  const hit = (key: string | null, signal: string) => {
    if (!key || !TAG_KEYS.has(key)) return;
    if (!found.has(key)) found.set(key, new Set());
    found.get(key)!.add(signal);
  };

  // NOISE (side rules): a stored display title that does not match the bill's own short title (a vehicle bill's
  // old name) is not read; utility "transmission tariffs", "Gold Book", "import" / "nuclear materials" in a
  // firearm ban are not topics. Applied to every text the tagger reads, per section.
  const rt = resolveTitles(m);
  const title = [rt.title, rt.shortTitle].map((x) => denoise(str(x))).filter(Boolean).join(" — ");
  const officialTitle = denoise(rt.officialTitle);
  const summary = denoise(str(m.summary));
  const full = [title, summary].filter(Boolean).join(" — ");
  const sections = m.measureType === "amendment" ? [] : bodySections(m.text).map(denoise);
  const subjectTerms = (m.subjects || []).map(str).filter(Boolean);
  const utilityTariffs = subjectTerms.some((t) => /^tariffs?$/i.test(t)) && tariffsAreUtilityOnly([m.summary, m.officialTitle, m.title, m.text]);
  const subjects = utilityTariffs ? subjectTerms.filter((t) => !/^tariffs?$/i.test(t)) : subjectTerms;

  // BODY FIRST (v17). The bill's own text decides its topics.
  // A. Hints: the v15 readings of the titles, the CRS summary, each CRS subject
  //    term on its own, and the tagger-only topic phrases. On a bill with body
  //    text on file these are hints, not proof (see C). The title read is the
  //    newest OFFICIAL title when one is on file, not the short display name
  //    (an audit found 163 display names that share no real word with the
  //    official title); such a display name is not read, the official title
  //    is read in its place. The topic phrases read both, as before.
  const hints = new Map<string, Set<string>>();
  const hint = (key: string | null, signal: string) => {
    if (!key || !TAG_KEYS.has(key)) return;
    if (!hints.has(key)) hints.set(key, new Set());
    hints.get(key)!.add(signal);
  };
  const hintTitle = officialTitle && !titlesShareWords(title, officialTitle) ? officialTitle : title;
  const hintFull = [hintTitle, summary].filter(Boolean).join(" — ");
  for (const k of patternHits(hintTitle)) hint(k, "pattern:title");
  for (const k of patternHits(hintFull)) hint(k, summary ? "pattern:text" : "pattern:title");
  hint(suggestIssue(hintTitle), "keyword:title");
  if (summary) hint(suggestIssue(hintFull), "keyword:text");
  for (const [k, re] of Object.entries(mentionRules())) {
    if (hintTitle && mentionHit(re, hintTitle)) hint(k, "vocab:title");
    if (summary && mentionHit(re, summary)) hint(k, "vocab:summary");
  }
  for (const term of subjects) {
    hint(suggestIssue(term), `subject:${term}`);
    for (const [k, re] of Object.entries(mentionRules())) if (mentionHit(re, term)) hint(k, `subject:${term}`);
  }
  for (const [k, re] of Object.entries({ ...TOPIC_PHRASES, ...TOPIC_PHRASES_RAW })) {
    if ([hintTitle, officialTitle].some((t) => t && re.test(t))) hint(k, "phrase:title");
    if (summary && re.test(summary)) hint(k, "phrase:summary");
    for (const term of subjects) if (re.test(term)) hint(k, `subject:${term}`);
  }

  // B. The bill's own text, one section at a time, after legal boilerplate,
  //    agency names, cited laws, findings/definitions and boundary text are
  //    removed. Anything the bill touches counts: one operative section is
  //    enough. No section-share bar.
  const count = new Map<string, number>();
  const perKey = new Map<string, Set<string>>();
  const operativeKeys = new Set<string>();
  if (sections.length) {
    const { perSection, operative } = readSectionTopics(sections);
    perSection.forEach((inSec, i) => {
      for (const [k, sig] of inSec) {
        if (!perKey.has(k)) perKey.set(k, new Set());
        perKey.get(k)!.add(sig);
        count.set(k, (count.get(k) || 0) + 1);
        if (operative[i]) operativeKeys.add(k);
      }
    });
    const need = sectionsNeeded(sections.length);
    for (const [k, n] of count) {
      if (n < need) continue;
      // Found only in definitions / findings / sense-of-Congress sections: not a topic the bill acts on.
      if (!operativeKeys.has(k)) continue;
      for (const sig of perKey.get(k)!) hit(k, sig);
      if (found.has(k)) found.get(k)!.add(`body-sections:${n}`);
    }
  }

  // C. Hints meet the body. No body text on file (short resolutions, a text
  //    read not yet made): every hint counts, as before. With body text:
  //    - the body names the key too: kept, the hint adds its location;
  //    - the body is SILENT on the key (none of its words, patterns or phrases
  //      appear anywhere in the raw text): kept as a hint, and its confidence
  //      is capped so it never outranks the body's own topics;
  //    - the body CONTRADICTS the key (its words do appear, but the body reading
  //      sets them aside: only in agency names, cited laws, definitions,
  //      findings, boundary text, or as a lone ambiguous / weak word): dropped
  //      when DROP_BODY_CONTRADICTED_HINTS (off by default), otherwise kept
    //      like a silent hint (confidence capped). A body that names no topic
    //      of its own contradicts nothing.
  const hintOnly = new Set<string>();
  const contradicted: string[] = [];
  if (!sections.length) {
    for (const [k, sigs] of hints) for (const s of sigs) hit(k, s);
  } else {
    const rawWhole = sections.join(" ");
    const bodySpoke = found.size > 0; // a body that names no topic at all decides nothing: its hints stand
    let rawPatternKeys: Set<string> | null = null; // read once, only when a hint needs it
    const bodyMentions = (k: string): boolean => {
      if (count.has(k)) return true;
      const re = mentionRules()[k];
      if (re && mentionHit(re, rawWhole)) return true;
      if ([TOPIC_PHRASES[k], TOPIC_PHRASES_RAW[k]].some((ph) => ph && ph.test(rawWhole))) return true;
      rawPatternKeys ||= new Set(sections.flatMap((sec) => patternHits(sec)));
      return rawPatternKeys.has(k);
    };
    for (const [k, sigs] of hints) {
      if (found.has(k)) { for (const s of sigs) hit(k, s); continue; }
      if (bodySpoke && bodyMentions(k)) {
        contradicted.push(k);
        if (DROP_BODY_CONTRADICTED_HINTS) continue;
      }
      for (const s of sigs) hit(k, s);
      hintOnly.add(k);
    }
  }
  // Still nothing: the official long title, then the key(s) the text names most.
  if (!found.size && officialTitle) {
    for (const k of patternHits(officialTitle)) hit(k, "pattern:title");
    hit(suggestIssue(officialTitle), "keyword:title");
    for (const [k, re] of Object.entries(mentionRules())) if (mentionHit(re, officialTitle)) hit(k, "vocab:title");
    for (const k of found.keys()) if (sections.length) hintOnly.add(k);
  }
  if (!found.size && count.size) {
    const top = Math.max(...count.values());
    for (const [k, n] of count) if (n === top && operativeKeys.has(k)) { for (const sig of perKey.get(k)!) hit(k, sig); if (found.has(k)) found.get(k)!.add(`body-sections:${n}`); hintOnly.delete(k); }
  }
  // A reviewed correction for this bill, if one is on file.
  const fix = m.billKey ? TAG_CORRECTIONS[m.billKey] : undefined;
  if (fix) {
    for (const k of fix.drop || []) found.delete(k);
    for (const k of fix.add || []) hit(k, "correction:reviewed");
  }

  const tags = [...found.keys()].sort();
  const bodyConf = tags.filter((k) => !hintOnly.has(k)).filter((k) => [...found.get(k)!].some((x) => x.endsWith(":body"))).map((k) => signalConfidence([...found.get(k)!]));
  const bodyFloor = bodyConf.length ? Math.min(...bodyConf) : null;
  // Tiers only (never a tag): the bill's kind from its titles, scale from its summary / titles.
  const kindText = [title, officialTitle].filter(Boolean).join(" — ");
  const majorBill = majorBillKind(kindText);
  const scale = scaleSignal([full, officialTitle].filter(Boolean).join(" — "));
  const minorBill = minorBillKind(officialTitle || title) || minorBillKind(title);
  const detail: TagDetail[] = tags.map((key) => {
    const signals = [...found.get(key)!];
    // A body-silent hint never outranks the body's own topics on this bill.
    const confidence = hintOnly.has(key) && bodyFloor != null ? Math.min(signalConfidence(signals), bodyFloor) : signalConfidence(signals);
    const reasons: string[] = [];
    if (confidence >= HIGH_TIER_MIN_CONFIDENCE) reasons.push(`confidence:${confidence}`);
    if (majorBill) reasons.push(`major-bill:${majorBill}`);
    if (scale) reasons.push(scale);
    if (signals.filter((x) => x.startsWith("subject:")).length >= SUBJECT_TERMS_FOR_HIGH) reasons.push("subject-terms");
    if (signals.some((x) => x.startsWith("correction:"))) reasons.push("reviewed-correction");
    const impactTier: ImpactTier = !minorBill && reasons.length ? "high" : "low";
    if (minorBill) reasons.unshift(`minor-bill:${minorBill}`);
    return { key, category: CATEGORY_OF[key] || null, signals, confidence, impactTier, tierReasons: reasons };
  });
  const cats = new Set(detail.map((d) => d.category).filter(Boolean));
  return {
    ...base, tags,
    highTags: detail.filter((d) => d.impactTier === "high").map((d) => d.key),
    lowTags: detail.filter((d) => d.impactTier === "low").map((d) => d.key),
    detail, multiTopic: cats.size >= MULTI_TOPIC_CATEGORIES,
    billImpact: { majorBill, scale, minorBill },
    ...(contradicted.length ? { bodyContradicted: contradicted.sort() } : {}),
    ...(tags.length ? {} : { untagged: sections.length || title || officialTitle || summary || (m.subjects || []).length ? "no-signal" : "no-text" }),
  };
}

// ── Sides for the topics a bill names (suggestion tooling) ──────────────────
// For each topic key (the tagger's own tags, or the keys a reviewer lists), the side its OWN
// operative text supports, and the sections that say so. A side is set ONLY by an operative body
// section (not a title, CRS summary, subject term, definitions / findings section); when cited
// sections are supplied ("24", "1501-1503", a list, or { key: [...] }) ONLY by those. A topic that
// has no such evidence is still listed, with side null. Direction is read per topic (see
// tagger-side-rules.ts); mail_voting reads the mail-ballot ID rule. Nothing is scored or stored.
export type SideProposal = {
  issueKey: string;
  side: Side | null;
  rule: string | null;
  source: "cited" | "body" | "none";
  sections: string[]; // labels of the evidence sections ("24", "303A")
  mirror?: { issueKey: string; side: Side | null }; // gun_safety <-> gun_rights
};
export function proposeSides(m: TagInput & { citedSections?: string[] | Record<string, string[]> | null }, opts: { keys?: string[] } = {}): SideProposal[] {
  const keys = opts.keys ?? tagMeasure(m).tags;
  const sections = m.measureType === "amendment" ? [] : bodySections(m.text).map(denoise);
  const per = sections.length ? readSectionTopics(sections).perSection : [];
  const cs = m.citedSections;
  const out: SideProposal[] = [];
  for (const key of keys) {
    const spec = parseCited(Array.isArray(cs) ? cs : cs && typeof cs === "object" ? (cs as Record<string, string[]>)[key] : null);
    let idx = spec ? [...citedSectionIndexes(sections, spec)] : sections.map((_, i) => i).filter((i) => per[i]?.has(key));
    idx = idx.sort((a, b) => a - b).filter((i) => isOperativeSection(sections[i]));
    if (!idx.length) { out.push({ issueKey: key, side: null, rule: null, source: "none", sections: [] }); continue; }
    const texts = idx.map((i) => stripNonOperativeSubsections(sections[i]));
    let side: Side | null;
    let rule: string | null;
    if (key === "mail_voting") {
      const reads = texts.map((t) => mailBallotRule(t));
      if (reads.some((r) => r.kind === "burden")) { side = "yea_opposes"; rule = "mail-ballot-id"; }
      else { side = null; rule = reads.some((r) => r.kind === "ease") ? "mail-ballot-id-eases" : null; }
    } else {
      const d = topicDirection(key, texts) || evidenceDirection(texts);
      side = d.side; rule = d.rule;
    }
    const row: SideProposal = { issueKey: key, side, rule, source: spec ? "cited" : "body", sections: idx.map((i) => sectionLabel(sections[i]) || "#" + i) };
    const mk = mirrorKey(key);
    if (mk) row.mirror = { issueKey: mk, side: side ? oppositeSide(side) : null };
    out.push(row);
  }
  return out;
}

// ── Amendments inherit their parent bill's tags ─────────────────────────────
// An amendment's own text is a one-line purpose ("To improve the bill.") that
// often names no topic, so 75 amendments had no tag and their roll calls were
// never published. An amendment is a change to its parent bill, so an amendment
// whose own text names NO topic carries its parent's tags: the parent's
// high-tier tags (or, when the parent has none, all of them, as its page lists
// them), each at the parent's tier and marked with the signal
// "parent:<bill key>". An amendment whose own text names a topic keeps its own
// tags only — an amendment on voter ID to an appropriations bill is about voter
// ID, not about every account the bill funds.
export function inheritParentTags(own: TagResult, parent: TagResult | null | undefined, parentBillKey: string): TagResult {
  if (own.tags.length || !parent || !parent.detail?.length) return own;
  const minor = !!parent.billImpact?.minorBill;
  const high = parent.detail.filter((d) => d.impactTier === "high");
  const from = high.length ? high : minor ? [] : parent.detail;
  if (!from.length) return own;
  const detail: TagDetail[] = from.map((d) => ({
    key: d.key, category: d.category, signals: [`parent:${parentBillKey}`], confidence: d.confidence,
    impactTier: d.impactTier, tierReasons: ["parent-bill", ...d.tierReasons],
  })).sort((a, b) => a.key.localeCompare(b.key));
  const tags = detail.map((d) => d.key);
  const cats = new Set(detail.map((d) => d.category).filter(Boolean));
  const { untagged: _u, ...rest } = own;
  return {
    ...rest, tags, detail,
    highTags: detail.filter((d) => d.impactTier === "high").map((d) => d.key),
    lowTags: detail.filter((d) => d.impactTier === "low").map((d) => d.key),
    multiTopic: cats.size >= MULTI_TOPIC_CATEGORIES,
  };
}

type TaggableRow = Pick<BillRow, "billKey" | "measureType" | "title" | "shortTitle" | "summary" | "policyArea" | "officialSubjects" | "parentBillKey">;
export const tagRow = (b: TaggableRow, own?: { text?: string | null; officialTitle?: string | null; textShortTitle?: string | null } | null): TagResult =>
  tagMeasure({ billKey: b.billKey, measureType: b.measureType, title: b.title, shortTitle: b.shortTitle, summary: b.summary, policyArea: b.policyArea, subjects: b.officialSubjects, text: own?.text ?? null, officialTitle: own?.officialTitle ?? null, textShortTitle: own?.textShortTitle ?? null });
// A stored row's tags as a TagResult, when they were made by THIS tagger version
// (so a parent tagged from its own text is inherited as tagged, not re-tagged
// from its row, which holds no text). Null for a row tagged by an older version.
export function storedTags(b: (TaggableRow & { topicTags?: string[]; tagDetail?: TagDetail[]; taggerVersion?: string; multiTopic?: boolean }) | null | undefined): TagResult | null {
  if (!b || b.taggerVersion !== TAGGER_VERSION || !Array.isArray(b.tagDetail)) return null;
  const detail = b.tagDetail;
  const minor = detail.flatMap((d) => d.tierReasons || []).find((r) => r.startsWith("minor-bill:"));
  return {
    version: TAGGER_VERSION, tags: [...(b.topicTags || detail.map((d) => d.key))], detail,
    highTags: detail.filter((d) => d.impactTier === "high").map((d) => d.key),
    lowTags: detail.filter((d) => d.impactTier === "low").map((d) => d.key),
    multiTopic: !!b.multiTopic, billImpact: { majorBill: null, scale: null, minorBill: minor ? minor.slice("minor-bill:".length) : null },
  };
}
const parentTags = (p: TaggableRow) => storedTags(p as any) || tagRow(p);
// A stored row's tags, with its parent's when it is an amendment. The parent is
// tagged afresh from ITS stored text (not its stored tags, which may be from an
// older tagger version).
export function tagBillRow(b: TaggableRow, parent?: TaggableRow | null): TagResult {
  const own = tagRow(b);
  return b.measureType === "amendment" && parent && b.parentBillKey === parent.billKey ? inheritParentTags(own, parentTags(parent), parent.billKey) : own;
}
// ── Effect lines for a generated page ───────────────────────────────────────
// Per page key, the first sentence of the bill's OWN official text that names
// that topic: the CRS summary's sentences for a bill, the stated purpose (then
// the description) for an amendment. A sentence "names" a key when the tagger,
// run on that sentence alone, tags it. Only a sentence that passes the
// hand-built line rule (effectLineOk) is used; nothing is reworded beyond
// collapsing whitespace and closing an amendment purpose with a period.
export function splitSentences(text: string): string[] {
  const t = String(text || "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return [];
  // A CRS summary opens with the measure's name run into its first sentence
  // ("GENIUS Act This act establishes …"): start at "This bill / act / …".
  const lead = t.search(/\bThis (?:bill|act|joint resolution|concurrent resolution|resolution|amendment)\b/);
  const body = lead > 0 ? t.slice(lead) : t;
  const ABBR = /\b(?:U\.S|U\.S\.C|No|Sec|Mr|Mrs|Ms|Dr|Jr|Inc|Co|St|e\.g|i\.e|etc)\./g;
  const masked = body.replace(ABBR, (m) => m.replace(/\./g, "\u0000"));
  return masked.split(/(?<=[.!?])\s+(?=["“(]?[A-Z0-9])/).map((x) => x.replace(/\u0000/g, ".").trim()).filter(Boolean);
}
export function effectLinesFor(b: { measureType: string; title?: string | null; summary?: string | null }, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  if (!keys.length) return out;
  const candidates: string[] = [];
  if (b.measureType === "amendment") {
    for (const x of [b.title, b.summary]) {
      const s = str(x).replace(/\s+/g, " ").trim();
      if (s) candidates.push(/[.!?]$/.test(s) ? s : `${s}.`);
    }
  } else {
    candidates.push(...splitSentences(str(b.summary)));
  }
  const want = new Set(keys);
  for (const sentence of candidates) {
    if (out && Object.keys(out).length === want.size) break;
    const line = effectLineOk(sentence);
    if (!line) continue;
    for (const k of tagMeasure({ measureType: "bill", title: line }).tags) if (want.has(k) && !out[k]) out[k] = line;
  }
  return out;
}

const hasParentSignal = (detail: TagDetail[] | null | undefined) => (detail || []).some((d) => d.signals?.some((s) => s.startsWith("parent:")));

// ── Congress.gov bill text (key-gated) ───────────────────────────────────────
const stripHtml = (s: string) => decodeXml(String(s || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const congressGovPage = (c: number, code: string, num: string) => {
  const slug: Record<string, string> = {
    hr: "house-bill", s: "senate-bill", hres: "house-resolution", sres: "senate-resolution",
    hjres: "house-joint-resolution", sjres: "senate-joint-resolution", hconres: "house-concurrent-resolution",
    sconres: "senate-concurrent-resolution", hamdt: "house-amendment", samdt: "senate-amendment", suamdt: "senate-amendment",
  };
  const ord = (n: number) => { const a = n % 100, b = n % 10; return `${n}${a >= 11 && a <= 13 ? "th" : b === 1 ? "st" : b === 2 ? "nd" : b === 3 ? "rd" : "th"}`; };
  if (code === "pn") return `https://www.congress.gov/nomination/${ord(c)}-congress/${num.split("-")[0]}`;
  const isAmdt = code.endsWith("amdt");
  return `https://www.congress.gov/${isAmdt ? "amendment" : "bill"}/${ord(c)}-congress/${slug[code] || "house-bill"}/${num}`;
};

export class RateLimited extends Error {}

const JSON_ACCEPT = "application/json";
const XML_ACCEPT = "application/xml,text/xml,*/*";
type RawFetch = { ok: boolean; status: number; contentType: string | null; body: string | null };
// One GET, body read as text exactly as served. 429 stops the run.
async function fetchRaw(fetchFn: typeof fetch, url: string, accept: string): Promise<RawFetch> {
  const res = await fetchFn(url, { headers: { accept, "user-agent": UA }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (res.status === 429) throw new RateLimited(`429 from ${new URL(url).hostname}`);
  return { ok: !!res.ok, status: res.status, contentType: res.headers?.get?.("content-type") || null, body: res.ok ? await res.text() : null };
}
async function getJson(fetchFn: typeof fetch, url: string): Promise<any | null> {
  const r = await fetchRaw(fetchFn, url, JSON_ACCEPT);
  return r.ok ? JSON.parse(r.body as string) : null;
}
async function getText(fetchFn: typeof fetch, url: string): Promise<string | null> {
  const r = await fetchRaw(fetchFn, url, XML_ACCEPT);
  return r.ok ? r.body : null;
}
const withKey = (url: string, key: string) => `${url}${url.includes("?") ? "&" : "?"}format=json&api_key=${encodeURIComponent(key)}`;

// ── Raw payload store (Blobs "raw-ingest-votes") ─────────────────────────────
// Same philosophy as the stance side's "raw-ingest" store: every fetched source
// is kept unmodified BEFORE it is parsed, in a JSON envelope with its URL, fetch
// time, source type and HTTP status, so a parser fix or a new field re-parses
// what is stored instead of refetching. A SIBLING store (not a prefix inside
// "raw-ingest"), because the Evidence Locker and the stated-positions backfill
// list the whole "raw-ingest" store and read every blob there as a stance page.
//   house/<congress>/<session>/roll-<00000>/<fetched_at>.json   House member votes (+ its vote-list row)
//   senate/<congress>/<session>/roll-<00000>/<fetched_at>.json  Senate LIS vote XML
//   bills/<bill_key>/<fetched_at>.json                          Congress.gov bill / subjects / summaries
//                                                               (or amendment / nomination) responses
// Bodies are stored as served. Only the request URL is cleaned: the api_key
// query parameter is dropped so no secret is ever written to the store.
// A failed store write is logged and the run continues; the row's raw_ref is NULL.
export const RAW_VOTES_STORE_NAME = "raw-ingest-votes";
export interface RawStore {
  setJSON(key: string, value: unknown): Promise<unknown>;
  get(key: string, opts: { type: "json" }): Promise<any>;
  list?(opts: { prefix: string }): Promise<{ blobs: Array<{ key: string }> }>;
}
export type RawResponse = { part: string; url: string; http_status: number | null; content_type: string | null; body: string | null; error?: string };
export type RollEnvelope = {
  kind: "house_vote" | "senate_vote"; chamber: "house" | "senate"; congress: number; session: number; roll: number;
  url: string; fetched_at: string; source_type: string; http_status: number; content_type: string | null;
  body_chars: number; body: string; list_row?: any;
};
export type BillEnvelope = {
  kind: "bill_meta"; bill_key: string; congress: number; measure: MeasureRef; fetched_at: string;
  source_type: string; responses: RawResponse[];
};
const tsKey = (iso: string) => iso.replace(/[:.]/g, "-");
export const rollRawPrefix = (chamber: string, c: number, s: number, roll: number) => `${chamber}/${c}/${s}/roll-${pad5(roll)}/`;
export const rollRawKey = (chamber: string, c: number, s: number, roll: number, fetchedAt: string) => `${rollRawPrefix(chamber, c, s, roll)}${tsKey(fetchedAt)}.json`;
export const billRawPrefix = (billKey: string) => `bills/${billKey}/`;
export const billRawKey = (billKey: string, fetchedAt: string) => `${billRawPrefix(billKey)}${tsKey(fetchedAt)}.json`;
export function publicUrl(url: string): string {
  try { const u = new URL(url); u.searchParams.delete("api_key"); return u.toString(); }
  catch { return String(url).replace(/([?&])api_key=[^&]*&?/g, "$1").replace(/[?&]$/, ""); }
}
async function putRaw(store: RawStore | null | undefined, key: string, value: unknown, log: (l: string) => void): Promise<string | null> {
  if (!store) return null;
  try { await store.setJSON(key, value); return key; }
  catch (e: any) { log(`vote-actions: RAW STORE WRITE FAILED ${RAW_VOTES_STORE_NAME}/${key} — ${e?.message || e}; continuing`); return null; }
}

// A stored roll-call envelope → the same RollRecord the live path parses.
export function rollFromEnvelope(env: RollEnvelope): RollRecord | null {
  if (!env || !env.body) return null;
  if (env.kind === "house_vote") {
    const d = JSON.parse(env.body);
    return d ? parseHouseVote(env.list_row, d.houseRollCallVoteMemberVotes || {}, env.congress) : null;
  }
  return parseSenateVote(env.body, env.congress, env.session, env.roll);
}

// Fetch half of the bill text read: the raw responses, in the same order and
// with the same stop conditions as before (no key → nothing; no bill → no
// subjects / summaries). Null without a key.
export async function fetchBillMetaRaw(fetchFn: typeof fetch, apiKey: string | null | undefined, congress: number, m: MeasureRef): Promise<RawResponse[] | null> {
  if (!apiKey) return null;
  const out: RawResponse[] = [];
  const pull = async (part: string, url: string): Promise<RawFetch | null> => {
    try {
      const r = await fetchRaw(fetchFn, withKey(url, apiKey), JSON_ACCEPT);
      out.push({ part, url: publicUrl(withKey(url, apiKey)), http_status: r.status, content_type: r.contentType, body: r.body });
      return r;
    } catch (e: any) {
      if (e instanceof RateLimited) throw e;
      out.push({ part, url: publicUrl(withKey(url, apiKey)), http_status: null, content_type: null, body: null, error: String(e?.message || e).slice(0, 200) });
      return null;
    }
  };
  if (m.measureType === "amendment") { await pull("amendment", `${CONGRESS_API}/amendment/${congress}/${m.billType}/${m.num}`); return out; }
  if (m.measureType === "nomination") { await pull("nomination", `${CONGRESS_API}/nomination/${congress}/${m.num.split("-")[0]}`); return out; }
  const base = `${CONGRESS_API}/bill/${congress}/${m.billType}/${m.num}`;
  const main = await pull("bill", base);
  let b: any = null;
  try { b = main?.ok ? JSON.parse(main.body as string)?.bill : null; } catch { b = null; }
  if (!b) return out;
  await pull("subjects", `${base}/subjects`);
  await pull("summaries", `${base}/summaries`);
  out.push(...(await fetchBillTextRaw(fetchFn, apiKey, congress, m)));
  return out;
}

// TEXT FIRST: the parts the tagger reads the bill's own words from — its title
// list (for the newest official long title), its text-version list, and the
// newest version's bill XML from GovInfo (public, no key; the Congress.gov list
// names the file, GovInfo serves it). Stored raw with the other parts, so a
// re-tag re-reads them instead of refetching. A bill with no text yet keeps the
// "text" part (an empty list), which marks the read as tried.
export const TEXT_FETCH_TIMEOUT_MS = 8_000;
export async function fetchBillTextRaw(fetchFn: typeof fetch, apiKey: string | null | undefined, congress: number, m: MeasureRef): Promise<RawResponse[]> {
  const out: RawResponse[] = [];
  if (!apiKey || m.measureType === "amendment" || m.measureType === "nomination") return out;
  const base = `${CONGRESS_API}/bill/${congress}/${m.billType}/${m.num}`;
  const pull = async (part: string, url: string, keyed: boolean): Promise<RawFetch | null> => {
    const full = keyed ? withKey(url, apiKey) : url;
    try {
      const res = await fetchFn(full, { headers: { accept: keyed ? JSON_ACCEPT : XML_ACCEPT, "user-agent": UA }, signal: AbortSignal.timeout(keyed ? FETCH_TIMEOUT_MS : TEXT_FETCH_TIMEOUT_MS) });
      if (res.status === 429) throw new RateLimited(`429 from ${new URL(full).hostname}`);
      const r: RawFetch = { ok: !!res.ok, status: res.status, contentType: res.headers?.get?.("content-type") || null, body: res.ok ? await res.text() : null };
      out.push({ part, url: publicUrl(full), http_status: r.status, content_type: r.contentType, body: r.body });
      return r;
    } catch (e: any) {
      if (e instanceof RateLimited) throw e;
      out.push({ part, url: publicUrl(full), http_status: null, content_type: null, body: null, error: String(e?.message || e).slice(0, 200) });
      return null;
    }
  };
  await pull("titles", `${base}/titles`, true);
  const list = await pull("text", `${base}/text`, true);
  let parsed: any = null;
  try { parsed = list?.ok && list.body ? JSON.parse(list.body) : null; } catch { parsed = null; }
  const v = pickTextVersion(parsed);
  const xml = v ? govinfoXmlUrl(v.xmlUrl) : null;
  if (xml) await pull("text_xml", xml, false);
  return out;
}

// Parse half: raw responses (live or stored) → BillMeta. Pure, no network.
export function billMetaFromResponses(responses: RawResponse[] | null | undefined, congress: number, m: MeasureRef): BillMeta {
  const page = congressGovPage(congress, m.billType, m.num);
  const fallback: BillMeta = {
    title: m.feedTitle || m.number || m.billKey, sourceUrl: page,
    metaSource: m.feedTitle ? "senate_xml" : "vote_feed", subjects: [], summary: "",
  };
  if (!responses) return fallback;
  const json = (part: string): any => {
    const r = responses.find((x) => x.part === part);
    if (!r || r.body == null || !(r.http_status && r.http_status >= 200 && r.http_status < 300)) return null;
    try { return JSON.parse(r.body); } catch { return null; }
  };
  try {
    if (m.measureType === "amendment") {
      const a = json("amendment")?.amendment;
      if (!a) return fallback;
      const purpose = str(a.purpose), desc = str(a.description);
      return {
        title: purpose || desc || fallback.title, summary: purpose && desc && desc !== purpose ? desc : "",
        subjects: [], sourceUrl: page, metaSource: "congress_gov",
      };
    }
    if (m.measureType === "nomination") {
      const n = json("nomination")?.nomination;
      return n ? { title: str(n.description) || fallback.title, summary: "", subjects: [], sourceUrl: page, metaSource: "congress_gov" } : fallback;
    }
    const b = json("bill")?.bill;
    if (!b) return fallback;
    const subj = json("subjects");
    const sums = json("summaries");
    const text = textFromResponses(responses);
    const summaries: any[] = Array.isArray(sums?.summaries) ? sums.summaries : [];
    summaries.sort((x, y) => str(y.updateDate || y.actionDate).localeCompare(str(x.updateDate || x.actionDate)));
    const subjects: string[] = (subj?.subjects?.legislativeSubjects || []).map((s: any) => str(s?.name)).filter(Boolean);
    return {
      title: str(b.title) || fallback.title,
      shortTitle: null,
      summary: summaries.length ? stripHtml(summaries[0].text).slice(0, 6000) : "",
      policyArea: str(b.policyArea?.name || subj?.subjects?.policyArea?.name) || null,
      subjects,
      sourceUrl: page, metaSource: "congress_gov",
      ...text,
    };
  } catch {
    return fallback;
  }
}

export async function fetchBillMeta(fetchFn: typeof fetch, apiKey: string | null | undefined, congress: number, m: MeasureRef): Promise<BillMeta> {
  return billMetaFromResponses(await fetchBillMetaRaw(fetchFn, apiKey, congress, m), congress, m);
}

// ── Building rows ────────────────────────────────────────────────────────────
export function buildBillRow(congress: number, m: MeasureRef, meta: BillMeta, tags: TagResult, prev?: BillRow | null, now = new Date()): BillRow {
  return {
    billKey: m.billKey, congress, measureType: m.measureType, billType: m.billType, number: m.number,
    parentBillKey: m.parentBillKey, title: str(meta.title) || m.billKey, shortTitle: meta.shortTitle ?? null,
    summary: str(meta.summary), policyArea: meta.policyArea ?? null, officialSubjects: meta.subjects || [],
    topicTags: tags.tags, tagDetail: tags.detail, multiTopic: tags.multiTopic, taggerVersion: tags.version,
    metaSource: meta.metaSource, hasSummary: !!str(meta.summary), metaAttempts: (prev?.metaAttempts || 0) + 1,
    metaFetchedAt: now.toISOString(), sourceUrl: meta.sourceUrl,
  };
}

export function buildVoteRows(r: RollRecord, bill: BillRow, ids: { memberMap: Record<string, string>; lis: Record<string, string> }, rawRef: string | null = null): { rows: VoteRow[]; unmapped: number } {
  let unmapped = 0;
  const rows = r.members.map((m) => {
    const bioguide = m.scheme === "bioguide" ? m.id : ids.lis[m.id] || null;
    const pid = bioguide ? ids.memberMap[bioguide] || null : null;
    if (!pid) unmapped++;
    return {
      jurisdiction: r.jurisdiction, chamber: r.chamber, congress: r.congress, session: r.session, rollNumber: r.roll,
      voteDate: r.voteDate, billKey: bill.billKey, parentBillKey: bill.parentBillKey, measureNumber: bill.number,
      politicianId: pid, memberIdScheme: m.scheme, memberId: m.id, bioguideId: bioguide, memberName: m.name ?? null,
      party: m.party ?? null, state: m.state ?? null, vote: m.vote, voteRaw: m.voteRaw, question: r.question,
      voteKind: r.voteKind, isProcedural: r.isProcedural, result: r.result, topicTags: bill.topicTags,
      taggerVersion: bill.taggerVersion, sourceUrl: r.sourceUrl, sourceLabel: r.sourceLabel, rawRef,
    };
  });
  return { rows, unmapped };
}

// ── Shared per-roll assembly (live run AND replay go through these) ──────────
// A new bill row from its parsed text. `at` is the fetch time of the payload it
// was parsed from (the live run passes the time it fetched; replay passes the
// envelope's fetched_at), so a replay rebuilds the identical row.
export function billFromMeta(rec: RollRecord, meta: BillMeta, at: Date, rawRef: string | null): { bill: BillRow; tags: TagResult } {
  const m = rec.measure!;
  const tags = tagMeasure({ billKey: m.billKey, measureType: m.measureType, title: meta.title, shortTitle: meta.shortTitle, summary: meta.summary, policyArea: meta.policyArea, subjects: meta.subjects, text: meta.text, officialTitle: meta.officialTitle, textShortTitle: meta.textShortTitle });
  if (!m.parentBillKey && isRuleResolution(m.billType, meta.title)) m.parentBillKey = ruleTarget(rec.congress, meta.title);
  const bill = { ...buildBillRow(rec.congress, m, meta, tags, null, at), rawRef };
  // An amendment whose own text names no topic is finished by inheriting its
  // parent's tags, which needs the parent's row. Until a caller does that, the
  // row carries a version the re-tag step (6) picks up on the next run, so a
  // replay or a parent-not-yet-stored read never leaves it untagged for good.
  if (m.measureType === "amendment" && !tags.tags.length && m.parentBillKey) bill.taggerVersion = `${TAGGER_VERSION}+parent-pending`;
  return { bill, tags };
}
// The vote rows for one roll call against its bill row.
export function rowsForRoll(rec: RollRecord, bill: BillRow, ids: { memberMap: Record<string, string>; lis: Record<string, string> }, rawRef: string | null) {
  if (rec.voteKind === "passage" && isRuleResolution(bill.billType, bill.title)) { rec.voteKind = "rule"; rec.isProcedural = true; }
  return buildVoteRows(rec, bill, ids, rawRef);
}

// ── Re-parse from stored payloads (no network) ──────────────────────────────
// Rebuilds one roll call's bill row and vote rows from what the run stored.
// Bill text comes from, in order: the explicit billRef (the stored bill row's
// raw_ref), else `storedBill` as-is (a row whose payload was never stored is not
// overwritten with a fallback title), else the newest stored bill payload for
// that key, else the vote document's own title — the same fallback the live run
// uses without a key.
export type ReplayResult =
  | { ok: true; rollRef: string; rec: RollRecord; bill: BillRow; billRebuilt: boolean; rows: VoteRow[]; unmapped: number }
  | { ok: false; rollRef: string; reason: string };
const newestKey = async (store: RawStore, prefix: string): Promise<string | null> => {
  if (!store.list) return null;
  const { blobs = [] } = (await store.list({ prefix })) || ({} as any);
  return blobs.map((b) => b.key).sort().pop() || null;
};
export async function replayRoll(
  store: RawStore, rollRef: string,
  ids: { memberMap: Record<string, string>; lis: Record<string, string> },
  opts: { billRef?: string | null; storedBill?: BillRow | null } = {},
): Promise<ReplayResult> {
  const env = (await store.get(rollRef, { type: "json" })) as RollEnvelope | null;
  if (!env) return { ok: false, rollRef, reason: "payload not found" };
  let rec: RollRecord | null;
  try { rec = rollFromEnvelope(env); } catch (e: any) { return { ok: false, rollRef, reason: `unparseable: ${e?.message || e}` }; }
  if (!rec || !rec.members.length) return { ok: false, rollRef, reason: "no member positions" };
  if (rec.unsupported.length) return { ok: false, rollRef, reason: "unsupported vote words" };
  if (!rec.measure) return { ok: false, rollRef, reason: "no measure" };
  let bill: BillRow | null = null, billRebuilt = false;
  const billRef = opts.billRef || (opts.storedBill ? null : await newestKey(store, billRawPrefix(rec.measure.billKey)));
  if (billRef) {
    const benv = (await store.get(billRef, { type: "json" })) as BillEnvelope | null;
    if (benv) {
      bill = billFromMeta(rec, billMetaFromResponses(benv.responses, rec.congress, rec.measure), new Date(benv.fetched_at), billRef).bill;
      billRebuilt = true;
    }
  }
  if (!bill && opts.storedBill) bill = opts.storedBill;
  if (!bill) { bill = billFromMeta(rec, billMetaFromResponses(null, rec.congress, rec.measure), new Date(env.fetched_at), null).bill; billRebuilt = true; }
  const { rows, unmapped } = rowsForRoll(rec, bill, ids, rollRef);
  return { ok: true, rollRef, rec, bill, billRebuilt, rows, unmapped };
}

// Re-parses the newest stored payload of every stored roll call (or `limit` of
// them) and, with write, upserts the rebuilt rows through the same repo. Safe to
// repeat: the upsert is keyed exactly like the live run, so re-parsing unchanged
// payloads inserts and revises nothing. Never fetches.
export type ReplayReport = { rolls: number; rebuilt: number; skipped: Array<{ rollRef: string; reason: string }>; rows: number; inserted: number; revised: number; billsWritten: number; errors: string[] };
export async function replayRawRolls(deps: {
  store: RawStore; repo?: VoteActionsRepo | null; memberMap: Record<string, string>; lis: Record<string, string>;
  write?: boolean; limit?: number; chambers?: Array<"house" | "senate">; log?: (l: string) => void;
}): Promise<ReplayReport> {
  const log = deps.log || ((l: string) => console.log(l));
  const report: ReplayReport = { rolls: 0, rebuilt: 0, skipped: [], rows: 0, inserted: 0, revised: 0, billsWritten: 0, errors: [] };
  if (!deps.store.list) { report.errors.push("store cannot list"); return report; }
  const newest = new Map<string, string>();
  for (const ch of deps.chambers || ["house", "senate"]) {
    const { blobs = [] } = (await deps.store.list({ prefix: `${ch}/` })) || ({} as any);
    for (const { key } of blobs) {
      const dir = key.slice(0, key.lastIndexOf("/") + 1);
      if (!newest.has(dir) || key > newest.get(dir)!) newest.set(dir, key);
    }
  }
  const refs = [...newest.values()].sort().slice(0, deps.limit ?? Infinity);
  for (const rollRef of refs) {
    report.rolls++;
    try {
      let storedBill: BillRow | null = null;
      if (deps.repo) {
        const env = (await deps.store.get(rollRef, { type: "json" })) as RollEnvelope | null;
        const m = env ? rollFromEnvelope(env)?.measure : null;
        if (m) storedBill = await deps.repo.getBill(m.billKey);
      }
      const r = await replayRoll(deps.store, rollRef, { memberMap: deps.memberMap, lis: deps.lis }, { billRef: storedBill?.rawRef || null, storedBill });
      if (r.ok === false) { report.skipped.push({ rollRef, reason: r.reason }); continue; }
      report.rebuilt++;
      report.rows += r.rows.length;
      if (deps.write && deps.repo) {
        if (r.billRebuilt && r.bill.rawRef) {
          await deps.repo.upsertBill({ ...r.bill, metaAttempts: storedBill?.metaAttempts ?? r.bill.metaAttempts });
          report.billsWritten++;
        }
        const w = await deps.repo.upsertVotes(r.rows);
        report.inserted += w.inserted;
        report.revised += w.revised;
      }
    } catch (e: any) {
      report.errors.push(`${rollRef}: ${String(e?.message || e).slice(0, 160)}`);
    }
  }
  log(`vote-actions: REPLAY ${deps.write ? "write" : "dry run"} — rolls ${report.rolls} · rebuilt ${report.rebuilt} · skipped ${report.skipped.length} · rows ${report.rows} · new ${report.inserted} · revised ${report.revised} · bills ${report.billsWritten} · errors ${report.errors.length}`);
  return report;
}

// ── Run state (Blobs) ────────────────────────────────────────────────────────
// ledger: "<chamber>|<congress>|<session>|<roll>" → { status, attempts, date, at }
//   status: done | incomplete (retrying) | parked (gave up) | unsupported | no_measure
//   no_measure is retried (backoff, firstAt window, attempt cap) then left as
//   no_measure and treated as final. firstAt is the first no_measure check;
//   existing rows without it fall back to `at`.
// congresses: "<congress>" → that Congress's progress (see CongressProgress)
// pages: bill key → the page last generated for it (signature, time, address)
export type LedgerEntry = { status: string; attempts: number; date: string; at: string; note?: string; firstAt?: string };
// status: active (work left) · caught_up (the sitting Congress, nothing left
// right now — re-queried every run) · complete (an ended Congress with every roll
// call final and every page generated; never queried again)
export type CongressProgress = {
  status: "active" | "caught_up" | "complete";
  listed: boolean;                       // every roll-call list read this time
  discovered: { house: number; senate: number };
  rollsPending: number;                  // roll calls not yet final
  bills: number; pagesDone: number; pagesPending: number; pagesExisting: number;
  checkedAt: string; completedAt?: string | null;
  rollsFinal?: number;                   // kept after the ledger rows of a complete Congress are dropped
};
export type PageEntry = { sig: string; at: string; url: string; st?: string; attempts?: number; failed?: boolean; note?: string };
export type RunState = {
  ledger: Record<string, LedgerEntry>;
  lis?: { at: string; map: Record<string, string> } | null;
  lastRun?: any;
  congresses: Record<string, CongressProgress>;
  pages: Record<string, PageEntry>;
};
export function normaliseState(doc: any): RunState {
  const d = doc && typeof doc === "object" ? doc : {};
  const obj = (x: any) => (x && typeof x === "object" ? x : {});
  return { ledger: obj(d.ledger), lis: d.lis || null, lastRun: d.lastRun || null, congresses: obj(d.congresses), pages: obj(d.pages) };
}
// The number part of a bill key ("us-119-pn-12-3" → "12-3").
export const billNumFromKey = (b: { billKey: string; congress: number; billType: string }) =>
  b.billKey.slice(`us-${b.congress}-${b.billType}-`.length);
export const rollKey = (chamber: string, c: number, s: number, roll: number) => `${chamber}|${c}|${s}|${roll}`;
const HARD_FINAL = new Set(["done", "parked", "unsupported"]);

export type NoMeasureRetryOpts = { windowDays?: number; maxAttempts?: number };

function nmDefaults(opts?: NoMeasureRetryOpts): { windowDays: number; maxAttempts: number } {
  return {
    windowDays: opts?.windowDays ?? NO_MEASURE_WINDOW_DAYS,
    maxAttempts: opts?.maxAttempts ?? NO_MEASURE_MAX_ATTEMPTS,
  };
}

export function noMeasureBackoffMs(attempts: number): number {
  const hours = NO_MEASURE_BACKOFF_HOURS;
  const i = Math.min(Math.max(Number(attempts) || 1, 1), hours.length) - 1;
  return hours[i] * 3_600_000;
}

export function noMeasureFirstAt(entry: { firstAt?: string; at?: string } | null | undefined): string | null {
  const raw = entry?.firstAt || entry?.at || "";
  return Number.isFinite(Date.parse(raw)) ? raw : null;
}

// True once the window or attempt cap has been reached — never fetched again.
export function isNoMeasureFinal(entry: LedgerEntry | null | undefined, now: Date, opts?: NoMeasureRetryOpts): boolean {
  if (!entry || entry.status !== "no_measure") return false;
  const { windowDays, maxAttempts } = nmDefaults(opts);
  if ((entry.attempts || 0) >= maxAttempts) return true;
  const start = noMeasureFirstAt(entry);
  if (!start) return false;
  return now.getTime() - Date.parse(start) >= windowDays * DAY;
}

export function isNoMeasureDue(entry: LedgerEntry | null | undefined, now: Date, opts?: NoMeasureRetryOpts): boolean {
  if (!entry || entry.status !== "no_measure") return false;
  if (isNoMeasureFinal(entry, now, opts)) return false;
  const last = Date.parse(entry.at || "");
  if (!Number.isFinite(last)) return true;
  return now.getTime() >= last + noMeasureBackoffMs(entry.attempts || 1);
}

export function isLedgerFinal(entry: LedgerEntry | null | undefined, now: Date, opts?: NoMeasureRetryOpts): boolean {
  const status = entry?.status || "";
  if (HARD_FINAL.has(status)) return true;
  if (status === "no_measure") return isNoMeasureFinal(entry, now, opts);
  return false;
}

// Oldest Congress the job walks back to: senate.gov's LIS roll-call XML starts
// with the 101st. Congress.gov's House roll-call list covers fewer; a Congress it
// answers with no rows (or a 400 / 404) simply has no House roll calls to read.
export const FLOOR_CONGRESS = 101;
export const MAX_CONGRESSES_PER_RUN = 3;   // Congresses discovered in one run

// ── Page store (Blobs "bill-pages") ──────────────────────────────────────────
// The generated bill page records (vote-actions-pages.ts), keyed
// "us/<congress>/<number>". share-target.ts reads them for /b/ addresses the
// build-time snapshot does not hold.
export interface PageStore { setJSON(key: string, value: unknown): Promise<unknown> }

// ── The run ──────────────────────────────────────────────────────────────────
export type RunDeps = {
  fetch: typeof fetch;
  repo: VoteActionsRepo;
  state?: any;                       // RunState doc (already read)
  memberMap: Record<string, string>; // bioguide → roster slug
  apiKey?: string | null;
  now?: () => Date;
  log?: (l: string) => void;
  budgetMs?: number;
  maxRolls?: number;
  maxPages?: number;
  // Retired: discovery now reads every roll call of the target Congress. Kept so
  // an old caller still type-checks; it no longer filters anything.
  lookbackDays?: number;
  chambers?: Array<"house" | "senate">;
  clock?: () => number;
  rawStore?: RawStore | null;        // Blobs "raw-ingest-votes"; absent → nothing stored, raw_ref NULL
  pageStore?: PageStore | null;      // Blobs "bill-pages"; absent → no page is generated (and no Congress completes)
  existingPages?: Set<string> | null; // "<congress>|<number>" already paged by the build-time snapshot
  floorCongress?: number;
  noMeasureWindowDays?: number;
  noMeasureMaxAttempts?: number;
  noMeasureRetryPerRun?: number;
};
export type CongressRun = {
  congress: number; listed: boolean; discovered: { house: number; senate: number }; pendingRolls: number;
  processed: number; pagesGenerated: number; pagesPending: number; status: CongressProgress["status"];
};
export type RunReport = {
  congress: number;          // the sitting Congress (where every run starts)
  targetCongress: number;    // the last Congress this run worked on
  congresses: CongressRun[];
  candidates: { house: number; senate: number }; processed: number;
  done: number; incomplete: number; parked: number; unsupported: number; noMeasure: number;
  noMeasureRetried: number; noMeasureResolved: number;
  billsTagged: number; billsUntagged: number; votesInserted: number; votesRevised: number; membersUnmapped: number;
  // Report-only (summary-line rates): rows built this run, and of them how many
  // had a known kind and how many of those were procedural.
  votesWritten: number; votesKindKnown: number; votesProcedural: number;
  membersRemapped: number;   // rows given a politician by the roster catch-up
  pagesGenerated: number; pagesFailed: number; pagesRefreshed: number;
  metaRefreshed: number; retagged: number; textRead?: number; rateLimited: boolean; budgetHit: boolean; errors: string[];
  tagCounts: Record<string, number>; houseConfigured: boolean;
};

type Cand = { chamber: "house" | "senate"; congress: number; session: number; roll: number; date: string; row?: any };
type Listing = { cands: Cand[]; listed: boolean; total: number };

// Every House roll call of one Congress (Congress.gov), not yet final. `listed`
// is false when a page could not be read — the Congress is then never marked
// complete on this run. 400 / 404 = Congress.gov holds no House votes for it.
async function houseCandidates(deps: RunDeps, congress: number, ledger: Record<string, LedgerEntry>, now: Date, nmOpts: NoMeasureRetryOpts): Promise<Listing> {
  const rows: any[] = [];
  let offset = 0, total = Infinity, listed = true;
  while (offset < total && offset < 5000) {
    const r = await fetchRaw(deps.fetch, withKey(`${CONGRESS_API}/house-vote/${congress}?limit=250&offset=${offset}`, deps.apiKey!), JSON_ACCEPT);
    if (!r.ok) { if (r.status !== 404 && r.status !== 400) listed = false; break; }
    const d = JSON.parse(r.body as string);
    const page = houseVoteListRows(d);
    if (!page.length) break;
    rows.push(...page);
    offset += page.length;
    total = Number(d?.pagination?.count ?? offset);
  }
  const all = rows
    .map((row) => ({ row, session: Number(row.sessionNumber), roll: Number(row.rollCallNumber), date: new Date(row.startDate || row.date || 0) }))
    .filter((x) => Number.isFinite(x.session) && Number.isFinite(x.roll) && !Number.isNaN(x.date.getTime()));
  const cands = all
    .filter((x) => !isLedgerFinal(ledger[rollKey("house", congress, x.session, x.roll)], now, nmOpts))
    .map((x) => ({ chamber: "house" as const, congress, session: x.session, roll: x.roll, date: x.date.toISOString(), row: x.row }));
  return { cands, listed, total: all.length };
}

// Every Senate roll call of one Congress (senate.gov LIS vote menus, one per
// session — for the sitting Congress, only sessions that have begun).
async function senateCandidates(deps: RunDeps, congress: number, sessions: number[], ledger: Record<string, LedgerEntry>, now: Date, nmOpts: NoMeasureRetryOpts): Promise<Listing> {
  const cands: Cand[] = [];
  let listed = true, total = 0;
  for (const s of sessions) {
    const r = await fetchRaw(deps.fetch, senateMenuUrl(congress, s), XML_ACCEPT);
    if (!r.ok || !r.body) { if (r.status !== 404) listed = false; continue; }
    for (const v of parseSenateMenu(r.body, congress, s)) {
      total++;
      if (isLedgerFinal(ledger[rollKey("senate", congress, s, v.roll)], now, nmOpts)) continue;
      cands.push({ chamber: "senate" as const, congress, session: s, roll: v.roll, date: v.date });
    }
  }
  return { cands, listed, total };
}

async function ensureLisIndex(deps: RunDeps, state: RunState, now: Date, log: (l: string) => void): Promise<Record<string, string>> {
  const fresh = state.lis && now.getTime() - new Date(state.lis.at).getTime() < LIS_INDEX_MAX_AGE_DAYS * DAY;
  if (fresh && state.lis) return { ...LIS_SEED, ...state.lis.map };
  try {
    const d = await getJson(deps.fetch, LEGISLATORS_URL);
    const current = Array.isArray(d) ? lisIndexFrom(d) : {};
    if (Object.keys(current).length) {
      // Merge, never replace: a senator who has left keeps their resolution.
      const map = { ...LIS_SEED, ...(state.lis?.map || {}), ...current };
      state.lis = { at: now.toISOString(), map };
      log(`vote-actions: LIS → bioguide index refreshed (${Object.keys(current).length} sitting senators, ${Object.keys(map).length} ids kept)`);
      return map;
    }
  } catch (e: any) {
    if (e instanceof RateLimited) throw e;
    log(`vote-actions: LIS index unavailable — ${e?.message || e}`);
  }
  return { ...LIS_SEED, ...(state.lis?.map || {}) };
}

// The bill's Congress.gov object (bill or amendment) and its action list, for its
// page. The object comes from the payload the run already stored for the bill
// when there is one; the action list is fetched (one page of 250, the key actions
// are a handful) and stored unmodified under bill-record/<bill_key>/.
async function pageSources(deps: RunDeps, b: PageBill, at: string, log: (l: string) => void): Promise<{ main: any; actions: any[] | null; keyed: boolean }> {
  if (!deps.apiKey) return { main: null, actions: null, keyed: false };
  const part = b.measureType === "amendment" ? "amendment" : "bill";
  const fromBody = (body: string | null | undefined) => { try { return body ? JSON.parse(body)?.[part] || null : null; } catch { return null; } };
  let main: any = null;
  if (b.rawRef && deps.rawStore) {
    try {
      const env = (await deps.rawStore.get(b.rawRef, { type: "json" })) as BillEnvelope | null;
      const r = env?.responses?.find((x) => x.part === part && x.http_status && x.http_status >= 200 && x.http_status < 300);
      main = fromBody(r?.body);
    } catch { main = null; }
  }
  const num = billNumFromKey(b);
  const base = part === "amendment" ? `${CONGRESS_API}/amendment/${b.congress}/${b.billType}/${num}` : `${CONGRESS_API}/bill/${b.congress}/${b.billType}/${num}`;
  const responses: RawResponse[] = [];
  const pull = async (p: string, url: string) => {
    const full = withKey(url, deps.apiKey!);
    const r = await fetchRaw(deps.fetch, full, JSON_ACCEPT);
    responses.push({ part: p, url: publicUrl(full), http_status: r.status, content_type: r.contentType, body: r.body });
    return r;
  };
  // A read that failed (not a 404) is retried on a later run rather than turned
  // into a page with a status guessed from missing actions.
  if (!main) {
    const r = await pull(part, base);
    if (!r.ok && r.status !== 404) throw new Error(`${part} record unavailable (HTTP ${r.status})`);
    main = fromBody(r.body);
  }
  let actions: any[] | null = null;
  if (main) {
    const r = await pull("actions", `${base}/actions?limit=250`);
    if (!r.ok && r.status !== 404) throw new Error(`action list unavailable (HTTP ${r.status})`);
    try { actions = r.ok && r.body ? JSON.parse(r.body)?.actions || [] : []; } catch { throw new Error("action list unparseable"); }
  }
  if (responses.length) {
    await putRaw(deps.rawStore, `bill-record/${b.billKey}/${at.replace(/[:.]/g, "-")}.json`, {
      kind: "bill_record", bill_key: b.billKey, congress: b.congress, fetched_at: at, source_type: "Congress.gov bill record", responses,
    }, log);
  }
  return { main, actions, keyed: true };
}

export async function runVoteActions(deps: RunDeps): Promise<{ report: RunReport; state: RunState }> {
  const now = (deps.now || (() => new Date()))();
  const clock = deps.clock || (() => Date.now());
  const started = clock();
  const budget = deps.budgetMs ?? RUN_BUDGET_MS;
  const overBudget = () => clock() - started > budget;
  const log = deps.log || ((l: string) => console.log(l));
  const state = normaliseState(deps.state);
  const current = congressForDate(now);
  const floor = Math.max(1, deps.floorCongress ?? FLOOR_CONGRESS);
  const chambers = deps.chambers || ["house", "senate"];
  const maxRolls = deps.maxRolls ?? MAX_ROLLS_PER_RUN;
  const maxPages = deps.maxPages ?? PAGES_PER_RUN;
  const nmOpts: NoMeasureRetryOpts = {
    windowDays: deps.noMeasureWindowDays ?? NO_MEASURE_WINDOW_DAYS,
    maxAttempts: deps.noMeasureMaxAttempts ?? NO_MEASURE_MAX_ATTEMPTS,
  };
  const noMeasureRetryPerRun = deps.noMeasureRetryPerRun ?? NO_MEASURE_RETRY_PER_RUN;
  const report: RunReport = {
    congress: current, targetCongress: current, congresses: [],
    candidates: { house: 0, senate: 0 }, processed: 0, done: 0, incomplete: 0, parked: 0, unsupported: 0, noMeasure: 0,
    noMeasureRetried: 0, noMeasureResolved: 0,
    billsTagged: 0, billsUntagged: 0, votesInserted: 0, votesRevised: 0, membersUnmapped: 0, votesWritten: 0, votesKindKnown: 0, votesProcedural: 0, membersRemapped: 0,
    pagesGenerated: 0, pagesFailed: 0, pagesRefreshed: 0, metaRefreshed: 0, retagged: 0,
    rateLimited: false, budgetHit: false, errors: [], tagCounts: {}, houseConfigured: !!deps.apiKey,
  };
  const ledgerSet = (key: string, status: string, date: string, note?: string) => {
    const prev = state.ledger[key];
    const entry: LedgerEntry = {
      status,
      attempts: (prev?.attempts || 0) + (status === "done" ? 0 : 1),
      date,
      at: now.toISOString(),
      ...(note ? { note } : {}),
    };
    if (status === "no_measure") {
      entry.firstAt = prev?.firstAt || (prev?.status === "no_measure" ? prev.at : undefined) || now.toISOString();
    }
    state.ledger[key] = entry;
  };
  let lis: Record<string, string> | null = null;
  const pagesUsed = () => report.pagesGenerated + report.pagesFailed + report.pagesRefreshed;

  // One roll call: detail → measure → bill tags → vote rows (unchanged logic).
  async function processRoll(c: Cand): Promise<void> {
    report.processed++;
    const key = rollKey(c.chamber, c.congress, c.session, c.roll);
    let rec: RollRecord | null = null;
    let rollRef: string | null = null;
    // One fetch time per roll call: its payload, its new bill's payload and
    // that bill row's meta_fetched_at all carry it, so a replay is identical.
    const fetchedAt = (deps.now || (() => new Date()))().toISOString();
    try {
      const house = c.chamber === "house";
      const url = house ? withKey(`${CONGRESS_API}/house-vote/${c.congress}/${c.session}/${c.roll}/members`, deps.apiKey!) : senateXmlUrl(c.congress, c.session, c.roll);
      const r = await fetchRaw(deps.fetch, url, house ? JSON_ACCEPT : XML_ACCEPT);
      if (r.ok && r.body) {
        // Stored unmodified BEFORE parsing; a failed write never stops the run.
        const env: RollEnvelope = {
          kind: house ? "house_vote" : "senate_vote", chamber: c.chamber, congress: c.congress, session: c.session, roll: c.roll,
          url: publicUrl(url), fetched_at: fetchedAt, source_type: house ? "Congress.gov house-vote member votes" : "senate.gov LIS roll call vote XML",
          http_status: r.status, content_type: r.contentType, body_chars: r.body.length, body: r.body,
          ...(house ? { list_row: c.row } : {}),
        };
        rollRef = await putRaw(deps.rawStore, rollRawKey(c.chamber, c.congress, c.session, c.roll, fetchedAt), env, log);
        rec = rollFromEnvelope(env);
      }
    } catch (e: any) {
      if (e instanceof RateLimited) throw e;
      report.errors.push(`${key}: ${e?.message || e}`);
    }
    const attempts = (state.ledger[key]?.attempts || 0) + 1;
    if (!rec || !rec.members.length) {
      if (rec && rec.unsupported.length) { ledgerSet(key, "unsupported", c.date, rec.unsupported.slice(0, 3).join(", ")); report.unsupported++; return; }
      const parked = attempts >= MAX_ATTEMPTS;
      ledgerSet(key, parked ? "parked" : "incomplete", c.date, rec ? "no member positions yet" : "detail unavailable");
      parked ? report.parked++ : report.incomplete++;
      log(`vote-actions: ${parked ? "PARKED" : "RETRY LATER"} ${key} — ${rec ? "no member positions yet" : "detail unavailable"} (attempt ${attempts})`);
      return;
    }
    if (rec.unsupported.length) {
      // A mixed vocabulary (Speaker election ballots, "Guilty") is never flattened.
      ledgerSet(key, "unsupported", c.date, rec.unsupported.slice(0, 3).join(", "));
      report.unsupported++;
      log(`vote-actions: UNSUPPORTED ${key} — vote words ${[...new Set(rec.unsupported)].slice(0, 3).join(", ")}`);
      return;
    }
    if (!rec.measure) {
      ledgerSet(key, "no_measure", c.date, rec.question || "");
      report.noMeasure++;
      const entry = state.ledger[key];
      const final = isNoMeasureFinal(entry, now, nmOpts);
      log(`vote-actions: ${final ? "NO MEASURE (final)" : "NO MEASURE, RETRY LATER"} ${key} — ${rec.question || "no bill attached"} (attempt ${entry.attempts})`);
      return;
    }

    // One roll call's bill / tag / write step failing must not end the run:
    // it is retried on later runs like a missing member list, then parked.
    try {
      let bill = await deps.repo.getBill(rec.measure.billKey);
      if (!bill) {
        const responses = await fetchBillMetaRaw(deps.fetch, deps.apiKey, rec.congress, rec.measure);
        const metaRef = responses
          ? await putRaw(deps.rawStore, billRawKey(rec.measure.billKey, fetchedAt), {
              kind: "bill_meta", bill_key: rec.measure.billKey, congress: rec.congress, measure: { ...rec.measure },
              fetched_at: fetchedAt, source_type: "Congress.gov bill metadata", responses,
            } satisfies BillEnvelope, log)
          : null;
        const meta = billMetaFromResponses(responses, rec.congress, rec.measure);
        const built = billFromMeta(rec, meta, new Date(fetchedAt), metaRef);
        let tags = built.tags;
        bill = built.bill;
        if (bill.measureType === "amendment" && bill.parentBillKey) {
          const parent = await deps.repo.getBill(bill.parentBillKey);
          if (parent) {
            tags = inheritParentTags(tags, parentTags(parent), parent.billKey);
            bill = { ...bill, topicTags: tags.tags, tagDetail: tags.detail, multiTopic: tags.multiTopic, taggerVersion: tags.version };
          }
        }
        await deps.repo.upsertBill(bill);
        tags.tags.length ? report.billsTagged++ : report.billsUntagged++;
        log(`vote-actions: BILL ${bill.billKey} ${bill.number || ""} — tags high [${tags.highTags.join(", ")}] low [${tags.lowTags.join(", ")}]${tags.untagged ? ` (untagged: ${tags.untagged})` : ""}${tags.multiTopic ? " multi-topic" : ""} · ${meta.metaSource}`);
      } else if (bill.measureType === "amendment" && bill.parentBillKey && !hasParentSignal(bill.tagDetail)) {
        // An amendment read before its parent bill had a row: inherit now that it may.
        const parent = await deps.repo.getBill(bill.parentBillKey);
        const tags = parent ? tagBillRow(bill, parent) : null;
        if (tags && hasParentSignal(tags.detail)) {
          bill = { ...bill, topicTags: tags.tags, tagDetail: tags.detail, multiTopic: tags.multiTopic, taggerVersion: tags.version };
          await deps.repo.upsertBill(bill);
          await deps.repo.retagVotes(bill.billKey, bill.topicTags, bill.taggerVersion);
        }
      }
      const { rows, unmapped } = rowsForRoll(rec, bill, { memberMap: deps.memberMap, lis: lis || {} }, rollRef);
      const w = await deps.repo.upsertVotes(rows);
      report.votesInserted += w.inserted;
      report.votesRevised += w.revised;
      report.membersUnmapped += unmapped;
      report.votesWritten += rows.length;
      if (rec.isProcedural !== null) { report.votesKindKnown += rows.length; if (rec.isProcedural) report.votesProcedural += rows.length; }
      for (const t of bill.topicTags) report.tagCounts[t] = (report.tagCounts[t] || 0) + 1;
      ledgerSet(key, "done", c.date);
      report.done++;
    } catch (e: any) {
      if (e instanceof RateLimited) throw e;
      const msg = String(e?.message || e).slice(0, 160);
      const parked = attempts >= MAX_ATTEMPTS;
      ledgerSet(key, parked ? "parked" : "incomplete", c.date, `processing error: ${msg}`);
      parked ? report.parked++ : report.incomplete++;
      report.errors.push(`${key}: ${msg}`);
      log(`vote-actions: ${parked ? "PARKED" : "RETRY LATER"} ${key} — processing error: ${msg} (attempt ${attempts})`);
    }
  }

  // A bill's page: built from the bill row just written (+ its official record)
  // and stored. A failure is retried on later runs, then given up on.
  const keyed = !!deps.apiKey;
  type PageState = "done" | "existing" | "pending" | "stale" | "none";
  const pageState = (b: PageBill): PageState => {
    if (!wantsPage(b)) return "none";
    if (deps.existingPages?.has(docKey(b.congress, b.number!))) return "existing";
    const e = state.pages[b.billKey];
    const sig = pageSignature(b, keyed);
    if (!e || e.sig !== sig) return "pending";
    if (e.failed) return (e.attempts || 0) >= PAGE_MAX_ATTEMPTS ? "done" : "pending";
    const age = now.getTime() - new Date(e.at).getTime();
    const days = movingPage(e) ? PAGE_REFRESH_MOVING_DAYS : PAGE_REFRESH_DAYS;
    return b.congress === current && age > days * DAY ? "stale" : "done";
  };
  // Waiting on a step with no roll call (or no status recorded yet; a keyed
  // rebuild records it). See PAGE_REFRESH_MOVING_DAYS.
  const movingPage = (e: PageEntry) => keyed && (e.st === undefined || PAGE_MOVING_STATUS.has(e.st));
  async function generatePage(b: PageBill, refresh = false): Promise<boolean> {
    const at = (deps.now || (() => new Date()))().toISOString();
    const sig = pageSignature(b, keyed);
    const prev = state.pages[b.billKey];
    try {
      const src = await pageSources(deps, b, at, log);
      // The summary is not in the light page read: one row read for the lines.
      let lines: Record<string, string> = {};
      try {
        const full = await deps.repo.getBill(b.billKey);
        if (full) lines = effectLinesFor(full, pageTags(b));
      } catch { lines = {}; }
      const page = buildBillPage(b, { ...src, lines }, deps.memberMap, new Date(at));
      await deps.pageStore!.setJSON(pageStoreKey(b.congress, b.number!), page);
      state.pages[b.billKey] = { sig, at, url: page.url, st: page.doc.st || "" };
      refresh ? report.pagesRefreshed++ : report.pagesGenerated++;
      log(`vote-actions: PAGE ${page.url} — ${b.billKey} · issues [${(page.doc.m || []).map((x) => x.k).join(", ")}] · ${(page.doc.m || []).filter((x) => x.l).length} effect line(s)${page.doc.sl ? ` · ${page.doc.sl}` : ""}`);
      return true;
    } catch (e: any) {
      if (e instanceof RateLimited) throw e;
      const msg = String(e?.message || e).slice(0, 160);
      const attempts = (prev?.sig === sig ? prev.attempts || 0 : 0) + 1;
      // A refresh that fails keeps the page that is already published.
      state.pages[b.billKey] = refresh && prev && !prev.failed
        ? { ...prev, at, note: `refresh failed: ${msg}` }
        : { sig, at, url: billPageUrl(b.congress, b.number!), attempts, failed: true, note: msg };
      report.pagesFailed++;
      report.errors.push(`page ${b.billKey}: ${msg}`);
      log(`vote-actions: PAGE ${attempts >= PAGE_MAX_ATTEMPTS ? "GAVE UP" : "RETRY LATER"} ${b.billKey} — ${msg} (attempt ${attempts})`);
      return false;
    }
  }

  // One Congress: discover → roll calls → pages → progress. True when nothing is
  // left to do in it right now (so the run may move to the one before).
  async function workCongress(congress: number): Promise<boolean> {
    const sitting = congress === current;
    const run: CongressRun = { congress, listed: true, discovered: { house: 0, senate: 0 }, pendingRolls: 0, processed: 0, pagesGenerated: 0, pagesPending: 0, status: "active" };
    report.congresses.push(run);
    report.targetCongress = congress;
    let cands: Cand[] = [];
    // 1. Discovery — re-queried every run, the whole Congress.
    if (chambers.includes("house")) {
      if (deps.apiKey) {
        try {
          const h = await houseCandidates(deps, congress, state.ledger, now, nmOpts);
          run.discovered.house = h.total; run.listed &&= h.listed; cands.push(...h.cands);
          report.candidates.house += h.cands.length;
        } catch (e: any) { if (e instanceof RateLimited) throw e; run.listed = false; report.errors.push(`house list ${congress}: ${e?.message || e}`); }
      } else { run.listed = false; if (sitting) log("vote-actions: CONGRESS_GOV_API_KEY not set — House side skipped this run."); }
    }
    if (chambers.includes("senate")) {
      const sessions = sitting ? Array.from({ length: Math.max(1, sessionForDate(now)) }, (_, i) => i + 1) : [1, 2];
      try {
        const s = await senateCandidates(deps, congress, sessions, state.ledger, now, nmOpts);
        run.discovered.senate = s.total; run.listed &&= s.listed; cands.push(...s.cands);
        report.candidates.senate += s.cands.length;
      } catch (e: any) { if (e instanceof RateLimited) throw e; run.listed = false; report.errors.push(`senate menu ${congress}: ${e?.message || e}`); }
    }
    cands.sort((a, b) => b.date.localeCompare(a.date) || a.chamber.localeCompare(b.chamber) || b.roll - a.roll);
    if (cands.some((c) => c.chamber === "senate") && !lis) lis = await ensureLisIndex(deps, state, now, log);

    // Due no_measure retries first (capped) so a late bill can be picked up
    // before the run spends its slots on brand-new rolls that may still lack one.
    // Not-yet-due no_measure rows stay in `cands` for pendingRolls, but are
    // left off the queue this run.
    const dueRetries: Cand[] = [];
    const fresh: Cand[] = [];
    for (const c of cands) {
      const e = state.ledger[rollKey(c.chamber, c.congress, c.session, c.roll)];
      if (e?.status === "no_measure") {
        if (isNoMeasureDue(e, now, nmOpts)) dueRetries.push(c);
      } else {
        fresh.push(c);
      }
    }
    const retryCap = Math.max(0, Math.min(noMeasureRetryPerRun, maxRolls));
    const queue = [...dueRetries.slice(0, retryCap), ...fresh];

    // 2. Roll calls, newest first, inside the run's shared cap and time budget.
    for (const c of queue) {
      if (report.processed >= maxRolls) break;
      if (overBudget()) { report.budgetHit = true; break; }
      const key = rollKey(c.chamber, c.congress, c.session, c.roll);
      const wasNoMeasure = state.ledger[key]?.status === "no_measure";
      await processRoll(c);
      if (wasNoMeasure) {
        report.noMeasureRetried++;
        if (state.ledger[key]?.status === "done") report.noMeasureResolved++;
      }
      run.processed++;
    }
    run.pendingRolls = cands.filter((c) => !isLedgerFinal(state.ledger[rollKey(c.chamber, c.congress, c.session, c.roll)], now, nmOpts)).length;

    // 3. Pages for the Congress's bills that lack a current one — the bills just
    //    written first (they sort with the rest by key; all pending are taken).
    let bills: PageBill[] | null = null;
    if (deps.repo.billsForPages && deps.pageStore) {
      try { bills = await deps.repo.billsForPages(congress); }
      catch (e: any) { report.errors.push(`bills ${congress}: ${e?.message || e}`); }
    }
    if (bills) {
      // Pages that last went out with no issues at all go first, so the blank
      // generated pages fill before the rest are rebuilt.
      const wasBlank = (b: PageBill) => { const e = state.pages[b.billKey]; return !!e && !e.failed && String(e.sig || "").split("|")[2] === ""; };
      const ordered = [...bills].sort((a, b) => Number(wasBlank(b)) - Number(wasBlank(a)));
      for (const b of ordered) {
        if (pageState(b) !== "pending") continue;
        if (pagesUsed() >= maxPages) break;
        if (overBudget()) { report.budgetHit = true; break; }
        if (await generatePage(b)) run.pagesGenerated++;
      }
    }
    const states = (bills || []).map(pageState);
    run.pagesPending = bills ? states.filter((s) => s === "pending").length : -1;

    // 4. Progress.
    const settled = run.listed && run.pendingRolls === 0 && run.pagesPending === 0;
    run.status = settled ? (sitting ? "caught_up" : "complete") : "active";
    const prev = state.congresses[String(congress)];
    state.congresses[String(congress)] = {
      status: run.status, listed: run.listed, discovered: run.discovered, rollsPending: run.pendingRolls,
      bills: (bills || []).length, pagesDone: states.filter((s) => s === "done" || s === "stale").length,
      pagesPending: Math.max(0, run.pagesPending), pagesExisting: states.filter((s) => s === "existing").length,
      checkedAt: now.toISOString(), completedAt: run.status === "complete" ? now.toISOString() : prev?.completedAt ?? null,
    };
    log(`vote-actions: CONGRESS ${congress} — ${run.status} · rolls house ${run.discovered.house} senate ${run.discovered.senate} · pending ${run.pendingRolls} · processed ${run.processed} · pages new ${run.pagesGenerated} pending ${Math.max(0, run.pagesPending)}${run.listed ? "" : " · lists incomplete"}`);
    if (run.status === "complete") {
      // An ended Congress, fully processed: it is never queried again, so its
      // ledger rows are folded into a count.
      let n = 0;
      for (const k of Object.keys(state.ledger)) if (k.split("|")[1] === String(congress)) { delete state.ledger[k]; n++; }
      state.congresses[String(congress)].rollsFinal = n;
      log(`vote-actions: CONGRESS ${congress} COMPLETE — moving to the ${congress - 1}th`);
    }
    return settled;
  }

  try {
    // 1–4 per Congress: the sitting one first (new roll calls land there), then
    // the newest ended Congress that is not complete, then the one before…
    let visited = 0;
    for (let c = current; c >= floor && visited < MAX_CONGRESSES_PER_RUN; c--) {
      if (c !== current && state.congresses[String(c)]?.status === "complete") continue;
      if (overBudget()) { report.budgetHit = true; break; }
      visited++;
      const settled = await workCongress(c);
      if (!settled || report.processed >= maxRolls || pagesUsed() >= maxPages) break;
    }

    // 5. Late summaries: refetch a few bills read without one, then re-tag.
    if (deps.apiKey && !overBudget()) {
      const stale = await deps.repo.billsNeedingMeta({ olderThan: new Date(now.getTime() - META_REFRESH_AFTER_DAYS * DAY).toISOString(), maxAttempts: META_MAX_ATTEMPTS, limit: META_REFRESH_PER_RUN });
      for (const b of stale) {
        if (overBudget()) { report.budgetHit = true; break; }
        const m = measureRef(b.congress, b.billType, billNumFromKey(b), null);
        if (!m) continue;
        m.parentBillKey = b.parentBillKey;
        const at = (deps.now || (() => new Date()))().toISOString();
        const responses = await fetchBillMetaRaw(deps.fetch, deps.apiKey, b.congress, m);
        const metaRef = responses
          ? await putRaw(deps.rawStore, billRawKey(b.billKey, at), {
              kind: "bill_meta", bill_key: b.billKey, congress: b.congress, measure: { ...m }, fetched_at: at,
              source_type: "Congress.gov bill metadata", responses,
            } satisfies BillEnvelope, log)
          : null;
        const meta = billMetaFromResponses(responses, b.congress, m);
        const own = tagMeasure({ billKey: b.billKey, measureType: b.measureType, title: meta.title, shortTitle: meta.shortTitle, summary: meta.summary, policyArea: meta.policyArea, subjects: meta.subjects, text: meta.text, officialTitle: meta.officialTitle, textShortTitle: meta.textShortTitle });
        const parentRow = b.measureType === "amendment" && b.parentBillKey ? await deps.repo.getBill(b.parentBillKey) : null;
        const tags = parentRow ? inheritParentTags(own, parentTags(parentRow), parentRow.billKey) : own;
        // The row keeps its old text when the refetch found nothing, so it keeps its old raw_ref too.
        const fresh = meta.metaSource === "congress_gov";
        const row = { ...buildBillRow(b.congress, m, fresh ? meta : { ...meta, title: b.title, summary: b.summary }, tags, b, new Date(at)), rawRef: fresh ? metaRef : b.rawRef ?? null };
        await deps.repo.upsertBill(row);
        if (row.topicTags.join() !== b.topicTags.join() || row.taggerVersion !== b.taggerVersion) await deps.repo.retagVotes(row.billKey, row.topicTags, row.taggerVersion);
        report.metaRefreshed++;
      }
    }

    // 6. Tagger version bump: re-tag stored bills from their stored payload.
    //    v16 (text first) reads the bill's own text from the payload. A payload
    //    stored before v16 has no text part, so that bill's title list, text list
    //    and GovInfo XML are read once (TEXT_BACKFILL_PER_RUN per run) and stored
    //    as a new payload beside the old one; a bill past this run's read budget
    //    keeps its old tags until a later run reaches it, so a version bump rolls
    //    across the catalog a few bills an hour instead of re-tagging every bill
    //    from its summary at once. An amendment waits for its parent bill, so it
    //    inherits the parent's text-read tags.
    if (!overBudget()) {
      let textReads = 0;
      for (const b of await deps.repo.billsWithStaleTags(TAGGER_VERSION, RETAG_PER_RUN)) {
        // A version bump re-tags every stored bill; stop inside the run budget
        // and let the next run continue (the rest still carry the old version).
        if (overBudget()) { report.budgetHit = true; break; }
        const parent = b.measureType === "amendment" && b.parentBillKey ? await deps.repo.getBill(b.parentBillKey) : null;
        if (parent && parent.taggerVersion !== TAGGER_VERSION) continue;
        let row: BillRow = b;
        let responses: RawResponse[] | null = null;
        let env: BillEnvelope | null = null;
        if (b.measureType !== "amendment" && b.measureType !== "nomination" && b.rawRef && deps.rawStore) {
          try { env = (await deps.rawStore.get(b.rawRef, { type: "json" })) as BillEnvelope | null; } catch { env = null; }
          responses = env?.responses || null;
          const hasBill = !!responses?.some((x) => x.part === "bill" && x.http_status && x.http_status >= 200 && x.http_status < 300);
          if (hasBill && !responses!.some((x) => x.part === "text" && x.http_status != null) && deps.apiKey) {
            if (textReads >= TEXT_BACKFILL_PER_RUN || budget - (clock() - started) < TEXT_READ_MIN_LEFT_MS) continue;
            textReads++;
            const m = measureRef(b.congress, b.billType, billNumFromKey(b), null);
            if (m) {
              const at = (deps.now || (() => new Date()))().toISOString();
              responses = [...responses!, ...(await fetchBillTextRaw(deps.fetch, deps.apiKey, b.congress, m))];
              const ref = await putRaw(deps.rawStore, billRawKey(b.billKey, at), {
                kind: "bill_meta", bill_key: b.billKey, congress: b.congress, measure: env?.measure || { ...m }, fetched_at: at,
                source_type: "Congress.gov bill metadata + GovInfo bill text", responses,
              } satisfies BillEnvelope, log);
              if (ref) row = { ...b, rawRef: ref };
              report.textRead = (report.textRead || 0) + 1;
            }
          }
        }
        const own = textFromResponses(responses);
        const tags = parent ? inheritParentTags(tagRow(b, own), parentTags(parent), parent.billKey) : tagRow(b, own);
        await deps.repo.upsertBill({ ...row, topicTags: tags.tags, tagDetail: tags.detail, multiTopic: tags.multiTopic, taggerVersion: tags.version });
        await deps.repo.retagVotes(b.billKey, tags.tags, tags.version);
        report.retagged++;
      }
    }

    // 7. Roster catch-up: a member added to the roster after their roll calls were
    //    read (and marked done) gets their politician on those rows now, so the
    //    publish gate re-evaluates the bill with no manual step and no refetch.
    //    First the Senate rows whose LIS id never resolved: give them their
    //    bioguide id (and politician) now that the LIS index knows them, so the
    //    publish gate stops holding every roll call those senators voted on.
    if (!overBudget() && deps.repo.unresolvedLisIds && deps.repo.resolveLisMembers && chambers.includes("senate")) {
      const ids = await deps.repo.unresolvedLisIds();
      if (ids.length) {
        if (!lis) lis = await ensureLisIndex(deps, state, now, log);
        const triples = ids.filter((id) => lis![id]).map((id) => [id, lis![id], deps.memberMap[lis![id]] || null] as [string, string, string | null]);
        if (triples.length) {
          const n = await deps.repo.resolveLisMembers(triples);
          report.membersRemapped += n;
          log(`vote-actions: LIS CATCH-UP — ${triples.length} senator id(s) resolved, ${n} row(s) filled`);
        }
      }
    }
    if (!overBudget() && deps.repo.unmappedBioguides && deps.repo.mapMembers) {
      const pairs = (await deps.repo.unmappedBioguides())
        .filter((b) => deps.memberMap[b]).map((b) => [b, deps.memberMap[b]] as [string, string]);
      if (pairs.length) {
        report.membersRemapped += await deps.repo.mapMembers(pairs);
        log(`vote-actions: ROSTER CATCH-UP — ${pairs.length} member(s) now mapped, ${report.membersRemapped} row(s) filled`);
      }
    }

    // 8. Leftover page budget: rebuild the sitting Congress's oldest pages, whose
    //    status and history move while it sits. Never blocks moving on.
    if (deps.repo.billsForPages && deps.pageStore && pagesUsed() < maxPages && !overBudget()) {
      // Pages waiting on the President first, newest first (the likeliest to
      // have just moved); then pages with no status on file yet, newest first;
      // then the rest, oldest first.
      const rank = (e: PageEntry) => (PAGE_MOVING_STATUS.has(e.st || "-") ? 0 : e.st === undefined ? 1 : 2);
      const stale = (await deps.repo.billsForPages(current)).filter((b) => pageState(b) === "stale")
        .sort((a, b) => {
          const x = state.pages[a.billKey], y = state.pages[b.billKey];
          return rank(x) - rank(y) || (rank(x) < 2 ? y.at.localeCompare(x.at) : x.at.localeCompare(y.at));
        });
      for (const b of stale) {
        if (pagesUsed() >= maxPages || overBudget()) break;
        await generatePage(b, true);
      }
    }
  } catch (e: any) {
    if (e instanceof RateLimited) { report.rateLimited = true; log(`vote-actions: RATE LIMITED — ${e.message}; stopping this run`); }
    else report.errors.push(e?.message || String(e));
  }

  state.lastRun = { at: now.toISOString(), ms: clock() - started, ...report, tagCounts: undefined };
  return { report, state };
}

export function summaryLine(r: RunReport): string {
  const q = runQuality(r);
  const top = Object.entries(r.tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k}:${n}`).join(" ");
  const cg = (r.congresses || []).map((c) => `${c.congress}:${c.status}${c.pendingRolls ? `/${c.pendingRolls} rolls left` : ""}${c.pagesPending > 0 ? `/${c.pagesPending} pages left` : ""}`).join(" ");
  const nmRetry = (r.noMeasureRetried || r.noMeasureResolved)
    ? ` · no-measure retried ${r.noMeasureRetried || 0} resolved ${r.noMeasureResolved || 0}`
    : "";
  return `vote-actions: run — congress ${r.congress}${r.targetCongress !== r.congress ? ` → target ${r.targetCongress}` : ""}${cg ? ` [${cg}]` : ""} · candidates house ${r.candidates.house} senate ${r.candidates.senate} · processed ${r.processed} (done ${r.done}, retry ${r.incomplete}, parked ${r.parked}, unsupported ${r.unsupported}, no measure ${r.noMeasure})${nmRetry} · bills tagged ${r.billsTagged} untagged ${r.billsUntagged} · votes new ${r.votesInserted} revised ${r.votesRevised} · off-roster members ${r.membersUnmapped} · late summaries ${r.metaRefreshed} · retagged ${r.retagged} · pages new ${r.pagesGenerated || 0} refreshed ${r.pagesRefreshed || 0} failed ${r.pagesFailed || 0}${r.membersRemapped ? ` · remapped ${r.membersRemapped}` : ""} · rates no-politician ${pctText(q.noPolitician)} untagged-bills ${pctText(q.untaggedBills)} procedural ${pctText(q.procedural)} done ${pctText(q.done)}${r.rateLimited ? " · RATE LIMITED" : ""}${r.budgetHit ? " · budget reached" : ""}${r.houseConfigured ? "" : " · house skipped (no key)"}${top ? ` · tags ${top}` : ""}${r.errors.length ? ` · errors ${r.errors.length}` : ""}`;
}
