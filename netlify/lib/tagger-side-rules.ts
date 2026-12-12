// ─────────────────────────────────────────────────────────────────────────────
// Tagger side rules (suggestion tooling) — pure functions, no database, no network.
// ─────────────────────────────────────────────────────────────────────────────
// Lessons from the BAAJA + batch 7 comparison of the offline tagger
// (va-tagger-v17 + the side proposer in vr-issue-proposals.ts) against the
// hand-scored sides. NOTHING here touches a score, a weight, a stored side, a
// ground-truth check, the Evidence Locker or a publish / promotion rule. It
// only changes what the tagger and the side proposer SUGGEST:
//
//   1. DIRECTION PER TOPIC (topicDirection). The proposer used to give every
//      topic on a bill one side, set by cue words anywhere in the title or CRS
//      summary ("limits", "ban", "exempt"). A topic now reads its OWN text:
//        · energy / nuclear production keys: a bill that speeds, builds or
//          expands production is Supports even when its summary also says
//          "limits" (judicial review) or "exempts" (from NEPA); only a ban,
//          moratorium, halt or cancellation OF production reads as Opposes.
//        · gun_safety: a ban or restriction on firearms is Supports (and its
//          mirror, gun_rights, is Opposes); deregulating or repealing gun
//          rules, or national carry reciprocity, is Opposes.
//      Every other key keeps the old bill-wide reading exactly.
//   2. SECTION EVIDENCE (evidenceSections / citedSectionIndexes). A topic SIDE
//      may be set only by an operative body section (not a title, CRS summary,
//      subject term, definitions, findings or sense-of-Congress section) and,
//      when cited sections are supplied, only by those sections. Other matches
//      still LIST the topic.
//   3. MAIL BALLOT ID (mailBallotRule). A rule that a ballot cast other than in
//      person (mail, absentee) is accepted only with a copy of photo ID, or the
//      last four Social Security digits plus an affidavit, is mail_voting
//      Opposes (it adds a burden). A sworn-statement alternative that EASES an
//      ID requirement is not Opposes.
//   4. CUE-WORD NOISE (denoise, tariffsAreUtilityOnly, resolveTitles). The
//      utility "transmission tariff" is not a trade tariff; "Gold Book" is not
//      gold; "import" inside a firearm ban is not trade; "nuclear materials"
//      in a firearm-ban exemption is not an energy topic; and a stored display
//      title that does not match the bill's own short title (a vehicle bill's
//      old name) is not read.
// ─────────────────────────────────────────────────────────────────────────────

import { BODY_SECTION_SEP, isNonOperativeSection } from "./bill-text.js";

export type Side = "yea_supports" | "yea_opposes";
export const SIDE_RULES_VERSION = "tagger-side-rules-v1";

const str = (v: unknown) => String(v ?? "").trim();

// A restriction / reversal cue anywhere in a measure's title or summary: the
// bill-wide direction the proposer has always used (kept for every key that has
// no rule of its own below).
export const REVERSAL_CUES =
  /\b(?:repeal\w*|rescind\w*|rescission\w*|disapprov\w*|nullif\w*|terminat\w*|prohibit\w*|ban|bans|banned|banning|restrict\w*|block\w*|defund\w*|roll(?:ing)?[- ]back|overturn\w*|eliminat\w*|limit|limits|limited|limiting|limitations?|freez\w*|deny\w*|denial|suspend\w*|suspension|withdraw\w*|revok\w*|revocation|exempt\w*|waiv\w+|delay\w*|cuts?|cutting|reduc\w+|proof of citizenship|voter id|concealed carry|reciprocity|deregulat\w*)\b/i;

// ── Titles ───────────────────────────────────────────────────────────────────
const TITLE_FILLER = new Set(["act", "acts", "the", "and", "for", "of", "to", "a", "an", "in", "on", "by", "with", "from", "or", "its", "other", "purposes", "amend", "amendments", "bill", "resolution", "joint", "concurrent", "united", "states", "america", "american", "americans", "national", "federal", "provide", "require", "certain", "establish", "relating", "respect"]);
const titleWords = (t: string) => new Set(String(t || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/).filter((w) => w.length > 2 && !/^\d+$/.test(w) && !TITLE_FILLER.has(w)).map((w) => w.replace(/(?:ies|es|s)$/, "")));
// Does the short display name share a real word with another title? (An audit
// found 163 display names that share none; those names are not read.)
export function titlesShareWords(display: string, official: string): boolean {
  if (!display) return true;
  const o = titleWords(official);
  return [...titleWords(display)].some((w) => o.has(w));
}

