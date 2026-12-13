#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-no-recorded-vote-note.mjs — the neutral "no recorded vote" note on bill
// pages and in the bill panel
// ─────────────────────────────────────────────────────────────────────────────
// A chamber can pass a measure by unanimous consent or voice vote. The official
// record then lists no names, so PolitiDex shows the fact and credits it to no
// one. What must stay true:
//
//   1. WHICH BILLS. Exactly the bills pinned below (by chamber and kind) get a
//      note — read from the history rows the bill page prints (db/bill-docs.json),
//      and the same set falls out of an independent read of db/bill-record.json
//      and of bill-official.json (the panel's copy).
//   2. WHICH ROWS. Only a row labelled exactly "Passed the House" / "Passed the
//      Senate". Not a committee discharge by unanimous consent, not another
//      measure's passage (the ledger's "H.R. 2347 — Passed the House"), not a
//      row that also names a roll call, not a state bill.
//   3. THE PANEL AGREES. The copy in bill-detail.js gives the same answer as
//      netlify/lib/bill-no-recorded-vote.ts on every history row on file.
//   4. WIRED IN. The /b/ page (share-preview.ts) and the panel both print it,
//      inside the History block, and bill.html styles it.
//   5. NEVER A VOTE. The helper reads no member, roll call or score, and nothing
//      in scoring, roll-call or stance code imports it.
//   6. COPY. Plain words, no party labels, the lines Colt approved.
//
//   node scripts/test-no-recorded-vote-note.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + " — expected " + JSON.stringify(b) + ", got " + JSON.stringify(a));
const section = (t) => console.log("\n   ── " + t);

const LIB = await import(join(ROOT, "netlify/lib/bill-no-recorded-vote.ts"));
const { noRecordedVoteKind, noRecordedVoteNotes, NO_RECORDED_VOTE_LINE, NO_RECORDED_VOTE_WHY } = LIB;

// ═════════════════════════════════════════════════════════════════════════════
section("1 · the rule, row by row");
// ═════════════════════════════════════════════════════════════════════════════
const k = noRecordedVoteKind;
eq(k("Passed the Senate", "Passed Senate without amendment by Unanimous Consent."), { chamber: "senate", kind: "unanimous_consent" }, "Senate, unanimous consent");
eq(k("Passed the Senate", "Passed Senate with an amendment by Voice Vote."), { chamber: "senate", kind: "voice_vote" }, "Senate, voice vote");
eq(k("Passed the Senate", "Received in the Senate, read twice, considered, read the third time, and passed, under the order of 11/18/2025, without amendment by Unanimous Consent."), { chamber: "senate", kind: "unanimous_consent" }, "Senate, passed under an order, by unanimous consent");
eq(k("Passed the Senate", "Resolution agreed to in Senate without amendment by Voice Vote."), { chamber: "senate", kind: "voice_vote" }, "Senate resolution by voice vote");
eq(k("Passed the House", "On motion to suspend the rules and pass the bill, as amended Agreed to by voice vote. (text: CR H1126)"), { chamber: "house", kind: "voice_vote" }, "House, suspension, voice vote");
eq(k("Passed the House", "On passage Passed by voice vote."), { chamber: "house", kind: "voice_vote" }, "House, passage, voice vote");
eq(k("Passed the House", "On passage Passed by the Yeas and Nays: 220 - 210 (Roll no. 62)."), null, "House roll call is not a note");
eq(k("Passed the House", "On motion to suspend the rules and pass the bill Agreed to by recorded vote (2/3 required): 427 - 1 (Roll no. 289)."), null, "House recorded vote is not a note");
eq(k("Passed the Senate", "Passed Senate without amendment by Yea-Nay Vote. 62 - 33. Record Vote Number: 270."), null, "Senate roll call is not a note");
eq(k("Passed the Senate", "Passed Senate, under the order of 7/20/2022, having achieved 60 votes in the affirmative, with an amendment by Yea-Nay Vote. 64 - 36."), null, "Senate roll call under an order is not a note");
eq(k("Passed the Senate", "Passed by unanimous consent after a roll call 60 - 30 (Roll no. 5)."), null, "text that names a roll call never counts");
eq(k("Discharged from Senate committee", "Senate Committee on Finance discharged by Unanimous Consent."), null, "a committee discharge is not a passage");
eq(k("Both chambers agreed to one text", "Senate agreed to the House amendment to S. 240 by Unanimous Consent."), null, "agreeing to the other chamber's text is not a passage row");
eq(k("H.R. 2347 — Passed the House", "On motion to suspend the rules and pass the bill, as amended Agreed to by voice vote."), null, "another measure's passage is not this bill's");
eq(k("Passed the Senate", ""), null, "no text, no note");
eq(k("Amendment agreed to", "Amendment SA 1 agreed to in Senate by Voice Vote."), null, "an amendment is not a passage");
eq(k("Passed the Senate", "Passed Senate without amendment."), null, "silent on how: no note, nothing guessed");
eq(noRecordedVoteNotes([
  { stage: "Passed the Senate", text: "Passed Senate with an amendment by Unanimous Consent." },
  { stage: "Passed the House", text: "On passage Passed by the Yeas and Nays: 1 - 0 (Roll no. 1)." },
  { stage: "Passed the Senate", text: "Passed Senate by Unanimous Consent." },
  { stage: "Passed the House", text: "Agreed to by voice vote." },
]), [{ chamber: "senate", kind: "unanimous_consent" }, { chamber: "house", kind: "voice_vote" }], "one note per chamber and kind, in the record's order");
eq(noRecordedVoteNotes([]), [], "empty history");

