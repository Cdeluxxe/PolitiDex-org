#!/usr/bin/env node
// Bill share card: the upgraded WHERE IT STANDS block (real status headline, chamber vote chips,
// milestone trail) and the abbreviation-safe sentence clipper that cut topic lines at "Sec.".
//   node scripts/test-bill-share-stands.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const failures = []; let passed = 0;
const ok = (c, m) => { c ? passed++ : failures.push(m); };
const measure = (t, f) => t.length * (parseInt(/(\d+)px/.exec(f)[1], 10) * 0.5);

const docs = JSON.parse(read("db/bill-docs.json")).docs;
const curated = JSON.parse(read("share-bill-cards.json")).cards;
const records = JSON.parse(read("db/bill-record.json"));
const official = JSON.parse(read("bill-official.json"));
const shareIndex = JSON.parse(read("db/share-index.json"));

// Boot the renderer with a fetch stub serving the repo's own db/bill-docs.json and share-bill-cards.json.
function boot(opts = {}) {
  const win = { location: { origin: "https://politidex.fyi" } };
  win.window = win;
  win.fetch = (url) => {
    const u = String(url);
    if (/db\/bill-docs\.json/.test(u)) {
      if (opts.docsFail) return Promise.reject(new Error("offline"));
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ docs }) });
    }
    if (/share-bill-cards\.json/.test(u)) return Promise.resolve({ ok: true, json: () => Promise.resolve({ cards: opts.cards || curated }) });
    if (/db\/bill-record\.json/.test(u)) return Promise.resolve({ ok: true, json: () => Promise.resolve(records) });
    if (/bill-official\.json/.test(u)) return Promise.resolve({ ok: true, json: () => Promise.resolve(official) });
    if (/db\/share-index\.json/.test(u)) return Promise.resolve({ ok: true, json: () => Promise.resolve(shareIndex) });
    return Promise.resolve({ ok: false, json: () => Promise.resolve(null) });
  };
  const ctx = vm.createContext(win);
  vm.runInContext(read("share-record-image.js"), ctx);
  return win.PDXShareRecordImage;
}
const R = boot();

