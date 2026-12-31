#!/usr/bin/env node
// The mandate-bill suggester (scripts/suggest-mandate-bills.mjs, the weekly
// "Mandate bill suggestions" Action). No network.
//
//   1  reading a BILLSTATUS record (title, sponsor, dates, status, summary, subjects)
//   2  scoring: a phrase in the title qualifies; side phrases alone, or a bare
//      summary mention in an appropriations bill, never do; direct vs affects
//   3  suggest(): drops bills already on the card, standalone pages and dismissed
//      ones; honours the window; caps each card; a bill may suggest on two cards
//   4  merge(): a pending suggestion stays until linked, dismissed or expired
//   5  --approve moves a suggestion into the link file; --dismiss remembers it
//   6  it never links on its own: the scan path cannot write the link file; the
//      workflow commits only the suggestions file and uses no secret but GITHUB_TOKEN
//   7  the committed suggestions file is valid; every card has matching words, and
//      the words find the bills already hand-linked (recall on mandate-bills.json)
//
// node scripts/test-mandate-bill-suggestions.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as S from "./suggest-mandate-bills.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const xml = ({ type = "HJRES", num = 1, title, intro = "2026-11-01", latest = "2026-11-02", action = "Referred to the House Committee on the Judiciary.", sponsor = "Rep. Test, Pat [R-WY-1]", summary = "", subjects = [], area = "Congress" }) => `<?xml version="1.0"?>
<billStatus><bill><number>${num}</number><type>${type}</type><introducedDate>${intro}</introducedDate><congress>119</congress>
<relatedBills><item><title>Other</title><latestAction><actionDate>2020-01-01</actionDate><text>Old.</text></latestAction></item></relatedBills>
<actions><item><actionDate>${intro}</actionDate><text>Referred to the Committee on the Judiciary.</text></item></actions>
<sponsors><item><fullName>${sponsor}</fullName></item></sponsors>
<policyArea><name>${area}</name></policyArea>
<subjects><legislativeSubjects>${subjects.map((s) => `<item><name>${s}</name></item>`).join("")}</legislativeSubjects><policyArea><name>${area}</name></policyArea></subjects>
${summary ? `<summaries><summary><versionCode>00</versionCode><text><![CDATA[<p>${summary}</p>]]></text></summary></summaries>` : "<summaries/>"}
<title>${title}</title>
<titles><item><titleType>Display Title</titleType><title>${title}</title></item></titles>
<latestAction><actionDate>${latest}</actionDate><text>${action}</text></latestAction></bill></billStatus>`;

// ── 1 · reading ──────────────────────────────────────────────────────────────
const x1 = xml({ type: "HJRES", num: 77, title: "Proposing a balanced budget amendment to the Constitution of the United States.", summary: "This joint resolution proposes a balanced budget amendment.", subjects: ["Budget deficits and national debt"], area: "Economics and Public Finance" });
const b1 = S.readBill(x1);
eq(b1.cit, "H.J.Res. 77", "read: citation");
eq(b1.congress, 119, "read: congress");
eq(b1.sponsor, "Rep. Test, Pat [R-WY-1]", "read: sponsor");
eq(b1.introduced, "2026-11-01", "read: introduced");
eq(b1.latestDate, "2026-11-02", "read: the bill's own latest action, not the related bill's");
eq(b1.policyArea, "Economics and Public Finance", "read: policy area");
eq(b1.subjects, ["Budget deficits and national debt"], "read: subjects");
ok(/balanced budget amendment/.test(b1.summary) && !/<p>/.test(b1.summary), "read: summary text, tags stripped");
eq(b1.status, "committee", "read: status");
eq(S.readBill(xml({ type: "S", num: 5, title: "x" })).cit, "S. 5", "read: Senate bill citation");
eq(S.quickDates(x1), { intro: "2026-11-01", latest: "2026-11-02" }, "quickDates reads the last latestAction");

// ── 2 · scoring ──────────────────────────────────────────────────────────────
const bill = (o) => S.readBill(xml(o));
const sc = (o, card) => S.scoreBill(bill(o), S.CARDS[card]);
ok(sc({ title: "A joint resolution proposing an amendment to the Constitution of the United States to limit the number of terms an individual may serve as a Member of Congress." }, "agenda-termlimits").score >= S.THRESHOLD, "score: term-limit amendment qualifies on its title");
eq(sc({ title: "A joint resolution proposing an amendment to the Constitution of the United States to limit the number of terms an individual may serve as a Member of Congress." }, "agenda-termlimits").direct, true, "score: that amendment is direct");
ok(sc({ title: "Coastal Resilience Act", summary: "Funds dune repair." }, "agenda-termlimits").score < S.THRESHOLD, "score: an unrelated bill does not qualify");
const side = sc({ title: "Federal Reserve Act technical amendments", summary: "Changes Federal Reserve monetary policy reports." }, "agenda-fed");
ok(side.score < S.THRESHOLD, "score: side phrases alone never qualify");
const omni = sc({ type: "HR", num: 9, title: "Department of Defense Appropriations Act, 2028", summary: "Includes provisions on term limits, stock trading, and balanced budget amendment." }, "agenda-stocks");
ok(omni.score < S.THRESHOLD, "score: an appropriations bill does not match on its summary");
ok(sc({ type: "HR", num: 9, title: "Stop Congressional Stock Trading Appropriations Act" }, "agenda-stocks").score >= S.THRESHOLD, "score: an appropriations-looking title still matches on its own title");
const viaSummary = sc({ type: "HR", num: 10, title: "Ethics Reform Act of 2026", summary: "This bill prohibits Members of Congress from trading stocks and requires blind trusts for securities holdings.", subjects: ["Congressional ethics"] }, "agenda-stocks");
ok(viaSummary.score >= S.THRESHOLD && viaSummary.hits.title.length === 0, "score: a bill can qualify on its CRS summary");
const aff = sc({ title: "Rural Broadband Assistance Act", summary: "Grants for rural broadband." }, "agenda-broadband");
eq(aff.direct, false, "score: a grant bill is 'affects', not 'direct'");
ok(!sc({ title: "Omnibus Crime Control technical correction act" , summary: ""}, "agenda-omnibus").score, "score: 'Omnibus Crime Control' is not an omnibus spending bill");
ok(sc({ title: "Sunlight on SuperPACs Act of 2026" }, "agenda-superpac").direct === false, "score: disclosure of Super PACs is not 'abolish'");

// 2b · keyword guards (Dec 2026): a phrase that only appears inside a longer, unrelated name never matches a card
const t0 = (title, card, o = {}) => sc({ title, ...o }, card).score;
eq(t0("Improving Seniors' Timely Access to Care Act: to amend title XVIII of the Social Security Act to change Medicare Advantage rules.", "agenda-birthcontrol"), 0, "guard: 'title XVIII' is not 'title X' (birth control)");
ok(t0("A bill to fund family planning under title X of the Public Health Service Act.", "agenda-birthcontrol") >= S.THRESHOLD, "guard: 'title X' itself still matches birth control");
eq(t0("A bill to amend title XVIII of the Social Security Act to impose requirements on Medicare Advantage plans.", "agenda-socsec400k"), 0, "guard: 'Social Security Act' alone is not the $400,000 wage tax card");
eq(t0("Claiming Age Clarity Act", "agenda-socsec400k", { summary: "This bill requires the Social Security Administration to explain the claiming age." }), 0, "guard: a bare 'Social Security' summary mention does not match the $400,000 card");
ok(t0("A bill to apply the Social Security payroll tax to wages above $400,000.", "agenda-socsec400k") >= S.THRESHOLD, "guard: the $400,000 wage tax still matches its card");
eq(t0("Historic Greenwood District\u2014Black Wall Street National Monument Establishment Act", "agenda-corporatehomes"), 0, "guard: 'Black Wall Street' is not Wall Street investors buying homes");
ok(t0("A bill to stop Wall Street investors from buying single-family homes.", "agenda-corporatehomes") >= S.THRESHOLD, "guard: Wall Street investors and single-family homes still matches");

// ── 3 · suggest() ────────────────────────────────────────────────────────────
const src = () => ({ mandates: {
  "agenda-termlimits": { title: "Term Limits for Congress", bills: [{ cit: "H.J.Res. 5", congress: 119, relation: "direct", why: "w" }] },
  "agenda-stocks": { title: "Ban Congressional Stock Trading", bills: [] },
  "agenda-budget": { title: "Balanced Budget Amendment", bills: [], none: "No bill found that would do X." },
}, standalone: [{ cit: "H.R. 2317", congress: 119 }] });
const TL = "A joint resolution proposing an amendment to the Constitution of the United States to limit the number of terms an individual may serve as a Member of Congress.";
const pool = [
  bill({ type: "HJRES", num: 5, title: TL }),                                 // already on the card
  bill({ type: "HJRES", num: 6, title: TL }),                                 // new
  bill({ type: "HJRES", num: 7, title: TL, intro: "2025-01-03", latest: "2026-11-20", action: "Committee hearings held." }), // old but moving
  bill({ type: "HJRES", num: 8, title: TL, intro: "2025-01-03", latest: "2025-02-01" }), // old and quiet
  bill({ type: "HR", num: 2317, title: "term limits and stock trading land bill" }),   // standalone
  bill({ type: "HR", num: 11, title: "Stop Congressional Stock Trading and term limits Act" }), // two cards
  bill({ type: "HR", num: 12, title: "Dog Park Act" }),
];
const got = S.suggest(pool, src(), { since: "2026-10-15" });
const ids = got.map((g) => g.id);
ok(!ids.includes("119-hjres5-termlimits"), "suggest: a bill already on the card is dropped");
ok(ids.includes("119-hjres6-termlimits"), "suggest: a newly filed bill is suggested");
ok(ids.includes("119-hjres7-termlimits"), "suggest: a bill that moved in the window is suggested");
ok(!ids.includes("119-hjres8-termlimits"), "suggest: a quiet old bill is not");
ok(!ids.some((i) => i.includes("hr2317")), "suggest: a standalone page is never suggested");
ok(ids.includes("119-hr11-termlimits") && ids.includes("119-hr11-stocks"), "suggest: one bill may be suggested for two cards");
ok(!ids.some((i) => i.includes("hr12")), "suggest: an unrelated bill is not");
eq(got.find((g) => g.id === "119-hjres6-termlimits").newlyFiled, true, "suggest: newlyFiled");
eq(got.find((g) => g.id === "119-hjres7-termlimits").newlyFiled, false, "suggest: moving, not new");
eq(got.find((g) => g.id === "119-hjres6-termlimits").suggestedRelation, "direct", "suggest: relation");
eq(got.find((g) => g.id === "119-hjres6-termlimits").url, "https://www.congress.gov/bill/119th-congress/house-joint-resolution/6", "suggest: official url");
ok(/title says/.test(got[0].why), "suggest: says why it matched");
const gone = S.suggest(pool, src(), { since: "2026-10-15", dismissed: [{ mandate: "agenda-termlimits", congress: 119, cit: "H.J.Res. 6" }] });
ok(!gone.some((g) => g.id === "119-hjres6-termlimits"), "suggest: a dismissed bill is not suggested again");
const many = Array.from({ length: 20 }, (_, i) => bill({ type: "HR", num: 100 + i, title: "Term limits for Congress act " + i }));
eq(S.suggest(many, src(), { since: "2026-10-15" }).filter((g) => g.mandate === "agenda-termlimits").length, S.MAX_PER_CARD, "suggest: each card is capped");
ok(S.suggest(pool, src(), { since: "2026-10-15" }).every((g) => g.cardHasNoBillNote === undefined), "suggest: no note flag on a card without one");

// ── 4 · merge ────────────────────────────────────────────────────────────────
const old = { suggestions: [
  { id: "119-hjres20-termlimits", mandate: "agenda-termlimits", congress: 119, cit: "H.J.Res. 20", score: 6, firstSeen: "2026-11-20" },
  { id: "119-hjres21-termlimits", mandate: "agenda-termlimits", congress: 119, cit: "H.J.Res. 21", score: 6, firstSeen: "2026-08-01" },   // expired
  { id: "119-hjres5-termlimits", mandate: "agenda-termlimits", congress: 119, cit: "H.J.Res. 5", score: 6, firstSeen: "2026-11-20" },    // since linked
] };
const merged = S.merge(old, [{ ...got.find((g) => g.id === "119-hjres6-termlimits") }], src(), { now: "2026-12-05", dismissed: [] });
const mids = merged.map((m) => m.id);
ok(mids.includes("119-hjres20-termlimits"), "merge: a pending suggestion not seen again stays");
ok(!mids.includes("119-hjres21-termlimits"), "merge: one older than the expiry is dropped");
ok(!mids.includes("119-hjres5-termlimits"), "merge: one that has since been linked is dropped");
eq(merged.find((m) => m.id === "119-hjres6-termlimits").firstSeen, "2026-12-05", "merge: new suggestion gets firstSeen");
eq(S.merge({ suggestions: [{ ...old.suggestions[0] }] }, [{ id: "119-hjres20-termlimits", mandate: "agenda-termlimits", congress: 119, cit: "H.J.Res. 20", score: 7 }], src(), { now: "2026-12-05", dismissed: [] })[0].firstSeen, "2026-11-20", "merge: firstSeen is kept");

// ── 5 · approve / dismiss ────────────────────────────────────────────────────
{
  const file = { suggestions: got.map((g) => ({ ...g, firstSeen: "2026-12-05" })), dismissed: [] };
  const s = src();
  const r = S.approve(file, s, "119-hjres6-termlimits", {});
  eq(s.mandates["agenda-termlimits"].bills.at(-1), { cit: "H.J.Res. 6", congress: 119, relation: "direct", why: `Official title: “${TL}”` }, "approve: moved into the link file, reason = the official title");
  ok(!file.suggestions.some((x) => x.id === "119-hjres6-termlimits"), "approve: removed from the suggestions");
  eq(r.relation, "direct", "approve: reports the relation");
  const r2 = S.approve(file, s, "119-hjres7-termlimits", { relation: "affects", line: "Moves the same issue." });
  eq(s.mandates["agenda-termlimits"].bills.at(-1).why, "Moves the same issue.", "approve: --line replaces the reason");
  eq(s.mandates["agenda-termlimits"].bills.at(-1).relation, "affects", "approve: --relation overrides");
  let threw = false; try { S.approve(file, s, "119-hjres6-termlimits", {}); } catch { threw = true; }
  ok(threw, "approve: an id that is no longer pending is refused");
  let threw2 = false; try { S.approve(file, s, "119-hr11-stocks", { relation: "great" }); } catch { threw2 = true; }
  ok(threw2, "approve: a bad relation is refused");
  const s3 = src(); const f3 = { suggestions: [{ id: "119-hr30-budget", mandate: "agenda-budget", congress: 119, cit: "H.R. 30", title: "T", suggestedRelation: "direct" }] };
  ok(/No bill found/.test(S.approve(f3, s3, "119-hr30-budget", {}).noteToReview), "approve: a direct bill on a card that says 'no bill' flags the note");
  S.dismiss(file, "119-hr11-stocks", "2026-12-05");
  ok(!file.suggestions.some((x) => x.id === "119-hr11-stocks") && file.dismissed.length === 1 && file.dismissed[0].cit === "H.R. 11", "dismiss: removed and remembered");
  ok(!S.suggest(pool, src(), { since: "2026-10-15", dismissed: file.dismissed }).some((g) => g.id === "119-hr11-stocks"), "dismiss: stays dismissed on the next scan");
  eq(S.check({ suggestions: [{ ...got.find((g) => g.id === "119-hjres6-termlimits"), firstSeen: "2026-12-05" }] }, s).some((e) => /already linked/.test(e)), true, "check: a suggestion whose bill is now linked is reported");
}

// ── 6 · it never links on its own ────────────────────────────────────────────
const code = R("scripts/suggest-mandate-bills.mjs");
const writesToSrc = [...code.matchAll(/writeFileSync\(SRC_FILE/g)].length;
eq(writesToSrc, 1, "never: exactly one place writes the link file");
ok(/if \(has\("--approve"\)\) fs\.writeFileSync\(SRC_FILE/.test(code), "never: that write happens only under --approve");
ok(!/CONGRESS_GOV_API_KEY|api\.congress\.gov|apiKey/.test(code), "never: no API key in the suggester");
const wf = R(".github/workflows/mandate-bill-suggestions.yml");
ok(/cron:/.test(wf) && /workflow_dispatch/.test(wf), "workflow: weekly and by hand");
ok(/git add db\/mandate-bill-suggestions\.json\s*$/m.test(wf) && !/git add (?!db\/mandate-bill-suggestions\.json)/.test(wf), "workflow: commits only the suggestions file");
ok(!/--approve/.test(wf.replace(/#.*$/gm, "")), "workflow: never runs --approve");
// The only exception is resetting this automation branch's own preview database.
const previewResetLines = [
"          NETLIFY_SITE_ID: ${{ secrets.NETLIFY_SITE_ID }}",
"          NETLIFY_AUTH_TOKEN: ${{ secrets.NETLIFY_AUTH_TOKEN }}",
  '          node scripts/reset-automation-preview-db.mjs "$BRANCH"',
];
for (const line of previewResetLines) ok(wf.split("\n").filter((l) => l === line).length === 1, "workflow: preview reset line appears once: " + line.trim());
const withoutPreviewReset = wf.split("\n").filter((l) => !previewResetLines.includes(l)).join("\n");
ok(!/secrets\.(?!GITHUB_TOKEN)/.test(withoutPreviewReset), "workflow: uses no secret but GITHUB_TOKEN and the preview reset credentials");
ok(!/NETLIFY|DATABASE|netlify/i.test(withoutPreviewReset), "workflow: touches no production data store");
ok(/gh pr create/.test(wf) && /gh pr edit/.test(wf) && !/gh pr merge|--auto/.test(wf), "workflow: opens or updates a PR, never merges");

// ── 7 · the committed file and the card words ────────────────────────────────
const SRC = JSON.parse(R("db/mandate-bills-source.json"));
const FILE = JSON.parse(R("db/mandate-bill-suggestions.json"));
eq(S.check(FILE, SRC), [], "file: valid, nothing already linked");
ok(/^\d{4}-\d{2}-\d{2}$/.test(FILE.generatedOn), "file: generatedOn");
ok(!/^\s*\[?\s*"?(?:approved|decision)/m.test(JSON.stringify(FILE)), "file: carries no approval of its own");
for (const id of Object.keys(SRC.mandates)) ok(S.CARDS[id], `cards: ${id} has matching words in suggest-mandate-bills.mjs`);
for (const id of Object.keys(S.CARDS)) ok(SRC.mandates[id], `cards: ${id} is not a card in the link file`);
const MB = JSON.parse(R("mandate-bills.json"));
let hit = 0, total = 0; const perCard = {};
for (const [id, m] of Object.entries(MB.mandates)) for (const b of m.bills) {
  total++;
  const rb = S.readBill(xml({ type: ({ "H.R.": "HR", "S.": "S", "H.J.Res.": "HJRES", "S.J.Res.": "SJRES" })[b.cit.replace(/\s*\d+$/, "")] || "HR", num: b.cit.replace(/\D/g, ""), title: b.title, summary: b.summary || "" }));
  if (S.scoreBill(rb, S.CARDS[id]).score >= S.THRESHOLD) { hit++; perCard[id] = (perCard[id] || 0) + 1; }
}
ok(hit / total >= 0.8, `recall: the words find ${hit} of ${total} hand-linked bills from title and CRS summary (need 80%)`);
for (const [id, m] of Object.entries(MB.mandates)) if (m.bills.length >= 3) ok(perCard[id] >= 1, `recall: no hand-linked bill on ${id} matches its words`);
const md = S.toMarkdown(FILE);
ok(/Nothing here is on \/mandate/.test(md) && FILE.suggestions.every((x) => md.includes(x.id)), "md: says nothing is linked and lists the ids");

if (failures.length) { console.error(failures.map((f) => "FAIL " + f).join("\n")); console.error(`${failures.length} failed, ${passed} passed`); process.exit(1); }
console.log(`ok — ${passed} checks`);
