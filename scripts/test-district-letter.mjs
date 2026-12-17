/* test-district-letter.mjs — Write Your Rep (/api/district-letter)
   Drives the REAL handler in netlify/lib/district-letter-core.mjs against an
   in-memory fake: the gate, the caps and the Mountain-time reset, the once-a-month
   dedupe, the fact checker, the minimum-5 tally, no account hash in voice_letters,
   no banned words, and the unknown-issue refusal.
     node scripts/test-district-letter.mjs */
import fs from "node:fs";
import path from "node:path";
import {
  handle, checkFacts, codeRules, checkStory, publicTally, pickFacts, buildPacket, modelName, modelParams, textOf,
  FREE_DAILY_DRAFTS, MEMBER_DAILY_DRAFTS, MEMBER_MONTHLY_DRAFTS, rollingStartDay, TALLY_MIN, mtDay, mtMonth, seatsForPid, greetingFor, COPY, SYSTEM_PROMPT,
  PARTY_RE, parseDraft, parseCheck, officeLevelOf, OFFICE_LEVELS,
} from "../netlify/lib/district-letter-core.mjs";
import { seatHash } from "../netlify/lib/district-board-voice-core.mjs";
import { accountHash } from "../netlify/lib/membership-core.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

const SEAT = "ut-gov";               // sitting member: pid "cox"
const PID = "cox";
const FACT_ROWS = [
  { kind: "vote", measureId: 1, number: "H.R. 1234", title: "Clean Water Access Act", position: "yea", question: "On Passage", result: "passed", date: "2026-03-05T12:00:00Z", sourceUrl: "https://clerk.house.gov/evs/2026/roll100.xml", sourceLabel: "House Clerk", actionType: "passage" },
  { kind: "sponsor", measureId: 2, number: "S. 55", title: "Rural Broadband Act", date: "2026-02-01T00:00:00Z", sourceUrl: "https://www.congress.gov/bill/119th-congress/senate-bill/55" },
  { kind: "vote", measureId: 3, number: "H.R. 9", title: "No Source Bill", position: "nay", date: "2026-01-01T00:00:00Z", sourceUrl: "" },
];
const GOOD_BODY = "I live in your district and I care about clean drinking water for my family and my neighbors. " +
  "I saw that you voted yea on H.R. 1234, the Clean Water Access Act, on March 5, 2026. " +
  "I would like to hear how you plan to keep water safe and affordable in our area. " +
  "[Add a sentence about why this matters to you] " +
  "Please tell me what steps you will take next, and how I can follow your work on this issue. " +
  "Thank you for reading my note and for listening to the people you represent in our community.";

function fake(over = {}) {
  const s = {
    residency: new Map(), members: new Map(), budget: new Map(), letters: [], issues: new Set(["water", "medicaid_ok", "medicare"]),
    modelCalls: [], now: new Date("2026-12-06T20:00:00Z"), verified: true, replies: [],
  };
  const uid = "u1";
  if (s.verified) s.residency.set(`${SEAT}|${seatHash(uid, SEAT)}`, { seatKey: SEAT, status: "verified", method: "vendor" });
  const d = {
    verifyUser: async (req) => { const a = req.headers.get("authorization"); return a ? { uid: a.replace("Bearer ", ""), isAnonymous: false } : null; },
    findResidency: async (seat, hash) => s.residency.get(`${seat}|${hash}`) || null,
    findMembership: async (h) => s.members.get(h) || null,
    issueExists: async (k) => s.issues.has(k),
    budgetUsed: async (h, day) => s.budget.get(`${h}|${day}`) || 0,
    budgetWindowUsed: async (h, from, to) => { let n = 0; for (const [k, v] of s.budget) { const [ah, day] = k.split("|"); if (ah === h && day >= from && day <= to) n += v; } return n; },
    spendDraft: async (h, day, cap, monthly = null) => {
      const k = `${h}|${day}`; const n = s.budget.get(k) || 0; if (n >= cap) return false;
      if (monthly) { let w = 0; for (const [kk, v] of s.budget) { const [ah, dy] = kk.split("|"); if (ah === h && dy >= monthly.fromDay && dy <= day) w += v; } if (!(w < monthly.cap)) return false; }
      s.budget.set(k, n + 1); return true;
    },
    refundDraft: async (h, day) => { const k = `${h}|${day}`; s.budget.set(k, Math.max(0, (s.budget.get(k) || 0) - 1)); },
    factsFor: async () => FACT_ROWS,
    askModel: async (params) => {
      s.modelCalls.push(params);
      if (/review a letter/.test(params.system)) return '{"ok": true}';
      return s.replies.length ? s.replies.shift() : JSON.stringify({ subject: "Clean water in our district", body: GOOD_BODY });
    },
    recordLetter: async (v) => { if (s.letters.some((l) => l.seatKey === v.seatKey && l.issueKey === v.issueKey && l.month === v.month && l.officeLevel === v.officeLevel && l.authorHash === v.authorHash)) return false; s.letters.push(v); return true; },
    tallyFor: async (seat, month) => { const m = {}; for (const l of s.letters) if (l.seatKey === seat && l.month === month) { const k = l.issueKey + "|" + (l.officeLevel || ""); m[k] = (m[k] || 0) + 1; } return Object.entries(m).map(([k, n]) => { const [issueKey, officeLevel] = k.split("|"); return { issueKey, officeLevel, n }; }); },
    now: () => s.now,
    env: {},
    ...over,
  };
  return { s, d };
}
const post = (body, uid = "u1") => new Request("https://x/api/district-letter", { method: "POST", headers: uid ? { authorization: "Bearer " + uid } : {}, body: JSON.stringify(body) });
const get = (q, uid) => new Request("https://x/api/district-letter" + q, { headers: uid ? { authorization: "Bearer " + uid } : {} });
const J = async (r) => ({ status: r.status, ...(await r.json()) });
const draft = (extra = {}) => ({ action: "draft", pid: PID, issueKey: "water", ask: "stand", story: "", ...extra });