// ═════════════════════════════════════════════════════════════════════════════
section("2 · which bills get the note");
// ═════════════════════════════════════════════════════════════════════════════
const DOCS = JSON.parse(R("db/bill-docs.json")).docs;
const OFFICIAL = JSON.parse(R("bill-official.json")).docs;
// Two builders feed the page: the main record and the mandate-bill record.
const RECORDS = { ...JSON.parse(R("db/mandate-bill-record.json")).records, ...JSON.parse(R("db/bill-record.json")).records };
const tag = (n) => n.chamber[0] + ":" + (n.kind === "voice_vote" ? "voice" : "uc");
const fromDocs = {};
for (const [key, d] of Object.entries(DOCS)) {
  const n = noRecordedVoteNotes((d.h || []).map((x) => ({ stage: x.a, text: x.x || "" })));
  if (n.length) fromDocs[key] = n.map(tag).sort().join(" ");
}
// Pinned: the bills on file today. A new bill with such a passage joins this list
// on purpose; a bill never joins it by accident.
const PINNED = {
  "117|H.R. 4346": "s:uc", "117|H.R. 5746": "h:voice s:uc", "117|S. 1605": "s:uc", "117|S. 2938": "s:uc", "117|S. 3373": "s:uc",
  "118|H.R. 2670": "s:uc", "118|H.R. 5009": "h:voice s:voice", "118|H.R. 815": "h:voice",
  "119|H.R. 1520": "h:voice s:uc", "119|H.R. 2069": "h:voice s:uc", "119|H.R. 2317": "h:voice s:uc", "119|H.R. 2478": "s:uc",
  "119|H.R. 2483": "s:uc", "119|H.R. 3535": "h:voice", "119|H.R. 4405": "s:uc", "119|H.R. 5345": "h:voice s:uc",
  "119|H.R. 8352": "h:voice s:uc", "119|H.R. 9237": "h:voice", "119|S. 1071": "s:uc", "119|S. 129": "s:uc",
  "119|S. 1383": "s:uc", "119|S. 146": "s:uc", "119|S. 154": "s:voice", "119|S. 195": "h:voice s:uc",
  "119|S. 98": "h:voice s:voice", "119|S. 2403": "s:uc", "119|S. 240": "h:voice s:uc", "119|S. 283": "h:voice s:uc",
  "119|S. 723": "s:uc", "119|S. 766": "h:voice s:uc", "119|S.Res. 526": "s:voice",
};
const sorted = (o) => Object.fromEntries(Object.entries(o).sort());
eq(Object.keys(fromDocs).length, 31, "31 bills carry a note");
eq(sorted(fromDocs), sorted(PINNED), "the exact bills, chambers and kinds");
// Independent read: db/bill-record.json's own stage codes, not the printed labels.
const fromRecords = {};
for (const [key, r] of Object.entries(RECORDS)) {
  if (!DOCS[key]) continue;
  const t = [];
  for (const a of r.a || []) {
    if (a.s !== "passed" || (a.c !== "house" && a.c !== "senate")) continue;
    if (/yea-nay|yeas and nays|recorded vote|roll no/i.test(a.x)) continue;
    const kind = /by unanimous consent/i.test(a.x) ? "uc" : /by voice vote/i.test(a.x) ? "voice" : "";
    if (kind && !t.includes(a.c[0] + ":" + kind)) t.push(a.c[0] + ":" + kind);
  }
  if (t.length) fromRecords[key] = t.sort().join(" ");
}
eq(sorted(fromRecords), sorted(PINNED), "the record's own passed rows give the same set");
// The panel reads bill-official.json: same answer for every bill in it.
let officialDiffs = 0;
for (const [key, e] of Object.entries(OFFICIAL)) {
  const a = noRecordedVoteNotes((e.h || []).map((x) => ({ stage: x[1], text: x[2] }))).map(tag).sort().join(" ");
  if ((a || undefined) !== PINNED[key]) officialDiffs++;
}
eq(officialDiffs, 0, "bill-official.json (the panel's data) gives the same set");
ok(!Object.keys(fromDocs).some((x) => /GS$/.test(x.split("|")[0])), "no state bill carries the note");
ok(!("119|S. 5653" in fromDocs), "S. 5653: the House voice vote was on another measure (H.R. 2347's first text), so no note");

