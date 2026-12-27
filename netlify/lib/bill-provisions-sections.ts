// ─────────────────────────────────────────────────────────────────────────────
// Provisions generator — section-by-section issue map with multi-touch counts
// ─────────────────────────────────────────────────────────────────────────────
// The plain-language "What this bill does" points are rewritten from the short
// CRS summary, which cannot show every section of a bill. This reads the bill's
// OWN text, section by section, and records every canonical issue key each
// section touches (the same section reader the vote-actions tagger uses,
// vote-actions-core.ts readSectionTopics, over the full 252-key register), and
// every distinct WAY a section touches a key: each subsection — or, in a
// section with no subsections, each sentence — that touches the key on its own
// is one touch. So a section that funds border barriers in (a) and hires Border
// Patrol agents in (b) counts two touches on border security.
//
// Definitions, findings and sense-of-Congress sections are read but marked
// non-operative, and their touches are listed but not counted, matching the
// tagger's rule that such sections do not make a topic one the bill acts on.
//
// When no bill text is on file, the CRS summary is split into sentences and
// read the same way; the map then says basis "summary" so a later run with the
// text rebuilds it from the sections.
//
// Pure: no database, no Blobs, no network.

import { bodySections, isNonOperativeSection } from "./bill-text.js";
import { readSectionTopics } from "./vote-actions-core.ts";
import { sectionLabel } from "./tagger-side-rules.js";
import { fnv1a } from "./bill-provisions-core.ts";
import issueKeysFile from "../../db/issue-keys.json" with { type: "json" };

export const SECTION_MAP_VERSION = "bp-sections-v1";
const CANONICAL = new Set<string>(((issueKeysFile as any).keys || []) as string[]);
export const canonicalIssueKeys = (): string[] => [...CANONICAL];

export type Touch = { ref: string; unit: string; q: string };
export type SectionEntry = { ref: string; heading: string; operative: boolean; keys: string[]; touches: number };
export type SectionMap = {
  v: string;
  basis: "bill_text" | "summary";
  textVersion?: string | null;
  sectionsRead: number;
  sections: SectionEntry[];
  // Every canonical key touched, with each distinct touch (section + subsection / sentence).
  touches: Record<string, Touch[]>;
  // Counted touches per key (operative sections only).
  touchCounts: Record<string, number>;
  keys: string[];
  totalTouches: number;
  sig: string;
};

const clip = (s: string, n = 280) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");

export function sectionHeading(section: string): string {
  const s = String(section || "").trim();
  const m = /^(?:SEC(?:TION)?\.?\s*[0-9]+[A-Za-z]?\.?|TITLE\s+[IVXLC0-9]+\.?|DIVISION\s+[A-Z]+\.?)\s+([^.]{2,120})\./i.exec(s);
  return m ? m[1].trim() : "";
}

function isHeadingOnly(piece: string, section: string): boolean {
  const p = piece.trim().replace(/\.$/, "").trim();
  if (!p || p.length > 140) return false;
  const heading = sectionHeading(section);
  const labelled = /^(?:SEC(?:TION)?\.?\s*[0-9]+[A-Za-z]?\.?|TITLE\s+[IVXLC0-9]+\.?|DIVISION\s+[A-Z]+\.?)\s*/i.test(p);
  // Either the label itself ("SEC. 5. NORTHERN BORDER.") or the heading text left
  // after a short "SEC. 5." was dropped as too short to be its own sentence.
  if (!(labelled || (heading && p.toUpperCase() === heading.toUpperCase()))) return false;
  // A heading is a short label with no verb of its own.
  return !/\b(?:shall|may|is|are|amends?|strikes?|inserts?)\b/i.test(p);
}

export function sectionRef(section: string, index: number): string {
  const label = sectionLabel(section);
  if (label) return `Sec. ${label}`;
  const t = /^\s*(TITLE\s+[IVXLC0-9]+|DIVISION\s+[A-Z]+)\b/i.exec(section);
  if (t) return t[1].toUpperCase().replace(/\s+/g, " ");
  return `Part ${index + 1}`;
}