// ── 1. THE GATE ─────────────────────────────────────────────────────────────
{
  const { s, d } = fake();
  let r = await J(await handle(post(draft(), null), d));
  ok(r.status === 403 && r.code === "signed_out" && r.fallback === true, "signed out → 403 template fallback");
  r = await J(await handle(post(draft(), "stranger"), d));
  ok(r.status === 403 && r.code === "unverified", "signed in but not verified → 403");
  ok(s.modelCalls.length === 0 && s.budget.size === 0, "a refused caller reaches no model and spends nothing");
  r = await J(await handle(post({ ...draft(), pid: "nobody_here" }), d));
  ok(r.status === 404 && r.code === "no_seat", "a rep with no seat → 404");
  // verified elsewhere (another seat) is not "your rep"
  const other = "ut-house-2";
  s.residency.set(`${other}|${seatHash("u2", other)}`, { seatKey: other, status: "verified", method: "vendor" });
  r = await J(await handle(post(draft(), "u2"), d));
  ok(r.status === 403 && r.code === "not_your_rep", "verified for a different seat → not_your_rep");
  // location_match / revoked rows never count
  s.residency.set(`${SEAT}|${seatHash("u3", SEAT)}`, { seatKey: SEAT, status: "verified", method: "location_match" });
  r = await J(await handle(post(draft(), "u3"), d));
  ok(r.status === 403, "a location_match row does not open it");
  s.residency.set(`${SEAT}|${seatHash("u4", SEAT)}`, { seatKey: SEAT, status: "revoked", method: "vendor" });
  r = await J(await handle(post(draft(), "u4"), d));
  ok(r.status === 403, "a revoked row does not open it");
  r = await J(await handle(post({ action: "record", pid: PID, issueKey: "water" }, "stranger"), d));
  ok(r.status === 403 && s.letters.length === 0, "an unverified record writes nothing");
  r = await J(await handle(get(`?pid=${PID}`, null), d));
  ok(r.ai === false && r.reason === "signed_out", "status read: signed out → ai false");
}

