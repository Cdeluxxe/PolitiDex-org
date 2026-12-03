// ─────────────────────────────────────────────────────────────────────────────
// exec-fr-core.mjs — Federal Register pull for the Executive Enactment Record
// ─────────────────────────────────────────────────────────────────────────────
// Pure logic (no database, no Blobs): the cron (netlify/functions/exec-fr-cron.mts)
// passes in `fetch` and a repo; the test (scripts/test-exec-fr-drafts.mjs) passes
// in fixtures.
//
// What it does with one register document (type PRESDOCU, subtype executive order
// or proclamation):
//   1. drafts the vr_measures / vr_positions / vr_exec_action_status rows the
//      hand-seeded waves would have written for it, in the same shape and wording
//      conventions (measure_type, chamber 'executive', number 'Executive Order N',
//      action_type 'issued', in_force at publication, rescinded from the register's
//      own "Revoked by:" line);
//   2. reads every revocation / amendment / supersession the document declares,
//      from the register's disposition notes AND from its own operative text
//      ("… is hereby revoked"), so a fresh order whose notes the register has not
//      yet written is still caught.
//
// Nothing here publishes. The output is a DRAFT the review endpoint promotes.

export const DRAFT_VERSION = "exec-fr-v1";
export const FR_API = "https://www.federalregister.gov/api/v1/documents.json";

// Roster slugs for the presidents the register's API identifies. An unmapped
// president still gets a draft; it simply cannot be approved until a reviewer
// supplies the slug.
export const PRESIDENT_SLUGS = {
  "donald-trump": "trump",
  "joseph-biden": "biden",
  "barack-obama": "obama",
  "george-w-bush": "george_w_bush",
  "william-j-clinton": "bill_clinton",
};

export const FR_FIELDS = [
  // No "presidential_document_type" here: the API answers HTTP 400 ("field
  // 'presidential_document_type' not valid") when it is requested as a field.
  // It is still a valid search condition (buildListUrl), and docSubtype reads
  // `subtype` ("Executive Order" / "Proclamation") instead.
  "document_number", "title", "type", "subtype",
  "executive_order_number", "proclamation_number", "presidential_document_number",
  "signing_date", "publication_date", "citation", "volume", "start_page",
  "html_url", "pdf_url", "raw_text_url", "full_text_xml_url", "json_url",
  "president", "executive_order_notes", "disposition_notes", "abstract",
];

const SUBTYPES = {
  executive_order: { measureType: "executive_order", label: "Executive Order" },
  proclamation: { measureType: "proclamation", label: "Proclamation" },
};

/** The documents.json URL for one page of presidential documents published on/after `since`. */
export function buildListUrl({ since, page = 1, perPage = 100, subtypes = ["executive_order", "proclamation"] } = {}) {
  const u = new URL(FR_API);
  u.searchParams.append("conditions[type][]", "PRESDOCU");
  for (const s of subtypes) u.searchParams.append("conditions[presidential_document_type][]", s);
  if (since) u.searchParams.append("conditions[publication_date][gte]", since);
  for (const f of FR_FIELDS) u.searchParams.append("fields[]", f);
  u.searchParams.set("order", "oldest");
  u.searchParams.set("per_page", String(perPage));
  u.searchParams.set("page", String(page));
  return u.toString();
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
  "September", "October", "November", "December"];

/** "2025-02-07" → "February 7, 2025". */
export function longDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!m) return "";
  return `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}`;
}

/** "January 20, 2021" → "2021-01-20", or null. */
export function isoFromLong(s) {
  const m = /([A-Z][a-z]+)\s+(\d{1,2}),\s*(\d{4})/.exec(String(s || ""));
  if (!m) return null;
  const mi = MONTHS.indexOf(m[1]);
  if (mi < 0) return null;
  return `${m[3]}-${String(mi + 1).padStart(2, "0")}-${String(+m[2]).padStart(2, "0")}`;
}

const ts = (iso) => (iso ? `${String(iso).slice(0, 10)}T00:00:00Z` : null);

function subtypeOf(doc) {
  const raw = String(doc.presidential_document_type || doc.subtype || "").toLowerCase().replace(/\s+/g, "_");
  if (raw.startsWith("executive_order")) return "executive_order";
  if (raw.startsWith("proclamation")) return "proclamation";
  return null;
}

function instrumentNumberOf(doc, subtype) {
  const n = subtype === "executive_order"
    ? doc.executive_order_number ?? doc.presidential_document_number
    : doc.proclamation_number ?? doc.presidential_document_number;
  const s = n == null ? "" : String(n).trim();
  return s || null;
}

