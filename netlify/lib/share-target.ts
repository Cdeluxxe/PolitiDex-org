// ─────────────────────────────────────────────────────────────────────────────
// share-target — what a shared PolitiDex URL is actually about
// ─────────────────────────────────────────────────────────────────────────────
// One place decides what a link MEANS, so the HEAD a scraper reads and the card
// image it renders can never disagree with each other. Both share-preview.ts (the
// meta rewriter) and share-og.ts (the card renderer) import this module and ask it
// the same two questions: what is this URL pointing at, and what do we truthfully
// know about it?
//
// The two halves are deliberately separate:
//
//   parseTarget(url)      — string work. Which surface is this, and with what ids?
//                           No network, no judgment. The ONE table it reads is the
//                           person-alias map, so /p/mike_lee and /p/lee arrive here
//                           as the same target rather than as two records — the
//                           same resolution person-file.js performs in the browser.
//   resolveTarget(t, …)   — turn those ids into real words. Reads the generated
//                           share index (db/share-index.json) for anything that
//                           lives in the client bundle, and the Voting Record API
//                           for anything that lives in the database.
//
// HONESTY RULES, which are the whole reason this file is small:
//
//   • A preview carries FACTS, never CONCLUSIONS. A stated position and a recorded
//     vote are immutable and sourced, so both may travel. The verdict computed
//     from them is a revisable interpretation, so it never does — no score, no
//     verdict stamp, no kept/broken tally. A cached judgment that has since been
//     corrected is precisely the thing that must not end up as a PNG in someone's
//     feed; a cached quote and a cached roll call cannot go stale that way.
//     The card shows both halves and lets the reader do the arithmetic.
//   • An Issue Spotlight is a sourced explainer about a subject, not a finding
//     about a person. It gets its own eyebrow, its own accent and its own footer
//     line, and it never borrows the Official Record's vocabulary.
//   • If we cannot resolve a link, we say so (or fall back to the site card).
//     We never invent a plausible title, quote, date or measure.
import shareIndex from "../../db/share-index.json" with { type: "json" };
import shareStances from "../../db/share-stances.json" with { type: "json" };
import billDocsFile from "../../db/bill-docs.json" with { type: "json" };
import { liveKeysFor, mergeDocIssues, type LiveBillIssues } from "./bill-live-issues.ts";
import { pipelineKeys, pipelineFill, type PipelineKeys } from "./pipeline-positions.ts";
import { provisionsForPage, type PagedProvisions } from "./bill-provisions-core.ts";
import { lobbyingForPage } from "./lda-bill-core.mjs";
import { isBillTextUrl } from "./bill-section-link.mjs";
import { familyToken } from "./issue-color-tokens.ts";
import { livePerson } from "./live-roster-preview.ts";

// ── The generated index (see scripts/gen-share-index.mjs) ────────────────────
type PersonRec = { n: string; o?: string; s?: string; p?: string };
type SpotlightRec = { t: string; d?: string; pl?: string; u?: string };
type CoreRec = { l: string; b?: string };
// One line of a person's formal record, as the profile brief already prints it:
// p = pattern label ("Strongly opposes" / "Mostly supports" / "Split"), i = issue
// label including its chip emoji, c = the two side counts in the engine's own
// phrase, present only where the brief prints a tally. Nothing computed, nothing
// aggregated: no percentage, no total, no Word-vs-Action figure. See
// scripts/gen-crawl-record.mjs for where the words come from and why they are
// baked at build time instead of fetched.
export type RecordLine = { p: string; i: string; c?: string };
type ShareIndex = {
  people: Record<string, PersonRec>;
  // An arriving person id → the ONE roster id it means. Generated from the app's
  // own tables in the app's own precedence (see gen-share-index.mjs), so the edge
  // resolves /p/mike_lee the way person-file.js does instead of treating it as an
  // id nobody carries. Never a fact about a person — only which id is which.
  personAliases: Record<string, string>;
  spotlights: Record<string, SpotlightRec>;
  cores: Record<string, CoreRec>;
  issues: Record<string, string>;
  // Canonical roster id → up to 6 formal-record lines. Keyed canonically, so
  // /p/mike_lee and /p/lee read the SAME entry and cannot print different
  // records. A person with no readable pattern is absent from this table rather
  // than present-and-empty, because the crawl block's rule is that a thin
  // unpublished file prints no record section at all.
  personRecord?: Record<string, RecordLine[]>;
  judicialPeople?: Record<string, PersonRec>;
};
const INDEX = shareIndex as unknown as ShareIndex;
const PERSON_ALIASES: Record<string, string> = INDEX.personAliases || {};
const PERSON_RECORD: Record<string, RecordLine[]> = INDEX.personRecord || {};

// ── canonicalPersonId ────────────────────────────────────────────────────────
// The roster id an arriving person address MEANS. `mike_lee` is the display-name
// spelling of the senator the roster files under `lee`; `scott_chew` is the
// display-name spelling of the Utah representative the roster files under
// `chew_h68`, and PDX_PROFILE_ALIAS already asserts it is not a second
// officeholder. person-file.js has resolved both for a while, so the addresses
// open the right file in a browser — but the EDGE could not, so /p/mike_lee kept
// the homepage's <title> and, worse, the homepage's canonical. That is a second
// address for a person who already has one, telling a crawler to index neither.
//
// One static-table read, no network, no guessing: an id with no entry comes back
// unchanged (so an unknown pid stays unknown and mints nobody), and a hop is only
// taken when its target is a person the index actually holds.
export function canonicalPersonId(id: string): string {
  if (!id) return "";
  const hop = PERSON_ALIASES[id];
  if (hop && hop !== id && INDEX.people[hop]) return hop;
  return id;
}

// ── The bill documents (see scripts/gen-bill-docs.mjs) ───────────────────────
// "<sitting>|<number>" → what the /b/ document's BODY says: sitting, number,
// chamber, the stored title, and the issues the measure is mapped to — each with
// the effect line stored for that pair, where one is. The same set
// the sitemap lists bills from, so an advertised address is always one of these.
type BillDocRec = {
  s: string; n: string; c?: string; t?: string; m?: { i: string; k?: string; l?: string; d?: string; b?: number ; u?: string; r?: string }[];
  // From the official record (db/bill-record.json via gen-bill-docs.mjs).
  st?: string; sl?: string; o?: { c?: string; d?: string };
  sb?: { n: string; s?: string; note?: string };
  sp?: { s?: string[]; f?: string[]; c?: string[] }; su?: { s?: number; f?: number; c?: number };
  h?: { d: string; a: string; x: string; u?: string; vl?: string }[]; rs?: string;
  // Versioned bill text: the current official text { v: version, l: label, u: url } (gen-bill-docs.mjs).
  ct?: { v?: string; l?: string; u?: string };
  // The newest text version the record lists (a mandate bill's page links it).
  tx?: { v?: string; d?: string };
  // An omnibus bill broken into its divisions (or titles): each with the issues its own headings name.
  dv?: { d?: string; h?: string; m?: { i?: string; k?: string }[] }[];
  // Official CRS summary when one is on file (gen-bill-docs.mjs, mandate bills).
  crs?: { b: string; x?: string; d?: string; a?: string };
  // A bill file published from its ground-truth ledger (db/bill-standard/).
  ld?: LedgerRec;
};
type LedgerRec = {
  rows?: { k?: string; i?: string; d?: string; r?: string[]; qr?: string; q?: string; w?: string; u?: string }[];
  cn?: string; eq?: string; a?: string[]; f?: string;
  // True when the Voting Record also holds the measure (gen-bill-docs.mjs).
  vr?: boolean;
  // provisions[].plain from the ledger, keyed by issue, in ledger order.
  pv?: Record<string, string[]>;
};
const BILL_DOCS: Record<string, BillDocRec> =
  (billDocsFile as unknown as { docs: Record<string, BillDocRec> }).docs || {};

