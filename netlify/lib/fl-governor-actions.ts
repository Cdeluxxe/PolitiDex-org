// ─────────────────────────────────────────────────────────────────────────────
// Florida governor — sign / veto action record (static, 0 migrations)
// ─────────────────────────────────────────────────────────────────────────────
// WHAT. db/fl-governor-actions.json is a hand-reviewed list of Florida bills
// that Governor Ron DeSantis signed or vetoed, each cited to its official
// flsenate.gov bill page, keyed by session (regular sessions by year; special
// sessions carry a letter such as 2025B, and the same bill number can exist in
// more than one session).
//
// HOW IT READS. Exactly like Utah Governor Cox's executive lane: each act is a
// `position` row with actionType `gov_signed` (supports: true) or `gov_vetoed`
// (supports: false). The client already labels those "Signed" and "Vetoed"
// (stance-helpers.js _ACT_CLASSES) and counts them in Word vs Action, so no
// frontend change is needed.
//
// WHERE IT GOES. Merged into the member's own /member/:id record next to any
// rows already on file, and counted into /member/:id/issue-keys. It runs after
// the California merge, which leaves California and Utah rows untouched.
//
// NO WEIGHTS. Each issue carries only issueKey, supportMeaning and rationale.
// ─────────────────────────────────────────────────────────────────────────────

import flData from "../../db/fl-governor-actions.json" with { type: "json" };

export type FlIssue = { issueKey: string; supportMeaning: "yea_supports" | "yea_opposes"; rationale: string };
export type FlAction = {
  politicianId: string;
  session: string;
  bill: string;
  action: "signed" | "vetoed";
  date: string;
  title: string;
  sourceUrl: string;
  issues: FlIssue[];
};
export type FlFile = { actions: FlAction[]; _refused?: { session: string; bill: string; why: string }[] };

export type FlFilters = {
  issue?: string | null;
  chamber?: string | null;
  actionType?: string | null;
  position?: string | null;
  result?: string | null;
  q?: string | null;
  from?: Date | null;
  to?: Date | null;
  hideProcedural?: boolean;
  sort?: string;
};

export const FL_SOURCE_LABEL = "The Florida Senate";
const SUPPORT = /^(yea_supports|yea_opposes)$/;
const KEY = /^[a-z][a-z0-9_]{1,47}$/;
const ISSUE_FIELDS = new Set(["issueKey", "supportMeaning", "rationale"]);
const BILL = /^(HB|SB)\d+[A-Z]?$/;
const SESSION = /^20\d{2}[A-Z]?$/;
const OFFICIAL = /^https:\/\/www\.flsenate\.gov\/Session\/Bill\/20\d{2}[A-Z]?\/\d+$/;

/** A row is usable only with an official session-keyed flsenate.gov source and issues that carry exactly a key, a direction and a rationale. */
export function flActionOk(a: FlAction | null | undefined): boolean {
  if (!a || typeof a !== "object") return false;
  if (!SESSION.test(String(a.session)) || !BILL.test(String(a.bill))) return false;
  if (a.action !== "signed" && a.action !== "vetoed") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(a.date))) return false;
  if (typeof a.title !== "string" || !a.title.trim()) return false;
  if (!OFFICIAL.test(String(a.sourceUrl)) || a.sourceUrl !== `https://www.flsenate.gov/Session/Bill/${a.session}/${flBillSeq(a.bill)}`) return false;
  const iss = Array.isArray(a.issues) ? a.issues : [];
  return (
    iss.length > 0 &&
    iss.every(
      (x) =>
        x &&
        Object.keys(x).every((k) => ISSUE_FIELDS.has(k)) &&
        KEY.test(String(x.issueKey)) &&
        SUPPORT.test(String(x.supportMeaning)) &&
        typeof x.rationale === "string" &&
        x.rationale.trim().length >= 20,
    )
  );
}

export const flBillSeq = (bill: string) => bill.replace(/^(HB|SB)(\d+)[A-Z]?$/, "$2");

// "SB168" -> "SB 168"; special-session "SB2B" -> "SB 2-B".
export const flBillNumber = (bill: string) => bill.replace(/^(HB|SB)(\d+)([A-Z]?)$/, (_m, c, n, l) => String(c) + " " + n + (l ? "-" + l : ""));