// ═════════════════════════════════════════════════════════════════════════════
section("3 · the panel's copy agrees with the lib on every row on file");
// ═════════════════════════════════════════════════════════════════════════════
const src = R("bill-detail.js");
const m = /\/\/ <no-recorded-vote>([\s\S]*?)\/\/ <\/no-recorded-vote>/.exec(src);
ok(!!m, "bill-detail.js carries the <no-recorded-vote> block");
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(m[1] + "\nthis.kind = noRecordedVoteKind; this.line = NO_RECORDED_VOTE_LINE; this.why = NO_RECORDED_VOTE_WHY;", sandbox);
eq(sandbox.line, NO_RECORDED_VOTE_LINE, "same two lines in the panel and the page");
eq(sandbox.why, NO_RECORDED_VOTE_WHY, "same explanation in the panel and the page");
let rows = 0, disagree = 0;
const every = [];
for (const e of Object.values(OFFICIAL)) for (const x of e.h || []) every.push([x[1], x[2]]);
for (const d of Object.values(DOCS)) for (const x of d.h || []) every.push([x.a, x.x || ""]);
every.push(["Passed the Senate", "by Unanimous Consent"], ["Passed the House", "Agreed to by VOICE VOTE"], ["Passed the Senate", "by Yea-Nay Vote. 1 - 0. Record Vote Number: 1."], ["Passed the House", "Roll no. 3 by voice vote"]);
for (const [a, x] of every) { rows++; if (JSON.stringify(sandbox.kind(a, x)) !== JSON.stringify(noRecordedVoteKind(a, x))) disagree++; }
ok(rows > 5000, "ran over every history row on file (" + rows + ")");
eq(disagree, 0, "panel and lib agree on every row");

// ═════════════════════════════════════════════════════════════════════════════
section("4 · wired into the page and the panel");
// ═════════════════════════════════════════════════════════════════════════════
const edge = R("netlify/edge-functions/share-preview.ts");
ok(/import \{[^}]*noRecordedVoteNotes[^}]*\} from "\.\.\/lib\/bill-no-recorded-vote\.ts"/.test(edge), "the edge page imports the helper");
ok(/<h2>History · from the official record<\/h2>.\s*\+\s*billNoRecordedVoteBlock\(d\) \+/.test(edge), "the /b/ page prints the note right under the History heading");
ok(/noRecordedVoteHtml\(h\) \+ '<ol class="bd-off-steps">'/.test(src), "the panel prints the note right under its History heading");
ok(/\.pdx-bill-norec\b/.test(R("bill.html")), "bill.html styles the page note");
ok(/\.bd-norec\b/.test(src), "the panel styles its note");
ok(/data-pdx-bill-norec-row/.test(edge) && /data-bd-norec-row/.test(src), "each row is findable by attribute");

