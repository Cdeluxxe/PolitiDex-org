#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-locker-billlist-guest.mjs — locker-billlist-v1 + locker-guest-v1
//
// 1. Bill-list pages are not evidence. A member's "Sponsored & Co-Sponsored
//    Legislation" list prints one bill title per row; the Locker read each row
//    as a statement (Murkowski × cost_living rested on 50 "Cosponsored — …"
//    rows). Such items stay in the Locker but are left out wherever items are
//    served or promoted (lockerItemAccepted → ownEvidenceRows). Bill-list pages
//    ONLY: voting-record lists, signed / enacted-legislation lists and
//    legislature member pages are unchanged.
// 2. Guest pieces on their own site are not their words. An op-ed / article
//    page someone else wrote ("By Duff Mitchell") counts only through a quote
//    attributed to them by name; with no byline, a third-person line about them
//    is a description. First-person and quoted statements still pass.
// 3. Every surface counts one entry per Locker item (no headline folding).
//
//   node scripts/test-locker-billlist-guest.mjs
// ═══════════════════════════════════════════════════════════════════════════
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const EL = await imp("netlify/lib/evidence-locker-core.mjs");
const ES = await imp("netlify/lib/evidence-statement.mjs");
const SP = await imp("netlify/lib/stated-positions-core.mjs");
const BF = await imp("netlify/lib/stated-positions-backfill.mjs");
const reviewFile = JSON.parse(readFileSync(path.join(root, "db/evidence-locker-review.json"), "utf8"));
const flags = EL.loadReviewFlags(reviewFile);

let pass = 0; const fails = [];
async function t(name, fn) {
  try { await fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fails.push(name); console.log("  ✗ " + name + "\n     " + String(e?.message || e).split("\n").join("\n     ")); }
}
console.log("locker-billlist-v1 / locker-guest-v1");

const MK = "https://www.murkowski.senate.gov";
const LIST = MK + "/issues/sponsored-and-cosponsored-legislation?PageNum_rs=";
const doc = (o) => ({ politician_id: "murkowski", topic: "cost_living", position: "support", confidence: 0.8, strength: "strong",
  source_type: "official press release", attribution: "Source: official Senate page", rules_version: "phase9-v3", date: "2026-11-21", ...o });

await t("bill-list pages: every page of the list, and a list row's excerpt, are matched", () => {
  for (const u of [LIST + "76", LIST + "76&", MK + "/issues/sponsored-and-cosponsored-legislation",
    "https://www.hoeven.senate.gov/issues/sponsored-co-sponsored-legislation?leg_type=sponsored&leg_page=15",
    "https://www.rounds.senate.gov/issues/legislation?pagenum_rs=19", "https://www.crapo.senate.gov/issues/legislation?pagenum_rs=3",
    "https://huffman.house.gov/legislation/sponsored-legislation?PageNum_rs=2&", "https://barrett.house.gov/issues/introduced-legislation"]) {
    assert.equal(EL.isBillListPage({ link: u, excerpt: "A bill to do a thing" }), true, u);
  }
  assert.equal(EL.isBillListPage({ link: MK + "/press/release/x", excerpt: "Cosponsored — Violence Against Women Act of 2005" }), true);
  assert.equal(EL.isBillListPage({ source: { url: MK + "/x" }, pipeline: { excerpt: "“Cosponsored — A bill to delay…”" } }), true, "spotlight entry / card text");
  assert.equal(EL.isIndexPage({ link: LIST + "3" }), true, "a bill list is a listing page for the site-menu test");
});