// What a bill document prints. `held` says where the identity came from: "doc"
// is the build-time snapshot (and the only source of issues and effect lines);
// "live" is a measure the archive holds that arrived after the snapshot — the
// live ingest adds rows no migration carries — and it prints identity only.
// `line` is "" for an issue with no stored line: the issue is still listed, and
// nothing is written under it.
export type BillDoc = {
  sitting: string;
  number: string;
  chamber: string;
  title: string;
  sittingText: string;
  // `key` is the issue's own key, carried so the page can link each issue to
  // /i/<key>; "" where the snapshot holds none.
  //   d            the curated side, "s" (a Yea supports the topic) or "o" (a Yea
  //                opposes it), only where the snapshot stores one; b: both sides
  //                of that topic on this bill. Read only by the timeline colours.
  issues: { issue: string; key: string; line: string; d?: "s" | "o"; b?: boolean; url?: string; ref?: string }[];
  // THE OFFICIAL RECORD. Empty on a "live" document (a measure newer than the
  // snapshot): the page then prints identity only, and no status, sponsor or
  // history is guessed for it.
  //   status       the key ("failed", "enacted", …) and the label printed FIRST
  //   origin       chamber of origin and the date introduced
  //   sponsors     roster-linked people only, each with the roster's own name;
  //                `others` counts the rest the record lists, by role
  //   history      the key actions, oldest first, in the record's own words
  //   recordUrl    the official page all of the above was read from
  status: { key: string; label: string } | null;
  supersededBy?: { number: string; sitting: string; note?: string } | null;
  supersedes?: { number: string; sitting: string; note?: string }[];
  origin: { chamber: string; date: string } | null;
  sponsors: { role: "sponsor" | "floor_sponsor" | "cosponsor"; pid: string; name: string }[];
  others: { sponsor: number; floor_sponsor: number; cosponsor: number };
  //   textUrl/textLabel  the official text of the version tied to this action
  //                (versioned bill text: e.g. the introduced text on the Introduced row).
  history: { date: string; stage: string; text: string; textUrl?: string; textLabel?: string }[];
  recordUrl: string;
  //   text         the bill text on Congress.gov — the record page's /text — with
  //                the newest version's own label and date; only where the
  //                snapshot stores one (the bills on the People's Mandate cards).
  //                A link, never the words of the bill.
  text?: { url: string; label: string; date: string } | null;
  //   currentText  the current official text of a bill read in more than one
  //                version (versioned bill text, static doc.ct). A link, never the words.
  currentText?: { url: string; label: string } | null;
  //   packed       an omnibus bill's parts — "Division B", its heading, and the
  //                issues its own headings name (gen-bill-docs.mjs `dv`). A list of
  //                topics by part; no score, no direction. Absent on every other bill.
  packed?: { part: string; heading: string; issues: { issue: string; key: string }[] }[];
  // THE LEDGER'S MAPPING TABLE, only on a bill file published from a ledger
  // (scripts/gen-bill-docs.mjs ledgerDocs): every row in ledger order, each
  // with its key, label, direction, sections, quote and rationale; the
  // completeness note for the mapping, the equality statement and the short
  // names. Null everywhere else. No weight, no primary label, no rank.
  ledger: {
    rows: { key: string; issue: string; direction: "yea_supports" | "yea_opposes"; refs: string[]; quoteRef: string; quote: string; rationale: string; url: string }[];
    completenessNote: string;
    equality: string;
    shortNames: string[];
    // The Voting Record holds this measure too, so the bill panel has a live
    // record to open. False on a file published from its ledger alone.
    inRecord: boolean;
    // The ledger's provisions[].plain, keyed by issue, in the ledger's order.
    // The one-line topic summary is taken from these first (bill-topic-line.ts).
    plains: Record<string, string[]>;
  } | null;
  // Official CRS summary, when db/crs-bill-summaries.json holds one for this
  // bill. The blurb is the official wording, HTML stripped, not rewritten.
  // Null when we have none — the page then keeps printing the title only.
  crs: { blurb: string; more?: string; label: string; url: string } | null;
  // "WHAT THIS BILL DOES" — only on a GENERATED page (Blobs "bill-provisions",
  // netlify/lib/bill-provisions-core.ts): the bill's main provisions in plain
  // language, each beside the exact source wording it was rewritten from, and
  // the source itself. Null on every hand-built (snapshot) page.
  provisions: PagedProvisions | null;
  // "LOBBYING REPORTS THAT NAME THIS BILL" — any federal page with a record in
  // Blobs "bill-lobbying" (netlify/lib/lda-bill-core.mjs buildRecord): clients,
  // firms, quarters, amounts as filed, lobbyists listed on the issue entries
  // that cite the bill. Absent / null when the store holds no record for this
  // address, and the page then prints no section at all.
  lobbying?: BillLobbying | null;
  held: "doc" | "live";
};

export type BillLobbying = {
  v: string; key: string; s: string; n: string; asOf: string; source: string;
  years: number[]; reports: number; clients: number; withPast: number; quarters: string[]; partial: boolean;
  search: string; moreRows: number;
  rows: {
    client: string; firm: string; reports: number; latest: string;
    filings: { q: string; url: string; amount: number | null; kind: string }[];
    lobbyists: { name: string; cp: string }[]; moreLobbyists: number;
    quotes: { t: string; q: string; url: string }[];
  }[];
};

const PID_RE = /^[a-z0-9_]{1,80}$/;

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function crsOf(r: BillDocRec): BillDoc["crs"] {
  const b = r.crs && typeof r.crs.b === "string" ? r.crs.b.trim() : "";
  if (!b) return null;
  const bits = ["CRS summary"];
  if (r.crs && r.crs.d) bits.push(String(r.crs.d));
  const iso = r.crs && r.crs.a ? String(r.crs.a) : "";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (m) bits.push(`${MONTHS_SHORT[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`);
  const more = r.crs && typeof r.crs.x === "string" && r.crs.x.trim() ? r.crs.x.trim() : "";
  const url = typeof r.rs === "string" && /^https:\/\/www\.congress\.gov\//.test(r.rs) ? r.rs : "";
  return { blurb: b, ...(more ? { more } : {}), label: bits.join(" · "), url };
}

function textOf(r: BillDocRec): BillDoc["text"] {
  const rs = typeof r.rs === "string" && /^https:\/\/www\.congress\.gov\/bill\/\d+th-congress\/[a-z-]+\/\d+$/.test(r.rs) ? r.rs : "";
  const v = r.tx && typeof r.tx.v === "string" ? r.tx.v.trim() : "";
  const d = r.tx && typeof r.tx.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.tx.d) ? r.tx.d : "";
  return rs && v && d ? { url: `${rs}/text`, label: v, date: d } : null;
}
// Official full-text HTML only (GovInfo bill text, Congress.gov text, Utah Legislature).
function officialTextUrlOk(u: unknown): boolean {
  return typeof u === "string" && isBillTextUrl(u) && !u.includes("#");
}
function packedOf(r: BillDocRec): BillDoc["packed"] {
  if (!Array.isArray(r.dv)) return [];
  return r.dv.filter((u) => u && typeof u.d === "string" && u.d).slice(0, 40).map((u) => ({
    part: u.d as string,
    heading: typeof u.h === "string" ? u.h : "",
    issues: (u.m || []).filter((x) => x && x.i && typeof x.k === "string" && /^[A-Za-z0-9_]+$/.test(x.k)).map((x) => ({ issue: x.i as string, key: x.k as string })),
  }));
}
function sponsorsOf(r: BillDocRec): BillDoc["sponsors"] {
  const out: BillDoc["sponsors"] = [];
  const roles: [keyof NonNullable<BillDocRec["sp"]>, BillDoc["sponsors"][number]["role"]][] =
    [["s", "sponsor"], ["f", "floor_sponsor"], ["c", "cosponsor"]];
  for (const [k, role] of roles) {
    for (const pid of (r.sp && r.sp[k]) || []) {
      // A roster id the share index does not hold is not printed: no name is
      // ever made up for an id, and no link points at a file that is not there.
      const who = INDEX.people[pid];
      if (PID_RE.test(pid) && who && who.n) out.push({ role, pid, name: who.n });
    }
  }
  return out;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
function ledgerOf(ld: LedgerRec | undefined): BillDoc["ledger"] {
  if (!ld || !Array.isArray(ld.rows) || !ld.rows.length) return null;
  const rows = ld.rows
    .filter((x) => x && typeof x.k === "string" && /^[A-Za-z0-9_]+$/.test(x.k) && (x.d === "yea_supports" || x.d === "yea_opposes"))
    .map((x) => ({
      key: x.k as string,
      issue: str(x.i),
      direction: x.d as "yea_supports" | "yea_opposes",
      refs: (Array.isArray(x.r) ? x.r : []).filter((y) => typeof y === "string"),
      quoteRef: str(x.qr),
      quote: str(x.q),
      rationale: str(x.w),
      url: /^https:\/\//.test(str(x.u)) ? str(x.u) : "",
    }));
  if (!rows.length) return null;
  return {
    rows,
    completenessNote: str(ld.cn),
    equality: str(ld.eq),
    shortNames: (Array.isArray(ld.a) ? ld.a : []).filter((y) => typeof y === "string" && y),
    inRecord: ld.vr === true,
    plains: plainsOf(ld.pv),
  };
}
// Ledger provision plains, keyed by issue. Only real keys and non-empty strings;
// the ledger's order is kept. Display only.
function plainsOf(pv: LedgerRec["pv"]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!pv || typeof pv !== "object") return out;
  for (const k of Object.keys(pv)) {
    if (!/^[A-Za-z0-9_]+$/.test(k) || !Array.isArray(pv[k])) continue;
    const lines = pv[k].filter((x) => typeof x === "string" && x.trim());
    if (lines.length) out[k] = lines;
  }
  return out;
}

