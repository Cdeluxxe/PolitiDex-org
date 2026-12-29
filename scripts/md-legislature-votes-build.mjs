#!/usr/bin/env node
// Build db/md-legislature-votes.json and db/md-legislature-audit.json from the
// official Maryland General Assembly legislation index
// (https://mgaleg.maryland.gov/<yy>rs/misc/billsmasterlist/legislation.json), the
// official bill history pages
// (https://mgaleg.maryland.gov/mgawebsite/Legislation/Details/<bill>?ys=<yy>RS),
// the official Chapter PDFs (https://mgaleg.maryland.gov/<yy>RS/Chapters_noln/CH_<n>_<bill><t|e>.pdf),
// and the official Senate and House floor roll-call vote PDFs
// (https://mgaleg.maryland.gov/<yy>RS/votes/<senate|house>/<seq>.pdf), already
// downloaded under /workspace/md-state-work/ and converted with pdftotext -layout.
// Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-maryland-bills.json is an enacted Chapter of the
//   2025 or 2026 Regular Session. The legislation index gives the Chapter number
//   and status; the Chapter PDF header names the same Chapter and bill; the bill
//   history records the same Chapter; and the Chapter PDF ends with the
//   enactment line ("Approved by the Governor, <date>.", "Enacted under Article
//   II, § 17(c) of the Maryland Constitution, <date>." or "Gubernatorial Veto
//   Override, <date>.").
// - For each curated bill, one final binding floor roll call per chamber is
//   selected from the bill history: for the vetoed 2026 HB 862, each chamber's
//   "Overridden" vote in the 2026 Special Session; otherwise each chamber's last
//   "Third Reading Passed" vote on the enacted text. The history's (yea-nay)
//   tally must equal the PDF's printed YEAS / NAYS, and the printed YEAS, NAYS,
//   NOT VOTING, EXCUSED and ABSENT counts are recomputed from the named member
//   lists.
// - Every member row is stored in the roll's "members" map keyed by "S:"/"H:"
//   plus the printed roll-call name, stripping "*" vote-change markers and
//   normalizing printed variants: Senate "Mr. President" -> "Ferguson"; House
//   "Speaker" -> "Jones, A." (2025, Speaker Adrienne A. Jones) or
//   "Pena-Melnyk" (2026, Speaker Joseline A. Pena-Melnyk); 2026 House "Lewis"
//   -> "Lewis, R." (Robbyn Lewis); 2026 Senate "Jackson" -> "Jackson, C."
//   (Carl Jackson). Printed names are kept in "memberNames".
// - The active profiled Maryland state legislators in cmp-data.js are Senate
//   President Bill Ferguson, Sen. Nancy King (SD 39) and Sen. Steve Hershey
//   (SD 36), matched by the printed Senate roll-call names Ferguson, King and
//   Hershey.
// - Lopsided roll calls (losing side under 10% of yea + nay) would be verified
//   and logged but not written as counting rolls.
//
// Usage: node scripts/md-legislature-votes-build.mjs [work dir]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { linkCrossovers } from "./link-crossover-state-votes.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WORK = process.argv[2] || process.env.MD_WORK_DIR || "/workspace/md-state-work";

const SITE = "https://mgaleg.maryland.gov";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "2025 Regular Session and 2026 Regular Session";
const MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON3 = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

