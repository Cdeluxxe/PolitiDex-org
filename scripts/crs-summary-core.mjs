// ─────────────────────────────────────────────────────────────────────────────
// crs-summary-core.mjs — official CRS bill summaries, stripped and trimmed
// ─────────────────────────────────────────────────────────────────────────────
// The Congressional Research Service writes a plain-English summary of a federal
// bill. Congress.gov publishes it at GET /v3/bill/{congress}/{type}/{number}/summaries
// (CONGRESS_GOV_API_KEY, with CONGRESS_API_KEY accepted as an alias — the same
// names congress-sync-core.mjs and the voting-record ingest already use). The
// same text also sits in GovInfo's public BILLSTATUS XML (<summaries>), which
// scripts/gen-mandate-bills.mjs and scripts/fetch-mandate-bill-records.mjs already
// fetch without a key and then throw away.
//
// This module is the shared reading of that text: strip the HTML, pick the
// latest version, and cut a short blurb (with the rest available for "Read more").
// Nothing here scores, maps, or rewrites the prose. A bill with no CRS summary
// (most state measures; a federal bill CRS has not yet written up) yields null,
// and the title stays what the page already prints.
//
// Pure: no network, no filesystem.
// Citation helpers live here (not imported from gen-mandate-bills.mjs) so that
// file can import this one without a cycle. The two copies must stay in sync:
// tests cover both parseCitation exports.
const TYPES = {
  "H.R.": ["hr", "house-bill"], "S.": ["s", "senate-bill"],
  "H.J.Res.": ["hjres", "house-joint-resolution"], "S.J.Res.": ["sjres", "senate-joint-resolution"],
  "H.Res.": ["hres", "house-resolution"], "S.Res.": ["sres", "senate-resolution"],
  "H.Con.Res.": ["hconres", "house-concurrent-resolution"], "S.Con.Res.": ["sconres", "senate-concurrent-resolution"],
};
export function parseCitation(cit) {
  const m = /^(H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.|H\.Res\.|S\.Res\.|H\.Con\.Res\.|S\.Con\.Res\.)\s*(\d+)$/.exec(String(cit).trim());
  if (!m) throw new Error("bad citation: " + cit);
  return { type: m[1], num: m[2], code: TYPES[m[1]][0], slug: TYPES[m[1]][1] };
}
export function congressGovUrl(cit, congress) {
  const p = parseCitation(cit);
  return `https://www.congress.gov/bill/${congress}th-congress/${p.slug}/${p.num}`;
}

export const API = "https://api.congress.gov/v3";
export const BLURB_MAX = 420;
export const MORE_MAX = 2200;
export const TEXT_MAX = 6000;

export const apiKey = (env = process.env) =>
  String(env.CONGRESS_GOV_API_KEY || env.CONGRESS_API_KEY || "").trim();

export function billKey(congress, cit) {
  return `${Number(congress)}|${String(cit || "").replace(/\s+/g, " ").trim()}`;
}

export function summariesApiUrl(congress, cit) {
  const p = parseCitation(cit);
  return `${API}/bill/${Number(congress)}/${p.code}/${p.num}/summaries?format=json`;
}

export function billstatusUrl(congress, cit) {
  const p = parseCitation(cit);
  return `https://www.govinfo.gov/bulkdata/BILLSTATUS/${Number(congress)}/${p.code}/BILLSTATUS-${Number(congress)}${p.code}${p.num}.xml`;
}

export function sourcePageUrl(congress, cit) {
  return congressGovUrl(cit, Number(congress));
}

// Decode the entities Congress.gov and GovInfo actually use, after tags are gone.
export function decodeEntities(s) {
  return String(s || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(+d))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}
const safeChar = (n) => (n >= 1 && n <= 0x10ffff ? String.fromCodePoint(n) : " ");

// CRS summaries arrive as a few HTML paragraphs (and sometimes a list). Tags
// become paragraph or list breaks, not a single run-on line, so the blurb can
// start at the first real sentence rather than a heading glued to the next
// paragraph. The official wording is otherwise left alone.
export function stripHtml(s) {
  let t = String(s || "").replace(/<!\[CDATA\[|\]\]>/g, "");
  t = t.replace(/<\s*br\s*\/?>/gi, "\n");
  t = t.replace(/<\s*\/(p|div|h[1-6]|li|tr|blockquote)\s*>/gi, "\n");
  t = t.replace(/<\s*li\b[^>]*>/gi, "• ");
  t = t.replace(/<[^>]+>/g, " ");
  t = decodeEntities(t).replace(/\u00a0/g, " ");
  t = t.replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n");
  t = t.replace(/[ \t]{2,}/g, " ");
  t = t.replace(/\n{3,}/g, "\n\n");
  return t.replace(/^[ \t\n]+|[ \t\n]+$/g, "").trim();
}

