// ─────────────────────────────────────────────────────────────────────────────
// bill-text — a bill's own operative text, read from GovInfo bill XML
// ─────────────────────────────────────────────────────────────────────────────
// Shared by the vote-actions tagger (vote-actions-core.ts tagMeasure, text first
// since va-tagger-v16) and the mapping proposer (vr-issue-proposals.ts). Pure:
// no network, no store. The fetch half lives in vote-actions-core.ts
// (fetchBillTextRaw); its responses are kept unmodified in Blobs
// "raw-ingest-votes" with the bill's other Congress.gov parts.
//
// What is read: the newest text version's <legis-body> / <resolution-body>,
// split into its sections. Left out: the header block (official title, sponsors,
// committee), the table of contents, the preamble, any "Short title" section and
// any "may be cited as" sentence — a bill's name is a label, never evidence of
// what it does.
// ─────────────────────────────────────────────────────────────────────────────
export const BILL_TEXT_STORE_NAME = "raw-ingest-votes"; // = vote-actions-core RAW_VOTES_STORE_NAME
export type TextPart = { part: string; http_status: number | null; body: string | null };
export type BillTextFields = { text?: string | null; textVersion?: string | null; officialTitle?: string | null; textShortTitle?: string | null; textRead?: boolean };
const str = (v: unknown) => String(v ?? "").trim();