// ── 2. A VERIFIED DRAFT, AND THE MODEL REQUEST ──────────────────────────────
{
  const { s, d } = fake();
  const r = await J(await handle(post(draft({ story: "My kids drink tap water every day." })), d));
  ok(r.status === 200 && r.ai === true && /^Dear Governor Cox,/.test(r.body), "verified draft returns a letter with the greeting");
  ok(/\[Your name\]/.test(r.body) && /\[Your address/.test(r.body), "name and address are left as placeholders");
  ok(Array.isArray(r.facts) && r.facts.length === 1 && r.facts[0].sourceUrl.startsWith("https://"), "cited facts carry a source link");
  ok(s.modelCalls.length === 2, "one draft call plus one separate safety check");
  const forbidden = ["temperature", "top_p", "top_k", "thinking", "budget_tokens"];
  ok(s.modelCalls.every((c) => forbidden.every((k) => !(k in c))), "no temperature/top_p/top_k/thinking sent");
  ok(s.modelCalls.every((c) => c.messages.length === 1 && c.messages[0].role === "user"), "no assistant prefill");
  ok(s.modelCalls[0].model === "claude-haiku-5-5", "default model is claude-haiku-5-5");
  ok(!/No Source Bill/.test(s.modelCalls[0].messages[0].content), "a fact with no source never reaches the model");
  ok(/<own_words>\nMy kids drink tap water every day\.\n<\/own_words>/.test(s.modelCalls[0].messages[0].content), "own words are fenced as data");
  ok(!/u1/.test(JSON.stringify(s.modelCalls)), "the model never sees an account id");
  ok(modelName({ DISTRICT_LETTER_MODEL: "claude-haiku-4-5" }) === "claude-haiku-4-5", "env switches the model");
  ok(modelName({ DISTRICT_LETTER_MODEL: "bad model!" }) === "claude-haiku-5-5", "a bad env value falls back");
  ok(modelParams("claude-haiku-4-5", 10).output_config === undefined, "4.5 gets no effort setting");
  ok(modelParams("claude-haiku-5-5", 10).output_config.effort === "low", "5.5 asks for low effort");
  ok(textOf({ content: [{ type: "thinking", thinking: "hmm" }, { type: "text", text: "hi" }] }) === "hi", "thinking blocks are skipped");
}

// ── 3. CAPS AND THE MOUNTAIN-TIME RESET ─────────────────────────────────────
{
  const { s, d } = fake();
  let r = await J(await handle(post(draft()), d));
  ok(r.ai === true, "free: first draft of the day works");
  r = await J(await handle(post(draft()), d));
  ok(r.status === 429 && r.code === "daily_cap" && r.fallback === true && /midnight, Mountain time/.test(r.error), "free: second draft is refused with the calm line");
  ok(FREE_DAILY_DRAFTS === 1, "free cap is 1");
  ok(MEMBER_DAILY_DRAFTS === 15, "member cap is 15");
  r = await J(await handle(get(`?pid=${PID}`, "u1"), d));
  ok(r.ai === false && r.reason === "daily_cap", "status read shows the cap");
  // 11:59 pm Mountain (UTC-7 in December) = 06:59 UTC next day: still the same day
  s.now = new Date("2026-12-07T06:59:00Z");
  ok(mtDay(s.now) === "2026-12-06", "06:59 UTC is still Dec 6 in Denver");
  r = await J(await handle(post(draft()), d));
  ok(r.status === 429, "still capped just before Mountain midnight");
  s.now = new Date("2026-12-07T07:01:00Z");
  ok(mtDay(s.now) === "2026-12-07", "07:01 UTC is Dec 7 in Denver");
  r = await J(await handle(post(draft()), d));
  ok(r.ai === true, "the cap resets at midnight Mountain");
  ok(mtMonth(new Date("2026-12-01T06:59:00Z")) === "2026-11", "month turns on Mountain time too");
  // summer: UTC-6
  ok(mtDay(new Date("2026-07-01T05:59:00Z")) === "2026-06-30", "DST day boundary is right (MDT)");
  // member: hidden cap of 15
  const { s: s2, d: d2 } = fake();
  s2.members.set(accountHash("u1"), { status: "active", currentPeriodEnd: null });
  let okCount = 0, last;
  for (let i = 0; i < 31; i++) { last = await J(await handle(post(draft()), d2)); if (last.ai) okCount++; }
  ok(okCount === MEMBER_DAILY_DRAFTS && last.status === 429 && last.code === "daily_cap", "member: 15 drafts then refused");
  ok(!/\b(30|15)\b/.test(last.error), "the refusal never shows the number");
  // member still needs residency
  s2.residency.clear();
  last = await J(await handle(post(draft()), d2));
  ok(last.status === 403, "membership never stands in for verification");
  // our failure refunds the try
  const { s: s3, d: d3 } = fake({ askModel: async () => { throw new Error("down"); } });
  let r3 = await J(await handle(post(draft()), d3));
  ok(r3.fallback === true && r3.code === "unavailable", "model down → template fallback");
  ok([...s3.budget.values()].every((n) => n === 0), "a model failure hands the try back");
  // no counter → no draft
  const { d: d4 } = fake({ spendDraft: undefined });
  r3 = await J(await handle(post(draft()), d4));
  ok(r3.status === 429, "no counter means no AI draft (fails closed)");
}

// ── 4. RECORD, ONCE PER PERSON / SEAT / ISSUE / MONTH ───────────────────────
{
  const { s, d } = fake();
  const rec = (issueKey = "water") => handle(post({ action: "record", pid: PID, issueKey }), d).then(J);
  let r = await rec();
  ok(r.counted === true && r.added === true && r.officeLevel === "governor" && s.letters.length === 1, "first 'Use this letter' writes one row and stores the office level");
  ok(s.letters[0].officeLevel === "governor", "the office level is set on the server from the seat");
  r = await rec();
  ok(r.added === false && s.letters.length === 1, "a second tap the same month writes nothing");
  await rec("medicaid_ok");
  ok(s.letters.length === 2, "a different issue is its own row");
  s.now = new Date("2027-01-02T20:00:00Z");
  await rec();
  ok(s.letters.length === 3, "a new month counts again");
  const row = s.letters[0];
  ok(Object.keys(row).sort().join() === "authorHash,issueKey,month,officeLevel,seatKey", "the row holds seat, issue, month, office level and author hash only");
  ok(!/name|party|body|text/i.test(Object.keys(row).join()), "the row has no official name, party or letter text");
  ok(row.authorHash === seatHash("u1", SEAT) && row.authorHash !== accountHash("u1"), "the author hash is the seat-scoped one, not the account hash");
  ok(!JSON.stringify(s.letters).includes(accountHash("u1")) && !JSON.stringify(s.letters).includes("u1\""), "no account hash or uid in voice_letters rows");
  ok(![...s.budget.keys()].some((k) => k.includes(SEAT) || k.includes("water")), "the budget keys carry no seat or issue");
  // a record needs no draft left and no model
  ok(s.modelCalls.length === 0, "recording never calls a model");
}

// ── 4b. OFFICE LEVEL ────────────────────────────────────────────────────────
{
  const { s, d } = fake();
  // u1 is also verified for their US House seat, so two office levels can count.
  s.residency.set("ut-house-2|" + seatHash("u1", "ut-house-2"), { seatKey: "ut-house-2", status: "verified", method: "vendor" });
  const rec = (pid, extra = {}) => handle(post({ action: "record", pid, issueKey: "water", ...extra }), d).then(J);
  let r = await rec("cox");
  ok(r.added === true && r.officeLevel === "governor" && s.letters[0].officeLevel === "governor", "office level stored: governor, from the seat, not a name");
  r = await rec("maloy");
  ok(r.added === true && r.officeLevel === "us_house" && s.letters.length === 2, "two levels on the same issue and month both count");
  r = await rec("maloy");
  ok(r.added === false && s.letters.length === 2, "the same level twice the same month is a no-op");
  r = await rec("cox", { officeLevel: "us_house" });
  ok(r.status === 400 && r.code === "office_mismatch" && s.letters.length === 2, "a level that does not match this rep is refused");
  r = await rec("cox", { officeLevel: "not_an_office" });
  ok(r.status === 400 && r.code === "bad_office" && s.letters.length === 2, "a bad office level is refused");
  r = await rec("cox", { officeLevel: "governor" });
  ok(r.added === false && r.officeLevel === "governor", "a matching office level the caller sent is accepted, and still a no-op this month");
  ok(officeLevelOf("ut-us-senate-lee") === "us_senate" && officeLevelOf("ut-house-2") === "us_house" && officeLevelOf("ut-statesenate-3") === "state_senate" && officeLevelOf("ut-statehouse-16") === "state_house" && officeLevelOf("ut-gov") === "governor" && officeLevelOf("usa") === "", "officeLevelOf maps each seat, and unknown seats have no level");
  ok(OFFICE_LEVELS.join() === "us_senate,us_house,state_senate,state_house,governor", "the allowed office levels are the four legislatures plus governor");
}

// ── 5. UNKNOWN ISSUE KEYS, AND FORMERLY MISSING ONES ───────────────────────
{
  const { s, d } = fake();
  // medicare was one of the 95 keys missing from dd_issue_keys; once seeded,
  // a draft and a record on it are accepted like any other shipped key.
  let r = await J(await handle(post(draft({ issueKey: "medicare" })), d));
  ok(r.status === 200 && r.ai === true, "draft: a formerly missing key like medicare is accepted");
  r = await J(await handle(post({ action: "record", pid: PID, issueKey: "medicare" }), d));
  ok(r.counted === true && r.added === true && s.letters.some((l) => l.issueKey === "medicare"), "record: a formerly missing key like medicare is accepted");
  const { s: sU, d: dU } = fake();
  r = await J(await handle(post(draft({ issueKey: "not_a_real_issue" })), dU));
  ok(r.status === 400 && r.code === "unknown_issue" && r.issueKey === "not_a_real_issue" && /not_a_real_issue/.test(r.error), "draft: an unknown key is refused and named");
  ok(sU.modelCalls.length === 0 && sU.budget.size === 0, "an unknown key spends nothing and calls no model");
  r = await J(await handle(post({ action: "record", pid: PID, issueKey: "not_a_real_issue" }), dU));
  ok(r.status === 400 && r.code === "unknown_issue" && sU.letters.length === 0, "record: an unknown key writes nothing");
  r = await J(await handle(post(draft({ issueKey: "Bad Key!" })), dU));
  ok(r.status === 400 && r.code === "bad_issue", "a malformed key is bad_issue");
}

// ── 6. THE FACT CHECKER ─────────────────────────────────────────────────────
{
  const facts = pickFacts(FACT_ROWS);
  ok(facts.length === 2 && facts[0].number === "H.R. 1234" && facts.every((f) => f.sourceUrl), "pickFacts keeps sourced facts only, votes first");
  const p = buildPacket({ seatKey: SEAT, holder: { name: "Spencer Cox" }, issueKey: "water", ask: "stand", story: "I have 3 kids.", facts });
  const D = (body, subject = "Water") => ({ subject, body });
  ok(checkFacts(D(GOOD_BODY), p).ok, "a draft that sticks to the packet passes");
  ok(!checkFacts(D(GOOD_BODY + " Also see H.R. 9999."), p).ok, "a bill not in the packet fails");
  ok(!checkFacts(D(GOOD_BODY + " It saved 47 lives."), p).ok, "a number not in the packet fails");
  ok(checkFacts(D(GOOD_BODY + " I have 3 kids."), p).ok, "a number from the reader's own words passes");
  ok(!checkFacts(D(GOOD_BODY + " It costs a million dollars."), p).ok, "a scale word not in the packet fails");
  ok(!checkFacts(D(GOOD_BODY + " Senate bill S. 77 matters."), p).ok, "a second bill style not in the packet fails");
  ok(!checkFacts(D(GOOD_BODY.replace("H.R. 1234", "H.R. 1235")), p).ok, "a near-miss bill number fails");
  ok(codeRules(D(GOOD_BODY), p).ok, "clean draft passes the code rules");
  for (const [bad, why] of [[" See https://example.com", "link"], [" Write me@example.com", "email"], [" <b>hi</b>", "html"], [" Democrats are wrong.", "party"], [" This is a bipartisan idea.", "bipartisan"], [" You are a liar.", "rude"], [" You are a conservative.", "label"], [" Visit PolitiDex.", "site name"], [" I will hurt you.", "threat"]]) {
    ok(!codeRules(D(GOOD_BODY + bad), p).ok, "code rules reject: " + why);
  }
  ok(!codeRules(D("Too short."), p).ok, "too short fails");
  ok(!codeRules(D("Dear Governor, " + GOOD_BODY), p).ok, "a model-written greeting fails");
  ok(parseDraft("not json") === null && parseDraft('{"subject":"a","body":"b"}').body === "b", "parseDraft is strict");
  ok(parseCheck('{"ok": true}') && !parseCheck('{"ok": "yes"}') && !parseCheck("garbage"), "the second check passes only on an explicit true");
  // a failing draft twice → template fallback; a bad second check → template
  const { s, d } = fake();
  s.replies.push(JSON.stringify({ subject: "x", body: GOOD_BODY + " It saved 47 lives." }), JSON.stringify({ subject: "x", body: GOOD_BODY + " Ask 12 people." }));
  let r = await J(await handle(post(draft()), d));
  ok(r.fallback === true && r.code === "fact_check" && !r.body, "two failed fact checks → the template, no draft shown");
  ok(s.modelCalls.length === 2, "exactly one retry");
  const { d: d2 } = fake({ askModel: async (params) => /review a letter/.test(params.system) ? '{"ok": false, "reason": "tone"}' : JSON.stringify({ subject: "s", body: GOOD_BODY }) });
  r = await J(await handle(post(draft()), d2));
  ok(r.fallback === true && r.code === "safety_check" && !r.body, "a failed second check → the template");
  // the reader's own words
  ok(checkStory("x".repeat(301)).code === "story_long", "own words capped at 300");
  ok(checkStory("You are an idiot").code === "story_rude", "own words: insults refused");
  ok(checkStory("Republicans ruined it").code === "story_party", "own words: party names refused");
  ok(checkStory("see www.x.com").code === "story_links", "own words: links refused");
  ok(checkStory("Kill the bill, please.").ok, "'kill the bill' is not a threat");
  const { s: s5, d: d5 } = fake();
  r = await J(await handle(post(draft({ story: "You idiot" })), d5));
  ok(r.status === 400 && r.code === "story_rude" && s5.budget.size === 0 && s5.modelCalls.length === 0, "bad own words are refused before anything is spent");
}

// ── 7. THE TALLY: MINIMUM 5, NO PEOPLE ──────────────────────────────────────
{
  ok(TALLY_MIN === 5, "minimum is 5");
  const t = publicTally([
    { issueKey: "a", officeLevel: "us_house", n: 4 },
    { issueKey: "b", officeLevel: "us_house", n: 5 },
    { issueKey: "c", officeLevel: "governor", n: 12 },
    { issueKey: "Bad Key", officeLevel: "us_house", n: 50 },
  ]);
  ok(t.length === 2 && t[0].issueKey === "c" && t[1].letters === 5, "counts under 5 are left out entirely, sorted by count");
  ok(Object.keys(t[0]).sort().join() === "issueKey,letters,officeLevel", "tally entries carry an issue, an office level and a whole number only");
  const split = publicTally([
    { issueKey: "water", officeLevel: "us_house", n: 6 },
    { issueKey: "water", officeLevel: "governor", n: 6 },
    { issueKey: "water", officeLevel: "us_senate", n: 4 },
  ]);
  ok(split.length === 2 && split.every((x) => x.issueKey === "water") && split.some((x) => x.officeLevel === "us_house") && split.some((x) => x.officeLevel === "governor"), "the tally groups by issue and office level, and still hides a group under 5");
  const { s, d } = fake();
  for (let i = 0; i < 6; i++) s.letters.push({ seatKey: SEAT, issueKey: "water", month: "2026-12", officeLevel: "governor", authorHash: "h" + i });
  for (let i = 0; i < 4; i++) s.letters.push({ seatKey: SEAT, issueKey: "medicaid_ok", month: "2026-12", officeLevel: "governor", authorHash: "h" + i });
  const r = await J(await handle(get(`?seat=${SEAT}`), d));
  ok(r.status === 200 && r.issues.length === 1 && r.issues[0].issueKey === "water" && r.issues[0].letters === 6 && r.issues[0].officeLevel === "governor", "the tally route hides the 4 and shows the 6, with the office level");
  const text = JSON.stringify(r);
  ok(!/h0|authorHash|uid|%|support|oppose|party|percent/i.test(text.replace(/Counts under 5 are not shown\./, "")), "the tally carries no hashes, percentages, split or party");
  ok(/letters written/i.test(r.note) && !/\bsent\b/i.test(r.note), "the tally says 'letters written', never 'sent'");
  const bad = await J(await handle(get("?seat=not-a-seat"), d));
  ok(bad.status === 404, "an unknown seat has no tally");
}

// ── 8. SEATS, GREETINGS, COPY, BANNED WORDS ─────────────────────────────────
{
  ok(seatsForPid("cox").includes("ut-gov") && seatsForPid("maloy").includes("ut-house-2") && seatsForPid("nope_nope").length === 0, "seatsForPid maps a rep to the seats they hold");
  ok(greetingFor("ut-us-senate-lee", "Mike Lee") === "Dear Senator Lee," && greetingFor("ut-house-2", "Celeste Maloy") === "Dear Representative Maloy,", "greetings by office");
  const src = fs.readFileSync(path.join(ROOT, "netlify/lib/district-letter-core.mjs"), "utf8");
  const copyText = Object.values(COPY).join(" ") + " " + SYSTEM_PROMPT;
  ok(!/\bbipartisan\b/i.test(Object.values(COPY).join(" ")), "no 'bipartisan' in the reader-facing copy");
  ok(!/utah[- ]first|\bequity\b/i.test(copyText), "no banned wording in copy or prompt");
  ok(!PARTY_RE.test(Object.values(COPY).join(" ")), "no party names in the reader-facing copy");
  ok(!/\bsent\b/i.test(Object.values(COPY).filter((c) => c !== COPY.fallback).join(" ").replace(/sends nothing/g, "")), "reader-facing copy never claims 'sent'");
  ok(!/\bsend(?:s)? (?:email|mail|the letter)|nodemailer|resend|smtp|sendgrid|mailgun/i.test(src), "the core has no send path");
  const fn = fs.readFileSync(path.join(ROOT, "netlify/functions/district-letter.mts"), "utf8");
  ok(!/nodemailer|smtp|sendgrid|mailgun|resend|fetch\(/i.test(fn), "the function has no send path or outside fetch");
  ok(!/temperature|top_p|top_k|budget_tokens|prefill/.test(fn.replace(/\/\/.*$/gm, "")), "the function sets no forbidden model parameters");
  const mig = fs.readFileSync(path.join(ROOT, "netlify/database/migrations/20261231000000_create_voice_letters/migration.sql"), "utf8");
  const lettersSql = mig.split('CREATE TABLE IF NOT EXISTS "voice_letters"')[1].split(");")[0];
  ok(!/account_hash/.test(lettersSql) && /author_hash/.test(lettersSql), "migration: voice_letters has no account_hash column");
  const budgetSql = mig.split('CREATE TABLE IF NOT EXISTS "voice_letter_budget"')[1].split(");")[0];
  ok(!/seat_key|issue_key/.test(budgetSql) && /account_hash/.test(budgetSql), "migration: voice_letter_budget has no seat or issue");
  ok(/UNIQUE INDEX IF NOT EXISTS "voice_letters_seat_issue_month_office_author_unique" ON "voice_letters" \("seat_key","issue_key","month","office_level","author_hash"\)/.test(mig), "migration: the unique rule is seat, issue, month, office level, author");
  ok(/CONSTRAINT "voice_letters_office_level_check" CHECK \("office_level" in \('us_senate', 'us_house', 'state_senate', 'state_house', 'governor'\)\)/.test(mig), "migration: office_level is checked to the five kinds of office");
  ok(/"office_level" text NOT NULL/.test(lettersSql) && !/official|party|body/.test(lettersSql), "migration: office_level is required, with no official name, party or letter text");
  ok(/INDEX IF NOT EXISTS "voice_letters_seat_month_idx"/.test(mig) && /INDEX IF NOT EXISTS "voice_letters_seat_month_office_idx"/.test(mig), "migration: keeps the seat+month index and adds office_level to a companion index");
  const schema = fs.readFileSync(path.join(ROOT, "db/schema.ts"), "utf8");
  const sl = schema.split('export const voiceLetters = pgTable(')[1].split("\n);\n")[0];
  ok(!/accountHash|account_hash/.test(sl) && /officeLevel/.test(sl), "schema.ts: voiceLetters has officeLevel and no account hash");
  const issueKeys = JSON.parse(fs.readFileSync(path.join(ROOT, "db/issue-keys.json"), "utf8")).keys;
  const seedSql = fs.readdirSync(path.join(ROOT, "netlify/database/migrations"), { recursive: true })
    .filter((f) => String(f).endsWith(".sql"))
    .map((f) => fs.readFileSync(path.join(ROOT, "netlify/database/migrations", f), "utf8"))
    .join("\n");
  const seeded = new Set();
  for (const block of seedSql.matchAll(/INSERT INTO "?dd_issue_keys"?[^;]*?VALUES(.*?);/gis)) {
    for (const k of block[1].matchAll(/\('([a-z0-9_]+)'\)/g)) seeded.add(k[1]);
  }
  const missing = issueKeys.filter((k) => !seeded.has(k));
  ok(missing.length === 0 && seeded.size >= issueKeys.length, "every key in issue-keys.json is seeded into dd_issue_keys" + (missing.length ? " — missing: " + missing.join(",") : ""));
  ok(/20261231000100_dd_issue_keys_remaining_vocabulary\.sql/.test(fs.readdirSync(path.join(ROOT, "netlify/database/migrations")).join("\n")) && /ON CONFLICT \("issue_key"\) DO NOTHING/.test(fs.readFileSync(path.join(ROOT, "netlify/database/migrations/20261231000100_dd_issue_keys_remaining_vocabulary.sql"), "utf8")), "the 95-key seed is idempotent and sorts after the letter tables");
  ok(fs.existsSync(path.join(ROOT, "rep-contacts.js")) && /window\.PDX_REP_CONTACTS/.test(fs.readFileSync(path.join(ROOT, "rep-contacts.js"), "utf8")), "rep-contacts.js defines PDX_REP_CONTACTS");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  ok(!/rep-contacts|district-letter/.test(sw), "sw.js is untouched by this feature");
}

// ── ROLLING 30-DAY MEMBER CAP (150) ─────────────────────────────────────────
{
  const MONEY = /\$|member|upgrade|pay|unlock|premium|subscribe|price/i;
  const H = accountHash("u1");
  const seed = (s, day, n) => s.budget.set(`${H}|${day}`, n);
  const beMember = (s) => s.members.set(H, { status: "active", currentPeriodEnd: null });
  ok(MEMBER_MONTHLY_DRAFTS === 150, "member rolling cap is 150");
  ok(rollingStartDay("2026-12-06") === "2026-11-07", "the window is today plus the 29 days before it");
  ok(rollingStartDay("2026-03-01") === "2026-01-31", "the window crosses month and year ends correctly");

  // blocks at 150 across earlier days, even when today is under 15
  {
    const { s, d } = fake(); beMember(s);
    seed(s, "2026-11-07", 150); // the oldest day inside the window ending Dec 6
    ok(await d.budgetWindowUsed(H, rollingStartDay("2026-12-06"), "2026-12-06") === 150, "seeded 150 drafts inside the window");
    let r = await J(await handle(post(draft()), d));
    ok(r.status === 429 && r.code === "monthly_cap" && r.fallback === true, "member: the 151st draft in 30 days is refused");
    ok(r.error === COPY.memberMonthCap && /pass 30 days/.test(r.error), "…with the rolling-limit line");
    ok(!MONEY.test(r.error) && !/\b150\b/.test(r.error), "…which mentions no money and no number");
    ok(s.modelCalls.length === 0 && (s.budget.get(`${H}|2026-12-06`) || 0) === 0, "…and nothing is spent or sent to a model");
    r = await J(await handle(get(`?pid=${PID}`, "u1"), d));
    ok(r.ai === false && r.reason === "monthly_cap" && r.note === COPY.memberMonthCap, "status read shows the rolling cap");

    // the spend itself also holds the cap (a race that slips past the pre-check)
    const { s: sR, d: dR } = fake({ budgetWindowUsed: async () => 0 }); beMember(sR);
    sR.budget.set(`${H}|2026-11-07`, 150);
    r = await J(await handle(post(draft()), dR));
    ok(r.status === 429 && r.code === "monthly_cap", "the spend refuses past 150 even if the pre-check was stale");

    // rolling: drafts older than 30 days drop out
    seed(s, "2026-11-06", 15); // 30 days before Dec 6: already outside, never counted
    r = await J(await handle(get(`?pid=${PID}`, "u1"), d));
    ok(r.ai === false && r.reason === "monthly_cap", "a day exactly 30 days back is outside the window and adds nothing");
    s.now = new Date("2026-12-07T20:00:00Z"); // Nov 7 is now 30 days back, so its 150 drop out
    r = await J(await handle(post(draft()), d));
    ok(r.ai === true, "the next day, the oldest day's drafts pass 30 days and a draft opens");
  }


  // daily 15 still applies under the rolling cap
  {
    const { s, d } = fake(); beMember(s);
    let okCount = 0, last;
    for (let i = 0; i < 16; i++) { last = await J(await handle(post(draft()), d)); if (last.ai) okCount++; }
    ok(okCount === 15 && last.status === 429 && last.code === "daily_cap", "member: the daily 15 still applies");
  }

  // free users: 1 a day, no rolling cap
  {
    const { s, d } = fake();
    for (let i = 1; i <= 20; i++) { const dt = new Date(Date.UTC(2026, 11, 6 - i)); seed(s, dt.toISOString().slice(0, 10), 1); }
    let r = await J(await handle(post(draft()), d));
    ok(r.ai === true, "free: 20 earlier drafts do not block today's free draft");
    r = await J(await handle(post(draft()), d));
    ok(r.status === 429 && r.code === "daily_cap", "free: still 1 a day");
    const spent = [];
    const { d: dF } = fake({ spendDraft: async (h, day, cap, monthly) => { spent.push(monthly); return true; } });
    await handle(post(draft()), dF);
    ok(spent.length === 1 && spent[0] == null, "free: the spend carries no rolling cap");
  }

  // a member with no rolling counter fails closed
  {
    const { s, d } = fake({ budgetWindowUsed: undefined }); beMember(s);
    const r = await J(await handle(post(draft()), d));
    ok(r.status === 429 && s.modelCalls.length === 0, "member: no rolling counter means no AI draft (fails closed)");
  }
}

if (failures.length) {
  console.error(`\n✗ district-letter: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error("   - " + f);
  process.exit(1);
}
console.log(`✓ district-letter: ${passed} checks passed`);
