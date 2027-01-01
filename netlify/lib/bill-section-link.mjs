// ─────────────────────────────────────────────────────────────────────────────
// bill-section-link.mjs — verified section deep-links for bill topic cards
// ─────────────────────────────────────────────────────────────────────────────
// Pure, deterministic helper shared by scripts/gen-bill-docs.mjs and tests.
// Never fabricates a URL: only accepts a verified https:// sourceUrl already
// recorded on the mapping or bill, and appends a W3C Scroll-To-Text-Fragment
// (#:~:text=...) ONLY when the URL is a full-text HTML bill page and a clean
// section, title, or division citation is present.

const UTAH_ENROLLED_XML = /^https:\/\/le\.utah\.gov\/(?:~\d{4}(?:S\d+)?\/bills\/xmlEnrolled|Session\/\d{4}(?:S\d+)?\/bills\/enrolled)\/[HS][A-Z]*\d+\.xml$/i;
export function isUtahEnrolledXml(url) {
  return UTAH_ENROLLED_XML.test(String(url || "").trim().split("#")[0].split("?")[0]);
}

export function isBillTextUrl(url) {
  const u = String(url || "").trim();
  if (!/^https:\/\//i.test(u)) return false;
  const base = u.split("#")[0].split("?")[0];
  return (
    /^https:\/\/www\.govinfo\.gov\/content\/pkg\/[^/]+\/html\/[^/]+\.html?$/i.test(base) ||
    /^https:\/\/www\.congress\.gov\/bill\/[^#?]+\/text(?:\/[^#?]*)?$/i.test(base) ||
    /^https:\/\/le\.utah\.gov\/~[^#?]+\/bills\/[^#?]+\.html?$/i.test(base)
  );
}

const STATUTE_PREFIX = /\b(?:amends?|amendment\s+to|under|pursuant\s+to|of|in|see|as\s+with|same\s+text(?:\s+and\s+side)?\s+as|matching|H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.|H\.Con\.Res\.|S\.Con\.Res\.|P\.L\.|Pub\.?\s*L\.?|U\.S\.C\.|C\.F\.R\.)\s*$/i;
const STATUTE_SUFFIX = /^\s+of\s+(?:the\s+(?:Social|Civil|Higher|Clean|Internal|Immigration|Communications|Housing|Public|Elementary|Food|Fair|Voting|Americans|Patient|Affordable|Bipartisan|National|Federal|Pesticide|Agricultural|Energy|Homeland|Foreign|Bank|Securities|Investment|Federal|Education|Omnibus|Consolidated|Defense|John|James|William|Richard|Robert|Matthew|Laken)|Title\s|chapter\s|part\s|subtitle\s|Public\s+Law\s|\d+\s+U\.S\.C\.)/i;

function matchCitation(raw) {
  const s = String(raw || "").replace(/\s+/g, " ").trim();
  if (!s) return null;

  // 1. Section (most specific — preferred over Title/Division when both appear).
  const secRe = /\b(Secs?\.?|Section)\s+(\d+[A-Za-z0-9]*(?:\([a-z0-9]+\))?)(?:\s*[-\u2013\u2014]\s*(\d+[A-Za-z0-9]*))?/gi;
  let m;
  while ((m = secRe.exec(s))) {
    const before = s.slice(Math.max(0, m.index - 32), m.index);
    const after = s.slice(m.index + m[0].length, m.index + m[0].length + 60);
    if (STATUTE_PREFIX.test(before)) continue;
    if (m.index > 30 && STATUTE_SUFFIX.test(after)) continue;
    const num = m[2];
    const endNum = m[3] || "";
    const baseNum = num.replace(/\([a-z0-9]+\)$/i, "");
    const label = endNum ? `Secs. ${num}\u2013${endNum}` : `Sec. ${num}`;
    return { kind: "sec", label, fragment: `SEC. ${baseNum}.` };
  }

  // 2. Title (Roman numeral or integer).
  const titleRe = /\bTitle\s+([IVXLC]+|\d+)\b/gi;
  while ((m = titleRe.exec(s))) {
    const before = s.slice(Math.max(0, m.index - 28), m.index);
    const after = s.slice(m.index + m[0].length, m.index + m[0].length + 60);
    if (STATUTE_PREFIX.test(before)) continue;
    if (STATUTE_SUFFIX.test(after)) continue;
    // Guard against "Title 10 U.S.C." / "Title 42" statutory references.
    if (/^\d+$/.test(m[1]) && /^\s*(?:U\.S\.C\.|United\s+States\s+Code|,\s*United\s+States\s+Code)/i.test(after)) continue;
    const num = m[1].toUpperCase();
    return { kind: "title", label: `Title ${num}`, fragment: `TITLE ${num}` };
  }

  // 3. Division (single uppercase letter).
  const divRe = /\bDivision\s+([A-Z])\b/g;
  while ((m = divRe.exec(s))) {
    const before = s.slice(Math.max(0, m.index - 28), m.index);
    if (STATUTE_PREFIX.test(before)) continue;
    const letter = m[1].toUpperCase();
    return { kind: "division", label: `Division ${letter}`, fragment: `DIVISION ${letter}` };
  }

  return null;
}

export function extractSectionCitation(rationale, refs) {
  if (Array.isArray(refs) && refs.length) {
    const fromRefs = matchCitation(refs.join("; "));
    if (fromRefs) return fromRefs;
  }
  return matchCitation(rationale);
}

// Joint resolutions enacted as one unnumbered resolving clause have no section
// to cite. Each entry was checked against its official text: the citation names
// that clause and the deep link opens at its operative words. Keep in step with
// bdSectionDeepLink in bill-detail.js.
const SINGLE_CLAUSE = {
  // H.J.Res. 142 (119th Congress), Public Law 119-78, 140 Stat. 747.
  "https://www.govinfo.gov/content/pkg/PLAW-119publ78/html/PLAW-119publ78.htm": "That the Congress disapproves",
};

export function buildSectionDeepLink(sourceUrl, rationale, refs) {
  const raw = String(sourceUrl || "").trim();
  if (!/^https:\/\//i.test(raw)) return null;
  const clause = SINGLE_CLAUSE[raw.split("#")[0]];
  const cite = clause
    ? { kind: "clause", label: "Resolving clause", fragment: clause }
    : extractSectionCitation(rationale, refs);
  const isText = isBillTextUrl(raw);
  const url = isText && cite && cite.fragment && !raw.includes("#")
    ? `${raw}#:~:text=${encodeURIComponent(cite.fragment)}`
    : raw;
  return {
    url,
    ref: cite ? cite.label : "",
    isText,
  };
}

export function sourceLinkLabel(ref, isText) {
  const r = String(ref || "").trim();
  if (isText) return r ? `Read ${r} in bill text` : "Read in bill text";
  return r ? `View official source (${r})` : "View official source";
}
