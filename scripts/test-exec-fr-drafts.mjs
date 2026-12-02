#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-exec-fr-drafts.mjs — Federal Register pull drafts a known order correctly
// ─────────────────────────────────────────────────────────────────────────────
// Runs netlify/lib/exec-fr-core.mjs against fixture register records (shaped like
// federalregister.gov/api/v1/documents.json results) with an in-memory repo and a
// scripted fetch. Pins:
//   1. EO 14148 (signed 2025-01-20, 90 FR 8237, doc 2025-01901) drafts into the
//      same measure / issued position / in_force shape the hand-seeded waves use,
//      keeps the raw record and signing date, and reads its revocations (notes
//      AND operative text) and its "Amended by:" line
//   2. EO 14009 revoking hand-seeded EO 13765 proposes a `rescinded` row on that
//      seeded position, in the seed's own wording — as a proposal only
//   3. a hand-seeded order (EO 14206) is filed `on_file`, never re-drafted
//   4. a "Revoked by:" note adds a rescinded standing to the document's own draft
//   5. a re-run is idempotent, and the core never imports the database
//
//   node scripts/test-exec-fr-drafts.mjs   (no database, no network)
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  draftFromDocument, parseNotes, parseOperativeText, runExecFrPull, buildListUrl,
} from "../netlify/lib/exec-fr-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);

// ── Fixtures ────────────────────────────────────────────────────────────────
const EO_14148 = {
  document_number: "2025-01901",
  title: "Initial Rescissions of Harmful Executive Orders and Actions",
  type: "Presidential Document",
  subtype: "Executive Order",
  presidential_document_type: "executive_order",
  executive_order_number: 14148,
  signing_date: "2025-01-20",
  publication_date: "2025-01-28",
  citation: "90 FR 8237",
  html_url: "https://www.federalregister.gov/documents/2025/01/28/2025-01901/initial-rescissions-of-harmful-executive-orders-and-actions",
  pdf_url: "https://www.govinfo.gov/content/pkg/FR-2025-01-28/pdf/2025-01901.pdf",
  raw_text_url: "https://www.federalregister.gov/documents/full_text/text/2025/01/28/2025-01901.txt",
  president: { name: "Donald Trump", identifier: "donald-trump" },
  executive_order_notes: "Revokes: EO 13985, January 20, 2021; EO 13990, January 20, 2021; EO 14035, June 25, 2021\nAmended by: EO 14236, March 14, 2025",
};
const EO_14148_TEXT = `Executive Order 14148 of January 20, 2025
Initial Rescissions of Harmful Executive Orders and Actions
By the authority vested in me as President by the Constitution and the laws of the United States of America, it is hereby ordered:
Section 1. Purpose. The previous administration has embedded deeply unpopular, inflationary, illegal, and radical practices within every agency and office of the Federal Government.
Sec. 2. Revocation of Executive Orders and Actions. (a) The following executive actions are hereby revoked: Executive Order 13985 of January 20, 2021 (Advancing Racial Equity and Support for Underserved Communities Through the Federal Government); Executive Order 13990 of January 20, 2021 (Protecting Public Health and the Environment and Restoring Science To Tackle the Climate Crisis); Executive Order 14035 of June 25, 2021 (Diversity, Equity, Inclusion, and Accessibility in the Federal Workforce).
Sec. 3. General Provisions. (a) Nothing in this order shall be construed to impair or otherwise affect the authority granted by law to an executive department or agency.`;

const EO_14009 = {
  document_number: "2021-02252",
  title: "Strengthening Medicaid and the Affordable Care Act",
  subtype: "Executive Order",
  presidential_document_type: "executive_order",
  executive_order_number: 14009,
  signing_date: "2021-01-28",
  publication_date: "2021-02-02",
  citation: "86 FR 7793",
  html_url: "https://www.federalregister.gov/documents/2021/02/02/2021-02252/strengthening-medicaid-and-the-affordable-care-act",
  president: { name: "Joseph R. Biden Jr.", identifier: "joseph-biden" },
  executive_order_notes: "Revokes: EO 13765, January 20, 2017; EO 13813, October 12, 2017",
};

const EO_14206 = {
  document_number: "2025-02636",
  title: "Protecting Second Amendment Rights",
  subtype: "Executive Order",
  presidential_document_type: "executive_order",
  executive_order_number: 14206,
  signing_date: "2025-02-07",
  publication_date: "2025-02-12",
  citation: "90 FR 9503",
  html_url: "https://www.federalregister.gov/documents/2025/02/12/2025-02636/protecting-second-amendment-rights",
  president: { name: "Donald Trump", identifier: "donald-trump" },
  executive_order_notes: "",
};

