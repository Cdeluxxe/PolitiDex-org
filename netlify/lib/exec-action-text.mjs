// exec-action-text.mjs — structured full text for an executive action, from the
// Federal Register API, with a graceful fall back to the seeded record.
//
//   1. GET https://www.federalregister.gov/api/v1/documents/<doc>.json
//      gives the document record, including raw_text_url.
//   2. GET raw_text_url gives the GPO full text (a <pre> block).
//   3. The text is split into its sections ("Section 1. Purpose.", "Sec. 2. …").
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
    return { number: sec.number, heading, paragraphs: paras.filter(Boolean), text: body.trim() };
  }).filter((s) => s.text || s.heading);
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
        if (txt && txt.ok) result.sections = splitFrSections(plainTextFromFrFile(await txt.text()));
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