// A first line that is only the bill's short title (CRS often leads with it in
// <strong>) is not a summary. Drop it so the blurb starts at "This bill…".
export function dropTitleLead(text, title) {
  const body = String(text || "").trim();
  if (!body) return "";
  const lead = body.split(/\n+/)[0].trim();
  const name = String(title || "").replace(/\s+/g, " ").trim();
  if (!name) return body;
  const flat = (s) => s.toLowerCase().replace(/[“”"'.]/g, "").replace(/\s+/g, " ").trim();
  if (flat(lead) === flat(name) || (lead.length <= 80 && flat(name).startsWith(flat(lead)))) {
    const rest = body.slice(lead.length).trim();
    return rest || body;
  }
  return body;
}

function cutAt(text, max) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const window = s.slice(0, max);
  const stop = Math.max(window.lastIndexOf(". "), window.lastIndexOf("? "), window.lastIndexOf("! "));
  if (stop >= Math.floor(max * 0.55)) return window.slice(0, stop + 1).trim();
  const sp = window.lastIndexOf(" ");
  return (sp > 60 ? window.slice(0, sp) : window).replace(/[\s,;:.-]+$/, "") + "…";
}

// The first one or two paragraphs, trimmed to BLURB_MAX at a sentence when possible.
export function blurbOf(text, title, max = BLURB_MAX) {
  const body = dropTitleLead(stripHtml(text), title);
  if (!body) return "";
  const paras = body.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  if (!paras.length) return "";
  let out = paras[0];
  if (out.length < Math.floor(max * 0.55) && paras[1]) out = out + " " + paras[1];
  return cutAt(out, max);
}

// The next stretch after the blurb, for "Read more". Empty when the blurb already
// holds the whole text. Capped so a section-by-section omnibus write-up is not
// shipped in full; the Congress.gov link carries the rest.
export function moreOf(text, title, blurb, max = MORE_MAX) {
  const body = dropTitleLead(stripHtml(text), title).replace(/\s+/g, " ").trim();
  const head = String(blurb || "").replace(/…$/, "").replace(/\s+/g, " ").trim();
  if (!body) return "";
  let rest = body;
  if (head && body.toLowerCase().startsWith(head.toLowerCase())) rest = body.slice(head.length).trim();
  else if (head && body.includes(head)) rest = body.slice(body.indexOf(head) + head.length).trim();
  rest = rest.replace(/^[\s,;:.-]+/, "");
  if (!rest) return "";
  if (rest.length <= max) return rest;
  return cutAt(rest, max);
}

function asSummary(raw) {
  const text = stripHtml(raw && (raw.text || raw.plain || ""));
  if (!text) return null;
  return {
    text,
    actionDate: String((raw && (raw.actionDate || raw.action_date)) || "").slice(0, 10),
    actionDesc: String((raw && (raw.actionDesc || raw.action_desc)) || "").trim(),
    updateDate: String((raw && (raw.updateDate || raw.update_date)) || ""),
    versionCode: String((raw && (raw.versionCode || raw.version_code)) || ""),
  };
}

export function pickLatest(rows) {
  const list = (rows || []).filter(Boolean);
  if (!list.length) return null;
  const rank = (s) => String(s.updateDate || s.actionDate || "");
  return [...list].sort((a, b) => rank(b).localeCompare(rank(a)))[0];
}

// Congress.gov API body: { summaries: [{ text, actionDate, actionDesc, updateDate, versionCode }] }
export function parseApiSummaries(json) {
  const rows = json && Array.isArray(json.summaries) ? json.summaries : [];
  return rows.map(asSummary).filter(Boolean);
}

// GovInfo BILLSTATUS <summaries> block (the same CRS text, public, no key).
export function parseBillstatusSummaries(xml) {
  const block = /<summaries>([\s\S]*?)<\/summaries>/.exec(String(xml || ""));
  if (!block) return [];
  const out = [];
  const re = /<summary>([\s\S]*?)<\/summary>/g;
  let m;
  while ((m = re.exec(block[1]))) {
    const chunk = m[1];
    const tag = (t) => {
      const hit = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(chunk);
      return hit ? hit[1] : "";
    };
    const rawText = tag("text");
    const row = asSummary({
      text: rawText,
      actionDate: tag("actionDate").trim(),
      actionDesc: stripHtml(tag("actionDesc")),
      updateDate: tag("updateDate").trim(),
      versionCode: tag("versionCode").trim(),
    });
    if (row) out.push(row);
  }
  return out;
}

export function recordOf({ congress, cit, title, picked, source, fetchedOn }) {
  if (!picked || !picked.text) return null;
  const key = billKey(congress, cit);
  const text = picked.text.length > TEXT_MAX
    ? cutAt(picked.text, TEXT_MAX)
    : picked.text;
  const blurb = blurbOf(text, title);
  if (!blurb) return null;
  const more = moreOf(text, title, blurb);
  const url = sourcePageUrl(congress, cit);
  return {
    key,
    cit: String(cit).replace(/\s+/g, " ").trim(),
    congress: Number(congress),
    actionDate: picked.actionDate || "",
    actionDesc: picked.actionDesc || "",
    blurb,
    more,
    text,
    url,
    source: source || "",
    fetchedOn: fetchedOn || "",
  };
}

export function sourceLabel(rec) {
  if (!rec) return "";
  const bits = ["CRS summary"];
  if (rec.actionDesc) bits.push(rec.actionDesc);
  if (/^\d{4}-\d{2}-\d{2}$/.test(rec.actionDate || "")) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rec.actionDate);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    bits.push(months[+m[2] - 1] + " " + (+m[3]) + ", " + m[1]);
  }
  return bits.join(" · ");
}

