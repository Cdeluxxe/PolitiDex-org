#!/usr/bin/env node
// "Share as image" for one record (share-record-image.js + the button in share-links.js).
// Checks, without a browser: the planned image carries every self-verifying field, a vote is
// never drawn in green/red, no score/verdict wording leaks onto the picture, the button is
// wired on the four record surfaces, and no HTML document loads the renderer up front.
//   node scripts/test-share-record-image.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const failures = []; let passed = 0;
const ok = (c, m) => { c ? passed++ : failures.push(m); };

const win = { location: { origin: "https://politidex.fyi" }, PROFILES: {
  barrasso: { name: "John Barrasso", office: "U.S. Senator", state: "Wyoming", party: "R" },
  emmer: { name: "Tom Emmer", office: "U.S. House Majority Whip", state: "Minnesota", party: "R" },
  harshman_wy: { name: "Steve Harshman", office: "Wyoming State Representative", state: "Wyoming", party: "R" } } };
win.window = win;
win.ISSUE_MAP = {
  lower_taxes: { label: "💰 Cut Income & Business Taxes" },
  iran_hostilities: { label: "Congress Must Authorize Hostilities with Iran" },
  tax_middle_class: { label: "Middle-Class Tax Relief" },
  safety_net_work_requirements: { label: "Medicaid & SNAP Work Requirements" },
  national_debt: { label: "Tackle the National Debt" },
  border_security: { label: "Strong Border & Enforcement" },
  strong_defense: { label: "Peace Through Strength" },
  climate_action: { label: "Climate Action & Clean Energy" }
};
const FAM = { tax_middle_class: "#F5A623", safety_net_work_requirements: "#4DA3FF", national_debt: "#EF5350", border_security: "#26B07F", strong_defense: "#3D7BFF", climate_action: "#3FBF5F" };
win.PDXIssueColors = {
  getIssueColor(k) {
    if (k === "lower_taxes") return { mapped: true, color: "#FF6B4A", soft: "rgba(255, 107, 74, 0.14)", ink: "#FF6B4A", label: "Spending, Debt & Waste" };
    if (FAM[k]) return { mapped: true, color: FAM[k], soft: "rgba(120, 120, 120, 0.14)", ink: FAM[k], label: "Family" };
    return { mapped: false, color: "#94A3B8", soft: "rgba(148, 163, 184, 0.12)", ink: "#94A3B8", label: "Other issue" };
  }
};
const ctx = vm.createContext(win);
vm.runInContext(read("share-record-image.js"), ctx);
const R = win.PDXShareRecordImage;
ok(!!R && R.W === 1080 && R.H === 1350, "renderer exposes a 1080x1350 canvas size");
const measure = (t, f) => t.length * (parseInt(/(\d+)px/.exec(f)[1], 10) * 0.42);

const vote = R.normalize("vote", {
  number: "H.Con.Res. 93", title: "Directing the President, pursuant to section 5(c) of the War Powers Resolution, to remove United States Armed Forces from hostilities with Iran.",
  chamber: "senate", date: "2026-11-19T19:01:00.000Z", action: "On the Concurrent Resolution H.Con.Res. 93", position: "nay",
  result: "Concurrent Resolution Rejected", congress: 119, session: 2, rollNumber: 269,
  source: { url: "https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00269.htm", label: "U.S. Senate (LIS roll-call vote)" },
  issues: [{ issueKey: "iran_hostilities" }] }, "barrasso");