const PROC = {
  document_number: "2017-01799",
  title: "Proclamation fixture",
  subtype: "Proclamation",
  presidential_document_type: "proclamation",
  proclamation_number: "9570",
  signing_date: "2017-01-20",
  publication_date: "2017-01-24",
  citation: "82 FR 8343",
  html_url: "https://www.federalregister.gov/d/2017-01799",
  president: { name: "Donald Trump", identifier: "donald-trump" },
  disposition_notes: "Revoked by: Proc. 10141, January 20, 2021",
};

// ── 1. EO 14148 drafts correctly ────────────────────────────────────────────
const d = draftFromDocument(EO_14148, { rawText: EO_14148_TEXT });
eq(d.documentNumber, "2025-01901", "document number");
eq(d.number, "Executive Order 14148", "display number matches the seed convention");
eq(d.measureType, "executive_order", "measure type");
eq(d.presidentId, "trump", "signer resolves to the roster slug");
eq(d.signingDate, "2025-01-20T00:00:00Z", "signing date stored");
eq(d.publicationDate, "2025-01-28T00:00:00Z", "publication date stored");
eq(d.citation, "90 FR 8237", "FR citation");
ok(d.rawDocument === EO_14148, "raw register record kept unmodified");
eq(d.proposed.measure.chamber, "executive", "measure chamber");
eq(d.proposed.measure.status, "enacted", "measure status");
eq(d.proposed.measure.sourceLabel, "Federal Register", "measure source label");
eq(d.proposed.measure.externalIds, { frDocumentNumber: "2025-01901", executiveOrder: "14148", frCitation: "90 FR 8237" }, "external ids");
eq(d.proposed.position.actionType, "issued", "position action type");
eq(d.proposed.position.politicianId, "trump", "position politician");
eq(d.proposed.position.actedAt, "2025-01-20T00:00:00Z", "acted at = signing date");
eq(d.proposed.statuses.map((s) => [s.status, s.effectiveAt]), [["in_force", "2025-01-28T00:00:00Z"]], "in_force at publication, nothing else");
const rel = (links, r) => links.filter((l) => l.relation === r).map((l) => l.targetNumber).sort();
eq(rel(d.links, "revokes"), ["13985", "13990", "14035"], "revocations read");
eq(rel(d.links, "amended_by"), ["14236"], "amendment read from the notes");
ok(d.links.every((l) => l.targetNumber !== "14148"), "never links to itself");
eq(d.links.find((l) => l.targetNumber === "13985").detectedFrom, "register_notes", "notes win over text for the same target");
eq(d.links.find((l) => l.targetNumber === "13985").targetDate, "January 20, 2021", "target date kept");

// Fresh order, no notes yet: the operative text alone still catches the revocations.
const fresh = draftFromDocument({ ...EO_14148, executive_order_notes: "" }, { rawText: EO_14148_TEXT });
eq(rel(fresh.links, "revokes"), ["13985", "13990", "14035"], "revocations from operative text when notes are empty");
ok(fresh.links.every((l) => l.detectedFrom === "document_text"), "text-detected links are labelled");
eq(parseOperativeText("Sec. 4. Section 3 of Executive Order 14000 of January 1, 2021, is hereby revoked.").map((l) => [l.targetNumber, l.partial]),
  [["14000", true]], "a section-only revocation is partial");
eq(parseOperativeText("Executive Order 12866 of September 30, 1993, is amended by adding a new section.").map((l) => l.relation),
  ["amends"], "amendment from text");
eq(parseNotes("Revoked in part by: EO 14100, May 1, 2023").map((l) => [l.relation, l.partial]), [["revoked_by", true]], "partial note");
eq(parseNotes("See: EO 13000, January 1, 2000").length, 0, "'See:' is not a relation");

// ── 4. "Revoked by:" adds a rescinded standing to the document's own draft ──
const p = draftFromDocument(PROC);
eq(p.number, "Proclamation 9570", "proclamation number");
eq(p.measureType, "proclamation", "proclamation type");
eq(p.proposed.statuses.map((s) => s.status), ["in_force", "rescinded"], "in_force then rescinded");
eq(p.proposed.statuses[1].effectiveAt, "2021-01-20T00:00:00Z", "rescinded at the revoking date");
eq(p.proposed.statuses[1].authority, "Proclamation 10141 of January 20, 2021", "authority names the revoking instrument");
ok(p.proposed.statuses[1].note.includes('"Revoked by: Proc. 10141, January 20, 2021"'), "quotes the disposition line verbatim");

