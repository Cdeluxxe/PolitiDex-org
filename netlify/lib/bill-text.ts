// ─────────────────────────────────────────────────────────────────────────────
// bill-text — a bill's own operative text, read from GovInfo bill XML
// ─────────────────────────────────────────────────────────────────────────────
// Shared by the vote-actions tagger (vote-actions-core.ts tagMeasure, text first
// since va-tagger-v16) and the mapping proposer (vr-issue-proposals.ts). Pure:
// no network, no store. The fetch half lives in vote-actions-core.ts
// (fetchBillTextRaw); its responses are kept unmodified in Blobs
// "raw-ingest-votes" with the bill's other Congress.gov parts.
//
// What is read: the newest text version's <legis-body> / <resolution-body>,
// split into its sections. Left out: the header block (official title, sponsors,
// committee), the table of contents, the preamble, any "Short title" section and
// any "may be cited as" sentence — a bill's name is a label, never evidence of
// what it does.
// ─────────────────────────────────────────────────────────────────────────────
export const BILL_TEXT_STORE_NAME = "raw-ingest-votes"; // = vote-actions-core RAW_VOTES_STORE_NAME
export type TextPart = { part: string; http_status: number | null; body: string | null };
export type BillTextFields = { text?: string | null; textVersion?: string | null; officialTitle?: string | null; textRead?: boolean };
const str = (v: unknown) => String(v ?? "").trim();

