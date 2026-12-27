#!/usr/bin/env node
// test-primary-source-gate.mjs — primary-source-v1
// Stance sources must be primary and traceable to the politician. Covers:
//   · the attributed-quote exception for news sites is gone
//   · news / media, Wikipedia, Ballotpedia and voter-guide domains are rejected,
//     including archived copies (Wayback, archive.today)
//   · videos of the politician speaking (YouTube) stay allowed; C-SPAN keeps its
//     existing separate rule (C-SPAN is not a source)
//   · "in the news" reposts on official sites and letters to the editor are rejected
//   · missing source URLs are rejected
//   · bare homepages: a politician's own campaign / official homepage stays, a
//     bare homepage that is not theirs is rejected
//   · generic newsroom / press-release index pages are rejected; a specific
//     press release is kept
//   · a news domain labeled "campaign page" is rejected (label vs domain)
//   · serving: cardsBody does not serve a card whose displayed source is news
//
//   node scripts/test-primary-source-gate.mjs
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const G = await imp("netlify/lib/primary-source-gate.mjs");
const PO = await imp("netlify/lib/page-ownership.mjs");
const EL = await imp("netlify/lib/evidence-locker-core.mjs");
const SP = await imp("netlify/lib/stated-positions-core.mjs");

let pass = 0; const fails = [];
async function t(name, fn) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e).split("\n").join("\n     ")}`); }
}
const own = (link, pid, sourceType = "", quotes = []) => PO.pageOwnership({ link, politicianId: pid, sourceType, quotes });
const QUOTE = "“We need more police on the street,” said state Rep. Amen Brown, a Philadelphia Democrat.";

console.log("primary-source-v1: stance sources must be primary");

await t("version is primary-source-v1", () => {
  assert.equal(G.PRIMARY_SOURCE_VERSION, "primary-source-v1");
});

await t("the attributed-quote exception for news sites is removed", () => {
  for (const link of ["https://www.inquirer.com/politics/pennsylvania/x.html", "https://www.sltrib.com/news/politics/2026/x", "https://www.ksl.com/article/123/x"]) {
    const o = own(link, "amen_brown_pa", "interview", [QUOTE]);
    assert.equal(o.own, false, `${link}: ${o.reason}`);
    assert.equal(o.kind, "not_primary_source", link);
  }
  const vote = own("https://www.inquirer.com/politics/x.html", "amen_brown_pa", "news article", ["State Rep. Amen Brown (D-Philadelphia) voted for House Bill 1234."]);
  assert.equal(vote.own, false, vote.reason);
});

await t("tier-1 official pages that quote them (caucus / committee) are still accepted", () => {
  const o = own("https://democrats-homeland.house.gov/news/x", "bennie_thompson", "official press release", ["“We must fund FEMA now,” said Rep. Bennie Thompson (D-Miss.)."]);
  assert.equal(o.own, true, o.reason);
});

await t("news and media domains are rejected", () => {
  for (const h of ["sltrib.com", "deseret.com", "chicago.suntimes.com", "nytimes.com", "cnn.com", "foxnews.com", "breitbart.com", "apnews.com", "reuters.com", "politico.com", "npr.org", "ksl.com"]) {
    assert.equal(G.isNewsOrMediaHost(h), true, h);
    assert.ok(G.primarySourceRejection({ link: `https://www.${h}/politics/story-1` }), h);
  }
  assert.equal(G.isNewsOrMediaHost("massie.house.gov"), false, "official .gov news pages are not media outlets");
});

await t("Wikipedia, Ballotpedia and voter guides are rejected", () => {
  for (const link of ["https://en.wikipedia.org/wiki/Amen_Brown", "https://ballotpedia.org/Amen_Brown", "https://www.vote411.org/ballot", "https://ivoterguide.com/candidate/1", "https://justfacts.votesmart.org/candidate/1"]) {
    assert.ok(G.primarySourceRejection({ link }), link);
    const o = own(link, "amen_brown_pa", "", [QUOTE]);
    assert.equal(o.own, false, link);
    assert.equal(o.kind, "not_primary_source", link);
  }
});