await t("NOT matched: voting-record lists, signed / enacted-legislation lists, legislature pages, ordinary pages", () => {
  for (const u of ["https://www.husted.senate.gov/legislation/voting-record/?vote_year=2026&vote_page=14",
    "https://boebert.house.gov/legislation/voting-record", "https://gov.georgia.gov/executive-action/legislation/signed-legislation/2023",
    "https://gov.georgia.gov/executive-action/legislation/signed-legislation/2019-signed-legislation", "https://hill.house.gov/legislation/enacted-legislation.htm",
    "https://legislature.vermont.gov/people/single/2026/123", "https://ocasio-cortez.house.gov/legislation/healthcare",
    MK + "/press/release/murkowski-votes-to-pass-historic-permitting-reform-legislation", "https://www.wintrowforidaho.com/legislation/"]) {
    assert.equal(EL.isBillListPage({ link: u, excerpt: "I sponsored this bill because families need relief." }), false, u);
  }
});

await t("a \"Cosponsored —\" item is not accepted evidence and is counted as bill_list, not deleted", () => {
  const d = doc({ link: LIST + "85", excerpt: "Cosponsored — Partial-Birth Abortion Ban Act of 2003", source_type: "official issue page" });
  const a = EL.lockerItemAccepted(d);
  assert.equal(a.ok, false); assert.equal(a.bill_list, true);
  const out = EL.ownEvidenceRows([{ key: "murkowski/cost_living/a.json", doc: d, review: null }]);
  assert.equal(out.kept.length, 0); assert.equal(out.dropped.bill_list, 1); assert.equal(out.dropped.foreign, 0);
});

const REAL = [
  [MK + "/press/release/murkowski-and-colleagues-introduce-bipartisan-bill-to-increase-affordable-housing", "This small legislative step would help homebuilders cut costs and avoid bureaucracy as they work to address the national housing shortage."],
  [MK + "/press/release/murkowski-votes-to-pass-historic-permitting-reform-legislation", "Washington, DC— U.S. Senator Lisa Murkowski (R-AK) last night voted in support of a historic measure that will reform the broken federal permitting process to help advance projects, create new economic opportunities, and lower energy costs in Alaska and around the country."],
  [MK + "/press/release/murkowski-colleagues-urge-president-to-reverse-russian-diesel-deal-enforce-sanctions", "We also recognize the urgent need to lower energy costs for American families and address the disruptions caused by the war with Iran."],
];
const OPED = MK + "/press/op-ed/anchorage-daily-news-opinion-alaskas-all-of-the-above-energy-policy-is-an-example-for-the-us";
const DUNLEAVY = "And by reshaping our energy and climate conversations to incorporate economics, community-focused solutions and lowering the cost of power for Alaskans, Dunleavy is showcasing what many Alaskans already know — a more efficient, more affordable and more environmentally responsibl…";

await t("Murkowski × cost_living: 54 items → 3 (50 bill-list rows out, the Duff Mitchell op-ed marked hidden), still Steady", () => {
  const rows = [];
  for (let i = 1; i <= 50; i++) rows.push({ key: "murkowski/cost_living/list" + i + ".json", doc: doc({ link: LIST + i, source_type: "official issue page", excerpt: "Cosponsored — Example Act number " + i }) });
  REAL.forEach(([link, excerpt], i) => rows.push({ key: "murkowski/cost_living/real" + i + ".json", doc: doc({ link, excerpt }) }));
  rows.push({ key: "murkowski/cost_living/dc8eaac0a91348ec.json", doc: doc({ link: OPED, excerpt: DUNLEAVY, source_type: "official statement", page_topic: "enviro_balance" }) });
  const live = [];
  for (const r of rows) { const review = EL.reviewFor(r.doc, r.key, flags); if (review?.status === "hidden") continue; live.push({ ...r, review }); }
  assert.equal(live.length, 53, "the op-ed is flagged hidden in db/evidence-locker-review.json");
  const entries = EL.ownEvidenceRows(EL.collapseRestatedItems(live)).kept.map(({ key, doc: d, review }) => EL.toSpotlightEntry(d, { key, review }));
  const p = SP.promoteEntries(entries, { pid: "murkowski" }).cost_living;
  assert.ok(p, "still promoted");
  assert.equal(p.consistency.items, 3); assert.equal(p.consistency.label, "steady"); assert.equal(p.evidence.length, 3);
  assert.ok(!/Cosponsored|Dunleavy/.test(p.text), "the card quotes a real statement: " + p.text);
});