// A vehicle bill: the chamber passed an amendment that strikes everything after
// the enacting clause of an unrelated bill and inserts another bill's text. The
// stored display title and official title still name the OLD bill; the text's
// own short title names the real one.
export function isSubstituteVehicle(text: string | null | undefined): boolean {
  const head = str(text).slice(0, 700);
  return /^that the bill from the (?:senate|house)\b[\s\S]{0,400}?\bentitled\b/i.test(head) || /\bstrike out all after the enacting clause\b/i.test(head);
}

// The lead title of a CRS summary: "Safeguard American Voter Eligibility Act or
// the SAVE America Act This bill requires …" → the words before "This bill".
export function summaryLeadTitle(summary: string | null | undefined): string {
  const m = /^\s*(.{4,200}?)\s+(?:This|These|The)\s+(?:bill|act|resolution|joint resolution|concurrent resolution)\b/.exec(str(summary));
  return m ? str(m[1]) : "";
}

export type TitleInput = {
  title?: string | null; shortTitle?: string | null; officialTitle?: string | null; summary?: string | null;
  text?: string | null; textShortTitle?: string | null;
};
export type ResolvedTitles = { title: string; shortTitle: string; officialTitle: string; replaced: boolean; vehicle: boolean; reference: string };
// Decide which stored titles the tagger and the side proposer may READ.
// With no reference to check against (no text short title, and no vehicle text
// whose summary names the real bill) nothing changes: every title is read as it
// always was. With one, a display title that shares no real word with the
// reference is not read, and the reference is read in its place; on a vehicle
// bill the official title (also the old bill's) is not read either.
export function resolveTitles(m: TitleInput): ResolvedTitles {
  const title = str(m.title), shortTitle = str(m.shortTitle), officialTitle = str(m.officialTitle);
  const vehicle = isSubstituteVehicle(m.text);
  const ref = str(m.textShortTitle) || (vehicle ? summaryLeadTitle(m.summary) : "");
  const same: ResolvedTitles = { title, shortTitle, officialTitle, replaced: false, vehicle, reference: ref };
  if (!ref) return same;
  const usable = (t: string) => !t || titlesShareWords(t, ref) || (!vehicle && (!officialTitle || titlesShareWords(t, officialTitle)));
  const bad = !usable(title) || !usable(shortTitle);
  if (!bad && !vehicle) return same;
  if (!bad) return { ...same, officialTitle: "" };
  return { title: ref, shortTitle: "", officialTitle: vehicle ? "" : officialTitle, replaced: true, vehicle, reference: ref };
}

