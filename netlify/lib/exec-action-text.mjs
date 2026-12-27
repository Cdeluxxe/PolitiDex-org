// exec-action-text.mjs — structured full text for an executive action, from the
// Federal Register API, with a graceful fall back to the seeded record.
//
//   1. GET https://www.federalregister.gov/api/v1/documents/<doc>.json
//      gives the document record, including raw_text_url.
//   2. GET raw_text_url gives the GPO full text (a <pre> block).
//   3. The text is split into its sections ("Section 1. Purpose.", "Sec. 2. …"),
//      or, for a proclamation written without sections, into its numbered
//      preamble paragraphs and operative clauses. Signature and filing
//      boilerplate is trimmed. An unnumbered memorandum keeps its paragraphs.
//
// Every failure (no document number, offline, timeout, non-200, unparseable) returns
// null, and the page renders from the seeded description instead. Results are cached
// in memory for the life of the function instance so repeat views do not refetch.

const FR_DOC_API = "https://www.federalregister.gov/api/v1/documents/";
const cache = new Map();
const CACHE_MAX = 200;

export function clearExecTextCache() { cache.clear(); }

function decodeEntities(s) {
  return String(s)
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}

// Turn the GPO text file into plain lines.
export function plainTextFromFrFile(raw) {
  let s = String(raw || "");
  const pre = /<pre>([\s\S]*?)<\/pre>/i.exec(s);
  if (pre) s = pre[1];
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  return s.replace(/\u0000/g, " ").replace(/``/g, "“").replace(/''/g, "”");
}

// Split plain text into sections. Lines inside a section are unwrapped into
// paragraphs. Returns [] when the document has no numbered sections.
export function splitFrSections(plain) {
  const lines = String(plain || "").split(/\r?\n/);
  const headRe = /^\s*(?:Section|Sec\.)\s+(\d+[A-Za-z]?)\.\s*(.*)$/;
  const sections = [];
  let cur = null;
  for (const line of lines) {
    if (/^\s*\[\[Page \d+\]\]\s*$/.test(line)) continue;
    const m = headRe.exec(line);
    if (m) {
      cur = { number: m[1], heading: "", lines: [m[2] || ""] };
      sections.push(cur);
      continue;
    }
    if (cur) cur.lines.push(line);
  }
  return sections.map((sec) => {
    const paras = [];
    let buf = [];
    for (const l of sec.lines) {
      if (!l.trim()) { if (buf.length) { paras.push(buf.join(" ")); buf = []; } continue; }
      buf.push(l.trim().replace(/\s+/g, " "));
    }
    if (buf.length) paras.push(buf.join(" "));
    let body = paras.join("\n\n");
    // "Purpose. The privilege…" — the first sentence fragment ending in a period,
    // short, is the section heading.
    const h = /^([A-Z][^.]{0,90}\.)\s+([\s\S]*)$/.exec(paras[0] || "");
    let heading = "";
    if (h && h[1].split(/\s+/).length <= 12) {
      heading = h[1].replace(/\.$/, "");
      paras[0] = h[2];
      body = paras.join("\n\n");
    }
    return { kind: "section", number: sec.number, heading, paragraphs: paras.filter(Boolean), text: body.trim() };
  }).filter((s) => s.text || s.heading);
}

