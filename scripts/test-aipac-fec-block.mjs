#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-aipac-fec-block.mjs — the FEC filings block on profiles, and the
// earmark rule in the OpenFEC engine's counted().
//
//   1. counted(): a Schedule A row typed as an earmark (receipt_type_full) is
//      left out even with no memo text, like memo rows and EARMARK memo text.
//   2. The block: AIPAC PAC gifts and UDP / AIPAC PAC independent expenditures,
//      per cycle, as filed — money for the person green, money against red,
//      with words, FEC links and the pull date; hidden with no rows.
//   3. Mount: after the money glance, before the funding section; the
//      AIPAC Tracker chip, its row and its data are untouched; no sw.js change.
//
//   node scripts/test-aipac-fec-block.mjs
// ═══════════════════════════════════════════════════════════════════════════
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { proIsraelFrom, topCommitteesFrom } from "../netlify/lib/fec-engine-core.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => fs.readFileSync(path.join(root, f), "utf8");
let passed = 0, failures = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failures++; console.log(`  ✗ ${name}\n    ${e.stack || e.message}`); }
};
console.log("test-aipac-fec-block");

const gift = (o) => ({ contributor_id: "C00797670", contributor_name: "AIPAC PAC", committee_id: "C00111111", contribution_receipt_amount: 5000, line_number: "11C", entity_type: "COM", memo_code: null, memo_text: null, receipt_type_full: "CONTRIBUTION", ...o });

await t("counted(): an earmark receipt type is left out even with no memo text", () => {
  const rows = [
    gift({}),                                                                    // own gift
    gift({ receipt_type_full: "EARMARKED CONTRIBUTIONS", contribution_receipt_amount: 34250 }),
    gift({ receipt_type_full: "EARMARKED (NON-DIRECTED) THROUGH DEMOCRACY ENGINE, INC., PAC", contribution_receipt_amount: 5000 }),
    gift({ receipt_type_full: null, memo_text: "EARMARKED CONDUIT DETAILS" }),     // already excluded before
    gift({ memo_code: "X" }),                                                    // already excluded before
    gift({ receipt_type_full: null }),                                           // no type text: still counts
  ];
  const pi = proIsraelFrom(rows, []);
  assert.equal(pi.direct.total, 10000);
  assert.deepEqual(pi.direct.committees, [{ id: "C00797670", name: "AIPAC PAC", amount: 10000 }]);
  const top = topCommitteesFrom(rows.map((r) => ({ ...r, line_number: "F3-11C", contribution_receipt_amount: r.contribution_receipt_amount, contributor_id: "C00797670", contributor_name: "AIPAC PAC" })));
  assert.equal(top[0].amount, 10000);
  assert.ok(/counted = \(r\) =>[^\n]*EARMARK[^\n]*receipt_type_full/.test(R("netlify/lib/fec-engine-core.mjs")));
});