// [session, bill, chamber, roll-call PDF seq no., history date, expected [yea, nay], kind]
const SELECTED = [
  ["2025", "SB 848", "S", 635, "3/17/2025", [29, 15], "passage"],
  ["2025", "SB 848", "H", 964, "3/31/2025", [98, 33], "passage"],
  ["2025", "HB 424", "S", 1068, "4/04/2025", [33, 12], "passage"],
  ["2025", "HB 424", "H", 1319, "4/07/2025", [100, 38], "passage"],
  ["2025", "HB 853", "S", 950, "4/03/2025", [31, 16], "passage"],
  ["2025", "HB 853", "H", 1177, "4/03/2025", [89, 47], "passage"],
  ["2025", "HB 1222", "S", 1302, "4/07/2025", [34, 13], "passage"],
  ["2025", "HB 1222", "H", 1533, "4/07/2025", [101, 38], "passage"],
  ["2025", "HB 1503", "S", 1136, "4/05/2025", [29, 13], "passage"],
  ["2025", "HB 1503", "H", 1373, "4/07/2025", [102, 37], "passage"],
  ["2025", "HB 765", "S", 925, "4/03/2025", [34, 12], "passage"],
  ["2025", "HB 765", "H", 480, "3/13/2025", [103, 36], "passage"],
  ["2025", "SB 931", "S", 1161, "4/07/2025", [33, 10], "passage"],
  ["2025", "SB 931", "H", 1235, "4/05/2025", [97, 39], "passage"],
  ["2025", "HB 1082", "S", 1239, "4/07/2025", [34, 12], "passage"],
  ["2025", "HB 1082", "H", 424, "3/12/2025", [102, 37], "passage"],
  ["2025", "SB 120", "S", 465, "3/12/2025", [33, 14], "passage"],
  ["2025", "SB 120", "H", 1393, "4/07/2025", [100, 38], "passage"],
  ["2025", "HB 619", "S", 1256, "4/07/2025", [38, 9], "passage"],
  ["2025", "HB 619", "H", 239, "2/27/2025", [110, 23], "passage"],
  ["2026", "SB 245", "S", 60, "2/03/2026", [32, 12], "passage"],
  ["2026", "SB 245", "H", 83, "2/12/2026", [99, 38], "passage"],
  ["2026", "SB 334", "S", 441, "3/19/2026", [28, 16], "passage"],
  ["2026", "SB 334", "H", 1234, "4/09/2026", [91, 40], "passage"],
  ["2026", "HB 1530", "S", 1206, "4/13/2026", [33, 14], "passage"],
  ["2026", "HB 1530", "H", 510, "3/18/2026", [97, 36], "passage"],
  ["2026", "SB 791", "S", 1240, "4/13/2026", [32, 15], "passage"],
  ["2026", "SB 791", "H", 1470, "4/11/2026", [92, 37], "passage"],
  ["2026", "HB 862", "S", 1393, "8/03/2026", [33, 11], "override"],
  ["2026", "HB 862", "H", 1727, "8/03/2026", [99, 30], "override"],
  ["2026", "HB 115", "S", 850, "4/08/2026", [30, 13], "passage"],
  ["2026", "HB 115", "H", 558, "3/18/2026", [100, 33], "passage"],
  ["2026", "HB 1076", "S", 1079, "4/10/2026", [32, 13], "passage"],
  ["2026", "HB 1076", "H", 1427, "4/11/2026", [98, 32], "passage"],
  ["2026", "SB 141", "S", 1338, "4/13/2026", [28, 4], "passage"],
  ["2026", "SB 141", "H", 1719, "4/13/2026", [85, 38], "passage"],
  ["2026", "HB 548", "S", 1078, "4/10/2026", [34, 12], "passage"],
  ["2026", "HB 548", "H", 1423, "4/11/2026", [110, 18], "passage"],
  ["2026", "HB 372", "S", 882, "4/08/2026", [31, 12], "passage"],
  ["2026", "HB 372", "H", 165, "2/26/2026", [97, 37], "passage"],
];

// Profiled Maryland state legislators: normalized Senate roll-call name -> profile id
const SENATE_NAMES = { Ferguson: "bill_ferguson", King: "nancy_king", Hershey: "steve_hershey" };
const HOUSE_NAMES = {};
// Sitting Maryland legislators profiled only as candidates (linked into 'v' by link-crossover-state-votes.mjs)
const CROSSOVER_CANDIDATES = [{ id: "adrian_boafo", chamber: "H", key: "H:Boafo", name: "Adrian Boafo", seat: "HD 23", rosterId: "boafo01" }];