// ── Sections: labels, quoted-in sections, cited sections ─────────────────────
const SEC_LABEL = /^\s*(?:SEC(?:TION)?S?\.?\s*)?(\d{1,5}[A-Za-z]{0,2})\s*\./i;
export function sectionLabel(raw: string): string | null {
  const m = SEC_LABEL.exec(String(raw || ""));
  return m ? m[1].toUpperCase() : null;
}
const OPENS_QUOTED = /(?:\bthe following(?: new)?(?: [a-z]+)?|\bas follows|:)\s*["\u201c\u201d]?\s*$/i;
// A section the bill QUOTES into another law ("… inserting after section 303
// the following new section: 303A. …") is a separate chunk in the text, but it
// belongs to the section that quotes it. True for such a chunk: the one before
// it ends by introducing a quote, and its own label is not the next number.
export function quotedInFlags(sections: string[]): boolean[] {
  const out: boolean[] = [];
  let prevTop: number | null = null;
  for (let i = 0; i < sections.length; i++) {
    const label = sectionLabel(sections[i]);
    const n = label ? parseInt(label, 10) : null;
    const successor = n != null && prevTop != null && n === prevTop + 1;
    const nested = i > 0 && prevTop != null && label != null && !successor && OPENS_QUOTED.test(str(sections[i - 1]));
    out.push(nested);
    if (!nested && n != null) prevTop = n;
  }
  return out;
}

export type CitedSpec = { labels: Set<string>; ranges: Array<[number, number]> };
// "Sec. 24", 24, "24(b)", "1501-1503", "Secs. 1501–1503", ["6", "303A"]
export function parseCited(cited: unknown): CitedSpec | null {
  if (cited == null) return null;
  const list = Array.isArray(cited) ? cited : [cited];
  if (!list.length) return null;
  const spec: CitedSpec = { labels: new Set(), ranges: [] };
  for (const item of list) {
    const s = String(item ?? "").replace(/\([^)]*\)/g, " ");
    for (const m of s.matchAll(/(\d{1,5}[A-Za-z]{0,2})(?:\s*[-\u2013\u2014]\s*(\d{1,5}))?/g)) {
      if (m[2]) spec.ranges.push([parseInt(m[1], 10), parseInt(m[2], 10)]);
      else spec.labels.add(m[1].toUpperCase());
    }
  }
  return spec; // a spec that parsed to nothing matches nothing: no side from guesswork
}
// Indexes of the sections the citation points at (a quoted-in section counts
// with the section that quotes it).
export function citedSectionIndexes(sections: string[], spec: CitedSpec): Set<number> {
  const nested = quotedInFlags(sections);
  const hit = (lab: string | null, exactOnly: boolean) => {
    if (!lab) return false;
    if (spec.labels.has(lab)) return true;
    if (exactOnly) return false;
    const n = parseInt(lab, 10);
    return spec.ranges.some(([a, b]) => n >= Math.min(a, b) && n <= Math.max(a, b));
  };
  const out = new Set<number>();
  let parent: string | null = null;
  sections.forEach((raw, i) => {
    const own = sectionLabel(raw);
    if (!nested[i]) parent = own;
    if (nested[i] ? hit(own, true) || hit(parent, false) : hit(own, false)) out.add(i);
  });
  return out;
}
// A section may set a side only when it is operative body text.
export const isOperativeSection = (raw: string) => !isNonOperativeSection(raw);

// ── Per-topic direction ──────────────────────────────────────────────────────
const MIRROR: Record<string, string> = { gun_safety: "gun_rights", gun_rights: "gun_safety" };
export const mirrorKey = (key: string): string | null => MIRROR[key] || null;
export const oppositeSide = (s: Side): Side => (s === "yea_supports" ? "yea_opposes" : "yea_supports");

const GUN_CTX = /\b(?:concealed[- ]carry|firearms?|guns?|handguns?|rifles?|shotguns?|semiautomatic|assault weapons?|ammunition|feeding devices?|gun owners?|second amendment|2nd amendment)\b/i;
const PRO_GUN =
  /\b(?:concealed[- ]carry reciprocity|national (?:concealed[- ]carry )?reciprocity|reciprocity (?:for|of)\b[^.]{0,60}\b(?:concealed|carry|firearm)|deregulat\w+|repeal\w*\b[^.]{0,100}\b(?:firearms?|guns?|national firearms act|brady|assault weapons?|gun[- ]control)|rescind\w*\b[^.]{0,100}\b(?:firearms?|guns?)|preempt\w*\b[^.]{0,80}\b(?:firearms?|guns?)|protect\w*\b[^.]{0,50}\b(?:second amendment|right to keep and bear arms|lawful gun owners|law-abiding gun owners)|(?:second|2nd) amendment (?:protection|rights?|preservation|sanctuary)|prohibit\w*\s+(?:the\s+)?(?:department|agency|secretary|attorney general|bureau|federal|payment card|bank|financial|card network|merchant|state|local)\b[^.]{0,140}\bfrom\b[^.]{0,140}\b(?:firearms?|guns?|NICS|national instant criminal))\b/i;
const GUN_RESTRICT =
  /\b(?:ban|bans|banned|banning|prohibit\w*|restrict\w*|unlawful for any person|makes? it a crime|background checks?|red[- ]flag|extreme risk|safe(?:ly)? stor\w+|waiting periods?|ghost guns?|straw purchas\w+|large[- ]capacity)\b/i;

const ENERGY_KEYS = new Set(["energy_production", "nuclear_power", "offshore_drilling"]);
const ENERGY_SUBJECT =
  /\b(?:oil|natural gas|LNG|crude|coal|pipelines?|fossil fuels?|petroleum|drilling|fracking|geothermal|hydropower|nuclear (?:power|energy|plants?|reactors?|facilit\w+|fuel)|reactors?|power plants?|energy (?:production|projects?|infrastructure|facilit\w+|resources|supply)|electric(?:ity)? (?:generation|transmission)|transmission (?:lines?|facilit\w+|projects?|service)|interconnection|licens\w+)\b/i;