// ── Abbreviation-safe clipSentence ───────────────────────────────────────────────────────────
const provisions = [
  ["SNAP state cost share delayed to fiscal year 2030", "Title IV, Sec. 4102: Sec. 4102 changes 7 U.S.C. 2013(a)(2)(B) so the state share of SNAP benefit costs, set by each state's payment error rate, starts in fiscal year 2030 instead of 2028. Work requirements are not changed by this section."],
  ["Pesticide registration review deadline moved to 2031", "Title X, Sec. 10204: Sec. 10204 amends section 711 of the Pesticide Registration Improvement Act of 2022 by striking 2026 and inserting 2031, giving EPA five more years to finish its first registration reviews of pesticides."],
  ["Foreign farmland disclosure (AFIDA) tightened", "Title XII, Secs. 12401-12404: Sec. 12401 has USDA share foreign farmland reports with CFIUS, Sec. 12402 adds leases to AFIDA reporting, Sec. 12403 orders a report on farmland buying by state sponsors of terrorism and certain other countries, and Sec. 12404 sets up one public database of foreign land ownership. The bill has no ban on purchases."],
  ["Hemp crops tested for total THC", "Title X, Sec. 10005(a): Sec. 10005(a) changes hemp plan testing from delta-9 THC to total THC, counting THCA, and makes growers say whether they grow only industrial hemp, which narrows what counts as legal hemp."]
];
const farmDetail = (status = "pending") => ({
  measure: { id: 1059, congress: 119, number: "H.R. 11270", title: "Farm, Food, and National Security Act", status, source: { url: "https://www.congress.gov/bill/119th-congress/house-bill/11270", label: "Congress.gov" } },
  provisions: provisions.map(([label, description], i) => ({ label, description, issueKey: ["snap_benefits", "pesticide_rules", "foreign_farmland_ownership", "cannabis_reform"][i], source: { url: "https://www.govinfo.gov/content/pkg/BILLS-119hr11270eh/html/BILLS-119hr11270eh.htm" } })),
  rollcalls: [
    { chamber: "senate", rollNumber: 317, voteDate: "2026-12-18T15:03:00.000Z", question: "On Passage of the Bill H.R. 11270", actionType: "passage", result: "Bill Passed", totals: { nay: 9, yea: 88 } },
    { chamber: "senate", rollNumber: 315, voteDate: "2026-12-17T16:00:00.000Z", question: "On the Cloture Motion H.R. 11270", actionType: "cloture", result: "Cloture Motion Agreed to", totals: { nay: 7, yea: 92 } },
    { chamber: "house", rollNumber: 355, voteDate: "2026-12-11T15:53:00.000Z", question: "On Passage", actionType: "passage", result: "Passed", totals: { nay: 43, yea: 376 } }
  ],
  issues: []
});
{
  const p = R.billPayloadFromDetail(farmDetail());
  ok(p.rows.length === 4, "farm bill payload has its 4 sourced provision rows");
  ok(p.rows.every((r) => !/\bSecs?\.$/.test(r.text)), "no topic line is cut right after 'Sec.' or 'Secs.'");
  ok(/Title IV, Sec\. 4102: Sec\. 4102 changes 7 U\.S\.C\. 2013/.test(p.rows[0].text), "SNAP row keeps 'Sec. 4102' and 'U.S.C. 2013'");
  ok(/Title X, Sec\. 10204: Sec\. 10204 amends/.test(p.rows[1].text), "pesticide row keeps 'Sec. 10204'");
  ok(/Title XII, Secs\. 12401-12404: Sec\. 12401/.test(p.rows[2].text), "farmland row keeps 'Secs. 12401-12404'");
  ok(/Title X, Sec\. 10005\(a\): Sec\. 10005\(a\) changes/.test(p.rows[3].text), "hemp row keeps 'Sec. 10005(a)'");
  ok(p.rows.every((r) => r.text.length <= 171), "clipped rows stay within the row limit");
}
const fs = R._firstSentence;
ok(fs("Under Sec. 12 the rule changes. Next one.") === "Under Sec. 12 the rule changes.", "firstSentence: 'Sec.' is not a sentence end");
ok(fs("Under Secs. 12-14 the rule changes. Next.") === "Under Secs. 12-14 the rule changes.", "firstSentence: 'Secs.' is not a sentence end");
ok(fs("The House passed H.R. 11270 on Dec. 11 by 376-43. The Senate followed.") === "The House passed H.R. 11270 on Dec. 11 by 376-43.", "firstSentence: 'H.R.' and 'Dec.' are not sentence ends");
ok(fs("It amends 7 U.S.C. 2013 and S. 100 today. Later.") === "It amends 7 U.S.C. 2013 and S. 100 today.", "firstSentence: 'U.S.C.' and 'S.' are not sentence ends");
ok(fs("Rep. Smith and Sen. Jones spoke with Dr. Lee of Acme Inc. about it. End.") === "Rep. Smith and Sen. Jones spoke with Dr. Lee of Acme Inc. about it.", "firstSentence: Rep./Sen./Dr./Inc. are not sentence ends");
ok(fs("Roll no. 355 passed. Next.") === "Roll no. 355 passed.", "firstSentence: 'no.' is not a sentence end");
ok(fs("Costs rose 2.5 percent last year. Next.") === "Costs rose 2.5 percent last year.", "firstSentence: a decimal point is not a sentence end");
ok(fs("It passed the House. Then the Senate.") === "It passed the House.", "firstSentence: a real sentence end still ends the sentence");
ok(fs("Did it pass? Yes.") === "Did it pass?", "firstSentence: '?' ends a sentence");
ok(R._clipSentence("Short text.", 170) === "Short text.", "clipSentence: short text is unchanged");
{
  const long = "A plain first sentence that is long enough to stand alone as the row text. " + "word ".repeat(60);
  ok(R._clipSentence(long, 170) === "A plain first sentence that is long enough to stand alone as the row text.", "clipSentence: still cuts at a real first sentence that fits");
}

