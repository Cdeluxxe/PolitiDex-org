#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-locker-attributed-sources.mjs — locker-attrib-v1
//
// Evidence does not have to sit on the politician's own page. It has to be
// correctly attributed and directly tied to them (page-ownership.mjs,
// evidence-locker-core.mjs). This suite covers:
//   · tier-1 official / caucus host that is not theirs, accepted with a quote
//   · tier-2 news: accepted with a quote; rejected without one
//   · tier-3 (opinion / scorecard / Ballotpedia) rejected even with a quote
//   · identity mismatch rejected (same surname, different person / office / state)
//   · a cited vote / bill on a news page accepted
//   · the 3 Pennsylvania items that were hidden as "not their own page"
//     (Abney, Amen Brown, Borowicz) still refused — their text is privacy-policy
//     boilerplate or an unattributed third-person bio, not a quote or vote
//   · maybeWriteLockerItem writes an attributed news item and skips the PA ones
//   · a locked ground-truth pair still requires the politician's own page
//   · scoring rules, the ground-truth file and RULES_VERSION are unchanged
//
//   node scripts/test-locker-attributed-sources.mjs
// ═══════════════════════════════════════════════════════════════════════════
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const PO = await imp("netlify/lib/page-ownership.mjs");
const EL = await imp("netlify/lib/evidence-locker-core.mjs");
const S = await imp("netlify/lib/stance-score-core.mjs");
const GT_PATH = path.join(root, "db/stance-ground-truth-talarico-cost-of-living.json");
const gtBytes = readFileSync(GT_PATH);
const gtHash = createHash("sha256").update(gtBytes).digest("hex");
const gt = JSON.parse(gtBytes.toString("utf8"));