function billDocOf(r: BillDocRec): BillDoc {
  const congress = /^\d+$/.test(r.s) ? r.s : "";
  return {
    sitting: r.s,
    number: r.n,
    chamber: r.c || "",
    title: r.t || "",
    sittingText: sittingText(congress ? { congress } : { session: r.s }),
    issues: (r.m || []).filter((x) => x && x.i).map((x) => ({
      issue: x.i,
      key: typeof x.k === "string" && /^[A-Za-z0-9_]+$/.test(x.k) ? x.k : "",
      line: x.l || "",
      ...(x.d === "s" || x.d === "o" ? { d: x.d as "s" | "o" } : {}),
      ...(x.b ? { b: true } : {}),
      ...(typeof x.u === "string" && /^https:\/\//i.test(x.u) ? { url: x.u } : {}),
      ...(typeof x.r === "string" && x.r.trim() ? { ref: x.r.trim() } : {}),
    })),
    status: r.st && r.sl ? { key: r.st, label: r.sl } : null,
    ...(r.sb && r.sb.n ? { supersededBy: { number: String(r.sb.n), sitting: String(r.sb.s || r.s || ""), ...(r.sb.note ? { note: String(r.sb.note) } : {}) } } : {}),
    ...(Array.isArray(r.ss) && r.ss.length ? { supersedes: r.ss.filter((x: { n?: string }) => x && x.n).map((x: { n: string; s?: string; note?: string }) => ({ number: String(x.n), sitting: String(x.s || r.s || ""), ...(x.note ? { note: String(x.note) } : {}) })) } : {}),
    origin: r.o && (r.o.c || r.o.d) ? { chamber: r.o.c || "", date: r.o.d || "" } : null,
    sponsors: sponsorsOf(r),
    others: { sponsor: (r.su && r.su.s) || 0, floor_sponsor: (r.su && r.su.f) || 0, cosponsor: (r.su && r.su.c) || 0 },
    history: (r.h || []).filter((x) => x && x.a).map((x) => ({ date: x.d || "", stage: x.a, text: x.x || "", ...(officialTextUrlOk(x.u) ? { textUrl: x.u, textLabel: x.vl || "" } : {}) })),
    currentText: r.ct && officialTextUrlOk(r.ct.u) ? { url: r.ct.u as string, label: r.ct.l || "" } : null,
    recordUrl: typeof r.rs === "string" && /^https:\/\/(www\.congress\.gov|le\.utah\.gov)\//.test(r.rs) ? r.rs : "",
    text: textOf(r),
    packed: packedOf(r),
    ledger: ledgerOf(r.ld),
    crs: crsOf(r),
    provisions: null,
    held: "doc",
  };
}

// The snapshot lookup. A sitting is matched as itself (congress digits, or a
// session code in any case); an address with NO sitting resolves only when the
// number names exactly one document across the whole archive — the same rule
// getMeasureRef() applies — because picking one of several would be a guess.
export function billDocFor(sitting: string, number: string): BillDoc | null {
  const n = String(number || "").replace(/\s+/g, " ").trim();
  if (!n) return null;
  const s = String(sitting || "").trim();
  if (s) {
    const hit = BILL_DOCS[`${s}|${n}`] || BILL_DOCS[`${s.toUpperCase()}|${n}`];
    return hit ? billDocOf(hit) : null;
  }
  const hits = Object.values(BILL_DOCS).filter((r) => r.n === n);
  return hits.length === 1 ? billDocOf(hits[0]) : null;
}

// ── Generated bill pages (Blobs "bill-pages") ────────────────────────────────
// The vote-actions job (netlify/lib/vote-actions-pages.ts) writes one record per
// federal bill it tags and stores votes for, keyed "us/<congress>/<number>", in
// the same shape as a db/bill-docs.json entry — so a bill newer than (or older
// than) the snapshot prints the same blocks through the same template. Issue keys
// arrive bare and are labelled here from the share index, exactly as the live
// mapping overlay labels them; a key with no label is not printed.
// The store is read through an injected reader (the edge functions set it), so
// this module stays free of any Blobs import and every failure is soft: no
// reader, a timeout or a bad record all fall through to the database lookup.
export type GeneratedBillPageReader = (key: string) => Promise<any | null>;
let _pageReader: GeneratedBillPageReader | null = null;
export function setGeneratedBillPageReader(r: GeneratedBillPageReader | null): void { _pageReader = r; }
export const GENERATED_PAGE_TIMEOUT_MS = 1500;
// The provisions record for a generated page (Blobs "bill-provisions", same
// key), read beside the page record. Soft like the page read: no reader, a
// timeout or a bad record just means the page prints without the section.
let _provisionsReader: GeneratedBillPageReader | null = null;
export function setBillProvisionsReader(r: GeneratedBillPageReader | null): void { _provisionsReader = r; }
// The lobbying record for any federal page (Blobs "bill-lobbying", same key),
// read after the document is found. Soft: no reader, a timeout, a bad record or
// a record for another address all mean the page prints without the section.
let _lobbyingReader: GeneratedBillPageReader | null = null;
export function setBillLobbyingReader(r: GeneratedBillPageReader | null): void { _lobbyingReader = r; }
export const LOBBYING_READ_TIMEOUT_MS = 1000;
export async function billLobbyingFor(sitting: string, number: string): Promise<BillLobbying | null> {
  const s = String(sitting || "").trim();
  const n = String(number || "").replace(/\s+/g, " ").trim();
  if (!_lobbyingReader || !/^\d{1,3}$/.test(s) || !n) return null;
  const key = `us/${s}/${encodeURIComponent(n)}`;
  try {
    const rec = await Promise.race([
      Promise.resolve().then(() => _lobbyingReader!(key)).catch(() => null),
      new Promise((resolve) => setTimeout(() => resolve(null), LOBBYING_READ_TIMEOUT_MS)),
    ]);
    return lobbyingForPage(rec, s, n) as BillLobbying | null;
  } catch { return null; }
}

export async function generatedBillDoc(sitting: string, number: string): Promise<BillDoc | null> {
  const s = String(sitting || "").trim();
  const n = String(number || "").replace(/\s+/g, " ").trim();
  if (!_pageReader || !/^\d{1,3}$/.test(s) || !n) return null;
  const key = `us/${s}/${encodeURIComponent(n)}`;
  const timed = (p: Promise<any>) => Promise.race([
    p.catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), GENERATED_PAGE_TIMEOUT_MS)),
  ]);
  let rec: any = null;
  let prov: any = null;
  try {
    [rec, prov] = await Promise.all([
      timed(Promise.resolve().then(() => _pageReader!(key))),
      _provisionsReader ? timed(Promise.resolve().then(() => _provisionsReader!(key))) : Promise.resolve(null),
    ]);
  } catch { return null; }
  const d = rec && rec.doc;
  if (!d || String(d.s) !== s || String(d.n) !== n) return null;
  const m = (Array.isArray(d.m) ? d.m : [])
    .map((x: any) => (x && typeof x.k === "string" && /^[A-Za-z0-9_]+$/.test(x.k)
      // The effect line the job stored (a sentence of the bill's own official
      // text, held to the hand-built line rule there); re-checked for length here.
      ? { i: stripEmoji(INDEX.issues[x.k] || ""), k: x.k, ...(typeof x.l === "string" && x.l.trim() && x.l.length <= 140 ? { l: x.l.trim() } : {}) }
      : null))
    .filter((x: any) => x && x.i)
    .sort((p: any, q: any) => p.i.localeCompare(q.i));
  return { ...billDocOf({ ...d, s, n, m }), provisions: provisionsForPage(prov, s, n) };
}

// The address a bill document lives at — /b/<sitting>/<number>, both segments
// percent-encoded, the same form canonicalPath() and share-links.js write.
export function billDocPath(d: { sitting: string; number: string }): string {
  const e = encodeURIComponent;
  return d.sitting ? `/b/${e(d.sitting)}/${e(d.number)}` : `/b/${e(d.number)}`;
}

// Bills on file for each issue key, from the same snapshot the bill pages print
// (db/bill-docs.json). Used by a bill page's "All bills that touch this topic"
// list and its counts. Newer sittings first; no score, no direction.
export type IssueBillHit = { sitting: string; number: string; title: string };

// How many bills a Yea supports / opposes on each issue, from the same snapshot:
// `d` on an issue entry is only ever the Voting Record's curated support_meaning
// (gen-bill-docs.mjs), and is never set on an issue with no side to give.
let _issueSides: Record<string, { sup: number; opp: number; neu: number }> = {};
let _issueBills: Record<string, IssueBillHit[]> | null = null;
function issueBillsIndex(): Record<string, IssueBillHit[]> {
  if (_issueBills) return _issueBills;
  const out: Record<string, IssueBillHit[]> = {};
  const sides: Record<string, { sup: number; opp: number; neu: number }> = {};
  for (const r of Object.values(BILL_DOCS)) {
    if (!r || !r.s || !r.n) continue;
    const hit: IssueBillHit = { sitting: r.s, number: r.n, title: r.t || "" };
    const seen = new Set<string>();
    for (const x of r.m || []) {
      const k = x && typeof x.k === "string" ? x.k : "";
      if (!k || !/^[A-Za-z0-9_]+$/.test(k) || seen.has(k)) continue;
      seen.add(k);
      (out[k] || (out[k] = [])).push(hit);
      // Neutral is every bill on the key whose curated reading is neither
      // supports nor opposes (unrated, or mapped both ways), the same bills the
      // issue file groups under Neutral.
      {
        const c = sides[k] || (sides[k] = { sup: 0, opp: 0, neu: 0 });
        if (x.d === "s") c.sup++; else if (x.d === "o") c.opp++; else c.neu++;
      }
    }
  }
  for (const k of Object.keys(out)) {
    out[k].sort((a, b) => b.sitting.localeCompare(a.sitting) || a.number.localeCompare(b.number));
  }
  _issueBills = out;
  _issueSides = sides;
  return out;
}

