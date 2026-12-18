#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// verify-bill-sections.mjs — PolitiDex bill-section verifier & PR CI gate
// ─────────────────────────────────────────────────────────────────────────────
// Compares official bill text sections (GovInfo / Congress.gov / Utah Leg.)
// against the sections rendered on PolitiDex bill pages (db/bill-docs.json,
// db/bill-record.json, bill-official.json), and flags missing, truncated,
// unanchored, or untracked sections.
//
// MODES
//   1. Offline repo audit (default — deterministic, zero network calls):
//        node scripts/verify-bill-sections.mjs
//        node scripts/verify-bill-sections.mjs --json
//        node scripts/verify-bill-sections.mjs --verbose
//        node scripts/verify-bill-sections.mjs --bill "119|H.R. 11270"
//   2. PR CI gate (strictly fails any added/modified bill with uncovered or
//      truncated sections without breaking on pre-existing baseline bills):
//        node scripts/verify-bill-sections.mjs --changed origin/main
//        node scripts/verify-bill-sections.mjs --strict --bill "119|H.R. 11270"
//   3. Live official-text comparison (fetches official bill HTML from GovInfo
//      or Utah Legislature and compares official Divisions/Titles/Sections and
//      #:~:text= anchors against PolitiDex):
//        node scripts/verify-bill-sections.mjs --live --bill "119|H.R. 11270"
//        node scripts/verify-bill-sections.mjs --live --bill "119|H.R. 11270" --bill "119|H.R. 1"
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isBillTextUrl } from "../netlify/lib/bill-section-link.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ── Text & HTML helpers ──────────────────────────────────────────────────────

function decodeHtmlEntities(str) {
  return String(str || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : _;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : _;
    });
}