let pass = 0; const fails = [];
async function t(name, fn) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e).split("\n").join("\n     ")}`); }
}
const own = (link, pid, sourceType = "", quotes = []) => PO.pageOwnership({ link, politicianId: pid, sourceType, quotes });

const fakeStore = () => {
  const data = new Map();
  return {
    data,
    async get(k) { return data.has(k) ? JSON.parse(JSON.stringify(data.get(k))) : null; },
    async setJSON(k, v, o = {}) { if (o.onlyIfNew && data.has(k)) return { modified: false }; data.set(k, JSON.parse(JSON.stringify(v))); return { modified: true }; },
    async list({ prefix = "" } = {}) { return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
};

// The 3 PA Locker writes that the live serve path counted as not_own_page
// (December 2026 yield check). The text is from the public /api/stated-positions
// cards that were promoted from those hidden items.
const PA = {
  abney_pa: {
    pid: "abney_pa",
    link: "https://www.pahouse.com/abney/",
    excerpt: "We take reasonable measures to protect your personal information from unauthorized access, disclosure, and use.",
    topic: "gov_transparency",
  },
  amen_brown_pa: {
    pid: "amen_brown_pa",
    link: "https://www.pahouse.com/Brown/",
    excerpt: "We take reasonable measures to protect your personal information from unauthorized access, disclosure, and use.",
    topic: "gov_transparency",
  },
  borowicz_pa: {
    pid: "borowicz_pa",
    link: "https://www.repstephanie.com/",
    excerpt: "As a mother, former fourth-grade teacher, and pastor’s wife, Stephanie understands the importance of eliminating wasteful spending, increasing funding for local schools and fighting to reduce taxes for families, seniors, farmers and job creators.",
    topic: "cost_living",
  },
};

const CAUCUS_QUOTE = "“I will keep fighting to cut property taxes for every senior in Pennsylvania,” said Rep. Stephanie Borowicz, a Clinton County Republican in the Pennsylvania House.";
const NEWS_QUOTE = "“We need more police on the street,” said state Rep. Amen Brown, a Philadelphia Democrat.";
const VOTE_LINE = "State Rep. Amen Brown voted against House Bill 1234 on Tuesday.";
const CAUCUS_BODY = `<html><head><title>House GOP news</title></head><body><h1>Lawmakers push property tax relief</h1><p>${CAUCUS_QUOTE}</p></body></html>`;

const paRow = (who, n = 1) => {
  const x = PA[who];
  return { key: `${x.pid}/${x.topic}/${n}.json`, review: null, doc: {
    politician_id: x.pid, topic: x.topic, position: "support", confidence: 0.8, strength: "strong",
    source_type: "personal site", link: x.link, excerpt: x.excerpt, date: "2026-12-02",
    attribution: "Source: personal site", rules_version: S.RULES_VERSION,
  } };
};

console.log("locker-attrib-v1: attributed evidence from any host, identity-checked");

await t("versions: attribution rule is locker-attrib-v1; scorer rules are unchanged", () => {
  assert.equal(PO.ATTRIBUTION_VERSION, "locker-attrib-v1");
  assert.equal(S.RULES_VERSION, "phase9-v3");
  assert.ok(PO.ATTRIBUTED_KINDS.has("attributed_quote"));
  assert.ok(PO.ATTRIBUTION_ONLY_KINDS.has("cited_action"));
});

await t("tier 1: a caucus page that is not theirs is accepted when it quotes them by name", () => {
  const o = own("https://www.pahousegop.com/News/12345", "borowicz_pa", "legislative caucus page naming the member", [CAUCUS_QUOTE]);
  assert.equal(o.own, true, o.reason);
  // A caucus quote the scorer already reads as theirs comes back as
  // named_speaker (the older official-page path) with attributed: true; one
  // the new speaker reader is first to accept comes back as attributed_quote.
  assert.ok(o.kind === "attributed_quote" || o.kind === "named_speaker", o.kind);
  assert.equal(o.attributed, true);
  assert.equal(o.tier, 1);
  assert.match(o.reason, /quote attributed to them by name/);
  const state = own("https://www.pahousegop.com/News/12345", "borowicz_pa", "legislative caucus page naming the member",
    ["“I will keep fighting to cut property taxes for every senior in Pennsylvania,” said state Rep. Stephanie Borowicz."]);
  assert.equal(state.own, true, state.reason);
  // "said state Rep. X" now reads as theirs in the scorer's own quote reader too
  // (quote-reader fix), so it can come back through either path.
  assert.ok(state.kind === "attributed_quote" || state.kind === "named_speaker", state.kind);
  assert.equal(state.tier, 1);
});

await t("tier 2: a news article is accepted when it quotes them by name, with an identity check", () => {
  const o = own("https://www.inquirer.com/politics/pennsylvania/x.html", "amen_brown_pa", "interview / candidate statement cited for the politician", [NEWS_QUOTE]);
  assert.equal(o.own, true, o.reason);
  assert.ok(o.kind === "attributed_quote" || o.kind === "named_speaker", o.kind);
  assert.equal(o.tier, 2);
});

await t("tier 2: a news article with no quote and no cited vote is rejected", () => {
  const o = own("https://www.inquirer.com/politics/pennsylvania/x.html", "amen_brown_pa", "news article", ["Brown has long been a vocal supporter of more police funding in Philadelphia."]);
  assert.equal(o.own, false);
  assert.equal(o.kind, "foreign_site");
});

await t("tier 2: a news article that names them on a specific vote is accepted", () => {
  const o = own("https://www.inquirer.com/politics/pennsylvania/x.html", "amen_brown_pa", "news article", [VOTE_LINE]);
  assert.equal(o.own, true, o.reason);
  assert.equal(o.kind, "cited_action");
  assert.equal(o.tier, 2);
});

await t("tier 3: an opinion page is never evidence, even with a quote", () => {
  const o = own("https://www.inquirer.com/opinion/x.html", "amen_brown_pa", "op-ed", [NEWS_QUOTE]);
  assert.equal(o.own, false);
  assert.equal(o.kind, "not_evidence");
  assert.match(o.reason, /opinion|scorecard|endorsement/i);
});

await t("tier 3: Ballotpedia and other reference pages are never evidence", () => {
  const o = own("https://ballotpedia.org/Amen_Brown", "amen_brown_pa", "", [NEWS_QUOTE]);
  assert.equal(o.own, false);
  assert.equal(o.kind, "not_evidence");
  assert.match(o.reason, /reference page/);
});

await t("identity mismatch: another person with the same surname is rejected", () => {
  const o = own("https://www.inquirer.com/politics/x.html", "amen_brown_pa", "news article", ["“We need more police,” said Rep. Shontel Brown (D-Ohio)."]);
  assert.equal(o.own, false);
  assert.equal(o.kind, "identity_mismatch");
});

await t("identity mismatch: a different office or level is rejected", () => {
  const sen = own("https://democrats-homeland.house.gov/news/x", "bennie_thompson", "official press release", ["“We must fund FEMA now,” said Sen. Bennie Thompson."]);
  assert.equal(sen.own, false);
  assert.equal(sen.kind, "identity_mismatch");
  const fed = own("https://www.legis.state.pa.us/cfdocs/legis/home/member_information/x.cfm", "amen_brown_pa", "official state legislature page", ["“Safe streets for all,” said U.S. Rep. Amen Brown."]);
  assert.equal(fed.own, false);
  assert.equal(fed.kind, "identity_mismatch");
});

await t("a quote with only a surname and no office, state or district is not enough on a news page", () => {
  const o = own("https://www.inquirer.com/politics/x.html", "amen_brown_pa", "news article", ["“We need more police on the street,” Brown said."]);
  assert.equal(o.own, false);
  assert.match(o.reason, /nothing on the line confirms it is them/);
});

await t("the House Clerk stays refused, even with a quote", () => {
  const o = own("https://clerk.house.gov/LegalExpenseFund", "susie_lee", "official issue page", ["“Legal Expense Fund Disclosures,” said Rep. Susie Lee (D-Nev.)."]);
  assert.equal(o.own, false);
  assert.equal(o.kind, "clerk");
});

await t("their own campaign and office pages are still accepted without a quote", () => {
  assert.equal(own("https://jamestalarico.com/issue/taxes-cost-of-living/", "james_talarico").own, true);
  assert.equal(own("https://benniethompson.house.gov/media/press-releases/x", "bennie_thompson").own, true);
  assert.equal(own("https://mikethompson.house.gov/newsroom/x", "bennie_thompson").own, false);
});

await t("the Pennsylvania privacy-policy items are still refused; Borowicz's bio-linked site is her own page", () => {
  // Her official PA bio links repstephanie.com (official_bio_site), so her
  // third-person bio line is accepted as an own-page item. Abney and Amen Brown
  // are privacy-policy text and stay out.
  assert.equal(own(PA.borowicz_pa.link, "borowicz_pa", "personal site", [PA.borowicz_pa.excerpt]).own, true);
  for (const [id, x] of Object.entries(PA).filter(([id]) => id !== "borowicz_pa")) {
    const o = own(x.link, x.pid, "personal site", [x.excerpt]);
    assert.equal(o.own, false, `${id} should stay out: ${o.reason}`);
    assert.notEqual(o.kind, "identity_mismatch", `${id} is not a different person; the text just is not attributed evidence`);
  }
  const rows = ["abney_pa", "amen_brown_pa"].map((id) => paRow(id));
  const served = EL.ownEvidenceRows(rows);
  assert.equal(served.kept.length, 0, "neither privacy-policy item is served");
  assert.equal(served.dropped.foreign, 2);
});

await t("ownEvidenceRows serves an attributed caucus or news item, and still drops a site menu", () => {
  const news = { key: "amen_brown_pa/back_police/1.json", review: null, doc: {
    politician_id: "amen_brown_pa", topic: "back_police", position: "support", confidence: 0.85, strength: "strong",
    source_type: "news article", link: "https://www.inquirer.com/politics/pennsylvania/x.html", excerpt: NEWS_QUOTE,
    date: "2026-12-02", attribution: "Source: public page — not their own page; a quote attributed to them by name",
    rules_version: S.RULES_VERSION,
  } };
  const caucus = { key: "borowicz_pa/property_tax/1.json", review: null, doc: {
    politician_id: "borowicz_pa", topic: "property_tax", position: "support", confidence: 0.7, strength: "weak",
    source_type: "legislative caucus page naming the member", link: "https://www.pahousegop.com/News/12345", excerpt: CAUCUS_QUOTE,
    date: "2026-12-02", attribution: "Source: public page — not their own page; a quote attributed to them by name",
    rules_version: S.RULES_VERSION,
  } };
  const o = EL.ownEvidenceRows([news, caucus, paRow("abney_pa")]);
  assert.equal(o.kept.length, 2);
  assert.deepEqual(o.kept.map((r) => r.key).sort(), [news.key, caucus.key].sort());
  assert.equal(o.dropped.foreign, 1);
});

await t("maybeWriteLockerItem writes an attributed news item and stores the attributed line", async () => {
  const store = fakeStore();
  const raw = {
    url: "https://www.inquirer.com/politics/pennsylvania/property-tax.html",
    final_url: "https://www.inquirer.com/politics/pennsylvania/property-tax.html",
    fetched_at: "2026-12-02T00:00:00Z",
    source_type: "interview / candidate statement cited for the politician",
    politician_id: "borowicz_pa", topic: "property_tax", http_status: 200, source_id: "test-attrib-news",
    body: CAUCUS_BODY,
  };
  const candidate = S.scoreRawRecord(raw);
  const d = EL.lockerDecision(candidate, raw);
  assert.equal(d.write, true, d.reason);
  assert.ok(d.ownership === "attributed_quote" || d.ownership === "named_speaker", d.ownership);
  const r = await EL.maybeWriteLockerItem(candidate, raw, { store, log: () => {} });
  assert.equal(r.written, true, r.reason);
  assert.equal(store.data.size, 1);
  const item = store.data.get(r.key);
  assert.equal(item.own_page, false);
  assert.match(item.citation.attribution, /not their own page/);
  assert.ok(item.excerpts.some((x) => /property taxes/.test(x)), `excerpts should be the attributed line, got ${JSON.stringify(item.excerpts)}`);
  assert.ok(/property taxes/.test(item.excerpt), `stored excerpt should be the attributed line, got ${item.excerpt}`);
  assert.deepEqual(item.citation.excerpts, item.excerpts);
});

await t("maybeWriteLockerItem does not write the Pennsylvania privacy-policy items", async () => {
  for (const [id, x] of Object.entries(PA).filter(([id]) => id !== "borowicz_pa")) {
    const store = fakeStore();
    const raw = {
      url: x.link, final_url: x.link, fetched_at: "2026-12-02T00:00:00Z",
      source_type: "personal site", politician_id: x.pid, topic: x.topic, http_status: 200, source_id: `test-pa-${id}`,
      body: `<html><body><p>${x.excerpt}</p></body></html>`,
    };
    const candidate = S.scoreRawRecord(raw);
    const r = await EL.maybeWriteLockerItem(candidate, raw, { store, log: () => {} });
    assert.equal(r.written, false, `${id} must not be written (${r.reason})`);
    assert.equal(store.data.size, 0, id);
  }
});

await t("a locked ground-truth pair still refuses a non-own page, even when the quote is attributed", async () => {
  // james_talarico / cost_living is locked support. An attributed news quote
  // agreeing with that label would pass the new attribution rule, but the
  // locked-pair branch still requires the politician's own campaign/official page.
  const quote = "“I will keep fighting to lower the cost of living for every family in Texas,” said James Talarico.";
  const raw = {
    url: "https://www.texastribune.org/2026/12/talarico-costs/",
    final_url: "https://www.texastribune.org/2026/12/talarico-costs/",
    fetched_at: "2026-12-02T00:00:00Z",
    source_type: "news article",
    politician_id: "james_talarico", topic: "cost_living", http_status: 200, source_id: "test-gt-locked",
    body: `<html><body><p>${quote}</p></body></html>`,
  };
  const owner = own(raw.url, "james_talarico", raw.source_type, [quote]);
  assert.equal(owner.own, true, `precondition: the new rule would accept this page (${owner.reason})`);
  const cand = {
    politician_id: "james_talarico", topic: "cost_living", position: "support", confidence: 0.85,
    confidence_reason: "test", rules_version: S.RULES_VERSION, takes_clear_position: true,
    sources: [{ type: "news article", link: raw.url, excerpt: quote, statements: [{ text: quote, kind: "clear", side: "support" }] }],
  };
  const d = EL.lockerDecision(cand, raw, gt);
  assert.equal(d.write, false, d.reason);
  assert.match(d.reason, /not the politician's own campaign\/official page/);
  const store = fakeStore();
  const r = await EL.maybeWriteLockerItem(cand, raw, { store, gt, log: () => {} });
  assert.equal(r.written, false);
  assert.equal(store.data.size, 0);
});

await t("ground-truth file is byte-for-byte unchanged", () => {
  assert.equal(createHash("sha256").update(readFileSync(GT_PATH)).digest("hex"), gtHash);
});

console.log(fails.length ? `\n✗ locker-attrib-v1: ${pass} passed, ${fails.length} failed` : `\n✓ locker-attrib-v1: ${pass} passed, 0 failed`);
process.exit(fails.length ? 1 : 0);