export const COMMENT = "GENERATED by scripts/fetch-crs-summaries.mjs — official Congressional Research Service summaries for the bills on the People's Mandate cards (db/mandate-bills-source.json) and any mandate omnibus that has a What's packed in breakdown. Prefer the Congress.gov summaries API when CONGRESS_GOV_API_KEY (or CONGRESS_API_KEY) is set; otherwise GovInfo BILLSTATUS, which carries the same CRS text, public, no key. HTML is stripped; the wording is not rewritten. A bill with no CRS summary is omitted, and the page keeps printing its title. Do not edit by hand.";

export function renderFile(records, { fetchedOn, source } = {}) {
  const keys = Object.keys(records).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const bills = {};
  for (const k of keys) {
    const r = records[k];
    bills[k] = {
      cit: r.cit,
      congress: r.congress,
      actionDate: r.actionDate || "",
      actionDesc: r.actionDesc || "",
      blurb: r.blurb,
      ...(r.more ? { more: r.more } : {}),
      text: r.text,
      url: r.url,
    };
  }
  return JSON.stringify({ _comment: COMMENT, fetchedOn: fetchedOn || "", source: source || "", bills }, null, 2) + "\n";
}

// The slimmer public file the bill panel may fetch. No full 6k text when `more`
// already holds the Read-more stretch; `blurb` is always present.
export function renderPublic(records, { fetchedOn, source } = {}) {
  const keys = Object.keys(records).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const bills = {};
  for (const k of keys) {
    const r = records[k];
    bills[k] = {
      cit: r.cit,
      congress: r.congress,
      blurb: r.blurb,
      ...(r.more ? { more: r.more } : {}),
      actionDate: r.actionDate || "",
      actionDesc: r.actionDesc || "",
      url: r.url,
    };
  }
  return JSON.stringify({ fetchedOn: fetchedOn || "", source: source || "", bills }, null, 1) + "\n";
}

export function targetKeys(sourceJson, billDocs) {
  const out = new Set();
  const mandates = (sourceJson && sourceJson.mandates) || {};
  for (const m of Object.values(mandates)) {
    for (const b of m.bills || []) {
      if (b && b.cit && b.congress) out.add(billKey(b.congress, b.cit));
    }
  }
  const docs = (billDocs && (billDocs.docs || billDocs)) || {};
  for (const [key, doc] of Object.entries(docs)) {
    if (doc && Array.isArray(doc.dv) && doc.dv.length && /^\d{2,3}\|/.test(key)) out.add(key);
  }
  return [...out].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function lookup(file, congress, number) {
  const bills = (file && file.bills) || file || {};
  const key = billKey(congress, number);
  return bills[key] || null;
}
