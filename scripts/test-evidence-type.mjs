#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-evidence-type.mjs — display-only Vote / Own words / Quoted in news label
//
// Classifies a stance card's evidence from the source kind, URL and label the
// card already carries. Unsure → no label. This must not be imported by the
// scorer, Evidence Locker acceptance, or promotion.
//
//   node scripts/test-evidence-type.mjs
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import vm from "node:vm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const ET = await imp("netlify/lib/evidence-type.mjs");
const SP = await imp("netlify/lib/stated-positions-core.mjs");

let pass = 0; const fails = [];
const t = (name, fn) => {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e).split("\n").join("\n     ")}`); }
};

const typ = (src) => ET.evidenceTypeOf(src);

console.log("1 · classifier");
t("campaign page → own_words", () => {
  assert.equal(typ({ sourceLabel: "Source: campaign page", sourceUrl: "https://jamestalarico.com/issues" }), "own_words");
});
t("official House / Senate / government page → own_words", () => {
  assert.equal(typ({ sourceLabel: "Source: official House page", sourceUrl: "https://bacon.house.gov/news/documentsingle.aspx?DocumentID=2903" }), "own_words");
  assert.equal(typ({ sourceLabel: "Source: official Senate page", sourceUrl: "https://www.mcconnell.senate.gov/public/index.cfm/pressreleases?ID=1" }), "own_words");
  assert.equal(typ({ sourceLabel: "Source: official government page", sourceUrl: "https://www.govinfo.gov/content/pkg/CREC-2026-11-18/html/CREC-2026-11-18-pt1-PgH6277.htm" }), "own_words");
});
t("personal site, own YouTube, hearing video, floor remarks → own_words", () => {
  assert.equal(typ({ sourceLabel: "Source: personal site", sourceUrl: "https://annjohnson.com/" }), "own_words");
  assert.equal(typ({ sourceLabel: "Source: official YouTube channel", sourceUrl: "https://www.youtube.com/watch?v=odKA3KeT9Eo" }), "own_words");
  assert.equal(typ({ sourceLabel: "Source: campaign YouTube channel", sourceUrl: "https://www.youtube.com/watch?v=kdfutLBDChc" }), "own_words");
  assert.equal(typ({ sourceLabel: "Source: House Ways and Means Committee video", sourceUrl: "https://www.youtube.com/watch?v=R2JXs4FXjHw" }), "own_words");
  assert.equal(typ({ sourceType: "floor speech", sourceUrl: "https://www.congress.gov/congressional-record/volume-171/house-section/page/H6277" }), "own_words");
  assert.equal(typ({ sourceType: "congressional record" }), "own_words");
  assert.equal(typ({ sourceType: "hearing transcript" }), "own_words");
  assert.equal(typ({ sourceType: "x_post" }), "own_words");
  assert.equal(typ({ sourceLabel: "Source: official X account" }), "own_words");
});
t("roll-call URL or clerk label → vote", () => {
  assert.equal(typ({ sourceLabel: "Clerk", sourceUrl: "https://clerk.house.gov/Votes/2026123" }), "vote");
  assert.equal(typ({ sourceLabel: "U.S. House (Clerk)", sourceUrl: "https://clerk.house.gov/evs/2026/roll300.xml" }), "vote");
  assert.equal(typ({ sourceLabel: "Congress.gov", sourceUrl: "https://www.congress.gov/roll-call-vote/119/house/300" }), "vote");
  assert.equal(typ({ sourceType: "roll-call", sourceUrl: "https://www.senate.gov/legislative/LIS/roll_call_lists/roll_call_vote_cfm.cfm?congress=119&session=2&vote=00001" }), "vote");
});
t("a congress.gov bill page is not a vote", () => {
  assert.equal(typ({ sourceLabel: "Congress.gov", sourceUrl: "https://www.congress.gov/bill/119th-congress/house-bill/5267" }), null);
});
t("news article → quoted_in_news", () => {
  assert.equal(typ({ sourceLabel: "Source: news article", sourceUrl: "https://www.inquirer.com/politics/pennsylvania/x.html" }), "quoted_in_news");
  assert.equal(typ({ sourceType: "news article", sourceUrl: "https://www.wusf.org/story" }), "quoted_in_news");
});
t("Wikipedia, Ballotpedia, or a bare news host without a news label → no type", () => {
  assert.equal(typ({ sourceLabel: "Wikipedia", sourceUrl: "https://en.wikipedia.org/wiki/Someone" }), null);
  assert.equal(typ({ sourceLabel: "Ballotpedia", sourceUrl: "https://ballotpedia.org/Someone" }), null);
  assert.equal(typ({ sourceLabel: "The New York Times", sourceUrl: "https://www.nytimes.com/2026/01/01/politics/x.html" }), null);
  assert.equal(typ({ sourceLabel: "Source", sourceUrl: "https://example.com/page" }), null);
  assert.equal(typ({}), null);
});
t("a statement that says 'I will vote' is not a Vote label", () => {
  assert.equal(typ({ sourceLabel: "Source: campaign page", sourceUrl: "https://c.example/1" }), "own_words");
});
t("vote wins over a mixed label", () => {
  assert.equal(typ({ sourceLabel: "Source: roll-call vote", sourceUrl: "https://clerk.house.gov/Votes/2026123" }), "vote");
});
t("reader-facing labels", () => {
  assert.equal(ET.evidenceTypeLabel("vote"), "Vote");
  assert.equal(ET.evidenceTypeLabel("own_words"), "Own words");
  assert.equal(ET.evidenceTypeLabel("quoted_in_news"), "Quoted in news");
  assert.equal(ET.evidenceTypeLabel(null), "");
});

console.log("2 · toCard / cardsBody (display field only)");
const row = (extra = {}) => ({
  politicianId: "pc", issueKey: "housing", stance: "support",
  text: "We will build more homes.", sourceUrl: "https://c.example/1",
  sourceLabel: "Source: campaign page", confidence: "0.90", strength: "strong",
  strongCount: 1, weakCount: 0, rulesVersion: "phase8-v3", status: "active",
  provenance: "pipeline", evidence: ["pc/housing/aa.json"],
  promotedAt: new Date("2026-11-15"), updatedAt: new Date("2026-11-15"),
  ...extra,
});
t("toCard tags a campaign page Own words", () => {
  assert.equal(SP.toCard(row()).evidenceType, "own_words");
});
t("toCard tags a clerk roll call Vote", () => {
  const c = SP.toCard(row({ sourceUrl: "https://clerk.house.gov/Votes/2026123", sourceLabel: "Clerk of the House" }));
  assert.equal(c.evidenceType, "vote");
});
t("toCard tags a news article Quoted in news", () => {
  const c = SP.toCard(row({ sourceUrl: "https://www.inquirer.com/politics/x.html", sourceLabel: "Source: news article" }));
  assert.equal(c.evidenceType, "quoted_in_news");
});
t("toCard omits the field when the source is not classifiable", () => {
  const c = SP.toCard(row({ sourceUrl: "https://en.wikipedia.org/wiki/X", sourceLabel: "Wikipedia" }));
  assert.equal(c.evidenceType, undefined);
  assert.ok(!Object.prototype.hasOwnProperty.call(c, "evidenceType"));
});
t("cardsBody passes the type through on a served card", () => {
  const body = SP.cardsBody([row()]);
  assert.equal(body.count, 1);
  assert.equal(body.cards.pc[0].evidenceType, "own_words");
});

console.log("3 · display only — scorer, locker and promotion do not import it");
const noImport = (file) => {
  const src = read(file);
  assert.ok(!src.includes("evidence-type.mjs"), `${file} imports evidence-type.mjs`);
};
t("stance-score-core does not import it", () => noImport("netlify/lib/stance-score-core.mjs"));
t("evidence-locker-core does not import it", () => noImport("netlify/lib/evidence-locker-core.mjs"));
t("page-ownership does not import it", () => noImport("netlify/lib/page-ownership.mjs"));
t("locked-ground-truth does not import it", () => noImport("netlify/lib/locked-ground-truth.mjs"));
t("stated-positions-core only uses it in toCard", () => {
  const src = read("netlify/lib/stated-positions-core.mjs");
  assert.ok(src.includes('import { evidenceTypeOf } from "./evidence-type.mjs"'));
  // Promotion, risk checks and serve filters must not branch on the type.
  const withoutToCard = src.replace(/export function toCard[\s\S]*?^export function rowAtRisk/m, "export function rowAtRisk");
  assert.equal((withoutToCard.match(/evidenceTypeOf/g) || []).length, 1, "evidenceTypeOf is used outside the import and toCard");
  assert.ok(!/\bevidenceType\b/.test(withoutToCard), "evidenceType leaked out of toCard into promotion or serve filters");
});

console.log("4 · the pill is wired on the card and the cache bump travelled with it");
t("profiles-full.js paints the pill next to the source chip", () => {
  const src = read("profiles-full.js");
  assert.ok(src.includes("window._pdxEvidenceTypePill"));
  assert.ok(src.includes('class="stance-ev-src"'));
});
t("app.css has the muted pill", () => {
  const css = read("app.css");
  assert.ok(/\.stance-ev-type\s*\{/.test(css));
  assert.ok(/\.stance-ev-src\s*\{/.test(css));
});
t("sw.js logs the v644 bump and is on v644 or later", () => {
  const sw = read("sw.js");
  assert.ok(sw.includes("// v644 -"));
  const ver = /const CACHE_VERSION = 'v(\d+)'/.exec(sw);
  assert.ok(ver && Number(ver[1]) >= 644, `CACHE_VERSION is ${ver && ver[0]}`);
});

console.log("5 · the client helper matches the server on the same cases");
{
  // Evaluate just the helper block against a fake window, so this test does not
  // have to boot the whole stance-helpers sandbox.
  const helpers = read("stance-helpers.js");
  const start = helpers.indexOf("var _EV_TYPE_LABELS");
  const end = helpers.indexOf("window._resolveStanceList", start);
  assert.ok(start > 0 && end > start, "could not find the client helper block");
  const win = { _pdxEvidenceType: null, _pdxEvidenceTypePill: null };
  vm.runInNewContext(helpers.slice(start, end), { window: win, URL });
  const cases = [
    [{ source: { label: "Source: campaign page", url: "https://jamestalarico.com/issues" } }, "own_words"],
    [{ source: { label: "Source: official Senate page", url: "https://warner.senate.gov/public/" } }, "own_words"],
    [{ source: { label: "Source: official government page", url: "https://www.govinfo.gov/content/pkg/CHRG-119hhrg64562/html/CHRG-119hhrg64562.htm" } }, "own_words"],
    [{ source: { label: "Clerk", url: "https://clerk.house.gov/Votes/2026123" } }, "vote"],
    [{ source: { label: "Congress.gov", url: "https://www.congress.gov/roll-call-vote/119/house/300" } }, "vote"],
    [{ source: { label: "Congress.gov", url: "https://www.congress.gov/bill/119th-congress/house-bill/5267" } }, null],
    [{ source: { label: "Source: news article", url: "https://www.inquirer.com/politics/x.html" } }, "quoted_in_news"],
    [{ source: { label: "Wikipedia", url: "https://en.wikipedia.org/wiki/X" } }, null],
    [{ evidenceType: "vote", source: { label: "Source: campaign page", url: "https://x.com" } }, "vote"], // API type wins
  ];
  for (const [card, want] of cases) {
    t(`client ${JSON.stringify(card.source?.label || card.evidenceType)} → ${want}`, () => {
      const server = typ({ sourceLabel: card.source?.label, sourceUrl: card.source?.url, sourceType: card.sourceType });
      if (card.evidenceType) {
        assert.equal(win._pdxEvidenceType(card), want);
      } else {
        assert.equal(win._pdxEvidenceType(card), want);
        assert.equal(server, want, "server and client disagreed");
      }
      const pill = win._pdxEvidenceTypePill(card);
      if (!want) assert.equal(pill, "");
      else {
        assert.ok(pill.includes("stance-ev-type-" + want));
        assert.ok(pill.includes(ET.evidenceTypeLabel(want)));
      }
    });
  }
}

console.log(`\n${pass} passed, ${fails.length} failed`);
if (fails.length) process.exit(1);