// ═════════════════════════════════════════════════════════════════════════════
section("5 · never a vote: nothing here touches a member, a roll call or a grade");
// ═════════════════════════════════════════════════════════════════════════════
const lib = R("netlify/lib/bill-no-recorded-vote.ts");
const code = lib.replace(/^\s*\/\/.*$/gm, "");
ok(!/\b(import|require)\b/.test(code), "the helper imports nothing");
ok(!/politician|person|member|roll_?call|score|grade|stance/i.test(code.replace(NO_RECORDED_VOTE_WHY, "")), "the helper's code names no member, roll call, score or stance");
const offenders = [];
const walk = (dir) => {
  for (const f of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    if (f.name === "node_modules" || f.name.startsWith(".")) continue;
    const p = join(dir, f.name);
    if (f.isDirectory()) { walk(p); continue; }
    if (!/\.(ts|mjs|js)$/.test(f.name) || /^test-/.test(f.name)) continue;
    if (/bill-no-recorded-vote/.test(readFileSync(join(ROOT, p), "utf8")) && !/bill-no-recorded-vote\.ts$/.test(p)) offenders.push(p);
  }
};
walk("netlify"); walk("scripts");
eq(offenders.sort(), ["netlify/edge-functions/share-preview.ts"], "only the bill page imports the helper (no scoring, roll-call or stance file)");
ok(/scripts\/test-no-recorded-vote-note\.mjs/.test(src), "bill-detail.js names this test beside its copy");

// ═════════════════════════════════════════════════════════════════════════════
section("6 · copy");
// ═════════════════════════════════════════════════════════════════════════════
eq(NO_RECORDED_VOTE_LINE.unanimous_consent, "Passed by unanimous consent \u2014 no recorded vote", "the approved unanimous consent line");
eq(NO_RECORDED_VOTE_LINE.voice_vote, "Passed by voice vote \u2014 no recorded vote", "the approved voice vote line");
const all = Object.values(NO_RECORDED_VOTE_LINE).join(" ") + " " + NO_RECORDED_VOTE_WHY;
ok(!/\b(democrat|republican|dem|gop|bipartisan|partisan|party|liberal|conservative)\w*/i.test(all), "no party labels");
ok(NO_RECORDED_VOTE_WHY.split(/[.!?]/).filter(Boolean).every((s) => s.trim().split(/\s+/).length <= 30), "one short sentence");
ok(NO_RECORDED_VOTE_WHY.split(/\s+/).every((w) => w.replace(/[^a-z]/gi, "").length <= 11), "plain words");


// ═════════════════════════════════════════════════════════════════════════════
section("7 · the real /b/ page (runs wherever the edge function can load)");
// ═════════════════════════════════════════════════════════════════════════════
let EDGE = null;
try { EDGE = (await import(join(ROOT, "netlify/edge-functions/share-preview.ts"))).default; } catch (e) { console.log("   (skipped: the edge function cannot load here — " + String(e.message).slice(0, 80) + ")"); }
if (EDGE) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("offline"); };
  const BILL_HTML = R("bill.html");
  const pagesWithNote = {};
  for (const d of Object.values(DOCS)) {
    const p = "/b/" + encodeURIComponent(d.s) + "/" + encodeURIComponent(d.n);
    const res = await EDGE(new Request("https://politidex.fyi" + p), { next: async () => new Response(BILL_HTML, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }) });
    const html = await res.text();
    const rows = [...html.matchAll(/data-pdx-bill-norec-row data-chamber="(house|senate)" data-kind="(unanimous_consent|voice_vote)"/g)].map((x) => x[1][0] + ":" + (x[2] === "voice_vote" ? "voice" : "uc"));
    if (rows.length) {
      pagesWithNote[d.s + "|" + d.n] = rows.sort().join(" ");
      const hist = (html.match(/<section class="pdx-bill-history"[\s\S]*?<\/section>/) || [""])[0];
      ok(hist.indexOf("data-pdx-bill-norec>") > hist.indexOf("<h2>History") && hist.indexOf("data-pdx-bill-norec>") < hist.indexOf("data-pdx-bill-step"), d.n + ": the note sits inside History, above the steps");
      ok(rows.length === 1 || /data-chamber="senate"|data-chamber="house"/.test(html), d.n + ": rows printed");
    }
  }
  globalThis.fetch = realFetch;
  eq(sorted(pagesWithNote), sorted(PINNED), "the real /b/ pages print the note on exactly the pinned bills, with the right chambers and kinds");
}

console.log("\n" + (failures.length ? failures.map((f) => "   ✗ " + f).join("\n") + "\n\n   " + passed + " passed, " + failures.length + " FAILED" : "   ✓ " + passed + " checks passed"));
process.exit(failures.length ? 1 : 0);