export const BODY_SECTION_SEP = "\n\u2029\n";
export const TEXT_MAX_CHARS = 3_000_000; // read at most this much text (the largest omnibus bills run 2–3 M)
const XML_DROP_BLOCKS = /<(toc|short-title|official-title|form|metadata|dublinCore|preamble|endorsement|attestation|distribution-code|legis-num)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const SECTION_SKIP_HEADER = /^\s*(?:short title|table of contents|short title[;,]? table of contents|short titles?)\b/i;
const decodeEntities = (t: string) => t
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const flat = (x: string) => decodeEntities(x.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
export function billTextFromXml(xml: string | null | undefined): string {
  let t = String(xml || "");
  if (!/<(?:legis-body|resolution-body|engrossed-amendment-body|amendment-body)\b/i.test(t)) return "";
  t = t.replace(/<!--[\s\S]*?-->/g, " ").replace(/<\?[\s\S]*?\?>/g, " ").replace(/<!DOCTYPE[^>]*>/gi, " ").replace(XML_DROP_BLOCKS, " ");
  const start = t.search(/<(?:legis-body|resolution-body|engrossed-amendment-body|amendment-body)\b/i);
  if (start > 0) t = t.slice(start);
  const out: string[] = [];
  let total = 0;
  for (const chunk of t.split(/(?=<section\b)/i)) {
    const header = chunk.match(/<header\b[^>]*>([\s\S]*?)<\/header>/i);
    if (/^<section\b/i.test(chunk) && header && SECTION_SKIP_HEADER.test(flat(header[1]))) continue;
    // A sentence naming the act ("This Act may be cited as the …") is its label, not its effect.
    let body = flat(chunk);
    if (/may be cited as/i.test(body)) body = body.split(/(?<=\.)\s+/).filter((x) => !/\bmay be cited as\b/i.test(x)).join(" ").trim();
    if (body.length < 20) continue;
    if (total + body.length > TEXT_MAX_CHARS) break;
    out.push(body);
    total += body.length;
  }
  return out.join(BODY_SECTION_SEP);
}
export const bodySections = (text: string | null | undefined): string[] =>
  String(text || "").split(BODY_SECTION_SEP).map((x) => x.trim()).filter(Boolean);

export function pickTextVersion(list: any): { type: string; date: string; xmlUrl: string } | null {
  const vs: any[] = Array.isArray(list?.textVersions) ? list.textVersions : [];
  const withXml = vs.map((v) => {
    const f = (Array.isArray(v?.formats) ? v.formats : []).find((x: any) => /xml/i.test(str(x?.type)) || /\.xml$/i.test(str(x?.url)));
    return f ? { type: str(v.type), date: str(v.date), xmlUrl: str(f.url) } : null;
  }).filter(Boolean) as Array<{ type: string; date: string; xmlUrl: string }>;
  if (!withXml.length) return null;
  const enrolled = withXml.find((v) => /^enrolled/i.test(v.type));
  return enrolled || withXml.slice().sort((a, b) => a.date.localeCompare(b.date)).pop()!;
}
export function govinfoXmlUrl(url: string): string | null {
  const m = str(url).match(/(BILLS-\d+[a-z]+\d+[a-z]+)\.xml$/i);
  return m ? `https://www.govinfo.gov/content/pkg/${m[1]}/xml/${m[1]}.xml` : null;
}

// The text-first fields from stored parts: the newest official long title, and
// the bill's own text (billTextFromXml) when the GovInfo XML was read.
export function textFromResponses(responses: TextPart[] | null | undefined): BillTextFields {
  const rs = responses || [];
  const ok = (part: string) => rs.find((x) => x.part === part && x.body != null && x.http_status && x.http_status >= 200 && x.http_status < 300);
  const out: BillTextFields = { textRead: rs.some((x) => x.part === "text" && x.http_status != null) };
  try {
    const titles: any[] = JSON.parse(ok("titles")?.body || "{}")?.titles || [];
    const off = titles.filter((t) => /^official title/i.test(str(t?.titleType)) && str(t?.title))
      .sort((a, b) => str(a.updateDate).localeCompare(str(b.updateDate))).pop();
    if (off) out.officialTitle = str(off.title);
  } catch { /* no title list */ }
  const xml = ok("text_xml")?.body;
  if (xml) {
    const text = billTextFromXml(xml);
    if (text) out.text = text;
    try { const v = pickTextVersion(JSON.parse(ok("text")?.body || "{}")); if (v) out.textVersion = `${v.type}${v.date ? ` (${v.date.slice(0, 10)})` : ""}`; } catch { /* no list */ }
    const ot = xml.match(/<official-title\b[^>]*>([\s\S]*?)<\/official-title>/i);
    if (ot && !out.officialTitle) out.officialTitle = flat(ot[1]);
  }
  return out;
}

// ── Reading text for topics: boilerplate and section counts ─────────────────
const BOILERPLATE: RegExp[] = [
  // Agency, office and committee names: "Secretary of Defense", "Committee on Appropriations".
  /\b(?:(?:Deputy|Assistant|Under) )?(?:Department|Secretary|Office|Committee|Subcommittee|Administrator|Director|Inspector General)s? (?:of|on|for) (?:the )?[A-Z][A-Za-z,]*(?: (?:and |of |the |on )?[A-Z][A-Za-z]*)*/g,
  /\b(?:section|sec\.|title|subtitle|chapter|paragraph|subsection|clause) [0-9]+[A-Za-z]?(?:\([0-9A-Za-z]+\))*/gi,
  /\b(?:as appropriate|appropriate congressional committees|such sums as may be necessary|good faith|in accordance with)\b/gi,
];
export function stripBoilerplate(text: string): string {
  let t = String(text || "");
  for (const re of BOILERPLATE) t = t.replace(re, " ");
  return t;
}
// Short bills (up to SHORT_BILL_SECTIONS): at least half the sections. Longer
// bills: at least LONG_BILL_MIN_SECTIONS sections or LONG_BILL_SHARE of them,
// whichever is more.
export const SHORT_BILL_SECTIONS = 10;
export const LONG_BILL_MIN_SECTIONS = 5;
export const LONG_BILL_SHARE = 0.1;
export function sectionsNeeded(n: number): number {
  if (n <= SHORT_BILL_SECTIONS) return Math.max(1, Math.ceil(n / 2));
  return Math.max(LONG_BILL_MIN_SECTIONS, Math.ceil(n * LONG_BILL_SHARE));
}