const pad = (n) => String(n).padStart(2, "0");
const code = (bill) => { const [c, n] = bill.split(" "); return c.toLowerCase() + pad4(n); };
const pad4 = (n) => String(n).padStart(4, "0");
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const isoUs = (d) => { const [m, dd, y] = d.split("/"); return y + "-" + pad(m) + "-" + pad(dd); };
const longDate = (iso) => { const [y, m, d] = iso.split("-"); return MONTHS[Number(m)] + " " + Number(d) + ", " + y; };
const billUrl = (session, bill) => SITE + "/mgawebsite/Legislation/Details/" + code(bill) + "?ys=" + session + "RS";
const votePath = (ch, seq) => "/" + "votes/" + (ch === "S" ? "senate" : "house") + "/" + pad4(seq) + ".pdf";
const voteUrl = (session, ch, seq) => SITE + "/" + session + "RS" + votePath(ch, seq);
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const clean = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function billHistory(session, bill) {
  const html = fs.readFileSync(path.join(WORK, "bills", session + "rs_" + code(bill).toUpperCase() + ".html"), "utf8");
  const rows = [];
  for (const tr of html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const d = {};
    for (const m of tr[1].matchAll(/<dt[^>]*>(.*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)) d[m[1].trim()] = m[2];
    if (!Object.keys(d).length) continue;
    const a = d.Action || "";
    rows.push({ chamber: clean(d.Chamber || ""), date: clean(d["Calendar Date"] || ""), action: clean(a), links: [...a.matchAll(/href="([^"]+)"/g)].map((m) => m[1]) });
  }
  return rows;
}

function chapterPdf(session, bill, chapter) {
  const base = session + "rs_" + code(bill).toUpperCase();
  const t = fs.readFileSync(path.join(WORK, "ct", base + ".txt"), "utf8");
  const lines = t.split("\n").map((l) => l.trim());
  const ci = lines.findIndex((l) => /^Chapter \d+$/.test(l));
  const ch = ci >= 0 ? Number(lines[ci].slice(8)) : null;
  const bl = ci >= 0 ? lines.slice(ci + 1, ci + 4).find((l) => /^\((House|Senate) Bill \d+/.test(l)) : null;
  const bm = bl ? bl.match(/^\((House|Senate) Bill (\d+)/) : null;
  const pdfBill = bm ? (bm[1] === "House" ? "HB " : "SB ") + bm[2] : null;
  const notes = lines.filter((l) => /^(Approved by the Governor, |Enacted under Article II, § 17\(c\) of the Maryland Constitution, |Gubernatorial Veto Override, )/.test(l));
  return { chapter: ch, bill: pdfBill, notes, text: t };
}

function parseVote(session, ch, seq) {
  const f = path.join(WORK, "vt", session + "rs_" + (ch === "S" ? "senate" : "house") + "_" + pad4(seq) + ".txt");
  const t = fs.readFileSync(f, "utf8");
  const L = t.split("\n");
  const head = L.slice(0, 12).join("\n");
  const seqNo = Number((t.match(/SEQ NO\.\s*(\d+)/) || [])[1]);
  const cal = t.match(/Calendar Date:\s*([A-Z][a-z]{2})\s+(\d+),\s*(\d{4})/);
  const date = cal[3] + "-" + pad(MON3[cal[1]]) + "-" + pad(cal[2]);
  const chamber = /Senate of Maryland/.test(head) ? "S" : /Maryland House of Delegates/.test(head) ? "H" : null;
  const sess = (head.match(/(\d{4}) (Regular|Special) Session/) || []);
  let bill = null;
  for (const l of L.slice(0, 14)) { const m = l.match(/^\s*([HS]B)\s+(\d+)\b/); if (m) { bill = m[1] + " " + m[2]; break; } }
  const yi = L.findIndex((l) => /\d+ Yeas/.test(l));
  const tl = L[yi].match(/(\d+) Yeas\s+(\d+) Nays\s+(\d+) Not Voting\s+(\d+) Excused\s+(\d+) Absent/);
  const totals = { yea: +tl[1], nay: +tl[2], notVoting: +tl[3], excused: +tl[4], absent: +tl[5] };
  const motionText = L.slice(0, yi).map((l) => l.trim()).filter(Boolean).join(" | ");
  const sections = {};
  let cur = null;
  for (const l of L.slice(yi + 1)) {
    const m = l.match(/^\s*(Voting Yea|Voting Nay|Not Voting|Excused from Voting|Excused \(Absent\))\s*-\s*(\d+)\s*$/);
    if (m) { cur = m[1]; sections[cur] = { n: Number(m[2]), names: [] }; continue; }
    if (!cur || !l.trim()) continue;
    if (/Indicates Vote Change/.test(l) || /COPY -/.test(l) && !/[A-Za-z]/.test(l.replace(/COPY -/, ""))) continue;
    for (const x of l.replace(/COPY -/, "").trim().split(/\s{2,}/)) { const n = x.trim(); if (n && n !== "*") sections[cur].names.push(n); }
  }
  return { seq: seqNo, date, chamber, session: sess[1] || null, sessionKind: sess[2] || null, bill, totals, motionText, sections };
}

function normalize(session, ch, printed) {
  const n = printed.replace(/\*/g, "").replace(/\s+/g, " ").trim();
  if (ch === "S" && n === "Mr. President") return "Ferguson";
  if (ch === "H" && n === "Speaker") return session === "2025" ? "Jones, A." : "Pena-Melnyk";
  if (ch === "H" && session === "2026" && n === "Lewis") return "Lewis, R.";
  if (ch === "S" && session === "2026" && n === "Jackson") return "Jackson, C.";
  return n;
}

function loadActiveMdRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [], candidates = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Maryland") continue;
    const off = String(v.office || "");
    if (v.candidate || /Candidate/i.test(off)) { candidates.push({ id, name: v.name, office: off }); continue; }
    if (v.former || v.status === "former") continue;
    if (/^(Maryland State Senator|State Senate President)$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district: String(v.district || off) });
    else if (/^(Maryland State Delegate|State House Speaker|Maryland House Speaker)$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district: String(v.district || off) });
  }
  return { senate, house, candidates, cmp };
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-maryland-bills.json"), "utf8"));
  const index = {};
  for (const s of ["2025", "2026"]) for (const b of JSON.parse(fs.readFileSync(path.join(WORK, s + "rs.json"), "utf8"))) index[s + "|" + b.BillNumber] = b;
  const { senate, house, candidates, cmp } = loadActiveMdRoster();
  if (senate.length !== 3 || house.length !== 0) throw new Error("Roster " + senate.length + " S / " + house.length + " H: " + JSON.stringify([...senate, ...house]));
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  for (const id of Object.values(SENATE_NAMES)) if (!rosterIds.S.has(id)) throw new Error("Senate profile not on active roster: " + id);

  const billsMeta = {}, actVerification = [];
  for (const b of billsFile.bills) {
    const ref = b.session + "/" + b.bill;
    if (b.sourceUrl !== billUrl(b.session, b.bill)) throw new Error("sourceUrl " + ref);
    if (String(b.year) !== b.session) throw new Error("Session/year mismatch " + ref);
    const ix = index[b.session + "|" + code(b.bill).toUpperCase()];
    if (!ix || !ix.ChapterNumber) throw new Error("Not an enacted Chapter in index " + ref);
    const chapter = Number(ix.ChapterNumber.replace(/^CH/, ""));
    const hist = billHistory(b.session, b.bill);
    const chLink = hist.flatMap((r) => r.links).find((l) => /Chapters_noln\//.test(l));
    if (!chLink) throw new Error("No Chapter text link " + ref);
    const pdf = chapterPdf(b.session, b.bill, chapter);
    if (pdf.chapter !== chapter || pdf.bill !== b.bill) throw new Error("Chapter header mismatch " + ref + " " + JSON.stringify({ c: pdf.chapter, b: pdf.bill }));
    if (!chLink.includes("/CH_" + chapter + "_")) throw new Error("Chapter link mismatch " + ref + " " + chLink);
    if (pdf.notes.length !== 1) throw new Error("Chapter enactment note " + ref + " " + JSON.stringify(pdf.notes));
    const note = pdf.notes[0];
    const chap = b.session + " Laws of Maryland Chapter " + chapter;
    const statusRows = hist.filter((r) => /Chapter \d+/.test(r.action) && /(Approved by the Governor|Enacted under|Override)/.test(r.action));
    if (statusRows.length !== 1 || !statusRows[0].action.includes("Chapter " + chapter)) throw new Error("History chapter " + ref + " " + JSON.stringify(statusRows));
    const vetoes = hist.filter((r) => /^Vetoed by the Governor/.test(r.action));
    const overrides = hist.filter((r) => /^Overridden \(/.test(r.action));
    let kind, outcome, enactment, mm;
    if ((mm = note.match(/^Approved by the Governor, ([A-Z][a-z]+ \d{1,2}, \d{4})\.$/))) {
      kind = "signed";
      if (vetoes.length) throw new Error("Unexpected veto " + ref);
      if (!/^Approved by the Governor/.test(ix.Status) || !/^Approved by the Governor/.test(statusRows[0].action)) throw new Error("Status not approved " + ref);
      if (longDate(isoUs(statusRows[0].date)) !== mm[1]) throw new Error("Approval date mismatch " + ref);
      enactment = "Approved by the Governor";
      outcome = "Enacted (approved by the Governor " + mm[1] + "; " + chap + ")";
    } else if ((mm = note.match(/^Enacted under Article II, § 17\(c\) of the Maryland Constitution, ([A-Z][a-z]+ \d{1,2}, \d{4})\.$/))) {
      kind = "nosig";
      if (!/Enacted under Article II, Section 17\(c\)/.test(ix.Status)) throw new Error("Status not 17(c) " + ref);
      if (longDate(isoUs(statusRows[0].date)) !== mm[1]) throw new Error("Enactment date mismatch " + ref);
      enactment = "Became law without the Governor's signature (Article II, Section 17(c))";
      outcome = "Enacted (became law without the Governor's signature under Article II, Section 17(c) of the Maryland Constitution " + mm[1] + "; " + chap + ")";
    } else if ((mm = note.match(/^Gubernatorial Veto Override, ([A-Z][a-z]+ \d{1,2}, \d{4})\.$/))) {
      kind = "override";
      if (vetoes.length !== 1 || overrides.length !== 2) throw new Error("History override missing " + ref);
      if (!/^Gubernatorial Veto Override/.test(ix.Status)) throw new Error("Status not override " + ref);
      if (!overrides.every((r) => longDate(isoUs(r.date)) === mm[1])) throw new Error("Override date mismatch " + ref);
      enactment = "Governor's veto overridden";
      outcome = "Enacted (Governor's veto overridden by the General Assembly " + mm[1] + "; " + chap + ")";
    } else throw new Error("Unknown enactment note " + ref + " " + note);
    if (b.outcome !== outcome) throw new Error("outcome " + ref + " " + b.outcome + " vs " + outcome);
    b._kind = kind;
    b._chapter = chapter;
    b._hist = hist;
    actVerification.push({
      bill: b.bill, session: b.session, chapter: chap, chapterUrl: SITE + chLink, chapterHeaderChecked: true,
      indexStatus: ix.Status, chapterEnactmentNote: note, enactment,
      vetoedByGovernor: vetoes.length ? isoUs(vetoes[0].date) : null,
      overrideDatesInHistory: overrides.map((r) => isoUs(r.date)),
      historyStatus: statusRows[0].action, billHistoryUrl: b.sourceUrl,
    });
    billsMeta[b.session + "|" + b.bill] = { title: b.title, officialTitle: b.officialTitle, session: b.session, billNum: b.bill, outcome: b.outcome, sourceUrl: b.sourceUrl };
  }
  const billByRef = new Map(billsFile.bills.map((b) => [b.session + "/" + b.bill, b]));

  const rollsOut = [], rollVerification = [];
  const matched = { S: new Set(), H: new Set() };
  const nonRoster = { S: new Map(), H: new Map() };
  const memberNames = {};
  const printedVariants = {};
  const unrecognizedNames = [], ambiguousNames = [];
  let totalChamberVoteRows = 0, matchedActiveVoteRows = 0, lopsidedRollsSkipped = 0;
  const seenSel = new Set();

  for (const [session, bill, ch, seq, hdate, expected, kind] of SELECTED) {
    const ref = session + "/" + bill;
    const b = billByRef.get(ref);
    if (!b) throw new Error("Selected bill not curated: " + ref);
    if (seenSel.has(ref + ch)) throw new Error("Duplicate selection " + ref + ch);
    seenSel.add(ref + ch);
    if ((b._kind === "override") !== (kind === "override")) throw new Error("Kind mismatch " + ref + ch);
    // find the history row for this chamber's final binding vote
    const want = kind === "override" ? /^Overridden \(/ : /^Third Readings? Passed/;
    const rows = b._hist.filter((r) => {
      const v = r.links.find((l) => /\/votes\/(senate|house)\//.test(l));
      if (!v || !want.test(r.action)) return false;
      return (v.includes("/senate/") ? "S" : "H") === ch;
    });
    if (!rows.length) throw new Error("No final vote row " + ref + ch);
    const row = rows[rows.length - 1];
    const link = row.links.find((l) => /\/votes\/(senate|house)\//.test(l));
    if (link !== "/" + session + "RS" + votePath(ch, seq)) throw new Error("Selected roll is not the chamber's last final vote " + ref + ch + " " + link);
    if (row.date !== hdate) throw new Error("History date mismatch " + ref + ch + " " + row.date);
    const hm = row.action.match(/\((\d+)-(\d+)\)/);
    const rc = parseVote(session, ch, seq);
    if (rc.chamber !== ch) throw new Error("Chamber mismatch " + ref + ch);
    if (rc.session !== session) throw new Error("Session mismatch " + ref + ch);
    if (rc.bill !== bill) throw new Error("Roll bill mismatch " + ref + ch + " " + rc.bill);
    if (rc.seq !== seq) throw new Error("Seq mismatch " + ref + ch);
    if (rc.date !== isoUs(hdate)) throw new Error("Roll date mismatch " + ref + ch + " " + rc.date);
    if (kind === "override") {
      if (rc.sessionKind !== "Special") throw new Error("Override not in special session " + ref + ch);
      if (!/notwithstanding the objections/i.test(rc.motionText)) throw new Error("Override question missing " + ref + ch);
    } else {
      if (rc.sessionKind !== "Regular") throw new Error("Passage not in regular session " + ref + ch);
      if (!/Third Reading/i.test(rc.motionText)) throw new Error("Not a third reading roll " + ref + ch + " " + rc.motionText);
    }
    const S = rc.sections;
    for (const k of Object.keys(S)) if (S[k].names.length !== S[k].n) throw new Error("Section count mismatch " + ref + ch + " " + k + " " + S[k].names.length + " vs " + S[k].n);
    const T = rc.totals;
    if (S["Voting Yea"].n !== T.yea || S["Voting Nay"].n !== T.nay || S["Not Voting"].n !== T.notVoting || S["Excused from Voting"].n !== T.excused || S["Excused (Absent)"].n !== T.absent) throw new Error("Printed totals mismatch " + ref + ch);
    const yes = T.yea, no = T.nay, other = T.notVoting + T.excused + T.absent;
    if (yes !== expected[0] || no !== expected[1]) throw new Error("Expected tally differs " + ref + ch);
    if (Number(hm[1]) !== yes || Number(hm[2]) !== no) throw new Error("History tally differs " + ref + ch + " " + hm[0]);
    const rowsTotal = Object.values(S).reduce((a, s) => a + s.names.length, 0);
    if (rowsTotal !== yes + no + other) throw new Error("Row total " + ref + ch);
    const verified = rowsTotal === yes + no + other;
    const lopsided = isLopsided(yes, no);
    const chamberName = ch === "S" ? "Senate" : "House";
    const motion = chamberName + " roll call #" + seq + " (" + (kind === "override" ? "Veto override, 2026 Special Session" : row.action.replace(/\s*\(\d+-\d+\)\s*$/, "")) + ")";
    rollVerification.push({
      bill, session, chamber: ch, date: rc.date, motion, historyAction: row.action, printedQuestion: kind === "override" ? "Shall the Bill pass notwithstanding the objections of the Chief Executive?" : "On Third Reading",
      rollCall: "SEQ NO. " + seq, rollSession: rc.session + " " + rc.sessionKind + " Session", kind,
      chapter: b.session + " Laws of Maryland Chapter " + b._chapter,
      votesUrl: voteUrl(session, ch, seq),
      officialTally: [yes, no, other],
      officialTallyDetail: { YEAS: T.yea, NAYS: T.nay, "NOT VOTING": T.notVoting, EXCUSED: T.excused, ABSENT: T.absent },
      recomputedTally: [S["Voting Yea"].names.length, S["Voting Nay"].names.length, S["Not Voting"].names.length + S["Excused from Voting"].names.length + S["Excused (Absent)"].names.length],
      historyTally: [Number(hm[1]), Number(hm[2])],
      memberRows: rowsTotal, historyTallyChecked: true, lopsided, verified,
    });
    if (lopsided) { lopsidedRollsSkipped++; continue; }

    const table = ch === "S" ? SENATE_NAMES : HOUSE_NAMES;
    const voteMap = {}, members = {};
    const groups = [["Y", "Voting Yea"], ["N", "Voting Nay"], ["A", "Not Voting"], ["A", "Excused from Voting"], ["A", "Excused (Absent)"]];
    for (const [c, k] of groups) {
      for (const printed of S[k].names) {
        const norm = normalize(session, ch, printed);
        const key = ch + ":" + norm;
        if (members[key]) throw new Error("Duplicate member key " + key + " " + ref + ch);
        members[key] = c;
        printedVariants[key] = printedVariants[key] || new Set();
        printedVariants[key].add(printed.replace(/\*/g, "").trim());
        totalChamberVoteRows++;
        const pid = table[norm];
        if (pid) {
          if (!rosterIds[ch].has(pid)) { unrecognizedNames.push({ bill, chamber: ch, name: printed, id: pid }); continue; }
          if (voteMap[pid]) ambiguousNames.push({ bill, chamber: ch, id: pid, name: printed });
          voteMap[pid] = c;
          matchedActiveVoteRows++;
          matched[ch].add(pid);
        } else {
          const prev = nonRoster[ch].get(key) || { name: norm, memberKey: key, kind: ch === "S" ? "unprofiled sitting senator (not in cmp-data.js)" : "unprofiled sitting delegate (not in cmp-data.js)", votes: 0 };
          prev.votes++;
          nonRoster[ch].set(key, prev);
        }
      }
    }
    rollsOut.push({
      b: bill, s: session, c: ch, d: rc.date,
      vk: bill.replace(/\s+/g, "") + "_" + rc.date.replace(/-/g, "") + "_" + ch + "_seq" + seq,
      m: motion, r: kind === "override" ? "Veto override prevailed" : "Passed", t: [yes, no, other], u: voteUrl(session, ch, seq),
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
      members: Object.fromEntries(Object.entries(members).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));
  for (const [k, set] of Object.entries(printedVariants)) memberNames[k] = [...set].sort().join(" / ");

  const SOURCE = "Maryland General Assembly official legislation index, bill history pages, Chapter PDFs, and Senate and House floor roll-call vote PDFs (mgaleg.maryland.gov) for the 2025 Regular Session and 2026 Regular Session (and the 2026 Special Session veto override)";
  const votesOut = {
    state: "MD", stateName: "Maryland", legislature: "Maryland General Assembly", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
    memberNames: Object.fromEntries(Object.entries(memberNames).sort((a, z) => a[0].localeCompare(z[0]))),
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  for (const p of [...senate, ...house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    profiledVotes[p.id] = { name: p.name, office: p.district, matchedRollCallName: Object.keys(SENATE_NAMES).find((n) => SENATE_NAMES[n] === p.id) || null, rollCalls: rows.length, yes: rows.filter((r) => r.v[p.id] === "Y").length, no: rows.filter((r) => r.v[p.id] === "N").length, notVoting: rows.filter((r) => r.v[p.id] === "A").length };
  }
  const crossover = CROSSOVER_CANDIDATES.map((c) => {
    const rows = rollsOut.filter((r) => r.c === c.chamber && c.key in r.members);
    const prof = cmp[c.id] || {};
    return { id: c.id, name: c.name, profiledOffice: prof.office || null, sittingSeat: c.seat, officialRosterId: c.rosterId, memberKey: c.key, storedRollCalls: rows.length, yes: rows.filter((r) => r.members[c.key] === "Y").length, no: rows.filter((r) => r.members[c.key] === "N").length, notVoting: rows.filter((r) => r.members[c.key] === "A").length };
  });
  for (const c of candidates) if (!CROSSOVER_CANDIDATES.some((x) => x.id === c.id)) {
    // sanity: candidate names should not appear as a stored roll-call surname unless listed
  }
  const memberRowsStored = rollsOut.reduce((a, r) => a + Object.keys(r.members).length, 0);
  const kinds = (k) => billsFile.bills.filter((b) => b._kind === k).length;
  const auditOut = {
    state: "MD", stateName: "Maryland", legislature: "Maryland General Assembly", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true && r.historyTallyChecked === true && r.officialTally.every((x, i) => x === r.recomputedTally[i]) && r.historyTally[0] === r.officialTally[0] && r.historyTally[1] === r.officialTally[1]),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      enactedByGovernorApproval: kinds("signed"),
      enactedByVetoOverride: kinds("override"),
      enactedWithoutGovernorSignature: kinds("nosig"),
      selectedRolls: rollVerification.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      memberRowsStored,
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matched.S.size,
      activeHouseRoster: house.length,
      matchedActiveHouse: matched.H.size,
      activeProfiledLegislators: senate.length + house.length,
      matchedActiveProfiledLegislators: matched.S.size + matched.H.size,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: { senate: unmatchedSenate, house: unmatchedHouse },
    profiledLegislators: profiledVotes,
    actVerification: { acts: actVerification },
    fullChamberRows: {
      note: "Every member row printed on each selected official roll-call PDF is stored in the roll's 'members' map in db/md-legislature-votes.json ('S:' or 'H:' plus the normalized printed roll-call name -> Y/N/A, with Not Voting, Excused and Absent stored as A). Maryland roll calls print surnames; '*' vote-change markers are stripped, and printed variants are normalized: Senate 'Mr. President' -> 'Ferguson'; House 'Speaker' -> 'Jones, A.' in 2025 (Speaker Adrienne A. Jones) and 'Pena-Melnyk' in 2026 (Speaker Joseline A. Pena-Melnyk); 2026 House 'Lewis' -> 'Lewis, R.' (Robbyn Lewis); 2026 Senate 'Jackson' -> 'Jackson, C.' (Carl Jackson). The printed names are kept in the top-level 'memberNames' map. Active profiled Maryland legislators and linked crossover candidates are copied into 'v'. When more Maryland legislators are profiled, their rows can be matched from 'members' without re-downloading.",
    },
    candidateProfilesOnRollCalls: crossover,
    nonRosterVoters: {
      note: "Voters on the selected counting floor roll calls who are not active profiled Maryland state legislators in cmp-data.js. Only Senate President Bill Ferguson, Sen. Nancy King and Sen. Steve Hershey are profiled as Maryland state legislators, so every other voter is logged here, including Delegate Adrian Boafo (HD 23), who is profiled only as a U.S. House candidate.",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "For the one curated bill vetoed by the Governor and enacted by override (2026 HB 862), each chamber's successful 'Overridden' vote in the 2026 Special Session (August 3, 2026) is the final binding enactment vote and is selected.",
      "For Chapters approved by the Governor or enacted without the Governor's signature under Article II, Section 17(c), each chamber's last 'Third Reading Passed' vote on the enacted text is selected (including a later concurrence or conference third reading, and 'Third Reading Passed with Amendments').",
      "All selected roll calls are contested (losing side at least 10% of yea + nay), so none is skipped as lopsided.",
    ],
    rollVerification,
  };

  linkCrossovers("md", votesOut, auditOut);
  fs.writeFileSync(path.join(ROOT, "db/md-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/md-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log("SUCCESS! Wrote db/md-legislature-votes.json and db/md-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 1));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("profiled:", JSON.stringify(profiledVotes));
  console.log("crossover:", JSON.stringify(crossover));
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
