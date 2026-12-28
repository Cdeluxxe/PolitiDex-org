#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-official-bio-sites.mjs — official_bio_site (page-ownership.mjs)
//
// A site their official legislature member page links as their web page is
// their own page, even when its address does not name them (repstephanie.com).
// Proves: the shipped map (db/official-bio-sites.json) and its generator's
// link reader; the ownership rule; Borowicz accepted; what a page SAYS still has
// to pass (privacy-policy text, a third party's statement, other people's
// sites); the stated-positions gate keeps Borowicz up and still takes the
// privacy-policy cards down; scoring and ground truth untouched.
//
//   node scripts/test-official-bio-sites.mjs
// ═══════════════════════════════════════════════════════════════════════════
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const PO = await imp("netlify/lib/page-ownership.mjs");
const EL = await imp("netlify/lib/evidence-locker-core.mjs");
const SP = await imp("netlify/lib/stated-positions-core.mjs");
const S = await imp("netlify/lib/stance-score-core.mjs");
const GEN = await imp("scripts/gen-official-bio-sites.mjs");
const MAP = JSON.parse(readFileSync(path.join(root, "db/official-bio-sites.json"), "utf8"));

let pass = 0; const fails = [];
async function t(name, fn) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e).split("\n").join("\n     ")}`); }
}
const own = (link, pid, sourceType = "personal site", opts = {}) => PO.pageOwnership({ link, politicianId: pid, sourceType, quotes: [] }, opts);
const PRIVACY = "We take reasonable measures to protect your personal information from unauthorized access, disclosure, and use.";
const BORO = "As a mother, former fourth-grade teacher, and pastor’s wife, Stephanie understands the importance of eliminating wasteful spending, increasing funding for local schools and fighting to reduce taxes for families, seniors, farmers and job creators.";
const FLIPPO = "Washington, D.C. – Club for Growth President David McIntosh issued the following statement after the Senate passed the GENIUS Act, a common-sense regulatory framework for stablecoins.";
const doc = (pid, link, excerpt, extra = {}) => ({ politician_id: pid, topic: "cost_living", position: "support", confidence: 0.8, strength: "strong", source_type: "personal site", link, excerpt, date: "2026-12-02", ...extra });

console.log("official bio sites: a site their legislature bio links is theirs");

await t("the shipped map: versioned, one host per site, no host shared by two politicians, official bio pages only", () => {
  assert.equal(MAP.version, "official-bio-sites-2026-12-v2");
  const owners = new Map();
  let sites = 0;
  for (const [pid, p] of Object.entries(MAP.politicians)) {
    assert.ok(p.bio && /^https?:\/\//.test(p.bio), `${pid} has its bio address`);
    for (const s of p.sites) { sites++; assert.ok(s.host && s.url, pid); (owners.get(s.host) || owners.set(s.host, new Set()).get(s.host)).add(pid); }
  }
  assert.equal(MAP.summary.sites, sites);
  assert.equal(MAP.summary.politicians_with_site, Object.keys(MAP.politicians).length);
  for (const [h, set] of owners) assert.equal(set.size, 1, `${h} is linked by one member only`);
  assert.ok(Object.keys(MAP.politicians).length >= 100, "covers the legislatures that publish a webpage link");
  for (const p of Object.values(MAP.politicians)) assert.ok(!/\.(gov|mil)(\/|$)/i.test(new URL(p.bio).hostname) || /legis|leg\.|assembly|house|senate|ilga|palegis|capitol|gov$/i.test(new URL(p.bio).hostname), p.bio);
});

await t("Borowicz: repstephanie.com is in the map, from the official PA bio", () => {
  const b = MAP.politicians.borowicz_pa;
  assert.ok(b, "borowicz_pa is in the map");
  assert.equal(b.sites[0].host, "repstephanie.com");
  assert.match(b.bio, /legis\.state\.pa\.us|palegis\.us/);
});

await t("generator link reader: the PA 'Webpage' button, a 'Website:' label, and what it must skip", () => {
  const html = `
    <a class="btn" aria-label="Webpage - opens in a new tab" href="http://RepStephanie.com" target="_blank"><i></i></a>
    <a aria-label="Facebook - opens in a new tab" href="https://www.facebook.com/RepBorowicz">f</a>
    <a href="https://www.youtube.com/channel/abc" title="YouTube website">yt</a>
    <p>Website: <a href="https://www.janedoeforsenate.com/">janedoeforsenate.com</a></p>
    <a aria-label="Webpage" href="https://www.palegis.us/house/members/bio/1/x">same site</a>
    <a aria-label="Website" href="https://www.house.gov/">gov</a>
    <a aria-label="Website" href="https://en.wikipedia.org/wiki/Jane_Doe">wiki</a>
    <a href="https://www.pacapitol.com/">PA Capitol</a>`;
  const got = GEN.webpageLinks(html, "https://www.palegis.us/house/members/bio/1838/rep-borowicz").map((x) => GEN.hostOf(x.url));
  assert.deepEqual(got.sort(), ["janedoeforsenate.com", "repstephanie.com"]);
});

await t("Aguiar-Curry: both the linked short host and the host it redirects to are hers, and nobody else's", () => {
  const a = MAP.politicians.aguiar_curry_ca;
  assert.ok(a, "aguiar_curry_ca is in the map");
  assert.equal(a.sites[0].host, "a04.asmdc.org");
  assert.equal(a.sites[0].final_host, "aguiar-curry.asmdc.org");
  const short = own("https://a04.asmdc.org/", "aguiar_curry_ca");
  assert.equal(short.own, true, short.reason);
  assert.equal(short.kind, "official_bio_site", "the short host does not name her, so the bio-link rule has to accept it");
  // primary-source-v1: the bare /press-releases listing is a generic index and is
  // no longer a stance source, so the host check uses one specific release.
  const live = own("https://aguiar-curry.asmdc.org/press-releases/aguiar-curry-statement", "aguiar_curry_ca");
  assert.equal(live.own, true, live.reason);
  // The live host often already passes as a campaign_site (it names her); either kind is theirs.
  assert.ok(live.kind === "official_bio_site" || live.kind === "campaign_site", live.kind);
  assert.equal(own("https://aguiar-curry.asmdc.org/", "ahrens_ca").own, false, "not Ahrens's site");
  assert.equal(own("https://aguiar-curry.asmdc.org/", "borowicz_pa").own, false, "not Borowicz's site");
  assert.equal(own("https://ahrens.asmdc.org/", "aguiar_curry_ca").own, false, "Ahrens's live host is not hers");
});

await t("generator: a redirect to a different unique host is kept; a redirect up to a broader root is dropped", () => {
  assert.deepEqual(GEN.siteHosts({ host: "a04.asmdc.org", final_host: "aguiar-curry.asmdc.org" }).sort(), ["a04.asmdc.org", "aguiar-curry.asmdc.org"]);
  assert.equal(GEN.isBroaderHost("asmdc.org", "a04.asmdc.org"), true);
  assert.equal(GEN.isBroaderHost("aguiar-curry.asmdc.org", "a04.asmdc.org"), false);
  assert.equal(GEN.isWrapperHost("protect-us.mimecast.com"), true);
  assert.equal(GEN.isWrapperHost("senatorpittman.com"), false);
});

await t("rule: Borowicz's site is her own page; kind official_bio_site, with the bio it came from", () => {
  const o = own("https://www.repstephanie.com/", "borowicz_pa");
  assert.equal(o.own, true, o.reason);
  assert.equal(o.kind, "official_bio_site");
  assert.match(o.reason, /official legislature bio/);
  assert.equal(own("https://www.repstephanie.com/about", "borowicz_pa").own, true, "any page on the site");
  assert.equal(own("https://news.repstephanie.com/x", "borowicz_pa").own, true, "a subdomain of it");
});

await t("rule: only for that politician, only on that host", () => {
  assert.equal(own("https://www.repstephanie.com/", "abney_pa").own, false, "another politician");
  assert.equal(own("https://www.repstephanie.com.evil.example/", "borowicz_pa").own, false, "a look-alike host");
  assert.equal(own("https://www.example.org/", "borowicz_pa").own, false, "another host");
});

await t("rule: a tier-3 page, the Clerk and attributed-only pages are not turned into own pages", () => {
  const fake = { politicians: { borowicz_pa: { bio: "https://www.palegis.us/x", sites: [{ host: "en.wikipedia.org", url: "https://en.wikipedia.org/" }, { host: "clerk.house.gov", url: "https://clerk.house.gov/" }] } } };
  assert.equal(own("https://en.wikipedia.org/wiki/Stephanie_Borowicz", "borowicz_pa", "", { bioSites: fake }).own, false);
  assert.equal(own("https://clerk.house.gov/members", "borowicz_pa", "", { bioSites: fake }).own, false);
});

await t("rule: a politician with no bio link is judged exactly as before", () => {
  const without = { bioSites: { politicians: {} } };
  for (const [l, pid] of [["https://janedoeforcongress.com/issues", "jane_doe"], ["https://www.repstephanie.com/", "borowicz_pa"], ["https://www.pahouse.com/abney/", "abney_pa"]]) {
    const b = own(l, pid, "personal site", without), a = own(l, pid, "personal site");
    if (l.includes("repstephanie")) { assert.equal(b.own, false); assert.equal(a.own, true); }
    else assert.deepEqual(a, b, l);
  }
});

await t("evidence: Borowicz's bio line on her site is accepted (third-person text on an own page counts)", () => {
  const r = EL.lockerItemAccepted(doc("borowicz_pa", "https://www.repstephanie.com/", BORO));
  assert.equal(r.ok, true, r.reason);
});

await t("evidence: privacy-policy text stays refused, even on a bio-linked site", () => {
  const fake = { politicians: { abney_pa: { bio: "https://www.palegis.us/x", sites: [{ host: "pahouse.com", url: "https://www.pahouse.com/" }] } } };
  assert.equal(own("https://www.pahouse.com/abney/", "abney_pa", "personal site", { bioSites: fake }).own, true, "the page is theirs in this fixture");
  assert.equal(EL.lockerItemAccepted(doc("abney_pa", "https://www.pahouse.com/abney/", PRIVACY)).ok, false, "text refused");
  assert.equal(EL.lockerItemAccepted(doc("amen_brown_pa", "https://www.pahouse.com/Brown/", PRIVACY)).ok, false);
  assert.equal(EL.lockerItemAccepted(doc("borowicz_pa", "https://www.repstephanie.com/privacy", PRIVACY)).ok, false, "privacy text on her own bio site");
  assert.equal(MAP.shared_hosts_dropped.includes("pahouse.com"), true, "the shared House caucus host is not in the map");
});

await t("evidence: the Club for Growth statement about David Flippo stays refused", () => {
  const r = EL.lockerItemAccepted(doc("david_flippo", "https://www.clubforgrowth.org/cfg-president-mcintosh-statement-on-genius-act-senate-vote/", FLIPPO, { source_type: "campaign page" }));
  assert.equal(r.ok, false, r.reason);
  assert.equal(MAP.politicians.david_flippo, undefined);
});

await t("write path: isOwnPage accepts a bio-linked site; no one else's", () => {
  const cand = (pid) => ({ politician_id: pid, sources: [{ link: "https://www.repstephanie.com/", type: "personal site" }] });
  const raw = { url: "https://www.repstephanie.com/", source_type: "personal site" };
  assert.equal(EL.isOwnPage(cand("borowicz_pa"), raw), true);
  assert.equal(EL.isOwnPage(cand("abney_pa"), raw), false);
});

await t("ownEvidenceRows keeps Borowicz's item and still drops the PA privacy items", () => {
  const rows = [
    { key: "borowicz_pa/cost_living/1.json", review: null, doc: doc("borowicz_pa", "https://www.repstephanie.com/", BORO) },
    { key: "abney_pa/gov_transparency/1.json", review: null, doc: doc("abney_pa", "https://www.pahouse.com/abney/", PRIVACY, { topic: "gov_transparency" }) },
    { key: "amen_brown_pa/gov_transparency/1.json", review: null, doc: doc("amen_brown_pa", "https://www.pahouse.com/Brown/", PRIVACY, { topic: "gov_transparency" }) },
  ];
  const o = EL.ownEvidenceRows(rows);
  assert.deepEqual(o.kept.map((r) => r.key), ["borowicz_pa/cost_living/1.json"]);
  assert.equal(o.dropped.foreign, 2);
});

await t("serve gate: the Borowicz card stays up; the privacy-policy cards come down", async () => {
  const mk = (pid, issueKey, url, text) => ({ politicianId: pid, issueKey, status: "active", provenance: "pipeline", stance: "support", strength: "strong", text, sourceUrl: url, sourceLabel: "Source: personal site", strongCount: 1, weakCount: 0, confidence: 0.8, rulesVersion: "phase9-v3", evidence: [`${pid}/${issueKey}/1.json`] });
  const rows = [mk("borowicz_pa", "cost_living", "https://www.repstephanie.com/", BORO), mk("abney_pa", "gov_transparency", "https://www.pahouse.com/abney/", PRIVACY), mk("amen_brown_pa", "gov_transparency", "https://www.pahouse.com/Brown/", PRIVACY)];
  const docs = Object.fromEntries(rows.map((r) => [r.evidence[0], doc(r.politicianId, r.sourceUrl, r.text, { topic: r.issueKey })]));
  assert.equal(SP.rowAtRisk(rows[0]), false, "the card's own fields now vouch for the bio-linked site: no Locker read needed");
  const unbacked = await SP.unbackedRows(rows, { readDoc: async (k) => JSON.parse(JSON.stringify(docs[k] || null)) });
  assert.deepEqual([...unbacked].sort(), ["abney_pa|gov_transparency", "amen_brown_pa|gov_transparency"]);
  assert.deepEqual(Object.keys(SP.cardsBody(rows, {}, { unbacked }).cards), ["borowicz_pa"]);
});

await t("not covered, on purpose: Arellano's Illinois bio does not link senatorli.com, so it is still judged as before", () => {
  assert.equal(MAP.politicians.arellano_il, undefined);
  assert.equal(own("https://www.senatorli.com/", "arellano_il").own, false);
});

await t("scoring rules and ground truth are untouched", () => {
  assert.equal(S.RULES_VERSION, "phase9-v3");
  assert.equal(PO.ATTRIBUTION_VERSION, "locker-attrib-v1");
});

console.log(`\n${fails.length ? "✗" : "✓"} official bio sites: ${pass} passed, ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