const ENERGY_EXPAND =
  /\b(?:expedit\w+|streamlin\w+|accelerat\w+|speed\w*|expand\w*|increas\w+ (?:the )?(?:domestic )?(?:production|supply|capacity|generation)|(?:build|built|construct|deploy|develop|site)\w*|authoriz\w+ (?:the )?(?:construction|operation|leasing|drilling|licens\w+|export\w*|production)|lease sales?|facilitat\w+|promot\w+|enhanc\w+ (?:\w+ ){0,2}(?:production|capacity|infrastructure)|issu\w+ (?:of )?(?:a |the )?(?:permits?|licenses?|authorizations?)|deadlines? for|timely|approv\w+ (?:of )?(?:\w+ ){0,3}(?:pipelines?|projects?|applications?|licenses?))\b/i;
const ENERGY_RESTRICT =
  /\b(?:ban\w*|prohibit\w*|moratori\w+|phase[- ]?out|halt\w*|cancel\w*|revok\w*|terminat\w+ (?:\w+ ){0,3}(?:leases?|permits?|licenses?)|withdraw\w* (?:\w+ ){0,4}(?:from )?(?:leasing|mineral|oil and gas)|shut(?:ting)? down|terminat\w+ (?:\w+ ){0,3}(?:emergency|declaration|executive order)|(?:no|may not|shall not|cannot) (?:\w+ ){0,2}(?:issue|approve|grant|authorize|permit|allow)\w*|restrict\w* (?:\w+ ){0,3}(?:production|leasing|drilling|exports?|development)|reduc\w+ (?:\w+ ){0,2}(?:production|drilling|leasing))\b/i;

export type DirectionResult = { side: Side; rule: string };
const sentencesOf = (texts: string[]) => texts.join(" ").replace(/\bU\.S\.C\./g, "USC").split(/(?<=[.;])\s+/);

// A key-specific direction read from the topic's OWN text (title + summary when
// the caller has no body evidence). null = no rule for this key / no clear
// reading: the caller keeps the bill-wide direction it always used.
export function topicDirection(key: string, texts: string[]): DirectionResult | null {
  const all = texts.map(str).filter(Boolean);
  if (!all.length) return null;
  const joined = all.join(" ");
  // A House rule only sets the terms of debate on other bills: it reads no direction for any topic.
  if (/\bprovid\w+ for (?:the )?consideration of\b/i.test(joined.slice(0, 400))) return null;
  if (key === "gun_safety" || key === "gun_rights") {
    if (!GUN_CTX.test(joined)) return null;
    // Arms exports to a foreign country are foreign policy, not a domestic gun law.
    if (/\b(?:foreign|export\w*|arms sales?|Arms Export Control Act)\b/i.test(joined) && !/\b(?:background checks?|possess\w*|transfers?|purchas\w+|licensed dealers?)\b/i.test(joined)) return null;
    // gun_rights is the mirror of gun_safety: restricting guns Supports safety and Opposes rights.
    const flip = (x: Side): Side => (key === "gun_rights" ? oppositeSide(x) : x);
    if (PRO_GUN.test(joined)) return { side: flip("yea_opposes"), rule: "gun-deregulation" };
    if (GUN_RESTRICT.test(joined)) return { side: flip("yea_supports"), rule: "gun-restriction" };
    return null;
  }
  if (ENERGY_KEYS.has(key)) {
    // A bill whose own action ends an energy emergency / executive order is an act against the expansion it describes
    // (its summary then lists the order's expediting and approving language, which is not what the bill does).
    if (/\b(?:terminat\w+|end(?:s|ing)?|revok\w+|rescind\w*)\b\s+(?:the\s+)?(?:national\s+)?(?:energy\s+)?(?:emergency|declaration|executive order)\b/i.test(joined.slice(0, 600))) return { side: "yea_opposes", rule: "energy-emergency-termination" };
    let expand = 0, restrict = 0;
    for (const s of sentencesOf(all)) {
      if (!ENERGY_SUBJECT.test(s)) continue;
      if (ENERGY_EXPAND.test(s)) expand++;
      if (ENERGY_RESTRICT.test(s)) restrict++;
    }
    if (expand > 0 && expand > restrict) return { side: "yea_supports", rule: "energy-expansion" };
    if (restrict > expand) return { side: "yea_opposes", rule: "energy-restriction" };
    return null;
  }
  return null;
}