// Stable synthetic ids, far above any database measure id, one per (session, bill).
function syntheticId(session: string, bill: string): number {
  let h = 0;
  const s = "FL" + session + bill;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return 800_000_000 + (h % 90_000_000);
}

export function flRecordItem(a: FlAction) {
  const signed = a.action === "signed";
  const act = signed ? "gov_signed" : "gov_vetoed";
  return {
    kind: "position" as const,
    measureId: syntheticId(a.session, a.bill),
    measureType: "bill",
    number: flBillNumber(a.bill),
    title: a.title,
    chamber: a.bill.startsWith("SB") ? "florida senate" : "florida house",
    status: signed ? "enacted" : "vetoed",
    date: `${a.date}T12:00:00.000Z`,
    action: act,
    actionType: act,
    position: act,
    result: null,
    isParty: null,
    supports: signed,
    isProcedural: false,
    advanceInverted: false,
    isAmendment: false,
    parentMeasureId: null,
    rollcallId: null,
    congress: null,
    session: null,
    rollNumber: null,
    tally: null,
    measureIdent: {
      session: a.session,
      readFrom: signed ? "chaptered" : "vetoed",
      readFromUrl: a.sourceUrl,
      officialTitle: a.title,
      billUrl: a.sourceUrl,
    },
    issues: a.issues
      .map((x) => ({ issueKey: x.issueKey, supportMeaning: x.supportMeaning, rationale: x.rationale }))
      .sort((x, y) => x.issueKey.localeCompare(y.issueKey)),
    source: { url: a.sourceUrl, label: FL_SOURCE_LABEL },
  };
}

export type FlRecordItem = ReturnType<typeof flRecordItem>;

const FILE = flData as unknown as FlFile;

export function flActionsFor(politicianId: string, file: FlFile = FILE): FlAction[] {
  const seen = new Set<string>();
  const out: FlAction[] = [];
  for (const a of file && Array.isArray(file.actions) ? file.actions : []) {
    if (!a || a.politicianId !== politicianId || !flActionOk(a)) continue;
    const k = a.session + a.bill;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a);
  }
  return out;
}

/** Rows for this member that pass the same filters the database rows were read under. */
export function flItemsFor(politicianId: string, f: FlFilters = {}, file: FlFile = FILE): FlRecordItem[] {
  const acts = flActionsFor(politicianId, file);
  if (!acts.length) return [];
  // Same rule as database positions: actionType / position / result / procedural
  // filters are vote concepts, so when any is set, positions are left out.
  if (f.actionType || f.position || f.result || f.hideProcedural) return [];
  return acts
    .map(flRecordItem)
    .filter((it) => {
      if (f.chamber && String(it.chamber) !== String(f.chamber).toLowerCase()) return false;
      if (f.issue && !it.issues.some((x) => x.issueKey === f.issue)) return false;
      if (f.q) {
        const q = String(f.q).toLowerCase();
        if (!(`${it.title} ${it.number}`.toLowerCase().includes(q))) return false;
      }
      const t = it.date ? new Date(it.date).getTime() : NaN;
      if (f.from && !(t >= f.from.getTime())) return false;
      if (f.to && !(t <= f.to.getTime() + 86_399_999)) return false;
      return true;
    });
}

/** Add the governor's acts to an assembled, sorted, UNPAGED record list and re-sort it. */
export function flMergeItems<T extends { date?: string | null; number?: string | null }>(
  base: T[],
  politicianId: string,
  f: FlFilters = {},
  file: FlFile = FILE,
): (T | FlRecordItem)[] {
  const extra = flItemsFor(politicianId, f, file);
  if (!extra.length) return base;
  const all: (T | FlRecordItem)[] = [...base, ...extra];
  const sort = f.sort || "date";
  if (sort === "date_asc") all.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  else if (sort === "bill") all.sort((a, b) => String(a.number ?? "").localeCompare(String(b.number ?? ""), undefined, { numeric: true }));
  else all.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return all;
}

/** Per-issue act counts for /issue-keys: one act per (bill, key). */
export function flIssueActs(politicianId: string, file: FlFile = FILE): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of flActionsFor(politicianId, file)) {
    for (const k of new Set(a.issues.map((x) => x.issueKey))) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}
