// Text formatting for the server-rendered crawl summaries.

export function clean(v) {
  return String(v ?? "").replace(/\s+/g, " ").trim();
}

// Shorten at a sentence boundary when one is reasonably close, otherwise at a
// word boundary. The result never ends in the middle of a word.
export function clip(v, max) {
  const s = clean(v);
  if (s.length <= max) return s;
  const limit = Math.max(1, max - 1);
  const head = s.slice(0, limit + 1);
  let sentence = -1;
  const re = /[.!?]["”’')\]]?(?=\s)/g;
  let m;
  while ((m = re.exec(head))) {
    const end = m.index + m[0].length;
    if (end > limit) break;
    const before = head.slice(0, m.index + 1);
    if (/\b(?:[A-Z]|Mr|Mrs|Ms|Dr|St|Sen|Rep|Gov|U\.S|Jr|Sr|No|vs)\.$/.test(before)) continue;
    sentence = end;
  }
  let cut;
  if (sentence >= Math.floor(max * 0.5)) cut = s.slice(0, sentence);
  else {
    const space = head.lastIndexOf(" ");
    if (space > 0) cut = s.slice(0, space);
    else {
      const next = s.indexOf(" ");
      if (next < 0) return s;
      cut = s.slice(0, next);
    }
  }
  cut = cut.replace(/[\s,;:\-–—]+$/u, "");
  cut = cut.replace(/[.…\s]+$/u, "") .trim();
  return cut + "…";
}

// Returns the speaker's words when the whole entry consists of quoted passages.
// Narration outside the quotation marks means the entry is a description.
export function quotedContent(v) {
  let s = clean(v);
  if (!s) return "";
  // Transcript excerpts sometimes append "[Video: “..."]"; keep the spoken part.
  s = s.replace(/\[\s*Video\s*:\s*((?:“[^”]*”|"[^"]*"))\s*\]/gi, " … $1");
  const re = /“([^”]+)”|"([^"]+)"/g;
  const parts = [];
  let outside = "";
  let last = 0;
  let m;
  while ((m = re.exec(s))) {
    outside += s.slice(last, m.index);
    parts.push(clean(m[1] ?? m[2]));
    last = m.index + m[0].length;
  }
  outside += s.slice(last);
  if (!parts.length) return "";
  if (!/^[\s.,;:…\-–—]*$/.test(outside)) return "";
  return parts.join(" … ");
}

function escapeRe(s) {
  return String(s).replace(/[.*+?^$|()[\]\\{}]/g, "\\$&");
}

// Quoted press-release text can still be written about the politician.
export function describesPerson(v, name) {
  const s = clean(v).replace(/^[“"]+/, "");
  if (/^(?:he|she|his|her)\b/i.test(s)) return true;
  const full = clean(name);
  if (!full) return false;
  const words = full.split(" ").filter((w) => !/^(?:jr\.?|sr\.?|ii|iii|iv|md)$/i.test(w));
  const last = words[words.length - 1] || "";
  if (last.length < 2) return false;
  const has = (n) => new RegExp("(?<![\\p{L}\\p{N}])" + escapeRe(n) + "(?![\\p{L}\\p{N}])", "u").test(s);
  // Match the surname as written, so a common word like "strong" is not enough.
  return has(full) || has(last) || has(last.toUpperCase());
}

function explicit(obj, field) {
  if (!obj || typeof obj !== "object") return null;
  if (obj.verbatim === false || obj.isVerbatim === false) return { no: true };
  if (typeof obj.verbatimQuote === "string" && clean(obj.verbatimQuote)) return { text: clean(obj.verbatimQuote) };
  if (typeof obj.quote === "string" && clean(obj.quote)) return { text: clean(obj.quote) };
  if (obj.verbatim === true || obj.isVerbatim === true || obj.kind === "verbatim" || obj.kind === "quote" || obj.textType === "verbatim" || obj.textType === "quote") {
    const t = clean(obj[field]);
    if (t) return { text: t };
  }
  return null;
}

// Descriptions may contain quoted passages written about the politician by
// their office. Keep the wording, but remove the quotation marks around it.
export function plainDescription(v, name) {
  const whole = clean(v);
  if (describesPerson(whole, name) && quotedContent(whole)) return quotedContent(whole);
  return whole
    .replace(/“([^”]+)(?:”|$)|"([^"]+)(?:"|$)/g, (match, curly, straight) => {
      const inner = curly ?? straight ?? "";
      return describesPerson(inner, name) ? inner : match;
    })
    .trim();
}

// Decide from the current record whether it carries the politician's own words.
// When the source data replaces a summary with a verbatim quote, the next
// generated shard marks that entry as a quote automatically.
export function verbatimFrom(record, field, name) {
  if (!record || typeof record !== "object") return "";
  const ex = explicit(record, field);
  if (ex && ex.no) return "";
  const q = ex && ex.text ? (quotedContent(ex.text) || ex.text) : quotedContent(record[field]);
  if (!q || describesPerson(q, name)) return "";
  return q;
}

function billRe(number) {
  const n = clean(number);
  if (!n) return null;
  const parts = n.match(/[A-Za-z]+|\d+/g) || [];
  if (!parts.length) return null;
  return new RegExp("(?<![A-Za-z0-9])" + parts.map(escapeRe).join("[\\s.]*") + "(?![A-Za-z0-9])", "i");
}

export function mentionsBill(title, number) {
  const re = billRe(number);
  return !!re && re.test(clean(title));
}

// The renderer prints the bill number first. Remove a repeated leading number,
// or use the bill's stored title when a procedural description repeats it.
export function voteTitle(title, number, docTitle) {
  const t = clean(title).replace(/^(A bill)\s+a bill\b/i, "$1");
  const n = clean(number);
  if (!n || !t) return t;
  const re = billRe(n);
  const m = re && re.exec(t);
  if (!m) return t;
  const doc = clean(docTitle);
  const usableDoc = doc && !mentionsBill(doc, n) ? doc : "";
  if (m.index === 0) {
    const rest = t.slice(m[0].length).replace(/^[\s,;:·–—-]+/, "").trim();
    if (!rest) return usableDoc;
    if (!mentionsBill(rest, n)) return rest;
  }
  if (usableDoc) return usableDoc;
  return t.replace(new RegExp(billRe(n).source, "gi"), "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s*,\s*,/g, ",")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:)])/g, "$1")
    .trim();
}