// Subsections "(a) …", "(b) …" at the top level of a section, else sentences.
export function splitUnits(section: string): Array<{ unit: string; text: string }> {
  const s = String(section || "").replace(/\s+/g, " ").trim();
  const marks: Array<{ at: number; label: string }> = [];
  const re = /(?:^|[\s.;:—-])\(([a-z])\)\s+(?=[A-Z"“(])/g;
  let m: RegExpExecArray | null;
  let expect = "a";
  while ((m = re.exec(s))) {
    // Only a run that starts at (a) and moves forward is a subsection list;
    // "(c)" inside a citation ("section 5(c)") is not followed by a capital after a space usually, but guard anyway.
    if (m[1] === expect) {
      marks.push({ at: m.index + m[0].indexOf("("), label: m[1] });
      expect = String.fromCharCode(expect.charCodeAt(0) + 1);
    }
  }
  if (marks.length >= 2) {
    const out: Array<{ unit: string; text: string }> = [];
    const lead = s.slice(0, marks[0].at).trim();
    if (lead.length >= 30) out.push({ unit: "", text: lead });
    marks.forEach((mk, i) => {
      const end = i + 1 < marks.length ? marks[i + 1].at : s.length;
      out.push({ unit: `(${mk.label})`, text: s.slice(mk.at, end).trim() });
    });
    return out;
  }
  const sentences = s.split(/(?<=[.;])\s+(?=[A-Z"(])/).map((x) => x.trim()).filter((x) => x.length >= 15);
  return (sentences.length ? sentences : [s]).map((text) => ({ unit: "", text }));
}

// The shared topic clean-up removes property-boundary wording, and its pattern
// ("southern border … ") also swallows the national border: "construct physical
// barriers along the southern border" lost "southern border" and with it the
// border topic, so a subsection that builds border barriers counted no touch.
// Here a directional border that is NOT a property description ("the southern
// border of said parcel", "thence …") is rewritten to a strong border phrase (directional + border security) before the
// reader runs, so the border topic is read. Only this map's reading changes;
// the tagger's own clean-up is untouched.
const NATIONAL_BORDER = /\b(northern|southern|southwestern|southeastern)\s+border\b(?!\s+(?:line\s+)?(?:of|between)\s+(?:said|the)\s+(?:property|lot|parcel|tract|square|land|premises)\b)/gi;
export function keepNationalBorder(text: string): string {
  return String(text || "").replace(NATIONAL_BORDER, "border security");
}

function keysOf(texts: string[], operativeFlags?: boolean[]): Array<Set<string>> {
  if (!texts.length) return [];
  const { perSection } = readSectionTopics(texts.map(keepNationalBorder));
  return perSection.map((mp, i) => {
    const out = new Set<string>();
    if (operativeFlags && !operativeFlags[i]) return out;
    for (const k of mp.keys()) if (CANONICAL.has(k)) out.add(k);
    return out;
  });
}

export function sectionMapSignature(basis: string, text: string): string {
  return `${SECTION_MAP_VERSION}|${basis}|${fnv1a(text)}`;
}

export function buildSectionMap(input: { text?: string | null; summary?: string | null; textVersion?: string | null }): SectionMap | null {
  const text = String(input.text || "").trim();
  const summary = String(input.summary || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const basis: SectionMap["basis"] = text ? "bill_text" : "summary";
  let sections: string[];
  if (text) sections = bodySections(text);
  else if (summary.length >= 40) sections = [summary];
  else return null;
  if (!sections.length) return null;

  const operative = sections.map((s) => !isNonOperativeSection(s));
  const secKeys = keysOf(sections);
  const entries: SectionEntry[] = [];
  const touches: Record<string, Touch[]> = {};
  const touchCounts: Record<string, number> = {};

  sections.forEach((sec, i) => {
    const ref = basis === "bill_text" ? sectionRef(sec, i) : `Summary sentence`;
    let units = splitUnits(sec);
    // A section's own label and heading ("SEC. 5. NORTHERN BORDER.") name the
    // section; they are not a separate way the section acts. When the heading
    // is split off as its own sentence, fold it into the sentence after it.
    if (basis === "bill_text" && units.length >= 2 && units[0].unit === "" && isHeadingOnly(units[0].text, sec)) {
      units = [{ unit: units[1].unit, text: `${units[0].text} ${units[1].text}` }, ...units.slice(2)];
    }
    const unitKeys = keysOf(units.map((u) => u.text));
    const found = new Set<string>(secKeys[i]);
    const perKeyUnits = new Map<string, number[]>();
    unitKeys.forEach((ks, ui) => { for (const k of ks) { found.add(k); if (!perKeyUnits.has(k)) perKeyUnits.set(k, []); perKeyUnits.get(k)!.push(ui); } });
    let n = 0;
    for (const k of [...found].sort()) {
      const uis = perKeyUnits.get(k) || [];
      const list = uis.length ? uis.map((ui) => ({ ref, unit: units[ui].unit, q: clip(units[ui].text) })) : [{ ref, unit: "", q: clip(sec) }];
      // Summary basis: refs name the sentence.
      const fixed = basis === "summary" ? list.map((t, j) => ({ ...t, ref: `Summary ${(uis[j] ?? 0) + 1}` })) : list;
      if (!touches[k]) touches[k] = [];
      touches[k].push(...fixed);
      if (operative[i]) { touchCounts[k] = (touchCounts[k] || 0) + fixed.length; n += fixed.length; }
    }
    entries.push({ ref: basis === "summary" ? "Summary" : ref, heading: sectionHeading(sec), operative: operative[i], keys: [...found].sort(), touches: n });
  });

  const keys = Object.keys(touches).sort();
  const totalTouches = Object.values(touchCounts).reduce((a, b) => a + b, 0);
  return {
    v: SECTION_MAP_VERSION, basis, ...(basis === "bill_text" ? { textVersion: input.textVersion || null } : {}),
    sectionsRead: sections.length, sections: entries, touches, touchCounts, keys, totalTouches,
    sig: sectionMapSignature(basis, basis === "bill_text" ? text : summary),
  };
}