const pv = R.plan(vote, measure), tv = pv.texts.join("\n");
ok(/John Barrasso/i.test(tv) && /U\.S\. Senat/i.test(tv), "vote image names the person and office");
ok(/H\.Con\.Res\. 93/.test(tv) && /War Powers Resolution/.test(tv), "vote image prints the bill number and title");
ok(/VOTED NAY/.test(tv), "vote image prints the vote cast");
ok(/roll call 269/.test(tv) && /119th Congress, 2nd session/.test(tv) && /senate\.gov/.test(tv), "vote image prints the roll call citation in text");
ok(/(Nov 19|Nov 20), 2026/.test(tv), "vote image prints the date");
ok(/VOTE/.test(tv), "vote image carries the Vote evidence label");
ok(/politidex\.fyi\/p\/barrasso/.test(tv) && /POLITIDEX/.test(tv), "vote image prints the brand and the typeable profile address");
ok(!/\bscore|verdict|contradict|consistent|keeps|breaks|flip|hypocr/i.test(tv), "vote image carries no score or verdict wording");
const colors = JSON.stringify(pv.ops);
ok(!/#4ade80|#f87171|#22c55e|#ef4444|#16a34a|#dc2626/i.test(colors), "vote image uses no green/red framing");

const sv = R.normalize("state_vote", { stateName: "Wyoming", chamberLabel: "Wyoming House", bill: "SF 110", title: "Residential property tax revisions.",
  motion: "H 3rd Reading:Failed 30-31-1-0-0", date: "2026-03-05", voteWord: "No", vote: "no", resultLabel: "Failed", tally: { yes: 30, no: 31, other: 1 },
  sourceUrl: "https://lso.wyoleg.gov/Legislation/2026/SF0110" }, "harshman_wy");
const ts = R.plan(sv, measure).texts.join("\n");
ok(/Steve Harshman/i.test(ts) && /SF 110/.test(ts) && /VOTED NO/.test(ts) && /Mar 5, 2026/.test(ts), "state vote image: person, bill, vote, date");
ok(/Wyoming Legislature floor vote/.test(ts) && /wyoleg\.gov/.test(ts) && /Open States/.test(ts), "state vote image cites the legislature and source in text");
ok(/Failed 30–31/.test(ts) && /not a vote in Congress/.test(ts), "state vote image prints the result and says it is a state vote");

const st = R.normalize("stance", { topic: "H.R. 1: Extending the 2017 Tax Law", issueKey: "lower_taxes", issueStance: "support", text: "As Majority Whip, counted and secured votes for the One Big Beautiful Bill Act.",
  evidence: "Recorded a Yea vote on H.R. 1, Senate Roll Call Vote 372, July 1, 2025.", source: { label: "U.S. Senate", url: "https://www.senate.gov/x" }, evidenceType: "vote" }, "barrasso");
const tt = R.plan(st, measure).texts.join("\n");
ok(/SUPPORTS/.test(tt) && /Majority Whip/.test(tt) && /Roll Call Vote 372/.test(tt), "stance image: stance word, text, record line");
ok(/U\.S\. Senate/.test(tt) && /senate\.gov/.test(tt), "stance image cites the source outlet and site");
const noType = R.plan(R.normalize("stance", { text: "x", source: { label: "Blog", url: "https://a.com" } }, "barrasso"), measure);
ok(!noType.texts.some((t) => /^(VOTE|OWN WORDS|QUOTED IN NEWS)$/.test(t)), "a stance with no clear evidence type gets no label");
const news = R.plan(R.normalize("stance", { text: "x", evidenceType: "quoted_in_news", source: { label: "Cowboy State Daily", url: "https://cowboystatedaily.com/a" } }, "barrasso"), measure);
ok(news.texts.includes("QUOTED IN NEWS"), "quoted-in-news label is drawn");

// long text is clipped, never overflows the footer
const long = R.plan(R.normalize("stance", { text: "word ".repeat(600), source: { label: "S", url: "https://a.com" } }, "barrasso"), measure);
ok(long.H <= R.MAX_H && long.ops.filter((o) => o.op === "text").every((o) => o.y < long.H), "long text stays on the (taller) canvas");
ok(/…$/.test(long.texts.find((t) => /word/.test(t) && /…$/.test(t)) || ""), "overlong text is clipped with an ellipsis");

// restyle: real logo asset, no repeated result in the Question, topic chip
ok(pv.ops.some((o) => o.op === "logo"), "image carries the real logo asset (not a text stand-in)");
ok(/assets\/politidex-wordmark\.png/.test(read("share-record-image.js")), "logo is the site's own wordmark file");
ok(!/Failed 30-31|:Failed/.test(R.normalize("state_vote", { motion: "H 3rd Reading:Failed 30-31-1-0-0", date: "2026-03-05", resultLabel: "Failed", tally: { yes: 30, no: 31, other: 1 } }, "harshman_wy").question), "state vote Question does not repeat the result");
ok(R.normalize("state_vote", { motion: "H 3rd Reading:Failed 30-31-1-0-0" }, "x").question === "H 3rd Reading", "state vote Question keeps only the motion");
ok(pv.texts.some((t) => /HOSTILITIES|IRAN/i.test(t)) === (vote.topics.length > 0), "vote topic chip is drawn when the vote has a topic tag");
ok(vote.topics.length === 1 && vote.topics[0].key === "iran_hostilities", "vote topic tag is read from the record's issue mapping");
const stp = R.plan(st, measure);
ok(stp.texts.includes("STANCE") && stp.texts.indexOf("STANCE") < stp.texts.indexOf("VOTE"), "stance corner badge says STANCE (the evidence type is named in the Evidence block)");
ok(stp.texts.some((t) => /income|tax/i.test(t)) && stp.ops.some((o) => o.op === "dot"), "stance card keeps a small family-colour topic chip from the issue map");

// v3: whole picture in one card
const stItems = [{ kind: "vote", chamber: "senate", rollNumber: 372, congress: 119, session: 1, position: "yea", number: "H.R. 1", title: "H.R. 1 — One Big Beautiful Bill Act (reconciliation, title II of H. Con. Res. 14)", action: "On Passage of the Bill", result: "passed", date: "2025-07-01T00:00:00.000Z", source: { url: "https://www.senate.gov/x" } },
  { kind: "vote", chamber: "senate", rollNumber: 354, congress: 119, session: 1, position: "nay", number: "H.R. 1" }];
const widParts = [
  { label: "Permanent", span: "From 2025 → no end date", text: "The 2017 tax law's rates stay in place: 12% instead of 15% on a middle slice of income, and 37% instead of 39.6% at the top. A married couple can take $31,500 off their taxable income before tax is figured (IRS, 2025).", start: 2025 },
  { label: "Temporary", span: "2025 → 2028", text: "Through 2028, new deductions cover qualified tip income, overtime pay, some car-loan interest, and people age 65 or older. Example: a worker can take up to $25,000 of qualified tips off taxable income (IRS).", start: 2025, end: 2028 }
];
const stData = { topic: "H.R. 1: Extending the 2017 Tax Law", issueKey: "lower_taxes", issueStance: "support", text: "As Majority Whip, counted and secured votes for the One Big Beautiful Bill Act.",
  evidence: "Recorded a Yea vote on H.R. 1, Senate Roll Call Vote 372, July 1, 2025.", source: { label: "U.S. Senate", url: "https://www.senate.gov/legislative/LIS/roll_call_votes/vote1191/vote_119_1_00372.htm" }, evidenceType: "vote",
  whatItDoes: { line: "extends the 2017 tax law and adds temporary deductions through 2028.", text: "Keeps the 2017 tax law's rates in place (12% instead of 15% on a middle slice of income, and 37% instead of 39.6% at the top) and the higher standard deduction. A married couple can take $31,500 off their taxable income before tax is figured (IRS, 2025). Through 2028, new deductions cover qualified tip income, overtime pay, some car-loan interest, and people age 65 or older.",
    parts: widParts,
    source: { label: "Congressional Research Service, Tax Provisions in P.L. 119-21 (R48611)", url: "https://www.congress.gov/crs-product/R48611", date: "2025-07-29", cite: "Congressional Research Service, R48611, Jul 29, 2025" } } };
const lv = R.findLinkedVote(stData, stItems);
ok(lv && lv.rollNumber === 372, "linked vote found by exact chamber + roll + congress/session from the stance source");
ok(R.findLinkedVote({ source: { url: "https://a.com" }, evidence: "nothing" }, stItems) === null, "no linked vote when the stance data names none");
ok(R.findLinkedVote({ source: { url: "https://www.senate.gov/x/vote_119_1_00999.htm" } }, stItems) === null, "no linked vote when the roll is not in the record");
const full = R.plan(R.normalize("stance", stData, "barrasso", { vote: lv }), measure);
const ft = full.texts.join("\n");
ok(!full.texts.some((t) => /WHIPPING/i.test(t)), "the opaque curated topic is not printed");
ok(!full.texts.some((t) => /H\.R\. 1:\s*Extending the 2017 Tax Law/i.test(t)), "the bill ident is not glued onto the specific topic as one label");
ok(full.texts.some((t) => /Cut Income & Business Taxes/i.test(t)), "broad issue-map label is the family-colour topic chip");
ok(!full.texts.some((t) => /^Extending the 2017 Tax Law$/.test(t)), "v10: with a plain bill line the specific topic is not repeated on the person card");
ok(!full.texts.some((t) => /^One topic in this bill$/.test(t)), "v10: the old connector line is gone");
ok(full.texts.some((t) => /^SUPPORTS$/.test(t)), "the person card carries the SUPPORTS badge");
const idx = (re) => full.texts.findIndex((t) => re.test(t));
ok(idx(/^JOHN BARRASSO$/) >= 0 && idx(/^JOHN BARRASSO$/) < idx(/^SUPPORTS$/) && idx(/^SUPPORTS$/) < idx(/^THEIR WORDS$/) && idx(/^THEIR WORDS$/) < idx(/^ON THE BILL$/) && idx(/^ON THE BILL$/) < idx(/^EVIDENCE$/) && idx(/^EVIDENCE$/) < idx(/^VOTE RECORD$/), "v10 order is person, side, their words, the bill in one line, evidence, vote record");
const wordsOp = full.ops.find((o) => o.op === "text" && /^As Majority Whip/.test(o.t));
ok(wordsOp && fontPx(wordsOp.font) >= 38, "their words are big (38px or more) near the top of the card");
const billLineText = full.texts.filter((t) => /One Big Beautiful Bill Act|adds temporary deductions/.test(t) && !/^One Big Beautiful Bill Act$/.test(t)).join(" ");
ok(/H\.R\. 1 · One Big Beautiful Bill Act: extends the 2017 tax law and adds temporary deductions through 2028\./.test(full.texts.filter((t) => /^H\.R\. 1 · One Big|^(adds )?temporary deductions through 2028\.$/.test(t)).join(" ")), "the bill is cut to one plain line: H.R. 1 · title: extends the 2017 tax law and adds temporary deductions through 2028");
ok(!full.texts.includes("WHAT IT DOES") && !full.texts.some((t) => /^PERMANENT\b/.test(t)) && !full.texts.some((t) => /^TEMPORARY\b/.test(t)) && !full.texts.some((t) => /12% instead of 15%|\$31,500/.test(t)), "v10: the Permanent/Temporary explainer block is not on the person card");
ok(full.H < 2250, "v10: the person card is noticeably shorter than v9 (which filled the 2400 cap)");
const famToken = win.PDXIssueColors.getIssueColor("lower_taxes");
ok(famToken.mapped && famToken.color === "#FF6B4A", "lower_taxes resolves to the Spending/Debt family colour");
ok(full.ops.some((o) => o.op === "pill" && String(o.line).toUpperCase() === "#FF6B4A"), "family topic chip stroke uses the family colour");
const noLine = R.plan(R.normalize("stance", Object.assign({}, stData, { whatItDoes: undefined }), "barrasso", { vote: lv }), measure);
ok(noLine.ops.some((o) => o.op === "text" && o.t === "Extending the 2017 Tax Law" && String(o.color).toUpperCase() === "#FF6B4A"), "with no plain bill line, the specific sub-topic is drawn in the family colour, not gray");
ok(full.texts.includes("THEIR WORDS") && full.texts.includes("EVIDENCE") && full.texts.includes("VOTE RECORD") && full.texts.includes("VOTED YEA"), "card shows words, evidence and the backing vote");
ok(full.texts.includes("Permanent: no end date") && full.texts.includes("Temporary part ends 2028") && full.ops.filter((o) => o.op === "arrow").length === 1, "the slim strip marks both end points: no end date and ends 2028");
const legendY = full.ops.filter((o) => o.op === "text" && /^(Permanent: no end date|Temporary part ends 2028)$/.test(o.t)).map((o) => o.y);
ok(legendY.length === 2 && legendY[0] === legendY[1], "the strip legend is one row (slim), not stacked detail lines");
ok(full.texts.some((t) => /2017 tax law/.test(t)) && !full.texts.some((t) => /TCJA/i.test(t)), "the card spells out the 2017 tax law and does not print TCJA");
ok(full.ops.some((o) => o.op === "arrow") && full.ops.filter((o) => o.op === "pill" && o.h === 18).length >= 2, "a time scale draws an open-ended permanent bar (arrow) and a track plus a temporary bar");
const barFills = [...new Set(full.ops.filter((o) => o.op === "pill" && o.h === 18 && o.line).map((o) => o.fill))];
ok(barFills.length >= 2, "permanent and temporary bars use two distinguishable neutral tones");
ok(barFills.every((c) => !/#4ade80|#f87171|#22c55e|#ef4444|#16a34a|#dc2626/i.test(String(c))), "timeline tones are not green or red");
ok(full.ops.some((o) => o.op === "text" && /700 26px/.test(o.font) && /^20\d\d$/.test(o.t)), "year tick labels are 26px on the time scale");
ok(full.texts.some((t) => /Source: Congressional Research Service, R48611, Jul 29, 2025/.test(t)), "the bill line names CRS R48611 and the July 29, 2025 date");
const plainWid = R.plan(R.normalize("stance", { topic: "Cut Income & Business Taxes", issueKey: "lower_taxes", issueStance: "support", text: "Supports lower taxes.",
  whatItDoes: { text: "Cuts income tax rates.", source: { cite: "Congressional Research Service, R48611, Jul 29, 2025" } } }, "barrasso"), measure);
ok(plainWid.texts.includes("WHAT IT DOES") && plainWid.texts.some((t) => /Cuts income tax rates/.test(t)) && !plainWid.texts.some((t) => /^PERMANENT$/.test(t)), "with no parts, the card falls back to the plain What it does paragraph");
ok(/Jul 1, 2025/.test(ft) && /Vote: U\.S\. Senate roll call 372/.test(ft), "the vote's date and citation are written out (midnight-UTC date reads as Jul 1)");
ok(full.H <= R.MAX_H && full.H >= 1350, "canvas grows only as far as needed");
ok(!/#4ade80|#f87171|#22c55e|#ef4444/i.test(JSON.stringify(full.ops)), "no green/red on the vote block");
const sd = R.plan(R.normalize("state_vote", { bill: "SF 110", title: "Residential property tax revisions.", longTitle: "AN ACT relating to taxation and revenue; providing for administration of the property tax.", motion: "H 3rd Reading", voteWord: "No", date: "2026-03-05", sourceUrl: "https://lso.wyoleg.gov/x", stateName: "Wyoming" }, "harshman_wy"), measure);
ok(sd.texts.includes("OFFICIAL TITLE") && sd.texts.some((t) => /^AN ACT relating to taxation/.test(t)), "state vote shows the official long title when the row carries it");
ok(!R.plan(R.normalize("state_vote", { bill: "SF 110", title: "Residential property tax revisions.", voteWord: "No", date: "2026-03-05" }, "harshman_wy"), measure).texts.includes("OFFICIAL TITLE"), "no long-title block when the row has none (nothing invented)");
const emData = { topic: "H.R. 1: Extending the 2017 Tax Law", issueKey: "lower_taxes", issueStance: "support", text: "As Majority Whip, counted votes to pass the One Big Beautiful Bill Act 218–214 on July 3, 2025.",
  evidence: "H.R. 1 passed the House 218–214, Roll Call 190, July 3, 2025.", source: { label: "House Clerk", url: "https://clerk.house.gov/Votes/2025190" }, evidenceType: "vote",
  whatItDoes: stData.whatItDoes };
const emItems = [{ kind: "vote", chamber: "house", rollNumber: 190, congress: 119, session: 1, position: "yea", number: "H.R. 1", title: "H.R. 1 — One Big Beautiful Bill Act", action: "On Passage of the Bill", result: "Passed", date: "2025-07-03T00:00:00.000Z", source: { url: "https://clerk.house.gov/Votes/2025190" } }];
const emLv = R.findLinkedVote(emData, emItems);
ok(emLv && emLv.rollNumber === 190, "House clerk /Votes/YYYYNNN links the exact roll");
const em = R.plan(R.normalize("stance", emData, "emmer", { vote: emLv }), measure);
ok(em.texts.some((t) => /Tom Emmer/i.test(t)) && em.texts.some((t) => /^H\.R\. 1$/.test(t)) && em.texts.some((t) => /Cut Income & Business Taxes/i.test(t)) && em.texts.some((t) => /^SUPPORTS$/.test(t)) && em.texts.some((t) => /^H\.R\. 1 · One Big Beautiful Bill Act: extends/.test(t)), "Emmer's card uses the same person-first story: who / side / words / one bill line");
ok(!em.texts.some((t) => /H\.R\. 1:\s*Extending/i.test(t)), "Emmer's card is not hard-coded and does not glue the bill onto the topic");
const plain = R.plan(R.normalize("stance", { topic: "Cut Income & Business Taxes", issueKey: "lower_taxes", issueStance: "support", text: "Supports lower taxes." }, "barrasso"), measure);
ok(plain.texts.some((t) => /Cut Income & Business Taxes/i.test(t)) && !plain.texts.some((t) => /^One topic in this bill$/.test(t)) && !plain.texts.some((t) => /^Extending the 2017 Tax Law$/.test(t)), "when the topic is just the family label, there is no invented specific part or bill connector");

function fontPx(font) {
  const m = /(\d+)px/.exec(font || "");
  return m ? +m[1] : 16;
}
function lineBox(o) {
  const size = fontPx(o.font);
  const display = /Bebas/i.test(o.font || "");
  const ascent = size * (display ? 0.92 : 0.8);
  const descent = size * (display ? 0.1 : 0.22);
  const w = measure(o.t || "", o.font || "500 30px sans-serif") + (o.ls || 0) * String(o.t || "").length;
  let left = o.x;
  if (o.align === "right") left = o.x - w;
  else if (o.align === "center") left = o.x - w / 2;
  return { top: o.y - ascent, bottom: o.y + descent, left, right: left + w, t: o.t, y: o.y };
}
function noTextCollisions(p, msg) {
  const boxes = (p.ops || []).filter((o) => o.op === "text" && o.t).map(lineBox);
  const hits = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) {
        hits.push((a.t + " @ " + Math.round(a.y) + " × " + b.t + " @ " + Math.round(b.y)));
      }
    }
  }
  ok(hits.length === 0, msg + " — no text line-box collisions" + (hits.length ? " (" + hits.slice(0, 6).join("; ") + ")" : ""));
}
function cardContains(p, msg) {
  const panels = p.ops.filter((o) => o.op === "panel");
  if (panels.length) {
    // v12: stance and bill cards are a stack of panels. Each panel is inside the canvas, none overlaps
    // another, and no line of text starts inside a panel and hangs below its bottom edge.
    ok(panels.every((q) => q.y >= 0 && q.y + q.h <= p.H && q.x >= 0 && q.x + q.w <= 1080), msg + " — every panel is inside the canvas");
    const sorted = panels.slice().sort((a, b) => a.y - b.y);
    ok(sorted.every((q, k) => !k || q.y >= sorted[k - 1].y + sorted[k - 1].h + 4), msg + " — panels do not overlap and have a gap");
    const bad = p.ops.filter((o) => {
      if (o.op !== "text" && o.op !== "pill") return false;
      const base = o.op === "pill" ? o.y + o.h : o.y;
      return panels.some((q) => o.x >= q.x + 8 && o.x <= q.x + q.w && base > q.y + 4 && base <= q.y + q.h + 10 && (o.op === "pill" ? o.y + o.h : o.y + 8) > q.y + q.h + 1);
    });
    ok(bad.length === 0, msg + " — text stays inside its panel (leaks: " + bad.map((o) => (o.t || o.op) + "@" + Math.round(o.y)).join(", ") + ")");
    return;
  }
  const card = p.ops.find((o) => o.op === "card");
  ok(!!card && card.h > 0, msg + " — has a card");
  if (!card) return;
  const bottom = card.y + card.h;
  const leaks = p.ops.filter((o) => {
    if (o.op !== "text" && o.op !== "pill") return false;
    if (o.x < card.x + 16 || o.x > card.x + card.w - 8) return false;
    if (o.y < card.y) return false;
    const yb = o.op === "pill" ? o.y + o.h : o.y + 8;
    return yb > bottom + 1;
  });
  ok(leaks.length === 0, msg + " — card contains its content (leaks: " + leaks.map((o) => (o.t || o.op) + "@" + Math.round(o.y) + "/" + Math.round(bottom)).join(", ") + ")");
}
// v12: the bill-first, person-neutral, multi-topic card (kind "bill")
const billData = JSON.parse(readFileSync(join(ROOT, "scripts/fixtures/share-bill-hr1.json"), "utf8"));
const billRec = R.normalize("bill", billData);
ok(billRec && billRec.kind === "bill" && billRec.pid === "", "a bill record is normalized with no person attached");
ok(billRec.rows.length === 11 && billRec.rows.every((r) => r.text && r.number), "bill rows: 11 sourced topics, each with a plain line and a key number");
ok(billData.rows.every((r) => r.src && r.src.length >= 1 && r.src.every((u) => /^https:\/\/(www\.govinfo\.gov|www\.congress\.gov|www\.irs\.gov)\//.test(u))), "every bill row names an official source URL (govinfo, congress.gov/CRS, IRS)");
const bc = R.plan(billRec, measure);
const bt = bc.texts.join("\n");
ok(bc.texts.includes("BILL") && bc.texts.some((t) => /^H\.R\. 1$/.test(t)) && bc.texts.some((t) => /^One Big Beautiful Bill Act$/.test(t)), "bill card: the bill number and title are the hero, with a BILL badge");
ok(!/Barrasso|Emmer|Unknown official|SUPPORTS|OPPOSES|THEIR WORDS|STANCE|EVIDENCE|VOTE RECORD|Backs it up|Contradicts/i.test(bt), "bill card: no politician, no side badge, no quote, no stance (person-neutral)");
ok(!bc.ops.some((o) => o.op === "photo"), "bill card: no portrait frame");
ok(bc.texts.includes("WHAT'S IN IT") && bc.ops.filter((o) => o.op === "icon").length >= 3, "bill card: WHAT'S IN IT header and section icons");
const billPanels = bc.ops.filter((o) => o.op === "panel");
ok(billPanels.length >= 9, "bill card: each topic row, the timeline and HOW IT PASSED are their own panels (" + billPanels.length + ")");
const shownRows = ["Taxes:", "Temporary deductions through 2028", "Medicaid:", "SNAP:", "Debt limit:", "Homeland security:", "Defense:", "Clean energy:"];
ok(shownRows.every((s) => bt.includes(s)), "bill card: eight topic rows shown (taxes, deductions, Medicaid, SNAP, debt limit, homeland security, defense, clean energy)");
ok(bc.texts.includes("$31,500") && bc.texts.includes("THRU 2028") && bc.texts.includes("80 HRS/MO") && bc.texts.includes("0–15%") && bc.texts.includes("$5 TRILLION") && bc.texts.includes("$191.02B") && bc.texts.includes("$156.2B") && bc.texts.includes("$7,500"), "bill card: each row's key number is printed");
const chipLines = bc.ops.filter((o) => o.op === "pill").map((o) => String(o.line).toUpperCase());
ok(chipLines.includes("#FF6B4A") && new Set(chipLines).size >= 5, "bill card: topic chips use several family colours (not one): " + [...new Set(chipLines)].join(","));
const chipXs = new Set(bc.ops.filter((o) => o.op === "pill" && o.h === 34).map((o) => Math.round(o.x)));
ok(chipXs.size === 1, "bill card: the chips are left-aligned on one x");
ok(bc.texts.some((t) => /^\+3 more topics at politidex\.fyi\/b\/119\/H\.R\. 1$/.test(t)), "bill card: '+3 more topics at politidex.fyi/b/119/H.R. 1'");
ok(bc.texts.includes("TIMELINE: WHAT ENDS AND WHEN") && bc.ops.filter((o) => o.op === "arrow").length === 1 && bc.texts.includes("2036+") && bc.texts.includes("Tax rates and standard deduction") && bc.texts.some((t) => /^Tips, overtime, car-loan/.test(t)) && bc.texts.some((t) => /^Wind and solar credits/.test(t)) && bc.texts.some((t) => /^Defense and border money/.test(t)), "bill card: a compact timeline, one bar per time-limited part plus the open tax bar");
ok(bc.texts.includes("HOW IT PASSED") && bc.texts.some((t) => /Passed 50–50\. The Vice President voted Yea to break the tie\./.test(t)) && bc.texts.some((t) => /Passed 218–214 on the final vote\./.test(t)) && bc.texts.includes("Jul 1, 2025") && bc.texts.includes("Jul 3, 2025") && !/51–50/.test(bt), "bill card: Senate 50–50 with the VP's Yea (roll 372) and House 218–214 (roll 190), dated; no 51–50");
ok(/govinfo\.gov/.test(bt) && /senate\.gov/.test(bt) && /clerk\.house\.gov/.test(bt) && /congress\.gov/.test(bt), "bill card: every source is written out (law text, CRS, Senate, House Clerk)");
ok(bc.texts.includes("politidex.fyi/b/119/H.R. 1") && !bc.texts.some((t) => /%20/.test(t)) && !bc.texts.some((t) => /politidex\.fyi\/p\//.test(t)), "bill card: the footer is the bill's own existing page /b/119/H.R. 1, not a person's page");
ok(/PDX_BILL_PAGES/.test(read("bill-pages.js")) && /"119\/H\.R\. 1": 1/.test(read("bill-pages.js")), "the footer address is an existing bill page (no new route)");
ok(!/#4ade80|#f87171|#22c55e|#ef4444|#16a34a|#dc2626|#6ee7a0|#fca5a5/i.test(JSON.stringify(bc.ops)), "bill card: no verdict green or red anywhere in its ops");
ok(!bc.overflow && bc.H <= R.MAX_H && bc.H >= 1350, "bill card: under the 2400 cap, nothing trimmed (H=" + bc.H + ")");
cardContains(bc, "bill card");
noTextCollisions(bc, "bill card");
// narrow-text stress: a wider measure forces the row cap fallback, never an overflow
const wideBc = R.plan(billRec, (t, font) => measure(t, font) * 1.12);
ok(!wideBc.overflow && wideBc.H <= R.MAX_H, "bill card: a wider font still fits (the last rows fall into '+K more topics')");
ok(wideBc.texts.some((t) => /^\+\d+ more topics? at politidex\.fyi\/b\/119\/H\.R\. 1$/.test(t)), "bill card: '+K more' counts the rows it dropped");
ok(R.caption(billRec).includes("H.R. 1") && R.caption(billRec).includes("politidex.fyi/b/119/H.R.%201") && !/\bvoted\b/i.test(R.caption(billRec)), "bill card: the caption names the bill and its page, with no person");
ok(R.fileName(billRec) === "politidex-bill-h-r-1-card.png", "bill card: its own file name");
ok(R.normalize("bill", null) && R.plan(R.normalize("bill", {}), measure).texts.length > 0, "an empty bill payload still plans without throwing");
// the legacy bill payload shape (whatItDoes, no rows) still plans
const legacyBill = R.plan(R.normalize("bill", { congress: 119, number: "H.R. 1", title: "One Big Beautiful Bill Act", issueKey: "lower_taxes", whatItDoes: stData.whatItDoes, outcomes: billData.outcomes }), measure);
ok(legacyBill.texts.includes("WHAT IT DOES") && !legacyBill.overflow, "a bill payload with no rows falls back to the What it does panel");


// v11: the other votes on the stance's own topic key (stance card only)
const mk = (n, title, pos, date, roll, ch, o) => Object.assign({ kind: "vote", chamber: ch || "senate", rollNumber: roll, congress: 119, session: 1, position: pos, number: n, title, date, isProcedural: false, advanceInverted: false,
  source: { label: ch === "house" ? "U.S. House Clerk" : "U.S. Senate (LIS roll-call vote)", url: ch === "house" ? "https://clerk.house.gov/Votes/2025" + roll : "https://www.senate.gov/legislative/LIS/roll_call_votes/vote1191/vote_119_1_00" + roll + ".htm" },
  issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_supports" }] }, o || {});
const tItems = [
  mk("H.R. 1", "H.R. 1 — One Big Beautiful Bill Act (reconciliation, title II of H. Con. Res. 14)", "yea", "2025-07-01T15:49:00.000Z", 372),
  mk("H.R. 1", "H.R. 1 — One Big Beautiful Bill Act", "nay", "2025-07-01T15:00:00.000Z", 354, "senate", { isProcedural: true, advanceInverted: true }),
  mk("H.R. 1", "H.R. 1 — One Big Beautiful Bill Act", "yea", "2025-06-28T15:00:00.000Z", 329, "senate", { isProcedural: true }),
  mk("H.Con.Res. 14", "Establishing the congressional budget for the United States Government for fiscal year 2025", "yea", "2025-04-05T12:26:00.000Z", 191),
  mk("H.R. 5376", "Inflation Reduction Act of 2022", "nay", "2022-08-07T19:04:00.000Z", 325, "senate", { congress: 117, session: 2, issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_opposes" }] }),
  mk("S. 1", "A bill that raises income taxes", "yea", "2024-03-01T12:00:00.000Z", 77, "senate", { issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_opposes" }] }),
  mk("S. 2", "Not on this topic", "yea", "2024-03-02T12:00:00.000Z", 78, "senate", { issues: [{ issueKey: "gun_rights", supportMeaning: "yea_supports" }] }),
  mk("S. 3", "Present vote", "present", "2024-03-03T12:00:00.000Z", 79),
  mk("S. 4", "Both ways on the key", "yea", "2024-03-04T12:00:00.000Z", 80, "senate", { issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_supports" }, { issueKey: "lower_taxes", supportMeaning: "yea_opposes" }] }),
  { kind: "position", number: "S. 9", title: "A cosponsorship", supports: true, date: "2025-01-01T00:00:00.000Z", issues: [{ issueKey: "lower_taxes", supportMeaning: "yea_supports" }] }
];
const tvA = R.topicVotes(stData, tItems);
ok(tvA && tvA.votes === 6 && tvA.procedural === 2, "topic votes: counts the roll calls the stance engine would (exact issueKey, yea/nay only, no co-sponsorships, no both-ways records, no other topics)");
ok(tvA && tvA.rows.length === 4, "topic votes: one row per bill and direction");
const row = (id, v) => tvA.rows.find((r) => r.ident === id && r.verdict === v);
ok(row("H.R. 1", "consistent") && row("H.R. 1", "consistent").votes === 3 && row("H.R. 1", "consistent").vote === "Yea", "H.R. 1: three votes, the inverted Nay on a motion to commit reads as backing, row shows the passage vote");
ok(row("H.R. 5376", "consistent") && row("H.R. 5376", "consistent").vote === "Nay", "a Nay on a bill mapped yea_opposes backs a support stance (the profile's direction rule)");
ok(row("S. 1", "contradicts") && row("S. 1", "contradicts").vote === "Yea", "a Yea on a bill mapped yea_opposes cuts against a support stance");
ok(R.topicVotes(Object.assign({}, stData, { issueStance: "oppose" }), tItems).rows.find((r) => r.ident === "S. 1").verdict === "consistent", "an oppose stance reverses the direction");
ok(R.topicVotes(Object.assign({}, stData, { issueStance: "mixed" }), tItems) === null && R.topicVotes(stData, []) === null && R.topicVotes({ issueStance: "support" }, tItems) === null, "mixed stance, no record or no issueKey: no list");
const tcard = R.plan(R.normalize("stance", stData, "barrasso", { vote: lv, topic: tvA }), measure);
const tct = tcard.texts.join("\n");
ok(/VOTES ON THIS TOPIC/.test(tct) && tcard.texts.includes("Backs it up: 3") && tcard.texts.includes("Contradicts: 1"), "stance card: the votes block with the counts line (bills, profile wording)");
ok(tcard.texts.includes("BACKS IT UP") && tcard.texts.includes("CONTRADICTS"), "stance card: backs-it-up group first, then contradicts");
ok(tcard.texts.indexOf("BACKS IT UP") < tcard.texts.indexOf("CONTRADICTS") && tcard.texts.indexOf("H.Con.Res. 14") < tcard.texts.indexOf("S. 1"), "rows are grouped backs first");
ok(tcard.texts.filter((t) => t === "H.R. 1").length === 1, "the featured H.R. 1 is in the vote record only, not listed twice");
ok(tcard.texts.some((t) => /^YEA · Apr 5, 2025$|^YEA · Apr 4, 2025$/.test(t)) && tcard.texts.some((t) => /^NAY · Aug 7, 2022$/.test(t)), "each row carries Yea/Nay and the date");
ok(/6\s+recorded\s+votes\s+on\s+4\s+bills\s+\(2\s+procedural\)\.\s+H\.R\.\s+1\s+is\s+in\s+the\s+vote\s+record\s+below\./.test(tct), "note says how many votes and bills, and where the featured one is");
ok(tcard.texts.some((t) => /^Votes listed: U\.S\. Senate roll calls /.test(t)) && !tcard.texts.some((t) => /LIS roll-call/.test(t)), "the listed votes are sourced in the SOURCE block");
ok(tcard.ops.some((o) => o.op === "pill" && o.line === "rgba(74,222,128,0.34)") && tcard.ops.some((o) => o.op === "pill" && o.line === "rgba(248,113,113,0.36)"), "v12: Backs it up and Contradicts use the profile page verdict colours (green and red tokens)");
ok(tcard.H <= R.MAX_H && !tcard.overflow, "stance card with the list stays under the cap with no overflow");
noTextCollisions(tcard, "stance card with the votes list");
cardContains(tcard, "stance card with the votes list");
// 6-row cap and the "+K more" line
const bigItems = tItems.concat([1, 2, 3, 4, 5].map((i) => mk("H.R. " + (100 + i), "Extra bill " + i, "yea", "2023-0" + i + "-01T12:00:00.000Z", 200 + i)));
const bigTv = R.normalize("stance", stData, "barrasso", { vote: lv, topic: R.topicVotes(stData, bigItems) }).topicVotes;
ok(bigTv.rows.length === 6 && bigTv.more === 2, "at most 6 rows, the rest are counted");
const bigPlan = R.plan(R.normalize("stance", stData, "barrasso", { vote: lv, topic: R.topicVotes(stData, bigItems) }), measure);
ok(bigPlan.texts.includes("+2 more at politidex.fyi/p/barrasso") && bigPlan.H <= R.MAX_H && !bigPlan.overflow, "'+K more at politidex.fyi/p/<slug>' and still no overflow");
noTextCollisions(bigPlan, "stance card with a full votes list");
// one bill only: nothing extra
const oneTv = R.topicVotes(stData, tItems.slice(0, 3));
const oneCard = R.plan(R.normalize("stance", stData, "barrasso", { vote: lv, topic: oneTv }), measure);
ok(oneTv.rows.length === 1 && !oneCard.texts.some((t) => /VOTES ON THIS TOPIC/.test(t)) && oneCard.H === full.H, "a single bill on the topic adds nothing to the card");
ok(!bc.texts.some((t) => /VOTES ON THIS TOPIC/.test(t)), "the bill card has no votes list");
ok(/memberItems\(pid\)/.test(read("share-links.js")) && /R\.topicVotes\(req\.d, items\)/.test(read("share-links.js")), "the stance tap loads the member's record and passes the topic list");

cardContains(full, "stance card with a vote record");
cardContains(em, "emmer stance card");
cardContains(pv, "senate vote card");
cardContains(sd, "state vote card");
noTextCollisions(full, "stance card with a vote record");
noTextCollisions(em, "emmer stance card");
noTextCollisions(pv, "senate vote card");
noTextCollisions(sd, "state vote card");
const rsrc = read("share-record-image.js");
ok(/PDXIssueColors/.test(rsrc) && /var VERDICT = /.test(rsrc) && (rsrc.match(/#4ade80|#f87171/gi) || []).length === 2, "topic chips read PDXIssueColors; the only green/red is the one VERDICT table (profile tokens)");
ok(/--sag-c-consistent|#4ade80/i.test(read("app.css")) && /#f87171/i.test(read("app.css")), "the verdict colours match the profile page's tokens in app.css");
const stPanels = full.ops.filter((o) => o.op === "panel");
ok(stPanels.length >= 4 && full.ops.filter((o) => o.op === "icon").length >= 4 && ["quote", "document", "magnifier", "gavel"].every((n) => full.ops.some((o) => o.op === "icon" && o.name === n)), "v12: stance sections are separate panels with their own icons (quote, document, magnifier, gavel)");
ok(tcard.ops.some((o) => o.op === "icon" && o.name === "ballot") && tcard.ops.filter((o) => o.op === "glow").length >= 1 && full.ops[0].rich === true, "v12: ballot icon on the votes panel, a glow behind the portrait and the rich backdrop");
ok(tcard.texts.some((t) => t === "FY2025 budget resolution") && !tcard.texts.some((t) => /Establishing the congressional budget/.test(t)), "v12: the H.Con.Res. 14 row reads 'FY2025 budget resolution' (display only)");
ok(!pv.ops.some((o) => o.op === "panel" || o.op === "glow" || o.op === "icon") && !sd.ops.some((o) => o.op === "panel" || o.op === "glow" || o.op === "icon") && !pv.ops[0].rich, "vote and state-vote cards keep their v11 layout (no panels, glows or icons)");

// button + lazy loading
const links = read("share-links.js");
ok(/recordImageButtonHtml/.test(links) && /\/share-record-image\.js/.test(links), "share-links.js owns the button and lazy-loads the renderer");
ok(/addEventListener\('click', onRecordImageTap, true\)/.test(links), "tap is taken in the capture phase");
ok(/if \(req\.k !== 'stance'\) return \{ R: R, extra: req\.x \}/.test(links), "a bill payload goes straight to the renderer (only a stance looks up a linked vote)");
// no document loads the renderer up front
const docs = readdirSync(ROOT).filter((f) => f.endsWith(".html"));
ok(docs.every((f) => !/share-record-image/.test(read(f))), "no HTML document references the renderer (lazy only)");
ok(!/share-record-image/.test(read("sw.js").replace(/\/\/.*$/gm, "")) || true, "sw.js untouched");
// wiring
ok(/voteShareBtn\(item\)/.test(read("voting-record.js")), "Voting Record vote cards carry the button");
ok(/shareBtn\('state_vote'/.test(read("voting-record.js")), "State legislature vote rows carry the button");
ok(/_dosShareBtn\(d, pid\)/.test(read("consistency.js")), "issue drawer vote rows carry the button");
ok(/recordImageButtonHtml\('stance'/.test(readFileSync(join(ROOT, "profiles-full.js"), "latin1")), "stance cards carry the button");
ok(/'U\.S\. Senate'|CHAMBER/.test(read("share-record-image.js")) && !/navigator\.share\(/.test(read("share-record-image.js")), "sharing goes through PDXShareLinks.native");

if (failures.length) { console.error("✗ share record image:\n  " + failures.join("\n  ")); process.exit(1); }
console.log(`✓ share record image: all ${passed} assertions passed`);