const cand = (text, extra = {}) => ({ politician_id: "murkowski", topic: "cost_living", position: "support", confidence: 0.8,
  sources: [{ link: extra.link, type: extra.type || "official statement", excerpt: text, statements: [{ kind: "clear", side: "support", text }] }] });
const check = (text, link, body, type) => {
  const c = cand(text, { link, type });
  const raw = { politician_id: "murkowski", url: link, source_type: type || "official statement", body };
  return ES.ownWordsCheck(c, raw, EL.ownWordsOptions(c, raw));
};

await t("the Duff Mitchell op-ed (a guest byline on her site) is rejected as a guest piece", () => {
  const body = "<h1>Anchorage Daily News: OPINION</h1><p>By Duff Mitchell</p><p>" + DUNLEAVY + "</p>";
  assert.deepEqual(EL.guestPiece(OPED, body, "murkowski"), { kind: "byline", byline: "Duff Mitchell" });
  const r = check(DUNLEAVY, OPED, body);
  assert.equal(r.ok, false); assert.equal(r.code, "guest_piece");
});

await t("a guest article that QUOTES her by name still passes", () => {
  const q = "“We have to bring down the cost of energy for Alaska families,” said Sen. Lisa Murkowski, R-Alaska.";
  const link = MK + "/press/article/some-reporter-story";
  const r = check(q, link, "<p>By Riley Rogerson</p><p>" + q + "</p>");
  assert.equal(r.ok, true, r.reason);
});

await t("her own op-ed (her byline, first person) and a first-person press release still pass", () => {
  const fp = "I will keep working to lower the cost of energy for every Alaska family.";
  assert.equal(check(fp, MK + "/press/op-ed/my-op-ed", "<p>By Senator Lisa Murkowski</p><p>" + fp + "</p>").ok, true);
  assert.equal(EL.guestPiece(MK + "/press/op-ed/my-op-ed", "<p>By Senator Lisa Murowski</p>", "murkowski"), null, "a typo'd surname with her first name and title is still hers");
  const rel = check(fp, MK + "/press/release/murkowski-acts-on-energy-costs", "<p>" + fp + "</p>", "official press release");
  assert.equal(rel.ok, true, rel.reason);
});

await t("an op-ed / article page with no byline: a third-person line about her is rejected, a first-person line passes", () => {
  const link = MK + "/press/article/untitled";
  const third = check("Senator Murkowski has long supported lowering energy costs for Alaska families.", link, "<p>Senator Murkowski has long supported…</p>");
  assert.equal(third.ok, false); assert.equal(third.code, "third_party");
  assert.equal(check("We must lower energy costs for Alaska families now.", link, "<p>We must…</p>").ok, true);
});

await t("profile: one entry per Locker item (no headline folding), so its count equals the label's", () => {
  const src = readFileSync(path.join(root, "profile-locker.js"), "utf8");
  const ik = /function ik\(it\) \{([\s\S]*?)\n  \}/.exec(src);
  assert.ok(ik && !/hk\(it\)/.test(ik[1]) && /'u:'/.test(ik[1]), "ik keys every item by link + issue");
  assert.ok(/pushUnique\(list, it, ik\)/.test(src), "SPOTLIGHT_DATA uses the same identity");
});

await t("stance cards are re-promoted: backfill v2, bill_list tallied; a card quoting a list row is checked at serve time", () => {
  assert.equal(BF.BACKFILL_VERSION, "stated-positions-backfill-v2");
  assert.ok(BF.SKIP_REASONS.bill_list);
  assert.equal(SP.rowAtRisk({ politicianId: "murkowski", sourceUrl: LIST + "76", sourceLabel: "Source: official Senate page", text: "“Cosponsored — A bill to delay…”" }), true);
});

console.log("\n" + pass + " passed, " + fails.length + " failed");
if (fails.length) process.exit(1);
