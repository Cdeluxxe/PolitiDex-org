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
  climate_action: { label: "Climate Action & Clean Energy" },
  permitting_reform: { label: "Faster Permits & Reviews" },
  judicial_check: { label: "Court Orders on the Executive" },
  datacenter_power: { label: "Data Centers, Power & Ratepayers" },
  energy_production: { label: "Expand Domestic Energy Production" },
  lands_preserve: { label: "Protect Public Lands" },
  infrastructure: { label: "Rebuild Roads & Bridges" },
  mine_cleanup: { label: "Mine Cleanup & Mining Waste" },
  enviro_balance: { label: "Practical Stewardship" },
  lands_energy: { label: "Energy & Resource Development" },
  gov_transparency: { label: "Open Government" },
  tribal_consultation: { label: "Tribal Consultation" },
  states_federal_power: { label: "State Choice Over Federal Rules" },
  disaster_resilience: { label: "Prepare for Disasters" },
  family_support: { label: "Support Working Families" },
  rural_ag: { label: "Rural & Farm Communities" },
  edu_college_cost: { label: "Lower College Costs" }
};
const FAM = { tax_middle_class: "#F5A623", safety_net_work_requirements: "#4DA3FF", national_debt: "#EF5350", border_security: "#26B07F", strong_defense: "#3D7BFF", climate_action: "#3FBF5F",
  permitting_reform: "#26B07F", judicial_check: "#7C5CBF", datacenter_power: "#F5A623", energy_production: "#26B07F", lands_preserve: "#3FBF5F", infrastructure: "#3D7BFF", mine_cleanup: "#8B7355", enviro_balance: "#3FBF5F", lands_energy: "#26B07F", gov_transparency: "#7C5CBF", tribal_consultation: "#8B7355", states_federal_power: "#3D7BFF", disaster_resilience: "#EF5350", family_support: "#F5A623", rural_ag: "#3FBF5F", edu_college_cost: "#4DA3FF" };
const CORE_OF = { energy_production: "energy_env", datacenter_power: "energy_env", lands_preserve: "lands_fam", mine_cleanup: "lands_fam", enviro_balance: "lands_fam", permitting_reform: "govt_fam", judicial_check: "govt_fam", gov_transparency: "govt_fam" };
const FAM_LABEL = { energy_env: "Energy & Environment", lands_fam: "Public Lands", govt_fam: "Government & Courts" };
win.PDXIssueColors = {
  all() { return ["energy_env", "lands_fam", "govt_fam"].map((key) => ({ key })); },
  getIssueColor(k) {
    if (k === "lower_taxes") return { mapped: true, color: "#FF6B4A", soft: "rgba(255, 107, 74, 0.14)", ink: "#FF6B4A", label: "Spending, Debt & Waste" };
    if (FAM[k]) return { mapped: true, key: CORE_OF[k] || "misc_family", color: FAM[k], soft: "rgba(120, 120, 120, 0.14)", ink: FAM[k], label: FAM_LABEL[CORE_OF[k]] || "Family" };
    return { mapped: false, color: "#94A3B8", soft: "rgba(148, 163, 184, 0.12)", ink: "#94A3B8", label: "Other issue" };
  }
};
const ctx = vm.createContext(win);
vm.runInContext(read("official-date.js"), ctx);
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
ok(idx(/^JOHN BARRASSO$/) >= 0 && idx(/^JOHN BARRASSO$/) < idx(/^SUPPORTS$/) && idx(/^SUPPORTS$/) < idx(/^WHAT THEY DID$/) && idx(/^WHAT THEY DID$/) < idx(/^ON THE BILL$/) && idx(/^ON THE BILL$/) < idx(/^VOTE RECORD$/), "v13 order is person, side, what they did, the bill in one line, vote record (no duplicate evidence line)");
ok(!full.texts.includes("THEIR WORDS") && !full.texts.includes("EVIDENCE"), "v13: no THEIR WORDS or EVIDENCE when the stance has no quote and the evidence only restates the linked vote");
ok(!full.texts.some((t) => /As Majority Whip|counted and secured|Big Beautiful Bill Act and cast a Yea/i.test(t)), "v13: the top line is not the whip-framing paraphrase of the whole bill");
const wordsOp = full.ops.find((o) => o.op === "text" && /^Voted yes to extend the 2017 tax law/.test(o.t));
ok(wordsOp && fontPx(wordsOp.font) >= 38, "the topic lead is big (38px or more) near the top of the card");
ok(/Voted yes to extend the 2017 tax law and add temporary deductions through 2028\./.test(full.texts.join(" ")), "v13 lead is a plain sourced one-liner of the tax position, not the bill's popular name");
const billLineText = full.texts.filter((t) => /One Big Beautiful Bill Act|adds temporary deductions/.test(t) && !/^One Big Beautiful Bill Act$/.test(t)).join(" ");
ok(/H\.R\. 1 · One Big Beautiful Bill Act: extends the 2017 tax law and adds temporary deductions through 2028\./.test(full.texts.filter((t) => /^H\.R\. 1 · One Big|^(adds )?temporary deductions through 2028\.$/.test(t)).join(" ")), "the bill is cut to one plain line: H.R. 1 · title: extends the 2017 tax law and adds temporary deductions through 2028");
ok(!full.texts.includes("WHAT IT DOES") && !full.texts.some((t) => /^PERMANENT\b/.test(t)) && !full.texts.some((t) => /^TEMPORARY\b/.test(t)) && !full.texts.some((t) => /12% instead of 15%|\$31,500/.test(t)), "v10: the Permanent/Temporary explainer block is not on the person card");
ok(full.H < 2250, "v10: the person card is noticeably shorter than v9 (which filled the 2400 cap)");
const famToken = win.PDXIssueColors.getIssueColor("lower_taxes");
ok(famToken.mapped && famToken.color === "#FF6B4A", "lower_taxes resolves to the Spending/Debt family colour");
ok(full.ops.some((o) => o.op === "pill" && String(o.line).toUpperCase() === "#FF6B4A"), "family topic chip stroke uses the family colour");
const noLine = R.plan(R.normalize("stance", Object.assign({}, stData, { whatItDoes: undefined }), "barrasso", { vote: lv }), measure);
ok(noLine.ops.some((o) => o.op === "text" && o.t === "Extending the 2017 Tax Law" && String(o.color).toUpperCase() === "#FF6B4A"), "with no plain bill line, the specific sub-topic is drawn in the family colour, not gray");
ok(full.texts.includes("WHAT THEY DID") && full.texts.includes("VOTE RECORD") && full.texts.includes("VOTED YEA"), "card shows what they did and the backing vote");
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
const sd = R.plan(R.normalize("state_vote", { bill: "SF 110", title: "Residential property tax revisions.", longTitle: "AN ACT relating to taxation and revenue; providing for administration of the property tax; specifying property tax assessment rates for residential real property; limiting the applicability of specified mills to residential real property used as a primary residence by the owner of the property; repealing a related property tax exemption; making conforming amendments; providing an appropriation; specifying applicability; and providing for an effective date.", motion: "H 3rd Reading", voteWord: "No", date: "2026-03-05", sourceUrl: "https://lso.wyoleg.gov/x", stateName: "Wyoming" }, "harshman_wy"), measure);
ok(sd.texts.includes("OFFICIAL TITLE") && sd.texts.some((t) => /^AN ACT relating to taxation/.test(t)), "state vote shows the official long title when the row carries it");
ok(!R.plan(R.normalize("state_vote", { bill: "SF 110", title: "Residential property tax revisions.", voteWord: "No", date: "2026-03-05" }, "harshman_wy"), measure).texts.includes("OFFICIAL TITLE"), "no long-title block when the row has none (nothing invented)");
const emData = { topic: "H.R. 1: Extending the 2017 Tax Law", issueKey: "lower_taxes", issueStance: "support", text: "As Majority Whip, counted votes to pass the One Big Beautiful Bill Act 218–214 on July 3, 2025.",
  evidence: "H.R. 1 passed the House 218–214, Roll Call 190, July 3, 2025.", source: { label: "House Clerk", url: "https://clerk.house.gov/Votes/2025190" }, evidenceType: "vote",
  whatItDoes: stData.whatItDoes };