// ── WHERE IT STANDS: record alone ────────────────────────────────────────────────────────────
{
  const d = farmDetail("pending");
  const st = R.standsFromDetail(d);
  ok(st && st.st === "passed_both" && st.headline === "Passed both chambers — not yet law", "record alone: stale API 'pending' gives way to recorded House + Senate passage");
  ok(st.votes.some((v) => v.chamber === "House" && v.tally === "376\u201343") && st.votes.some((v) => v.chamber === "Senate" && v.tally === "88\u20139"), "record alone: tallies read from totals.{yea,nay} (House 376-43, Senate 88-9)");
  ok(!st.votes.some((v) => v.tally === "92\u20137"), "record alone: a cloture vote is never shown as the Senate passage tally");
  const p = R.billPayloadFromDetail(d);
  ok(p.stands && p.stands.headline === "Passed both chambers — not yet law", "provision card payload carries the resolved stands");
  const onlyHouse = farmDetail("pending"); onlyHouse.rollcalls = onlyHouse.rollcalls.filter((r) => r.chamber === "house");
  ok(R.standsFromDetail(onlyHouse).headline === "Passed the House — not law", "record alone: House passage only → Passed the House");
  const none = farmDetail("pending"); none.rollcalls = [];
  ok(R.standsFromDetail(none).headline === "Pending — no final action yet", "record alone: no passage recorded → pending words stay");
  const legacy = farmDetail("pending"); legacy.rollcalls = [{ chamber: "house", voteDate: "2026-12-11", question: "On Passage", result: "Passed", yeaCount: 376, nayCount: 43 }];
  ok(R.standsFromDetail(legacy).votes[0].tally === "376\u201343", "record alone: older yeaCount/nayCount shape still read");
}

// ── WHERE IT STANDS: bill page document ──────────────────────────────────────────────────────
{
  const st = R.standsFromDoc(docs["119|H.R. 11270"], R.standsFromDetail(farmDetail("pending")));
  ok(st.headline === docs["119|H.R. 11270"].sl && st.headline === "Enacted — became law" && st.group === "enacted", "doc: H.R. 11270 headline is the page's own status words, enacted group");
  ok(st.votes.map((v) => v.chamber + " " + v.result + " " + v.tally + " " + v.date).join(" | ") === "House Passed 376\u201343 Dec 11, 2026 | Senate Passed 88\u20139 Dec 18, 2026", "doc: House and Senate vote chips with tallies and dates");
  ok(st.steps.map((s) => s.label + (s.tally ? " [" + s.tally + "]" : "") + " " + s.fullDate).join(" → ") === "Introduced in the House Dec 9, 2026 → Passed the House [376\u201343] Dec 11, 2026 → Passed the Senate [88\u20139] Dec 18, 2026 → Presented to the President Dec 18, 2026 → Signed into law Dec 23, 2026", "doc: milestone trail uses the page's own step words, vote pills and full dates");
  ok(st.steps.map((s) => s.tone).join(",") === "neutral,support,support,support,support", "doc: timeline dot colours follow the page (introduced = gray, passage/presented/signed = green)");
  const stalePage = Object.assign({}, docs["119|H.R. 11270"], { st: "pending", sl: "Pending — no final action yet" });
  const st2 = R.standsFromDoc(stalePage, null);
  ok(st2.headline === "Passed both chambers — not yet law" && st2.group === "passed", "doc: a stale 'pending' page status never overrides passage recorded in its history");
  const hr1 = R.standsFromDoc(docs["119|H.R. 1"], null);
  ok(hr1.group === "enacted" && hr1.steps.some((s) => s.label === "Passed the House" && s.tally === "215\u2013214") && hr1.steps.some((s) => /Became law/.test(s.label)), "doc: H.R. 1 enacted, trail keeps House passage and Became law");
  const hr185 = R.standsFromDoc(docs["119|H.R. 185"], null);
  ok(hr185.votes.some((v) => v.result === "Override passed" && v.tally === "415\u20135") && hr185.steps.some((s) => /Vetoed/.test(s.label)), "doc: H.R. 185 veto override tallies and veto step");
  let pendingWithPassage = 0, tooMany = 0;
  for (const k of Object.keys(docs)) {
    const s = R.standsFromDoc(docs[k], null);
    if (!s) continue;
    if (/^pending/i.test(s.headline) && s.votes.some((v) => v.result !== "Failed")) pendingWithPassage++;
    if (s.steps.length > 6) tooMany++;
  }
  ok(pendingWithPassage === 0, "doc: across all bill pages, no 'Pending' headline sits over recorded passage");
  ok(tooMany === 0, "doc: every milestone trail has at most 6 steps");
}