// A generic direction for evidence text of a key with no rule above. Only an UNAMBIGUOUS reading
// returns a side: the section builds, funds, expands or requires the thing (Supports), or repeals,
// bans, ends or nullifies it (Opposes). Relief language ("exempt", "waive", "shall not be required")
// has no universal direction (an exemption helps a farmer and weakens a pesticide rule), and mixed
// cues are no reading at all: both return no side, for a reviewer to set.
const GENERIC_EXPAND = /\b(?:expedit\w+|streamlin\w+|accelerat\w+|expand\w*|establish\w*|authoriz\w+|fund\w*|grants?|compensat\w+|build\w*|construct\w*|promot\w+|facilitat\w+|increas\w+|require\w*|strengthen\w*|improv\w+)\b/i;
const STRONG_REVERSAL = /\b(?:repeal\w*|rescind\w*|nullif\w*|terminat\w*|eliminat\w*|prohibit\w*|ban|bans|banned|banning|defund\w*|roll(?:ing)?[- ]back|overturn\w*|revok\w*|revocation|disapprov\w+)\b/i;
const RELIEF_LANGUAGE = /\b(?:exempt\w*|waiv\w+|shall not be required|shall not require|(?:no|not) (?:\w+ ){0,2}(?:permit|license|requirement)s? (?:shall be|is|are) required|not be subject to)\b/i;
export type EvidenceDirection = { side: Side | null; rule: string };
export function evidenceDirection(texts: string[]): EvidenceDirection {
  const t = texts.join(" ");
  const rev = STRONG_REVERSAL.test(t), expand = GENERIC_EXPAND.test(t), relief = RELIEF_LANGUAGE.test(t);
  if (relief) return { side: null, rule: "relief-language-needs-review" };
  if (rev && expand) return { side: null, rule: "mixed-cues-needs-review" };
  if (rev) return { side: "yea_opposes", rule: "section-reversal-cue" };
  if (expand) return { side: "yea_supports", rule: "section-builds-or-requires" };
  return { side: null, rule: "no-cue-needs-review" };
}

// ── Mail / absentee ballot identification ───────────────────────────────────
const MAIL_CTX = /\b(?:votes? other than in person|vot(?:es|ing|e) (?:by|via) mail|(?:by|through|via) (?:the )?mail|mail(?:-in)? (?:ballots?|voting|votes?)|absentee (?:ballots?|voting|voters?)|ballots? (?:submitted|cast|returned|provided|delivered)\b[^.]{0,40}\bby mail|remote(?:ly)? vot\w+)\b/i;
const ID_WORDS = "(?:identification|photo id|\\bID\\b|social security|signature|affidavit|copy of)";
const BALLOT_BURDEN = [
  new RegExp("\\b(?:may not|shall not|must not|cannot|can not)\\s+(?:\\w+\\s+){0,3}?(?:accept|count|process|tabulate|issue|provide|send|mail)\\b[^.]{0,160}?\\bballots?\\b[^.]{0,300}?\\b(?:unless|until|without|except)\\b[^.]{0,500}?\\b" + ID_WORDS, "i"),
  new RegExp("\\bballots?\\b[^.]{0,80}\\b(?:must|shall)\\s+(?:be accompanied by|include|contain|have)\\b[^.]{0,200}\\b" + ID_WORDS, "i"),
  new RegExp("\\brequir\\w+[^.]{0,120}\\b" + ID_WORDS + "[^.]{0,120}\\b(?:to request|to obtain|to receive|with)\\b[^.]{0,60}\\b(?:absentee|mail(?:-in)?)\\s+(?:ballots?|voting|votes?)\\b", "i"),
];
// An alternative that EASES an ID rule: a sworn statement takes the place of ID,
// or a State that does not allow one is the one that needs review.
const BALLOT_EASE = /\b(?:in lieu of|instead of)\b[^.]{0,80}\bidentification\b|\bdoes not permit the individual to meet the requirement\b|\b(?:may|shall) not require\b[^.]{0,80}\bidentification\b/i;
export type MailBallotRule = { hit: boolean; kind: "burden" | "ease" | null; side: Side | null };
export function mailBallotRule(sectionText: string): MailBallotRule {
  const t = str(sectionText).replace(/\s+/g, " ");
  if (!t || !MAIL_CTX.test(t)) return { hit: false, kind: null, side: null };
  if (BALLOT_BURDEN.some((re) => re.test(t))) return { hit: true, kind: "burden", side: "yea_opposes" };
  if (BALLOT_EASE.test(t)) return { hit: true, kind: "ease", side: null };
  return { hit: false, kind: null, side: null };
}