await t("archived copies of news, Wikipedia and Ballotpedia are rejected; archived own pages stay", () => {
  const archived = [
    "https://web.archive.org/web/20240101000000/https://www.sltrib.com/news/x",
    "https://web.archive.org/web/20240101000000id_/https://en.wikipedia.org/wiki/Amen_Brown",
    "https://web.archive.org/web/2023/https://ballotpedia.org/Amen_Brown",
    "https://archive.ph/https://www.ksl.com/article/1",
  ];
  for (const link of archived) {
    const o = own(link, "amen_brown_pa", "", [QUOTE]);
    assert.equal(o.own, false, `${link}: ${o.reason}`);
    assert.equal(o.kind, "not_primary_source", link);
  }
  const ok = own("https://web.archive.org/web/20240101000000/https://jamestalarico.com/issues", "james_talarico", "campaign page");
  assert.equal(ok.own, true, ok.reason);
});

await t("videos of the politician speaking (YouTube) stay allowed", () => {
  assert.equal(G.primarySourceRejection({ link: "https://www.youtube.com/watch?v=abc123", sourceLabel: "Source: official YouTube channel" }), "");
  assert.equal(G.primarySourceRejection({ link: "https://youtu.be/abc123" }), "");
  const o = own("https://www.youtube.com/watch?v=abc123", "massie", "official YouTube channel");
  assert.equal(o.own, true, o.reason);
  assert.equal(EL.lockerItemAccepted({ politician_id: "massie", link: "https://www.youtube.com/watch?v=abc123", source_type: "official YouTube channel", excerpt: "I oppose warrantless surveillance." }).ok, true);
});

await t("C-SPAN keeps its existing rule (still not a source), unchanged by this gate", () => {
  assert.equal(G.primarySourceRejection({ link: "https://www.c-span.org/video/?123" }), "", "the primary-source gate itself does not reject C-SPAN");
  const o = own("https://www.c-span.org/video/?123", "massie", "official House proceedings video (C-SPAN)");
  assert.equal(o.own, false);
  assert.equal(o.kind, "cspan");
});

await t("their own social posts stay allowed", () => {
  for (const link of ["https://x.com/RepThomasMassie/status/1", "https://truthsocial.com/@realDonaldTrump/posts/1"]) {
    assert.equal(G.primarySourceRejection({ link }), "", link);
  }
});

await t("\"in the news\" reposts on official sites are rejected", () => {
  for (const link of [
    "https://www.risch.senate.gov/news/in-the-news/lowering-costs-for-idaho-families/",
    "https://khanna.house.gov/media/in-the-news/khanna-introduce-bill",
    "https://www.murphy.senate.gov/newsroom/in_the_news/x",
    "https://www.risch.senate.gov/newsroom/in-the-news/",
  ]) {
    const o = own(link, "risch", "official Senate page");
    assert.equal(o.own, false, `${link}: ${o.reason}`);
    assert.match(o.reason, /in the news/);
  }
  assert.match(G.primarySourceRejection({ link: "https://www.risch.senate.gov/news/press-releases/x", sourceType: "in the news" }), /in the news/);
});

await t("letters to the editor are rejected; a member's own newsletter is not", () => {
  const a = own("https://www.somecampaignsite.com/letters-to-the-editor/x", "amen_brown_pa", "campaign page");
  assert.equal(a.own, false);
  assert.match(a.reason, /letter to the editor/);
  assert.match(G.primarySourceRejection({ link: "https://amenbrown.example/news/x", title: "Letter to the Editor" }), /letter to the editor/);
  assert.equal(G.primarySourceRejection({ link: "https://boebert.house.gov/media/newsletters/caring-our-veterans-1", sourceType: "official House page" }), "");
});

await t("missing or unreadable source URLs are rejected", () => {
  for (const link of ["", "   ", undefined, "not a url", "ftp://example.com/x"]) {
    assert.equal(G.primarySourceRejection({ link }), "missing source URL", String(link));
  }
});

await t("a politician's own single-page campaign homepage stays; a bare homepage that is not theirs is rejected", () => {
  const mine = own("https://melissaforcongress.com/", "melissa_mcdonough", "campaign page");
  assert.equal(mine.own, true, mine.reason);
  assert.equal(EL.lockerItemAccepted({ politician_id: "melissa_mcdonough", link: "https://melissaforcongress.com/", excerpt: "Make tuition more affordable" }).ok, true, "own homepage with no source type");
  const gov = own("https://www.massie.house.gov/", "massie", "official House page");
  assert.equal(gov.own, true, gov.reason);
  assert.equal(G.primarySourceRejection({ link: "https://some-third-party.example/" }), "a bare homepage is not a specific primary-source page");
  assert.equal(G.primarySourceRejection({ link: "https://some-third-party.example/index.html" }), "a bare homepage is not a specific primary-source page");
  const foreign = own("https://some-third-party.example/", "massie", "");
  assert.equal(foreign.own, false);
});