function citationOf(doc) {
  if (doc.citation) return String(doc.citation);
  if (doc.volume && doc.start_page) return `${doc.volume} FR ${doc.start_page}`;
  return null;
}

// ── Relations ───────────────────────────────────────────────────────────────

// Labels the register uses on disposition notes, longest first so "Revoked in
// part by" wins over "Revoked by".
const NOTE_LABELS = [
  [/^revoked\s+in\s+part\s+by$/i, "revoked_by", true],
  [/^revokes\s+in\s+part$/i, "revokes", true],
  [/^partially\s+revoked\s+by$/i, "revoked_by", true],
  [/^partially\s+revokes$/i, "revokes", true],
  [/^revoked\s+by$/i, "revoked_by", false],
  [/^revokes$/i, "revokes", false],
  [/^amended\s+by$/i, "amended_by", false],
  [/^amends$/i, "amends", false],
  [/^superseded\s+(?:in\s+part\s+)?by$/i, "superseded_by", false],
  [/^supersedes$/i, "supersedes", false],
];

const INSTRUMENT_RE = /\b(EO|E\.\s?O\.|Executive\s+Order|Proc\.|Proclamation)\s*(?:No\.\s*)?(\d{3,5})\b(?:,?\s*(?:of\s+)?([A-Z][a-z]+\s+\d{1,2},\s*\d{4}))?/g;

const typeOfToken = (tok) => (/^(proc|proclamation)/i.test(tok.replace(/\s/g, "")) ? "proclamation" : "executive_order");

