// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — the bill behind a House roll call, from the Clerk's own XML
// ─────────────────────────────────────────────────────────────────────────────
// WHY THIS EXISTS. The Congress.gov house-vote feed attaches a roll call's bill
// (legislationType / legislationNumber) some time AFTER it lists the vote. The
// daily ingest reads a roll call once and its cursor never revisits it, so every
// vote that was read early was stored with number = NULL and, because
// normalizeCongressVote falls back to the vote question for a title, with the
// measure titled "On Passage". upsertMeasure keys a numberless measure on its
// title, so every "On Passage" roll call then shared ONE measure row.
//
// The House Clerk's roll-call XML (clerk.house.gov/evs/<year>/roll<NNN>.xml) is
// the document the roll call's own source URL names, is public, needs no key, and
// carries <legis-num> ("H R 5267") and <vote-desc> ("American Franchise Act") the
// moment the vote is posted. This module reads those two fields and nothing else:
// it never reads a member position, a total or a result, so it can only fill in
// WHICH BILL a vote was on.
//
// Pure: no database, no Blobs. The only I/O is the injected fetch.
import { canonicalMeasureNumber, measureTypeFor, originatingChamber, type RawVote } from "./vr-normalize.js";

export type ClerkRoll = {
  legisNum: string;          // raw "<legis-num>", e.g. "H R 5267", "QUORUM", ""
  question: string;          // raw "<vote-question>"
  desc: string;              // raw "<vote-desc>" — the bill's short title for a bill vote
  amendmentNum: string;      // raw "<amendment-num>"; "" unless an amendment vote
  congress: number | null;
};

const decode = (s: string) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&");
const tag = (xml: string, name: string): string => {
  const m = String(xml || "").match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]).replace(/\s+/g, " ").trim() : "";
};

export function parseClerkRollXml(xml: string): ClerkRoll | null {
  const x = String(xml || "");
  if (!/<rollcall-vote[\s>]/.test(x)) return null;
  const c = Number(tag(x, "congress"));
  return {
    legisNum: tag(x, "legis-num"),
    question: tag(x, "vote-question"),
    desc: tag(x, "vote-desc"),
    amendmentNum: tag(x, "amendment-num"),
    congress: Number.isFinite(c) && c > 0 ? c : null,
  };
}

const TYPE_CODES = new Set(["hr", "s", "hres", "sres", "hjres", "sjres", "hconres", "sconres"]);
const CG_SLUG: Record<string, string> = {
  hr: "house-bill", s: "senate-bill", hres: "house-resolution", sres: "senate-resolution",
  hjres: "house-joint-resolution", sjres: "senate-joint-resolution",
  hconres: "house-concurrent-resolution", sconres: "senate-concurrent-resolution",
};
const ordinal = (n: number) => {
  const r100 = n % 100, r10 = n % 10;
  return `${n}${r100 >= 11 && r100 <= 13 ? "th" : r10 === 1 ? "st" : r10 === 2 ? "nd" : r10 === 3 ? "rd" : "th"}`;
};

// "H R 5267" → { code: "hr", num: "5267", number: "H.R. 5267" }. Null for anything
// that is not a bill or resolution citation — "QUORUM", "JOURNAL", "" and the like
// have no bill, and are left exactly as the feed gave them.
export function clerkLegisCitation(legisNum: string): { code: string; num: string; number: string } | null {
  const m = String(legisNum || "").toLowerCase().replace(/[.\s]/g, "").match(/^([a-z]+)(\d+)$/);
  if (!m || !TYPE_CODES.has(m[1])) return null;
  const number = canonicalMeasureNumber(`${m[1]}${m[2]}`);
  return number ? { code: m[1], num: String(Number(m[2])), number } : null;
}

export const clerkRollUrl = (year: number, roll: number) =>
  `https://clerk.house.gov/evs/${year}/roll${String(roll).padStart(3, "0")}.xml`;

// Does this vote still lack its bill? (No number, i.e. the feed had not attached one.)
export const lacksBill = (v: RawVote | null | undefined): boolean =>
  !!v && v.chamber === "house" && !v.measure?.number && v.measure?.measureType !== "amendment" &&
  v.measure?.measureType !== "nomination";

// The vote with its bill filled in from the Clerk's record. Returns the SAME object
// untouched when the XML names no bill, names an amendment (an amendment number in
// the clerk file is not the congress-wide H.Amdt. number, so it is never guessed at),
// or does not agree with what we already hold (a different question).
// The vote QUESTION, result, totals and member positions are never altered.
export function applyClerkLegis(v: RawVote, clerk: ClerkRoll | null): RawVote {
  if (!clerk || !lacksBill(v)) return v;
  if (clerk.amendmentNum) return v;
  const cite = clerkLegisCitation(clerk.legisNum);
  if (!cite) return v;
  if (v.question && clerk.question && v.question.trim().toLowerCase() !== clerk.question.trim().toLowerCase()) return v;
  const congress = clerk.congress || v.congress;
  if (congress !== v.congress) return v;
  const title = clerk.desc || cite.number;
  return {
    ...v,
    measure: {
      ...v.measure,
      measureType: measureTypeFor(cite.code),
      number: cite.number,
      title,
      // The Clerk's description is a label, not the bill's official title. A better
      // title already stored on this measure must survive it (see measureUpdatePatch).
      titleFromClerk: true,
      congress,
      chamber: originatingChamber(cite.code, v.chamber),
      sourceUrl: `https://www.congress.gov/bill/${ordinal(congress)}-congress/${CG_SLUG[cite.code]}/${cite.num}`,
      sourceLabel: "Congress.gov",
    },
  };
}

export async function fetchClerkRoll(
  fetchImpl: typeof fetch, year: number, roll: number
): Promise<ClerkRoll | null> {
  try {
    const res = await fetchImpl(clerkRollUrl(year, roll), { headers: { accept: "application/xml,text/xml" } });
    if (!res.ok) return null;
    return parseClerkRollXml(await res.text());
  } catch {
    return null;
  }
}

// Fill in the bill for a House vote that has none. Never throws; a roll call the
// Clerk has not posted, or a fetch that fails, leaves the vote as it was.
export async function enrichHouseVoteFromClerk(
  v: RawVote, fetchImpl: typeof fetch, yearOf: (v: RawVote) => number
): Promise<RawVote> {
  if (!lacksBill(v)) return v;
  return applyClerkLegis(v, await fetchClerkRoll(fetchImpl, yearOf(v), v.rollNumber));
}

// House session N of congress C sits in calendar year 1789 + 2(C-1) + (N-1).
export const clerkYearOf = (v: { congress: number; session: number }) =>
  1789 + 2 * (v.congress - 1) + (v.session - 1);