export function billsTouchingIssue(key: string): IssueBillHit[] {
  return (issueBillsIndex()[String(key || "")] || []).slice();
}

// One row per issue this bill is stored on, in the document's own order: the
// issue's label and key, how many bill pages share that key (this bill counted),
// and up to `othersLimit` other titles to preview. A live-only key that is not
// in the snapshot still counts this bill once.
export function topicBillsForDoc(
  d: BillDoc,
  othersLimit = 3,
): { issue: string; key: string; count: number; others: IssueBillHit[]; sup: number; opp: number; neu: number }[] {
  const rows: { issue: string; key: string; count: number; others: IssueBillHit[]; sup: number; opp: number; neu: number }[] = [];
  const seen = new Set<string>();
  for (const x of d.issues || []) {
    if (!x || !x.key || !/^[A-Za-z0-9_]+$/.test(x.key) || seen.has(x.key)) continue;
    seen.add(x.key);
    const all = issueBillsIndex()[x.key] || [];
    const same = (h: IssueBillHit) => h.sitting === d.sitting && h.number === d.number;
    const on = all.some(same);
    const sd = _issueSides[x.key] || { sup: 0, opp: 0, neu: 0 };
    rows.push({
      issue: x.issue,
      key: x.key,
      count: all.length + (on ? 0 : 1),
      others: all.filter((h) => !same(h)).slice(0, Math.max(0, othersLimit)),
      sup: sd.sup,
      opp: sd.opp,
      // A live-only bill missing from the snapshot is counted in `count` and has
      // no curated reading, so it is Neutral.
      neu: sd.neu + (on ? 0 : 1),
    });
  }
  return rows;
}


// The SAID half, keyed "<rosterId>|<issueKey>" (see scripts/gen-share-index.mjs).
// t=position text, w=support/oppose/mixed, h=topic headline, s=source label.
// There is deliberately no date field: the stance data has none.
type SaidRec = { t: string; w?: string; h?: string; s?: string; q?: string; p?: string };
const SAID = (shareStances as unknown as { stances: Record<string, SaidRec> }).stances || {};

// ── Positions on file: the count the person file prints ──────────────────────
// The page says "N positions": the curated cards plus one pipeline card (promoted
// from Evidence Locker items, served by /api/stated-positions) per issue key the
// curated list does not carry. The curated half is baked by gen-share-index.mjs
// (positions: n, k, a); the pipeline half is the live key list, read through
// pipeline-positions.ts with a short timeout. If the live read fails the count is
// the curated half alone — never a guess.
type PositionsRec = { n?: number; k?: string[]; a?: string[] };
const POSITIONS: Record<string, PositionsRec> =
  (shareStances as unknown as { positions?: Record<string, PositionsRec> }).positions || {};
function nameSlug(s: string): string {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}
export function positionsOnFile(pid: string, name: string, keys: PipelineKeys | null): number {
  const rec = POSITIONS[pid] || {};
  const curated = Number(rec.n) > 0 ? Number(rec.n) : 0;
  const ids = [pid, ...(rec.a || []), ...(pid === "stephen_miller_ut" ? [] : [nameSlug(name)])];
  return curated + pipelineFill(keys, ids, rec.k || []).length;
}
// "12 documented positions on file" — the page's own noun, or "" for none.
export function positionsPhrase(n: number): string {
  return n > 0 ? `${n} documented position${n === 1 ? "" : "s"} on file` : "";
}

export type TargetKind =
  | "profile"
  | "spotlight"
  | "rank"
  | "bill"
  | "receipt"
  | "record"
  | "vote"
  | "topic";

export type Target =
  | { kind: "profile"; id: string }
  | { kind: "spotlight"; slug: string }
  | { kind: "rank"; core: string; focus: string }
  // `congress` carries the SITTING as it appears in the address: a congress number
  // for a federal measure, a state session code ("2024GS") for a state one, or ""
  // when the number was cited on its own. The field keeps its name because it is
  // the wire name on ?bill=, #bill/ and the og query, and renaming it would break
  // links already in the wild.
  | { kind: "bill"; congress: string; number: string }
  | { kind: "receipt"; pid: string; issue: string }
  | { kind: "record"; pid: string; issue: string }
  | { kind: "vote"; congress: string; chamber: string; roll: string }
  | { kind: "topic"; key: string };

// The two immutable halves of a Word-vs-Action comparison. Present only when both
// (or at least one) could actually be resolved — never padded out with a guess.
export type Said = {
  // "Supports" / "Opposes" / "Mixed on" — the app's own stance word, not a reading
  // of the prose. Empty when the stance carries no direction.
  word: string;
  text: string;
  topic: string;
  source: string;
  strength?: string;
  changedStances?: number;
};
export type Did = {
  // "Voted Yea" / "Voted Nay" / "Co-sponsored" — read off the record, never derived.
  action: string;
  measure: string;
  title: string;
  // ISO yyyy-mm-dd. Unlike the said side, the record half genuinely carries a date.
  date: string;
  detail: string;
};
export type Comparison = { said?: Said; did?: Did };

// What a resolved link is allowed to say about itself.
export type Resolved = {
  kind: TargetKind;
  judicial?: boolean;
  // Card + <title> chrome.
  eyebrow: string;
  accent: string;
  title: string;
  subtitle: string;
  // The one-line <meta description> / og:description.
  description: string;
  // A small print line on the card, used to keep each surface honest about what
  // it is (and, for Spotlights, about what it is NOT).
  footnote: string;
  // The in-app hash this URL should open, when the app needs telling.
  hash?: string;
  // Query string for /share-og (ids only — never free text, so the card endpoint
  // can never be used to put arbitrary words on PolitiDex letterhead).
  ogQuery: string;
  // Facts for the comparison layout. Absent on every other surface.
  comparison?: Comparison;
  // WHO this page is about, spelled out in fields rather than in a formatted
  // string. Present on a person file only.
  //
  // It exists because a <title> is not a document. /p/lee has carried its own
  // title, canonical and card for a while, and Google still read it as a
  // duplicate of "/" — because the BODY it was serving was the homepage shell,
  // byte for byte, for every one of 757 people. share-preview.ts uses these three
  // fields to write one short, unique, crawlable header into that body. They are
  // the same three values the card and the title are already built from
  // (INDEX.people), re-exposed unformatted so nothing downstream has to parse a
  // display string back into an office and a state.
  //
  // Identity, plus the shape of the formal record. A name, the office they hold,
  // the state they hold it in, and up to six pattern lines in the profile brief's
  // own words — because a name and an office made the 757 person addresses
  // distinct from the homepage without making them distinct from each other, and
  // a crawler reading two of those bodies could not tell whose file it was on.
  //
  // `record` is a snapshot read at build time (see personRecord above): the same
  // tiers and issue labels the live brief renders, never a second engine's
  // opinion, and never a network call on the anonymous first byte. It is absent
  // for a person with no readable pattern, and callers must print nothing at all
  // in that case rather than announcing the absence.
  //
  // No score, no Direction Match, no party-as-grade, no percentage — the same
  // wall the rest of this file keeps.
  person?: {
    pid: string;
    // Positions on file, counted as the page counts them (positionsOnFile):
    // curated cards plus pipeline cards on keys the curated list lacks. 0 when
    // none — callers print nothing then.
    positions?: number;
    name: string;
    office: string;
    state: string;
    record?: RecordLine[];
  };
  // WHICH BILL this page is, for the /b/ document's body. Present on a bill only.
  // Identity and the stored effect lines — never a score, a direction or a tally.
  bill?: BillDoc;
};

// A link we positively know is wrong — as opposed to one we merely could not
// look up. Only this justifies a 404.
export type NotFound = { notFound: true; kind: TargetKind; message: string };

const MAX_ID = 120;

// encodeURIComponent(null) === "null", so a pid that went missing upstream does
// not arrive here as an empty string — it arrives as a word that fits the pid
// charset exactly. It names nobody, so it is not a target at all: no canonical,
// no og:url, no crawl block, and above all no /p/null in a served head. An id a
// reader actually typed and we do not carry is a different case and still gets
// the honest unknown-record answer.
const SENTINEL_ID = /^(?:null|undefined|nan)$/i;

function clean(v: string | null | undefined, max = MAX_ID): string {
  if (typeof v !== "string") return "";
  return v.trim().slice(0, max);
}

function squeeze(s: string, max: number): string {
  const out = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  if (out.length <= max) return out;
  return out.slice(0, max - 1).replace(/[\s,;:.\-—]+$/, "") + "…";
}