// ── payloadFor: doc overlay, curated preservation ────────────────────────────────────────────
{
  const p = await R.payloadFor({ sitting: "119", number: "H.R. 11270" }, farmDetail("pending"));
  ok(p && !p.snapshot && p.stands && p.stands.headline === "Enacted — became law" && p.stands.steps.length === 5, "payloadFor: provision card gets the bill page's status, votes and history");
  const rec = R.billRecord(p, "");
  const plan = R.plan(rec, measure);
  const T = plan.texts.join(" | ");
  ok(plan.texts.includes("WHERE IT STANDS") && plan.texts.includes("STATUS") && plan.texts.includes("Enacted — became law"), "card: WHERE IT STANDS prints the page-style status pill (STATUS + the page's status words)");
  ok(!plan.texts.some((t) => /^Pending\.?$/i.test(t)) && !plan.texts.includes("PASSED BOTH CHAMBERS — NOT YET LAW"), "card: no stale 'Pending.' and no old all-caps status headline");
  ok(plan.texts.includes("HOUSE") && plan.texts.includes("SENATE") && plan.texts.filter((t) => t === "376\u201343").length >= 2 && plan.texts.filter((t) => t === "88\u20139").length >= 2, "card: At-a-Glance House 376-43 and Senate 88-9 chips, repeated as timeline vote pills");
  ok(plan.ops.filter((o) => o.op === "rect" && o.fill === "#4ade80").length >= 2 && plan.ops.filter((o) => o.op === "rect" && o.fill === "#f87171").length >= 2, "card: each chamber chip carries the page's green yea / red nay split bar");
  ok(plan.texts.includes("HISTORY · FROM THE OFFICIAL RECORD") && plan.texts.includes("DEC. 9, 2026") && plan.texts.includes("Introduced in the House") && plan.texts.includes("Passed the House") && plan.texts.includes("Passed the Senate"), "card: history timeline mirrors the page (heading, full dates, step words)");
  const dots = plan.ops.filter((o) => o.op === "dot" && o.r === 8).map((o) => o.fill);
  ok(dots.join(",") === "#7f93b3,#4ade80,#4ade80,#4ade80,#4ade80", "card: timeline step dots are gray for introduction and green for passage/presented/signed, like the page's step nodes");
  // Drawn lines may wrap right after "Sec.", so rejoin them before checking the section numbers survived.
  const joined = plan.texts.join(" ").replace(/\s+/g, " ");
  ok(!/\bSecs?\.\s*…/.test(joined), "card: no topic text is cut off at 'Sec.' or 'Secs.'");
  ok(/Sec\. 4102/.test(joined) && /Sec\. 10204/.test(joined) && /Secs\. 12401-12404/.test(joined) && /Sec\. 10005\(a\)/.test(joined), "card: section numbers are drawn");
  ok(!plan.overflow, "card: H.R. 11270 renders without overflow (H=" + plan.H + ")");

  const offline = boot({ docsFail: true });
  const p2 = await offline.payloadFor({ sitting: "119", number: "H.R. 11270" }, farmDetail("pending"));
  ok(p2 && p2.stands && p2.stands.headline === "Passed both chambers — not yet law", "payloadFor: without the page document, recorded passage still beats stale 'pending'");

  for (const key of ["119/H.R. 1", "119/S. 5653"]) {
    const [s, n] = key.split("/");
    const c = await R.payloadFor({ sitting: s, number: n }, null);
    const { leadSponsor, mastStatus, mastVotes, docket, mastOverview, ...rest } = c;
    ok(JSON.stringify(rest) === JSON.stringify(curated[key]) && !c.stands, "curated card " + key + " is returned unchanged apart from the masthead facts (hand-checked WHERE IT STANDS lines kept)");
    ok(typeof leadSponsor === "string" && leadSponsor.startsWith("Sponsor · ") && typeof mastOverview === "string" && mastOverview.length > 0, "curated card " + key + " gains a sponsor line and a masthead overview");
  }
  const staleCurated = { "119/H.R. 11270": { congress: "119", number: "H.R. 11270", title: "Farm Bill", rows: [{ key: "farm_programs", text: "Farm programs.", src: ["https://www.govinfo.gov/x"] }], outcomes: [{ label: "STATUS", text: "Pending." }], outcomesLabel: "WHERE IT STANDS", sources: [] } };
  const rc = boot({ cards: staleCurated });
  const c2 = await rc.payloadFor({ sitting: "119", number: "H.R. 11270" }, null);
  ok(c2.stands && c2.stands.headline === "Enacted — became law" && c2.outcomes.length === 0, "curated card whose only status line is a stale 'Pending.' is refreshed from the bill page");
}