function boot(extra = {}) {
  const win = { setTimeout: () => 0, addEventListener: () => {}, ...extra };
  win.window = win;
  vm.runInNewContext(R("pdx-aipac.js"), win, { filename: "pdx-aipac.js" });
  return win;
}
const links = (c, k, y) => ({ committee: `https://www.fec.gov/data/committee/${c}/`, filings: `https://www.fec.gov/data/receipts/?contributor_id=${c}&committee_id=${k}&two_year_transaction_period=${y}` });
const REC = {
  asOf: "2026-12-05T00:54:46.304Z", cycles: [2024, 2026],
  committees: [{ id: "C00797670", name: "AIPAC PAC", kind: "PAC", url: "https://www.fec.gov/data/committee/C00797670/" }, { id: "C00799031", name: "United Democracy Project", kind: "Super PAC", url: "https://www.fec.gov/data/committee/C00799031/" }],
  rows: [
    { committeeId: "C00797670", cycle: 2026, kind: "direct", side: null, candidateId: "H0AA00001", amount: 5000, count: 1, lastDate: "2026-03-02", links: links("C00797670", "C00111111", 2026), filings: [] },
    { committeeId: "C00797670", cycle: 2024, kind: "direct", side: null, candidateId: "H0AA00001", amount: 12500.5, count: 3, lastDate: "2024-05-11", links: links("C00797670", "C00111111", 2024), filings: [] },
    { committeeId: "C00799031", cycle: 2026, kind: "outside", side: "oppose", candidateId: "H0AA00001", amount: 3575107.31, count: 20, lastDate: "2026-07-28", links: { committee: "https://www.fec.gov/data/committee/C00799031/", filings: "https://www.fec.gov/data/independent-expenditures/?committee_id=C00799031&candidate_id=H0AA00001&two_year_transaction_period=2026" }, filings: [] },
    { committeeId: "C00799031", cycle: 2024, kind: "outside", side: "support", candidateId: "H0AA00001", amount: 1000000, count: 1, lastDate: "2024-06-01", links: { committee: "x", filings: "javascript:alert(1)" }, filings: [] },
  ],
};
const vis = (h) => String(h).replace(/<[^>]*>/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

await t("block: gifts and support green, oppose red, words say which, per cycle newest first", () => {
  const A = boot().PDXAipac;
  const h = A.fecBlockHtml("p", REC);
  const text = vis(h);
  assert.match(text, /AIPAC PAC and United Democracy Project filings/);
  assert.match(text, /AIPAC PAC gave directly to the campaign/);
  assert.match(text, /United Democracy Project spent to support \(on its own\)/);
  assert.match(text, /United Democracy Project spent to oppose \(on its own\)/);
  assert.ok(text.indexOf("2026 cycle $5,000") > -1 && text.indexOf("2026 cycle $5,000") < text.indexOf("2024 cycle $12,501"), text);
  assert.match(text, /\$3,575,107 · 20 entries · last Jul 28, 2026/);
  assert.match(text, /1 entry/);
  // colour classes: green for gifts and support, red for oppose
  const amts = [...h.matchAll(/class="pdx-afec-amt (pdx-afec-(?:for|against))" aria-label="([^"]*)">/g)];
  assert.equal(amts.length, 4);
  for (const [, cls, label] of amts) assert.equal(cls, /spent to oppose/.test(label) ? "pdx-afec-against" : "pdx-afec-for", label);
  assert.equal(amts.filter(([, c]) => c === "pdx-afec-against").length, 1);
  const css = R("pdx-aipac.js");
  assert.match(css, /\.pdx-afec-for\{color:#4ade80;\}/);
  assert.match(css, /\.pdx-afec-against\{color:#f87171;\}/);
});

await t("block: a net below zero is a refund or correction — neutral colour, said in words", () => {
  const A = boot().PDXAipac;
  const h = A.fecBlockHtml("p", { ...REC, rows: [{ ...REC.rows[3], amount: -28159.84, count: 2 }] });
  assert.match(h, /pdx-afec-amt pdx-afec-neutral/);
  assert.ok(!/pdx-afec-for|pdx-afec-against/.test(h.replace(/<style[\s\S]*?<\/style>/, "")) );
  assert.match(vis(h), /-\$28,160 · 2 entries · net after refunds or corrections/);
});

await t("block: sourced and dated — FEC links only, pull date in Denver time, neutral wording", () => {
  const h = boot().PDXAipac.fecBlockHtml("p", REC);
  const hrefs = [...h.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  assert.ok(hrefs.length >= 5);
  assert.ok(hrefs.every((u) => /^https:\/\/www\.fec\.gov\/data\//.test(u)), hrefs.join("\n"));
  assert.ok(!/javascript:/.test(h), "a non-FEC link is dropped");
  assert.ok(hrefs.some((u) => u.includes("/data/committee/C00797670/")) && hrefs.some((u) => u.includes("/data/committee/C00799031/")));
  assert.ok([...h.matchAll(/<a [^>]*>/g)].every((m) => /target="_blank" rel="noopener noreferrer"/.test(m[0])));
  assert.match(vis(h), /Pulled from the FEC on Dec 4, 2026\./, "00:54 UTC on Dec 5 is Dec 4 in Denver");
  assert.match(vis(h), /as filed/);
  assert.match(vis(h), /Gifts passed through AIPAC PAC from individual donors are not counted/);
  assert.ok(!/(dark money|slush|bought|buy|corrupt|equity|Utah-first)/i.test(vis(h)));
});

await t("block: hidden with no rows, bad data or a failed read", async () => {
  const A = boot().PDXAipac;
  for (const d of [null, undefined, {}, { asOf: "2026-01-01T00:00:00Z", rows: [] }, { asOf: "x", rows: [{ kind: "outside", side: "maybe", amount: 5, cycle: 2026 }] }]) assert.equal(A.fecBlockHtml("p", d), "");
  // The mount is a zero-size host until the read lands; with a failed read it stays empty.
  let resolveFetch;
  const hosts = [{ attrs: { "data-pdx-afec-host": "p1" }, innerHTML: "x", getAttribute(k) { return this.attrs[k]; } }];
  const doc = { getElementById: () => ({}), querySelectorAll: () => hosts, head: {}, createElement: () => ({}) };
  const W = boot({ document: doc, fetch: (u) => { assert.match(u, /^\/api\/person-coverage\?fields=money&pid=p1$/); return new Promise((r) => { resolveFetch = r; }); } });
  const m = W.PDXAipac.fecBlockMount("p1");
  assert.equal(m, '<div class="pdx-afec-host" data-pdx-afec-host="p1"></div>');
  resolveFetch({ ok: false, json: async () => ({}) });
  await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  assert.equal(hosts[0].innerHTML, "");
  // A good read fills the host; a second mount renders straight from the cache and asks the network once.
  let calls = 0;
  const W2 = boot({ document: doc, fetch: async () => { calls++; return { ok: true, json: async () => ({ aipacFec: REC }) }; } });
  W2.PDXAipac.fecBlockMount("p1"); W2.PDXAipac.fecBlockMount("p1");
  await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  assert.equal(calls, 1);
  assert.match(hosts[0].innerHTML, /class="pdx-afec"/);
  assert.match(W2.PDXAipac.fecBlockMount("p1"), /class="pdx-afec"/);
  assert.equal(W2.PDXAipac.fecBlockMount(""), "");
});

await t("fits 470px: one column, wraps long text, no horizontal overflow rules", () => {
  const src = R("pdx-aipac.js");
  assert.match(src, /\.pdx-afec\{[^}]*max-width:100%;overflow-wrap:anywhere;/);
  assert.match(src, /@media \(max-width:480px\)\{\.pdx-afec\{padding:0\.6rem 0\.65rem;\}\.pdx-afec-row\{line-height:1\.5;\}\}/);
  assert.ok(!/\.pdx-afec[^{]*\{[^}]*(?:width:\d{3,}px|min-width:\d{3,}px)/.test(src));
});

await t("mount: after Money at a glance, before the funding section; the tracker chip stays where it was", () => {
  const P = R("profiles-full.js");
  const glance = P.indexOf("PDXMoneyGlance.blockMount(id, p)");
  const mine = P.indexOf("PDXAipac.fecBlockMount(id)");
  const fund = P.indexOf("window._pdxFundingSection(id, p, { glance: false })");
  assert.ok(glance > 0 && mine > glance && fund > mine);
  assert.equal(P.split("PDXAipac.fecBlockMount(id)").length - 1, 1);
  const fec = P.indexOf("PDXMoneyGlance.chipMount(id)"), atk = P.indexOf("PDXAipac.trackerChipMount(id)"), party = P.indexOf('<span class="profile-party">', fec);
  assert.ok(fec > 0 && atk > fec && party > atk, "chip row unchanged");
  const A = boot().PDXAipac;
  assert.equal(A.TRACKER_AS_OF, "2026-11-05");
  assert.match(A.trackerChipHtml("jayapal"), /\$136,204 accepted/);
});

await t("no sw.js bump, no new function file, no new route, no migration", () => {
  const diff = execSync("git diff --name-status aipac-self-update", { cwd: root, encoding: "utf8" }) + execSync("git ls-files --others --exclude-standard", { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean).map((f) => `A\t${f}`).join("\n");
  const files = diff.split("\n").filter(Boolean).map((l) => l.split("\t").pop());
  assert.ok(!files.includes("sw.js"), files.join(", "));
  assert.ok(!files.some((f) => /^netlify\/functions\//.test(f) || /^netlify\/database\//.test(f)), files.join(", "));
});

console.log(`\n${passed} passed, ${failures} failed`);
if (failures) process.exit(1);