// ── 2/3/5. A run against an in-memory repo ──────────────────────────────────
function makeRepo() {
  const measures = new Map([
    // Hand-seeded rows (waves 7 and 14).
    ["executive_order|Executive Order 13765", { measureId: 501, positions: [{ id: 9001, politicianId: "trump", actionType: "issued" }] }],
    ["executive_order|Executive Order 14206", { measureId: 777, positions: [{ id: 9777, politicianId: "trump", actionType: "issued" }] }],
  ]);
  const drafts = new Map();
  const links = new Map();
  const blobs = new Map();
  let nextId = 1;
  const repo = {
    async findMeasure(t, n) { return measures.get(`${t}|${n}`) || null; },
    async getDraft(num) { return drafts.get(num) || null; },
    async findDraftByNumber(t, n) { return [...drafts.values()].find((x) => x.measureType === t && x.number === n) || null; },
    async upsertDraft(dr, { reviewStatus, existingMeasureId }) {
      const prev = drafts.get(dr.documentNumber);
      const id = prev?.id ?? nextId++;
      drafts.set(dr.documentNumber, { ...dr, id, reviewStatus, existingMeasureId });
      return id;
    },
    async upsertLink(draftId, l) { links.set(`${draftId}|${l.relation}|${l.targetType}|${l.targetNumber}`, { draftId, ...l }); return 1; },
  };
  const rawStore = { async set(k, v) { blobs.set(k, v); } };
  return { measures, drafts, links, blobs, repo, rawStore };
}
const { drafts, links, blobs, repo, rawStore } = makeRepo();
const listBody = { count: 3, results: [EO_14009, EO_14148, EO_14206], next_page_url: null };
const calls = [];
const fakeFetch = async (url) => {
  calls.push(url);
  if (url.startsWith("https://www.federalregister.gov/api/v1/documents.json")) return { ok: true, status: 200, json: async () => listBody };
  if (url === EO_14148.raw_text_url) return { ok: true, status: 200, text: async () => EO_14148_TEXT };
  return { ok: false, status: 404 };
};
const run1 = await runExecFrPull({ fetch: fakeFetch, repo, since: "2021-01-01", rawStore });
eq(run1.report.errors, [], "no errors");
eq([run1.report.drafted, run1.report.onFile], [2, 1], "two drafted, one already on file");
eq(run1.latestPublication, "2025-02-12", "cursor advances to the latest publication");
ok(calls[0].includes("conditions%5Btype%5D%5B%5D=PRESDOCU"), "lists PRESDOCU documents");
ok(buildListUrl({ since: "2025-01-20" }).includes("conditions%5Bpublication_date%5D%5Bgte%5D=2025-01-20"), "since filter");

eq(drafts.get("2025-02636").reviewStatus, "on_file", "hand-seeded EO 14206 filed on_file");
eq(drafts.get("2025-02636").existingMeasureId, 777, "points at the seeded measure");
eq(drafts.get("2025-01901").reviewStatus, "proposed", "EO 14148 is a proposal, not published");
eq(drafts.get("2025-01901").rawTextRef, "fr/2025-01901.txt", "raw text stored by reference");
eq(blobs.get("fr/2025-01901.txt"), EO_14148_TEXT, "raw text stored verbatim");

const l13765 = [...links.values()].find((l) => l.targetNumber === "13765");
eq(l13765.relation, "revokes", "EO 14009 → revokes EO 13765");
eq([l13765.targetMeasureId, l13765.targetPositionId], [501, 9001], "resolved to the hand-seeded position");
eq(l13765.reviewStatus, "proposed", "revocation awaits review");
eq(l13765.proposedStatus.status, "rescinded", "proposes rescinded");
eq(l13765.proposedStatus.effectiveAt, "2021-01-28T00:00:00Z", "effective at the revoking order's signing");
eq(l13765.proposedStatus.authority, "Executive Order 14009 of January 28, 2021, signed by the succeeding President",
  "authority wording matches the hand-seeded wave 7 row");
const l13813 = [...links.values()].find((l) => l.targetNumber === "13813");
eq([l13813.targetPositionId, l13813.reviewStatus], [null, "proposed"], "unresolved target stays proposed until it is on file");
const amend = [...links.values()].find((l) => l.relation === "amended_by");
eq([amend.targetNumber, amend.reviewStatus, amend.proposedStatus], ["14236", "record_only", null], "amendment recorded, never applied");