export const BODY_SECTION_SEP = "\n\u2029\n";
export const TEXT_MAX_CHARS = 3_000_000; // read at most this much text (the largest omnibus bills run 2–3 M)
const XML_DROP_BLOCKS = /<(toc|short-title|official-title|form|metadata|dublinCore|preamble|endorsement|attestation|distribution-code|legis-num)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const SECTION_SKIP_HEADER = /^\s*(?:short title|table of contents|short title[;,]? table of contents|short titles?)\b/i;
const decodeEntities = (t: string) => t
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const flat = (x: string) => decodeEntities(x.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
export function billTextFromXml(xml: string | null | undefined): string {
  let t = String(xml || "");
  if (!/<(?:legis-body|resolution-body|engrossed-amendment-body|amendment-body)\b/i.test(t)) return "";
  t = t.replace(/<!--[\s\S]*?-->/g, " ").replace(/<\?[\s\S]*?\?>/g, " ").replace(/<!DOCTYPE[^>]*>/gi, " ").replace(XML_DROP_BLOCKS, " ");
  const start = t.search(/<(?:legis-body|resolution-body|engrossed-amendment-body|amendment-body)\b/i);
  if (start > 0) t = t.slice(start);
  const out: string[] = [];
  let total = 0;
  for (const chunk of t.split(/(?=<section\b)/i)) {
    const header = chunk.match(/<header\b[^>]*>([\s\S]*?)<\/header>/i);
    if (/^<section\b/i.test(chunk) && header && SECTION_SKIP_HEADER.test(flat(header[1]))) continue;
    // A sentence naming the act ("This Act may be cited as the …") is its label, not its effect.
    let body = flat(chunk);
    if (/may be cited as/i.test(body)) body = body.split(/(?<=\.)\s+/).filter((x) => !/\bmay be cited as\b/i.test(x)).join(" ").trim();
    if (body.length < 20) continue;
    if (total + body.length > TEXT_MAX_CHARS) break;
    out.push(body);
    total += body.length;
  }
  return out.join(BODY_SECTION_SEP);
}
// The short title the bill's own text gives itself ("This Act may be cited as the X or the Y"),
// read from the GovInfo XML. billTextFromXml drops that sentence from the text (a name is a
// label, not an effect), so it is read here instead. Used only to check a stored display title.
export function billShortTitleFromXml(xml: string | null | undefined): string {
  const t = String(xml || "");
  const at = t.search(/may be cited as/i);
  if (at < 0) return "";
  const from = at + "may be cited as".length;
  const close = t.indexOf("</text>", from);
  const sentence = flat(t.slice(from, close > 0 && close - from < 900 ? close : from + 900));
  const name = sentence.replace(/\.\s*$/, "").replace(/^\s*the\s+/i, "").replace(/[\u201c\u201d"]/g, "").trim();
  return name.length >= 4 && name.length <= 300 ? name : "";
}
export const bodySections = (text: string | null | undefined): string[] =>
  String(text || "").split(BODY_SECTION_SEP).map((x) => x.trim()).filter(Boolean);

export function pickTextVersion(list: any): { type: string; date: string; xmlUrl: string } | null {
  const vs: any[] = Array.isArray(list?.textVersions) ? list.textVersions : [];
  const withXml = vs.map((v) => {
    const f = (Array.isArray(v?.formats) ? v.formats : []).find((x: any) => /xml/i.test(str(x?.type)) || /\.xml$/i.test(str(x?.url)));
    return f ? { type: str(v.type), date: str(v.date), xmlUrl: str(f.url) } : null;
  }).filter(Boolean) as Array<{ type: string; date: string; xmlUrl: string }>;
  if (!withXml.length) return null;
  const enrolled = withXml.find((v) => /^enrolled/i.test(v.type));
  return enrolled || withXml.slice().sort((a, b) => a.date.localeCompare(b.date)).pop()!;
}
export function govinfoXmlUrl(url: string): string | null {
  const m = str(url).match(/(BILLS-\d+[a-z]+\d+[a-z]+)\.xml$/i);
  return m ? `https://www.govinfo.gov/content/pkg/${m[1]}/xml/${m[1]}.xml` : null;
}

// The text-first fields from stored parts: the newest official long title, and
// the bill's own text (billTextFromXml) when the GovInfo XML was read.
export function textFromResponses(responses: TextPart[] | null | undefined): BillTextFields {
  const rs = responses || [];
  const ok = (part: string) => rs.find((x) => x.part === part && x.body != null && x.http_status && x.http_status >= 200 && x.http_status < 300);
  const out: BillTextFields = { textRead: rs.some((x) => x.part === "text" && x.http_status != null) };
  try {
    const titles: any[] = JSON.parse(ok("titles")?.body || "{}")?.titles || [];
    const off = titles.filter((t) => /^official title/i.test(str(t?.titleType)) && str(t?.title))
      .sort((a, b) => str(a.updateDate).localeCompare(str(b.updateDate))).pop();
    if (off) out.officialTitle = str(off.title);
  } catch { /* no title list */ }
  const xml = ok("text_xml")?.body;
  if (xml) {
    const text = billTextFromXml(xml);
    if (text) out.text = text;
    const shortTitle = billShortTitleFromXml(xml);
    if (shortTitle) out.textShortTitle = shortTitle;
    try { const v = pickTextVersion(JSON.parse(ok("text")?.body || "{}")); if (v) out.textVersion = `${v.type}${v.date ? ` (${v.date.slice(0, 10)})` : ""}`; } catch { /* no list */ }
    const ot = xml.match(/<official-title\b[^>]*>([\s\S]*?)<\/official-title>/i);
    if (ot && !out.officialTitle) out.officialTitle = flat(ot[1]);
  }
  return out;
}

// ── Reading text for topics: boilerplate and section counts ─────────────────
const BOILERPLATE: RegExp[] = [
  // Agency, office and committee names: "Secretary of Defense", "Committee on Appropriations".
  /\b(?:(?:Deputy|Assistant|Under) )?(?:Department|Secretary|Office|Committee|Subcommittee|Administrator|Director|Inspector General)s? (?:of|on|for) (?:the )?[A-Z][A-Za-z,]*(?: (?:and |of |the |on )?[A-Z][A-Za-z]*)*/g,
  /\b(?:section|sec\.|title|subtitle|chapter|paragraph|subsection|clause) [0-9]+[A-Za-z]?(?:\([0-9A-Za-z]+\))*/gi,
  /\b(?:as appropriate|appropriate congressional committees|such sums as may be necessary|good faith|in accordance with)\b/gi,
];
export function stripBoilerplate(text: string): string {
  let t = String(text || "");
  for (const re of BOILERPLATE) t = t.replace(re, " ");
  return t;
}
// Anything the bill touches counts. A topic counts when at least
// one section names it after the boilerplate filter and legal-word stoplist.
// There is no section-share bar.
export function sectionsNeeded(_n: number): number {
  return 1;
}

// ── Reading text for topics: cited laws, non-operative sections, ambiguous words ──
// (1) Words inside the name of another law the bill cites are that law's label,
//     not the bill's topic: "section 501(a) of title I of the Omnibus Crime Control
//     and Safe Streets Act of 1968 ( 34 U.S.C. 10152(a)(1) )".
const CITE_W = "(?:[A-Z][\\w'’\\-]*|and|of|for|the|to|in|on|&)";
const CITE_NAME = `(?:${CITE_W}\\s+){0,14}?(?:Act|Acts|Code|Treaty|Convention)\\b(?:,?\\s+(?:of\\s+)?\\d{4}[A-Z]?)?`;
const CITE_UNIT = "(?:sections?|titles?|subtitles?|chapters?|parts?|paragraphs?|subparagraphs?|subsections?|clauses?|divisions?)";
const CITED_LAW: RegExp[] = [
  new RegExp(`\\b${CITE_UNIT}\\s+[\\dIVXLC]+[A-Za-z]?(?:\\([\\w]+\\))*(?:\\s+(?:of|and)\\s+(?:${CITE_UNIT}\\s+)?[\\dIVXLC]*[A-Za-z]?(?:\\([\\w]+\\))*)*\\s+of\\s+(?:the\\s+)?${CITE_NAME}`, "g"),
  new RegExp(`\\b(?:the\\s+)?${CITE_NAME}\\s*(?=\\(\\s*(?:\\d+\\s+U\\.S\\.C\\.|Public Law|Pub\\. L\\.))`, "g"),
  /\(\s*(?:\d+\s+U\.S\.C\.(?:\s+App\.)?|Public Law|Pub\. L\.)\s*[\d\w–\-().,\s]*\)/g,
  /\bPublic Law\s+\d+[–-]\d+/g,
];
export function stripCitedLaws(text: string): string {
  let t = String(text || "");
  for (const re of CITED_LAW) { re.lastIndex = 0; t = t.replace(re, " "); }
  return t;
}

// (2) A definitions section, a findings section or a sense-of-Congress section
//     does not by itself make a topic one the bill acts on. Judged by the
//     section's own heading (the words right after its number).
const NON_OPERATIVE_HEADING = /^\s*(?:(?:SEC(?:TION)?\.?\s*)?[0-9]+[A-Za-z]?\.?\s+|[IVXLC]+\.\s+|[A-Z]\.\s+)?(?:definitions?\b|findings\b|sense of (?:the )?congress\b)/i;
export function isNonOperativeSection(section: string): boolean {
  return NON_OPERATIVE_HEADING.test(String(section || ""));
}

// (3) Short words that mean something else in ordinary legal text. A match on
//     one of these alone does not tag the topic; the same section must also
//     match a different term for that topic (e.g. "union" plus "collective
//     bargaining"). Whole phrases that name the topic ("labor union",
//     "parental rights", "law enforcement") are not on this list.
export const AMBIGUOUS_TEXT_TERMS = new Set<string>([
  "union", "unions", "special district", "special districts", "defense", "officer", "officers",
  "parent", "parents", "supreme court", "justices", "omnibus", "labor",
  "innovation", "efficiency", "merit", "rural", "manufacturing", "hiring", "disclosure", "disclose",
  // Pattern subject words that are ordinary drafting language (a pattern match also needs a
  // second distinct subject term for the same topic).
  "immigration", "sentence", "sentences", "duties", "duty", "workers", "worker",
  "collective bargaining", "collectively bargained",
]);

// A pattern match (subject word + instrument word) counts only when the subject side
// is not just one ambiguous word: the section must match a second distinct subject term
// for the same topic, or a subject term that is not on the ambiguous list.
export function subjectIsAmbiguousOnly(subject: unknown, text: string, key?: string): boolean {
  if (!(subject instanceof RegExp)) return false;
  const g = new RegExp(subject.source, subject.flags.includes("g") ? subject.flags : subject.flags + "g");
  const terms = new Set<string>();
  for (const m of String(text || "").matchAll(g)) terms.add(String(m[0]).toLowerCase().replace(/\s+/g, " "));
  if (!terms.size) return false;
  if (terms.size < 2 && [...terms].every((t) => AMBIGUOUS_TEXT_TERMS.has(t))) return true;
  // Per-key weak words: a pattern match in bill text needs a strong subject word too.
  const weak = key ? TEXT_KEY_WEAK_TERMS[key] : undefined;
  if (!weak || [...terms].some((t) => !weak.has(t))) return false;
  // A precise topic phrase for the same key is strong evidence on its own.
  const phrase = key ? TOPIC_PHRASES[key] || TOPIC_PHRASES_RAW[key] : undefined;
  return !(phrase && phrase.test(String(text || "")));
}

// (2b) Subsections labelled Findings / Definitions / Sense of Congress inside an
//      ordinary section: "(a) Findings Congress makes the following findings: (1) ...".
//      The labelled subsection runs to the next lettered subsection ("(b) Heading").
export function stripNonOperativeSubsections(text: string): string {
  let t = String(text || "");
  const label = /\(([a-z])\)\s+(?:findings?|definitions?|sense of (?:the )?congress)\b/gi;
  for (let guard = 0; guard < 20; guard++) {
    label.lastIndex = 0;
    const m = label.exec(t);
    if (!m) break;
    const next = String.fromCharCode(m[1].toLowerCase().charCodeAt(0) + 1);
    const rest = t.slice(m.index + m[0].length);
    const end = rest.search(new RegExp(`\\(${next}\\)\\s+[A-Z]`));
    // No later lettered subsection: the labelled one runs to the end of the section,
    // except a trailing heading of the next title / subtitle that the text extraction
    // glues on ("... ). 3 Prohibiting Use of Deepfakes in Election Campaigns").
    let keep = "";
    if (end >= 0) keep = rest.slice(end);
    else { const h = rest.match(/[.;:]\s+((?:\d{1,3}|[IVXLCD]{1,6}|[A-Z])\s+[A-Z][^.]*)$/); if (h) keep = h[1]; }
    t = t.slice(0, m.index) + " " + keep;
  }
  return t;
}

// ── (4) Names, boundaries and definitions are not topics ────────────────────
// Agency / office proper names: the name is a label, not the topic. Only these
// names are removed; the words around them still count.
const AGENCY_NAMES: RegExp[] = [
  // Agencies named as a consult / notify party.
  /\bSocial Security Administration\b/gi,
  /\bCommissioner of Social Security\b/gi,
  /\bSocial Security Act\b/gi,
  // Account, budget-function and department names that carry a topic word.
  /\bCommerce and Housing Credit\b/gi,
  /\bConsular and Border Security Programs\b/gi,
  /\bMetropolitan Police Department\b/gi,
  /\bSSA\b/g,
  /\b(?:Centers? for )?(?:Medicare (?:&|and) Medicaid|Medicaid (?:&|and) Medicare) Services\b/gi,
  /\bMedicare-Eligible Retiree Health Care Fund\b/gi,
  /\bMedicare Prescription Drug,? Improvement,?(?: and Modernization Act(?: of 2003)?)?/gi,
  /\bSocial Security information\b/gi,
  /\b(?:State )?agency responsible for administering the State (?:Medicaid|Medicare) (?:program|plan)\b/gi,
  // A court ruling term, not a federal/state power question ("without reversal, vacatur, or preemption").
  /\b(?:reversal|vacatur),? (?:vacatur,? )?or preemption\b/gi,
  // Examples of aid in a list ("Government assistance such as Supplemental Security Income and ...").
  /\b(?:Government|public|Federal) assistance,? such as [^.;]{0,120}/gi,
  // The legal term for a State's general power to make laws.
  /\bpolice powers?\b/gi,
  // Police named only as an example of first responders ("such as police, fire, or medical").
  /\bpolice(?: officers)?, fire\b[^.;]{0,80}/gi,
  // Disease tracking and medical monitoring, not government watching people.
  /\b(?:public )?health surveillance\b|\b(?:conducting )?(?:ongoing )?surveillance (?:of|for) (?:exposure|disease|illness|health)\w*\b/gi,
  // FOIA-style privacy exemptions and "consistent with privacy laws" lines.
  /\b(?:clearly )?unwarranted invasion of (?:personal )?privacy\b|\bconsistent with (?:applicable )?(?:Federal )?privacy (?:and security )?(?:laws?|regulations?|requirements|protections)\b|\bHIPAA privacy(?: and security)?(?: rules?| regulations?)?\b|\bPrivacy Act of 1974\b/gi,
  /\bElectoral College\b/g,
  // Batch-1 borderline picks approved by Colt: a retirement account that is
  // "in addition to" Social Security does not change Social Security, and a
  // hearing on a Fed Chair removal is not congressional oversight of an agency.
  /\bRelationship to Social Security\b|\bin addition to (?:the )?(?:benefits|payments) payable under (?:title II of )?the Social Security\b/gi,
  /\bCongressional Oversight Not later than \d+ days after the President issues a statement\b[^.]{0,200}\bjustification for removal of the Chair\b/gi,
  // Batch 15 name and list strips.
  /\bperform work requirements and duties\b|\bForeign Aid Transparency and Accountability Act\b|\bfood security, (?:food safety, biosecurity|biosecurity, food safety)\b|\bDistrict of Columbia Court Reform and Criminal Procedure Act\b|\bofficial duty station of the Chief Justice of the United States, the Justices of the Supreme Court\b/gi,
  // Batch 14 name and list strips.
  /\bNothing in this Act may be construed to authorize the use of military force under the War Powers Resolution\b|\breceives a pardon or another form of Executive clemency\b|\bDavid P\. Roe(?:, M\.D\.)?|\bice[- ]model\w*|\bsea ice\b|\bunusual multiple use\b/gi,
  // Batch 13 name and list strips.
  /\bVictims of Violent Crime Compensation Act\b|\bfinancial technology companies\b|\(\d+\) Handguns\.|\bmulti-purpose assault weapon rocket\b/gi,
  /\b(?:New|Pax|Patuxent|Savannah) River\b(?= (?:Maintenance|Aircraft|National Laboratory|Risk|Site|Operations|Clinic))|\b(?:any )?Federal or State law relating to antitrust\b|\bREAL PROPERTY TAXES OWED BY FOREIGN GOVERNMENTS\b|\b(?:pay )?real property taxes in any foreign (?:nation|country)\b/gi,
  // Batch 12 name and list strips.
  /\b(?:the )?(?:Russian Federation|Islamic Republic of Iran|People[’']s Republic of China|Democratic People[’']s Republic of Korea)(?:,? (?:and )?(?:the )?(?:Russian Federation|Islamic Republic of Iran|People[’']s Republic of China|Democratic People[’']s Republic of Korea)){1,3}\b/gi,
  /\bmachine guns?\b|\bGun[- ]Launched\b|\bKre?ighoff \w+ Drillings?\b|\bMerkel Drillings?\b|\bDrillings\b|\bdrilling, boring, milling\b/gi,
  /\bvoting rights (?:of|as|for) (?:participants|members|the Board)\b|\bVoting rights Participants\b|\bJohn Lewis class\b/gi,
  /\b(?:population|stand|manufacturing|power|energy|data|high)[- ]?density\b|\bhigh[- ]Density computing\b/gi,
  /\bcivil or criminal liabilities, prosecutions, judgments, sentences\b|\bvalid gun license or concealed carry permit\b|\bUniform Appraisal Standards for Federal Land Acquisitions\b|\bnational parks and reserves in Venezuela\b|\bCanaima National Park\b/gi,
  // Batch 11 name and list strips.
  /\b(?:a )?(?:pardons?,? )?(?:and |or )?commutations? of (?:a )?sentences?\b|\b(?:pardons?|clemency)(?: and|,|, and|, or| or) commutations?\b|\bcommutations?,? (?:reprieve|or remission)\b|\bcommutators?\b/gi,
  /\btransit zones?\b|\btransit (?:of|through) (?:illicit|drug)\b/gi,
  /\bice (?:roads?|modeling|cap|sheets?|breaking|loss)\b|\bState Border Guard Service\b|\bborder of a State\b/gi,
  /\bSubstance Abuse and Mental Health Services Administration\b|\b(?:Illegal )?Immigration Reform and Immigrant Responsibility Act\b|\bwithout legal immigration status\b/gi,
  /\bCommunity Oriented Policing Services(?: Programs?)?\b/gi,
  /\bhealthcare and child care services\b|\bhealth care facilities; \([ivx]+\) child care services\b/gi,
  /\bBureau of Prisons\b|\bPrison Labor Products\b|\bpolitical prisoners?\b|\bcriminal justice (?:agency|agencies|professionals?|information|purposes?)\b|\bdata reentry\b|\bimprove a prison, jail,? or other place of incarceration\b|\bhas been expunged or set aside\b|\bfamily members were incarcerated\b|\bentry and re-entry\b/gi,
  /\b(?:preceding|following|foregoing|first|second|third|last|next)(?: two| three)? sentences?\b|\bsentences? (?:of|in) (?:this|that) (?:paragraph|subparagraph|subsection|clause)\b/gi,
  /\bcommemorative work on Federal land\b|\bFederal land management agenc(?:y|ies)\b|\bbenefitting from being located on Federal land\b|\bProposed Land Transfer\b/gi,
  // Batch 10 name and list strips.
  /\b(?:active|light|heavy|dual) duty\b|\b(?:duty|duties) (?:of|and responsibilities|described|established|assigned|prescribed|under)\b|\b(?:powers|functions|rights|authorities),? (?:and|or) duties\b|\bduties,? (?:powers|functions)\b/gi,
  /(?<!(?:customs|import|additional|countervailing|antidumping|anti-dumping|trade|ad valorem|tariffs?|taxes|fees|and) )\bduties\b(?! (?:on|imposed|levied|collected|assessed|under (?:section|title|chapter|the Tariff))\b)/gi,
  /\balcohol,? tobacco,? and certain other excise taxes\b|\bAlcohol and Tobacco Tax and Trade Bureau\b|\bAlcohol,? Tobacco,? and Cannabis\b|\bAlcohol,? Tobacco\b[^.;]{0,30}\bTrade Bureau\b/gi,
  /\bcigarette and e-cigarette smoking history\b/gi,
  /\bregister to vote by mail using the mail voter registration application\b/gi,
  // Batch 9 name and list strips.
  /\bintellectual property rights?\b/gi,
  /\binternational fund for agricultural development\b/gi,
  /\b(?:underserved and |including |\(G\) |and )rural communities\b/gi,
  /\bRemington Model [\w ]{0,40}Ranch Carbine\b/gi,
  /\bagricultural (?:activity|labor or services)\b/gi,
  /\bBureau of Democracy, Human Rights,? and Labor\b|\bBureau of Labor Statistics\b|\bConsumer Price Index for Urban Wage Earners and Clerical Workers\b|\bCPI[–-]W\b/gi,
  /\bTransportation Worker Identification Credential\b/gi,
  /\bPostal Service Medicare covered annuitants?[^.;]{0,80}VA coverage\b|\bunder VA coverage\b/gi,
  /\bmilitary and veteran communities\b|\bveteran status\b/gi,
  /\bany (?:routine )?(?:textual )?draft (?:or final|of the|legislative|guidance|form)\b/gi,
  /\b(?:\(?[A-Z]\)? )rural communities\b/g,
  /\bAgricultural Research Service\b|\bUSDA pain category\b|\bpest control on a farm or ranch\b|\blivestock in a household\b/gi,
  /\bat least equal to the Federal minimum wage under\b|\bof the Fair Labor Standards Act of 1938, multiplied by\b/gi,
  /\b(?:reach|capacity of) rural communities\b/gi,
  // Batch 8 name and list strips.
  /\bSECURE (?:2\.0 )?Act(?: of 2022)?\b(?=[^.;]{0,60}\bis amended)/gi,
  /\(relating to declaratory judgments relating to retirement plans\)/gi,
  /\b(?:leave or vacation\),? and )?funds for retirement accounts\b/gi,
  /\btalent pipeline\b/gi,
  /\bhashish oil\b|\boil or cake made from the seeds\b/gi,
  /\bnuclear energy sites?\b/gi,
  /\b\d{4}\.\d{2}\.\d{2}\s+(?:Parts of )?Nuclear reactors?\b/gi,
  /\benergy \(including oil and gas\)/gi,
  /\bRobert T\. Stafford Disaster Relief and Emergency Assistance Act\b/gi,
  /\bprimary source of (?:mechanical )?power for electric vehicles\b|\bconversion of carbon to material products\b/gi,
  /\bNational Park Service\b|\bForest Service Qualified Products List\b/gi,
  /\bFinal (?:Programmatic )?Environmental Impact Statement\b/gi,
  /\bindependent (?:Federal )?(?:water )?pipeline\b/gi,
  /\bincome tax shelters?\b|\banimal shel\w+\b|\bsafety shelter\b|\brecreational shelter\b|\bAmphibious Combat Vehicle \(ACV\) Shelters\b/gi,
  /\bESA[–-]\d\d[–-]\d{3}\b/g,
  /\bScholarship Programs?\b(?! for [^.;]{0,30}(?:private|K[–-]12|elementary|secondary))/gi,
  /\b(?:Defense Manpower|Alternative Fuels) Data Center\b/gi,
  /\bNational Forest System Drug Control Act\b|\bhelium conservation\b|\bEnergy Resilience and Conservation Investment Program\b|\bWildland Fire Management\b|\bgrown on public lands\b/gi,
  /\bCarbon Materials Science\b|\bcarbon ore\b|\bcarbon(?: fiber)? (?:one|Express)\b/gi,
  /\b[A-Z][A-Za-z-]+ (?:Carbon|Gold) (?:One )?(?:Bolt|Lever|Pump|Semi)[- ]?\w*/g,
  /\bused as primary source of mechanical power for electric vehicles\b/gi,
  /\bspecial procedure in event of disaster\b/gi,
  /\brenewable (?:1-year )?(?:term|periods?)\b/gi,
  // Batch 7 name and list strips.
  /\bEconomic Growth, Regulatory Relief,? and Consumer Protection Act\b/gi,
  /\b(?:without )?(?:interruption or )?loss of civil service (?:status|privileges?)(?: or privileges?)?\b/gi,
  /\b(?:without regard to|subject to|exempt from|applicable)(?: the)?(?: applicable)? civil service laws\b(?: \(including regulations\))?/gi,
  /\bBureau of Alcohol, Tobacco,? Firearms,? and Explosives\b/gi,
  /\bstriking and firearms and inserting firearms, and cannabis products\b/gi,
  /\bFirearm Control Regulations Act\b/gi,
  /\bprisoners? of conscience\b/gi,
  /\b(?:such as|including|and) churches\b[^.;]{0,60}/gi,
  // Batch 6 name and list strips.
  /\bcertification of death penalty counsels?\b/gi,
  /\binapplicability to death penalty\b/gi,
  /\bHarmonized Tariff Schedule(?: of the United States)?\b/gi,
  /\bdebt and deficit financing\b/gi,
  /\bsurplus or deficit\b/gi,
  /\bConsistent with the First Amendment\b/gi,
  /\bEnding Radical and Wasteful Government [A-Za-z ]{0,40}Programs\b/gi,
  /\bmine waste\b|\b(?:domestic )?electronic waste\b/gi,
  /\bGold Star\b|\bSilver Star\b|\bsilver level of coverage\b/gi,
  /\btobacco products,? (?:and )?cannabis products\b/gi,
  /\bnarcotic drugs, cannabis products, tobacco products\b/gi,
  // Batch 5 name and list strips.
  /\b(?:as )?(?:amended by|defined in|under|of|in) (?:of )?(?:the )?CHIPS Act of 2022\b/gi,
  /\b(?:radio )?crypto(?:graphic)? mod(?:ernization)?\b/gi,
  /\bstaff benefits, such as [^.;]{0,120}/gi,
  // Batch 3 name and list strips.
  /\bundocumented (?:orphaned )?(?:oil and gas )?wells?\b/gi,
  /\blegal status of (?:the )?seat of (?:the )?Government\b/gi,
  /\b(?:technology|equipment) for use by law enforcement\b[^.;]{0,80}/gi,
  /\bOmnibus Spending Reduction Act(?: of \d{4})?\b/gi,
  // Damages lists ("loss of data, privacy, or ...").
  /\bloss of data, privacy,?(?: or)?[^.;]{0,40}/gi,
  /\bHousing and Community Development Act(?: of \d{4})?\b/gi,
  // Identity documents in a list ("a valid Medicare card", "a card issued by Medicaid").
  /\b(?:valid )?(?:Medicare|Medicaid|Social Security|military) (?:identification )?cards?\b|\bidentification card issued to the individual by Medicaid\b|\bmilitary identification(?: card)?\b/gi,
  // A program named only as an item in a list ("(ii) the Medicare program under ; or").
  /\((?:[ivx]{1,5}|[A-Z]|\d{1,2})\)\s+(?:the\s+)?(?:State\s+)?(?:Medicare|Medicaid|Social Security)(?:\s+program)?(?:\s+under\b|(?=\s*(?:[;.,]|or\b|and\b)))/g,
  // A population named by its coverage ("individuals covered by Medicaid").
  /\bindividuals? (?:covered|enrolled|eligible) (?:by|under|in|for) (?:the )?(?:Medicaid|Medicare)(?: program)?(?: under)?\b/gi,
  // Savings clauses that say the bill does NOT preempt.
  /\b(?:Non-Preemption|No preemption of [^.;]{0,60})\b|\bNothing in this (?:Act|title|section|subsection)[^.;]{0,80}\b(?:preempts?|supersedes?|shall be construed to preempt)\b[^.;]*[.;]/gi,
  // A payment sent to a Federal Reserve Bank is a tax rule, not a Federal Reserve topic.
  /\b(?:deposit\w*|transfer\w*|paid|pay|payment\w*|to)\b[^.;]{0,60}\bFederal Reserve Banks?\b/gi,
  // Named budget law cited only to designate an emergency / set a limit.
  /\bBalanced Budget and Emergency Deficit Control Act(?: of 1985)?\b/gi,
  /\b(?:U\.?S\.?|United States)?\s*Customs and Border Protection\b/gi,
  /\b(?:U\.?S\.?|United States)?\s*Immigration and Customs Enforcement\b/gi,
  /\b(?:U\.?S\.?|United States)?\s*Citizenship and Immigration Services\b/gi,
  /\bSocial Security (?:account )?numbers?\b|\bSocial Security cards?\b/gi,
  // "law enforcement authority / officials" named as a party, not the subject.
  /\blaw enforcement (?:authorit(?:y|ies)|officials?)\b/gi,
  // ... or as a passing risk / purpose / place to send a report.
  /\blaw enforcement (?:risks?|purposes?)\b/gi,
  /\b(?:report\w*|refer\w*|notif\w*)\b[^.;]{0,40}?\bto (?:a |an |the |any |appropriate )?(?:Federal, State, (?:local, )?(?:or|and) (?:local|tribal) )?law enforcement agenc(?:y|ies)\b/gi,
];
// Property, boundary and legal-description text ("thence south along the boundary of
// said property ...", "the southern border of said property", "Square 221 Lot 40").
const PROPERTY_TEXT: RegExp[] = [
  /\bthence\b[^;.]*[;.]?/gi,
  /\b(?:north|south|east|west|northeast|northwest|southeast|southwest)(?:ern|erly)?\s+(?:border|boundary|boundaries|line|side|corner|edge)s?\b[^;.]{0,120}/gi,
  /\b(?:border|boundary|boundaries)\s+(?:line\s+)?(?:of|between)\s+(?:said|the)\s+(?:property|lot|parcel|tract|square|land|premises)\b[^;.]{0,80}/gi,
  /\bSquare\s+\d+\s+Lot\s+\d+\b/gi,
  /\bproperty lines?\b/gi,
];
// Definition entries inside an operative section ("the term X means ...", "the term X
// has the meaning given ..."): words inside a definition describe the defined term,
// they are not the topic of the section. Runs to the next numbered definition, the next
// lettered subsection, or the end of the section.
const DEFINITION_ENTRY = /\b(?:[Tt]he )?terms? [^.;()]{1,100}?\s(?:means|mean|has the meaning given(?: that term| such term)?|have the meanings? given|includes)\b[\s\S]*?(?=\s\(\d{1,2}\)\s+(?:[Tt]he )?[Tt]erms?\b|\s\([a-z]\)\s+[A-Z]|$)/g;
export function stripNamesBoundariesDefinitions(text: string): string {
  let t = String(text || "");
  for (const re of AGENCY_NAMES) { re.lastIndex = 0; t = t.replace(re, " "); }
  for (const re of PROPERTY_TEXT) { re.lastIndex = 0; t = t.replace(re, " "); }
  DEFINITION_ENTRY.lastIndex = 0;
  return t.replace(DEFINITION_ENTRY, " ");
}
// Everything removed from a section before topic matching on body text.
export function stripForTopics(section: string): string {
  return stripNamesBoundariesDefinitions(stripNonOperativeSubsections(stripCitedLaws(stripBoilerplate(section))));
}

// Tagger-only topic phrases: wording bills actually use for a key that the
// shared topic vocabulary misses ("immigration officers" is border and
// immigration enforcement although "immigration" alone is ambiguous). Read on
// bill text, titles, summary and subject terms, and only ever ADD a key. The
// stance vocabulary (statement scoring) is unchanged.
export const TOPIC_PHRASES: Record<string, RegExp> = {
  war_powers: /\b(?:[Rr]emov\w+|[Ii]ntroduc\w+|[Ww]ithdraw\w*) (?:of )?(?:the )?United States Armed Forces (?:from|into) hostilities\b|\bhostilities (?:against|with|in|within) (?!the United States)(?:the )?(?:Islamic Republic of )?[A-Z][a-z]/,
  restraint: /\b(?:remov\w+|withdraw\w*) (?:of )?(?:the )?United States Armed Forces from hostilities\b|\bno (?:Federal )?funds .{0,80}\b(?:military force|hostilities|war)\b|\bprohibit\w* .{0,60}\buse of (?:military )?force against\b/i,
  election_security: /\bproof of (?:United States )?citizenship\b|\bnoncitizen voting\b|\bindividuals? who (?:are|is) not (?:a )?citizens?.{0,60}\bvot|\bnot (?:a )?citizens? of the United States .{0,40}\bvot|\bExecutive Order (?:14248|14399)\b/i,
  student_debt_college_access: /\bPell Grants?\b|\bdebt-free college\b|\bstudent loan (?:forgiveness|cancellation|discharge|debt|repayment)\b|\bFederal student loans?\b|\bstudent loan (?:debt|borrowers)\b/i,
  congress_pay: /\b(?:pay|compensation|salar\w+) (?:adjustments? )?(?:of|for) (?:each |a |any )?(?:Members? of (?:Congress|the House of Representatives|the Senate)|Senators?|Representatives?)\b|\bwithh\w+ .{0,40}\b(?:pay|salar\w+|compensation) of (?:each |a |any )?(?:Members?|Senators?|Representatives?)\b/i,
  ai_regulation: /\b(?:artificial intelligence|AI) (?:chatbots?|companions?|developers?)\b|\bfrontier (?:AI |artificial intelligence )?models?\b|\bchatbots?\b|\bAI (?:security vulnerabilit(?:y|ies)|violations?)\b/i,
  h1b_visas: /\bH[-–‑]?1B\b/,
  immig_legal: /\bH[-–‑]?1B\b|\bemployment-based (?:immigrant )?visas?\b|\bvisa recapture\b/i,
  pardon_power: /\bexecutive clemency\b|\bPresident\w*\W+(?:\w+\W+){0,6}(?:pardons?|clemency|reprieves?)\b|\bpardons? (?:granted|issued) by the President\b|\bpardon power\b/i,
  wealth_inequality_tax_fairness: /\bestate tax\b|\bbillionaires?\b|\bdeath tax\b|\bgeneration-skipping transfer tax\b/i,
  institutional_homebuyers: /\b(?:disqualified|large|institutional) (?:single-family )?(?:home )?investors?\b|\bsingle-family (?:residences?|homes?)\b.{0,120}\b(?:investors?|hedge funds?|private equity)\b|\bhedge funds?\b.{0,80}\bsingle-family/i,
  deportations: /\b(?:detain|detention of|remov\w+ of|deport\w*)\b.{0,40}\baliens?\b|\bremoval proceedings\b|\bcomply with (?:a |an immigration )?detainers?\b|\bimmigration detainers?\b/i,
  antitrust_big_tech: /\bapp stores?\b|\bself-preferenc\w*|\bsearch engines?\b|\bdominant (?:online )?platforms?\b/i,
  foreign_election_interference: /\bforeign nationals?\b.{0,100}\b(?:contributions?|donations?|expenditures?|elections?)\b|\bforeign interference in (?:\w+ ){0,2}elections?\b/i,
  right_to_repair: /\b(?:diagnostic|repair) (?:and repair )?information\b|\bindependent repair (?:providers?|facilit\w+|shops?)\b|\bright to repair\b|\brepair tools?\b/i,
  scotus_ethics: /\bcode of conduct\b.{0,80}\bJustices?\b|\bJustices?\b.{0,80}\b(?:recus\w+|gifts?|code of conduct|disqualif\w+)\b/i,
  stock_trading_ban: /\bcovered investments?\b|\bstock (?:trading|transactions?)\b|\btrading (?:of )?(?:individual )?stocks?\b/i,
  term_limits: /\bterm limits?\b|\bNo person who has served (?:\w+|\d+) (?:full )?terms? as (?:a )?(?:Representative|Senator)\b|\bNo person (?:shall|may) (?:be elected|serve) as (?:a )?(?:Representative|Senator)s? (?:for )?more than\b/i,
  public_health_vs_chemical_liability: /\bpesticides?\b.{0,150}\b(?:liab\w+|injur\w+|label\w*|failure to warn|harm)\b/i,
  ai_jobs_automation: /\b(?:automation|artificial intelligence)\b[^.;]{0,100}\b(?:displac\w+|layoffs?|job loss\w*|entry-level|affected workers|worker (?:retraining|transition))|\b(?:displac\w+|layoffs?|job loss\w*|entry-level employment|populations affected|workers affected|workforce transition)\b[^.;]{0,100}\b(?:automation|artificial intelligence)\b|\bautomation assets?\b/i,
  back_police: /\b(?:killing|killed|targeting|murder|assault\w*)(?: or (?:targeting|attempted murder|attempting to kill))? of (?:a |any )?(?:Federal, State, or local )?(?:law enforcement officers?|police officers?)\b|\bbody(?:-worn)? cameras?\b/i,
  privacy_rights: /\b(?:protect\w*|insulat\w*) (?:the )?privacy (?:of|and security of)\b|\bprivacy (?:rights|protections?|safeguards)\b|\bfacial recognition\b|\b(?:collect\w*|sell\w*|shar\w*|retain\w*|collection of) (?:of )?personal (?:data|information)\b|\bwarrantless\b|\b(?:mass|government|electronic) surveillance\b|\bdata brokers?\b|\blocation data\b/i,
  cut_spending: /\bunobligated balances\b[^.;]{0,200}\b(?:rescind\w*|rescission)\b|\b(?:rescission|rescinded)\b[^.;]{0,80}\bunobligated balances\b|\bspending (?:cuts?|caps?|limits?|reductions?)\b|\breduc\w+ (?:in )?(?:Federal|government) spending\b|\bomnibus (?:budget reconciliation|appropriations?) (?:or appropriation )?(?:bill|measure|act)s?\b/i,
  medical_freedom: /\b(?:vaccin\w+|mask)\b[^.;]{0,40}\bmandates?\b|\bmandates? to receive (?:the )?(?:COVID[-–]19 )?vaccin\w*\b/i,
  healthcare: /\bhealth (?:insurance )?coverage\b|\bgroup health plans?\b|\bhealth insurance issuers?\b|\bwithout cost-sharing\b|\bmedical assistance percentage\b|\bMedicare buy-in\b/i,
  public_schools: /\bpublic (?:elementary|secondary) schools?\b|\bpublic school (?:students|teachers|districts?|funding|systems?)\b|\balternative to public education\b|\bfunds to the public schools\b|\bteacher (?:pay|salar\w+|shortages?|recruitment|retention|preparation)\b|\bcivics (?:learning|education)\b/i,
  econ_trade: /\bduty (?:increase|on imports)\b|\bincreas\w+ (?:the )?(?:rate of )?duty\b|\bnormal trade relations\b|\btrade (?:agreements?|deals?|remed\w+) (?:with|between)\b|\bimports? (?:of [^.;]{0,60})?from the People['’]s Republic of China\b/i,
  infrastructure: /\b(?:broadband|transportation|water|wastewater|highway|physical|public|energy|surface transportation) infrastructure\b|\broads,? (?:and )?bridges\b/i,
  edu_college_cost: /\bCollege Access Act\b|\btuition[- ]free\b|\bfree (?:community )?college\b|\bcollege (?:affordability|costs?|tuition)\b|\btuition (?:assistance|grants?|payments?)\b|\bstudent (?:loans?|debt|aid)\b|\bPell Grants?\b|\bloan repayment\b/i,
  gov_transparency: /\bfinancial disclosure\b|\bpublic(?:ly)? disclos\w+[^.;]{0,60}\b(?:Members? of Congress|lobby\w+|contributions?|donors?)\b|\bOffice of Government Ethics\b|\b(?:House|Senate) Ethics Committee\b|\bCommittee on Ethics\b|\bLobbying Disclosure\b|\bdisclosures? relating to lobbying\b|\brevolving door\b|\bconflicts? of interest\b[^.;]{0,80}\b(?:Members? of Congress|Federal officials?|senior (?:Federal )?officials?|executive branch|the President)\b|\bFreedom of Information Act\b|\btransparency (?:in|of|to enforce) (?:the )?(?:Federal|government|regulatory|Voting)\b|\bpromoting transparency\b|\btransparency and accountability\b|\bperformance targets and transparency\b|\b(?:increase|greater) transparency\b|\bpublicly available record of each\b|\binform the public of the (?:nature and )?bases? of (?:rules|regulations|guidance)\b/i,
  gov_balance: /\bdeficit reduction\b|\breduc\w+ (?:the )?(?:Federal |budget |annual )?deficits?\b|\bbalanced budget\b|\btax loopholes\b|\bfiscal responsibility\b[^.;]{0,60}\b(?:budget|spending|Federal)\b/i,
  israel_military_aid: /\b(?:assist\w*|defend\w*|support\w*|aid to|assistance to|security assistance (?:to|for)|military (?:assistance|aid|support) (?:to|for)) (?:the State of )?Israel\b|\bIron Dome\b|\bIsrael(?:i)? (?:security|defense|military)\b|\bqualitative military edge\b/i,
  rights_balance: /\bno (?:individual|person) in the United States (?:may|shall)[^.;]{0,80}\bon the basis of\b|\bnondiscrimination (?:provisions|requirements|policy)\b|\bpolicies and activities[^.;]{0,120}\bnondiscrimination\b|\bcarried out in a manner that[^.;]{0,100}\bdiscriminat\w+|\breligious conscience\b|\bequal treatment (?:under|of|for) [^.;]{0,40}\b(?:law|persons?|people|individuals?|religious)\b/i,
  school_library_books: /\bschool librar(?:y|ies) (?:books|materials|collections?)\b|\blibrary books\b|\bbook (?:bans?|removals?|challenges?)\b/i,
  dev_district_finance: /\b(?:tax increment|redevelopment) (?:financing|districts?)\b|\bspecial (?:taxing|improvement|assessment) districts?\b|\bstadium (?:financing|deal)\b/i,
  gig_worker_rights: /\bworker (?:classification|misclassification)\b|\bmisclassif\w+\b|\bgig (?:workers?|economy|work)\b|\bapp-based (?:workers?|drivers?)\b|\b(?:rideshare|delivery|Uber|Lyft|DoorDash) drivers?\b|\bqualifying workers?\b[^.;]{0,100}\bindependent contractors?\b|\bindependent contractors?\b[^.;]{0,100}\bqualifying workers?\b|\bindependent contractors?\b[^.;]{0,60}\b(?:employee status|classified as)\b/i,
  guard_authority: /\bfederaliz\w+\b[^.;]{0,60}\bNational Guard\b|\bNational Guard\b[^.;]{0,60}\b(?:federaliz\w+|deploy\w*|called into|command of the President|Governor)\b|\b(?:Capital|District of Columbia) National Guard\b|\bNational Guard of the District of Columbia\b/i,
  paid_leave: /\bpaid (?:family|medical|sick|parental|bereavement) leave\b|\bcomprehensive paid leave\b|\bpaid leave (?:benefits?|program|accrual|requirement)\b|\b(?:work)?weeks of paid leave\b|\bfamily and medical leave\b/i,
  state_standing: /\bStates? (?:shall have|has|have) standing\b|\bstanding to (?:sue|bring)\b[^.;]{0,80}\bState\b|\bState[^.;]{0,60}\bmay (?:sue|bring (?:a )?(?:civil )?action against) the (?:United States|Federal Government)\b/i,
  minimum_wage: /\b(?:raise|increase|set) the (?:Federal )?minimum wage\b|\bminimum wage (?:rate|increase|requirement)s?\b|\bnot less than the (?:greater of )?[^.;]{0,40}minimum wage\b|\bwage of not less than\b/i,
  chips_manufacturing: /\bCHIPS for America\b|\bsemiconductor (?:manufactur\w+|fabrication|supply chain)\b[^.;]{0,80}\b(?:China|domestic|United States|trade)\b|\b(?:China|domestic|United States)\b[^.;]{0,80}\bsemiconductor (?:manufactur\w+|fabrication)\b|\bdominat\w+ the [^.;]{0,40}semiconductor\b/i,
  union_rights: /\bright to (?:organize|unionize|join a union)\b|\bunion (?:organizing|election|representation)\b/i,
  israel_support: /\b(?:assist\w*|defend\w*|support\w*|aid to|assistance to|security assistance (?:to|for)) (?:the State of )?Israel\b|\bIron Dome\b|\bIsrael(?:i)? (?:security|defense|military)\b|\bright to defend itself\b|\bterroris\w+[^.;]{0,60}\bHamas\b/i,
  crypto_cbdc: /\bcryptocurrenc\w+\b|\bCBDC\b|\bcentral bank digital currency\b|\bbrokers? (?:and|of) digital assets\b|\bdigital assets?\b[^.;]{0,50}\b(?:platforms?|exchanges?|brokers?|reporting|broker)\b|\bstablecoins?\b/i,
  lobbying_revolving_door: /\bslowing the revolving door\b|\blobby\w* (?:ban|after leaving)\b|\bcooling[- ]off period\b[^.;]{0,100}\blobby\w*\b|\blobby\w*\b[^.;]{0,100}\bcooling[- ]off period\b/i,
  lower_taxes: /\b(?:reduc\w+|lower\w*|cut\w*) (?:the )?(?:individual |corporate )?(?:income )?tax rates?\b|\btax (?:cuts?|relief) for\b/i,
  datacenter_power: /\bdata cent(?:er|re)s?\b[^.;]{0,80}\b(?:energy|electricity|power|grid|ratepayers?)\b|\b(?:energy|electricity|power|grid|ratepayers?)\b[^.;]{0,80}\bdata cent(?:er|re)s?\b/i,
  farm_programs: /\bfarm programs?\b|\bcrop insurance\b|\bprice loss coverage\b|\bagriculture risk coverage\b/i,
  irs_funding: /\b(?:enforcement activities|funding|appropriat\w+|amounts? made available)\b[^.;]{0,60}\bInternal Revenue Service\b|\bInternal Revenue Service\b[^.;]{0,30}\b(?:funding|appropriations?|workforce|staffing)\b/i,
  tech_balance: /\b(?:operators?|providers?) of (?:a |an )?(?:social media|covered) platforms?\b|\bsocial media (?:platforms?|compan\w+)\b[^.;]{0,100}\b(?:shall|may not|requir\w+|prohibit\w*|liab\w+|minors?)\b|\bage verification\b[^.;]{0,80}\b(?:accounts?|users?|platforms?|chatbots?|online|websites?|AI systems?)\b|\b(?:accounts?|users?|platforms?|chatbots?|online|websites?|AI systems?)\b[^.;]{0,80}\bage verification\b|\bkids online\b|\bonline safety\b/i,
  congress_oversight: /\b(?:congressional|Congress['’]s?) oversight\b|\bcommittees? of (?:the )?(?:Congress|House of Representatives|Senate)\b[^.;]{0,80}\b(?:subpoena\w*|testimony|hearings?|oversight)\b|\b(?:testify|testimony) before (?:Congress|the (?:appropriate )?(?:congressional )?committees?)\b/i,
  strong_defense: /\bNational Defense \(050\)|\bdefense (?:budget|spending|industrial base|readiness)\b|\bmilitary (?:readiness|modernization|end strength)\b|\bpeace through strength\b|\bProcurement of (?:Aircraft|Missiles|Ammunition|Weapons)\b|\bShipbuilding and Conversion\b|\bdeter\w* (?:military )?aggression\b/i,
  housing: /\baffordable (?:housing|homes?)\b|\bhousing (?:trust fund|units?|supply|affordability|vouchers?|construction|market)\b|\brental housing\b|\bsingle-family (?:homes?|residences?)\b|\bmortgage (?:interest|loans?|insurance|lenders?)\b|\bhome ?buyers?\b|\bhomeownership\b|\blow-income housing\b|\bpublic housing\b/i,
  states_federal_power: /\bpreclearance\b[^.;]{0,120}\b(?:voting|elections?)\b|\b(?:voting|elections?)\b[^.;]{0,120}\bpreclearance\b|\bfull faith and credit\b|\b(?:restor\w*|cooperative) federalism\b|(?<!United )\bStates? (?:shall|may) (?:have|retain) (?:the )?(?:sole|exclusive|primary) authority\b/i,
  audit_spending: /\bOffice of (?:the )?Inspector General\b[^.;]{0,30}\b(?:necessary expenses|additional amount)\b|\bInspector General\b[^.;]{0,15}\bFor an additional amount\b|\bInspectors? General(?: Act of 1978)?\b[^.;]{0,40}\baudits?\b|\b(?:funds|costs)\b[^.;]{0,80}\breviewed by the Inspectors? General\b|\baudit\w* of (?:the )?(?:[A-Z][\w,]* ){0,8}(?:Federal Reserve|Board of Governors|Department of Defense)\b|\baudit\w* of (?:the )?(?:financial statements|improper payments|expenditures|use of (?:the )?funds)\b|\b(?:Federal Reserve|Board of Governors)\b[^.;]{0,80}\baudit\w*\b|\baudit the Fed\b/i,
  // Batch 15 misses pass.
  cartel_strikes: /\bmilitary strikes? on (?:a |the )?vessels?\b|\bArmed Forces\b[^.;]{0,140}\bagainst (?:the )?(?:covered |drug )?cartels?\b/i,
  dc_statehood: /\bRetrocession of (?:the )?District of Columbia\b/i,
  tariffs_authority: /\bterminates the national emergency\b[^;]{0,200}\btariffs?\b/i,
  healthcare_market: /\bassociation health plans?\b|\bCHOICE arrangements?\b/i,
  healthcare_costs: /\bmaximum out-of-pocket cap\b|\bannual out-of-pocket threshold\b|\bpremium assistance for COBRA\b/i,
  fed_independence: /\bremov\w* (?:of )?the Chairman of the Board\b/i,
  voter_id: /\bdocumentary proof of (?:United States |U\.S\. )?citizenship\b/i,
  election_integrity: /\bdocumentary proof of (?:United States |U\.S\. )?citizenship\b/i,
  cost_living: /\bemergency rental assistance\b|\b(?:electricity|energy|electric|grid)\b[^.;]{0,30}\baffordability\b/i,
  // Batch 15 (per-topic loop).
  america_first: /\b(?:American|United States|U\.S\.|national) sovereignty\b/i,
  america_first_fp: /\b(?:eliminat|abolish|dissolv|clos)\w* (?:the )?(?:United States Agency for International Development|USAID)\b/i,
  water_storage: /\bwater (?:pipelines?|storage|conveyance)\b/i,
  // Batch 14 (per-topic loop).
  pandemic_preparedness: /\bbiosecurity planning and response\b|\b(?:emerging )?infectious diseases? and biosecurity\b|\bdiagnostic testing preparedness\b/i,
  lands_balance: /\b(?:conservation|land|forest|rangeland|public lands?) stewardship\b/i,
  // Batch 13 (per-topic loop).
  water: /\brivers? (?:water )?(?:flows?|basin|restoration|maintenance|navigation)\b|\bdrought (?:resilience|relief|mitigation|contingency|plans?)\b|\bFlow Component\b/i,
  military_pay_families: /\b(?:support|services|programs?|resources|assistance|benefits) (?:for|to) military (?:families|spouses)\b|\bmilitary spouse (?:employment|licens\w+|careers?)\b|\bbasic allowance for housing (?:rates?|increases?|calculations?)\b|\b(?:rates? of|increase\w* (?:in|to) (?:the )?)basic allowance for housing\b|\bmilitary (?:family )?(?:pay raises?|child care)\b/i,
  yemen_policy: /\b(?:war|conflict|hostilities|military action|military operations|strikes?|airstrikes|civil war|humanitarian crisis) (?:in|inside|against|on) (?:the )?(?:Yemen|Houthis)\b|\bcoalition partners in Yemen\b|\bHouthi (?:attacks|rebels|movement|forces)\b|\breport on Yemen\b/i,
  prop_tax: /\bhomestead (?:exemptions?|credits?)\b|\b(?:property tax|tax) (?:appraisals?|assessments?)\b|\bassessed valuations?\b/i,
  property_tax: /\bhomestead (?:exemptions?|credits?)\b|\b(?:property tax|tax) (?:appraisals?|assessments?)\b|\bassessed valuations?\b/i,
  immig_fentanyl: /\bfentanyl[^.;]{0,40}\boverdoses?\b|\boverdoses?\b[^.;]{0,40}\bfentanyl\b/i,
  kids_online_safety: /\bage verification (?:processes|of (?:existing )?(?:user )?accounts|for (?:minors|users|covered platforms))\b|\bparental controls?\b|\bminors? (?:online|on (?:social media|covered platforms))\b|\bcovered platforms?\b[^.;]{0,80}\bminors?\b/i,
  health_rural: /\brural (?:labor and delivery|obstetric\w*|maternity)\b/i,
  enviro_balance: /\b(?:conservation|environmental|land|forest|watershed|natural resources?) stewardship\b|\bstewardship (?:of|for) (?:public lands|natural resources|the environment|forests?|wildlife|lands?)\b/i,
  mine_cleanup: /\btailings (?:cleanup|remediation|reclamation|ponds?|dams?|piles?)\b|\b(?:clean ?up|reclaim\w*|remediat\w+) (?:of )?(?:mine )?tailings\b/i,
  econ_corp_account: /\bpayment card networks? (?:may not|shall not)\b/i,
  // Batch 12 (per-topic loop).
  iran_hostilities: /\bmilitary (?:operations|action|force|strikes?) (?:in|against|on) Iran\b|\b(?:strikes?|attacks?|war|hostilities) (?:on|against|with|in) Iran\b|\buse of (?:military )?force against Iran\b|\bIran(?:ian)?[- ]backed (?:militias?|attacks?)\b/i,
  aca_subsidies: /\brepeal (?:of )?(?:the )?Patient Protection and Affordable Care Act\b|\benhanced premium (?:tax credits?|subsidies)\b|\bpremium tax credits?\b|\bAffordable Care Act subsidies\b/i,
  tough_on_crime: /\bviolent (?:crimes?|offenders?|felon\w*)\b|\bcriminal penalt(?:y|ies) (?:are |shall be )?(?:increased|enhanced)\b|\b(?:increase|enhance)\w* (?:the )?criminal penalt\w+|\b(?:harsher|stiffer|tougher) (?:penalt|sentenc)\w+|\bmandatory minimum\b|\b(?:combat|fight|reduce)\w* (?:violent )?crime\b|\borganized crime\b|\bgang (?:violence|members?|activity)\b|\bcareer criminals?\b|\bfentanyl-related substances\b|\bHALT Fentanyl\b|\bprosecut\w+ (?:of )?(?:violent|drug|gang|sex|child|human trafficking|firearm)\b|\bcrime (?:rates?|prevention)\b/i,
  judicial_check: /\b(?:limit\w*|prohibit\w*|restrict\w*|bar\w*|preclud\w+) (?:administrative or )?judicial review\b|\bno (?:administrative or )?judicial review\b|\bno court (?:shall|is authorized|may|has)\b|\b(?:universal|nationwide|national) injunctions?\b|\bauthority of (?:the )?(?:district|Federal) courts\b[^.;]{0,60}\binjunct\w+|\bchallenge to the constitutionality\b|\bjudicial review of (?:actions|laws|executive|the President|campaign)\b|\bjudicial (?:vacanc\w+|independence|ethics)\b|\bSupreme Court (?:justices?|ethics|expansion)\b/i,
  tech_innovation: /\bartificial intelligence (?:systems?|models?|chatbots?|tools?|technolog\w+|regulation|services|research|development|safety)\b|\bgenerative (?:AI|artificial intelligence)\b|\bAI[- ](?:generated|systems?|models?|chatbots?|search|frameworks?|safety)\b|\bfrontier AI\b|\bdigital assets? (?:market|sales?|exchanges?|trading|platforms?|regulation)\b|\bdigital commodit\w+|\bdecentralized finance\b|\bcryptocurrenc\w+|\binnovation (?:hubs?|ecosystems?)\b|\bAI chatbots?\b/i,
  gun_safety: /\bsafe storage of (?:personally owned )?firearms\b|\bbackground checks? (?:for|on|of) (?:all |every |any )?(?:firearms?|guns?|handguns?|purchasers?|buyers?|gun)\b|\bfirearms? (?:purchases?|sales?|transfers?|registration|licensing|dealers?)\b|\bgun (?:violence|control|safety|registration|sales?|show|laws?)\b|\bassault weapons?\b|\bghost guns?\b|\bred flag laws?\b|\bextreme risk protection\b|\buniversal background\b|\bhandgun control\b|\bsale of (?:a )?(?:firearm|gun)\b/i,
  voting_access: /\bVoting Rights Act\b|\bright to vote\b|\bvoter registration (?:requirements?|drives?|lists?|database|process|deadlines?)\b|\bearly voting\b|\bvoter identification\b|\bautomatic voter registration\b|\bsame-day registration\b|\b(?:independent (?:state )?)?redistricting commission\b|\bgerrymander\w*\b|\bvoter suppression\b|\bpolling places?\b|\bballot access\b|\bvote in (?:Federal|State) elections\b|\brestor\w+ (?:the )?voting rights\b|\bredistricting\b[^.;]{0,80}\b(?:commission|plan)\b/i,
  health_drug_prices: /\bdrug (?:prices?|pricing|costs?|affordability)\b|\b(?:prices?|costs?|pricing) of (?:prescription )?(?:drugs?|medications?|medicines)\b|\bprescription drug (?:prices?|costs?|pricing|affordability|importation)\b|\bmost[- ]favored[- ]nation (?:prices?|pricing|drug|prescription)\b|\bpharmacy benefit manag\w+\b|\bbiosimilars?\b|\bgeneric drugs?\b|\bdrug price negotiation\b|\binsulin\b|\bout-of-pocket drug costs?\b|\bpharmaceutical (?:prices?|pricing|companies|manufacturers)\b/i,
  lands_energy: /\boil and gas (?:leasing|drilling|development|exploration)\b|\b(?:onshore|offshore) (?:oil|drilling|leasing|energy)\b|\benergy development on (?:Federal|public)\b|\bmining (?:claims?|leases?|permits?|on (?:Federal|public))\b|\bmineral (?:leasing|leases|development) on\b|\bcoal leasing\b|\bFederal (?:oil|coal|minerals?)\b|\bcritical minerals? (?:mining|production|development|processing)\b|\bresource development on\b/i,
  china_policy: /\bChina (?:policy|strategy)\b|\bstrategic competition with (?:the )?(?:People[’']s Republic of )?China\b|\bcompetition with (?:the )?(?:People[’']s Republic of China|PRC|China)\b|\b(?:threats?|influence|activities|policies|aggression|coercion) (?:of|by|from) (?:the )?(?:Government of the )?(?:People[’']s Republic of China|PRC|Chinese Communist Party|CCP)\b|\bnormal trade relations treatment\b|\bcounter\w* (?:the )?(?:Chinese Communist Party|CCP|People[’']s Republic of China)\b/i,
  lands_keep_public: /\bnational (?:parks?|monuments?|forests?)\b|\b(?:withdrawal|reservation) of (?:public|Federal) land\b|\bpublic lands? (?:conservation|protection|access|preservation)\b|\bconservation of (?:public|Federal) lands\b|\b(?:sale|transfer|disposal) of (?:public|Federal) lands?\b|\bLand and Water Conservation Fund\b|\bwilderness\b/i,
  housing_build: /\bzoning (?:reform|laws|restrictions|rules|barriers|codes?|changes?)\b|\bhousing supply\b|\bbuild (?:more )?(?:affordable )?(?:homes|housing)\b|\b(?:increase|expand) (?:the )?(?:supply of )?(?:affordable )?housing\b|\bmissing middle\b|\baccessory dwelling\b|\bhigh-density (?:housing|development)\b/i,
  // Batch 11 (per-topic loop).
  immig_balance: /\bcomprehensive immigration reform\b|\bwork visas?\b|\bpath(?:way)?s? to (?:citizenship|legal status)\b|\bguest worker\b|\b(?<!illegal )immigration reform\b(?! and immigrant)/i,
  health_mental: /\b(?:mental|behavioral) health (?:services?|care|treatment|programs?|professionals?|providers?|consult\w+|needs|crisis|parity|support|access|conditions?|disorders?)\b|\bsuicide (?:prevention|hotline|crisis|rates?)\b|\bprevention of suicide\b|\b(?:substance|opioid) use disorders?\b|\baddiction (?:treatment|services|recovery)\b|\b988\b|\bcrisis (?:line|hotline)\b|\bencourages,? promotes,? or coerces suicide\b/i,
  child_care: /\b(?:expand\w*|expansion of|fund\w*|provid\w+|subsid\w+|promote|access to|affordable|supplemental|military) (?:the )?(?:affordable |quality )?child ?care\b|\bchild ?care (?:assistance|programs?|providers?|subsid\w+|costs?|centers?|workers?|development block grant|facilit\w+|tax credit|access|affordab\w+|services)\b|\baffordable child care\b|\bearly childhood education programs?\b|\bhead start\b|\buniversal pre-?k\b/i,
  border_security: /\bimmigration officers?\b|\bborder (?:security|wall|patrol|agents?|barriers?|enforcement|crisis)\b|\b(?:Customs and Border Protection|Immigration and Customs Enforcement)\b|\b(?:southwest|southern|northern) border\b|\billegal (?:crossings?|immigration|entry|aliens)\b|\bsecur(?:e|es|ed|ing) (?:the |our |U\.S\. )?(?:southern |southwest |northern )?borders?\b|\bE-?Verify\b|\bdeportation\b|\bsmuggling\b[^.;]{0,60}\bborder\b|\basylum\b[^.;]{0,100}\bports? of entry\b/i,
  lands_local: /\b(?:transfer\w*|convey\w*|dispos\w+|sell\w*|sale of) (?:title to |of )?(?:the )?(?:Federal|public) lands?\b|\b(?:Federal|public) lands? (?:to|in) (?:the )?(?:States?|local|counties)\b|\b(?:Federal|public) lands? (?:management|transfers?|disposal|sales?|ownership)\b|\b(?:State|local) (?:management|control|ownership|input) (?:of|over) (?:the )?(?:Federal|public) lands?\b|\bpublic lands? (?:policy|access|use)\b|\bhazardous fuel reduction on Federal land\b/i,
  justice_reform: /\bqualified immunity\b|\bsentencing (?:reform|guidelines)\b|\bmandatory minimums?\b|\bre-?entry (?:services?|programs?|support)\b|\bexpungement\b[^.;]{0,60}\b(?:records?|convictions?|offenses?)\b|\bprohibit\w* the imposition of the death penalty\b|\bmilitary justice reform\b|\bjustice reform\b/i,
  federal_workforce_cuts: /\b(?:reduc\w+|cut\w*|eliminat\w+|terminat\w+|remov\w+|separat\w+|fir\w+|layoffs? of) (?:in |of )?(?:the )?(?:Federal (?:employees?|workforce|positions?|jobs)|career (?:Federal )?employees)\b|\breduction in force\b|\breductions in force\b|\bhiring freeze\b|\bprobationary (?:career )?(?:Federal )?employees?\b|\breinstatement (?:of|for) [\w ]{0,30}Federal employees\b|\bremoval of veterans\b|\bcontract out or privatize any functions\b|\bworkforce reductions?\b|\bSchedule F\b|\bdeferred resignation\b/i,
  postal_service: /\b(?:appropriated to|funds? for) the United States Postal Service\b|\bUnited States Postal Service (?:shall|may|must)\b|\bPostal Service (?:reform|delivery|workers?|employees?|rates?|operations|finances|retirees?)\b|\bpost offices?\b|\bmail delivery\b|\bpostal (?:rates?|workers?|employees?|delivery|facilities)\b/i,
  transit: /\b(?:public|mass) transit\b|\btransit (?:systems?|agenc(?:y|ies)|funding|riders?|services?|projects?|authorit(?:y|ies)|lines?)\b|\bFederal Transit\b|\bpassenger rail\b|\bAmtrak\b|\blight rail\b|\bcommuter rail\b|\bhigh-speed rail\b|\bbus (?:service|routes?|rapid transit|fleets?)\b|\bschool buses\b|\bsubway (?:systems?|stations?|lines?|cars?)\b/i,
  broadband: /\bbroadband (?:access|deployment|service|infrastructure|providers?|internet|adoption|expansion|connectivity|networks?)\b|\bhigh[- ]speed (?:internet|broadband)\b|\binternet access (?:service|providers?)\b|\bE[–-]Rate\b|\bHomework Gap\b|\bdigital divide\b|\bconnectivity (?:to|for) (?:rural|unserved|underserved)\b|\bunserved (?:areas|locations|households)\b/i,
  end_dei: /\bOffices? of Minority and Women Inclusion\b|\bdiversity,? equity,? (?:and )?inclusion (?:offices?|programs?|training|initiatives?)\b|\bDEI (?:offices?|programs?|training)\b/i,
  // Batch 10 (per-topic loop).
  edu_parental: /\bparents?[’']? (?:right|rights) to (?:know|review|opt|direct|decide|inspect)\w*\b|\bparental (?:consent|notification|choice)\b|\bcurriculum (?:transparency|review|opt[- ]outs?)\b|\b(?:review|inspect|access) (?:the |their |a )?(?:school |instructional )?(?:curriculum|curricula|instructional materials)\b|\binstructional and library materials\b/i,
  tariffs_china: /\b(?:tariffs?|dut(?:y|ies)|taxes) on (?:goods|imports?|products|articles|steel|aluminum|[\w ]{1,30}) (?:from|of|originating in) (?:the )?(?:People[’']s Republic of )?China\b|\btariffs? on (?:the )?Chin(?:a|ese)\b|\bChinese (?:imports?|goods|products)\b|\bimports? of [\w ,-]{1,60} from (?:the )?People[’']s Republic of China\b|\bsection 301\b[^.;]{0,80}\bChina\b|\b(?:antidumping|countervailing) dut(?:y|ies)\b[^.;]{0,80}\bChin(?:a|ese)\b|\btrade (?:war|deal|agreement|relations?|deficit) with China\b/i,
  tobacco_nicotine: /\btobacco (?:products?|use|control|regulation|tax(?:es)?|companies|industry|farmers?|leaf)\b|\b(?:regulation|promot\w+|prohibit\w*|ban\w*) (?:of |on )?(?:the )?(?:promotion (?:of )?)?tobacco\b|\bpremium cigars?\b|\be-cigarettes?\b|\bvap(?:e|ing) products?\b|\bnicotine (?:gum|patch(?:es)?|replacement|products?|pouches|levels?)\b|\bsmoking cessation\b|\balternatives to smoking\b|\bFamily Smoking Prevention\b/i,
  power_of_purse: /\bpower of the purse\b|\bImpoundment Control Act\b|\bAntideficiency Act\b|\blawfully appropriated\b|\bimpound\w*\b[^.;]{0,60}\b(?:funds|appropriat\w+)\b|\bCongress[’']?s? (?:constitutional )?(?:power|authority) (?:over|of) (?:the )?(?:purse|appropriations|spending)\b|\bobligat\w+ (?:of )?(?:the )?appropriated funds\b|\bapportion\w+ of funds\b|\brescission (?:package|proposal|request)s?\b/i,
  tax_middle_class: /\bmiddle[- ]class (?:tax|families|taxpayers|relief|households?)\b|\btax (?:cuts?|relief|reduction|credits?) for (?:the )?(?:middle[- ]class|middle[- ]income|working (?:families|people)|working-class)\b|\bmiddle[- ]income (?:families|taxpayers|households?|tax)\b|\bworking families tax\b|\bincome tax on (?:qualified )?tips\b/i,
  venezuela_policy: /\bsanctions? (?:on|against|relating to|with respect to) (?:the )?(?:regime of )?(?:Nicol[aá]s )?(?:Maduro|Venezuela)\b|\bVenezuelan (?:regime|government|oil|people|migrants?|nationals?|opposition|military|dictatorship)\b|\bMaduro regime\b|\bregime (?:in|of) Venezuela\b|\bVenezuela (?:policy|sanctions|crisis|democracy)\b|\bdemocratic transition in Venezuela\b|\bTemporary Protected Status for Venezuela\b/i,
  usaid_foreign_aid: /\bUnited States Agency for International Development\b|\bUSAID\b|\bforeign (?:assistance|aid) (?:programs?|funding|funds|cuts|reform|activities|spending|accounts?)\b|\bforeign aid\b|\bdevelopment assistance\b|\bforeign assistance (?:to|for) [A-Z]/i,
  school_safety: /\bschool (?:safety|security) (?:plans?|grants?|programs?|measures|threats?|drills?|officers?|infrastructure|funding)\b|\bschool resource officers?\b|\bschool shootings?\b|\bsafe schools?\b|\bthreat assessment\b[^.;]{0,60}\bschools?\b|\bschools?\b[^.;]{0,60}\bthreat assessment\b|\bactive shooter\b[^.;]{0,60}\bschools?\b|\bschools?\b[^.;]{0,60}\bactive shooter\b|\bsecuring (?:our )?schools\b|\bschool (?:lockdown|violence|bullying)\b/i,
  justice_balance: /\bde-?escalation (?:tactics|techniques|policies|standards)\b|\buse of (?:deadly |lethal )?force (?:policies|standards|training|reforms?)\b|\bpolice accountability\b|\bpeace officer standards and training\b|\blaw enforcement accreditation\b/i,
  ivf_access: /\bin vitro fertili[sz]ation\b|\bIVF\b|\bassisted reproductive technolog\w+\b|\bfertility (?:treatment|preservation|benefits?|services|coverage|care)\b|\binfertility (?:treatment|services|coverage|benefits?)\b/i,
  // Batch 9 (per-topic loop).
  snap_benefits: /\b(?:SNAP|supplemental nutrition assistance program|food stamps?) (?:benefits?|eligibility|work requirements?|participants?|recipients?|payments?|households?|retailers?|error rates?|cuts?)\b|\b(?:eligib\w+|participat\w+|enroll\w+) (?:for|in) (?:the )?(?:SNAP|supplemental nutrition assistance program)\b|\bsupplemental nutrition assistance program \(a\)|\bfood stamp program\b/i,
  foreign_balance: /\b(?:strengthen\w*|coordinat\w+|consult\w*|cooperat\w+|work\w*|engag\w+) with (?:our |the )?(?:United States )?(?:allies|partners|alliances)\b|\bcollective defense\b|\bNorth Atlantic Treaty\b|\balliance commitments?\b|\bburden[- ]shar\w+\b/i,
  property_rights: /\beminent domain\b|\b(?:protect\w*|protection of|respect\w*|violat\w+|infring\w+) (?:the )?private property rights\b|\bTakings Clause\b|\bFifth Amendment\b[^.;]{0,40}\b(?:takings?|property)\b|\bjust compensation\b|\bprivate property rights\b|\blandowner rights\b/i,
  rural_ag: /\bfarm bill\b|\bcrop insurance\b|\bfarmers? and ranchers?\b|\bfamily farms?\b|\bfarmland\b|\bagricultural (?:production|producers?|land|lands|commodit\w+|programs?|research|exports?)\b|\brural (?:development|America|broadband|hospitals?)\b|\blivestock (?:producers?|industry)\b|\bDepartment of Agriculture\b|\bconservation reserve\b|\bdairy (?:farm\w*|producers?)\b/i,
  econ_smallbiz: /\bsmall business (?:loans?|owners?|development centers?|tax|relief|grants?|credit|ownership|innovation)\b|\b(?:help|support|assist|protect|aid)\w* (?:small businesses?|small business owners)\b|\bburdens? on small businesses?\b/i,
  econ_workers: /\bwage (?:floor|theft|standards?)\b|\bprevailing wages?\b|\bliving wages?\b|\bminimum wages?\b|\bFair Labor Standards Act\b[^.;]{0,60}\b(?:exempt\w*|overtime|minimum wage)\b|\b(?:exempt\w*|overtime)\b[^.;]{0,60}\bFair Labor Standards Act\b|\bovertime (?:pay|compensation|exemption|rules?)\b|\bwage and hour\b|\bright to organize\b|\bcollective bargaining (?:rights?|process|units?)\b|\blabor (?:laws|standards|rights|protections?)\b|\borganized labor\b|\bworkers['’] (?:rights|compensation)\b|\bworker (?:protections?|rights|safety|classification)\b|\bDavis-Bacon\b|\bunion (?:organizing|members?|workers?|representation)\b/i,
  cybersecurity: /\bcybersecurity (?:threats?|risks?|standards|requirements?|incidents?|vulnerabilit\w+|protections?|measures|framework|infrastructure|posture|training|workforce|strategy|resilience|challenges)\b|\bcyber (?:attacks?|threats?|incidents?|defense|operations)\b|\$[\d,]+ (?:to|for) (?:the )?Cybersecurity and Infrastructure Security Agency\b|\bzero trust\b|\bcritical infrastructure (?:protection|security)\b|\binformation security\b/i,
  veterans: /\bDepartment of Veterans Affairs\b|\bveterans['’]? (?:benefits?|health|care|affairs|disabilit\w+|preference|employment|homelessness|services)\b|\bVeterans Health Administration\b|\bVA (?:benefits|health|medical|claims|loans?|disability|employees)\b|\bGI Bill\b|\bburn pits?\b|\bservice-connected\b|\bdisabled veterans?\b|\btoxic exposure\b|\bPACT Act\b|\bveteran (?:families|suicide)\b|\bveterans? with\b|\bVeteran Business Outreach\b/i,
  long_term_care: /\blong-term care (?:services?|ombudsman|workforce|quality|programs?|residents?|workers?)\b|\bnursing home (?:care|residents?|staffing|quality)\b|\bhome and community-based services\b|\bHCBS\b|\bhome health (?:care|aides?|services?)\b|\bhome care (?:workers?|services?|aides?)\b|\belder care (?:jobs|workers?)\b|\belder care and disability\b|\bdirect care workers?\b|\bpersonal care services?\b/i,
  military_draft: /\bMilitary Selective Service Act\b|\bregistration (?:for|with) (?:the )?Selective Service\b|\bregister(?:ing)? (?:with|under) the Selective Service\b|\breinstat\w+ (?:the )?draft\b|\bmilitary draft\b|\bconscription\b|\bdraft registration\b|\bregister for the draft\b|\bdrafted into\b/i,
  // Batch 8 (per-topic loop).
  retirement_savings: /\bindividual retirement (?:accounts?|arrangements?|plans?)\b|\bRoth (?:IRA|contribution)s?\b|\bSaver['’]s (?:Match|Credit)\b|\bretirement savings\b|\b401\(k\)|\bretirement plan[^.;]{0,40}\b(?:for|coverage|access|contributions?)\b|\bSECURE (?:2\.0 )?Act\b[^.;]{0,40}\b(?:retirement|automatic)\b/i,
  energy_production: /\boil and (?:natural )?gas\b|\bnatural gas (?:pipelines?|production|exports?|leasing)\b|\b(?:oil|gas) (?:pipelines?|drilling|leasing|production|exploration)\b|\boffshore (?:drilling|oil|leasing)\b|\bhydraulic fracturing\b|\bliquefied natural gas\b|\bNatural Gas Act\b|\benergy production\b|\bcoal[- ]fired\b|\bmoratorium[^.;]{0,60}\b(?:oil|gas|leasing|drilling)\b|\b(?:domestic|American) energy (?:production|dominance|independence)\b/i,
  homeless: /\bhomelessness (?:prevention|assistance|services|programs?|outreach|reduction|crisis)\b|\b(?:people|persons|individuals|families|youth|veterans) experiencing homelessness\b|\bhomeless (?:shelters?|veterans?|assistance|services|youth|programs?)\b|\bhomeless individuals? and families\b|\bsupportive housing\b|\bemergency shelters?\b|\bMcKinney[- ]Vento\b|\bchronic homelessness\b|\brunaway and homeless youth\b|\bunhoused\b/i,
  school_choice: /\bschool choice\b|\beducation savings accounts?\b|\bschool vouchers?\b|\bparental choice\b|\bscholarship[- ]granting organizations?\b|\btax[- ]credit scholarships?\b|\bScholarships for Opportunity and Results\b|\bopportunity scholarships?\b|\bhome ?school\w*\b|\b(?:right|freedom) to choose[^.;]{0,60}\bschools?\b|\bpublic charter schools?\b|\bprivate school (?:choice|tuition|scholarships?)\b|\bEducational Choice for Children\b/i,
  enviro_energy: /\badvanced nuclear\b|\bsmall modular reactors?\b|\bnuclear (?:power|energy) (?:plants?|generation|production|capacity)\b|\bnuclear energy (?:research|technolog\w+)\b|\bgeothermal\b|\b(?:domestic|American) energy\b|\benergy (?:production|dominance|independence)\b|\bhydraulic fracturing\b|\bbaseload\b/i,
  datacenter_growth: /\bdata cent(?:er|re)s?\b[^.;]{0,60}\b(?:construction|build\w*|energy|power|electric\w*|capacity|siting|permit\w*|investment|expansion|infrastructure|demonstration|efficiency)\b|\b(?:build|construct\w*|develop\w*|expand\w*|siting of|locat\w*)\b[^.;]{0,40}\bdata cent(?:er|re)s?\b|\bAI (?:investment|infrastructure)\b|\bhyperscale\b/i,
  disaster_resilience: /\bdisaster (?:relief|recovery|preparedness|resilience|mitigation|assistance|declarations?|response)\b|\bStafford Act\b|\bFEMA (?:grants?|funds?|funding|assistance|programs?)\b|\bFederal Emergency Management Agency[^.;]{0,50}\b(?:grants?|assistance|funding)\b|\bflood (?:insurance|mitigation|control|risk)\b|\bwildfire (?:prevention|mitigation|suppression|risk|response|prediction)\b|\bhazard mitigation\b|\bhurricane (?:relief|recovery|season)\b|\bdrought (?:relief|resilience|response)\b/i,
  permitting_reform: /\bpermitting (?:reform|process|timelines?|delays?|decisions?|reviews?|requirements?|authority)\b|\b(?:streamlin\w+|expedit\w+|accelerat\w+|faster|efficient)\b[^.;]{0,30}\bpermit\w*\b|\bpermit(?:s|ting)? (?:for|of) (?:energy|pipeline|mining|infrastructure|project)\w*\b|\bNational Environmental Policy Act\b|\bcategorical exclusions?\b|\bone Federal decision\b|\bsection 404 permits?\b|\benvironmental reviews? (?:of|for|process|requirements?|under)\b|\b(?:authoriz\w+|approv\w+)[^.;]{0,80}\bsiting, construction\b/i,
  climate_action: /\bclimate (?:change|crisis|resilience|adaptation|action|goals?|finance)\b|\bgreenhouse gas(?:es)?\b|\bcarbon (?:emissions?|dioxide|capture|sequestration|pollution|tax|footprint|neutral\w*)\b|\b(?:clean|renewable) energy\b|\bGreen New Deal\b|\bclean power plan\b|\bnet[- ]zero\b|\bsolar (?:panels?|energy|power|projects?|installations?)\b|\bwind (?:power|energy|turbines?)\b|\belectric vehicles? (?:charging|tax credit|infrastructure)\b|\bdecarboni\w+\b/i,
  lands_preserve: /\bpublic lands?\b[^.;]{0,50}\b(?:management|sale|transfer|disposal|access|protection|conveyance|leasing)\b|\b(?:management|sale|transfer|disposal|conveyance|protection) of (?:Federal |National )?(?:public )?lands?\b|\bNational (?:Park|Forest|Wildlife Refuge) System\b|\bLand and Water Conservation Fund\b|\bnational monuments?\b|\bAntiquities Act\b|\bwilderness (?:areas?|designation|study)\b|\bconservation (?:easements?|lands?|reserve|corps)\b|\bnational parks?\b|\bopen spaces?\b|\bBureau of Land Management\b|\bWilderness Act\b|\bhabitat (?:conservation|restoration)\b/i,
  // Batch 7 (per-topic loop).
  tariffs_prices: /\breciprocal tariffs?\b|\btariffs? (?:on|rates?|increases?|hikes?)\b|\b(?:impos\w+|increas\w+|raising) (?:a |the )?tariffs?\b|\bimport taxes?\b|\btrade war\b|\bduty increase\b|\badditional (?:import |ad valorem )?dut(?:y|ies) on\b/i,
  religious_liberty: /\bReligious Freedom Restoration Act\b|\breligious (?:freedom|liberty)\b|\bfreedom of religion\b|\bfree exercise of religion\b|\b(?:rights? of |protections? of )conscience\b|\bconscience protections?\b|\breligious exemptions?\b/i,
  econ_growth: /\bpro-growth\b|\bjob creators\b|\bderegulat\w+\b|\b(?:spur|boost|stimulat|accelerat|foster|promot|support|strengthen)\w* (?:long-term )?economic growth\b|\beconomic growth (?:and|,) (?:job|jobs|competitiveness|opportunity|prosperity)\b|\bgrowth of the (?:U\.S\. |American )?economy\b|\bcapital formation\b/i,
  iran_policy: /\bsanctions? (?:on|against|relating to|with respect to) (?:the )?(?:Islamic Republic of )?Iran\b|\bIran(?:ian)?[^.;]{0,40}\b(?:nuclear|sanctions?|proxies|terroris\w+|missiles?|malign|destabilizing|aggression|regime)\b|\b(?:counter|deter|confront|respond to)\w*\b[^.;]{0,50}\bIran\b|\b(?:threats?|aggression|activities) (?:from|of|by) (?:the )?(?:Islamic Republic of )?Iran\b/i,
  opioid_crisis: /\bopioid (?:use disorder|overdose|misuse|abuse)\b|\boverdose (?:prevention|deaths?|reversal)\b|\bnaloxone (?:distribution|access|availability)\b|\bmedications? for opioid\b|\bsyringe services? programs?\b/i,
  proof_of_citizenship: /\b(?:requir(?:e|es|ed|ing)|submit\w*|present\w*|provid(?:e|es|ed|ing)|demonstrat\w+|evidenc\w+|verif\w+)\b[^.;]{0,50}\bproof of (?:U\.S\. )?citizenship\b|\bproof of (?:U\.S\. )?citizenship (?:to|in order to|when|before) (?:register|vote|cast)\b|\bSAVE (?:America )?Act\b|\bSafeguard American Voter Eligibility\b/i,
  civil_service_control: /\bSchedule (?:F|Policy\/Career)\b|\bcivil service (?:protections?|system|reform|rules|retirement|positions?)\b|\bprobationary (?:Federal )?employees\b|\breductions? in force\b[^.;]{0,60}\bFederal\b|\bFederal (?:employees?|workers?|workforce)\b[^.;]{0,80}\b(?:fired|removal|removed|terminat\w+|reinstat\w+|collective bargaining|unions?|reduction in force)\b|\b(?:remov\w+|reinstat\w+|fir\w+) [^.;]{0,40}\bFederal (?:employees?|workers?)\b|\bprohibited personnel practices?\b|\bdeep state\b/i,
  housing_support: /\brental assistance\b|\bhousing (?:vouchers?|choice voucher|trust fund|affordability)\b|\baffordable housing (?:units?|development|program|fund|trust|production)\b|\bevictions?\b|\bSection 8 (?:housing|vouchers?|tenants?|rental)\b|\brenters?['’]? (?:rights|protections?)\b|\blow-income housing\b|\bpublic housing (?:units?|residents?|tenants?|program|developments?)\b|\bhomeownership assistance\b|\bFederally assisted rental housing\b/i,
  gun_rights: /\bright to (?:keep and )?bear arms\b|\bconcealed[- ]carry (?:reciprocity|laws?|weapons?|holders?)\b|\bconcealed handgun\b|\bNational Firearms Act\b|\b(?:possession|ownership|purchase|transportation|carrying) of (?:a )?(?:firearms?|handguns?)\b|\bfirearm (?:owners?|rights|ownership|possession|silencers?|suppressors?)\b|\bnational reciprocity\b/i,
  // Batch 6 (per-topic loop).
  taiwan_support: /\b(?:defend(?:ing)?|support(?:ing)?|arm(?:ing)?|deter(?:ring)?|assist(?:ing)?|security assistance (?:to|for)) Taiwan\b|\bTaiwan Relations Act\b|\bTaiwan (?:Strait|security|defense|self-defense)\b|\bTaiwan\b[^.;]{0,60}\b(?:arms sales?|military (?:aid|assistance)|deterr\w+|invasion|self-defense)\b|\b(?:invasion|attack) (?:of|on) Taiwan\b|\bsovereignty of Taiwan\b/i,
  death_penalty: /\bauthoriz\w+ (?:of )?(?:the )?death penalty\b|\bdeath penalty (?:for|shall|may|is)\b|\b(?:sentenced to|punishable by) death\b|\bcapital punishment\b|\babolish\w* (?:the )?death penalty\b/i,
  tariffs_growth: /\breciprocal (?:tariffs?|trade)\b|\bduty increase\b|\badditional (?:import |ad valorem )?dut(?:y|ies) on\b|\b(?:impos\w+|increas\w+|raising) (?:a |the )?(?:tariffs?|(?:import|customs|antidumping|countervailing) dut(?:y|ies))\b|\btariffs? (?:on|rates?)\b|\bTariff Act\b|\b(?:domestic|American|U\.S\.) manufacturing (?:jobs|industry)\b/i,
  national_debt: /\bdeficit reduction\b|\b(?:reduc\w+|eliminat\w+) the (?:Federal |budget |national )*deficit\b|\bdebt limit\b|\bbalanced budget\b|\b(?:increase|raise|suspend\w*) the (?:statutory )?debt\b/i,
  free_speech: /\bfreedom of speech\b|\bfree speech\b|\bcensorship\b|\b(?:violat\w+|infring\w+|abridg\w+|restrict\w+) (?:upon )?(?:the )?(?:rights? (?:protected|guaranteed) (?:by|under) )?(?:the )?First Amendment\b|\bprotected by the First Amendment\b|\bFirst Amendment[- ](?:rights?|protected|activit\w+)\b|\bviewpoint (?:discrimination|neutral\w*)\b/i,
  edu_balance: /\bschool choice\b|\beducation savings accounts?\b|\bparental choice\b|\bparents?['’]? (?:right|choice)s? [^.;]{0,40}\beducat\w+\b|\bcharter schools?[^.;]{0,40}\b(?:grants?|choice|expansion|funding)\b|\bmagnet schools?\b|\bschool vouchers?\b|\b(?:public|private|religious) (?:or|and) (?:private|religious|home|public) schools\b|\bevery school\b|\bschool options\b/i,
  gov_waste: /\bduplicat\w+ (?:federal )?programs?\b|\bwasteful (?:spending|programs?|expenditures?)\b|\bgovernment waste\b|\bimproper payments?\b|\bgovernment efficiency\b|\bwaste,? fraud,? and abuse (?:in|of) (?:the )?(?:Federal|government)\b|\beliminat\w+ (?:waste|duplication)\b/i,
  gun_balance: /\b(?:background checks?|red flag (?:laws?|orders?))\b[^.;]{0,80}\b(?:firearms?|guns?|weapons?|ammunition)\b|\b(?:firearms?|guns?|weapons?)\b[^.;]{0,80}\b(?:background checks?|red flag)\b|\bextreme risk protection orders?\b|\bcommon[- ]sense gun\b|\bresponsible gun owners\b|\bNational Instant Criminal Background Check\b/i,
  sound_money: /\bgold standard\b|\bsound money\b|\b(?:gold|silver) (?:coins?|bullion|certificates?|-backed)\b|\bGold Reserve Act\b|\bbullion\b|\blegal tender\b|\bbacked by (?:gold|silver)\b|\bprecious metals?\b[^.;]{0,60}\b(?:currency|legal tender|coins?|monetary)\b/i,
  cannabis_reform: /\b(?:legaliz\w+|decriminaliz\w+|deschedul\w+|reschedul\w+) (?:of )?(?:cannabis|marijuana)\b|\b(?:cannabis|marijuana) (?:legalization|decriminalization|descheduling|rescheduling|reform|dispensar\w+|business\w*|programs?|possession|regulation)\b|\bpossession of (?:cannabis|marijuana)\b|\bhemp (?:production|farm\w*|products?|-derived)\b|\bindustrial hemp\b|\bmedical (?:cannabis|marijuana)\b|\bCannabis Administration\b/i,
  immigration_reform: /\bcitizenship test\b|\bcivics test\b|\bnaturalization (?:test|exam\w*|civics)\b/i,
};
// The same, for phrases that are themselves a cited law (the cited-law filter
// would remove them): read on the section before cited laws are stripped.
export const TOPIC_PHRASES_RAW: Record<string, RegExp> = {
  // "inserting … after family planning services and supplies" is only where an
  // amendment goes, not what the bill is about.
  contraception_access: /\btitle X of the Public Health Service Act\b|(?<!\bafter )\bfamily planning (?:projects?|services|grants?|program)\b/i,
  permitting_reform: /\bNational Environmental Policy Act\b/i,
  section_230: /\bsection 230 of the Communications Act\b|\b47 U\.S\.C\. 230\b/i,
  end_fed: /\bFederal Reserve (?:Board|System|Act)\b.{0,80}\b(?:abolish\w*|repeal\w*|terminat\w*)\b|\babolish\w* .{0,40}\bFederal Reserve\b/i,
};

// Per-key vocabulary terms that are too loose in statute text (they tagged the
// wrong topic in sampled bills). In bill text only, for that key only; titles,
// summaries and subject terms still read them, so no v15 tag is lost.
//   STOP: never counts in text.  WEAK: counts only next to a second term of the key.
export const TEXT_KEY_STOP_TERMS: Record<string, Set<string>> = {
  ai_jobs_automation: new Set(["automation"]),
};
export const TEXT_KEY_WEAK_TERMS: Record<string, Set<string>> = {
  congress_oversight: new Set(["testimony", "oversight", "subpoena", "subpoenas", "inspector general", "inspectors general"]),
  strong_defense: new Set(["national security", "military", "defense", "armed forces", "troops"]),
  asylum_rules: new Set(["asylum"]),
  back_police: new Set(["law enforcement", "law enforcement agency", "law enforcement agencies", "law enforcement information", "law enforcement officials", "officers", "officer"]),
  audit_spending: new Set(["audit", "audits", "federal reserve", "the fed", "inspector general", "inspectors general"]),
  bail_reform: new Set(["pretrial detention"]),
  // Batch 1 (per-topic loop).
  gov_services: new Set(["medicaid", "social security", "fair share"]),
  irs_funding: new Set(["internal revenue service", "the irs"]),
  social_security: new Set(["medicare"]),
  tech_balance: new Set(["social media", "age verification", "data privacy"]),
  states_federal_power: new Set(["federalism"]),
  housing: new Set(["housing", "rent", "rents", "mortgage", "mortgages", "landlord", "landlords", "tenants"]),
  child_tax_credit: new Set(["ctc"]),
  contraception_access: new Set(["title x"]),
  // Batch 2 (per-topic loop).
  privacy_rights: new Set(["privacy", "personal information", "biometric", "biometrics", "surveillance"]),
  cut_spending: new Set(["spending", "government spending", "federal spending", "deficit", "deficits", "rescission", "rescissions", "omnibus"]),
  medical_freedom: new Set(["mandate", "mandates", "informed consent"]),
  healthcare: new Set(["health care", "healthcare", "health insurance", "coverage", "chip"]),
  public_schools: new Set(["public education", "public school", "public schools", "classroom", "classrooms", "teacher", "teachers"]),
  econ_trade: new Set(["import", "imports", "imported", "export", "exports", "exported", "duties", "trade agreement", "trade agreements", "american manufacturing", "manufacturing", "offshore"]),
  infrastructure: new Set(["infrastructure", "roads", "bridges", "highways"]),
  edu_college_cost: new Set(["higher education", "college", "tuition"]),
  // Batch 15 (per-topic loop).
  america_first: new Set(["sovereignty"]),
  america_first_fp: new Set(["usaid"]),
  water_storage: new Set(["pipelines", "pipeline"]),
  // Batch 14 (per-topic loop).
  restraint: new Set(["restraint", "diplomacy"]),
  pandemic_preparedness: new Set(["biosecurity"]),
  immig_legal: new Set(["merit-based"]),
  lands_balance: new Set(["stewardship"]),
  foreign_election_interference: new Set(["foreign interference"]),
  // Batch 13 (per-topic loop).
  water: new Set(["river", "rivers", "drought"]),
  military_pay_families: new Set(["military families", "military spouses", "basic allowance for housing"]),
  yemen_policy: new Set(["yemen", "yemeni", "houthis"]),
  prop_tax: new Set(["appraisal", "appraisals", "homestead"]),
  property_tax: new Set(["appraisal", "appraisals", "homestead"]),
  immig_fentanyl: new Set(["overdose", "overdoses"]),
  kids_online_safety: new Set(["age verification"]),
  health_rural: new Set(["labor and delivery"]),
  enviro_balance: new Set(["stewardship"]),
  tribal_consultation: new Set(["tribal lands", "tribal land"]),
  mine_cleanup: new Set(["tailings"]),
  // Batch 12 (per-topic loop).
  tough_on_crime: new Set(["sentences", "sentence", "prosecution", "prosecutions", "prosecuted", "prosecutors", "prosecuting", "prosecutable", "prosecutorial", "prosecute", "crime", "crimes"]),
  judicial_check: new Set(["judicial review", "federal courts"]),
  tech_innovation: new Set(["artificial intelligence", "ai", "technology industry", "technology companies"]),
  gun_safety: new Set(["handgun", "handguns", "red flag", "background checks", "background check", "gun", "guns", "firearm", "firearms"]),
  voting_access: new Set(["state elections", "election officials", "free and fair elections", "federal elections", "voter registration", "voting rights"]),
  health_drug_prices: new Set(["prescription drug", "prescription drugs", "pharmacy", "pharmacies", "pharmaceutical", "pharmaceuticals", "medication", "medications", "pharmacological", "pharmacokinetic", "pharmacodynamic", "pharmacist", "pharmacists"]),
  lands_energy: new Set(["mining", "drilling", "resource development", "critical minerals"]),
  china_policy: new Set(["people’s republic of china", "people's republic of china", "chinese military", "chinese communist party", "export controls"]),
  lands_keep_public: new Set(["federal land", "federal lands", "public land", "public lands", "public access"]),
  housing_build: new Set(["density", "zoning"]),
  iran_hostilities: new Set(["iran", "iranian", "islamic republic"]),
  // Batch 11 (per-topic loop).
  immig_balance: new Set(["border security", "immigration", "border"]),
  econ_balance: new Set(["overtime"]),
  health_mental: new Set(["mental health", "suicide", "opioids", "opioid", "substance use", "addiction", "behavioral health", "substance abuse"]),
  child_care: new Set(["childcare", "child care", "prek", "early childhood", "early learning"]),
  border_security: new Set(["ice", "border", "borders", "asylum"]),
  lands_local: new Set(["federal land", "federal lands", "land transfer", "state control", "states' rights", "blm"]),
  justice_reform: new Set(["reentry", "re-entry", "sentencing", "criminal justice", "prison", "prisons", "prisoners", "incarcerated", "sentences", "sentence", "expungement"]),
  federal_workforce_cuts: new Set(["federal employees", "federal workforce"]),
  postal_service: new Set(["postal service", "postal"]),
  transit: new Set(["transit", "rail", "buses", "bus"]),
  broadband: new Set(["broadband", "internet access", "high-speed internet"]),
  // Batch 10 (per-topic loop).
  edu_parental: new Set(["curriculum", "curricula", "library materials"]),
  tariffs_china: new Set(["china", "chinese", "tariff", "tariffs", "ccp"]),
  tobacco_nicotine: new Set(["tobacco", "nicotine", "cigarette", "cigarettes", "cigar", "cigars", "menthol", "e-cigarette"]),
  power_of_purse: new Set(["appropriate", "appropriateness", "appropriately", "appropriating"]),
  tax_middle_class: new Set(["tax relief", "working families"]),
  checks_balances: new Set(["constitutional authority", "article i"]),
  venezuela_policy: new Set(["venezuela", "maduro", "venezuelan"]),
  usaid_foreign_aid: new Set(["foreign assistance", "agency for international development"]),
  school_safety: new Set(["school safety", "school resource officers", "school counselors"]),
  justice_balance: new Set(["de-escalation", "deescalation", "police training"]),
  // Batch 9 (per-topic loop).
  snap_benefits: new Set(["snap", "supplemental nutrition assistance program", "food stamp", "food stamps"]),
  foreign_balance: new Set(["allies", "partners", "alliances", "diplomacy"]),
  property_rights: new Set(["property rights", "private property"]),
  rural_ag: new Set(["rural", "ranch", "ranches", "producers", "agriculture", "agricultural", "agriculturally"]),
  econ_smallbiz: new Set(["small business", "small businesses"]),
  econ_workers: new Set(["collective bargaining", "collectively bargained", "minimum wage", "wage", "wages", "workers", "labor", "union", "unions", "overtime"]),
  cybersecurity: new Set(["cybersecurity", "cyber security"]),
  veterans: new Set(["veteran", "veterans", "va", "service members", "those who served"]),
  long_term_care: new Set(["long-term care", "long term care", "nursing home", "nursing homes", "home care", "home health care", "elder care"]),
  military_draft: new Set(["draft", "drafts"]),
  // Batch 8 (per-topic loop).
  retirement_savings: new Set(["retirement plan", "retirement plans", "retirement account", "retirement accounts"]),
  energy_production: new Set(["drilling", "drillings", "oil", "pipeline", "pipelines"]),
  homeless: new Set(["shelter", "shelters", "homeless", "homelessness"]),
  school_choice: new Set(["voucher", "vouchers", "esa", "esas", "private school", "private schools"]),
  enviro_energy: new Set(["nuclear"]),
  datacenter_growth: new Set(["data center", "data centers", "data centre", "data centres"]),
  disaster_resilience: new Set(["natural disaster", "natural disasters", "disaster", "flood", "floods", "flooding", "wildfire", "wildfires", "hurricane", "hurricanes", "drought", "droughts", "fema"]),
  permitting_reform: new Set(["permit", "permits", "permitting", "environmental review", "environmental reviews"]),
  climate_action: new Set(["carbon", "renewable", "renewables", "climate", "solar"]),
  lands_preserve: new Set(["conservation", "wildland", "wildlands", "public land", "public lands"]),
  // Batch 7 (per-topic loop).
  tariffs_prices: new Set(["tariff", "tariffs"]),
  religious_liberty: new Set(["conscience", "faith", "churches", "people of faith"]),
  econ_growth: new Set(["economic growth", "investment", "hiring"]),
  iran_policy: new Set(["iran", "iranian", "tehran"]),
  opioid_crisis: new Set(["overdose", "naloxone", "narcan"]),
  proof_of_citizenship: new Set(["proof of citizenship", "documentary proof of citizenship", "proof of u.s. citizenship", "proof of us citizenship"]),
  civil_service_control: new Set(["federal employees", "federal workers", "federal workforce", "civil service"]),
  housing_support: new Set(["renter", "renters", "tenant", "tenants", "public housing", "affordable housing"]),
  gun_rights: new Set(["firearm", "firearms"]),
  // Batch 6 (per-topic loop).
  taiwan_support: new Set(["taiwan", "taipei"]),
  death_penalty: new Set(["death sentence", "death sentences"]),
  tariffs_growth: new Set(["tariff", "tariffs", "reciprocal", "manufacturing"]),
  national_debt: new Set(["deficit", "deficits"]),
  free_speech: new Set(["first amendment"]),
  edu_balance: new Set(["public school", "public schools", "all students"]),
  gov_waste: new Set(["waste", "wasteful", "fraud"]),
  gun_balance: new Set(["background checks", "red flag"]),
  sound_money: new Set(["gold", "silver", "precious metals"]),
  cannabis_reform: new Set(["weed", "hemp", "thc"]),
  // Batch 5 (per-topic loop).
  gig_worker_rights: new Set(["independent contractor", "independent contractors"]),
  guard_authority: new Set(["national guard"]),
  paid_leave: new Set(["paid leave", "family leave", "sick days"]),
  state_standing: new Set(["state attorney general", "state attorneys general"]),
  minimum_wage: new Set(["minimum wage"]),
  chips_manufacturing: new Set(["chips act", "semiconductor manufacturing", "semiconductor industry"]),
  union_rights: new Set(["labor union", "labor unions"]),
  israel_support: new Set(["israel", "israeli", "hamas", "hezbollah"]),
  crypto_cbdc: new Set(["crypto", "digital asset", "digital assets"]),
  lobbying_revolving_door: new Set(["cooling-off period", "cooling off period"]),
  // Batch 4 (per-topic loop).
  dev_district_finance: new Set(["public financing"]),
  school_library_books: new Set(["school library", "school libraries"]),
  gov_balance: new Set(["deficit", "deficits", "fiscal responsibility"]),
  israel_military_aid: new Set(["israel", "israeli"]),
  rights_balance: new Set(["nondiscrimination", "equal treatment"]),
  // Batch 3 (per-topic loop).
  lower_taxes: new Set(["income tax", "income taxes", "tax rate", "tax rates"]),
  datacenter_power: new Set(["ratepayer", "ratepayers"]),
  farm_programs: new Set(["commodity program", "commodity programs"]),
  gov_transparency: new Set(["transparency", "ethics", "corruption", "right to know", "disclose", "disclosed", "discloses", "disclosing", "disclosure", "disclosures"]),
};