function stripHtmlToLines(html) {
  const cleaned = String(html || "")
    .replace(/<<NOTE:[\s\S]*?>>/gi, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<\/?(?:br|p|div|tr|li|h[1-6]|pre)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeHtmlEntities(cleaned).replace(/\r\n?/g, "\n");
}

function cleanHeadingTitle(s) {
  return String(s || "")
    .replace(/<<NOTE:[\s\S]*?>>/gi, " ")
    .replace(/<<NOTE:.*$/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^[-\u2014\u2013.:;\s]+/, "")
    .replace(/\s+$/, "")
    .trim();
}

export function isTruncatedText(text, minLen = 4) {
  const s = String(text || "").trim();
  if (!s) return false;
  if (s.length < minLen) return true;
  return /(?:\.\.\.|\u2026)\s*$/.test(s);
}

// ── Official bill text parser (GovInfo HTML/text & Utah Legislature HTML) ────

export function parseOfficialBillSections(rawHtmlOrText, opts = {}) {
  const format = opts.format || "federal";
  const plain = stripHtmlToLines(rawHtmlOrText);
  const lines = plain.split("\n");

  const divisions = new Map();
  const titles = new Map();
  const sections = new Map();

  if (format === "utah") {
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const m = /^(?:Section|Sec\.)\s+(\d+[A-Za-z0-9]*)\.(.*)$/i.exec(line);
      if (m) {
        const id = m[1].toUpperCase();
        const title = cleanHeadingTitle(m[2]);
        if (!sections.has(id) || (title && title.length > (sections.get(id).title || "").length)) {
          sections.set(id, { id, label: "Sec. " + m[1], title, rawHeading: line });
        }
      }
    }
    return {
      divisions: Array.from(divisions.values()),
      titles: Array.from(titles.values()),
      sections: Array.from(sections.values()),
      plainText: plain,
    };
  }

  let currentDivision = null;
  let currentTitle = null;

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;

    // Skip quoted statutory amendments (double-backtick or quote-prefixed lines)
    if (/^(?:\x60\x60|["'\u201C\u2018])/.test(trimmed)) continue;

    // 1. Division heading: "DIVISION A--AGRICULTURE"
    const divMatch = /^DIVISION\s+([A-Z])(?:\s*(?:--|[\u2014\u2013:-])\s*(.*))?$/i.exec(trimmed);
    if (divMatch && trimmed === trimmed.toUpperCase()) {
      const id = divMatch[1].toUpperCase();
      let title = cleanHeadingTitle(divMatch[2] || "");
      if (!title && i + 1 < lines.length) {
        const next = lines[i + 1].trim();
        if (next && next === next.toUpperCase() && !/^(?:<<NOTE:|DIVISION|TITLE|SUBTITLE|SEC\.|SECTION)\b/i.test(next)) {
          title = cleanHeadingTitle(next);
        }
      }
      currentDivision = id;
      if (!divisions.has(id) || (title && title.length > (divisions.get(id).title || "").length)) {
        divisions.set(id, { id, label: "Division " + id, title });
      }
      continue;
    }

    // 2. Title heading: "TITLE I--COMMODITIES" or "TITLE XII--MISCELLANEOUS"
    const titleMatch = /^TITLE\s+([IVXLC]+|\d+)(?:\s*(?:--|[\u2014\u2013:-])\s*(.*))?$/i.exec(trimmed);
    if (titleMatch && /^TITLE\s+/.test(trimmed)) {
      const id = titleMatch[1].toUpperCase();
      let title = cleanHeadingTitle(titleMatch[2] || "");
      if (!title && i + 1 < lines.length) {
        const next = lines[i + 1].trim();
        if (next && next === next.toUpperCase() && !/^(?:<<NOTE:|DIVISION|TITLE|SUBTITLE|SEC\.|SECTION)\b/i.test(next)) {
          title = cleanHeadingTitle(next);
        }
      }
      currentTitle = id;
      const existing = titles.get(id);
      if (!existing || (title && title.length > (existing.title || "").length)) {
        titles.set(id, { id, label: "Title " + id, title, division: currentDivision });
      }
      continue;
    }

    // 3. Section heading (body "SECTION 1." / "SEC. 10005." or TOC "Sec. 4102.")
    const secMatch = /^(SECTION|SEC\.|Sec\.)\s+(\d+[A-Za-z0-9]*)\.\s*(.*)$/.exec(trimmed);
    if (secMatch) {
      const num = secMatch[2];
      const id = num.toUpperCase();
      let title = cleanHeadingTitle(secMatch[3] || "");
      if (title && !/[.]$/.test(title) && i + 1 < lines.length) {
        const next = lines[i + 1].trim();
        if (next && /^[A-Z][A-Z0-9\s,;\-()&]+\.$/.test(next) && next.length < 90) {
          title = cleanHeadingTitle(title + " " + next);
        }
      }
      const cleanTitle = title.replace(/\.+$/, "").trim();
      const isBodyHeading = secMatch[1] === "SEC." || secMatch[1] === "SECTION";
      const prev = sections.get(id);
      if (!prev) {
        sections.set(id, {
          id,
          label: "Sec. " + num,
          title: cleanTitle,
          titleId: currentTitle,
          divisionId: currentDivision,
          inBody: isBodyHeading,
          inToc: !isBodyHeading,
          rawHeading: trimmed,
        });
      } else {
        if (isBodyHeading) prev.inBody = true;
        else prev.inToc = true;
        if (!prev.titleId && currentTitle) prev.titleId = currentTitle;
        if (!prev.divisionId && currentDivision) prev.divisionId = currentDivision;
        if (cleanTitle.length > (prev.title || "").length) prev.title = cleanTitle;
      }
    }
  }

  return {
    divisions: Array.from(divisions.values()),
    titles: Array.from(titles.values()),
    sections: Array.from(sections.values()),
    plainText: plain,
  };
}

// ── PolitiDex tracked-section citation extractor ─────────────────────────────

export function parseCitationString(raw) {
  const s = String(raw || "").trim();
  if (!s) return [];
  const out = [];

  const secRangeRe = /\b(?:Secs?\.?|Section)\s+(\d+[A-Za-z0-9]*)(?:\([a-z0-9]+\))?\s*[-\u2013\u2014]\s*(\d+[A-Za-z0-9]*)/gi;
  let m;
  const coveredRanges = [];
  while ((m = secRangeRe.exec(s))) {
    coveredRanges.push([m.index, m.index + m[0].length]);
    const startNum = parseInt(m[1], 10);
    const endNum = parseInt(m[2], 10);
    if (Number.isFinite(startNum) && Number.isFinite(endNum) && endNum >= startNum && endNum - startNum <= 50) {
      for (let n = startNum; n <= endNum; n++) {
        out.push({ kind: "sec", id: String(n), raw: m[0] });
      }
    } else {
      out.push({ kind: "sec", id: m[1].toUpperCase(), raw: m[0] });
      out.push({ kind: "sec", id: m[2].toUpperCase(), raw: m[0] });
    }
  }

  const secSingleRe = /\b(?:Secs?\.?|Section)\s+(\d+[A-Za-z0-9]*)(?:\([a-z0-9]+\))?/gi;
  while ((m = secSingleRe.exec(s))) {
    const insideRange = coveredRanges.some(([a, b]) => m.index >= a && m.index < b);
    if (insideRange) continue;
    out.push({ kind: "sec", id: m[1].toUpperCase(), raw: m[0] });
  }

  const titleRe = /\bTitle\s+([IVXLC]+|\d+)\b/gi;
  while ((m = titleRe.exec(s))) {
    out.push({ kind: "title", id: m[1].toUpperCase(), raw: m[0] });
  }

  const divRe = /\b(?:Division|Div\.?)\s+([A-Z])\b/gi;
  while ((m = divRe.exec(s))) {
    out.push({ kind: "division", id: m[1].toUpperCase(), raw: m[0] });
  }

  return out;
}

export function extractTextFragment(url) {
  const s = String(url || "");
  const idx = s.indexOf("#:~:text=");
  if (idx === -1) return null;
  const raw = s.slice(idx + "#:~:text=".length).split("&")[0];
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function extractTrackedSections(doc) {
  const citations = [];
  const fragments = [];
  const seenKey = new Set();

  const addCite = (cite, topicKey, topicLabel) => {
    const dedupe = cite.kind + ":" + cite.id;
    if (!seenKey.has(dedupe)) {
      seenKey.add(dedupe);
      citations.push({ ...cite, topicKey, topicLabel });
    }
  };

  for (const item of (doc.m || [])) {
    if (item.r) {
      for (const c of parseCitationString(item.r)) {
        addCite(c, item.k, item.i);
      }
    }
    const frag = extractTextFragment(item.u);
    if (frag) {
      fragments.push({ fragment: frag, url: item.u, topicKey: item.k, topicLabel: item.i, ref: item.r || "" });
    }
  }

  if (doc.ld && Array.isArray(doc.ld.rows)) {
    for (const row of doc.ld.rows) {
      for (const ref of (row.r || [])) {
        for (const c of parseCitationString(ref)) {
          addCite(c, row.k, row.i);
        }
      }
    }
  }

  return { citations, fragments };
}

// ── Live official-vs-PolitiDex comparison ────────────────────────────────────

export function compareOfficialVsTracked(key, doc, official, sourceUrl) {
  const tracked = extractTrackedSections(doc);
  const officialSecMap = new Map(official.sections.map((s) => [s.id, s]));
  const officialTitleMap = new Map(official.titles.map((t) => [t.id, t]));
  const officialDivMap = new Map(official.divisions.map((d) => [d.id, d]));

  const verifiedCitations = [];
  const unmatchedCitations = [];
  const citedSecIds = new Set();
  const citedTitleIds = new Set();
  const citedDivIds = new Set();

  for (const c of tracked.citations) {
    if (c.kind === "sec") {
      if (officialSecMap.has(c.id)) {
        verifiedCitations.push(c);
        citedSecIds.add(c.id);
        const secObj = officialSecMap.get(c.id);
        if (secObj.titleId) citedTitleIds.add(secObj.titleId);
        if (secObj.divisionId) citedDivIds.add(secObj.divisionId);
      } else {
        unmatchedCitations.push(c);
      }
    } else if (c.kind === "title") {
      if (officialTitleMap.has(c.id)) {
        verifiedCitations.push(c);
        citedTitleIds.add(c.id);
        const tObj = officialTitleMap.get(c.id);
        if (tObj.division) citedDivIds.add(tObj.division);
      } else {
        unmatchedCitations.push(c);
      }
    } else if (c.kind === "division") {
      if (officialDivMap.has(c.id)) {
        verifiedCitations.push(c);
        citedDivIds.add(c.id);
      } else {
        unmatchedCitations.push(c);
      }
    }
  }

  const normalizedPlain = (official.plainText || "").replace(/\s+/g, " ").toLowerCase();
  const verifiedFragments = [];
  const brokenFragments = [];
  for (const f of tracked.fragments) {
    const needle = f.fragment.replace(/\s+/g, " ").trim().toLowerCase();
    const altNeedle = needle === "sec. 1." ? "section 1." : null;
    if (needle && (normalizedPlain.includes(needle) || (altNeedle && normalizedPlain.includes(altNeedle)))) {
      verifiedFragments.push(f);
    } else {
      brokenFragments.push(f);
    }
  }

  const coveredDivisions = official.divisions.filter((d) => citedDivIds.has(d.id));
  const absentDivisions = official.divisions.filter((d) => !citedDivIds.has(d.id));
  const coveredTitles = official.titles.filter((t) => citedTitleIds.has(t.id));
  const absentTitles = official.titles.filter((t) => !citedTitleIds.has(t.id));
  const coveredSections = official.sections.filter((s) => citedSecIds.has(s.id));
  const absentSections = official.sections.filter((s) => !citedSecIds.has(s.id));

  const issues = [];
  if (official.sections.length === 0 && official.titles.length === 0 && official.divisions.length === 0) {
    issues.push("no_official_headings_parsed");
  }
  if (tracked.citations.length === 0) {
    issues.push("no_tracked_citations");
  }
  if (unmatchedCitations.length > 0) {
    issues.push("unmatched_citations:" + unmatchedCitations.length);
  }
  if (brokenFragments.length > 0) {
    issues.push("broken_text_fragments:" + brokenFragments.length);
  }
  if (absentTitles.length > 0) {
    issues.push("uncovered_official_titles:" + absentTitles.length);
  }
  if (absentSections.length > 0) {
    issues.push("uncovered_official_sections:" + absentSections.length);
  }

  const citationsValid = unmatchedCitations.length === 0 && brokenFragments.length === 0 && tracked.citations.length > 0;
  const fullSectionCoverage = official.sections.length > 0 && absentSections.length === 0 && absentTitles.length === 0;

  return {
    key,
    title: doc.t,
    sourceUrl,
    officialCounts: {
      divisions: official.divisions.length,
      titles: official.titles.length,
      sections: official.sections.length,
    },
    trackedCounts: {
      topicCards: (doc.m || []).length,
      citations: tracked.citations.length,
      fragments: tracked.fragments.length,
    },
    verifiedCitations: verifiedCitations.map((c) => c.kind + ":" + c.id),
    unmatchedCitations: unmatchedCitations.map((c) => ({ citation: c.kind + ":" + c.id, raw: c.raw, topicKey: c.topicKey })),
    verifiedFragments: verifiedFragments.length,
    brokenFragments: brokenFragments.map((f) => ({ fragment: f.fragment, topicKey: f.topicKey, url: f.url })),
    coveredDivisions: coveredDivisions.map((d) => d.label),
    absentDivisions: absentDivisions.map((d) => d.label + (d.title ? ": " + d.title : "")),
    coveredTitles: coveredTitles.map((t) => t.label + (t.title ? ": " + t.title : "")),
    absentTitles: absentTitles.map((t) => t.label + (t.title ? ": " + t.title : "")),
    coveredSections: coveredSections.map((s) => s.label + (s.title ? ": " + s.title : "")),
    absentSectionsCount: absentSections.length,
    absentSectionsSample: absentSections.slice(0, 15).map((s) => s.label + (s.title ? ": " + s.title : "")),
    citationsValid,
    fullSectionCoverage,
    issues,
  };
}

// ── Live official bill text URL resolver & fetcher ───────────────────────────

function buildGovinfoCandidateUrls(sitting, number) {
  if (!/^\d{2,3}$/.test(String(sitting))) return [];
  const m = /^(H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.|H\.Con\.Res\.|S\.Con\.Res\.|H\.Res\.|S\.Res\.)\s*(\d+)$/i.exec(String(number || "").trim());
  if (!m) return [];
  const typeMap = {
    "h.r.": "hr",
    "s.": "s",
    "h.j.res.": "hjres",
    "s.j.res.": "sjres",
    "h.con.res.": "hconres",
    "s.con.res.": "sconres",
    "h.res.": "hres",
    "s.res.": "sres",
  };
  const code = typeMap[m[1].toLowerCase()];
  if (!code) return [];
  const num = m[2];
  const versions = ["enr", "eas", "eh", "es", "rds", "rh", "rs", "pcs", "ih", "is"];
  return versions.map(
    (v) => "https://www.govinfo.gov/content/pkg/BILLS-" + sitting + code + num + v + "/html/BILLS-" + sitting + code + num + v + ".htm"
  );
}

export async function resolveOfficialTextUrl(key, doc, fetchFn = globalThis.fetch) {
  const urls = (doc.m || []).map((x) => String(x.u || "").split("#")[0]).filter(Boolean);
  const govinfoHtml = urls.find((u) => /^https:\/\/www\.govinfo\.gov\/content\/pkg\/[^/]+\/html\/[^/]+\.html?$/i.test(u));
  if (govinfoHtml) return { url: govinfoHtml, format: "federal" };

  const utahHtml = urls.find((u) => /^https:\/\/le\.utah\.gov\/~[^#?]+\/bills\/[^#?]+\.html?$/i.test(u));
  if (utahHtml) return { url: utahHtml, format: "utah" };

  const candidates = buildGovinfoCandidateUrls(doc.s, doc.n);
  for (const candidate of candidates) {
    try {
      const resp = await fetchFn(candidate, { method: "HEAD" });
      if (resp.ok) return { url: candidate, format: "federal" };
    } catch {
      // keep probing
    }
  }

  if (doc.rs && /^https:\/\/le\.utah\.gov\//i.test(doc.rs)) {
    return { url: doc.rs, format: "utah" };
  }
  return null;
}

export async function verifyBillLive(key, doc, fetchFn = globalThis.fetch) {
  const resolved = await resolveOfficialTextUrl(key, doc, fetchFn);
  if (!resolved) {
    return {
      key,
      title: doc.t,
      sourceUrl: null,
      error: "No fetchable GovInfo or Utah Legislature full-text HTML URL found",
      citationsValid: false,
      fullSectionCoverage: false,
      issues: ["no_fetchable_official_text_url"],
    };
  }

  const resp = await fetchFn(resolved.url, {
    headers: { "User-Agent": "PolitiDex-BillSectionVerifier/1.0" },
  });
  if (!resp.ok) {
    return {
      key,
      title: doc.t,
      sourceUrl: resolved.url,
      error: "HTTP " + resp.status + " fetching official text",
      citationsValid: false,
      fullSectionCoverage: false,
      issues: ["fetch_failed_" + resp.status],
    };
  }

  const html = await resp.text();
  const official = parseOfficialBillSections(html, { format: resolved.format });
  return compareOfficialVsTracked(key, doc, official, resolved.url);
}

// ── Offline deterministic audit (all 1,012 bills) ────────────────────────────

export const BLOCKING_FLAG_KINDS = new Set([
  "missing_record",
  "missing_source_url",
  "missing_status",
  "missing_history",
  "truncated_title",
  "unmapped_bill",
  "missing_effect_line",
  "truncated_effect_line",
  "missing_card_source_url",
  "missing_section_citation",
  "missing_section_anchor",
  "official_panel_mismatch",
]);

export function auditBillDoc(key, doc, ctx = {}) {
  const flags = [];
  const jurisdiction = /^\d{2,3}$/.test(String(doc.s || "")) ? "federal" : "utah";

  if (ctx.records && !ctx.records[key]) {
    flags.push({ kind: "missing_record", detail: "Missing entry in db/bill-record.json" });
  }
  if (!doc.rs || !/^https:\/\//i.test(String(doc.rs))) {
    flags.push({ kind: "missing_source_url", detail: "Missing official record source URL (rs)" });
  }
  if (!doc.st || !doc.sl) {
    flags.push({ kind: "missing_status", detail: "Missing official status (st/sl)" });
  }
  if (!Array.isArray(doc.h) || doc.h.length === 0) {
    flags.push({ kind: "missing_history", detail: "Missing official history timeline (h)" });
  }
  if (isTruncatedText(doc.t, 4)) {
    flags.push({ kind: "truncated_title", detail: "Title appears truncated: " + JSON.stringify(doc.t) });
  }

  if (ctx.officialDocs && doc.rs && Array.isArray(doc.h) && doc.h.length > 0 && !ctx.officialDocs[key]) {
    flags.push({ kind: "official_panel_mismatch", detail: "Present in db/bill-docs.json with record, but missing from bill-official.json" });
  }

  const topics = Array.isArray(doc.m) ? doc.m : [];
  const coveredTopics = [];
  const absentCitationTopics = [];
  const missingEffectTopics = [];
  const truncatedEffectTopics = [];
  const missingAnchorTopics = [];
  const nonTextTopics = [];
  const missingUrlTopics = [];

  let citedCount = 0;
  let anchoredCount = 0;
  let effectLineCount = 0;

  if (topics.length === 0) {
    flags.push({ kind: "unmapped_bill", detail: "No topic/section breakdown entries (m is empty)" });
  } else {
    for (const item of topics) {
      const label = item.i || item.k || "(unknown)";
      const hasL = Boolean(item.l && String(item.l).trim());
      if (hasL) {
        effectLineCount++;
        if (isTruncatedText(item.l, 15)) {
          truncatedEffectTopics.push(label);
        }
      } else {
        missingEffectTopics.push(label);
      }

      const u = String(item.u || "").trim();
      const validUrl = /^https:\/\//i.test(u);
      const isText = validUrl && isBillTextUrl(u);
      if (!validUrl) missingUrlTopics.push(label);
      else if (!isText) nonTextTopics.push(label);

      const hasR = Boolean(item.r && String(item.r).trim());
      if (hasR) {
        citedCount++;
        coveredTopics.push({ topic: label, key: item.k, ref: item.r });
        if (isText) {
          if (u.includes("#:~:text=")) anchoredCount++;
          else missingAnchorTopics.push(label);
        }
      } else {
        absentCitationTopics.push(label);
      }
    }

    if (missingEffectTopics.length > 0) {
      flags.push({
        kind: "missing_effect_line",
        count: missingEffectTopics.length,
        detail: missingEffectTopics.length + "/" + topics.length + " topic card(s) missing plain-English effect line",
        topics: missingEffectTopics,
      });
    }
    if (truncatedEffectTopics.length > 0) {
      flags.push({
        kind: "truncated_effect_line",
        count: truncatedEffectTopics.length,
        detail: truncatedEffectTopics.length + " topic card(s) have truncated effect lines",
        topics: truncatedEffectTopics,
      });
    }
    if (missingUrlTopics.length > 0) {
      flags.push({
        kind: "missing_card_source_url",
        count: missingUrlTopics.length,
        detail: missingUrlTopics.length + " topic card(s) missing valid source URL",
        topics: missingUrlTopics,
      });
    }
    if (nonTextTopics.length > 0) {
      flags.push({
        kind: "non_text_source_url",
        count: nonTextTopics.length,
        detail: nonTextTopics.length + "/" + topics.length + " topic card(s) link to an overview page instead of full bill text",
        topics: nonTextTopics,
      });
    }
    if (absentCitationTopics.length > 0) {
      flags.push({
        kind: "missing_section_citation",
        count: absentCitationTopics.length,
        detail: absentCitationTopics.length + "/" + topics.length + " topic card(s) missing section/title citation (r)",
        topics: absentCitationTopics,
      });
    }
    if (missingAnchorTopics.length > 0) {
      flags.push({
        kind: "missing_section_anchor",
        count: missingAnchorTopics.length,
        detail: missingAnchorTopics.length + " cited full-text card(s) missing #:~:text= section deep-link",
        topics: missingAnchorTopics,
      });
    }
  }

  const blockingFlags = flags.filter((f) => BLOCKING_FLAG_KINDS.has(f.kind));
  return {
    key,
    sitting: doc.s,
    number: doc.n,
    title: doc.t,
    jurisdiction,
    topicCount: topics.length,
    citedCount,
    anchoredCount,
    effectLineCount,
    coveredTopics,
    absentCitationTopics,
    flags,
    blockingFlags,
    pass: flags.length === 0,
    strictPass: blockingFlags.length === 0,
  };
}

export function loadRepoBillData(root = ROOT) {
  const docsPath = path.join(root, "db", "bill-docs.json");
  const recPath = path.join(root, "db", "bill-record.json");
  const offPath = path.join(root, "bill-official.json");

  const docs = JSON.parse(fs.readFileSync(docsPath, "utf8")).docs || {};
  const records = fs.existsSync(recPath)
    ? (JSON.parse(fs.readFileSync(recPath, "utf8")).records || {})
    : {};
  const officialDocs = fs.existsSync(offPath)
    ? (JSON.parse(fs.readFileSync(offPath, "utf8")).docs || {})
    : null;

  return { docs, records, officialDocs };
}

export function auditAllBills(root = ROOT, billKeys = null) {
  const { docs, records, officialDocs } = loadRepoBillData(root);
  const keys = billKeys ? billKeys.filter((k) => Object.prototype.hasOwnProperty.call(docs, k)) : Object.keys(docs);
  const results = [];
  const categoryCounts = {};
  const topicPairCounts = { total: 0, cited: 0, anchored: 0, withEffectLine: 0 };

  let passing = 0;
  let strictPassing = 0;
  let failing = 0;
  let strictFailing = 0;
  let federal = 0;
  let utah = 0;

  for (const key of keys) {
    const r = auditBillDoc(key, docs[key], { records, officialDocs });
    results.push(r);
    if (r.jurisdiction === "federal") federal++;
    else utah++;
    if (r.pass) passing++;
    else failing++;
    if (r.strictPass) strictPassing++;
    else strictFailing++;

    topicPairCounts.total += r.topicCount;
    topicPairCounts.cited += r.citedCount;
    topicPairCounts.anchored += r.anchoredCount;
    topicPairCounts.withEffectLine += r.effectLineCount;

    for (const f of r.flags) {
      categoryCounts[f.kind] = (categoryCounts[f.kind] || 0) + 1;
    }
  }

  return {
    summary: {
      totalBills: results.length,
      federal,
      utah,
      passing,
      failing,
      strictPassing,
      strictFailing,
      topicPairs: topicPairCounts,
      categoryCounts,
    },
    results,
  };
}

export function getChangedBillKeys(root = ROOT, baseRef = "origin/main") {
  const currentDocs = JSON.parse(fs.readFileSync(path.join(root, "db", "bill-docs.json"), "utf8")).docs || {};
  let baseDocs = {};
  try {
    const raw = execFileSync("git", ["show", baseRef + ":db/bill-docs.json"], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    baseDocs = JSON.parse(raw).docs || {};
  } catch {
    return Object.keys(currentDocs);
  }

  const changed = [];
  for (const [k, doc] of Object.entries(currentDocs)) {
    if (!Object.prototype.hasOwnProperty.call(baseDocs, k)) {
      changed.push(k);
    } else if (JSON.stringify(baseDocs[k]) !== JSON.stringify(doc)) {
      changed.push(k);
    }
  }
  return changed;
}

// ── CLI ──────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const opts = {
    live: false,
    json: false,
    verbose: false,
    strict: false,
    changed: null,
    bills: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--live") opts.live = true;
    else if (a === "--json") opts.json = true;
    else if (a === "--verbose" || a === "-v") opts.verbose = true;
    else if (a === "--strict") opts.strict = true;
    else if (a === "--changed" && argv[i + 1]) opts.changed = argv[++i];
    else if (a === "--bill" && argv[i + 1]) opts.bills.push(argv[++i]);
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { docs } = loadRepoBillData(ROOT);

  let targetKeys = null;
  if (opts.bills.length > 0) {
    targetKeys = opts.bills;
    const missing = targetKeys.filter((k) => !Object.prototype.hasOwnProperty.call(docs, k));
    if (missing.length > 0) {
      console.error("Unknown bill key(s): " + missing.join(", "));
      process.exit(2);
    }
  } else if (opts.changed) {
    targetKeys = getChangedBillKeys(ROOT, opts.changed);
    opts.strict = true;
    if (targetKeys.length === 0) {
      if (opts.json) {
        console.log(JSON.stringify({ mode: "changed", baseRef: opts.changed, changedBills: 0, passed: true }, null, 2));
      } else {
        console.log("✓ Bill-section verifier (--changed " + opts.changed + "): 0 bills added or modified in db/bill-docs.json.");
      }
      process.exit(0);
    }
  }

  if (opts.live) {
    const liveKeys = targetKeys || ["119|H.R. 11270"];
    const liveReports = [];
    for (const k of liveKeys) {
      liveReports.push(await verifyBillLive(k, docs[k]));
    }
    const validCount = liveReports.filter((r) => r.citationsValid).length;
    if (opts.json) {
      console.log(JSON.stringify({ mode: "live", total: liveReports.length, citationsValid: validCount, reports: liveReports }, null, 2));
    } else {
      console.log("PolitiDex Bill-Section Verifier (LIVE official-text check: " + liveReports.length + " bill(s))\n");
      for (const r of liveReports) {
        if (r.error) {
          console.log("✗ " + r.key + " — " + r.title);
          console.log("    ERROR: " + r.error + " (" + (r.sourceUrl || "no URL") + ")");
          continue;
        }
        const icon = r.citationsValid ? "✓" : "✗";
        console.log(icon + " " + r.key + " — " + r.title);
        console.log("    Official source: " + r.sourceUrl);
        console.log("    Official structure: " + r.officialCounts.divisions + " division(s), " + r.officialCounts.titles + " title(s), " + r.officialCounts.sections + " section(s)");
        console.log("    PolitiDex citations: " + r.verifiedCitations.length + "/" + r.trackedCounts.citations + " verified in official text (" + r.unmatchedCitations.length + " unmatched)");
        console.log("    Deep-link fragments: " + r.verifiedFragments + "/" + r.trackedCounts.fragments + " verified (" + r.brokenFragments.length + " broken)");
        if (r.officialCounts.titles > 0) {
          console.log("    Titles covered: " + r.coveredTitles.length + "/" + r.officialCounts.titles + " | Absent titles (" + r.absentTitles.length + "): " + (r.absentTitles.slice(0, 6).join("; ") || "none"));
        }
        console.log("    Sections directly cited: " + r.coveredSections.length + "/" + r.officialCounts.sections + " | Uncovered sections: " + r.absentSectionsCount);
        if (r.unmatchedCitations.length > 0) {
          console.log("    UNMATCHED CITATIONS: " + r.unmatchedCitations.map((u) => u.raw + " (" + u.topicKey + ")").join(", "));
        }
        if (r.brokenFragments.length > 0) {
          console.log("    BROKEN FRAGMENTS: " + r.brokenFragments.map((b) => b.fragment + " (" + b.topicKey + ")").join(", "));
        }
      }
    }
    if (opts.strict && validCount < liveReports.length) process.exit(1);
    process.exit(0);
  }

  const report = auditAllBills(ROOT, targetKeys);
  const { summary, results } = report;

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const scopeLabel = opts.changed
      ? "PR changed bills vs " + opts.changed + " (" + summary.totalBills + " bill(s))"
      : targetKeys
        ? "Selected bills (" + summary.totalBills + " bill(s))"
        : "Full repo audit (" + summary.totalBills + " bills: " + summary.federal + " federal, " + summary.utah + " Utah)";
    console.log("PolitiDex Bill-Section Verifier — " + scopeLabel);
    console.log("  Passing (all checks):        " + summary.passing + " / " + summary.totalBills);
    console.log("  Strict-passing (PR gate):    " + summary.strictPassing + " / " + summary.totalBills);
    console.log("  Failing (1+ flags):          " + summary.failing + " / " + summary.totalBills + " (strict-failing: " + summary.strictFailing + ")");
    console.log("  Topic cards:                 " + summary.topicPairs.total + " total | " + summary.topicPairs.cited + " cited (r) | " + summary.topicPairs.anchored + " deep-linked | " + summary.topicPairs.withEffectLine + " with effect line");
    console.log("  Gap breakdown (bills affected):");
    const sortedCats = Object.entries(summary.categoryCounts).sort((a, b) => b[1] - a[1]);
    for (const [kind, count] of sortedCats) {
      const tag = BLOCKING_FLAG_KINDS.has(kind) ? "[gate]" : "[info]";
      console.log("    " + tag + " " + kind.padEnd(26) + " " + count);
    }

    if (opts.verbose || opts.changed || targetKeys) {
      console.log("\n  Per-bill details:");
      for (const r of results) {
        const icon = r.strictPass ? "✓" : "✗";
        console.log("    " + icon + " " + r.key + " (" + r.citedCount + "/" + r.topicCount + " cited, " + r.anchoredCount + " anchored, " + r.effectLineCount + "/" + r.topicCount + " effect lines)");
        if (r.flags.length > 0) {
          for (const f of r.flags) {
            console.log("        - [" + f.kind + "] " + f.detail);
          }
        }
      }
    }
  }

  if (opts.strict && summary.strictFailing > 0) {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