const sizes = [drafts.size, links.size];
const run2 = await runExecFrPull({ fetch: fakeFetch, repo, since: "2021-01-01", rawStore });
eq([drafts.size, links.size], sizes, "re-run is idempotent");
eq(calls.filter((u) => u === EO_14148.raw_text_url).length, 1, "raw text is not refetched once stored");
eq(run2.report.errors, [], "re-run clean");

// A non-200 list page reports the register's own error body and logs the exact URL.
{
  const logs = [];
  const bad = async () => ({ ok: false, status: 400, text: async () => `{"status":400,"message":"field 'bogus' not valid"}` });
  const r = await runExecFrPull({ fetch: bad, repo, since: "2025-03-26", log: (m) => logs.push(m) });
  eq(r.report.complete, false, "400 on page 1 leaves the run incomplete");
  ok(/^list page 1: HTTP 400 — .*field 'bogus' not valid/.test(r.report.errors[0] || ""), "error carries the register's message");
  ok(logs.some((m) => m.includes(buildListUrl({ since: "2025-03-26" })) && m.includes("field 'bogus' not valid")), "logs exact URL and full body");
  const noBody = await runExecFrPull({ fetch: async () => ({ ok: false, status: 503 }), repo, since: "2025-03-26" });
  eq(noBody.report.errors, ["list page 1: HTTP 503"], "unreadable body keeps the plain message");
}

// Catch-up is bounded: a document cap stops the run cleanly and advances the cursor.
{
  const logs = [];
  const r = await runExecFrPull({
    fetch: fakeFetch, repo, since: "2021-01-01", rawStore, fetchText: false, maxDocuments: 2, log: (m) => logs.push(m),
  });
  eq([r.report.documents, r.report.complete, r.report.errors], [2, false, []], "document cap stops short of the end");
  eq(r.latestPublication, "2025-01-28", "cursor advances to the last processed publication");
  ok(logs.some((m) => /stopped after 2 document\(s\) \(budget\)/.test(m)), "logs that the run will resume");
}

// Raw text is skipped for documents published before fetchTextSince.
{
  const textCalls = [];
  const fetchSince = async (url) => {
    textCalls.push(url);
    if (url.startsWith("https://www.federalregister.gov/api/v1/documents.json")) {
      return { ok: true, status: 200, json: async () => ({ count: 1, results: [EO_14148], next_page_url: null }) };
    }
    if (url === EO_14148.raw_text_url) return { ok: true, status: 200, text: async () => EO_14148_TEXT };
    return { ok: false, status: 404 };
  };
  const older = makeRepo();
  const skipped = await runExecFrPull({
    fetch: fetchSince, repo: older.repo, since: "2025-01-01", rawStore: older.rawStore, fetchTextSince: "2025-03-01",
  });
  eq(skipped.report.complete, true, "old documents still draft");
  eq(textCalls.filter((u) => u === EO_14148.raw_text_url).length, 0, "raw text not fetched before fetchTextSince");
  eq(older.drafts.get("2025-01901")?.rawTextRef, null, "no raw-text pointer when the fetch was skipped");
  const recent = makeRepo();
  const recentRun = await runExecFrPull({
    fetch: fetchSince, repo: recent.repo, since: "2025-01-01", rawStore: recent.rawStore, fetchTextSince: "2025-01-01",
  });
  eq(recentRun.report.errors, [], "recent window still clean");
  eq(textCalls.filter((u) => u === EO_14148.raw_text_url).length, 1, "raw text is fetched inside the refresh window");
  eq(recent.drafts.get("2025-01901")?.rawTextRef, "fr/2025-01901.txt", "raw-text pointer stored when fetched");
}

// A hung register request is cut off and recorded, not left to blow the function limit.
{
  const hang = () => new Promise(() => {});
  const r = await runExecFrPull({ fetch: hang, repo, since: "2025-03-26", fetchTimeoutMs: 30 });
  eq(r.report.complete, false, "a hung list page leaves the run incomplete");
  ok(/^list page 1: timed out after 30ms$/.test(r.report.errors[0] || ""), "timeout is recorded as the list-page error");
}

// The pure core must never be able to publish.
const core = readFileSync(join(ROOT, "netlify/lib/exec-fr-core.mjs"), "utf8");
ok(!/from\s+["'][^"']*(db\/|drizzle|schema)/.test(core), "core imports no database module");

if (failures.length) {
  console.error(`✗ ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`✓ exec-fr drafts: ${passed} checks passed`);
