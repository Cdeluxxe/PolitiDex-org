// Match supporting evidence against citations already on the same card.
export const YOUTUBE_TIME_TOLERANCE = 60;

function seconds(v) {
  if (v == null || v === "") return null;
  const s = String(v).trim().toLowerCase();
  if (/^\d+(?:\.\d+)?s?$/.test(s)) return Math.floor(parseFloat(s));
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(s);
  if (m && (m[1] || m[2] || m[3])) return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
  return null;
}

export function parseCitationUrl(value) {
  if (!value) return null;
  let u;
  try { u = new URL(String(value).trim()); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  let id = null;
  if (host === "youtu.be") id = u.pathname.split("/").filter(Boolean)[0] || null;
  else if (host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtube-nocookie.com" || host.endsWith(".youtube-nocookie.com")) {
    const parts = u.pathname.split("/").filter(Boolean);
    if (u.pathname.replace(/\/$/, "") === "/watch") id = u.searchParams.get("v");
    else if (["shorts", "embed", "live", "v"].includes(parts[0])) id = parts[1] || null;
  }
  const hash = u.hash.replace(/^#/, "");
  const hp = new URLSearchParams(hash);
  if (id) {
    let time = null;
    for (const t of [u.searchParams.get("t"), u.searchParams.get("start"), hp.get("t"), hp.get("start")]) {
      time = seconds(t);
      if (time != null) break;
    }
    return { video: id, time };
  }
  const params = [...u.searchParams.entries()].filter(([k]) => !/^utm_/i.test(k) && !["fbclid", "gclid"].includes(k.toLowerCase()));
  params.sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv));
  const query = new URLSearchParams(params).toString();
  return { url: host + (u.port ? ":" + u.port : "") + u.pathname.replace(/\/$/, "") + (query ? "?" + query : "") };
}

export function sameCitationSource(a, b) {
  const x = parseCitationUrl(a), y = parseCitationUrl(b);
  if (!x || !y) return false;
  if (x.video || y.video) {
    if (!x.video || x.video !== y.video) return false;
    // A link without a timestamp still cites the whole video; the quote decides.
    if (x.time == null || y.time == null) return true;
    return Math.abs(x.time - y.time) <= YOUTUBE_TIME_TOLERANCE;
  }
  return x.url === y.url;
}

function quoteWords(value) {
  let s = String(value ?? "").normalize("NFKC").toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\[[^\]]*\]/g, " ");
  s = s.replace(/\bgotta\b/g, "got to").replace(/\bgonna\b/g, "going to").replace(/\bwanna\b/g, "want to");
  const out = [];
  for (const w of s.match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?/gu) || []) {
    if (w === "uh" || w === "um" || w === "er") continue;
    if (out[out.length - 1] === w) continue;
    out.push(w);
  }
  return out;
}

function overlap(a, b) {
  if (!a.length || !b.length) return false;
  const x = a.join(" "), y = b.join(" ");
  if (x === y) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length < 4) return false;
  if ((" " + long.join(" ") + " ").includes(" " + short.join(" ") + " ")) return true;

  // Different captions of the same passage, or quotes that start and end at
  // different points in it. Require a substantial run of shared words.
  let best = 0;
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        cur[j] = prev[j - 1] + 1;
        if (cur[j] > best) best = cur[j];
      }
    }
    prev = cur;
  }
  return best >= 8 || (best >= 6 && best >= short.length * 0.6);
}

export function sameCitationQuote(a, b) {
  const x = quoteWords(a), y = quoteWords(b);
  if (!x.length || !y.length) return false;
  if (overlap(x, y)) return true;
  const parts = (v) => String(v ?? "").split(/\.{3,}|…/).map(quoteWords).filter((p) => p.length);
  for (const [whole, raw] of [[x, b], [y, a]]) {
    const ps = parts(raw);
    if (ps.length > 1 && ps.some((p) => p.length >= 4 && overlap(whole, p))) return true;
  }
  return false;
}

export function citationAlreadyPresent(url, quote, citations) {
  return (citations || []).find((c) => {
    if (!c || typeof c !== "object" || Array.isArray(c)) return false;
    const source = c.sourceUrl ?? c.source_url ?? c.link ?? c.url;
    const text = c.quote || c.excerpt;
    return sameCitationSource(url, source) && sameCitationQuote(quote, text);
  }) || null;
}

/** Normalize case, whitespace and punctuation while retaining distinct wording. */
export function normalizedEvidenceQuote(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase()
    .replace(/\u00ad/g, "")
    .replace(/['’‘]/g, "")
    .replace(/[\p{P}\p{S}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const TRAILING_FILLER = /(?:\s+(?:right|you know|okay|ok))+$/;

function duplicateQuoteKey(value) {
  let s = normalizedEvidenceQuote(value)
    .replace(/\bgonna\b/g, "going to")
    .replace(/\bwanna\b/g, "want to")
    .replace(/\bgotta\b/g, "got to");
  s = s.replace(TRAILING_FILLER, "").trim();
  return s;
}

function ellipsisParts(value) {
  return String(value ?? "").split(/\.{3,}|…/).map(duplicateQuoteKey).filter(Boolean);
}

/** Same quote after case, punctuation, whitespace, caption contractions and a trailing filler tag. */
export function sameNormalizedQuote(a, b) {
  const x = duplicateQuoteKey(a);
  const y = duplicateQuoteKey(b);
  if (!x || !y) return false;
  if (x === y) return true;
  if (ellipsisParts(a).includes(y) || ellipsisParts(b).includes(x)) return true;
  // The incoming quote is already inside a longer stored citation.
  // A longer incoming quote that adds words is additional evidence.
  const incomingWords = x.split(" ").length;
  if (incomingWords >= 6 && (" " + y + " ").includes(" " + x + " ")) return true;
  return false;
}

export function normalizedCitationPresent(url, quote, citations) {
  return (citations || []).find((c) => {
    if (!c || typeof c !== "object" || Array.isArray(c)) return false;
    const source = c.sourceUrl ?? c.source_url ?? c.link ?? c.url;
    const text = c.quote || c.excerpt;
    return sameCitationSource(url, source) && sameNormalizedQuote(quote, text);
  }) || null;
}