await t("generic newsroom / press-release index pages are rejected; a specific release is kept", () => {
  for (const link of [
    "https://takano.house.gov/newsroom/press-releases",
    "https://governor.utah.gov/news/",
    "https://scalise.house.gov/media/press-releases",
    "https://www.gov.ca.gov/newsroom/",
    "https://james.house.gov/news/documentquery.aspx?DocumentTypeID=27",
  ]) {
    assert.match(G.primarySourceRejection({ link, sourceType: "official House page" }), /index/, link);
    assert.equal(own(link, "takano", "official House page").own, false, link);
  }
  for (const link of [
    "https://massie.house.gov/news/documentsingle.aspx?DocumentID=395821",
    "https://www.cruz.senate.gov/newsroom/press-releases/sen-cruz-leads-resolution",
    "https://jamestalarico.com/issues",
  ]) {
    assert.equal(G.primarySourceRejection({ link, sourceType: "official House page" }), "", link);
  }
  assert.equal(own("https://massie.house.gov/news/documentsingle.aspx?DocumentID=395821", "massie", "official House page").own, true);
});

await t("a news domain labeled campaign / official is rejected as a label mismatch", () => {
  const why = G.primarySourceRejection({ link: "https://chicago.suntimes.com/news/2026/10/08/trump-denies-disaster-relief", sourceLabel: "Source: campaign page" });
  assert.match(why, /does not match the news domain chicago\.suntimes\.com/);
  const o = own("https://chicago.suntimes.com/2021/12/1/22811986/x", "ed_hershey", "campaign page");
  assert.equal(o.own, false);
  assert.equal(o.kind, "not_primary_source");
  const reviewed = EL.lockerItemAccepted({ politician_id: "ed_hershey", link: "https://chicago.suntimes.com/news/x", source_type: "campaign page", excerpt: "x" }, { status: "reviewed" });
  assert.equal(reviewed.ok, false, "even an editor-reviewed news item is not primary");
});

await t("a non-government page labeled as a news article is rejected", () => {
  assert.match(G.primarySourceRejection({ link: "https://unknown-outlet.example/politics/story", sourceType: "news article" }), /labeled as news/);
});

await t("a release addressed as /press-releases?ID=<guid> is specific; a news. subdomain of their own site is theirs", () => {
  assert.equal(G.primarySourceRejection({ link: "https://fulcher.house.gov/press-releases?ID=A2A65AB5-6FE3-456C-8736-ECD36DDD1614", sourceType: "official House page" }), "");
  assert.equal(G.primarySourceRejection({ link: "https://www.klobuchar.senate.gov/public/index.cfm/news-releases?ID=909410C2-1ACE-43BD-B317-C653E9F11B4A", sourceType: "official Senate page" }), "");
  assert.match(G.primarySourceRejection({ link: "https://fulcher.house.gov/press-releases", sourceType: "official House page" }), /index/);
  assert.equal(G.isNewsOrMediaHost("news.repstephanie.com"), false);
  assert.equal(own("https://news.repstephanie.com/x", "borowicz_pa").own, true);
  assert.equal(G.isNewsOrMediaHost("news.bbc.co.uk"), true);
});

await t("serve: a card whose displayed source is news or an in-the-news repost is not served", () => {
  const base = { status: "active", provenance: "pipeline", stance: "support", evidence: ["k"], text: "I support this." };
  const rows = [
    { ...base, politicianId: "ed_hershey", issueKey: "justice_reform", sourceUrl: "https://chicago.suntimes.com/news/x", sourceLabel: "Source: campaign page" },
    { ...base, politicianId: "risch", issueKey: "small_business", sourceUrl: "https://www.risch.senate.gov/news/in-the-news/x/", sourceLabel: "Source: official Senate page" },
    { ...base, politicianId: "massie", issueKey: "privacy_rights", sourceUrl: "https://massie.house.gov/news/documentsingle.aspx?DocumentID=395821", sourceLabel: "Source: official House page" },
    { ...base, politicianId: "melissa_mcdonough", issueKey: "edu_college_cost", sourceUrl: "https://melissaforcongress.com/", sourceLabel: "Source: campaign page" },
  ];
  const body = SP.cardsBody(rows, {});
  assert.deepEqual(Object.keys(body.cards).sort(), ["massie", "melissa_mcdonough"]);
  assert.equal(SP.rowAtRisk(rows[0]), true);
  assert.equal(SP.rowAtRisk(rows[1]), true);
});

console.log(`\n${fails.length ? "✗" : "✓"} primary-source gate: ${pass} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
