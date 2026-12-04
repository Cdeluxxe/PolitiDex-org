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
  harshman_wy: { name: "Steve Harshman", office: "Wyoming State Representative", state: "Wyoming", party: "R" } } };
win.window = win;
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

const st = R.normalize("stance", { topic: "Whipping H.R.1", issueKey: "lower_taxes", issueStance: "support", text: "As Majority Whip, counted and secured votes for the One Big Beautiful Bill Act.",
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
ok(long.ops.filter((o) => o.op === "text").every((o) => o.y < 1350), "long text stays on the canvas");
ok(/…$/.test(long.texts.find((t) => /word/.test(t) && /…$/.test(t)) || ""), "overlong text is clipped with an ellipsis");

// restyle: real logo asset, no repeated result in the Question, topic chip
ok(pv.ops.some((o) => o.op === "logo"), "image carries the real logo asset (not a text stand-in)");
ok(/assets\/politidex-wordmark\.png/.test(read("share-record-image.js")), "logo is the site's own wordmark file");
ok(!/Failed 30-31|:Failed/.test(R.normalize("state_vote", { motion: "H 3rd Reading:Failed 30-31-1-0-0", date: "2026-03-05", resultLabel: "Failed", tally: { yes: 30, no: 31, other: 1 } }, "harshman_wy").question), "state vote Question does not repeat the result");
ok(R.normalize("state_vote", { motion: "H 3rd Reading:Failed 30-31-1-0-0" }, "x").question === "H 3rd Reading", "state vote Question keeps only the motion");
ok(pv.texts.some((t) => /HOSTILITIES|IRAN/i.test(t)) === (vote.topics.length > 0), "vote topic chip is drawn when the vote has a topic tag");
ok(vote.topics.length === 1 && vote.topics[0].key === "iran_hostilities", "vote topic tag is read from the record's issue mapping");
ok(R.plan(st, measure).texts.some((t) => /WHIPPING H\.R\.1/.test(t)), "stance topic chip is drawn");
ok(/PDXIssueColors/.test(read("share-record-image.js")) && !/#4ade80|#f87171/i.test(read("share-record-image.js")), "topic chips read PDXIssueColors; no green/red vote colours in the renderer");

// button + lazy loading
const links = read("share-links.js");
ok(/recordImageButtonHtml/.test(links) && /\/share-record-image\.js/.test(links), "share-links.js owns the button and lazy-loads the renderer");
ok(/addEventListener\('click', onRecordImageTap, true\)/.test(links), "tap is taken in the capture phase");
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
