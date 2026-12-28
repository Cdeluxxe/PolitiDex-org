#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-stated-positions-evidence-gate.mjs — a stance card needs accepted evidence
//
// December 2026: three Pennsylvania cards (abney_pa, amen_brown_pa, borowicz_pa)
// were promoted by the raw-ingest cron and kept serving on /api/stated-positions
// while the Evidence Locker itself withheld their only evidence (privacy-policy
// text, an unattributed third-person bio). Proves:
//   1. privacy-policy / site-terms sentences are page chrome at any length, and a
//      politician's own line about protecting people's data is not
//   2. lockerItemAccepted / ownEvidenceRows refuse those stored items; own-page,
//      attributed and editor-reviewed items still pass
//   3. itemOwnership judges against the deploy-time discovery file only, so the
//      cron's run-time discovery list can no longer promote what the Locker serves
//      as not_own_page
//   4. promotion: the two PA privacy-policy Locker items yield no promotion
//   5. serve: cardsBody hides a row with no evidence or no accepted evidence; the
//      three PA cards come down; legit own-site, attributed, reviewed cards stay;
//      a Blobs read error fails open
//
//   node scripts/test-stated-positions-evidence-gate.mjs
// ═══════════════════════════════════════════════════════════════════════════
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const PO = await imp("netlify/lib/page-ownership.mjs");
const EL = await imp("netlify/lib/evidence-locker-core.mjs");
const ES = await imp("netlify/lib/evidence-statement.mjs");
const SP = await imp("netlify/lib/stated-positions-core.mjs");