// ── Page-mirror masthead: engraved frame, PDX mini-logo (Option D), sponsor line, overview, footer QR ─────
{
  const p = await R.payloadFor({ sitting: "119", number: "H.R. 11270" }, farmDetail("pending"));
  ok(p.leadSponsor === "Sponsor · Rep. Glenn Thompson (R-PA-15) · House", "sponsor: H.R. 11270 lead sponsor line has name, party, state-district and chamber (" + p.leadSponsor + ")");
  const rec = R.billRecord(p, "");
  const plan = R.plan(rec, measure);
  const mast = plan.ops.find((o) => o.op === "masthead");
  const mark = plan.ops.find((o) => o.op === "pdxmark");
  ok(mast && mast.tier === "tier3" && mast.bw === 42, "masthead: Tier 3 (enacted) ornate gold filigree frame is drawn with its 42px border width");
  ok(!plan.ops.some((o) => o.op === "seal"), "masthead: the Capitol seal is replaced by the PDX mini-logo");
  ok(mark && mast && mark.y > mast.y && mark.y + mark.size < mast.y + mast.h && Math.abs(mark.x + mark.size / 2 - 540) < 1, "masthead: PDX gold-pillar mini-logo sits centered inside the engraved frame");
  const docketOp = plan.ops.find((o) => o.op === "text" && /^119TH CONGRESS · U\.S\. HOUSE OF REPRESENTATIVES · H\.R\. 11270$/.test(o.t));
  ok(docketOp && mark && docketOp.y > mark.y && docketOp.y < mark.y + mark.size + 24, "masthead: docket line is drawn directly under the PDX mini-logo");
  ok(docketOp && / 16\.8px /.test(docketOp.font) && Math.abs(docketOp.ls - 2.94) < 0.001, "masthead: docket line is scaled to 70% (16.8px, 2.94 spacing) so the bill number stays dominant");
  const identOp = plan.ops.find((o) => o.op === "text" && o.t === "H.R. 11270");
  ok(identOp && docketOp && parseFloat(identOp.font.match(/(\d+(?:\.\d+)?)px/)[1]) > parseFloat(docketOp.font.match(/(\d+(?:\.\d+)?)px/)[1]) * 3, "masthead: the bill number stays far larger than the docket line");
  const statusPill = plan.ops.find((o) => o.op === "pill" && o.y < mast.y && o.y > 150);
  ok(statusPill && statusPill.y + statusPill.h <= mast.y, "masthead: status pill sits above the engraved frame, clear of the corner filigree");
  const idx = (t) => plan.texts.indexOf(t);
  const spIdx = plan.texts.findIndex((t) => /^Sponsor · /.test(t));
  const titleIdx = plan.texts.findIndex((t) => /^Farm, Food/.test(t));
  ok(spIdx > titleIdx && titleIdx >= 0, "masthead: sponsor line is drawn under the bill title");
  const ov = p.mastOverview;
  ok(/^Would expand USDA rural child care/.test(ov) && !/\bSecs?\.$/.test(ov) && !/…/.test(ov), "overview: H.R. 11270 overview is built from the page's plain topic lines (" + ov + ")");
  ok(!/House passed it/.test(ov), "overview: trailing vote tallies are stripped from topic lines");
  const ovTexts = plan.texts.filter((t) => ov.startsWith(t.slice(0, 20)) || ov.includes(t));
  ok(plan.texts.some((t) => /^Would expand USDA rural child care/.test(t)), "overview: the overview sentence is drawn inside the masthead");
  ok(!plan.texts.some((t) => /…$/.test(t) && /Would|renew/.test(t)), "overview: the drawn overview is not cut with an ellipsis");
  const whats = idx("WHAT'S IN IT");
  const ovIdx = plan.texts.findIndex((t) => /^Would expand USDA rural child care/.test(t));
  ok(ovIdx > spIdx && ovIdx < whats, "overview: sits between the sponsor line and WHAT'S IN IT");
  ok(!plan.texts.some((t) => /^\+\d+ more topic/.test(t)), "card: H.R. 11270 still shows all six topic rows");
  ok(!plan.overflow, "card: H.R. 11270 with masthead, overview and QR has no overflow (H=" + plan.H + ")");

  const qr = plan.ops.find((o) => o.op === "qr");
  ok(qr && qr.url === "https://politidex.fyi/b/119/H.R.%2011270", "qr: encodes the bill's canonical politidex.fyi/b URL (" + (qr && qr.url) + ")");
  ok(qr && qr.w >= 110 && qr.w <= 140 && qr.x + qr.w <= 1080 - 64 && qr.x > 540, "qr: ~124px code sits in the bottom-right footer pocket");
  const footTexts = plan.ops.filter((o) => o.op === "text" && qr && o.y > qr.y - 10 && o.y < qr.y + qr.w + 10);
  ok(footTexts.every((o) => o.x + measure(o.t, o.font) < qr.x), "qr: footer text stays left of the QR code");
  ok(qr && qr.y + qr.w <= plan.H, "qr: code stays on the canvas");

  // QR encoder correctness: structural checks (finder patterns, timing, format) and known size.
  const q = R.qrEncode("https://politidex.fyi/b/119/H.R.%2011270");
  ok(q && q.size === q.version * 4 + 17 && q.modules.length === q.size, "qr: matrix size matches its version");
  const finderOk = q.modules[0][0] === 1 && q.modules[1][1] === 0 && q.modules[3][3] === 1 && q.modules[0][q.size - 1] === 1 && q.modules[q.size - 1][0] === 1;
  ok(finderOk, "qr: finder patterns are placed in three corners");
  ok(q.modules[6][8] === 1 && q.modules[6][9] === 0, "qr: timing pattern alternates");
  ok(R.qrEncode("x".repeat(300)) === null, "qr: text beyond version 10 capacity returns null instead of a broken code");

  const s5 = await R.payloadFor({ sitting: "119", number: "S. 5653" }, null);
  ok(s5.leadSponsor === "Sponsor · Sen. Shelley Moore Capito (R-WV) · Senate", "sponsor: curated Senate sponsor gets party and state from its own sponsor data (" + s5.leadSponsor + ")");
  ok(/^An environmental impact statement/.test(s5.mastOverview || ""), "overview: S. 5653 overview drops the short 'Reviews:' label (" + s5.mastOverview + ")");
  const hj = await R.payloadFor({ sitting: "119", number: "H.J.Res. 5" }, null);
  ok(/^This joint resolution proposes an amendment/.test(hj.mastOverview || ""), "overview: a CRS summary on the bill page document supplies the overview (" + hj.mastOverview + ")");
  const plan5 = R.plan(R.billRecord(s5, ""), measure);
  const statusText = plan5.ops.find((o) => o.op === "text" && /^Became law Dec 3/.test(o.t));
  ok(statusText && parseInt(/(\d+)px/.exec(statusText.font)[1], 10) < 30, "masthead: S. 5653's long status line shrinks to stay inside the status pill");
  ok(plan5.ops.some((o) => o.op === "qr" && o.url === "https://politidex.fyi/b/119/S.%205653"), "qr: curated bill cards also carry the footer QR");

  // Person/stance cards keep their 90px footer and gain no QR.
  const src = read("share-record-image.js");
  ok(/var FOOT_H = QR_ON \? 150 : 90/.test(src) && /var QR_ON = rec.kind === 'bill'/.test(src), "qr: only bill cards grow the footer to 150px");
}

if (failures.length) { console.error("✗ bill share stands:\n  " + failures.join("\n  ")); process.exit(1); }
console.log("✓ bill share stands: all " + passed + " assertions passed");
