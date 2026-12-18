#!/usr/bin/env node
// "Reforms this touches" on a /b/ bill page — the reverse of the "Bills shaping
// this" lists on /mandate (PR #1338). One source, mandate-bills.json.
//
//   1  every bill the file lists resolves to at least one reform, and only those
//      do; each reform's siblings are the card's other bills, never the bill itself
//   2  the sibling order: laws first, then bills that passed a chamber, then the
//      rest, most recent action first inside each
//   3  rendering: the mandate link (/mandate#reform-<card>), the relation label and
//      reason, top three + "Show all", status group, as-of date, escaping, and a
//      PolitiDex link where a bill page exists, Congress.gov otherwise
//   4  every card on mandate.html has its #reform-<card> anchor, once
//   5  loading: the file is not fetched until the section nears the viewport, a
//      bill the file does not list gets no section, a state sitting gets nothing
//   6  wording: no score, direction or rank; the momentum line is on the page
//   7  wiring: bill.html loads the script; the page's other sections are untouched
//
// No network. node scripts/test-bill-mandates.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const OUT = JSON.parse(R("mandate-bills.json"));
const MD = R("mandate.html");
const BILL = R("bill.html");
const SRC = R("bill-mandates.js");
const LANE = R("mandate-lane.js");
const PAGES = new Set([...R("bill-pages.js").matchAll(/^\s*"([^"]+)": 1,?$/gm)].map((m) => m[1]));

// ── a stand-in document for the script ────────────────────────────────────
function boot({ pathname, seamAttrs = [], json = OUT, sponsors = true }) {
  const log = { fetches: [], observers: [], inserted: [], appended: [] };
  const attrs = new Set(seamAttrs);
  const seam = { hasAttribute: (a) => attrs.has(a), parentNode: { }, };
  const sponsorsEl = sponsors ? { parentNode: { insertBefore(n, ref) { log.inserted.push(n); n.parentNode = this; }, removeChild(n) { log.removed = (log.removed || 0) + 1; } }, nextSibling: null } : null;
  const main = { appendChild(n) { log.appended.push(n); n.parentNode = main; }, removeChild() {} };
  const listeners = {};
  const document = {
    readyState: "complete",
    getElementById(id) { return id === "pdx-bill-doc" ? seam : null; },
    querySelector(q) { return q === "[data-pdx-bill-sponsors]" ? sponsorsEl : q === "main" ? main : null; },
    createElement() {
      const a = {};
      return { setAttribute(k, v) { a[k] = v; }, removeAttribute(k) { delete a[k]; }, addEventListener() {}, get attrs() { return a; }, set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; }, get id() { return this._id; }, set id(v) { this._id = v; } };
    },
    body: main,
    addEventListener(t, f) { listeners[t] = f; },
  };
  const win = {
    document, location: { pathname }, console,
    setTimeout() { return 0; },
    fetch(u) { log.fetches.push(u); return Promise.resolve({ ok: true, json: () => Promise.resolve(json) }); },
    IntersectionObserver: class { constructor(cb, o) { log.observers.push({ cb, o, io: this }); } observe(el) { this.el = el; } disconnect() {} },
  };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(SRC, win);
  return { win, log };
}

// ── 1 · every listed bill resolves, siblings are the card's other bills ───
const { win: W0 } = boot({ pathname: "/" });
const BM = W0.PDXBillMandates;
ok(BM && typeof BM.reformsFor === "function", "the script does not publish PDXBillMandates");
let nBills = 0; const listed = new Map();
for (const [key, m] of Object.entries(OUT.mandates)) {
  const seen = new Set();
  for (const b of m.bills) {
    ok(!seen.has(`${b.congress}/${b.cit}`), `${key}: ${b.cit} listed twice on one card`);
    seen.add(`${b.congress}/${b.cit}`);
    const k = `${b.congress}/${b.cit}`;
    if (!listed.has(k)) listed.set(k, new Set());
    listed.get(k).add(key);
    nBills++;
  }
}
ok(listed.size >= 60, `only ${listed.size} distinct bills listed`);
if (BM) {
  for (const [k, cards] of listed) {
    const [cong, ...rest] = k.split("/");
    const ref = { congress: +cong, number: rest.join("/") };
    const rs = BM.reformsFor(OUT, ref);
    eq(rs.map((r) => r.key).sort().join(","), [...cards].sort().join(","), `${k}: reforms are exactly the cards that list it`);
    for (const r of rs) {
      const card = OUT.mandates[r.key];
      eq(r.others.length, card.bills.length - 1, `${k} on ${r.key}: siblings are every other bill`);
      ok(!r.others.some((b) => b.cit === ref.number && b.congress === ref.congress), `${k} on ${r.key}: lists itself as a sibling`);
      eq(r.title, card.title, `${r.key}: title`);
    }
  }
  eq(BM.reformsFor(OUT, { congress: 119, number: "H.R. 999999" }).length, 0, "an unlisted bill gets no reform");
  eq(BM.reformsFor(OUT, { congress: 118, number: "H.R. 1" }).length, 0, "the same number in another Congress gets no reform");
  eq(BM.html(OUT, { congress: 119, number: "H.R. 999999" }), "", "an unlisted bill renders nothing");
  eq(JSON.stringify(BM.fromPath("/b/119/H.R.%207008")), JSON.stringify({ congress: 119, number: "H.R. 7008" }), "path: federal bill");
  eq(JSON.stringify(BM.fromPath("/b/119/H.J.Res.%2012/")), JSON.stringify({ congress: 119, number: "H.J.Res. 12" }), "path: joint resolution, trailing slash");
  eq(BM.fromPath("/b/2025GS/H.B.%20257"), null, "path: a state sitting gets nothing");
  eq(BM.fromPath("/b/119/Bondi%20%E2%80%94%20AG"), null, "path: a nomination is not a bill number");
  eq(BM.fromPath("/vote/119/house/1/5"), null, "path: not a bill page");
}

