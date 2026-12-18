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
  ok(st.headline === docs["119|H.R. 11270"].sl && st.headline === "Passed both chambers — not yet law" && st.group === "passed", "doc: H.R. 11270 headline is the page's own status words, passed group");
  ok(st.votes.map((v) => v.chamber + " " + v.result + " " + v.tally + " " + v.date).join(" | ") === "House Passed 376\u201343 Dec 11, 2026 | Senate Passed 88\u20139 Dec 18, 2026", "doc: House and Senate vote chips with tallies and dates");
  ok(st.steps.map((s) => s.label + " " + s.date).join(" → ") === "Introduced Dec 9 → Passed the House 376\u201343 Dec 11 → Passed the Senate 88\u20139 Dec 18", "doc: milestone trail Introduced → Passed House → Passed Senate");
  const stalePage = Object.assign({}, docs["119|H.R. 11270"], { st: "pending", sl: "Pending — no final action yet" });
  const st2 = R.standsFromDoc(stalePage, null);
  ok(st2.headline === "Passed both chambers — not yet law" && st2.group === "passed", "doc: a stale 'pending' page status never overrides passage recorded in its history");
  const hr1 = R.standsFromDoc(docs["119|H.R. 1"], null);
  ok(hr1.group === "enacted" && /Passed the House 215\u2013214/.test(hr1.steps.map((s) => s.label).join("|")) && /Became law/.test(hr1.steps.map((s) => s.label).join("|")), "doc: H.R. 1 enacted, trail keeps House passage and Became law");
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
  ok(p && !p.snapshot && p.stands && p.stands.headline === "Passed both chambers — not yet law" && p.stands.steps.length === 3, "payloadFor: provision card gets the bill page's status, votes and history");
  const rec = R.billRecord(p, "");
  const plan = R.plan(rec, measure);
  const T = plan.texts.join(" | ");
  ok(plan.texts.includes("WHERE IT STANDS") && plan.texts.includes("PASSED BOTH CHAMBERS — NOT YET LAW"), "card: WHERE IT STANDS prints the real status headline");
  ok(!plan.texts.some((t) => /^Pending\.?$/i.test(t)) && !plan.texts.includes("STATUS"), "card: the stale 'STATUS / Pending.' lines are gone");
  ok(plan.texts.some((t) => /HOUSE\s+PASSED\s+376\u201343/.test(t)) && plan.texts.some((t) => /SENATE\s+PASSED\s+88\u20139/.test(t)), "card: House and Senate vote chips");
  ok(plan.texts.includes("Introduced") && plan.texts.some((t) => /Passed the House 376\u201343/.test(t)) && plan.texts.some((t) => /Passed the Senate 88\u20139/.test(t)), "card: milestone trail");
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
    ok(JSON.stringify(c) === JSON.stringify(curated[key]) && !c.stands, "curated card " + key + " is returned unchanged (hand-checked WHERE IT STANDS lines kept)");
  }
  const staleCurated = { "119/H.R. 11270": { congress: "119", number: "H.R. 11270", title: "Farm Bill", rows: [{ key: "farm_programs", text: "Farm programs.", src: ["https://www.govinfo.gov/x"] }], outcomes: [{ label: "STATUS", text: "Pending." }], outcomesLabel: "WHERE IT STANDS", sources: [] } };
  const rc = boot({ cards: staleCurated });
  const c2 = await rc.payloadFor({ sitting: "119", number: "H.R. 11270" }, null);
  ok(c2.stands && c2.stands.headline === "Passed both chambers — not yet law" && c2.outcomes.length === 0, "curated card whose only status line is a stale 'Pending.' is refreshed from the bill page");
}

if (failures.length) { console.error("✗ bill share stands:\n  " + failures.join("\n  ")); process.exit(1); }
console.log("✓ bill share stands: all " + passed + " assertions passed");