// ── parseTarget ──────────────────────────────────────────────────────────────
// Server-visible forms only. The app's existing hash links (#bill/…, #receipt=…,
// #issue=…) still work for people who already have them — a hash simply never
// reaches a server, so it cannot be previewed, which is why the share buttons now
// emit these query/path equivalents instead.
export function parseTarget(url: URL): Target | null {
  const path = url.pathname;
  const q = url.searchParams;

  // ?p= first, deliberately. The app writes this param when a profile opens and
  // removes it when the profile closes, so its presence means a profile is the
  // thing on screen — even when the address underneath is a Spotlight or roll-call
  // path the reader arrived on. The share button copies whatever is in the bar, so
  // /issue/<slug>?p=<id> is a real URL people can send, and it is about the person.
  const p = clean(q.get("p"));
  if (p && !SENTINEL_ID.test(p)) return { kind: "profile", id: canonicalPersonId(p) };

  // /vote/<congress>/<chamber>/<roll> — the official roll-call address.
  const vote = path.match(/^\/vote\/([^/]+)\/([^/]+)\/([^/]+)\/?$/);
  if (vote) {
    return {
      kind: "vote",
      congress: clean(decodeURIComponent(vote[1]), 8),
      chamber: clean(decodeURIComponent(vote[2]), 12).toLowerCase(),
      roll: clean(decodeURIComponent(vote[3]), 8),
    };
  }

  // /issue/<slug> — the Issue Spotlight clean path (already server-visible).
  const spot = path.match(/^\/issue\/([A-Za-z0-9_-]+)\/?$/);
  if (spot) return { kind: "spotlight", slug: clean(spot[1]) };

  // /i/<key> — the Issue File (the topic page). This is not /issue/<slug>,
  // which is a curated Spotlight writeup; the two share a prefix in spelling
  // only. A key the index does not hold still parses, and resolveTarget
  // returns null so the preview fails open rather than inventing a title.
  const topic = path.match(/^\/i\/([A-Za-z0-9_-]+)\/?$/);
  if (topic) return { kind: "topic", key: clean(topic[1]).toLowerCase() };

  // /p/<pid> — the canonical person-file address. Checked AFTER ?p= above, and
  // the order matters in exactly one case: /p/<a>?p=<b>, which the app never
  // produces but a hand-edited link could. The query wins there because ?p= is
  // what the app writes for "the profile currently on screen", so it is the more
  // recent of two claims about the same reader.
  //
  // The id is canonicalised on the way through (canonicalPersonId), so an alias
  // address and the roster address are ONE target from here on: one lookup, one
  // canonical, one og:url, one crawl block. An id with no alias entry — including
  // one that names nobody — passes through untouched.
  const person = path.match(/^\/p\/([A-Za-z0-9_]+)\/?$/);
  if (person && !SENTINEL_ID.test(person[1])) {
    const who = canonicalPersonId(clean(person[1]));

    // A CARD ON THAT DOCUMENT IS STILL A RECORD, NOT A PROFILE. The dossier for
    // one person on one issue lives at the person's own address now, so the
    // link a reader shares is /p/<pid>?issue=<key> (what the app writes) or
    // /p/<pid>?record=<pid>~<key> (what a share card carries). Both have to
    // unfurl as the record — eyebrow, the one issue, the recorded action — and
    // not as the whole file, or the preview stops describing the thing that was
    // shared. Checked HERE, above the profile return, because the path alone
    // cannot tell the two apart.
    //
    // The ?record= form names the person twice, and the two claims can disagree
    // (a hand-edited link, a card pasted onto the wrong file). The path wins the
    // identity and the query is ignored when it names someone else: the reader
    // still gets the document they asked for, and never a card about a third
    // party under this person's name. Same refusal the client makes.
    const issueOnDoc = clean(q.get("issue"));
    if (issueOnDoc) return { kind: "record", pid: who, issue: issueOnDoc };
    const recordOnDoc = clean(q.get("record"), 160);
    if (recordOnDoc) {
      const [named, issue] = recordOnDoc.split("~");
      if (named && issue && canonicalPersonId(clean(named)) === who) {
        return { kind: "record", pid: who, issue: clean(issue) };
      }
    }

    return { kind: "profile", id: who };
  }

  // /b/<sitting>/<number> — the canonical bill address, and /b/<number> for a
  // number cited without one. A bill profile is a record like a person file is a
  // record, so it gets a path a reader can read out loud and a scraper can preview,
  // not a query parameter. The sitting comes first because that is the order the
  // identity is spoken in: 119th Congress, H.R. 1.
  const bill2 = path.match(/^\/b\/([A-Za-z0-9]{1,12})\/(.+?)\/?$/);
  if (bill2) {
    return {
      kind: "bill",
      congress: clean(decodeURIComponent(bill2[1]), 12),
      number: clean(decodeURIComponent(bill2[2]), 60),
    };
  }
  const bill1 = path.match(/^\/b\/(.+?)\/?$/);
  if (bill1) return { kind: "bill", congress: "", number: clean(decodeURIComponent(bill1[1]), 60) };

  // Everything else hangs off the single-page document at "/".
  const issueQ = clean(q.get("issue"));
  if (issueQ) return { kind: "spotlight", slug: issueQ };

  // ?bill=<congress>/<number>
  const bill = clean(q.get("bill"), 80);
  if (bill) {
    const m = bill.match(/^([^/]*)\/(.+)$/);
    if (m) return { kind: "bill", congress: clean(m[1], 8), number: clean(m[2], 60) };
  }

  // ?receipt=<pid>[~<issueKey>] and ?record=<pid>[~<issueKey>] — the two verdict
  // surfaces, kept apart here exactly as they are kept apart in the app.
  for (const kind of ["receipt", "record"] as const) {
    const raw = clean(q.get(kind), 160);
    if (!raw) continue;
    const [pid, issue] = raw.split("~");
    if (pid) return { kind, pid: clean(pid), issue: clean(issue || "") };
  }

  // ?rank=<coreKey>[&key=<issueKey>] — the "who backs up their words" ranking.
  const rank = clean(q.get("rank"));
  if (rank) return { kind: "rank", core: rank, focus: clean(q.get("key")) };

  return null;
}

// ── canonicalPath ────────────────────────────────────────────────────────────
// The one clean address for a record, derived from the TARGET rather than from
// the request. This is what rel="canonical" and og:url are for, and it is the
// reason both used to be wrong: index.html carries a single hardcoded
// `<link rel="canonical" href="https://politidex.fyi/">`, so every share link —
// every profile, Spotlight, roll call, bill and receipt — told search engines it
// was really the homepage, and og:url unfurled with whatever the reader happened
// to have in their address bar (`?utm_source=…`, a stale `?p=` layered on an
// /issue/ path, a share tracker).
//
// Deriving it from the parsed target normalizes all of that away: the same record
// reached three different ways resolves to one address, and it is an address that
// actually opens the record. Where a surface has a clean path (Spotlight, roll
// call) that path wins over the query form.
export function canonicalPath(t: Target): string {
  const e = encodeURIComponent;
  switch (t.kind) {
    // /p/<pid> is the canonical person address as of Phase 1. The ?p= form still
    // RESOLVES — parseTarget reads it, _pdxOpenFromUrl opens it, and links of
    // that shape are already in the wild — but it no longer canonicalises: two
    // addresses for one record is exactly what rel="canonical" exists to
    // collapse, and the path is the one a reader can cite without it looking
    // like a tracking parameter.
    case "profile":   return `/p/${e(t.id)}`;
    // Both /issue/<slug> and ?issue=<slug> resolve here; the path is the canonical one.
    case "spotlight": return `/issue/${e(t.slug)}`;
    case "vote":      return `/vote/${e(t.congress)}/${e(t.chamber)}/${e(t.roll)}`;
    // /b/<sitting>/<number>, and /b/<number> when no sitting was cited. ?bill= still
    // RESOLVES for links already sent — it just stops being the canonical form, for
    // the same reason ?p= did.
    case "bill":      return t.congress ? `/b/${e(t.congress)}/${e(t.number)}` : `/b/${e(t.number)}`;
    // ?receipt= stays on the front page: the Say-vs-Do receipt is a card the
    // homepage's own arrival handler paints, and it has no document of its own.
    case "receipt":   return `/?receipt=${e(t.pid + (t.issue ? "~" + t.issue : ""))}`;
    // ── A RECORD IS A PERSON, SO ITS CANONICAL ADDRESS IS THEIR DOCUMENT ─────
    // This used to canonicalise to `/?record=<pid>~<issue>` — the homepage,
    // carrying the dossier as a query. Two things were wrong with that and they
    // are the same thing twice: search engines were told one member's Official
    // Record on one issue was really a variant of the front page (so it could
    // never rank as itself, and it competed with the person's own /p/ page for
    // the same content), and a reader following the link downloaded index.html
    // to read a record that lives on person.html.
    //
    // /p/<pid>?record=<pid>~<issue> is the same card at the address of the
    // document that serves it: person.html reads the query, opens the dossier
    // over the file, and Back closes the card rather than leaving the site.
    //
    // THE PID IS CANONICALISED, exactly as the "profile" case above does it, so
    // a retired or aliased id (scott_chew → chew_h68) does not publish a second
    // canonical address for a person who already has one. The ~pair is left
    // un-canonicalised inside the query on purpose: person-file.js checks it
    // against the path and refuses a card whose pid disagrees, and rewriting it
    // here would quietly repair a link that should be caught.
    //
    // The issue is what makes it a record rather than a profile. A ?record= with
    // no ~<issue> names the person and nothing more, so it canonicalises to the
    // plain person address — which is what it actually is, and what "one URL per
    // record" means.
    case "record":    return `/p/${e(canonicalPersonId(t.pid))}` +
                        (t.issue ? `?record=${e(t.pid + "~" + t.issue)}` : "");
    case "topic":     return `/i/${e(t.key)}`;
    case "rank":      return `/?rank=${e(t.core)}` + (t.focus ? `&key=${e(t.focus)}` : "");
  }
}