// ── Boilerplate ────────────────────────────────────────────────────────────
// The GPO text ends with the signature block and the Federal Register filing
// line. Left in, they land inside the last section. Cut from the first such
// marker that starts a line.
const BOILER_LINE = /^\s*(?:\(Presidential Sig|THE WHITE HOUSE,?\s*$|\[FR Doc\.|Billing code\b|IN WITNESS WHEREOF\b)/i;

export function stripFrBoilerplate(plain) {
  const lines = String(plain || "").split(/\r?\n/);
  const at = lines.findIndex((l) => BOILER_LINE.test(l));
  return (at < 0 ? lines : lines.slice(0, at)).join("\n");
}

// A page break is printed with blank lines around it, which would split a
// paragraph mid-sentence. Drop the marker and those surrounding blank lines
// when the text before it does not end a sentence or a colon.
export function joinAcrossPageBreaks(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\[\[Page \d+\]\]\s*$/.test(lines[i])) { out.push(lines[i]); continue; }
    let j = out.length - 1;
    while (j >= 0 && !out[j].trim()) j--;
    const prev = j >= 0 ? out[j].trim() : "";
    let k = i + 1;
    while (k < lines.length && !lines[k].trim()) k++;
    const next = k < lines.length ? lines[k].trim() : "";
    const continues = prev && !/[.:;”"]$/.test(prev) && next && !/^(\(|\d{1,2}\.|Section\b|Sec\.|ANNEX\b)/.test(next);
    if (continues) { out.length = j + 1; i = k - 1; }
  }
  return out;
}

function unwrap(lines) {
  const paras = [];
  let buf = [];
  for (const l of joinAcrossPageBreaks(lines)) {
    if (/^\s*\[\[Page \d+\]\]\s*$/.test(l)) continue;
    if (!l.trim()) { if (buf.length) { paras.push(buf.join(" ")); buf = []; } continue; }
    buf.push(l.trim().replace(/\s+/g, " "));
  }
  if (buf.length) paras.push(buf.join(" "));
  return paras;
}

function finishPart(kind, number, lines) {
  let paras = unwrap(lines);
  // Drop a trailing annex that belongs to the document, not to this clause.
  const annex = paras.findIndex((x) => /^ANNEX(?:\s+[IVXLC]+|\s+\d+)?\s*$/i.test(x));
  if (annex >= 0) paras = paras.slice(0, annex);
  let heading = "";
  if (kind === "section") {
    const h = /^([A-Z][^.]{0,90}\.)\s+([\s\S]*)$/.exec(paras[0] || "");
    if (h && h[1].split(/\s+/).length <= 12) {
      heading = h[1].replace(/\.$/, "");
      paras[0] = h[2];
    }
  }
  paras = paras.filter(Boolean);
  return { kind, number: String(number), heading, paragraphs: paras, text: paras.join("\n\n").trim() };
}

// ── Proclamations ──────────────────────────────────────────────────────────
// A proclamation is usually not written in "Sec." sections. Its preamble is a
// run of numbered paragraphs ("1.", "2.", …) and, after "NOW, THEREFORE", its
// operative clauses are numbered in parentheses ("(1)", "(2)", …). Both are
// returned, each tagged with its kind, so a citation of "Paragraph 14" and one
// of "clause (3)" land on different parts.
export function splitProclamationParts(plain) {
  const lines = stripFrBoilerplate(plain).split(/\r?\n/);
  const therefore = lines.findIndex((l) => /NOW,?\s*THEREFORE/i.test(l));
  const parts = [];
  // Preamble paragraphs.
  const preEnd = therefore < 0 ? lines.length : therefore;
  let cur = null;
  let expect = 1;
  const paras = [];
  for (let i = 0; i < preEnd; i++) {
    const m = /^\s*(\d{1,2})\.\s+(.*)$/.exec(lines[i]);
    if (m && Number(m[1]) === expect) {
      cur = { number: m[1], lines: [m[2]] };
      paras.push(cur);
      expect++;
      continue;
    }
    if (cur) cur.lines.push(lines[i]);
  }
  for (const x of paras) parts.push(finishPart("paragraph", x.number, x.lines));
  // Operative clauses.
  if (therefore >= 0) {
    const clauses = [];
    cur = null;
    expect = 1;
    for (let i = therefore; i < lines.length; i++) {
      if (/^\s*ANNEX(?:\s+[IVXLC]+|\s+\d+)?\s*$/i.test(lines[i]) && clauses.length) break;
      const m = /^\s*\((\d{1,2})\)\s*(.*)$/.exec(lines[i]);
      // A clause opens with a capital or a quote; a lowercase "(1) entry," is a
      // list item inside a clause, not a clause.
      if (m && Number(m[1]) === expect && (!m[2] || /^[A-Z“"(]/.test(m[2]))) {
        cur = { number: m[1], lines: [m[2]] };
        clauses.push(cur);
        expect++;
        continue;
      }
      if (cur) cur.lines.push(lines[i]);
    }
    for (const x of clauses) parts.push(finishPart("clause", x.number, x.lines));
    // An operative proclamation with no numbered clauses is still one part.
    if (!clauses.length) {
      const body = finishPart("operative", "", lines.slice(therefore));
      if (body.text) parts.push(body);
    }
  }
  return parts.filter((x) => x.text || x.heading);
}

// Unnumbered memoranda and letters: the body paragraphs, after the heading
// block, with the signature removed. Returned as one "text" part list.
export function splitPlainParagraphs(plain) {
  const paras = unwrap(stripFrBoilerplate(plain).split(/\r?\n/));
  // The body starts after the "Memorandum for <addressee>" line.
  let from = paras.findIndex((x) => /^Memorandum for\b/i.test(x));
  if (from < 0) from = paras.findIndex((x) => /^Memorandum of\b/i.test(x));
  const body = from >= 0 ? paras.slice(from + 1) : paras;
  return body.filter((x) => !/^[\[_]/.test(x) && !/^(?:Presidential Documents|Federal Register|From the Federal Register|Title 3\b|The President$)/i.test(x) && !/^Memorandum (?:for|of)\b/i.test(x));
}

// The structured breakdown of one document's plain text:
//   { structure: "sections" | "proclamation" | "paragraphs" | "none", parts: [...] }
export function splitExecDocument(plain) {
  const clean = stripFrBoilerplate(plain);
  const sections = splitFrSections(clean).map((s) => {
    const paras = [];
    for (const para of s.paragraphs) {
      const cut = para.search(/\s(?:\(Presidential Sig|\[FR Doc)/);
      paras.push(cut >= 0 ? para.slice(0, cut).trim() : para);
    }
    const kept = paras.filter(Boolean);
    return { ...s, paragraphs: kept, text: kept.join("\n\n").trim() };
  });
  if (sections.length) return { structure: "sections", parts: sections };
  const isProc = /\bProclamation\s+\d+/i.test(String(plain || "").slice(0, 3000)) || /NOW,?\s*THEREFORE/i.test(plain);
  if (isProc) {
    const parts = splitProclamationParts(clean);
    if (parts.length) return { structure: "proclamation", parts };
  }
  const paras = splitPlainParagraphs(clean);
  if (paras.length) {
    return { structure: "paragraphs", parts: paras.map((t, i) => ({ kind: "text", number: String(i + 1), heading: "", paragraphs: [t], text: t })) };
  }
  return { structure: "none", parts: [] };
}

async function fetchWithTimeout(fetchImpl, url, ms) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  try {
    return await fetchImpl(url, { signal: ctrl ? ctrl.signal : undefined, headers: { accept: "*/*" } });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// Returns { documentNumber, title, abstract, citation, htmlUrl, sections } or null.
export async function fetchExecActionText(documentNumber, opts = {}) {
  const doc = String(documentNumber || "").trim();
  if (!/^\d{2,4}-\d+$/.test(doc)) return null;
  if (cache.has(doc)) return cache.get(doc);
  const fetchImpl = opts.fetch || globalThis.fetch;
  const timeout = opts.timeoutMs || 3500;
  let result = null;
  try {
    const meta = await fetchWithTimeout(fetchImpl, FR_DOC_API + encodeURIComponent(doc) + ".json", timeout);
    if (meta && meta.ok) {
      const j = await meta.json();
      result = {
        documentNumber: doc,
        title: j.title || "",
        abstract: j.abstract || "",
        citation: j.citation || "",
        htmlUrl: j.html_url || "",
        sections: [],
      };
      const rawUrl = j.raw_text_url || "";
      if (/^https:\/\/(?:www\.)?federalregister\.gov\//.test(rawUrl)) {
        const txt = await fetchWithTimeout(fetchImpl, rawUrl, timeout);
        if (txt && txt.ok) {
          const doc = splitExecDocument(plainTextFromFrFile(await txt.text()));
          result.sections = doc.parts;
          result.structure = doc.structure;
        }
      }
    }
  } catch (e) {
    result = null;
  }
  if (cache.size >= CACHE_MAX) cache.clear();
  // Cache misses too, briefly, so an outage does not slow every request; simplest
  // is to cache only successes and let failures retry.
  if (result) cache.set(doc, result);
  return result;
}