// ── 2 · order ──────────────────────────────────────────────────────────────
if (BM) {
  const mk = (cit, status, d) => ({ cit, status, latestDate: d });
  const sorted = [mk("A", "committee", "2026-03-01"), mk("B", "law", "2024-01-01"), mk("C", "passed_house", "2025-06-01"),
    mk("D", "committee", "2026-09-01"), mk("E", "failed", "2026-11-01"), mk("F", "passed_senate", "2025-12-01"), mk("G", "law", "2025-07-04")].sort(BM.order).map((b) => b.cit).join("");
  eq(sorted, "GBFCDAE", "order: laws, then passed, then in the works, then failed; newest action first in each");
  for (const r of BM.reformsFor(OUT, { congress: 119, number: "H.R. 4" })) {
    const g = r.others.map((b) => (b.status === "law" ? 0 : /^passed/.test(b.status) ? 1 : b.status === "failed" ? 3 : 2));
    ok(g.every((x, i) => i === 0 || g[i - 1] <= x), `order: ${r.key} siblings are not grouped law → passed → in the works`);
  }
}

// ── 3 · rendering ──────────────────────────────────────────────────────────
if (BM) {
  const ref = { congress: 119, number: "H.R. 7008" };
  const h = BM.html(OUT, ref);
  ok(h.includes("<h2>Reforms this touches</h2>"), "render: no heading");
  ok(h.includes('href="/mandate#reform-stocks"') && h.includes("Ban Congressional Stock Trading"), "render: the mandate title does not link to its card");
  ok(h.includes("Directly related"), "render: no relation label");
  const stocks = OUT.mandates["agenda-stocks"].bills.find((b) => b.cit === "H.R. 7008");
  ok(h.includes(stocks.why.slice(0, 40)), "render: this bill's one-line reason is missing");
  ok(h.includes("Other bills on this reform"), "render: no sibling heading");
  const n = OUT.mandates["agenda-stocks"].bills.length - 1;
  eq((h.match(/class="pbm-item"/g) || []).length, n, "render: one row per sibling");
  eq((h.match(/ hidden data-pbm-more/g) || []).length, n - 3, "render: rows past the third start hidden");
  ok(h.includes(`Show all ${n} bills`), "render: no Show all control");
  ok(/Status as of [A-Z][a-z]{2} \d{1,2}, \d{4}/.test(h), "render: no as-of date");
  ok(/Latest action [A-Z][a-z]{2} \d{1,2}, \d{4}/.test(h), "render: no latest action date");
  ok(/pbm-grp--2">In the works</.test(h), "render: no In the works group");
  ok(h.includes('href="/b/119/S.%201498"'), "render: a sibling with a PolitiDex page does not link to it");
  const ext = BM.html({ asOf: "2026-12-02", mandates: { "agenda-x": { title: "X", bills: [
    { cit: "H.R. 1", congress: 119, relation: "direct", why: "w", title: "T", status: "law", latestDate: "2025-07-04", page: "/b/119/H.R.%201" },
    { cit: "S. 2", congress: 119, relation: "direct", why: "w", title: "T", status: "committee", latestDate: "2026-01-02", url: "https://www.congress.gov/bill/119th-congress/senate-bill/2" }] } } }, { congress: 119, number: "H.R. 1" });
  ok(/href="https:\/\/www\.congress\.gov\/bill\/119th-congress\/senate-bill\/2" target="_blank" rel="noopener"/.test(ext), "render: a sibling without a page does not link to Congress.gov");
  ok(!/Latest action\s*</.test(h), "render: an empty date");
  // a sibling that has a PolitiDex page links to it (H.R. 4 shares the Foreign Aid and Line-Item cards with no paged bill; use S. 240's card)
  let pagedSibling = false;
  for (const [k, cards] of listed) {
    const [cong, ...rest] = k.split("/");
    for (const r of BM.reformsFor(OUT, { congress: +cong, number: rest.join("/") })) {
      const hh = BM.html(OUT, { congress: +cong, number: rest.join("/") });
      for (const b of r.others) if (b.page) { pagedSibling = true; ok(hh.includes(`href="${b.page}"`), `render: ${b.cit} has a page but is not linked to it`); }
    }
  }
  ok(pagedSibling, "render: no sibling with a PolitiDex page to check");
  const fake = { asOf: "2026-12-02", mandates: { "agenda-x": { title: "<b>X</b>", bills: [
    { cit: "H.R. 1", congress: 119, relation: "affects", why: "<img src=x onerror=alert(1)>", title: "A & B", status: "law", law: "119-21", latestDate: "2025-07-04", url: "https://www.congress.gov/bill/119th-congress/house-bill/1" },
    { cit: "S. 2", congress: 119, relation: "direct", why: "w", title: "T".repeat(300), status: "committee", latestDate: "2026-01-02", url: "https://www.congress.gov/bill/119th-congress/senate-bill/2" }] } } };
  const lt = BM.html(fake, { congress: 119, number: "H.R. 1" });
  ok(!lt.includes("<img") && !lt.includes("<b>X"), "render: reason or title is not escaped");
  ok(lt.includes("Closely affects") && lt.includes("S. 2"), "render: label or sibling missing");
  ok(!lt.includes("pbm-toggle"), "render: Show all drawn for a single sibling");
  ok(!lt.includes("T".repeat(150)), "render: a very long title is not shortened");
  ok(lt.includes("Dec 2, 2026"), "render: the as-of date is not the file's");
  const lone = BM.html({ asOf: "2026-12-02", mandates: { "agenda-x": { title: "X", bills: [fake.mandates["agenda-x"].bills[0]] } } }, { congress: 119, number: "H.R. 1" });
  ok(lone.includes("No other bill is tied to this reform yet."), "render: a reform with no sibling does not say so");
  const multi = BM.html(OUT, { congress: 119, number: "H.R. 4" });
  eq((multi.match(/data-pdx-bill-mandate="/g) || []).length, 2, "render: H.R. 4 should show both of its reforms");
  ok(multi.includes("2 People\u2019s Mandate reforms"), "render: the lede does not count the reforms");
  const civ = BM.reformsFor(OUT, { congress: 119, number: OUT.mandates["agenda-civics"].bills[0].cit })[0];
  ok(civ && civ.none && BM.html(OUT, { congress: 119, number: OUT.mandates["agenda-civics"].bills[0].cit }).includes("No bill found that would require a civics test"), "render: the honest no-bill note is lost");
}

// ── 4 · anchors on /mandate ────────────────────────────────────────────────
for (const key of Object.keys(OUT.mandates)) {
  const id = BM ? BM.anchor(key) : "";
  eq((MD.match(new RegExp(`<div id="${id}" class="agenda-card `, "g")) || []).length, 1, `anchor: ${key} → #${id} on exactly one card`);
  const card = MD.split(`id="${id}" class="agenda-card `)[1] || "";
  ok(card.slice(0, 6000).includes(`handleAgendaVote(this,'${key}','up')`), `anchor: #${id} is not the ${key} card`);
}
eq((MD.match(/id="reform-/g) || []).length, Object.keys(OUT.mandates).length, "anchor: a reform id on something that is not a card");
ok(/reform-\[a-z0-9\]\+\$\/\.test\(String\(location\.hash/.test(LANE) || /REFORM_HASH = \/\^#reform-\[a-z0-9\]\+\$\//.test(LANE), "anchor: mandate-lane.js does not load the bills for a #reform- link");

// ── 5 · loading ────────────────────────────────────────────────────────────
{
  const { log } = boot({ pathname: "/b/119/H.R.%207008" });
  eq(log.fetches.length, 0, "load: the file is fetched before the section is near the viewport");
  eq(log.observers.length, 1, "load: no IntersectionObserver on the section");
  eq(log.observers[0] && log.observers[0].o.rootMargin, "600px 0px", "load: the section is not watched a screen ahead");
  eq(log.inserted.length, 1, "load: the section is not placed after the Sponsors block");
  eq(log.inserted[0] && log.inserted[0].id, "pdx-bill-mandates", "load: wrong section id");
  const ob = log.observers[0];
  ob.cb([{ isIntersecting: false }]);
  eq(log.fetches.length, 0, "load: fetched while not intersecting");
  ob.cb([{ isIntersecting: true }]);
  eq(log.fetches.length, 1, "load: not fetched when the section arrives");
  eq(log.fetches[0], "/mandate-bills.json", "load: wrong source");
  await new Promise((r) => setTimeout(r, 20));
  ok(log.inserted[0] && /Reforms this touches/.test(log.inserted[0].innerHTML || ""), "load: the section is not filled once the file arrives");
  ok(log.inserted[0] && !("data-pending" in log.inserted[0].attrs), "load: still marked pending after filling");
}
{
  const { log } = boot({ pathname: "/b/119/H.R.%20999999" });
  log.observers[0].cb([{ isIntersecting: true }]);
  await new Promise((r) => setTimeout(r, 20));
  eq(log.removed, 1, "load: an unlisted bill's placeholder is not removed");
  ok(!(log.inserted[0].innerHTML || "").includes("Reforms this touches"), "load: an unlisted bill got the section");
}
{
  const { log } = boot({ pathname: "/b/2025GS/H.B.%20257" });
  eq(log.observers.length + log.fetches.length + log.inserted.length, 0, "load: a state sitting got a section");
}
{
  const { log } = boot({ pathname: "/b/119/H.R.%207008", seamAttrs: ["data-pdx-bill-empty"] });
  eq(log.observers.length + log.inserted.length, 0, "load: the empty document got a section");
}
{
  const { log } = boot({ pathname: "/b/119/H.R.%207008", sponsors: false });
  eq(log.appended.length, 1, "load: without a Sponsors block the section is not appended to <main>");
}
{
  const { win } = boot({ pathname: "/b/119/H.R.%207008" });
  // a failed fetch leaves the page as it was
  win.fetch = () => Promise.reject(new Error("offline"));
}

// ── 6 · wording ────────────────────────────────────────────────────────────
{
  const all = BM ? [...listed.keys()].map((k) => { const [c, ...r] = k.split("/"); return BM.html(OUT, { congress: +c, number: r.join("/") }); }).join("\n") : "";
  ok(/Mandate votes are momentum, not a record, and feed no score\./.test(all), "wording: the momentum line is missing");
  const stripped = all.replace(/feed no score/g, "");
  for (const w of [/\bscore/i, /\brank/i, /\bgrade/i, /\bupvote/i, /\bequity\b/i, /Utah-first/i, /\bvotes?: *\d/i]) ok(!w.test(stripped), `wording: ${w} appears in the section`);
  ok(!/mandate-up|data-up|agenda-vote/.test(SRC.replace(/\/\*[\s\S]*?\*\//g, "")), "wording: the script reads mandate vote counts");
}

// ── 7 · wiring ─────────────────────────────────────────────────────────────
ok(/<script defer src="\/bill-mandates\.js"><\/script>/.test(BILL), "wiring: bill.html does not load bill-mandates.js");
ok(/<script defer src="\/bill-cosponsors\.js"><\/script>/.test(BILL) && /<script defer src="\/bill-roll-calls\.js"><\/script>/.test(BILL), "wiring: the other bill sections lost their scripts");
ok(!/bill-mandates/.test(R("bill-detail.js")), "wiring: the panel script was touched");
ok(/\.pbm-reform/.test(BILL) && /overflow-wrap: anywhere/.test(BILL), "wiring: no phone-first styles");
{
  const sw = R("sw.js");
  const v = /const CACHE_VERSION = '(v\d+)'/.exec(sw);
  ok(v && new RegExp(`^// ${v[1]} - `, "m").test(sw), "wiring: sw.js has no changelog entry for its CACHE_VERSION");
  ok(/^\/\/ v637 - /m.test(sw), "wiring: no v637 changelog entry in sw.js");
}

if (failures.length) {
  console.error(`✗ bill mandates: ${passed} checks passed, ${failures.length} failed`);
  for (const f of failures) console.error("   ✗ " + f);
  process.exit(1);
}
console.log(`✓ bill mandates: ${passed} checks passed (${listed.size} bills on ${Object.keys(OUT.mandates).length} reforms, ${nBills} entries)`);