// ── Per-surface chrome ───────────────────────────────────────────────────────
// Each surface gets a visibly different eyebrow and accent so two PolitiDex links
// in the same feed never read as the same thing. The Spotlight row is the one that
// matters most: it must not be mistakable for an Official Record verdict card.
// Eyebrows are words only: the card is painted in Bebas Neue / Barlow /
// Barlow Condensed, which have no emoji glyphs. A leading pictograph used
// to show as a missing-glyph box on the PNG, while a browser could still
// fall back to a system emoji font on the SVG — two different cards. The
// words and the accent already tell the surfaces apart.
const CHROME: Record<TargetKind, { eyebrow: string; accent: string }> = {
  profile: { eyebrow: "POLITIDEX PROFILE", accent: "#60a5fa" },
  spotlight: { eyebrow: "ISSUE SPOTLIGHT", accent: "#34d399" },
  rank: { eyebrow: "ISSUE RANKING", accent: "#f5c842" },
  bill: { eyebrow: "LEGISLATION", accent: "#a78bfa" },
  receipt: { eyebrow: "SAY vs. DO", accent: "#fb923c" },
  record: { eyebrow: "OFFICIAL RECORD", accent: "#f87171" },
  vote: { eyebrow: "ROLL-CALL VOTE", accent: "#f59e0b" },
  topic: { eyebrow: "TOPIC", accent: "#94a3b8" },
};

// THE BARE BRAND HOST, NOT A URL. No scheme on purpose: this is the wordmark a
// painted card prints, matching every other wordmark in the repo, and it is a
// string a human reads and may type — which is exactly what the apex 301 exists
// to catch. It is not an address a crawler follows, so it stays scheme-less. If
// this ever becomes an href, it must be built on the www origin instead; the
// absolute apex form is banned repo-wide by scripts/test-canonical-and-origin.mjs.
const SITE = "politidex.fyi";

function issueLabel(key: string): string {
  if (!key) return "";
  const direct = INDEX.issues[key];
  if (direct) return direct;
  const core = INDEX.cores[key];
  if (core) return core.l;
  return "";
}