// ── Cue-word noise ───────────────────────────────────────────────────────────
const UTILITY_CTX = /\b(?:Commission|tariff revisions?|on file|Federal Power Act|resource adequacy|transmission|electric(?:ity)?|utilit(?:y|ies)|ratepayers?|wholesale|retail|rate schedules?|Federal Energy Regulatory Commission|FERC|interconnection|megawatts?|kilowatts?|open access|regional transmission|independent system operator|cost allocation)\b/i;
const CUSTOMS_CTX = /\b(?:import\w*|duty|duties|customs|harmonized|trade|china|chinese|foreign|goods|retaliat\w+|reciprocal|tariff act|section 232|section 301|ad valorem|dumping|countervailing)\b/i;
// "tariff" in the utility-rate sense ("transmission tariff", a FERC-filed
// tariff) is not a trade tariff. Replace it with "rate schedule"; a tariff next
// to any customs / trade word is left alone.
export function denoiseTariffs(text: string): { text: string; replaced: number; kept: number } {
  const t = String(text || "");
  if (!/tariff/i.test(t)) return { text: t, replaced: 0, kept: 0 };
  let replaced = 0, kept = 0;
  const out = t.replace(/\btariffs?\b/gi, (m, off: number) => {
    const win = t.slice(Math.max(0, off - 90), off + m.length + 90);
    if (UTILITY_CTX.test(win) && !CUSTOMS_CTX.test(win)) { replaced++; return /s$/i.test(m) ? "rate schedules" : "rate schedule"; }
    kept++;
    return m;
  });
  return { text: out, replaced, kept };
}
// Every "tariff" the bill, its summary and its titles use is the utility sense,
// and at least one is: a CRS subject term "Tariffs" then names no trade topic.
export function tariffsAreUtilityOnly(raws: Array<string | null | undefined>): boolean {
  let replaced = 0, kept = 0;
  for (const r of raws) { if (!r) continue; const d = denoiseTariffs(r); replaced += d.replaced; kept += d.kept; }
  return replaced > 0 && kept === 0;
}
const FIREARM_SENTENCE = /\b(?:firearms?|guns?|handguns?|rifles?|shotguns?|semiautomatic|assault weapons?|ammunition|feeding devices?)\b/i;
// Strip the noise words from a text before it is read for topics.
export function denoise(text: string | null | undefined): string {
  let t = String(text ?? "");
  if (!t) return t;
  // Whole bill text: read it section by section (a "sentence" never spans two sections).
  if (t.includes(BODY_SECTION_SEP)) return t.split(BODY_SECTION_SEP).map((x) => denoise(x)).join(BODY_SECTION_SEP);
  t = denoiseTariffs(t).text;
  // "Gold Book" is the BLM / Forest Service oil, gas and geothermal operating
  // standards, not gold.
  if (/gold book/i.test(t)) t = t.replace(/\bgold book\b/gi, "operating standards");
  // In a firearm sentence, "import" is a ban on importing guns (not trade policy)
  // and "nuclear materials" is an exemption for securing them (not energy policy).
  if (/\b(?:import\w*|nuclear materials?)\b/i.test(t) && FIREARM_SENTENCE.test(t)) {
    // A short text (title, summary) is one firearm context as a whole: its sentences name the bill's weapons only by
    // abbreviation (SAW, LCAFD). A long section is read sentence by sentence.
    const whole = t.length < 4000 && FIREARM_SENTENCE.test(t);
    t = t.split(/(?<=[.;])\s+/).map((s) => (whole || FIREARM_SENTENCE.test(s)
      ? s.replace(/\bimport(?:s|ed|ing|ation|ations|ers?)?\b/gi, "bringing in").replace(/\b(?:special )?nuclear materials?\b/gi, "protected materials")
      : s)).join(" ");
  }
  return t;
}