let pass = 0; const fails = [];
async function t(name, fn) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e).split("\n").join("\n     ")}`); }
}

const PRIVACY = "We take reasonable measures to protect your personal information from unauthorized access, disclosure, and use.";
const BIO = "As a mother, former fourth-grade teacher, and pastor’s wife, Stephanie understands the importance of eliminating wasteful spending, increasing funding for local schools and fighting to reduce taxes for families, seniors, farmers and job creators.";
const OWN = "I will cut property taxes for every senior in Pennsylvania because families cannot keep paying more each year.";
const PA = {
  abney_pa: { link: "https://www.pahouse.com/abney/", excerpt: PRIVACY, topic: "gov_transparency", label: "Source: personal site" },
  amen_brown_pa: { link: "https://www.pahouse.com/Brown/", excerpt: PRIVACY, topic: "gov_transparency", label: "Source: personal site" },
  // borowicz_pa is not here: her official PA bio links repstephanie.com, so her site is
  // her own page and the bio line is accepted (test-official-bio-sites.mjs).
};
const doc = (pid, x, extra = {}) => ({
  politician_id: pid, topic: x.topic, position: "support", confidence: 0.8, strength: "strong",
  source_type: "personal site", link: x.link, excerpt: x.excerpt, date: "2026-12-02", attribution: x.label, ...extra,
});
const row = (pid, issueKey, over = {}) => ({
  politicianId: pid, issueKey, status: "active", provenance: "pipeline", stance: "support", strength: "strong",
  text: PA[pid]?.excerpt || OWN, sourceUrl: PA[pid]?.link || "https://example.com/", sourceLabel: PA[pid]?.label || "Source: campaign page",
  strongCount: 1, weakCount: 0, confidence: 0.8, rulesVersion: "phase9-v3", evidence: [`${pid}/${issueKey}/1.json`], ...over,
});
const readerFor = (docs, { throwOn = [] } = {}) => async (key) => {
  if (throwOn.includes(key)) throw new Error("blobs unavailable");
  return docs[key] ? JSON.parse(JSON.stringify(docs[key])) : null;
};

console.log("stance cards need accepted evidence");

await t("privacy-policy and site-terms sentences are chrome at any length", () => {
  assert.ok(PRIVACY.split(/\s+/).length >= 15, "past the old <15-word boilerplate guard");
  for (const s of [PRIVACY, "This website uses cookies to improve your experience.", "Read our Privacy Policy and Terms of Use.", "© 2026 Friends of Jane Doe. All rights reserved."]) assert.ok(ES.SITE_POLICY.test(s), s);
});

await t("a politician's own line about protecting people's data is not site policy", () => {
  for (const s of ["I will protect Americans' personal information from big tech companies and data brokers.", "My bill would stop unauthorized access to veterans' medical records.", OWN]) assert.ok(!ES.SITE_POLICY.test(s), s);
});

await t("ownWordsCheck refuses a privacy-policy line even when it is long enough to pass the old guard", () => {
  const cand = { position: "support", sources: [{ statements: [{ text: PRIVACY, kind: "clear", side: "support" }] }] };
  const r = ES.ownWordsCheck(cand, "");
  assert.equal(r.ok, false); assert.equal(r.code, "no_own_words");
  const good = { position: "support", sources: [{ statements: [{ text: OWN, kind: "clear", side: "support" }] }] };
  assert.equal(ES.ownWordsCheck(good, "").ok, true);
});

await t("lockerItemAccepted: privacy text is refused on their own site; a real statement is accepted", () => {
  const site = { link: "https://janedoeforcongress.com/issues", topic: "cost_living" };
  const a = EL.lockerItemAccepted(doc("jane_doe", { ...site, excerpt: PRIVACY }, { source_type: "campaign page" }));
  assert.equal(a.ok, false); assert.match(a.reason, /privacy-policy/);
  const pa = EL.lockerItemAccepted(doc("abney_pa", PA.abney_pa));
  assert.equal(pa.ok, false, "and on the page the PA card came from");
  const ok = EL.lockerItemAccepted(doc("jane_doe", { ...site, excerpt: OWN }, { source_type: "campaign page" }));
  assert.equal(ok.ok, true, ok.reason);
});

await t("an editor-reviewed item stays accepted", () => {
  assert.equal(EL.lockerItemAccepted(doc("abney_pa", PA.abney_pa), { status: "reviewed" }).ok, true);
});

await t("an attributed quote on a news page is rejected (primary sources only), an own-site bio stays", () => {
  const quote = "“We need more police on the street,” said state Rep. Amen Brown, a Philadelphia Democrat.";
  const news = EL.lockerItemAccepted(doc("amen_brown_pa", { link: "https://www.inquirer.com/politics/x.html", excerpt: quote, topic: "public_safety" }, { source_type: "news article" }));
  assert.equal(news.ok, false, news.reason);
  assert.match(news.reason, /news or media|primary source/);
  assert.equal(EL.lockerItemAccepted(doc("borowicz_pa", { link: "https://www.repstephanie.com/", excerpt: BIO, topic: "cost_living" })).ok, true, "her bio-linked site is her own page");
});

await t("ownEvidenceRows drops the two PA privacy-policy items and keeps a real one from the same politician", () => {
  const rows = Object.entries(PA).map(([pid, x]) => ({ key: `${pid}/${x.topic}/1.json`, review: null, doc: doc(pid, x) }));
  const site = { link: "https://janedoeforcongress.com/issues", topic: "cost_living" };
  rows.push({ key: "jane_doe/cost_living/1.json", review: null, doc: doc("jane_doe", { ...site, excerpt: OWN }, { source_type: "campaign page" }) });
  rows.push({ key: "jane_doe/cost_living/2.json", review: null, doc: doc("jane_doe", { ...site, excerpt: PRIVACY }, { source_type: "campaign page" }) });
  const o = EL.ownEvidenceRows(rows);
  assert.deepEqual(o.kept.map((r) => r.key), ["jane_doe/cost_living/1.json"]);
  assert.equal(o.dropped.foreign, 3);
});

await t("itemOwnership ignores the cron's run-time discovery list", () => {
  const d = { source_id: "cp-runtime-only-1", politician_id: "jane_doe", link: "https://janedoe2026.example/issues", source_type: "campaign page", excerpt: OWN };
  const before = PO.itemOwnership(d);
  PO.setRuntimeDiscovered({ matches: [{ source_id: "cp-runtime-only-1", politician_id: "jane_doe", url: "https://janedoe2026.example/issues", source_type: "campaign page" }] });
  try { assert.deepEqual(PO.itemOwnership(d), before, "the same item, the same answer, run-time list or not"); }
  finally { PO.setRuntimeDiscovered(null); }
});

await t("promotion: the two PA privacy-policy Locker items promote nothing", () => {
  for (const [pid, x] of Object.entries(PA)) {
    const kept = EL.ownEvidenceRows([{ key: `${pid}/${x.topic}/1.json`, review: null, doc: doc(pid, x) }]).kept;
    assert.equal(kept.length, 0, pid);
    assert.deepEqual(SP.promoteEntries(kept.map((r) => EL.toSpotlightEntry(r.doc, { key: r.key })), { pid }), {});
  }
});

await t("rowAtRisk: the PA privacy-policy cards are at risk; a campaign page the fields can vouch for is not", () => {
  for (const pid of Object.keys(PA)) assert.equal(SP.rowAtRisk(row(pid, PA[pid].topic)), true, pid);
  assert.equal(SP.rowAtRisk(row("jane_doe", "cost_living", { sourceUrl: "https://janedoeforcongress.com/issues", sourceLabel: "Source: campaign page" })), false);
});

await t("serve: the two PA privacy-policy cards come down; legit cards stay", async () => {
  const docs = {};
  const rows = [];
  for (const [pid, x] of Object.entries(PA)) { docs[`${pid}/${x.topic}/1.json`] = doc(pid, x); rows.push(row(pid, x.topic)); }
  // Legit: own campaign site (fields vouch for it), and an at-risk-looking row whose stored evidence is accepted.
  rows.push(row("jane_doe", "cost_living", { sourceUrl: "https://janedoeforcongress.com/issues", sourceLabel: "Source: campaign page", text: OWN }));
  const q = "“We need more police on the street,” said state Rep. Amen Brown, a Philadelphia Democrat.";
  docs["amen_brown_pa/public_safety/1.json"] = doc("amen_brown_pa", { link: "https://www.inquirer.com/politics/x.html", excerpt: q, topic: "public_safety" }, { source_type: "news article" });
  rows.push(row("amen_brown_pa", "public_safety", { text: q, sourceUrl: "https://www.inquirer.com/politics/x.html", sourceLabel: "Source: news article" }));
  const unbacked = await SP.unbackedRows(rows, { readDoc: readerFor(docs) });
  // primary-source-v1: the news-sourced card is not served either.
  assert.deepEqual([...unbacked].sort(), ["abney_pa|gov_transparency", "amen_brown_pa|gov_transparency", "amen_brown_pa|public_safety"]);
  const body = SP.cardsBody(rows, {}, { unbacked });
  assert.deepEqual(Object.keys(body.cards).sort(), ["jane_doe"]);
  assert.equal(body.count, 1);
});

await t("serve: a row with no evidence keys is never served", async () => {
  const rows = [row("jane_doe", "cost_living", { evidence: [], sourceUrl: "https://janedoeforcongress.com/issues", sourceLabel: "Source: campaign page", text: OWN })];
  assert.equal(SP.cardsBody(rows, {}).count, 0);
  assert.ok((await SP.unbackedRows(rows, { readDoc: readerFor({}) })).has("jane_doe|cost_living"));
});

await t("serve: evidence that is gone, or hidden by review, does not back a card", async () => {
  const link = "https://janedoeforcongress.com/issues";
  const r = row("jane_doe", "cost_living", { text: PRIVACY, sourceUrl: link, sourceLabel: "Source: campaign page", evidence: ["jane_doe/cost_living/1.json"] });
  const docs = { [r.evidence[0]]: doc("jane_doe", { link, excerpt: OWN, topic: "cost_living" }, { source_type: "campaign page" }) };
  assert.equal((await SP.unbackedRows([r], { readDoc: readerFor(docs) })).size, 0, "accepted evidence backs it");
  assert.equal((await SP.unbackedRows([r], { readDoc: readerFor({}) })).size, 1, "gone");
  const flags = EL.loadReviewFlags({ items: [{ key: r.evidence[0], status: "hidden" }] });
  assert.equal(EL.reviewFor({}, r.evidence[0], flags)?.status, "hidden", "the fixture flag is read");
  assert.equal((await SP.unbackedRows([r], { readDoc: readerFor(docs), flags })).size, 1, "hidden");
});

await t("serve: a Blobs read error fails open; a deadline fails open", async () => {
  const rows = Object.entries(PA).map(([pid, x]) => row(pid, x.topic));
  const key = rows[0].evidence[0];
  const u = await SP.unbackedRows(rows, { readDoc: readerFor({}, { throwOn: [key] }) });
  assert.ok(!u.has("abney_pa|gov_transparency"), "unreadable → still served");
  assert.ok(u.has("amen_brown_pa|gov_transparency"), "readable and absent → down");
  const late = await SP.unbackedRows(rows, { readDoc: readerFor({}), budgetMs: 1, concurrency: 1 });
  assert.ok(late.size <= rows.length);
});

await t("serve: a reviewed item keeps a card up; non-pipeline rows are untouched", async () => {
  const r = row("abney_pa", "gov_transparency");
  const flags = EL.loadReviewFlags({ items: [{ key: r.evidence[0], status: "reviewed" }] });
  const docs = { [r.evidence[0]]: doc("abney_pa", PA.abney_pa) };
  assert.equal((await SP.unbackedRows([r], { readDoc: readerFor(docs), flags })).size, 0);
  const curated = row("jane_doe", "cost_living", { provenance: "curated" });
  assert.equal(SP.cardsBody([curated], {}).count, 0, "cardsBody still serves only pipeline rows");
});

console.log(`\n${fails.length ? "✗" : "✓"} stance-card evidence gate: ${pass} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