// Labels carry a leading emoji for the app's chips; a card headline reads better
// without it, and a <title> reads better without it too.
function stripEmoji(s: string): string {
  return String(s || "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
}

// A bracketed party tag written INTO the office text itself, like
// "U.S. Senator (Independent)" or "Senator (R-UT)". Only a tag whose whole
// bracket is a party word or letter (optionally a state code) is removed, so
// district notes such as "(District 18)" and nicknames stay as they are.
const PARTY_TAG = /\s*[\(\[]\s*(?:R|D|I|L|G|IND|Libertarian|Lib\.?|Democratic|Democrat|Dem\.?|Republican|Rep\.?|Independent|Ind\.?)(?:\s*[-\u2013]\s*[A-Z]{2})?\s*[\)\]]/gi;

export function stripPartyTag(s: string): string {
  return String(s || "").replace(PARTY_TAG, "").replace(/\s{2,}/g, " ").trim();
}

// Office and state only. A party letter is not part of the title, the share
// description, or the card subtitle: the roster keeps party as data, and the
// preview does not repeat it. A party tag stored inside the office text is
// dropped here too, at display time only; the data is not changed.
function personLine(rec: PersonRec): string {
  return [stripPartyTag(rec.o || ""), stripPartyTag(rec.s || "")].filter(Boolean).join(" · ");
}

// ── The Voting Record API (the half that lives in the database) ──────────────
// Short timeout, and every failure is a soft failure: a preview is never worth
// holding a page open for. The ONE hard answer we accept is an explicit 404 on a
// roll-call address, because "this vote does not exist" is the honest reply a
// dead /vote/ link has been missing.
async function apiGet(origin: string, path: string): Promise<{ ok: boolean; status: number; data: any }> {
  try {
    const res = await fetch(origin + path, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

// ── Live issue keys for bill documents ───────────────────────────────────────
// The snapshot (db/bill-docs.json) is cut from the migration replay; a mapping
// that exists only in the database — a reviewed automatic proposal — is in the
// live table instead (GET /api/voting-record/measures?view=bill-issue-keys,
// verdict-bearing rows only). It is held for LIVE_BILL_TTL_MS inside a warm edge
// isolate, one in-flight request shared, and every failure is soft: the document
// then prints the snapshot exactly as it always did. See bill-live-issues.ts.
export const LIVE_BILL_TTL_MS = 60_000;
let _liveBills: { at: number; data: LiveBillIssues | null } | null = null;
let _liveBillsInflight: Promise<LiveBillIssues | null> | null = null;

export function resetLiveBillIssues(): void {
  _liveBills = null;
  _liveBillsInflight = null;
}

export async function liveBillIssues(origin: string): Promise<LiveBillIssues | null> {
  const now = Date.now();
  if (_liveBills && now - _liveBills.at < LIVE_BILL_TTL_MS) return _liveBills.data;
  if (_liveBillsInflight) return _liveBillsInflight;
  _liveBillsInflight = (async () => {
    const res = await apiGet(origin, "/api/voting-record/measures?view=bill-issue-keys");
    const data =
      res.ok && res.data && typeof res.data.bills === "object" && res.data.bills
        ? (res.data as LiveBillIssues)
        : null;
    // A failed read is remembered briefly too, so a cold database is not asked
    // once per page view; a success is remembered for the full window.
    _liveBills = { at: data ? Date.now() : Date.now() - LIVE_BILL_TTL_MS + 10_000, data };
    return data;
  })().finally(() => { _liveBillsInflight = null; });
  return _liveBillsInflight;
}

// The document's issues with the live table laid over them: additive only.
export function withLiveIssues(doc: BillDoc, live: LiveBillIssues | null): BillDoc {
  const keys = liveKeysFor(live, doc.sitting, doc.number);
  if (!keys) return doc;
  const issues = mergeDocIssues(doc.issues, keys, (k) => stripEmoji(INDEX.issues[k] || ""));
  return issues === doc.issues ? doc : { ...doc, issues };
}

// A state chamber is named for its state; a federal one is not. The measure rows
// carry "utah house" / "utah senate", which is the same test the client's chamber
// table makes.
function isStateChamber(chamber: unknown): boolean {
  return /^[a-z]+ (house|senate)$/i.test(String(chamber || "").trim());
}
// The sitting in prose: a congress, or a state session code spelled out the way the
// legislature itself spells it ("2024GS" → "2024 General Session"). An unrecognised
// code is printed as itself rather than guessed at.
const SESSION_KIND: Record<string, string> = {
  GS: "General Session", VS: "Veto Override Session",
  S1: "1st Special Session", S2: "2nd Special Session",
  S3: "3rd Special Session", S4: "4th Special Session", S5: "5th Special Session",
};
function sittingText(m: any): string {
  if (m?.congress) return `${m.congress}th Congress`;
  const s = String(m?.session || "").trim();
  if (!s) return "";
  const p = s.match(/^(\d{4})([A-Za-z0-9]+)$/);
  return p ? `${p[1]} ${SESSION_KIND[p[2].toUpperCase()] || p[2]}` : s;
}

function measureHeadline(m: any): { title: string; subtitle: string } {
  const number = String(m?.number || "").trim();
  let title = squeeze(m?.shortTitle || m?.title || "", 120);
  // Some stored titles already lead with the number ("H.R. 1 — One Big…").
  // Leaving that in the subtitle made the page title "H.R. 1 — H.R. 1 — …".
  if (number && title) {
    const prefix = new RegExp(
      "^" + number.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[—–:-]+\\s*",
      "i"
    );
    title = title.replace(prefix, "");
  }
  if (number && title && title.toLowerCase() !== number.toLowerCase()) {
    return { title: number, subtitle: title };
  }
  return { title: number || title || "Legislation", subtitle: "" };
}

// ── The SAID half ────────────────────────────────────────────────────────────
// A straight lookup. The generator already did the alias/name-slug resolution the
// client does, so there is no precedence to re-implement (or get subtly wrong)
// here — if the pair is not in the table, this person has no stated position on
// that issue and the card says nothing about one.
const SAID_WORD: Record<string, string> = {
  support: "Supports",
  oppose: "Opposes",
  mixed: "Mixed on",
};

function saidFor(pid: string, issue: string): Said | undefined {
  if (!pid || !issue) return undefined;
  const rec = SAID[`${pid}|${issue}`];
  if (!rec || !rec.t) return undefined;
  return {
    word: rec.p || SAID_WORD[String(rec.w || "").toLowerCase()] || "",
    text: rec.t,
    topic: rec.h || "",
    source: rec.s || "",
    strength: rec.q === "solid" ? "Solid: said the same thing more than once"
      : rec.q === "changed" ? "Changed position"
      : rec.q === "thin" ? "Thin: one statement on file" : "",
    changedStances: Number(((shareStances as any).changedStances || {})[pid]) || 0,
  };
}

// ── The DID half ─────────────────────────────────────────────────────────────
// The single most consequential thing this member did on this issue, read off the
// record and never derived. Preference order is about which fact a reader can
// actually check: a recorded yea/nay on the bill itself beats one on the procedural
// motion that carried it, which beats a co-sponsorship with no roll call at all.
// Ties break to the most recent, which is what the API already sorts by.
const DID_POSITION: Record<string, string> = {
  yea: "Voted Yea",
  nay: "Voted Nay",
  present: "Voted Present",
  not_voting: "Did not vote",
};

function didRank(it: any): number {
  if (it?.kind === "vote") return it.isProcedural ? 2 : 1;
  return 3;
}

function didAction(it: any): string {
  if (it?.kind === "vote") {
    return DID_POSITION[String(it.position || "").toLowerCase()] || "";
  }
  // A position row's actionType IS the act — cosponsor, amicus, veto. Printed as
  // the record labels it, with underscores unpicked.
  const raw = String(it?.actionType || "").replace(/_/g, " ").trim();
  if (!raw) return "";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

async function didFor(pid: string, issue: string, origin: string): Promise<Did | undefined> {
  if (!pid || !issue) return undefined;
  const res = await apiGet(
    origin,
    `/api/voting-record/member/${encodeURIComponent(pid)}` +
      `?issue=${encodeURIComponent(issue)}&sort=date&pageSize=50`
  );
  const items: any[] = Array.isArray(res.data?.items) ? res.data.items : [];
  if (!items.length) return undefined;

  // Only a row with a source is a citable fact. The API already drops sourceless
  // rows, but a card is the last place to start trusting that implicitly.
  const usable = items.filter((it) => didAction(it) && it?.source?.url);
  if (!usable.length) return undefined;
  usable.sort((a, b) => didRank(a) - didRank(b) || String(b.date || "").localeCompare(String(a.date || "")));
  const it = usable[0];

  const head = measureHeadline(it);
  const chamber = it.chamber === "senate" ? "Senate" : it.chamber === "house" ? "House" : "";
  const tally = it.result ? String(it.result).replace(/_/g, " ") : "";
  return {
    action: didAction(it),
    measure: String(it.number || "").trim(),
    title: squeeze(head.subtitle || head.title, 150),
    date: String(it.date || "").slice(0, 10),
    detail: [chamber, tally].filter(Boolean).join(" · "),
  };
}

// A date a reader can read. ISO in, "12 Jun 2025" out — never reformatted into
// anything ambiguous, and passed straight through if it is not a full ISO date.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function prettyDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return String(iso || "");
  const mon = MONTHS[parseInt(m[2], 10) - 1];
  if (!mon) return String(iso || "");
  return `${parseInt(m[3], 10)} ${mon} ${m[1]}`;
}

// ── resolveTarget ────────────────────────────────────────────────────────────
// A profile outside the bundled political roster: a judge, or a person the
// browser loads from the live roster. The page renders the judge file whenever
// the judicial registry holds the id, so the judge comes first here too.
async function extraPerson(id: string, origin: string): Promise<{ id: string; rec: PersonRec; judicial: boolean } | null> {
  const own = (o: Record<string, any>, k: string) => Object.prototype.hasOwnProperty.call(o, k);
  const judges = INDEX.judicialPeople || {};
  for (const k of [id, id.toLowerCase()]) {
    if (own(judges, k)) return { id: k, rec: judges[k], judicial: true };
  }
  const lower = id.toLowerCase();
  if (own(INDEX.people, lower)) return { id: lower, rec: INDEX.people[lower], judicial: false };
  const alias = own(PERSON_ALIASES, lower) ? PERSON_ALIASES[lower] : "";
  if (alias && own(INDEX.people, alias)) return { id: alias, rec: INDEX.people[alias], judicial: false };
  if (!/^[A-Za-z0-9_]+$/.test(id) || SENTINEL_ID.test(id)) return null;
  const live = await livePerson(origin, id);
  return live ? { ...live, judicial: false } : null;
}

export async function resolveTarget(
  t: Target,
  origin: string
): Promise<Resolved | NotFound | null> {
  const chrome = CHROME[t.kind];

  if (t.kind === "profile") {
    let pid = t.id;
    let rec: PersonRec | undefined = Object.prototype.hasOwnProperty.call(INDEX.people, t.id) ? INDEX.people[t.id] : undefined;
    let judicial = false;
    if (!rec) {
      const extra = await extraPerson(t.id, origin);
      if (extra) { pid = extra.id; rec = extra.rec; judicial = extra.judicial; }
    }
    if (!rec) return null; // unknown id — fall back to the site card, don't guess
    const sub = personLine(rec);
    const positions = judicial ? 0 : positionsOnFile(pid, rec.n, await pipelineKeys(origin).catch(() => null));
    const said = positionsPhrase(positions);
    return {
      kind: t.kind,
      ...chrome,
      ...(judicial ? { judicial: true, eyebrow: "JUDICIAL PROFILE" } : {}),
      title: rec.n,
      subtitle: sub,
      description: squeeze(
        `${rec.n}${sub ? ` — ${sub}` : ""}.${said ? ` ${said}.` : ""} Their promises, their votes and their money on PolitiDex, each one sourced and checkable.`,
        200
      ),
      footnote: said ? `${said} · every claim links to its source.` : "Every claim on the profile links to its source.",
      ogQuery: `kind=profile&id=${encodeURIComponent(pid)}`,
      // t.id is already the canonical roster id — parseTarget resolved it — so the
      // crawl header, the canonical and the card all name the same person by the
      // same id. Office and state are passed through as themselves. No party
      // letter is in the title, the card or this block.
      person: {
        pid,
        name: rec.n,
        office: rec.o || "",
        state: rec.s || "",
        // Canonical id in, so an alias address gets the identical list. Undefined
        // rather than [] when the snapshot holds nothing for this person: the
        // difference is what tells the caller to omit the section instead of
        // rendering an empty one.
        record: !judicial && PERSON_RECORD[pid] && PERSON_RECORD[pid].length ? PERSON_RECORD[pid] : undefined,
        positions,
      },
    };
  }

  if (t.kind === "spotlight") {
    const rec = INDEX.spotlights[t.slug];
    if (!rec) return null;
    return {
      kind: t.kind,
      ...chrome,
      title: rec.t,
      subtitle: [rec.pl, rec.u].filter(Boolean).join(" · "),
      description: squeeze(rec.d || `A neutral, sourced guide to ${rec.t}.`, 200),
      // The line that keeps a Spotlight from being read as a finding about a person.
      footnote: "A sourced explainer on the issue — not a verdict on any politician.",
      ogQuery: `kind=spotlight&slug=${encodeURIComponent(t.slug)}`,
    };
  }

  if (t.kind === "rank") {
    const core = INDEX.cores[t.core];
    const focusLabel = t.focus ? stripEmoji(issueLabel(t.focus)) : "";
    if (!core && !focusLabel) return null;
    const label = focusLabel || stripEmoji(core!.l);
    // The subtitle names the parent issue only when it adds something the title
    // does not already say — "X — X" reads like a bug, because it is one.
    const parent = core ? stripEmoji(core.l) : "";
    return {
      kind: t.kind,
      ...chrome,
      title: `Who backs up their words on ${label}`,
      subtitle: parent && parent !== label ? parent : "",
      description: squeeze(
        core?.b
          ? `${core.b} Ranked by what each politician has actually done, not what they said.`
          : `Every politician ranked on ${label} by what they have actually done, not what they said.`,
        200
      ),
      footnote: "Ranked from documented positions and recorded votes.",
      hash:
        "#issue=" +
        encodeURIComponent(t.core) +
        (t.focus ? "&key=" + encodeURIComponent(t.focus) : ""),
      ogQuery:
        `kind=rank&core=${encodeURIComponent(t.core)}` +
        (t.focus ? `&key=${encodeURIComponent(t.focus)}` : ""),
    };
  }

  if (t.kind === "receipt" || t.kind === "record") {
    const rec = INDEX.people[t.pid];
    if (!rec) return null;
    const label = stripEmoji(issueLabel(t.issue));
    const surface = t.kind === "record" ? "official record" : "record";

    // Both halves, resolved independently. Either may come back empty and the card
    // degrades to whichever it has — a preview that shows one real fact still beats
    // the boilerplate sentence this used to print, and one that can show neither
    // falls back to exactly that sentence rather than inventing a comparison.
    const said = saidFor(t.pid, t.issue);
    const did = t.issue ? await didFor(t.pid, t.issue, origin) : undefined;

    // The description is the half that travels as TEXT — into a paste, a
    // quote-tweet, a chat where the image is collapsed — so it carries the same
    // two facts the image does, in the same order, and stamps no verdict on them.
    let description: string;
    if (said && did) {
      description = squeeze(
        `Said: ${said.word ? `${said.word.toLowerCase()} — ` : ""}“${said.text}”. ` +
          `Record: ${did.action} on ${[did.measure, did.title].filter(Boolean).join(" — ")}` +
          `${did.date ? ` (${prettyDate(did.date)})` : ""}. Both sides sourced.`,
        280
      );
    } else if (did) {
      description = squeeze(
        `${rec.n} — ${did.action} on ${[did.measure, did.title].filter(Boolean).join(" — ")}` +
          `${did.date ? ` (${prettyDate(did.date)})` : ""}` +
          `${label ? `, on ${label}` : ""}. The recorded action, with its source.`,
        280
      );
    } else if (said) {
      description = squeeze(
        `${rec.n} on ${label || "this issue"} — ${said.word ? `${said.word.toLowerCase()}: ` : ""}` +
          `“${said.text}”. The stated position, with its source, next to the record.`,
        280
      );
    } else {
      // Neither half resolved. Say what the page is and nothing more.
      description = squeeze(
        `What ${rec.n} said about ${label || "this issue"}, next to what they did — the ${surface}, with the source for each side.`,
        200
      );
    }

    return {
      kind: t.kind,
      ...chrome,
      title: rec.n,
      subtitle: label ? `on ${label}` : personLine(rec),
      description,
      // Still no verdict, and now for a sharper reason than "the edge cannot
      // compute one": the two facts are on the card, so the reader reaches the
      // conclusion themselves and nothing cached here can be contradicted by a
      // later correction to how we judge it.
      footnote:
        said && did
          ? "Both sides sourced on PolitiDex. The comparison is the reader's to make."
          : "Open the card to see the sourced comparison.",
      hash:
        "#" +
        (t.kind === "record" ? "record=" : "receipt=") +
        encodeURIComponent(t.pid) +
        (t.issue ? "~" + encodeURIComponent(t.issue) : ""),
      ogQuery:
        `kind=${t.kind}&pid=${encodeURIComponent(t.pid)}` +
        (t.issue ? `&issue=${encodeURIComponent(t.issue)}` : ""),
      comparison: said || did ? { said, did } : undefined,
    };
  }

  if (t.kind === "bill") {
    // THE DOCUMENT FIRST, AND WITH NO NETWORK. A bill the snapshot holds is
    // answered from db/bill-docs.json — the same words the /b/ document's body
    // prints, so the head and the body cannot describe two different measures.
    // Only a miss asks the database, for a row the live ingest added after the
    // snapshot was cut.
    let doc = billDocFor(t.congress, t.number);
    // Then a page the vote-actions job generated for a bill it processed.
    if (!doc) doc = await generatedBillDoc(t.congress, t.number);
    if (!doc) {
      const res = await apiGet(
        origin,
        `/api/voting-record/measure-ref/${encodeURIComponent(t.congress)}/${encodeURIComponent(t.number)}`
      );
      // A definitive "no such measure" is the one answer repeated as a fact. A
      // timeout or a 500 is our problem, not the address's — fail open.
      if (!res.ok && (res.status === 404 || res.status === 400)) {
        return {
          notFound: true,
          kind: t.kind,
          message: `PolitiDex holds no measure numbered ${squeeze(t.number, 60)}${
            t.congress ? ` in ${sittingText(/^\d+$/.test(t.congress) ? { congress: t.congress } : { session: t.congress }) || t.congress}` : ""
          }.`,
        };
      }
      if (!res.ok || !res.data?.measure) return null;
      const m = res.data.measure;
      const sitting = String(m.congress || m.session || t.congress || "");
      doc = {
        sitting,
        number: String(m.number || t.number),
        chamber: String(m.chamber || ""),
        title: String(m.title || m.shortTitle || ""),
        sittingText: sittingText(m),
        issues: [],
        status: null,
        origin: null,
        sponsors: [],
        others: { sponsor: 0, floor_sponsor: 0, cosponsor: 0 },
        history: [],
        recordUrl: "",
        ledger: null,
        crs: null,
        provisions: null,
        held: "live",
      };
    }
    // The live mapping table, laid over whichever document was found.
    // Lobbying filings that name this bill are read beside it (federal pages
    // only; no record → no section).
    const lobbyingRead = billLobbyingFor(doc.sitting, doc.number);
    doc = withLiveIssues(doc, await liveBillIssues(origin));
    const lobbying = await lobbyingRead;
    if (lobbying) doc = { ...doc, lobbying };
    const head = measureHeadline({ number: doc.number, title: doc.title });
    return {
      kind: t.kind,
      ...chrome,
      title: head.title,
      subtitle: head.subtitle,
      description: squeeze(
        `${head.title}${head.subtitle ? ` — ${head.subtitle}` : ""}. Who voted for it, what it bundles together, and where to read the text yourself.`,
        200
      ),
      // Whose legislature, and whose record. A state measure has no congress and is
      // not sourced from Congress.gov, and saying so anyway would be a false
      // citation on the one line of the card that is nothing but citation.
      footnote: `${doc.sittingText ? `${doc.sittingText} · ` : ""}Sourced from ${
        isStateChamber(doc.chamber) ? "le.utah.gov" : "Congress.gov"
      }.`,
      // NO HASH. A bill has a document of its own now, so there is nothing for the
      // homepage to be told to open — and #bill/ in the bar is the panel-over-the-
      // homepage address this whole document replaced.
      ogQuery: `kind=bill&congress=${encodeURIComponent(t.congress)}&number=${encodeURIComponent(t.number)}`,
      bill: doc,
    };
  }

  if (t.kind === "vote") {
    const congress = Number(t.congress);
    const roll = Number(t.roll);
    const chamberOk = t.chamber === "house" || t.chamber === "senate";
    // A malformed address is wrong on its face — no lookup can rescue it.
    if (!chamberOk || !Number.isInteger(congress) || !Number.isInteger(roll) || congress <= 0 || roll <= 0) {
      return {
        notFound: true,
        kind: t.kind,
        message:
          "A vote link looks like /vote/119/house/190 — a Congress number, a chamber, and the official roll-call number.",
      };
    }
    const res = await apiGet(
      origin,
      `/api/voting-record/rollcall/${congress}/${t.chamber}/${roll}`
    );
    // 404 is the one answer we trust enough to repeat. Anything else (timeout,
    // 500, a cold database) is our problem, not the link's — fail open.
    if (!res.ok && res.status === 404) {
      return {
        notFound: true,
        kind: t.kind,
        message: `PolitiDex has no record of roll call ${roll} in the ${t.chamber === "house" ? "House" : "Senate"} of the ${congress}th Congress.`,
      };
    }
    if (!res.ok || !res.data?.rollcall || !res.data?.measure) return null;

    const rc = res.data.rollcall;
    const m = res.data.measure;
    const head = measureHeadline(m);
    const chamberName = rc.chamber === "senate" ? "Senate" : "House";
    const totals = rc.totals || {};
    const tally =
      Number.isFinite(Number(totals.yea)) && Number.isFinite(Number(totals.nay))
        ? `${totals.yea}–${totals.nay}`
        : "";
    const resultWord = String(rc.result || "").replace(/_/g, " ");
    return {
      kind: t.kind,
      ...chrome,
      title: `${chamberName} roll call ${rc.rollNumber} — ${head.title}`,
      subtitle: [rc.question, head.subtitle].filter(Boolean).join(" · "),
      description: squeeze(
        [
          `${chamberName} roll call ${rc.rollNumber} on ${head.title}${head.subtitle ? ` (${head.subtitle})` : ""}.`,
          resultWord ? `Result: ${resultWord}${tally ? ` ${tally}` : ""}.` : "",
          "See how each member voted.",
        ]
          .filter(Boolean)
          .join(" "),
        200
      ),
      footnote: `${congress}th Congress · Official roll call, sourced.`,
      hash: `#bill/${encodeURIComponent(String(m.congress || congress))}/${encodeURIComponent(String(m.number || ""))}`,
      ogQuery: `kind=vote&congress=${congress}&chamber=${encodeURIComponent(t.chamber)}&roll=${roll}`,
    };
  }

  if (t.kind === "topic") {
    const raw = issueLabel(t.key);
    // A key the share index does not name cannot get a title. Fail open (null)
    // rather than print the raw key as if it were a heading.
    if (!raw) return null;
    const label = stripEmoji(raw);
    const fam = familyToken(t.key);
    const familyName = fam ? stripEmoji(fam.label) : "";
    return {
      kind: t.kind,
      eyebrow: familyName ? `Topic · ${familyName}` : "Topic",
      accent: fam ? fam.color : CHROME.topic.accent,
      title: label,
      subtitle: "",
      description: squeeze(
        `${label}. Bills on file that touch this topic, split into Supports and Opposes when a Yea vote has a clear direction, with official sources on each bill.`,
        200
      ),
      footnote: "Topic file · official bill records on PolitiDex.",
      ogQuery: `kind=topic&key=${encodeURIComponent(t.key)}`,
    };
  }

  return null;
}

// Shared by both consumers so the card and the meta always agree on the wording.
export function pageTitle(r: Resolved): string {
  const sub = r.subtitle && r.subtitle !== r.title && !String(r.subtitle).startsWith(r.title + " —")
    ? r.subtitle
    : "";
  const base = sub ? `${r.title} — ${sub}` : r.title;
  return squeeze(`${base} · PolitiDex`, 110);
}

export { squeeze, SITE, CHROME, stripEmoji };