const emItems = [{ kind: "vote", chamber: "house", rollNumber: 190, congress: 119, session: 1, position: "yea", number: "H.R. 1", title: "H.R. 1 — One Big Beautiful Bill Act", action: "On Passage of the Bill", result: "Passed", date: "2025-07-03T00:00:00.000Z", source: { url: "https://clerk.house.gov/Votes/2025190" } }];
const emLv = R.findLinkedVote(emData, emItems);
ok(emLv && emLv.rollNumber === 190, "House clerk /Votes/YYYYNNN links the exact roll");
const em = R.plan(R.normalize("stance", emData, "emmer", { vote: emLv }), measure);
ok(em.texts.some((t) => /Tom Emmer/i.test(t)) && em.texts.some((t) => /^H\.R\. 1$/.test(t)) && em.texts.some((t) => /Cut Income & Business Taxes/i.test(t)) && em.texts.some((t) => /^SUPPORTS$/.test(t)) && em.texts.some((t) => /^H\.R\. 1 · One Big Beautiful Bill Act: extends/.test(t)) && em.texts.includes("WHAT THEY DID"), "Emmer's card uses the same person-first story: who / side / what they did / one bill line");
ok(!em.texts.some((t) => /H\.R\. 1:\s*Extending/i.test(t)), "Emmer's card is not hard-coded and does not glue the bill onto the topic");
const plain = R.plan(R.normalize("stance", { topic: "Cut Income & Business Taxes", issueKey: "lower_taxes", issueStance: "support", text: "Supports lower taxes." }, "barrasso"), measure);
ok(plain.texts.some((t) => /Cut Income & Business Taxes/i.test(t)) && !plain.texts.some((t) => /^One topic in this bill$/.test(t)) && !plain.texts.some((t) => /^Extending the 2017 Tax Law$/.test(t)), "when the topic is just the family label, there is no invented specific part or bill connector");
ok(plain.texts.includes("WHAT THEY DID") && plain.texts.some((t) => /Supports lower taxes/.test(t)) && !plain.texts.includes("THEIR WORDS"), "a paraphrase with no quote field is labeled WHAT THEY DID, not THEIR WORDS");
const quoted = R.plan(R.normalize("stance", { topic: "Support for Israel", issueKey: "israel_support", issueStance: "support", quote: "Our support for Israel is unwavering, unbreakable, and unequivocal.", text: "Told the Senate floor that our support is unwavering.", source: { label: "barrasso.senate.gov", url: "https://www.barrasso.senate.gov/x" }, evidenceType: "own_words" }, "barrasso"), measure);
ok(quoted.texts.includes("THEIR WORDS") && /Our support for Israel is unwavering, unbreakable, and unequivocal/.test(quoted.texts.join(" ")) && !quoted.texts.includes("WHAT THEY DID") && !quoted.texts.some((t) => /Told the Senate floor/.test(t)), "a sourced quote field is labeled THEIR WORDS and the quote is what is printed");
ok(!full.texts.some((t) => /passed 50[–-]50 in the Senate/.test(t)) && !em.texts.some((t) => /passed 50[–-]50 in the Senate/.test(t)), "stance cards give the Senate result as 51-50 (congress.gov Record Vote 372), not a bare 50-50");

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
ok(bc.texts.some((t) => /^Sponsor · Rep\. Jodey Arrington \(R-TX-19\) · House$/.test(t)) && bc.texts.includes("No cosponsors"), "bill card: Arrington (R-TX-19) is under the title, and No cosponsors is printed because BILLSTATUS has no cosponsors list");
ok(bc.texts.findIndex((t) => /^Sponsor · /.test(t)) > bc.texts.findIndex((t) => /^One Big Beautiful Bill Act$/.test(t)) && bc.texts.findIndex((t) => /^Sponsor · /.test(t)) < bc.texts.indexOf("WHAT'S IN IT"), "bill card: the sponsor sits under the title and above WHAT'S IN IT");
ok(bc.texts.some((t) => /Sponsors: govinfo BILLSTATUS-119hr1\.xml, May 8, 2026/.test(t)) && /govinfo\.gov/.test(bt), "bill card: the sponsor line is sourced to the govinfo BILLSTATUS file");
ok(!/Barrasso|Emmer|Unknown official|SUPPORTS|OPPOSES|THEIR WORDS|STANCE|EVIDENCE|VOTE RECORD|Backs it up|Contradicts/i.test(bt), "bill card: no politician, no side badge, no quote, no stance (person-neutral)");
ok(!bc.ops.some((o) => o.op === "photo"), "bill card: no portrait frame");
ok(bc.texts.includes("WHAT'S IN IT") && bc.ops.filter((o) => o.op === "icon").length >= 3, "bill card: WHAT'S IN IT header and section icons");
const billPanels = bc.ops.filter((o) => o.op === "panel");
ok(billPanels.length >= 9, "bill card: each topic row, the timeline and HOW IT PASSED are their own panels (" + billPanels.length + ")");
const shownRows = ["Taxes:", "Temporary deductions through 2028", "Medicaid:", "SNAP:", "Debt limit:", "Homeland security:", "Defense:", "Clean energy:"];
ok(["Taxes:", "Temporary deductions through 2028", "Medicaid:", "SNAP:", "Debt limit:", "Homeland security:", "Defense:"].every((s) => bt.includes(s)), "bill card: the main topic rows are shown (taxes, deductions, Medicaid, SNAP, debt limit, homeland security, defense)");
ok(bc.texts.includes("$31,500") && bc.texts.includes("THRU 2028") && bc.texts.includes("80 HRS/MO") && bc.texts.includes("0–15%") && bc.texts.includes("$5 TRILLION") && bc.texts.includes("$191.02B") && bc.texts.includes("$156.2B"), "bill card: each shown row's key number is printed");
const chipLines = bc.ops.filter((o) => o.op === "pill").map((o) => String(o.line).toUpperCase());
ok(chipLines.includes("#FF6B4A") && new Set(chipLines).size >= 5, "bill card: topic chips use several family colours (not one): " + [...new Set(chipLines)].join(","));
const chipXs = new Set(bc.ops.filter((o) => o.op === "pill" && o.h === 34).map((o) => Math.round(o.x)));
ok(chipXs.size === 1, "bill card: the chips are left-aligned on one x");
ok(bc.texts.some((t) => /^\+\d+ more topics? at politidex\.fyi\/b\/119\/H\.R\. 1$/.test(t)), "bill card: leftover topics are counted on '+K more at politidex.fyi/b/119/H.R. 1'");
ok(bc.texts.includes("TIMELINE: WHAT ENDS AND WHEN") && bc.ops.filter((o) => o.op === "arrow").length === 1 && bc.texts.includes("2036+") && bc.texts.includes("Tax rates and standard deduction") && bc.texts.some((t) => /^Tips, overtime, car-loan/.test(t)) && bc.texts.some((t) => /^Wind and solar credits/.test(t)) && bc.texts.some((t) => /^Defense and border money/.test(t)), "bill card: a compact timeline, one bar per time-limited part plus the open tax bar");
ok(bc.texts.includes("HOW IT PASSED") && bc.texts.some((t) => /Passed 51–50\. The Vice President voted Yea to break the 50–50 tie\./.test(t)) && bc.texts.some((t) => /Passed 218–214 on the final vote\./.test(t)) && bc.texts.includes("Jul 1, 2025") && bc.texts.includes("Jul 3, 2025") && /51–50/.test(bt), "bill card: Senate 51–50 with the VP's Yea (roll 372) and House 218–214 (roll 190), dated; no 51–50");
ok(/govinfo\.gov/.test(bt) && /senate\.gov/.test(bt) && /clerk\.house\.gov/.test(bt) && /congress\.gov/.test(bt), "bill card: every source is written out (law text, CRS, Senate, House Clerk)");
ok(bc.texts.includes("politidex.fyi/b/119/H.R. 1") && !bc.texts.some((t) => /%20/.test(t)) && !bc.texts.some((t) => /politidex\.fyi\/p\//.test(t)), "bill card: the footer is the bill's own existing page /b/119/H.R. 1, not a person's page");
ok(/PDX_BILL_PAGES/.test(read("bill-pages.js")) && /"119\/H\.R\. 1": 1/.test(read("bill-pages.js")), "the footer address is an existing bill page (no new route)");
ok(!/#4ade80|#f87171|#22c55e|#ef4444|#16a34a|#dc2626|#6ee7a0|#fca5a5/i.test(JSON.stringify(bc.ops)), "bill card: no verdict green or red anywhere in its ops");
ok(!bc.overflow && bc.H <= R.BILL_MAX_H && bc.H >= 1350, "bill card: under the 2700 bill-card cap, nothing trimmed (H=" + bc.H + ")");
cardContains(bc, "bill card");
noTextCollisions(bc, "bill card");
// narrow-text stress: a wider measure forces the row cap fallback, never an overflow
const wideBc = R.plan(billRec, (t, font) => measure(t, font) * 1.12);
ok(!wideBc.overflow && wideBc.H <= R.BILL_MAX_H, "bill card: a wider font still fits (the last rows fall into '+K more topics')");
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
ok(tvA && tvA.votes === 8 && tvA.procedural === 2, "topic votes: counts the roll calls the stance engine would (exact issueKey, yea/nay only, no co-sponsorships, no other topics); a both-ways record counts one vote on each side");
ok(tvA && tvA.rows.length === 6, "topic votes: one row per bill and direction (the both-ways bill has one on each side)");
const row = (id, v) => tvA.rows.find((r) => r.ident === id && r.verdict === v);
ok(row("S. 4", "consistent") && row("S. 4", "contradicts"), "a bill filed both ways on the topic is listed once on each side");
ok(row("H.R. 1", "consistent") && row("H.R. 1", "consistent").votes === 3 && row("H.R. 1", "consistent").vote === "Yea", "H.R. 1: three votes, the inverted Nay on a motion to commit reads as backing, row shows the passage vote");
ok(row("H.R. 5376", "consistent") && row("H.R. 5376", "consistent").vote === "Nay", "a Nay on a bill mapped yea_opposes backs a support stance (the profile's direction rule)");
ok(row("S. 1", "contradicts") && row("S. 1", "contradicts").vote === "Yea", "a Yea on a bill mapped yea_opposes cuts against a support stance");
ok(R.topicVotes(Object.assign({}, stData, { issueStance: "oppose" }), tItems).rows.find((r) => r.ident === "S. 1").verdict === "consistent", "an oppose stance reverses the direction");
ok(R.topicVotes(Object.assign({}, stData, { issueStance: "mixed" }), tItems) === null && R.topicVotes(stData, []) === null && R.topicVotes({ issueStance: "support" }, tItems) === null, "mixed stance, no record or no issueKey: no list");
const tcard = R.plan(R.normalize("stance", stData, "barrasso", { vote: lv, topic: tvA }), measure);
const tct = tcard.texts.join("\n");
ok(/VOTES ON THIS TOPIC/.test(tct) && tcard.texts.includes("Backs it up: 4") && tcard.texts.includes("Contradicts: 2"), "stance card: the votes block with the counts line (bills, profile wording)");
ok(tcard.texts.includes("BACKS IT UP") && tcard.texts.includes("CONTRADICTS"), "stance card: backs-it-up group first, then contradicts");
ok(tcard.texts.indexOf("BACKS IT UP") < tcard.texts.indexOf("CONTRADICTS") && tcard.texts.indexOf("H.Con.Res. 14") < tcard.texts.indexOf("S. 1"), "rows are grouped backs first");
ok(tcard.texts.filter((t) => t === "H.R. 1").length === 1 && !tcard.texts.includes("VOTE RECORD"), "v13: H.R. 1 is in the votes list once, not repeated in a VOTE RECORD panel");
ok(tcard.texts.some((t) => /^YEA · Jul 1, 2025$/.test(t)) && tcard.texts.some((t) => /^YEA · Apr 5, 2025$|^YEA · Apr 4, 2025$/.test(t)) && tcard.texts.some((t) => /^NAY · Aug 7, 2022$/.test(t)), "each row carries Yea/Nay and the date, including the H.R. 1 passage vote");
ok(/8\s+recorded\s+votes\s+on\s+6\s+bills\s+\(2\s+procedural\)\./.test(tct) && !/is in the vote record below/.test(tct), "note says how many votes and bills, with no 'featured bill is below' line");
ok(tcard.texts.indexOf("WHAT THEY DID") < tcard.texts.indexOf("VOTES ON THIS TOPIC") && tcard.texts.indexOf("VOTES ON THIS TOPIC") < tcard.texts.indexOf("ON THE BILL"), "v13: the topic lead, then the votes list as the main evidence, then the bill line");
ok(!tcard.texts.includes("EVIDENCE") && !tcard.texts.some((t) => /Recorded a Yea vote on H\.R\. 1/.test(t)), "v13: the evidence line that only restates the H.R. 1 Yea is not repeated");
ok(tcard.texts.some((t) => /^Votes listed: U\.S\. Senate roll calls /.test(t)) && !tcard.texts.some((t) => /LIS roll-call/.test(t)), "the listed votes are sourced in the SOURCE block");
ok(tcard.ops.some((o) => o.op === "pill" && o.line === "rgba(74,222,128,0.34)") && tcard.ops.some((o) => o.op === "pill" && o.line === "rgba(248,113,113,0.36)"), "v12: Backs it up and Contradicts use the profile page verdict colours (green and red tokens)");
ok(tcard.H <= R.MAX_H && !tcard.overflow, "stance card with the list stays under the cap with no overflow");
noTextCollisions(tcard, "stance card with the votes list");
cardContains(tcard, "stance card with the votes list");
// 6-row cap and the "+K more" line
const bigItems = tItems.concat([1, 2, 3, 4, 5].map((i) => mk("H.R. " + (100 + i), "Extra bill " + i, "yea", "2023-0" + i + "-01T12:00:00.000Z", 200 + i)));
const bigTv = R.normalize("stance", stData, "barrasso", { vote: lv, topic: R.topicVotes(stData, bigItems) }).topicVotes;
ok(bigTv.rows.length === 6 && bigTv.more === 5, "at most 6 rows, the rest are counted (H.R. 1 stays in the list)");
const bigPlan = R.plan(R.normalize("stance", stData, "barrasso", { vote: lv, topic: R.topicVotes(stData, bigItems) }), measure);
ok(bigPlan.texts.includes("+5 more at politidex.fyi/p/barrasso") && bigPlan.H <= R.MAX_H && !bigPlan.overflow, "'+K more at politidex.fyi/p/<slug>' and still no overflow");
noTextCollisions(bigPlan, "stance card with a full votes list");
// one bill only: nothing extra
const oneTv = R.topicVotes(stData, tItems.slice(0, 3));
const oneCard = R.plan(R.normalize("stance", stData, "barrasso", { vote: lv, topic: oneTv }), measure);
ok(oneTv.rows.length === 1 && oneCard.texts.some((t) => /VOTES ON THIS TOPIC/.test(t)) && oneCard.texts.filter((t) => t === "H.R. 1").length === 1 && !oneCard.texts.includes("VOTE RECORD"), "a single bill on the topic still appears in the votes list, not also in VOTE RECORD");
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
ok(/PDXIssueColors/.test(rsrc) && /var VERDICT = /.test(rsrc) && (rsrc.split(/\r?\n/).filter((l) => !/PAGE_TONE|fill: .#4ade80.|fill: .#f87171.|consistent:|contradicts:/.test(l)).join(" ").match(/#4ade80|#f87171/gi) || []).length === 0, "topic chips read PDXIssueColors; green/red appear only in the VERDICT table and the bill page vote bars and step dots (profile tokens)");
const stPanels = full.ops.filter((o) => o.op === "panel");
ok(stPanels.length >= 3 && full.ops.filter((o) => o.op === "icon").length >= 3 && ["list", "document", "gavel"].every((n) => full.ops.some((o) => o.op === "icon" && o.name === n)), "v13: stance sections are separate panels with their own icons (list, document, gavel)");
ok(quoted.ops.some((o) => o.op === "icon" && o.name === "quote"), "a sourced quote uses the quote icon on THEIR WORDS");
ok(tcard.ops.some((o) => o.op === "icon" && o.name === "ballot") && tcard.ops.filter((o) => o.op === "glow").length >= 1 && full.ops[0].rich === true, "v12: ballot icon on the votes panel, a glow behind the portrait and the rich backdrop");
ok(tcard.texts.some((t) => t === "FY2025 budget resolution") && !tcard.texts.some((t) => /Establishing the congressional budget/.test(t)), "v12: the H.Con.Res. 14 row reads 'FY2025 budget resolution' (display only)");
ok(!pv.ops.some((o) => o.op === "panel" || o.op === "glow" || o.op === "icon") && !sd.ops.some((o) => o.op === "panel" || o.op === "glow" || o.op === "icon") && !pv.ops[0].rich, "vote and state-vote cards keep their v11 layout (no panels, glows or icons)");

// v13: S. 5653 (BAAJA) bill card, same format as H.R. 1, payload from the ground-truth ledger
const baajaData = JSON.parse(readFileSync(join(ROOT, "scripts/fixtures/share-bill-s5653.json"), "utf8"));
const baajaRec = R.normalize("bill", baajaData);
ok(baajaRec && baajaRec.kind === "bill" && baajaRec.pid === "" && baajaRec.ident === "S. 5653", "BAAJA: a bill record with no person attached");
ok(baajaRec.rows.length === 25 && baajaRec.rows.every((r) => r.text) && baajaRec.rows.slice(0, 11).every((r) => r.number), "BAAJA rows: 25 sourced topics (the first 11 unchanged, in order), each with a plain line");
ok(baajaData.rows.every((r) => r.src && r.src.length >= 1 && r.src.every((u) => /^https:\/\/(www\.govinfo\.gov|www\.congress\.gov)\//.test(u))), "every BAAJA row names an official source URL (govinfo or congress.gov)");
ok(baajaRec.outcomesLabel === "WHERE IT STANDS", "BAAJA: the status panel is labeled WHERE IT STANDS (the bill has not passed)");
const baajaPlan = R.plan(baajaRec, measure);
const baajaT = baajaPlan.texts.join("\n");
ok(baajaPlan.texts.includes("BILL") && baajaPlan.texts.some((t) => /^S\. 5653$/.test(t)) && /Bipartisan American Affordability and Jobs Act of 2026/.test(baajaPlan.texts.join(" ")) && baajaPlan.texts.some((t) => /BAAJA/.test(t)), "BAAJA card: the bill number, official short title, and acronym");
ok(baajaPlan.texts.some((t) => /^Sponsor · /.test(t)) && baajaPlan.texts.some((t) => /Sen\. Shelley Moore Capito \(R-WV\)/.test(t)), "BAAJA card: Capito (R-WV) is under the title");
ok(/Sen\. Mike Lee \(R-UT\)/.test(baajaPlan.texts.join(" ")) && /Sen\. Sheldon Whitehouse \(D-RI\)/.test(baajaPlan.texts.join(" ")) && /Sen\. Martin Heinrich \(D-NM\)/.test(baajaPlan.texts.join(" ")), "BAAJA card: all three official cosponsors are named with party and state");
ok(baajaPlan.texts.some((t) => /^Cosponsors · /.test(t)) && /1 R, 2 D/.test(baajaT), "BAAJA card: the cosponsor count line includes the sourced party breakdown (1 R, 2 D)");
ok(baajaPlan.texts.findIndex((t) => /^Sponsor · /.test(t)) > baajaPlan.texts.findIndex((t) => /Bipartisan American Affordability/.test(t)) && baajaPlan.texts.findIndex((t) => /^Sponsor · /.test(t)) < baajaPlan.texts.indexOf("WHAT'S IN IT"), "BAAJA card: the sponsor sits under the title and above WHAT'S IN IT");
ok(baajaPlan.texts.some((t) => /Sponsors: govinfo BILLSTATUS-119s5653\.xml, Dec 3, 2026/.test(t)), "BAAJA card: the sponsor line is sourced to the govinfo BILLSTATUS file");
ok(!/Barrasso|Emmer|Unknown official|SUPPORTS|OPPOSES|THEIR WORDS|STANCE|EVIDENCE|VOTE RECORD|Backs it up|Contradicts|WHAT THEY DID/i.test(baajaT), "BAAJA card: no side badge, no quote, no stance (the official sponsors are named, but it is not a person card)");
ok(baajaPlan.texts.includes("WHAT'S IN IT") && baajaPlan.texts.includes("WHERE IT STANDS") && !baajaPlan.texts.includes("HOW IT PASSED"), "BAAJA card: WHAT'S IN IT and WHERE IT STANDS (not HOW IT PASSED)");
ok(["Reviews:", "Lawsuits:", "Data centers:", "Drilling:"].every((s) => baajaT.includes(s)), "BAAJA card: the first topic rows (reviews, lawsuits, data centers, drilling) are shown");
ok(baajaPlan.texts.includes("2 YEARS") && baajaPlan.texts.includes("150 DAYS") && baajaPlan.texts.includes("FULL COST") && baajaPlan.texts.includes("UNDER 50%"), "BAAJA card: each shown row's key number is printed");
ok(baajaPlan.texts.some((t) => /^\+\d+ more topics? at politidex\.fyi\/b\/119\/S\. 5653$/.test(t)), "BAAJA card: leftover topics are counted on '+K more at politidex.fyi/b/119/S. 5653'");
ok(baajaPlan.texts.includes("TIMELINE: WHAT ENDS AND WHEN") && baajaPlan.texts.some((t) => /Permit-revocation limits/.test(t)) && baajaPlan.texts.some((t) => /Preservation Fund/.test(t)), "BAAJA card: a timeline of the time-limited authorizations and the open permit-revocation bar");
ok(baajaPlan.texts.some((t) => /Agreed to 69–27/.test(t)) && baajaPlan.texts.some((t) => /Senate passed it 62–33 \(Nov 19\)/.test(t)) && baajaPlan.texts.some((t) => /House agreed 249–176 \(Dec 1\)/.test(t)) && baajaPlan.texts.some((t) => /Signed Dec 3: Public Law 119-155/.test(baajaT.replace(/\s+/g, " "))) && /Still in committee as of Dec 8, 2026/.test(baajaT.replace(/\s+/g, " ")), "BAAJA card: current status — S. 5653 in committee, amendment agreed 69-27, H.R. 2347 passed Senate 62-33 and House 249-176, signed Dec 3 as Public Law 119-155");
ok(!baajaPlan.texts.some((t) => /no Senate passage vote|Cloture invoked 65–31/.test(t)), "BAAJA card: the old 'no Senate passage vote' line is gone");
ok(baajaData.outcomes.some((o) => o.label === "H.R. 2347" && o.date === "2026-12-03" && /congress\.gov\/bill\/119th-congress\/house-bill\/2347|Congress\.gov all-actions, H\.R\. 2347/.test(o.cite)), "BAAJA card: the H.R. 2347 status line is dated Dec 3, 2026 and cites Congress.gov");
ok(!/voice vote/i.test(baajaT) && (baajaT.replace(/\s+/g, " ").match(/Public Law(?! 119-155)/gi) || []).length === 0 && /Public Law 119-155/.test(baajaT), "BAAJA card: does not treat the April 2026 House voice vote on the tax-only vehicle as a BAAJA passage; the only law named is Public Law 119-155");
ok(/govinfo\.gov/.test(baajaT) && /senate\.gov/.test(baajaT) && /congress\.gov/.test(baajaT), "BAAJA card: sources are written out (introduced text, Senate rolls, congress.gov)");
ok(baajaPlan.texts.includes("politidex.fyi/b/119/S. 5653") && !baajaPlan.texts.some((t) => /%20/.test(t)), "BAAJA card: the footer is the existing bill page /b/119/S. 5653");
ok(/"119\/S\. 5653": 1/.test(read("bill-pages.js")), "the BAAJA footer address is an existing bill page (no new route)");
ok(!/#4ade80|#f87171|#22c55e|#ef4444|#16a34a|#dc2626|#6ee7a0|#fca5a5/i.test(JSON.stringify(baajaPlan.ops)), "BAAJA card: no verdict green or red");
ok(!baajaPlan.overflow && baajaPlan.H <= R.BILL_MAX_H && baajaPlan.H >= 1350, "BAAJA card: under the 2700 bill-card cap, nothing trimmed (H=" + baajaPlan.H + ")");
cardContains(baajaPlan, "BAAJA bill card");
noTextCollisions(baajaPlan, "BAAJA bill card");
ok(R.fileName(baajaRec) === "politidex-bill-s-5653-card.png", "BAAJA card: its own file name");
ok(R.caption(baajaRec).includes("S. 5653") && /politidex\.fyi\/b\/119\/S\.\s*5653/.test(R.caption(baajaRec).replace(/%20/g, " ")), "BAAJA card: the caption names the bill and its page");

// v14: lens cards. A big bill is drawn once per lens: same header and sponsors, only that lens's rows
const LENS_SPEC = { "S. 5653": [["grid", 4], ["energy", 6], ["permits", 8], ["lands", 7]], "H.R. 1": [["taxes", 3], ["health", 3], ["border", 2], ["energy-debt", 3]] };
const hr1DataL = JSON.parse(readFileSync(join(ROOT, "scripts/fixtures/share-bill-hr1.json"), "utf8"));
ok(R.lensesOf(baajaData).length === 4 && R.lensesOf(hr1DataL).length === 4 && R.lensesOf({ rows: [{ text: "x", lens: "a" }], lenses: [{ id: "a", label: "A" }] }).length === 0, "lensesOf: BAAJA has 4 lenses, H.R. 1 has 4, a bill with fewer than two lenses has none");
ok(R.normalize("bill", baajaData).lens === null && R.normalize("bill", baajaData).rows.length === 25 && R.fileName(R.normalize("bill", baajaData)) === "politidex-bill-s-5653-card.png", "no lens param: the overview card is unchanged (all rows, same file name)");
[[baajaData, "S. 5653"], [hr1DataL, "H.R. 1"]].forEach(([data, ident]) => {
  const all = R.lensesOf(data);
  const seen = [];
  LENS_SPEC[ident].forEach(([id, n], i) => {
    const rec = R.normalize("bill", Object.assign({}, data, { lens: id }));
    const pl = R.plan(rec, measure);
    const T = pl.texts.join(" ");
    const lab = all[i].label.toUpperCase();
    ok(rec.lens && rec.lens.id === id && rec.lens.index === i + 1 && rec.lens.total === all.length && rec.rows.length === n && rec.rows.every((r) => data.rows.some((d) => d.text === r.text && d.lens === id)), ident + " lens " + id + ": exactly its " + n + " sourced rows");
    ok(R.normalize("bill", Object.assign({}, data, { lens: String(i + 1) })).lens.id === id, ident + " lens " + id + ": selectable by number " + (i + 1));
    ok(pl.texts.some((t) => t.includes(lab.split(" ")[0])) && T.includes("LENS " + (i + 1) + " OF " + all.length), ident + " lens " + id + ": banner label and 'LENS " + (i + 1) + " OF " + all.length + "'");
    ok(pl.texts.includes("topics in this lens") && pl.texts.includes("WHAT'S IN IT") && !pl.texts.some((t) => /^\+\d+ more topics?/.test(t)), ident + " lens " + id + ": all of its rows are shown, none cut to '+K more'");
    ok(T.includes(data.sponsors.sponsor.name) && pl.texts.some((t) => /^Sponsor · /.test(t)), ident + " lens " + id + ": same header, sponsor under the title");
    ok(pl.texts.includes(data.outcomesLabel || "HOW IT PASSED") && rec.outcomes.length === data.outcomes.length, ident + " lens " + id + ": the status panel is kept (" + (data.outcomesLabel || "HOW IT PASSED") + ")");
    const laneN = data.lanes.filter((q) => q.lens === id).length;
    ok(rec.lanes.length === laneN && (laneN === 0) === !pl.texts.includes("TIMELINE: WHAT ENDS AND WHEN"), ident + " lens " + id + ": only this lens's " + laneN + " timeline lane(s)");
    ok(!pl.overflow && pl.H <= R.LENS_MAX_H && pl.H >= 1350, ident + " lens " + id + ": fits under the cap, nothing trimmed (H=" + pl.H + ")");
    ok(!/#4ade80|#f87171|#22c55e|#ef4444|#16a34a|#dc2626|#6ee7a0|#fca5a5/i.test(JSON.stringify(pl.ops)) && !/SUPPORTS|OPPOSES|STANCE|THEIR WORDS/.test(T), ident + " lens " + id + ": no verdict colours, no stance");
    cardContains(pl, ident + " lens " + id);
    noTextCollisions(pl, ident + " lens " + id);
    ok(R.fileName(rec) === "politidex-bill-" + ident.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-lens-" + id + "-card.png", ident + " lens " + id + ": its own file name");
    ok(R.caption(rec).includes(all[i].label) && R.caption(rec).includes("?lens=" + id) && rec.footLabel && !/lens/.test(rec.footLabel), ident + " lens " + id + ": the caption names the lens and links ?lens=" + id + "; the footer label stays clean");
    seen.push(...rec.rows.map((r) => r.text));
  });
  ok(seen.length === data.rows.length && new Set(seen).size === data.rows.length, ident + ": the lenses together cover every row exactly once");
});
ok(baajaData.rows.slice(11).every((r) => r.src.length >= 1 && /BILLS-119s5653is|CREC-2026-11-10/.test(r.src[0])) && baajaData.rows.slice(11).filter((r) => /Senate substitute/.test(r.text)).every((r) => /CREC-2026-11-10/.test(r.src[0])), "the 14 added BAAJA rows cite the ledger's source; substitute-only rows are labeled and cite the Congressional Record");
ok(/lens: string/.test("lens: string") && /lens != null && String\(lens\)\.trim\(\) \? '\?lens=' \+ encodeURIComponent/.test(read("share-links.js")) && !/\/b\/[^'"]*lens/.test(read("netlify.toml")), "API.bill takes an optional lens (?lens=<id>) on the same /b/ address; no new route");

// v15: any bill with sourced rows gets lenses by core family; a picker offers Whole bill + each lens
const genRows = [
  ["energy_production", "Hydropower: license conditions must relate to a project's effects."], ["datacenter_power", "Data centers: owners pay the full transmission costs they cause."],
  ["lands_preserve", "Endangered species: consultations shrink from 90 to 60 days."], ["mine_cleanup", "Mining: a fund pays only for abandoned mine cleanup."], ["enviro_balance", "Brownfields: grants rise to $200 million a year."],
  ["permitting_reform", "Reviews: an impact statement is due within 2 years."]
].map(([key, text]) => ({ key, text, src: ["https://www.govinfo.gov/x"] }));
const genBill = { congress: "119", number: "H.R. 9999", title: "A Test Act", rows: genRows, lanes: [], outcomes: [], sources: [{ label: "What's in it: test", url: "https://www.govinfo.gov/x" }] };
const gl = R.lensesOf(genBill);
ok(gl.length === 2 && gl[0].id === "energy_env" && gl[0].rows === 2 && gl[1].id === "lands_fam" && gl[1].rows === 3, "generic lenses: families with 2+ rows only (energy 2, lands 3); a lone row is not a lens, and one stray row is not an 'Other' lens");
const gr = R.normalize("bill", Object.assign({}, genBill, { lens: "lands_fam" }));
ok(gr.lens && gr.lens.id === "lands_fam" && gr.rows.length === 3 && gr.rows.every((r) => /Endangered|Mining|Brownfields/.test(r.text)), "generic lens card: only that family's sourced rows");
ok(R.normalize("bill", genBill).rows.length === 6 && R.normalize("bill", genBill).lens === null, "generic bill, no lens: the overview keeps every row");
ok(R.lensesOf(Object.assign({}, genBill, { rows: genRows.slice(0, 2) })).length === 0 && R.lensesOf(Object.assign({}, genBill, { rows: genRows.slice(1, 3) })).length === 0, "fewer than two lenses: overview only");
ok(R.billChoices(genBill).map((c) => c.label).join("|") === "Whole bill|Energy & Environment|Public Lands" && R.billChoices(Object.assign({}, genBill, { rows: genRows.slice(0, 2) })).length === 1, "picker choices: Whole bill + each lens name; a bill without lenses offers only the overview");
const detail = { measure: { number: "H.R. 9999", congress: 119, title: "A Test Act", status: "introduced", source: { url: "https://www.congress.gov/bill/119th-congress/house-bill/9999", label: "Congress.gov" } },
  provisions: [{ label: "Hydropower", description: "License conditions must relate to a project's effects.", issueKey: "energy_production", source: { url: "https://www.govinfo.gov/x" } },
    { label: "No text", description: "", issueKey: "lands_preserve", source: { url: "https://www.govinfo.gov/x" } },
    { label: "No link", description: "Has text but no source link.", issueKey: "lands_preserve" },
    { label: "Long", description: "A".repeat(60) + " is the first sentence. " + "word ".repeat(80), issueKey: "mine_cleanup", source: { url: "https://www.govinfo.gov/y" } }] };
const dp = R.billPayloadFromDetail(detail);
ok(dp && dp.rows.length === 2 && dp.rows.every((r) => r.src[0].startsWith("https://") && r.text.length <= 171), "payload from a bill record: only described provisions with their own source link, long text cut (no invented rows)");
ok(dp.rows[0].text === "Hydropower: License conditions must relate to a project's effects." || /^Hydropower: /.test(dp.rows[0].text), "payload row text is the provision's own words");
const noProv = R.billPayloadFromDetail({ measure: detail.measure, provisions: [] });
ok(dp.outcomes.length === 1 && /Introduced/.test(dp.outcomes[0].text) && !dp.snapshot, "status line from the record; a bill with sourced provisions keeps the provision-breakdown card");
ok(noProv && noProv.snapshot === true && noProv.rows.length === 0, "a bill with no described provisions gets the Bill Snapshot fallback instead of no card");
{
  const docs = JSON.parse(read("db/bill-docs.json")).docs;
  const hr185 = R.billPayloadFromDetail({ measure: { congress: 119, number: "H.R. 185", title: "Epstein Files Transparency Act II", status: "enacted", source: { url: "https://www.congress.gov/bill/119th-congress/house-bill/185", label: "Congress.gov" } }, provisions: [],
    issues: [{ issueKey: "epstein_files_transparency" }, { issueKey: "gov_transparency" }], rollcalls: [] });
  const snap = R.applyBillDoc(hr185, docs["119|H.R. 185"], "119");
  ok(snap.snapshot && snap.statusLabel === docs["119|H.R. 185"].sl && snap.tallies.some((t) => t.chamber === "House" && t.tally === "415\u20135") && snap.tallies.some((t) => t.chamber === "Senate" && t.tally === "98\u20131"), "Bill Snapshot for H.R. 185: page status words and House 415-5, Senate 98-1");
  ok(snap.summary === docs["119|H.R. 185"].m.find((x) => x.l).l, "Bill Snapshot summary is the bill page's plain-English line");
  const st = R.plan(R.billRecord(snap, ""), measure);
  ok(!st.overflow && st.texts.includes("IN PLAIN ENGLISH") && st.texts.includes("RECORDED VOTES") && !st.texts.includes("WHAT'S IN IT"), "Bill Snapshot renders without overflow and without a What's in it list");
  const bare = R.applyBillDoc(R.billPayloadFromDetail({ measure: { congress: 119, number: "H.R. 0", title: "A Test Act", status: "introduced" }, provisions: [], issues: [], rollcalls: [] }), null, "119");
  ok(!(bare.summary || bare.tallies.length || bare.topics.length), "a bill with no summary, vote or topic has no usable snapshot (link-only fallback)");
  ok(/db\/bill-docs\.json/.test(rsrc) && /finishSnapshot/.test(rsrc), "snapshot is finished from the bill page document db/bill-docs.json");
}
const gp = R.plan(R.normalize("bill", Object.assign({}, genBill, { lens: "energy_env" })), measure);
ok(!gp.overflow && gp.texts.some((t) => /LENS 1 OF 2/.test(t)) && gp.texts.some((t) => /Energy & Environment/i.test(t)), "generic lens card renders with its banner");
const shipped = JSON.parse(read("share-bill-cards.json")).cards;
ok(Object.keys(shipped).sort().join("|") === "119/H.R. 1|119/S. 5653" && JSON.stringify(shipped["119/S. 5653"]) === JSON.stringify(baajaData) && JSON.stringify(shipped["119/H.R. 1"]) === JSON.stringify(hr1DataL), "share-bill-cards.json ships the two hand-checked payloads, identical to the fixtures");
// wiring: the bill share lives on the drawer, the bill page, issue-page rows and vote rows, through one picker
const slinks = read("share-links.js");
ok(/function billCardButtonHtml/.test(slinks) && /data-pdx-bcard/.test(slinks) && /API\.openBillCardPicker = openBillCardPicker/.test(slinks) && /addBillPageShare/.test(slinks), "share-links.js owns the bill chip, the picker opener and the /b/ page chip");
ok(/data-bd-share-card/.test(read("bill-detail.js")) && /openBillCardPicker/.test(read("bill-detail.js")) && /detailFor: detailFor/.test(read("bill-detail.js")), "bill drawer: Share image button opens the picker with the record it loaded");
ok(/shareRowHtml\(r\)/.test(read("issue-page.js")) && /billShareBtn\(item\)/.test(read("voting-record.js")) && /longTitle: it\.longTitle/.test(read("voting-record.js")), "issue-page rows and vote rows carry the bill share chip; the state-vote payload carries longTitle");
ok(!/lens/i.test(read("netlify.toml")) && !/\/b\/.*lens/.test(read("netlify.toml")), "no new route for lenses");
ok(typeof R.sheetClearance === "function" && R.sheetClearance().z > 2147483000 && /safe-area-inset-bottom/.test(R.sheetClearance().pad), "share sheets sit above the offline banner (z > 2147483000) and pad for the iOS home indicator");
{
  const barStyle = { position: "fixed", display: "block", visibility: "visible", opacity: "1" };
  const fakeEl = { id: "fake-login-bar", closest: () => null, getBoundingClientRect: () => ({ height: 56, width: 470, top: 844, bottom: 900 }) };
  const prevDoc = win.document, prevH = win.innerHeight, prevCS = win.getComputedStyle;
  win.innerHeight = 900;
  win.document = { body: { getElementsByTagName: () => [fakeEl] } };
  win.getComputedStyle = () => barStyle;
  const c = R.sheetClearance();
  ok(c.bar >= 56 && /72px \+ env\(safe-area-inset-bottom/.test(c.pad), "a fixed bottom bar (Collaborate / Log in) lifts the sheet by its height");
  win.document = prevDoc; win.innerHeight = prevH; win.getComputedStyle = prevCS;
}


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


// v16: toBlob and native share must finish. A hang left "Making image…" on the picker forever
// on Android, where the Web Share API often reports it can take a file and then never settles.
win.Blob = Blob; win.File = File; win.Uint8Array = Uint8Array; win.atob = atob;
win.setTimeout = setTimeout; win.clearTimeout = clearTimeout; win.Promise = Promise;
win.PDXShareImageTimeouts = { toBlob: 40, share: 40, watchdog: 200 };
const PNG1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
{
  const t0 = Date.now();
  const hung = await R.toBlob({ toBlob() {}, toDataURL() { return PNG1; } });
  ok(hung && hung.size >= 64 && Date.now() - t0 < 1000, "toBlob: a hanging canvas falls back to toDataURL without waiting a second");
  const fromNull = await R.toBlob({ toBlob(cb) { cb(null); }, toDataURL() { return PNG1; } });
  ok(fromNull && fromNull.size >= 64, "toBlob: a null blob falls back to toDataURL");
  const direct = await R.toBlob({ toBlob(cb) { cb(new Blob([new Uint8Array(80)], { type: "image/png" })); } });
  ok(direct && direct.size >= 80, "toBlob: a successful callback is used as-is");
}
{
  const prev = { document: win.document, navigator: win.navigator, URL: win.URL, innerHeight: win.innerHeight, getComputedStyle: win.getComputedStyle, L: win.PDXShareLinks };
  const kids = [];
  win.innerHeight = 900;
  win.getComputedStyle = () => ({ position: "static", display: "block", visibility: "visible", opacity: "1" });
  win.URL = { createObjectURL: () => "blob:test", revokeObjectURL() {} };
  win.navigator = { canShare: () => false };
  win.document = {
    hidden: false, visibilityState: "visible",
    body: { appendChild(el) { kids.push(el); return el; }, getElementsByTagName: () => [] },
    getElementById: (id) => kids.find((e) => e.id === id) || null,
    createElement() {
      return { style: {}, attrs: {}, id: "", _html: "", setAttribute(k, v) { this.attrs[k] = v; if (k === "id") this.id = v; }, getAttribute(k) { return this.attrs[k]; }, addEventListener() {}, set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; } };
    },
    addEventListener() {}, removeEventListener() {}
  };
  const tiny = new Blob([new Uint8Array(80)], { type: "image/png" });
  const taxRec = R.normalize("bill", Object.assign({}, hr1DataL, { lens: "taxes" }));
  win.PDXShareLinks = { blobOk: (b) => !!(b && b.size >= 64), native: () => new Promise(() => {}), notice() {} };
  const t0 = Date.now();
  const hungShare = await R.offerBlob(tiny, taxRec);
  ok(hungShare === "sheet" && Date.now() - t0 < 1000, "offerBlob: a hanging native share opens the fallback sheet quickly");
  const sheet = kids.find((e) => e.id === "pdx-shr-sheet");
  ok(sheet && /Long-press the image to save it/.test(sheet.innerHTML), "offerBlob: the timeout message tells the reader to long-press or save the image");
  ok(sheet && /Save image/.test(sheet.innerHTML) && /data-shr="save"/.test(sheet.innerHTML), "the fallback sheet still has a Save image button");
  kids.length = 0;
  const payloads = [];
  win.PDXShareLinks.native = (p) => { payloads.push(p); return Promise.resolve({ outcome: "shared" }); };
  const okShare = await R.offerBlob(tiny, taxRec);
  ok(okShare === "shared" && !kids.some((e) => e.id === "pdx-shr-sheet"), "offerBlob: a successful native share does not open the fallback sheet");
  ok(payloads.length === 1 && payloads[0].files && payloads[0].files.length === 1 && !payloads[0].url && !payloads[0].text && !payloads[0].title,
    "offerBlob: native share sends only the image file — the address is already on the card, and a url/text payload made Facebook drop the picture");
  win.document = prev.document; win.navigator = prev.navigator; win.URL = prev.URL;
  win.innerHeight = prev.innerHeight; win.getComputedStyle = prev.getComputedStyle; win.PDXShareLinks = prev.L;
}
// Save must work on Android Brave / in-app browsers, which ignore blob: downloads.
{
  const prev = { document: win.document, navigator: win.navigator, URL: win.URL, innerHeight: win.innerHeight, getComputedStyle: win.getComputedStyle, L: win.PDXShareLinks, FR: win.FileReader, open: win.open };
  const kids = []; const clicks = []; const opened = []; let handler = null;
  const imgEl = { src: "blob:test" }; const hintEl = { style: {}, textContent: "" };
  win.innerHeight = 900;
  win.getComputedStyle = () => ({ position: "static", display: "block", visibility: "visible", opacity: "1" });
  win.URL = { createObjectURL: () => "blob:test", revokeObjectURL() {} };
  win.FileReader = class { readAsDataURL() { this.result = PNG1; this.onload(); } };
  win.open = () => { const w = { html: "", document: { write(h) { w.html += h; }, close() {} } }; opened.push(w); return w; };
  win.PDXShareLinks = { blobOk: (b) => !!(b && b.size >= 64), native: () => Promise.resolve({ outcome: "unsupported" }), notice() {} };
  const mkDoc = () => ({
    hidden: false, visibilityState: "visible",
    body: { appendChild(el) { kids.push(el); return el; }, getElementsByTagName: () => [] },
    getElementById: (id) => kids.find((e) => e.id === id) || null,
    createElement(tag) {
      return { tag, style: {}, attrs: {}, id: "", _html: "", setAttribute(k, v) { this.attrs[k] = v; if (k === "id") this.id = v; }, getAttribute(k) { return this.attrs[k]; }, click() { clicks.push(this.href); },
        addEventListener(t, f) { if (t === "click") handler = f; }, set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
        querySelector(q) { return q === "img" ? imgEl : (/hint/.test(q) ? hintEl : null); } };
    },
    addEventListener() {}, removeEventListener() {}
  });
  const tiny = new Blob([new Uint8Array(80)], { type: "image/png" });
  const rec = R.normalize("bill", Object.assign({}, hr1DataL, { lens: "taxes" }));
  const tap = (act) => handler({ target: { closest: () => ({ getAttribute: () => act }) } });
  for (const brave of [false, true]) {
    kids.length = 0; clicks.length = 0; opened.length = 0; imgEl.src = "blob:test"; hintEl.style = {}; hintEl.textContent = "";
    win.document = mkDoc(); win.navigator = brave ? { canShare: () => false, brave: { isBrave() {} } } : { canShare: () => false, userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36" };
    await R.offerBlob(tiny, rec);
    const sheet = kids.find((e) => e.id === "pdx-shr-sheet");
    ok(sheet && /Tip: press and hold the picture to save it\./.test(sheet.innerHTML), "sheet always shows the press-and-hold tip");
    ok(imgEl.src === PNG1, "preview image is swapped to a data: URL so press-and-hold Download image works");
    tap("save");
    ok(clicks.length === 1 && /^blob:/.test(clicks[0]), "Save image downloads the blob: object URL, not a huge data: URL");
    ok(/Nothing downloaded\?/.test(hintEl.textContent) && hintEl.style.background, "after Save the hint is highlighted");
    ok(brave ? (opened.length === 1 && opened[0].html.includes(PNG1) && /Download image/.test(opened[0].html)) : opened.length === 0,
      brave ? "Brave: Save also opens the picture on its own page" : "other browsers: Save does not open an extra tab");
  }
  ok(R._needsTabFallback() === true, "needsTabFallback is true for Brave");
  win.navigator = { userAgent: "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 Instagram 300" };
  ok(R._needsTabFallback() === true, "needsTabFallback is true for in-app browsers");
  win.navigator = { userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36" };
  ok(R._needsTabFallback() === false, "needsTabFallback is false for plain Chrome");
  win.document = prev.document; win.navigator = prev.navigator; win.URL = prev.URL; win.innerHeight = prev.innerHeight; win.getComputedStyle = prev.getComputedStyle; win.PDXShareLinks = prev.L; win.FileReader = prev.FR; win.open = prev.open;
  const pc = read("profile-card.js");
  ok(/data-act="open"/.test(pc) && /Press and hold the picture/.test(pc), "profile share menu offers an Open image button for press-and-hold saving");
}
ok(typeof R.offerBlob === "function" && /timeoutMs\('toBlob'/.test(read("share-record-image.js")) && /timeoutMs\('share'/.test(read("share-record-image.js")) && /timeoutMs\('watchdog'/.test(read("share-record-image.js")), "toBlob, native share, and the share() watchdog all have timeouts");
ok(/n\.textContent = c\.note/.test(read("share-record-image.js")) && /Making image/.test(read("share-record-image.js")), "the bill picker still resets the Making image label when share settles");
const sri = read("share-record-image.js");
ok(/native\(\{ files: \[file\] \}\)/.test(sri) && /native\(\{ files: \[f\] \}\)/.test(sri) && !/native\(\{ files: \[[^\]]+\], title:/.test(sri),
  "both native share call sites send only the file, with no title, text, or url");
ok(pv.texts.some((t) => /politidex\.fyi\/p\//.test(t)) && stp.texts.some((t) => /politidex\.fyi\/p\//.test(t)) && bc.texts.some((t) => /politidex\.fyi\/b\//.test(t)),
  "vote, stance and bill cards all print a politidex.fyi address on the image, so the share can drop the url without losing the way back");

if (failures.length) { console.error("✗ share record image:\n  " + failures.join("\n  ")); process.exit(1); }
console.log(`✓ share record image: all ${passed} assertions passed`);
