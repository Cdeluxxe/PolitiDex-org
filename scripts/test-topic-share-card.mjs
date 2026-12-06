#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-topic-share-card.mjs — the TOPIC share card: a topic, every bill on file that touches it,
// split Supports / Opposes / Neutral, one plain line and one dated action per bill
// ─────────────────────────────────────────────────────────────────────────────
//   1. Data: topicShareData() returns the same bills, in the same groups, as the /i/<key> list.
//   2. Every plain line on a card is the ledger/effect line bill-official.json holds for that bill and
//      topic, never composed; a bill with none shows its title alone.
//   3. Every date on a card is the latest action date in bill-official.json (else the introduced
//      date) for that bill, labelled with the record's own words. A bill with no date shows none.
//   4. The short card never grows past 2400px and says how many bills it left out; a full list keeps
//      every bill, within the canvas limit.
//   5. Neutral: no score, grade, verdict or percentage; the footer address is the only address.
//   6. The button is on /i/<key> only when the topic has bills, and offers Short card / Full list.
//
//   node scripts/test-topic-share-card.mjs
// ─────────────────────────────────────────────────────────────────────────────
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const OFFICIAL = JSON.parse(R("bill-official.json"));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayOf = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}`; };

// ── the page's side: bill index + data function from the real files ────────
const win = { PDX_BILL_SEARCH: null };
const sandbox = {
  window: win,
  document: { getElementById() { return null; }, createElement() { return { style: {}, setAttribute() {}, addEventListener() {}, appendChild() {}, innerHTML: "" }; }, addEventListener() {}, body: { appendChild() {}, insertBefore() {} } },
  location: { hash: "", pathname: "/i/climate_action" },
  fetch: async (u) => ({ ok: /bill-official\.json/.test(u), json: async () => OFFICIAL }),
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(R("bill-search-index.js"), sandbox);
vm.runInContext(R("bill-topic-lines.js"), sandbox);
vm.runInContext(R("issue-file.js"), sandbox);
const F = win.PDXIssueFile, L = win.PDXBillTopicLines, ROWS = win.PDX_BILL_SEARCH;
ok(typeof F.topicShareData === "function" && Array.isArray(ROWS) && ROWS.length > 500 && L, "fixture: the data function, the bill index and the line rules loaded");
const data = (key) => new Promise((res) => F.topicShareData(key, res));

// ── the card's side: the real renderer ──────────────────────────────────────
const rwin = { location: { origin: "https://politidex.fyi" }, document: { readyState: "complete", addEventListener() {}, getElementById() { return null; }, createElement() { return { style: {}, setAttribute() {}, appendChild() {} }; }, head: { appendChild() {} } } };
rwin.window = rwin;
const rctx = vm.createContext(rwin);
vm.runInContext(R("issue-map.js"), rctx);
vm.runInContext(R("issue-colors.js"), rctx);
vm.runInContext(R("share-record-image.js"), rctx);
const SR = rwin.PDXShareRecordImage;
ok(SR && typeof SR.pickTopic === "function" && typeof SR.fromTopic === "function", "fixture: the renderer exposes the topic card and its picker");
const measure = (t, f) => t.length * (parseInt(/(\d+)px/.exec(f)[1], 10) * 0.45);
const cardOf = (d, mode) => { const rec = SR.normalize("topic", Object.assign({}, d, { mode }), "", {}); return { rec, plan: SR.plan(rec, measure) }; };

const keys = [...new Set(ROWS.flatMap((r) => r[5]))].sort();
let datesChecked = 0, sweptRows = 0, lineRows = 0, noLine = [], noDate = [], widest = 0, shortMax = 0, fullMax = 0, trimmedFull = 0;

// ── 1-5 · every topic that has bills ────────────────────────────────────────
for (const key of keys) {
  const d = await data(key);
  const list = F._topicRows(key, ROWS);
  eq(d.rows.length, list.length, `${key}: the card holds every bill the list holds`);
  const want = { s: 0, o: 0, n: 0 };
  list.forEach((h) => { want[h.dir === "s" ? "s" : h.dir === "o" ? "o" : "n"]++; });
  const got = { s: 0, o: 0, n: 0 };
  d.rows.forEach((h) => { got[h.dir === "s" ? "s" : h.dir === "o" ? "o" : "n"]++; });
  ok(want.s === got.s && want.o === got.o && want.n === got.n, `${key}: Supports/Opposes/Neutral counts match the list`);
  for (const r of d.rows) {
    sweptRows++;
    const id = `${r.sitting}|${r.number}`;
    // lines: from the ledger plains or the effect line, never composed
    const plains = OFFICIAL.plains?.[id]?.[key], fx = OFFICIAL.effects?.[id]?.[key];
    if (r.lines.length) {
      lineRows++;
      const srcText = [].concat(plains || [], fx || []).map((x) => (typeof x === "object" ? x.plain || x.p || x.title || "" : x)).join(" ");
      const strip = (t) => String(t).toLowerCase().replace(/\s*\([^)]*\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
      ok(strip(srcText).includes(strip(r.lines[0])), `${id} on ${key}: the line is in bill-official.json`);
    } else noLine.push(`${key} ${id}`);
    ok(!(r.lines.length && !(plains || fx)), `${id} on ${key}: no line without a source`);
    // date: latest action, else introduced
    const doc = OFFICIAL.docs[id], h = doc && doc.h || [];
    if (r.action) {
      const last = h[h.length - 1];
      const wantAct = last ? { label: last[1], date: last[0] } : { label: "Introduced", date: doc.o[1] };
      ok(r.action.label === wantAct.label && r.action.date === wantAct.date, `${id}: the date is the record's latest action (${JSON.stringify(r.action)} vs ${JSON.stringify(wantAct)})`);
    } else noDate.push(`${key} ${id}`);
  }
  for (const mode of ["short", "full"]) {
    const { rec, plan } = cardOf(d, mode), text = plan.texts.join("\n");
    // every date printed is exactly the one in the data; a bill with none prints none
    plan.shownRows.forEach((r) => {
      const src = d.rows.find((x) => x.number === r.number && x.sitting === r.sitting);
      if (src && src.action) { ok(r.when === `${src.action.label} · ${dayOf(src.action.date)}` && plan.texts.includes(r.when), `${key} ${mode}: ${r.number} prints its source date`); datesChecked++; }
      else { ok(r.when === "" , `${key} ${mode}: ${r.number} has no date on file and prints none`); }
    });
    eq(plan.texts.filter((t) => / · [A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(t)).length, plan.shownRows.filter((r) => r.when).length, `${key} ${mode}: one date per dated bill shown`);
    // a plain line is printed whole (never clipped), taken from the record
    plan.shownRows.forEach((r) => { if (r.line) { const flat = plan.texts.join(" ").replace(/\s+/g, " "); ok(flat.includes(r.line.slice(-30)), `${key} ${mode}: ${r.number}'s line is printed whole`); } });
    // sizes
    if (mode === "short") { ok(plan.H <= 2400, `${key} short: ${plan.H}px is within the 2400px cap`); shortMax = Math.max(shortMax, plan.H); }
    else { ok(plan.H <= 7200, `${key} full: ${plan.H}px is within the canvas limit`); fullMax = Math.max(fullMax, plan.H); if (plan.hidden) trimmedFull++; }
    if (plan.hidden) ok(/\+\d+ more bills? \(/.test(text), `${key} ${mode}: says how many bills it left out`);
    else eq(plan.shown, rec.rows.length, `${key} ${mode}: shows every bill when nothing is left out`);
    if (mode === "full" && !plan.hidden) eq(plan.shown, rec.rows.length, `${key} full: every bill is on the card`);
    // neutral, and one address
    const addrs = (text.match(/politidex\.fyi\/[\w/_-]+/gi) || []);
    ok(addrs.every((a) => a === `politidex.fyi/i/${key}`), `${key} ${mode}: the only address is politidex.fyi/i/${key}`);
    ok(!/https?:|www\./i.test(text), `${key} ${mode}: no link on the card`);
    // no bill listed twice, none in two groups
    const seen = new Set(); rec.rows.forEach((r) => { const k = r.sitting + "|" + r.number; ok(!seen.has(k), `${key}: ${k} once`); seen.add(k); });
  }
}
ok(sweptRows > 900, `fixture: swept ${sweptRows} bill rows across ${keys.length} topics`);
ok(datesChecked > 1000, `fixture: ${datesChecked} printed dates checked against the record`);
ok(lineRows > 300, `fixture: ${lineRows} rows have a plain line`);

// ── a live-sized topic: the served index holds hundreds of bills a topic, most Neutral, with no line or date ──
{
  const rows = [];
  for (let i = 0; i < 4; i++) rows.push({ sitting: "119", number: "H.R. " + (100 + i), title: "Supporting bill " + i, dir: "s", lines: ["Funded a program for clean energy projects in rural towns."], action: { label: "Became law", date: "2025-07-04" } });
  for (let i = 0; i < 11; i++) rows.push({ sitting: "119", number: "S. " + (200 + i), title: "Opposing bill " + i, dir: "o", lines: ["Repealed a tax credit."], action: { label: "Passed the House", date: "2025-03-04" } });
  for (let i = 0; i < 159; i++) rows.push({ sitting: i % 2 ? "118" : "119", number: "H.R. " + (3000 + i), title: "A long official title for a neutral bill number " + i + " that runs on for a while", dir: "", lines: [], action: null });
  for (const mode of ["short", "full"]) {
    const { rec, plan } = cardOf({ key: "climate_action", rows }, mode), t = plan.texts.join("\n");
    ok(plan.H <= (mode === "short" ? 2400 : 7200), `live-sized ${mode}: ${plan.H}px is within the cap`);
    const sh = plan.shownRows;
    if (mode === "full") ok(sh.filter((r) => r.dir === "s").length === 4 && sh.filter((r) => r.dir === "o").length === 11, "live-sized full: every Supports and Opposes bill is on the card");
    else ok(sh.some((r) => r.dir === "s") && sh.some((r) => r.dir === "o") && !sh.some((r) => r.dir === ""), "live-sized short: both sides are on the card, ahead of the Neutral pile");
    ok(sh.length + plan.hidden === 174 && plan.hidden > 0 && /\+\d+ more bills/.test(t), `live-sized ${mode}: the rest are counted ("+${plan.hidden} more")`);
    ok(!sh.some((r) => r.dir === "" && r.when), `live-sized ${mode}: a bill with no date on file prints none`);
    ok(/174 BILLS ON FILE/.test(t) && /4 SUPPORT/.test(t) && /11 OPPOSE/.test(t) && /159 NEUTRAL/.test(t), `live-sized ${mode}: the counts cover the whole list`);
    if (mode === "full") ok(sh.length > 20, "live-sized full: lists as many as fit");
  }
}

// ── a topic with no bills: no card, no button ──────────────────────────────
{
  const d = await data("death_penalty");
  eq(d.rows.length, 0, "death_penalty: has no bills on file (so it has no card to share)");
  win.PDXShareLinks = { topicCardButtonHtml: (k) => `<button data-pdx-tcard="${k}"></button>` };
  const empty = F._topicBills("death_penalty", ROWS);
  ok(!/data-pdx-tcard/.test(empty), "a topic with 0 bills prints no Share button");
  const full = F._topicBills("climate_action", ROWS);
  ok(/data-pdx-tcard="climate_action"/.test(full) && /pdxif-topics-head/.test(full), "a topic with bills prints the Share button beside its heading");
  ok(full.indexOf("data-pdx-tcard") < full.indexOf("pdxif-topics-group"), "the button comes before the lists");
  win.PDXShareLinks = undefined;
  ok(!/data-pdx-tcard/.test(F._topicBills("climate_action", ROWS)), "without the share module no button prints and the list is unchanged");
}

// ── dates: a bill with none on file shows none; one with only an introduction shows that ──
{
  const base = { sitting: "119", number: "H.R. 7", title: "A test bill", dir: "s", lines: ["Funded a thing."] };
  const withNone = SR.fromTopic({ key: "climate_action", rows: [Object.assign({}, base, { action: null })], mode: "full" });
  eq(withNone.rows[0].when, "", "no date on file: nothing is printed");
  const bad = SR.fromTopic({ key: "climate_action", rows: [Object.assign({}, base, { action: { label: "Passed the House", date: "not a date" } })], mode: "full" });
  eq(bad.rows[0].when, "", "an unreadable date is never printed");
  const intro = SR.fromTopic({ key: "climate_action", rows: [Object.assign({}, base, { action: { label: "Introduced", date: "2025-01-09" } })], mode: "full" });
  eq(intro.rows[0].when, "Introduced · Jan 9, 2025", "an introduced-only bill reads 'Introduced · Jan 9, 2025'");
  const none = Object.keys(OFFICIAL.docs).filter((id) => !(OFFICIAL.docs[id].h || []).length && !(OFFICIAL.docs[id].o || [])[1]);
  console.log(`   bills with no date on file anywhere: ${none.length}${none.length ? " — " + none.slice(0, 8).join(", ") : ""}`);
}

// ── neutral: the card's own words carry no score, grade, verdict or percentage ──
{
  const rows = ["s", "o", ""].map((dir, i) => ({ sitting: "119", number: "H.R. " + (i + 1), title: "A test bill", dir, lines: ["Funded a thing."], action: { label: "Passed the House", date: "2025-03-04" } }));
  const { plan } = cardOf({ key: "climate_action", rows }, "short");
  const t = plan.texts.join("\n");
  ok(!/\bscore\b|\bgrade\b|\bverdict\b|\d\s?%|\bgood\b|\bbad\b|\bwin\b|\bloss\b|\bbest\b|\bworst\b/i.test(t), "the card's own words carry no score, grade, verdict or percentage");
  ok(/Passed the House · Mar 4, 2025/.test(t), "a date reads 'Passed the House · Mar 4, 2025'");
}

// ── ordering and the short card's choice ────────────────────────────────────
{
  const d = await data("climate_action");
  const { rec, plan } = cardOf(d, "short");
  const fed = (r) => /^\d+$/.test(r.sitting);
  const order = rec.rows.map((r) => (fed(r) ? 1 : 0));
  ok(order.every((v, i) => i === 0 || order[i - 1] >= v), "federal bills come before Utah sessions");
  const fedRows = rec.rows.filter(fed).map((r) => +r.sitting);
  ok(fedRows.every((v, i) => i === 0 || fedRows[i - 1] >= v), "newest Congress first");
  ok(plan.shown < rec.rows.length && plan.hidden === rec.rows.length - plan.shown, "the short card leaves bills out and counts them");
  const t = plan.texts.join("\n");
  const sup = plan.ops.filter((o) => o.op === "panel" && o.accent === "#4fd6b3").length, opp = plan.ops.filter((o) => o.op === "panel" && o.accent === "#ff9d84").length;
  ok(sup === 1 && opp === 1, "Supports is teal and Opposes is coral, the colours the page already uses");
  ok(/TOPIC/.test(t) && /SUPPORTS/.test(t) && /OPPOSES/.test(t) && /SOURCE/.test(t) && /politidex\.fyi\/i\/climate_action/.test(t), "the card names the topic, both sides, its source and its page");
  // a short card keeps both sides on it
  ok(plan.texts.includes("SUPPORTS") && plan.texts.includes("OPPOSES"), "a capped card keeps both sides");
  eq(SR.fileName(rec), "politidex-topic-climate-action-card.png", "short file name");
  eq(SR.fileName(cardOf(d, "full").rec), "politidex-topic-climate-action-full-card.png", "full file name");
}

// ── the header wears the topic family's colours, not the generic eyebrow/teal ──
{
  const rows = ["s", "o", ""].map((dir, i) => ({ sitting: "119", number: "H.R. " + (i + 1), title: "A test bill", dir, lines: ["Funded a thing."], action: { label: "Passed the House", date: "2025-03-04" } }));
  const samples = [
    ["climate_action", "Climate & Energy"],
    ["healthcare", "Healthcare Costs & Access"],
    ["lower_taxes", "Spending, Debt & Waste"]
  ];
  const inks = new Set();
  for (const [key, famLabel] of samples) {
    const tok = rwin.PDXIssueColors.getIssueColor(key);
    ok(tok && tok.mapped && tok.color && tok.ink, key + ": the family token is mapped");
    inks.add(String(tok.ink).toUpperCase());
    const { plan } = cardOf({ key, rows }, "short");
    const t = plan.texts.join("\n");
    const eyebrow = plan.ops.find((o) => o.op === "text" && String(o.t).toUpperCase() === ("TOPIC · " + famLabel).toUpperCase());
    ok(eyebrow && String(eyebrow.color).toUpperCase() === String(tok.ink).toUpperCase(), key + ": eyebrow uses the family ink, not the generic #7596c0");
    const titleOps = plan.ops.filter((o) => o.op === "text" && /118px|92px/.test(o.font || "") && String(o.font || "").includes("Bebas Neue"));
    ok(titleOps.length && titleOps.every((o) => String(o.color).toUpperCase() === String(tok.ink).toUpperCase()), key + ": the big title is in the family ink, not white");
    const topicPill = plan.ops.find((o) => o.op === "pill" && o.y === 64);
    ok(topicPill && String(topicPill.line).toUpperCase() === String(tok.color).toUpperCase() && topicPill.fill === tok.soft, key + ": the TOPIC pill stroke and fill are the family colour");
    const topicWord = plan.ops.find((o) => o.op === "text" && o.t === "TOPIC" && o.y === 99);
    ok(topicWord && String(topicWord.color).toUpperCase() === String(tok.ink).toUpperCase(), key + ": the TOPIC pill text is the family ink");
    const glows = plan.ops.filter((o) => o.op === "glow");
    const rgb = String(tok.color).replace("#", "").match(/../g).map((h) => parseInt(h, 16)).join(",");
    ok(glows.length >= 2 && glows.every((o) => o.rgb === rgb), key + ": the header glow is the family colour, not the generic teal");
    ok(!glows.some((o) => o.rgb === "96,165,250"), key + ": the leftover generic blue glow is gone");
    ok(plan.ops.some((o) => o.op === "rect" && String(o.fill).toUpperCase() === String(tok.color).toUpperCase() && o.w === 8), key + ": a family-colour rail sits beside the title");
    const sup = plan.ops.filter((o) => o.op === "panel" && o.accent === "#4fd6b3").length;
    const opp = plan.ops.filter((o) => o.op === "panel" && o.accent === "#ff9d84").length;
    ok(sup === 1 && opp === 1, key + ": SUPPORT / OPPOSE stay teal and coral");
    ok(!plan.overflow, key + ": the themed header still fits");
    ok(/TOPIC/.test(t) && /SUPPORTS/.test(t) && /OPPOSES/.test(t), key + ": labels are unchanged");
  }
  ok(inks.size === 3, "climate, healthcare and taxes use three different family inks");
}

// ── wiring ──────────────────────────────────────────────────────────────────
{
  const SL = R("share-links.js"), IF = R("issue-file.js"), SRI = R("share-record-image.js");
  ok(/function topicCardButtonHtml/.test(SL) && /API\.topicCardButtonHtml = topicCardButtonHtml/.test(SL) && /R\.pickTopic/.test(SL), "share-links.js owns the topic button and opens the picker");
  ok(/data-pdx-tcard/.test(SL) && /addEventListener\('click', onTopicCardTap, true\)/.test(SL), "the topic button is taken in the capture phase like the bill button");
  ok(/Short card/.test(SRI) && /Full list/.test(SRI) && /pickTopic: pickTopic/.test(SRI), "the picker offers Short card and Full list");
  ok(/Copy link/.test(SRI) && /offerLink/.test(SRI) && /copyTopicLink/.test(SRI), "the picker can also copy the page link, and does so when there is no picture card");
  ok(/topicCardButtonHtml/.test(IF), "the /i/ list prints the button through share-links.js");
  ok(/openTopicCardPicker/.test(IF) && /Image or link/.test(IF) && /Open in Desk/.test(IF), "the issue-page SHARE jump opens the topic picker and the labels are plain words");
  ok(/R\.pickTopic\(String\(key\), btn \|\| null, opts \|\| null\)/.test(SL), "share-links.js forwards the offerLink option to pickTopic");
  const html = (f) => R(f);
  for (const f of fs.readdirSync(ROOT).filter((x) => x.endsWith(".html"))) ok(!/share-record-image\.js/.test(html(f)), `${f}: the renderer is still loaded on demand only`);
}

if (failures.length) {
  console.error(`\n✗ topic share card: ${failures.length} of ${passed + failures.length} checks failed`);
  failures.slice(0, 60).forEach((f) => console.error("  - " + f));
  process.exit(1);
}
console.log(`✓ topic share card: ${passed} checks passed — ${datesChecked} printed dates match the record; ${sweptRows} bill rows over ${keys.length} topics; short cards ≤ ${shortMax}px, full lists ≤ ${fullMax}px`);