function stripHtml(s) {
  return String(s || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"');
}

/** The register's notes text for a document (both API fields, de-duplicated). */
export function notesOf(doc) {
  const parts = [doc.executive_order_notes, doc.disposition_notes]
    .map((x) => stripHtml(x).trim())
    .filter(Boolean);
  return [...new Set(parts)].join("\n");
}

/**
 * Relations declared by the register's disposition notes.
 *   "Revokes: EO 13985, January 20, 2021; EO 14035, June 25, 2021 (in part)"
 *   "Revoked by: EO 14009, January 28, 2021"
 * Lines without a recognised label ("See:", free text) yield nothing, but a
 * continuation line with no label at all stays under the previous label.
 */
export function parseNotes(notes) {
  const out = [];
  let current = null;
  for (const rawLine of String(notes || "").split(/\n+/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = /^([A-Za-z][A-Za-z ]{1,40}?):\s*(.*)$/.exec(line);
    let body = line;
    if (m) {
      const hit = NOTE_LABELS.find(([re]) => re.test(m[1].trim()));
      current = hit ? { relation: hit[1], partial: hit[2] } : null;
      body = m[2];
    }
    if (!current) continue;
    for (const item of body.split(";")) {
      const re = new RegExp(INSTRUMENT_RE.source, "g");
      const im = re.exec(item);
      if (!im) continue;
      const partial = current.partial || /\b(in\s+part|partial(ly)?)\b/i.test(item);
      out.push({
        relation: current.relation,
        targetType: typeOfToken(im[1]),
        targetNumber: im[2],
        targetDate: im[3] ? im[3].replace(/\s+/g, " ") : null,
        partial,
        detectedFrom: "register_notes",
        evidence: line,
      });
    }
  }
  return out;
}

/**
 * Relations declared by the document's own operative text. Catches a new order
 * before the register has written its notes. Only the forward direction exists
 * in a document's text (it revokes / amends / supersedes others).
 */
export function parseOperativeText(text) {
  const out = [];
  const body = String(text || "").replace(/\s+/g, " ");
  // Clauses: split at section headings ("Sec. 2.") and at sentence ends followed
  // by a capital or a "(a)" paragraph marker. "Proc. 10886", "No. 5" and
  // "U.S.C. 1701" are followed by digits, so they never split a clause.
  const clauses = body.split(/Sec\.\s*\d+\.|\.\s+(?=\([a-z0-9]{1,4}\)\s|[A-Z])/);
  const VERB = /\b(?:is|are|be)\s+(?:hereby\s+)?(revoked|rescinded|amended|superseded)\b/i;
  for (const clause of clauses) {
    const vm = VERB.exec(clause);
    if (!vm) continue;
    const verb = vm[1].toLowerCase();
    const relation = verb === "amended" ? "amends" : verb === "superseded" ? "supersedes" : "revokes";
    const re = new RegExp(INSTRUMENT_RE.source, "g");
    let im;
    while ((im = re.exec(clause))) {
      // "Section 3 of Executive Order 14xxx is hereby revoked" revokes only part.
      const before = clause.slice(Math.max(0, im.index - 60), im.index);
      const partial = relation === "revokes" && /\b(sections?|subsections?|paragraphs?)\s+[\dA-Za-z().,\s-]*\bof\s*$/i.test(before);
      out.push({
        relation,
        targetType: typeOfToken(im[1]),
        targetNumber: im[2],
        targetDate: im[3] ? im[3].replace(/\s+/g, " ") : null,
        partial,
        detectedFrom: "document_text",
        evidence: clause.trim().slice(0, 600),
      });
    }
  }
  return out;
}

/** Notes first (the register's own record), then text-only finds; one link per target+relation. */
export function mergeLinks(selfType, selfNumber, ...lists) {
  const seen = new Map();
  for (const list of lists) {
    for (const l of list) {
      if (l.targetType === selfType && l.targetNumber === selfNumber) continue;
      const k = `${l.relation}|${l.targetType}|${l.targetNumber}`;
      if (!seen.has(k)) seen.set(k, l);
      else if (!seen.get(k).targetDate && l.targetDate) seen.get(k).targetDate = l.targetDate;
    }
  }
  return [...seen.values()];
}

export const displayNumber = (type, number) => `${SUBTYPES[type]?.label || "Executive Order"} ${number}`;

// ── Drafting ────────────────────────────────────────────────────────────────

/**
 * One register document → a draft. Returns null for a document that is not an
 * executive order or proclamation, or that has no instrument number yet.
 */
export function draftFromDocument(doc, { rawText = "" } = {}) {
  const subtype = subtypeOf(doc);
  if (!subtype) return null;
  const instrumentNumber = instrumentNumberOf(doc, subtype);
  const { measureType, label } = SUBTYPES[subtype];
  const number = instrumentNumber ? `${label} ${instrumentNumber}` : null;
  const presidentKey = doc.president?.identifier || null;
  const presidentId = presidentKey ? PRESIDENT_SLUGS[presidentKey] || null : null;
  const presidentName = doc.president?.name || null;
  const signing = doc.signing_date || null;
  const publication = doc.publication_date || null;
  const citation = citationOf(doc);
  const sourceUrl = doc.html_url || `https://www.federalregister.gov/d/${doc.document_number}`;
  const notes = notesOf(doc);
  const title = String(doc.title || "").trim();

  const links = mergeLinks(subtype, instrumentNumber, parseNotes(notes), parseOperativeText(rawText));

  const pubPhrase = citation ? ` and published at ${citation} on ${publication}` : publication ? ` and published on ${publication}` : "";
  const externalIds = { frDocumentNumber: String(doc.document_number) };
  if (subtype === "executive_order" && instrumentNumber) externalIds.executiveOrder = instrumentNumber;
  if (subtype === "proclamation" && instrumentNumber) externalIds.proclamation = instrumentNumber;
  if (citation) externalIds.frCitation = citation;

  const measure = {
    measureType,
    congress: null,
    chamber: "executive",
    number,
    title,
    shortTitle: null,
    summary: `Signed ${signing || "(signing date not on the register record)"}${pubPhrase}. `
      + `Drafted from the Federal Register record; summary pending review.`,
    introducedAt: ts(signing),
    sponsorId: null,
    status: "enacted",
    sourceUrl,
    sourceLabel: "Federal Register",
    externalIds,
  };

  const position = {
    politicianId: presidentId,
    actionType: "issued",
    supports: true,
    actedAt: ts(signing),
    sourceUrl,
    note: `Signed ${number || label} on ${signing || "an unrecorded date"}. Sole authorship.`,
  };

  const recordLabel = `Federal Register — ${number || label} document record${citation ? `, ${citation}` : ""}`;
  const statuses = [];
  if (publication) {
    statuses.push({
      status: "in_force",
      effectiveAt: ts(publication),
      authority: subtype === "executive_order"
        ? "Signed by the President and published in the Federal Register"
        : "Issued by the President and published in the Federal Register",
      sourceLabel: recordLabel,
      sourceUrl,
      note: `Signed ${longDate(signing) || "on an unrecorded date"} and published ${longDate(publication)}`
        + `${citation ? ` at ${citation}` : ""}. This describes the document's status in the register `
        + `and is not a statement about any challenge to it.`,
    });
  }
  // The register's own "Revoked by:" / "Superseded by:" line is the citation for
  // a standing change on THIS document, exactly as wave 7 filed them.
  for (const l of links) {
    if ((l.relation !== "revoked_by" && l.relation !== "superseded_by") || l.partial) continue;
    const by = displayNumber(l.targetType, l.targetNumber);
    const when = isoFromLong(l.targetDate);
    statuses.push({
      status: l.relation === "revoked_by" ? "rescinded" : "superseded",
      effectiveAt: ts(when),
      authority: `${by}${l.targetDate ? ` of ${l.targetDate}` : ""}`,
      sourceLabel: `${recordLabel}, disposition notes`,
      sourceUrl,
      note: `The disposition note on the register's own record for this document reads: "${l.evidence}". `
        + `Revocation by presidential action is not a statement about any challenge to the document.`,
    });
  }

  return {
    documentNumber: String(doc.document_number),
    measureType,
    instrumentNumber,
    number,
    title,
    presidentId,
    presidentName,
    signingDate: ts(signing),
    publicationDate: ts(publication),
    citation,
    sourceUrl,
    pdfUrl: doc.pdf_url || null,
    dispositionNotes: notes,
    rawDocument: doc,
    proposed: { measure, position, statuses },
    links,
    draftVersion: DRAFT_VERSION,
  };
}

/**
 * The vr_exec_action_status row a forward revocation would append to the TARGET
 * instrument's issued position. Null for amendments (no standing token) and for
 * partial revocations (the target still stands in part — a reviewer decides).
 */
export function proposedTargetStatus(link, draft, { samePresident = null } = {}) {
  if (link.partial) return null;
  if (link.relation !== "revokes" && link.relation !== "supersedes") return null;
  const by = draft.number || "a later presidential document";
  const signed = draft.signingDate ? longDate(draft.signingDate) : "";
  const who = samePresident === true ? ", signed by the same President"
    : samePresident === false ? ", signed by the succeeding President" : "";
  return {
    status: link.relation === "revokes" ? "rescinded" : "superseded",
    effectiveAt: draft.signingDate,
    authority: `${by}${signed ? ` of ${signed}` : ""}${who}`,
    sourceLabel: `Federal Register — ${by}${draft.citation ? `, ${draft.citation}` : ""}`,
    sourceUrl: draft.sourceUrl,
    note: `${by}${signed ? `, signed ${signed}` : ""}, ${link.relation === "revokes" ? "revokes" : "supersedes"} `
      + `${displayNumber(link.targetType, link.targetNumber)}. Read from ${link.detectedFrom === "register_notes" ? "the register's disposition notes" : "the document's own text"}: "${link.evidence.slice(0, 400)}". `
      + `Revocation by presidential action is not a statement about any challenge to the document.`,
  };
}

// ── The run ─────────────────────────────────────────────────────────────────

/**
 * repo: {
 *   findMeasure(measureType, number) → { measureId, positions:[{id, politicianId}] } | null
 *   getDraft(documentNumber) → { id, reviewStatus, rawTextRef } | null
 *   findDraftByNumber(measureType, number) → { id, presidentId } | null
 *   upsertDraft(draft, { reviewStatus, existingMeasureId }) → id   (never downgrades a reviewed draft)
 *   upsertLink(draftId, link) → id                                 (never touches an applied/dismissed link)
 * }
 * rawStore (optional): { set(key, text) } — Blobs store for the raw text.
 */
// A single hung register request must not blow the function's time budget.
// Tests can pass a shorter fetchTimeoutMs.
export const FETCH_TIMEOUT_MS = 2500;
// Catch-up from a months-old cursor is chunked so each run finishes well under
// the 30s scheduled-function limit, with time left to save the cursor and health record.
export const MAX_DOCUMENTS_PER_RUN = 80;

async function fetchWithTimeout(fetchFn, url, init = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  if (!timeoutMs || timeoutMs === Infinity) return fetchFn(url, init);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await Promise.race([
      fetchFn(url, { ...init, signal: ctrl.signal }),
      new Promise((_, reject) => {
        ctrl.signal.addEventListener("abort", () => reject(new Error(`timed out after ${timeoutMs}ms`)));
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function runExecFrPull({
  fetch, repo, since, rawStore = null, maxPages = 5, fetchText = true,
  deadline = Infinity, log = () => {},
  maxDocuments = MAX_DOCUMENTS_PER_RUN, fetchTextSince = null,
  fetchTimeoutMs = FETCH_TIMEOUT_MS,
}) {
  const report = { pages: 0, documents: 0, drafted: 0, onFile: 0, skipped: 0, links: 0, statusProposals: 0, errors: [], complete: false };
  let latestPublication = null;
  const timedFetch = (url, init) => fetchWithTimeout(fetch, url, init, fetchTimeoutMs);
  const overBudget = () =>
    (Number.isFinite(deadline) && Date.now() > deadline)
    || (maxDocuments != null && report.documents >= maxDocuments);
  outer: for (let page = 1; page <= maxPages; page++) {
    if (overBudget()) break;
    const url = buildListUrl({ since, page });
    let body;
    try {
      const res = await timedFetch(url, { headers: { accept: "application/json" } });
      if (!res.ok) {
        // Diagnostic: the register answers a bad request with a JSON body that names
        // the offending parameter ({"status":400,"message":"field 'x' not valid"}).
        // The URL carries no credentials (the API is keyless), so it is logged whole.
        let errBody = "";
        try { errBody = String(await res.text()).slice(0, 2000); } catch { /* body unreadable */ }
        log(`list page ${page}: HTTP ${res.status} url=${url} body=${errBody || "-"}`);
        const hint = errBody ? ` — ${errBody.replace(/\s+/g, " ").slice(0, 200)}` : "";
        report.errors.push(`list page ${page}: HTTP ${res.status}${hint}`);
        break;
      }
      body = await res.json();
    } catch (e) {
      report.errors.push(`list page ${page}: ${e?.message || e}`);
      break;
    }
    report.pages++;
    const results = Array.isArray(body?.results) ? body.results : [];
    for (const doc of results) {
      if (overBudget()) break outer;
      report.documents++;
      try {
        let rawText = "";
        const prior = await repo.getDraft(String(doc.document_number));
        const pub = String(doc.publication_date || "");
        // Raw text is only needed to catch a revocation the register has not
        // yet written into its notes — worth it inside the 60-day refresh
        // window, not for catching up months of already-noted documents.
        const wantText = fetchText && doc.raw_text_url && !prior?.rawTextRef
          && (!fetchTextSince || pub >= fetchTextSince);
        if (wantText) {
          try {
            const r = await timedFetch(doc.raw_text_url);
            if (r.ok) rawText = await r.text();
          } catch (e) { log(`raw text ${doc.document_number}: ${e?.message || e}`); }
        }
        const draft = draftFromDocument(doc, { rawText });
        if (!draft) { report.skipped++; continue; }
        let rawTextRef = null;
        if (rawText && rawStore) {
          rawTextRef = `fr/${draft.documentNumber}.txt`;
          try { await rawStore.set(rawTextRef, rawText); } catch { rawTextRef = null; }
        }
        draft.rawTextRef = rawTextRef;
        const existing = draft.number ? await repo.findMeasure(draft.measureType, draft.number) : null;
        const reviewStatus = existing ? "on_file" : "proposed";
        const draftId = await repo.upsertDraft(draft, { reviewStatus, existingMeasureId: existing?.measureId ?? null });
        if (existing) report.onFile++; else report.drafted++;
        for (const link of draft.links) {
          const resolved = await resolveLink(repo, link, draft);
          await repo.upsertLink(draftId, { ...link, ...resolved });
          report.links++;
          if (resolved.proposedStatus) report.statusProposals++;
        }
        if (doc.publication_date && (!latestPublication || doc.publication_date > latestPublication)) {
          latestPublication = doc.publication_date;
        }
      } catch (e) {
        report.errors.push(`${doc?.document_number}: ${e?.message || e}`);
      }
    }
    if (!body?.next_page_url || results.length === 0) { report.complete = true; break; }
  }
  if (!report.complete && report.errors.length === 0) {
    log(`stopped after ${report.documents} document(s) (budget); will resume next run`);
  }
  return { report, latestPublication };
}

/** Point a link at the instrument on file (hand-seeded or promoted) or at its draft. */
export async function resolveLink(repo, link, draft) {
  const number = displayNumber(link.targetType, link.targetNumber);
  const onFile = await repo.findMeasure(link.targetType, number);
  const targetDraft = onFile ? null : await repo.findDraftByNumber(link.targetType, number);
  const issued = onFile?.positions?.find((p) => p.actionType === "issued") || onFile?.positions?.[0] || null;
  const targetPresident = issued?.politicianId ?? targetDraft?.presidentId ?? null;
  const samePresident = targetPresident && draft.presidentId ? targetPresident === draft.presidentId : null;
  const proposedStatus = proposedTargetStatus(link, draft, { samePresident });
  // Amendments and partial revocations have no standing token — kept as a record.
  const reviewStatus = proposedStatus ? "proposed" : "record_only";
  return {
    targetMeasureId: onFile?.measureId ?? null,
    targetPositionId: issued?.id ?? null,
    targetDraftId: targetDraft?.id ?? null,
    proposedStatus,
    reviewStatus,
  };
}

export function summaryLine(r) {
  return `exec-fr: pages=${r.pages} docs=${r.documents} drafted=${r.drafted} on_file=${r.onFile} `
    + `skipped=${r.skipped} links=${r.links} status_proposals=${r.statusProposals} errors=${r.errors.length}`;
}
