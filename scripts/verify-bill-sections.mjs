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
import { isBillTextUrl, isUtahEnrolledXml } from "../netlify/lib/bill-section-link.mjs";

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
  let input = String(html || "");
  if (/<leg\b/i.test(input)) {
    const info = input.indexOf("</info>");
    if (info >= 0) input = input.slice(info + "</info>".length);
    input = input.replace(/<amend\b[^>]*\bea\s*=\s*["']erase["'][^>]*>[\s\S]*?<\/amend>/gi, " ")
      .replace(/<\/?(?:secline|catline|section|bsec|subsection|sectionText|hl|gd|hp)\b[^>]*>/gi, "\n")
      .replace(/<ln\b[^>]*\/?>/gi, " ");
  }
  const cleaned = input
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
      const m = /^(?:Section|Sec\.)\s+(\d+[A-Za-z0-9]*)[.,](.*)$/i.exec(line);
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

  const utahHtml = urls.find((u) => /^https:\/\/le\.utah\.gov\/~[^#?]+\/bills\/[^#?]+\.html?$/i.test(u) || isUtahEnrolledXml(u));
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

// ── Versioned bill text ──────────────────────────────────────────────────────
// STANDARD PATTERN for a bill whose cards cite a later version than the text it
// was introduced with (first used for 119|S. 5653, BAAJA):
//   · doc.ct.u            the CURRENT official text (S. 5653: the Senate
//                         substitute S.Amdt. 6883, as H.R. 2347 Engrossed
//                         Amendment Senate, BILLS-119hr2347eas.htm).
//   · doc.h[].u           an EARLIER version kept on the history row for the
//                         action that produced it (S. 5653: the introduced text
//                         BILLS-119s5653is.htm on the "Introduced" row).
//   · card u / ledger u   each topic card and ledger row links the version its
//                         citation was read from.
// A bill is multi-version when it stores ct or any history text URL. For such a
// bill the live check fetches every distinct official text URL once and checks
// each citation and #:~:text= fragment against the version it belongs to:
//   · a card/row on an official text URL  → that URL's version;
//   · a ledger ref marked "substitute"   → the current official text (doc.ct);
//   · anything else                      → the current official text, else the
//                                          single resolved source.
// A card whose URL points to a version that lacks the section or fragment it
// cites is still flagged (version mismatch), and the report names the stored
// version that does contain it.

export function officialTextBase(url) {
  const u = String(url || "").split("#")[0].trim();
  if (/^https:\/\/www\.govinfo\.gov\/content\/pkg\/[^/]+\/html\/[^/]+\.html?$/i.test(u)) return u;
  if (/^https:\/\/le\.utah\.gov\/~[^#?]+\/bills\/[^#?]+\.html?$/i.test(u) || isUtahEnrolledXml(u)) return u;
  return null;
}

function textFormat(url) {
  return /^https:\/\/le\.utah\.gov\//i.test(url) ? "utah" : "federal";
}

export function billTextVersions(doc) {
  const out = [];
  const seen = new Set();
  const add = (url, role, label) => {
    const base = officialTextBase(url);
    if (!base || seen.has(base)) return;
    seen.add(base);
    out.push({ url: base, role, label: label || "" });
  };
  if (doc && doc.ct && doc.ct.u) add(doc.ct.u, "current", doc.ct.l || "");
  for (const h of (doc && doc.h) || []) {
    if (h && h.u) add(h.u, "history", h.vl || [h.d, h.a].filter(Boolean).join(" "));
  }
  return out;
}

export function isMultiVersionBill(doc) {
  return billTextVersions(doc).length > 0;
}

// Like extractTrackedSections, but every citation and fragment keeps the URL of
// the card / ledger row it came from and the raw ref text.
export function extractVersionedCitations(doc) {
  const citations = [];
  const fragments = [];
  const versions = billTextVersions(doc);
  const current = (doc.ct && officialTextBase(doc.ct.u)) || (versions[0] && versions[0].url) || null;
  const known = new Set(versions.map((v) => v.url));

  const versionFor = (ownerUrl, refText) => {
    const base = officialTextBase(ownerUrl);
    if (base && /\bsubstitute\b/i.test(String(refText || "")) && current && base !== current) return current;
    if (base) return base;
    return current;
  };

  for (const item of doc.m || []) {
    const owner = String(item.u || "");
    if (item.r) {
      for (const c of parseCitationString(item.r)) {
        citations.push({ ...c, topicKey: item.k, topicLabel: item.i, ownerUrl: owner, owner: "card", versionUrl: versionFor(owner, item.r) });
      }
    }
    const frag = extractTextFragment(item.u);
    if (frag) {
      const base = officialTextBase(owner);
      fragments.push({ fragment: frag, url: item.u, topicKey: item.k, topicLabel: item.i, ref: item.r || "", versionUrl: base || current });
    }
  }

  if (doc.ld && Array.isArray(doc.ld.rows)) {
    for (const row of doc.ld.rows) {
      for (const ref of row.r || []) {
        for (const c of parseCitationString(ref)) {
          citations.push({ ...c, topicKey: row.k, topicLabel: row.i, ownerUrl: String(row.u || ""), owner: "ledger", refText: ref, versionUrl: versionFor(row.u, ref) });
        }
      }
    }
  }
  // A citation URL that is an official text page but not yet a stored version
  // (e.g. a card citing the enrolled text) is still fetched and checked as its own version.
  for (const c of [...citations, ...fragments]) if (c.versionUrl) known.add(c.versionUrl);
  return { citations, fragments, current, referenced: [...known] };
}

// "(FPA Sec. 229, substitute)" cites a section of the amended statute (the
// Federal Power Act), printed inside the bill as a quoted ``SEC. 229. heading,
// not a section of the bill itself. Such a citation is verified when that
// quoted heading is in the version it belongs to.
const STATUTE_SECTION_REF = /\b(?:FPA|U\.S\.C\.|C\.F\.R\.|Act)\s+(?:Secs?\.?|Section)\s+\d/i;

function versionHas(official, c) {
  if (!official) return false;
  if (c.kind === "sec" && STATUTE_SECTION_REF.test(String(c.refText || ""))) {
    const re = new RegExp("SEC(?:TION)?\\.\\s+" + c.id.replace(/[^A-Z0-9]/gi, "") + "\\.", "i");
    return official.sections.some((s) => s.id === c.id) || re.test(official.plainText || "");
  }
  if (c.kind === "sec") return official.sections.some((s) => s.id === c.id);
  if (c.kind === "title") return official.titles.some((t) => t.id === c.id);
  if (c.kind === "division") return official.divisions.some((d) => d.id === c.id);
  return false;
}

function versionHasFragment(official, fragment) {
  if (!official) return false;
  const plain = (official.plainText || "").replace(/\s+/g, " ").toLowerCase();
  const needle = String(fragment || "").replace(/\s+/g, " ").trim().toLowerCase();
  const alt = needle === "sec. 1." ? "section 1." : null;
  return Boolean(needle) && (plain.includes(needle) || (alt && plain.includes(alt)));
}

export function compareVersionedBill(key, doc, fetched, versionMeta = []) {
  const ex = extractVersionedCitations(doc);
  const meta = new Map(versionMeta.map((v) => [v.url, v]));
  const labels = (url) => {
    const m = meta.get(url);
    return m ? m.role + (m.label ? ": " + m.label : "") : "linked by a card or ledger row";
  };

  // One entry per distinct citation (kind:id), checked against every version it is tied to.
  const byCite = new Map();
  for (const c of ex.citations) {
    const k = c.kind + ":" + c.id;
    if (!byCite.has(k)) byCite.set(k, { ...c, versionUrls: new Set() });
    if (c.versionUrl) byCite.get(k).versionUrls.add(c.versionUrl);
  }

  const verifiedCitations = [];
  const unmatchedCitations = [];
  const perVersion = new Map();
  const pv = (url) => {
    if (!perVersion.has(url)) perVersion.set(url, { url, role: labels(url), citationsChecked: 0, citationsVerified: 0, fragmentsChecked: 0, fragmentsVerified: 0 });
    return perVersion.get(url);
  };
  const citedSec = new Map(), citedTitle = new Map();

  for (const c of byCite.values()) {
    const urls = [...c.versionUrls];
    let allOk = urls.length > 0;
    const failedIn = [];
    for (const url of urls) {
      const off = fetched.get(url);
      const p = pv(url);
      p.citationsChecked++;
      if (versionHas(off, c)) {
        p.citationsVerified++;
        if (c.kind === "sec") citedSec.set(url + "|" + c.id, true);
        if (c.kind === "title") citedTitle.set(url + "|" + c.id, true);
      } else {
        allOk = false;
        failedIn.push(url);
      }
    }
    if (allOk) verifiedCitations.push(c);
    else {
      const foundIn = [...fetched.keys()].filter((u) => !failedIn.includes(u) && versionHas(fetched.get(u), c));
      unmatchedCitations.push({ citation: c.kind + ":" + c.id, raw: c.raw, topicKey: c.topicKey, checkedAgainst: failedIn, foundInOtherVersion: foundIn });
    }
  }

  let verifiedFragments = 0;
  const brokenFragments = [];
  for (const f of ex.fragments) {
    const url = f.versionUrl;
    const p = pv(url);
    p.fragmentsChecked++;
    if (versionHasFragment(fetched.get(url), f.fragment)) {
      verifiedFragments++;
      p.fragmentsVerified++;
    } else {
      const foundIn = [...fetched.keys()].filter((u) => u !== url && versionHasFragment(fetched.get(u), f.fragment));
      brokenFragments.push({ fragment: f.fragment, topicKey: f.topicKey, url: f.url, checkedAgainst: url, foundInOtherVersion: foundIn });
    }
  }

  const versionsReport = [...fetched.entries()].map(([url, off]) => ({
    url,
    role: labels(url),
    fetched: Boolean(off),
    structure: off ? { divisions: off.divisions.length, titles: off.titles.length, sections: off.sections.length } : null,
    ...perVersion.get(url) || { citationsChecked: 0, citationsVerified: 0, fragmentsChecked: 0, fragmentsVerified: 0 },
  }));

  const currentUrl = ex.current || [...fetched.keys()][0] || null;
  const currentOff = fetched.get(currentUrl) || null;
  const citedSecIds = new Set();
  const citedTitleIds = new Set();
  for (const c of byCite.values()) {
    if (c.kind === "sec") citedSecIds.add(c.id);
    if (c.kind === "title") citedTitleIds.add(c.id);
  }
  if (currentOff) {
    for (const s of currentOff.sections) if (citedSecIds.has(s.id) && s.titleId) citedTitleIds.add(s.titleId);
  }
  const absentTitles = currentOff ? currentOff.titles.filter((t) => !citedTitleIds.has(t.id)) : [];
  const coveredTitles = currentOff ? currentOff.titles.filter((t) => citedTitleIds.has(t.id)) : [];
  const absentSections = currentOff ? currentOff.sections.filter((s) => !citedSecIds.has(s.id)) : [];
  const coveredSections = currentOff ? currentOff.sections.filter((s) => citedSecIds.has(s.id)) : [];

  const issues = [];
  if (unmatchedCitations.length) issues.push("unmatched_citations:" + unmatchedCitations.length);
  if (brokenFragments.length) issues.push("broken_text_fragments:" + brokenFragments.length);
  for (const [url, off] of fetched) if (!off) issues.push("fetch_failed:" + url);

  return {
    key,
    title: doc.t,
    multiVersion: true,
    sourceUrl: currentUrl,
    currentTextUrl: currentUrl,
    versions: versionsReport,
    officialCounts: currentOff ? { divisions: currentOff.divisions.length, titles: currentOff.titles.length, sections: currentOff.sections.length } : { divisions: 0, titles: 0, sections: 0 },
    trackedCounts: { topicCards: (doc.m || []).length, citations: byCite.size, fragments: ex.fragments.length },
    verifiedCitations: verifiedCitations.map((c) => c.kind + ":" + c.id),
    unmatchedCitations,
    verifiedFragments,
    brokenFragments,
    coveredTitles: coveredTitles.map((t) => t.label + (t.title ? ": " + t.title : "")),
    absentTitles: absentTitles.map((t) => t.label + (t.title ? ": " + t.title : "")),
    coveredSections: coveredSections.map((s) => s.label),
    absentSectionsCount: absentSections.length,
    citationsValid: unmatchedCitations.length === 0 && brokenFragments.length === 0 && byCite.size > 0 && [...fetched.values()].every(Boolean),
    issues,
  };
}

async function fetchOfficial(url, fetchFn) {
  try {
    const resp = await fetchFn(url, { headers: { "User-Agent": "PolitiDex-BillSectionVerifier/1.0" } });
    if (!resp.ok) return null;
    const html = await resp.text();
    return parseOfficialBillSections(html, { format: textFormat(url) });
  } catch {
    return null;
  }
}

export async function verifyBillLive(key, doc, fetchFn = globalThis.fetch) {
  if (!doc) {
    return { key, title: "", sourceUrl: null, error: "Bill not found in db/bill-docs.json", citationsValid: false, issues: ["bill_not_found"] };
  }
  if (isMultiVersionBill(doc)) {
    const meta = billTextVersions(doc);
    const ex = extractVersionedCitations(doc);
    const urls = [...new Set([...meta.map((v) => v.url), ...ex.referenced])];
    const fetched = new Map();
    for (const url of urls) fetched.set(url, await fetchOfficial(url, fetchFn));
    return compareVersionedBill(key, doc, fetched, meta);
  }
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

// Executive nominations (e.g. "119|Blanche — AG", "119|PN11-7") are Senate
// confirmations, not bills: they have no statutory sections (Sec. 101), so a
// missing section citation is not a gap for them. Other checks still apply.
export function isNominationDoc(key, doc = {}) {
  const num = String((doc && doc.n) || String(key || "").split("|").slice(1).join("|")).trim();
  if (/^PN\s*\d+/i.test(num)) return true;
  if (/\s[\u2014\u2013-]\s/.test(num) && !/^(?:H\.|S\.)/i.test(num)) return true;
  if (/^Nomination of\b/i.test(String((doc && doc.t) || ""))) return true;
  return false;
}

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
      const isText = validUrl && (isBillTextUrl(u) || isUtahEnrolledXml(u));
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
    if (absentCitationTopics.length > 0 && !isNominationDoc(key, doc)) {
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

function gitShowJson(root, ref, file) {
  try {
    const raw = execFileSync("git", ["show", ref + ":" + file], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Every bill added or modified vs baseRef, tagged { key, status: "added" | "modified" }.
// A bill counts as modified when its db/bill-docs.json entry changed, or when its
// db/bill-record.json or bill-official.json entry changed (record, status, history).
export function getChangedBills(root = ROOT, baseRef = "origin/main") {
  const cur = loadRepoBillData(root);
  const baseDocsFile = gitShowJson(root, baseRef, "db/bill-docs.json");
  if (!baseDocsFile) return Object.keys(cur.docs).map((key) => ({ key, status: "added" }));
  const baseDocs = baseDocsFile.docs || {};
  const baseRec = (gitShowJson(root, baseRef, "db/bill-record.json") || {}).records || {};
  const baseOff = (gitShowJson(root, baseRef, "bill-official.json") || {}).docs || {};
  const out = [];
  for (const [k, doc] of Object.entries(cur.docs)) {
    if (!Object.prototype.hasOwnProperty.call(baseDocs, k)) {
      out.push({ key: k, status: "added" });
      continue;
    }
    const diff =
      JSON.stringify(baseDocs[k]) !== JSON.stringify(doc) ||
      JSON.stringify(baseRec[k] ?? null) !== JSON.stringify(cur.records[k] ?? null) ||
      JSON.stringify(baseOff[k] ?? null) !== JSON.stringify(cur.officialDocs[k] ?? null);
    if (diff) out.push({ key: k, status: "modified" });
  }
  return out;
}

export function getChangedBillKeys(root = ROOT, baseRef = "origin/main") {
  return getChangedBills(root, baseRef).map((c) => c.key);
}

function loadBaseAuditContext(root, baseRef) {
  const baseDocsFile = gitShowJson(root, baseRef, "db/bill-docs.json");
  if (!baseDocsFile) return null;
  return {
    docs: baseDocsFile.docs || {},
    records: (gitShowJson(root, baseRef, "db/bill-record.json") || {}).records || {},
    officialDocs: (gitShowJson(root, baseRef, "bill-official.json") || {}).docs || {},
  };
}

// ── No-regression ratchet for --changed ─────────────────────────────────────
// A cleanup PR that fixes some baseline gaps on a pre-existing bill (adds its
// record, status or history) must not fail because that bill still carries
// OTHER gaps it already had on the base branch. So for --changed:
//   · ADDED bill     → fails if it has 1+ gate flags.
//   · MODIFIED bill  → fails only if it introduces a NEW gate flag kind, or
//                      WORSENS one (more affected topic cards than on base).
//                      Gate flags it already had on base, no worse, are
//                      reported as baseline warnings, not failures.
function gateCount(flag) {
  return typeof flag.count === "number" ? flag.count : 1;
}

export function ratchetChangedBills(root, baseRef, changed) {
  const cur = loadRepoBillData(root);
  const base = loadBaseAuditContext(root, baseRef);
  const rows = [];
  for (const { key, status } of changed) {
    const now = auditBillDoc(key, cur.docs[key], { records: cur.records, officialDocs: cur.officialDocs });
    const was = status === "modified" && base && base.docs[key]
      ? auditBillDoc(key, base.docs[key], { records: base.records, officialDocs: base.officialDocs })
      : null;
    const baseMap = new Map((was ? was.blockingFlags : []).map((f) => [f.kind, gateCount(f)]));
    const regressions = [];
    const baseline = [];
    for (const f of now.blockingFlags) {
      const before = baseMap.has(f.kind) ? baseMap.get(f.kind) : 0;
      if (status === "modified" && was && before > 0 && gateCount(f) <= before) baseline.push({ ...f, before });
      else regressions.push({ ...f, before });
    }
    const fixed = was ? was.blockingFlags.filter((f) => !now.blockingFlags.some((g) => g.kind === f.kind)).map((f) => f.kind) : [];
    rows.push({ key, status, result: now, regressions, baseline, fixed, ratchetPass: regressions.length === 0 });
  }
  return rows;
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
          console.log("    UNMATCHED CITATIONS: " + r.unmatchedCitations.map((u) => u.raw + " (" + u.topicKey + ")" + (u.checkedAgainst ? " checked against " + u.checkedAgainst.join(", ") : "") + (u.foundInOtherVersion && u.foundInOtherVersion.length ? "; found in " + u.foundInOtherVersion.join(", ") : "")).join(", "));
        }
        if (r.brokenFragments.length > 0) {
          console.log("    BROKEN FRAGMENTS: " + r.brokenFragments.map((b) => b.fragment + " (" + b.topicKey + ")" + (b.checkedAgainst ? " checked against " + b.checkedAgainst : "") + (b.foundInOtherVersion && b.foundInOtherVersion.length ? "; found in " + b.foundInOtherVersion.join(", ") : "")).join(", "));
        }
        if (r.multiVersion && Array.isArray(r.versions)) {
          console.log("    Versions checked (" + r.versions.length + "), each citation/fragment against the version it belongs to:");
          for (const v of r.versions) {
            console.log("      - [" + v.role + "] " + v.url + (v.fetched ? "" : " (FETCH FAILED)"));
            if (v.structure) console.log("          structure: " + v.structure.divisions + " division(s), " + v.structure.titles + " title(s), " + v.structure.sections + " section(s) | citations " + v.citationsVerified + "/" + v.citationsChecked + " | fragments " + v.fragmentsVerified + "/" + v.fragmentsChecked);
          }
        }
      }
    }
    if (opts.strict && validCount < liveReports.length) process.exit(1);
    process.exit(0);
  }

  if (opts.changed && !opts.live) {
    const changed = getChangedBills(ROOT, opts.changed);
    const rows = ratchetChangedBills(ROOT, opts.changed, changed);
    const failed = rows.filter((r) => !r.ratchetPass);
    if (opts.json) {
      console.log(JSON.stringify({ mode: "changed", baseRef: opts.changed, changedBills: rows.length, failed: failed.length, passed: failed.length === 0, rows: rows.map((r) => ({ key: r.key, status: r.status, ratchetPass: r.ratchetPass, regressions: r.regressions, baseline: r.baseline, fixed: r.fixed, flags: r.result.flags })) }, null, 2));
    } else {
      console.log("PolitiDex Bill-Section Verifier — PR gate vs " + opts.changed + " (" + rows.length + " bill(s) added or modified; no-regression ratchet)");
      console.log("  Added: " + rows.filter((r) => r.status === "added").length + " | Modified: " + rows.filter((r) => r.status === "modified").length);
      console.log("  Gate failures (new bills with gate flags, or modified bills with new/worsened gate flags): " + failed.length);
      console.log("  Modified bills still carrying baseline gate flags from " + opts.changed + " (warnings only): " + rows.filter((r) => r.baseline.length > 0).length);
      console.log("\n  Per-bill details:");
      for (const r of rows) {
        const icon = r.ratchetPass ? "✓" : "✗";
        console.log("    " + icon + " " + r.key + " [" + r.status + "] (" + r.result.citedCount + "/" + r.result.topicCount + " cited, " + r.result.anchoredCount + " anchored, " + r.result.effectLineCount + "/" + r.result.topicCount + " effect lines)");
        for (const f of r.regressions) console.log("        - [FAIL " + f.kind + "] " + f.detail + (r.status === "modified" && f.before ? " (was " + f.before + " on " + opts.changed + ")" : ""));
        for (const f of r.baseline) console.log("        - [baseline warning " + f.kind + "] " + f.detail + " (already on " + opts.changed + ", not worsened)");
        if (r.fixed.length) console.log("        - [fixed] " + r.fixed.join(", "));
        for (const f of r.result.flags) if (!BLOCKING_FLAG_KINDS.has(f.kind)) console.log("        - [info " + f.kind + "] " + f.detail);
      }
      console.log(failed.length ? "\n✗ PR gate failed: " + failed.map((r) => r.key).join(", ") : "\n✓ PR gate passed: no new or worsened gate flags.");
    }
    process.exit(failed.length ? 1 : 0);
  }

  const report = auditAllBills(ROOT, targetKeys);
  const { summary, results } = report;

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const scopeLabel = targetKeys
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

    if (opts.verbose || targetKeys) {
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
