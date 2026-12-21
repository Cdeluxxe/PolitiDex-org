#!/usr/bin/env node
// Build db/ky-legislature-votes.json and db/ky-legislature-audit.json from the
// official Kentucky General Assembly bill record pages with legislative history
// (https://apps.legislature.ky.gov/record/<yy>rs/<bill>.html), the official Acts
// chapter PDFs (https://apps.legislature.ky.gov/law/acts/<yy>RS/documents/<chapter>.pdf,
// listed in acts_table_by_bill.html), and the official bill vote history PDFs
// (https://apps.legislature.ky.gov/record/<yy>rs/<bill>/vote_history.pdf), already
// downloaded under /workspace/ky-state-work/ and converted with pdftotext -layout.
// Nothing is fetched live.
//
// Verification guarantees:
// - Every curated bill in db/vr-kentucky-bills.json is an enacted Act of the 2025
//   or 2026 Regular Session. The Acts chapter PDF header names the same chapter
//   and bill, and the bill record's last action cites the same Acts chapter.
//   A signed bill's chapter ends "Signed by Governor <date>." An overridden
//   bill's chapter ends "Veto Overridden <date>." and its history records
//   "Vetoed" and "veto overridden" in both chambers. A bill that became law
//   without signature has "Became law without Governor's signature <date>." in
//   its chapter and history.
// - For each curated bill, one final binding floor roll call per chamber is
//   selected from the vote history PDF: for overridden bills, each chamber's
//   successful veto override vote (in 2025 the House override roll call is
//   labeled "Final Passage" and is identified by the override date in the bill
//   history); otherwise each chamber's last passage vote on the enacted text.
//   The printed YEAS / NAYS / ABSTAINED or PASSES / NOT VOTING counts are
//   recomputed from the named member lists, and the yea-nay tally is checked
//   against the "passed X-Y" line in the bill history.
// - Every member row is stored in the roll's "members" map keyed by
//   "S:"/"H:" plus the printed roll-call name, normalizing printed variants
//   (2025 House "Lewis" and 2026 House "Lewis C"; "Frazier Gordon" and
//   "Gordon"), with printed names kept in "memberNames".
// - cmp-data.js carries the full sitting Kentucky General Assembly roster (38 Senate
//   + 100 House). Each profile is matched by its printed roll-call name (surnames,
//   with initials where a chamber has more than one member of that surname). The
//   2025 Senate SD 37 voter Yates left before 2026 and is not a sitting member.
// - Lopsided roll calls (losing side under 10% of yea + nay) would be verified
//   and logged but not written as counting rolls.
//
// Usage: node scripts/ky-legislature-votes-build.mjs [work dir]

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WORK = process.argv[2] || process.env.KY_WORK_DIR || "/workspace/ky-state-work";

const REC = "https://apps.legislature.ky.gov/record/";
const ACTS = "https://apps.legislature.ky.gov/law/acts/";
const LOPSIDED_BELOW = 0.1;
const SESSION_LABEL = "2025 Regular Session and 2026 Regular Session";
const MONTHS = ["", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// [session, bill, chamber, vote history PDF page index, RCS/RSN number, date, expected [yea, nay, other], kind]
const SELECTED = [
  ["2025", "HB 4", "S", 8, 3664, "2025-03-27", [32, 6, 0], "override"],
  ["2025", "HB 4", "H", 7, 330, "2025-03-27", [79, 19, 2], "override"],
  ["2025", "HB 2", "S", 4, 3599, "2025-03-27", [31, 6, 1], "override"],
  ["2025", "HB 2", "H", 3, 315, "2025-03-27", [80, 19, 1], "override"],
  ["2025", "HB 684", "S", 4, 3663, "2025-03-27", [30, 6, 2], "override"],
  ["2025", "HB 684", "H", 3, 321, "2025-03-27", [84, 15, 1], "override"],
  ["2025", "HB 398", "S", 8, 3604, "2025-03-27", [29, 9, 0], "override"],
  ["2025", "HB 398", "H", 7, 318, "2025-03-27", [78, 22, 0], "override"],
  ["2025", "HB 137", "S", 1, 3491, "2025-03-12", [31, 6, 1], "passage"],
  ["2025", "HB 137", "H", 0, 32, "2025-02-19", [73, 16, 11], "passage"],
  ["2025", "SB 84", "S", 3, 3587, "2025-03-27", [32, 6, 0], "override"],
  ["2025", "SB 84", "H", 4, 336, "2025-03-27", [74, 18, 8], "override"],
  ["2025", "SB 2", "S", 0, 3362, "2025-02-18", [31, 6, 1], "passage"],
  ["2025", "SB 2", "H", 2, 309, "2025-03-14", [73, 12, 15], "passage"],
  ["2025", "HB 520", "S", 1, 3569, "2025-03-14", [25, 12, 1], "passage"],
  ["2025", "HB 520", "H", 0, 135, "2025-03-04", [78, 21, 1], "passage"],
  ["2025", "HB 45", "S", 1, 3467, "2025-03-11", [29, 6, 3], "passage"],
  ["2025", "HB 45", "H", 2, 292, "2025-03-14", [77, 12, 11], "passage"],
  ["2025", "SB 183", "S", 2, 3589, "2025-03-27", [31, 7, 0], "override"],
  ["2025", "SB 183", "H", 3, 332, "2025-03-27", [72, 17, 11], "override"],
  ["2026", "HB 1", "S", 5, 3943, "2026-03-17", [31, 5, 2], "override"],
  ["2026", "HB 1", "H", 4, 255, "2026-03-16", [77, 14, 9], "override"],
  ["2026", "HB 139", "S", 4, 4165, "2026-04-14", [32, 6, 0], "override"],
  ["2026", "HB 139", "H", 3, 459, "2026-04-14", [80, 20, 0], "override"],
  ["2026", "HB 78", "S", 4, 4163, "2026-04-14", [31, 6, 1], "override"],
  ["2026", "HB 78", "H", 3, 457, "2026-04-14", [80, 19, 1], "override"],
  ["2026", "HB 312", "S", 3, 4167, "2026-04-14", [28, 9, 1], "override"],
  ["2026", "HB 312", "H", 2, 461, "2026-04-14", [81, 18, 1], "override"],
  ["2026", "SB 199", "S", 4, 4084, "2026-03-31", [24, 12, 2], "override"],
  ["2026", "SB 199", "H", 5, 409, "2026-04-01", [56, 32, 12], "override"],
  ["2026", "SB 183", "S", 3, 4038, "2026-03-31", [31, 6, 1], "override"],
  ["2026", "SB 183", "H", 4, 388, "2026-03-31", [76, 15, 9], "override"],
  ["2026", "SB 100", "S", 4, 4150, "2026-04-14", [32, 6, 0], "override"],
  ["2026", "SB 100", "H", 5, 480, "2026-04-14", [79, 18, 3], "override"],
  ["2026", "HB 398", "S", 1, 4026, "2026-03-26", [30, 6, 2], "passage"],
  ["2026", "HB 398", "H", 2, 373, "2026-03-31", [81, 14, 5], "passage"],
  ["2026", "SB 1", "S", 3, 4145, "2026-04-14", [31, 7, 0], "override"],
  ["2026", "SB 1", "H", 4, 475, "2026-04-14", [79, 20, 1], "override"],
  ["2026", "SB 8", "S", 2, 4142, "2026-04-01", [32, 5, 1], "passage"],
  ["2026", "SB 8", "H", 1, 450, "2026-04-01", [76, 11, 13], "passage"],
];

// Profiled Kentucky state legislators: chamber + printed Senate roll-call name -> profile id
const SENATE_NAMES = { "Howell": "howell_ky", "Carroll": "carroll_ky", "Richardson": "richardson_ky", "Mills": "mills_ky", "Meredith": "steve_meredith_ky", "Tichenor": "tichenor_ky", "Reed": "reed_ky", "Boswell": "boswell_ky", "Givens": "givens_ky", "Deneen": "deneen_ky", "Rawlings": "rawlings_ky", "Mays Bledsoe": "bledsoe_ky", "Thomas": "reggie_thomas_ky", "Higdon": "higdon_ky", "Girdler": "girdler_ky", "Wise": "max_wise", "Nunn": "nunn_ky", "Webb": "webb_ky", "ChambersArmstrong": "armstrong_ky", "Williams": "gex_williams_ky", "Storm": "storm_ky", "Douglas": "douglas_ky", "McDaniel": "mcdaniel_ky", "Funke Frommeyer": "frommeyer_ky", "Stivers": "robert_stivers", "Berg": "berg_ky", "West": "west_ky", "Elkins": "elkins_ky", "Madon": "madon_ky", "Smith": "brandon_smith_ky", "Wheeler": "wheeler_ky", "Wilson": "mike_wilson_ky", "Neal": "gerald_neal", "Carpenter": "carpenter_ky", "Herron": "herron_ky", "Raque Adams": "adams_ky", "Clemons": "clemons_ky", "Nemes": "mike_nemes_ky" };
// 2025 House roll calls print Chris Lewis (HD 29) as "Lewis"; 2026 roll calls print "Lewis C".
const HOUSE_NAMES = { "Rudy": "rudy_ky", "Holloway": "holloway_ky", "Bridges": "bridges_ky", "Williams": "wade_williams_ky", "Imes": "imes_ky", "Freeland": "freeland_ky", "Miles": "miles_ky", "Thomas": "walker_thomas_ky", "Dossett": "dossett_ky", "Calloway": "calloway_ky", "Payne": "payne_ky", "Gooch": "gooch_ky", "Johnson": "johnson_ky", "Lewis S": "scott_lewis_ky", "Raymer": "raymer_ky", "Petrie": "petrie_ky", "Duvall": "duvall_ky", "Heavrin": "heavrin_ky", "Meredith": "michael_meredith_ky", "Jackson": "jackson_ky", "Neighbors": "neighbors_ky", "McPherson": "mcpherson_ky", "Riley": "riley_ky", "Bivens": "bivens_ky", "Bratcher S.": "bratcher_ky", "Griffee": "griffee_ky", "Tate": "tate_ky", "Bauman": "bauman_ky", "Lewis C": "chris_lewis_ky", "Grossberg": "grossberg_ky", "Witten": "witten_ky", "Bojanowski": "bojanowski_ky", "Nemes": "jason_nemes_ky", "Stalker": "stalker_ky", "Willner": "willner_ky", "Hodgson": "hodgson_ky", "Callaway": "callaway_ky", "Roarx": "roarx_ky", "Lockett": "lockett_ky", "Kulkarni": "kulkarni_ky", "Marzian": "marzian_ky", "Watkins": "watkins_ky", "Stevenson P": "stevenson_ky", "Chester-Burton": "chesterburton_ky", "Moore": "moore_ky", "Gentry": "gentry_ky", "Rabourn": "rabourn_ky", "Fleming": "fleming_ky", "Huff T": "huff_ky", "Massaroni": "massaroni_ky", "Pollock": "pollock_ky", "Upchurch": "upchurch_ky", "Tipton": "tipton_ky", "Elliott": "elliott_ky", "King": "king_ky", "Fister": "fister_ky", "Hancock": "hancock_ky", "Decker": "decker_ky", "Osborne": "osborne_ky", "Proctor": "proctor_ky", "Maddox": "maddox_ky", "Hampton": "hampton_ky", "Banta": "banta_ky", "Moser": "moser_ky", "Dietz": "dietz_ky", "Roberts": "roberts_ky", "Lehman": "lehman_ky", "Clines": "clines_ky", "Doan": "doan_ky", "Lawrence": "william_lawrence_ky", "Bray": "bray_ky", "Koch": "koch_ky", "Dotson": "dotson_ky", "Hale": "hale_ky", "Burke": "burke_ky", "Donworth": "donworth_ky", "Brown": "brown_ky", "Hart": "hart_ky", "Aull": "aull_ky", "Meade": "meade_ky", "Gordon": "gordon_ky", "Wilson": "nick_wilson_ky", "Branscum": "branscum_ky", "Fugate": "fugate_ky", "Baker": "baker_ky", "Smith": "tom_smith_ky", "Bowling": "bowling_ky", "Grossl": "grossl_ky", "Truett": "truett_ky", "Lewis D": "derek_lewis_ky", "Wesley": "wesley_ky", "Blanton": "blanton_ky", "Camuel": "camuel_ky", "Whitaker": "whitaker_ky", "Tackett Laferty": "laferty_ky", "Flannery": "flannery_ky", "McCool": "mccool_ky", "Thompson": "thompson_ky", "White": "white_ky", "Sharp": "sharp_ky", "Lewis": "chris_lewis_ky" };
const ALIAS = { H: { Lewis: "Lewis C", "Frazier Gordon": "Gordon" }, S: {} };

const pad = (n) => String(n).padStart(2, "0");
const code = (bill) => bill.replace(" ", "").toLowerCase();
const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);
const isoShort = (d) => { const [m, dd, y] = d.split("/"); return "20" + y + "-" + pad(m) + "-" + pad(dd); };
const isoUs = (d) => { const [m, dd, y] = d.split("/"); return y + "-" + pad(m) + "-" + pad(dd); };
const longDate = (iso) => { const [y, m, d] = iso.split("-"); return MONTHS[Number(m)] + " " + Number(d) + ", " + y; };
const billUrl = (session, bill) => REC + session.slice(2) + "rs/" + code(bill) + ".html";
const voteUrl = (session, bill) => REC + session.slice(2) + "rs/" + code(bill) + "/vote_history.pdf";
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const clean = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function billRecord(session, bill) {
  const html = fs.readFileSync(path.join(WORK, "bills", session.slice(2) + "_" + code(bill) + ".html"), "latin1");
  const text = clean(html.replace(/<script[\s\S]*?<\/script>/g, ""));
  const m = text.match(/Last Action (.*?) Title (.*?) Bill Documents/);
  const i = html.indexOf('id="actions"');
  let seg = html.slice(i);
  seg = seg.slice(0, seg.indexOf("</table>"));
  const acts = [];
  for (const row of seg.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const d = row[1].match(/<th>([\s\S]*?)<\/th>/);
    if (!d) continue;
    for (const li of row[1].matchAll(/<li>([\s\S]*?)<\/li>/g)) acts.push([clean(d[1]), clean(li[1])]);
  }
  return { lastAction: m ? m[1] : null, title: m ? m[2] : null, acts, vetoPdf: /vote_history|veto\.pdf/.test(html) && /\/veto\.pdf/.test(html) };
}

function actsChapter(session, chapter) {
  const t = fs.readFileSync(path.join(WORK, "actst", session.slice(2) + "_" + String(chapter).padStart(4, "0") + ".txt"), "utf8");
  const ch = t.match(/CHAPTER (\d+)/);
  const b = t.match(/\(\s*([HS]B \d+)\s*\)/);
  const note = t.split("\n").map((l) => l.trim()).filter((l) => /^(Signed by Governor|Veto Overridden|Became law without Governor's signature|Vetoed in)/.test(l));
  return { chapter: ch ? Number(ch[1]) : null, bill: b ? b[1] : null, notes: note, url: ACTS + session.slice(2) + "RS/documents/" + String(chapter).padStart(4, "0") + ".pdf" };
}

function votePages(session, bill) {
  return fs.readFileSync(path.join(WORK, "vht", session.slice(2) + "_" + code(bill) + ".txt"), "utf8").split("\f");
}

function parseVotePage(p) {
  const L = p.split("\n");
  const head = L.slice(0, 4).join("\n");
  const chamber = /SENATE/.test(head) ? "S" : /House of Representatives/.test(head) ? "H" : null;
  const num = p.match(/R(?:CS|SN)#\s*(\d+)/);
  const billLine = L.find((l) => /^\s*[HS]B \d+/.test(l)) || "";
  const bill = (billLine.match(/^\s*([HS]B \d+)/) || [])[1] || null;
  let date = null, motion = null;
  for (let i = 0; i < Math.min(L.length, 12); i++) {
    const mm = L[i].match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\s*$/);
    if (mm) { date = isoUs(mm[1]); motion = (L[i + 1] || "").replace(/\s+\d+:\d+:\d+\s*[AP]M\s*$/, "").replace(/\s+/g, " ").trim(); break; }
  }
  const sections = {};
  let cur = null;
  for (const l of L) {
    const m = l.match(/^\s*(YEAS|NAYS|ABSTAINED|PASSES|NOT VOTING)\s*:\s*(\d+)\s*$/);
    if (m) { cur = m[1]; sections[cur] = { n: Number(m[2]), names: [] }; continue; }
    if (!cur || !l.trim()) continue;
    sections[cur].names.push(...l.trim().split(/\s{2,}/).map((x) => x.trim()).filter(Boolean));
  }
  return { chamber, num: num ? Number(num[1]) : null, bill, date, motion, sections, session: (/(\d{4}) Regular Session/.exec(head) || [])[1] || null };
}

function loadActiveKyRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [], house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Kentucky" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    if (/^(Kentucky State Senator|State Senate President)$/i.test(off)) senate.push({ id, chamber: "S", name: v.name, district: String(v.district || off) });
    else if (/^(Kentucky State Representative|State House Speaker)$/i.test(off)) house.push({ id, chamber: "H", name: v.name, district: String(v.district || off) });
  }
  return { senate, house };
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-kentucky-bills.json"), "utf8"));
  const { senate, house } = loadActiveKyRoster();
  if (senate.length !== 38 || house.length !== 100) throw new Error("Roster " + senate.length + " S / " + house.length + " H: " + JSON.stringify([...senate, ...house]));
  const rosterIds = { S: new Map(senate.map((p) => [p.id, p])), H: new Map(house.map((p) => [p.id, p])) };
  for (const id of Object.values(SENATE_NAMES)) if (!rosterIds.S.has(id)) throw new Error("Senate profile not on active roster: " + id);

  const billsMeta = {}, actVerification = [];
  for (const b of billsFile.bills) {
    const ref = b.session + "/" + b.bill;
    if (b.sourceUrl !== billUrl(b.session, b.bill)) throw new Error("sourceUrl " + ref);
    if (String(b.year) !== b.session) throw new Error("Session/year mismatch " + ref);
    const rec = billRecord(b.session, b.bill);
    if (rec.title !== b.officialTitle) throw new Error("officialTitle " + ref + " " + rec.title);
    const chm = (rec.lastAction || "").match(/Acts Ch\. (\d+)\)/);
    if (!chm) throw new Error("No Acts chapter in last action " + ref);
    const chapter = Number(chm[1]);
    const act = actsChapter(b.session, chapter);
    if (act.chapter !== chapter || act.bill !== b.bill) throw new Error("Acts header mismatch " + ref + " " + JSON.stringify(act));
    if (act.notes.length !== 1) throw new Error("Acts enactment note " + ref + " " + JSON.stringify(act.notes));
    const note = act.notes[0];
    const hist = rec.acts;
    const vetoed = hist.filter((a) => a[1] === "Vetoed");
    const overrides = hist.filter((a) => a[1] === "veto overridden");
    let kind, outcome, enactment;
    let mm;
    if ((mm = note.match(/^Veto Overridden ([A-Z][a-z]+ \d{1,2}, \d{4})\.$/))) {
      kind = "override";
      if (vetoed.length !== 1 || overrides.length !== 2) throw new Error("History override missing " + ref);
      if (!rec.vetoPdf) throw new Error("Veto message missing " + ref);
      if (isoShort(overrides[overrides.length - 1][0]) > isoShort(overrides[0][0]) && false) {}
      const lastOv = overrides.map((a) => isoShort(a[0])).sort().pop();
      if (longDate(lastOv) !== mm[1]) throw new Error("Override date mismatch " + ref + " " + lastOv + " " + mm[1]);
      enactment = "Governor's veto overridden";
      outcome = "Enacted (Governor's veto overridden by the General Assembly " + mm[1] + "; " + b.year + " Acts Chapter " + chapter + ")";
    } else if ((mm = note.match(/^Became law without Governor's signature ([A-Z][a-z]+ \d{1,2}, \d{4})\.$/))) {
      kind = "nosig";
      if (!hist.some((a) => a[1].startsWith("became law without Governor's Signature (Acts Ch. " + chapter))) throw new Error("History no-signature missing " + ref);
      if (vetoed.length) throw new Error("Unexpected veto " + ref);
      enactment = "Became law without Governor's signature";
      outcome = "Enacted (became law without Governor's signature " + mm[1] + "; " + b.year + " Acts Chapter " + chapter + ")";
    } else if ((mm = note.match(/^Signed by Governor ([A-Z][a-z]+ \d{1,2}, \d{4})\.$/))) {
      kind = "signed";
      if (!hist.some((a) => a[1] === "signed by Governor (Acts Ch. " + chapter + ")")) throw new Error("History signature missing " + ref);
      enactment = "Signed by Governor";
      outcome = "Enacted (signed by Governor " + mm[1] + "; " + b.year + " Acts Chapter " + chapter + ")";
    } else throw new Error("Unknown enactment note " + ref + " " + note);
    if (b.outcome !== outcome) throw new Error("outcome " + ref + " " + b.outcome + " vs " + outcome);
    b._kind = kind;
    b._chapter = chapter;
    b._overrideDates = overrides.map((a) => isoShort(a[0]));
    actVerification.push({
      bill: b.bill, session: b.session, actsChapter: b.year + " Acts Chapter " + chapter, actsChapterUrl: act.url, actsHeaderChecked: true,
      actsEnactmentNote: note, enactment,
      vetoedByGovernor: vetoed.length ? isoShort(vetoed[0][0]) : null,
      overrideDatesInHistory: overrides.map((a) => isoShort(a[0])),
      governorVetoMessageUrl: rec.vetoPdf ? REC + b.session.slice(2) + "rs/" + code(b.bill) + "/veto.pdf" : null,
      lastAction: rec.lastAction, billRecordUrl: b.sourceUrl,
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

  for (const [session, bill, ch, page, num, date, expected, kind] of SELECTED) {
    const ref = session + "/" + bill;
    const b = billByRef.get(ref);
    if (!b) throw new Error("Selected bill not curated: " + ref);
    if (seenSel.has(ref + ch)) throw new Error("Duplicate selection " + ref + ch);
    seenSel.add(ref + ch);
    if ((b._kind === "override") !== (kind === "override")) throw new Error("Kind mismatch " + ref + ch);
    const pages = votePages(session, bill);
    const rc = parseVotePage(pages[page] || "");
    if (rc.chamber !== ch) throw new Error("Chamber mismatch " + ref + ch);
    if (rc.session !== session) throw new Error("Session mismatch " + ref + ch);
    if (rc.bill !== bill) throw new Error("Roll bill mismatch " + ref + ch + " " + rc.bill);
    if (rc.num !== num || rc.date !== date) throw new Error("Roll number/date mismatch " + ref + ch + " " + rc.num + " " + rc.date);
    const mo = rc.motion;
    if (kind === "override") {
      if (!b._overrideDates.includes(date)) throw new Error("Override roll not on override date " + ref + ch);
      if (ch === "S" && !/^override veto final passage/i.test(mo)) throw new Error("Senate motion not override " + ref + ch + " " + mo);
      if (ch === "H" && !(mo === "Veto Override" || mo === "Final Passage")) throw new Error("House motion not override " + ref + ch + " " + mo);
    } else {
      if (ch === "H" && !(mo === "Pass" || mo === "Final Passage")) throw new Error("House motion not passage " + ref + ch + " " + mo);
      if (ch === "S" && !/^(pass|final pass|consent passage)/i.test(mo)) throw new Error("Senate motion not passage " + ref + ch + " " + mo);
      // must be the chamber's last passage roll call in the PDF
      pages.forEach((p, pi) => {
        if (!p.trim() || pi === page) return;
        const o = parseVotePage(p);
        if (o.chamber !== ch) return;
        const passage = ch === "H" ? (o.motion === "Pass" || o.motion === "Final Passage") : /^(pass|final pass|consent passage)/i.test(o.motion);
        if (passage && (o.date > date || (o.date === date && pi > page))) throw new Error("Later passage roll exists " + ref + ch + " page " + pi);
      });
    }
    const S = rc.sections;
    for (const k of Object.keys(S)) if (S[k].names.length !== S[k].n) throw new Error("Section count mismatch " + ref + ch + " " + k);
    const yes = S.YEAS ? S.YEAS.n : 0, no = S.NAYS ? S.NAYS.n : 0;
    const other = ["ABSTAINED", "PASSES", "NOT VOTING"].reduce((a, k) => a + (S[k] ? S[k].n : 0), 0);
    if (yes !== expected[0] || no !== expected[1] || other !== expected[2]) throw new Error("Expected tally differs " + ref + ch);
    const rowsTotal = Object.values(S).reduce((a, s) => a + s.names.length, 0);
    const seats = ch === "S" ? 38 : 100;
    const verified = rowsTotal === seats;
    if (!verified) throw new Error("Member rows " + rowsTotal + " != seats " + seats + " " + ref + ch);
    // history tally check
    const rec = billRecord(session, bill);
    const histTally = rec.acts.some((a) => new RegExp("passed " + yes + "-" + no + "(\\b|-)", "").test(a[1]));
    if (!histTally) throw new Error("History tally not found " + ref + ch + " " + yes + "-" + no);
    if (kind === "override") {
      // Kentucky override needs a majority of members elected: 20 senators, 51 representatives.
      if (yes < (ch === "S" ? 20 : 51)) throw new Error("Override below majority " + ref + ch);
    }
    const lopsided = isLopsided(yes, no);
    const chamberName = ch === "S" ? "Senate" : "House";
    const motion = chamberName + " roll call #" + num + " (" + (kind === "override" ? "Veto override" : mo) + ")";
    rollVerification.push({
      bill, session, chamber: ch, date, motion, printedMotion: mo, rollCall: (ch === "S" ? "RSN " : "RCS ") + num, voteHistoryPage: page + 1, kind,
      actsChapter: b.year + " Acts Chapter " + b._chapter,
      votesUrl: voteUrl(session, bill),
      officialTally: [yes, no, other],
      officialTallyDetail: Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v.n])),
      recomputedTally: [S.YEAS ? S.YEAS.names.length : 0, S.NAYS ? S.NAYS.names.length : 0, ["ABSTAINED", "PASSES", "NOT VOTING"].reduce((a, k) => a + (S[k] ? S[k].names.length : 0), 0)],
      memberRows: rowsTotal, historyTallyChecked: histTally, lopsided, verified,
    });
    if (lopsided) { lopsidedRollsSkipped++; continue; }

    const table = ch === "S" ? SENATE_NAMES : HOUSE_NAMES;
    const voteMap = {}, members = {};
    const groups = [["Y", "YEAS"], ["N", "NAYS"], ["A", "ABSTAINED"], ["A", "PASSES"], ["A", "NOT VOTING"]];
    for (const [c, k] of groups) {
      for (const printed of (S[k] ? S[k].names : [])) {
        const key = ch + ":" + (ALIAS[ch][printed] || printed);
        if (members[key]) throw new Error("Duplicate member key " + key + " " + ref + ch);
        members[key] = c;
        printedVariants[key] = printedVariants[key] || new Set();
        printedVariants[key].add(printed);
        totalChamberVoteRows++;
        const pid = table[printed];
        if (pid) {
          if (!rosterIds[ch].has(pid)) { unrecognizedNames.push({ bill, chamber: ch, name: printed, id: pid }); continue; }
          if (voteMap[pid]) ambiguousNames.push({ bill, chamber: ch, id: pid, name: printed });
          voteMap[pid] = c;
          matchedActiveVoteRows++;
          matched[ch].add(pid);
          continue;
        }
        const prev = nonRoster[ch].get(key) || { name: printed, memberKey: key, kind: ch === "S" ? "unprofiled sitting senator (not in cmp-data.js)" : "unprofiled sitting representative (not in cmp-data.js)", votes: 0 };
        prev.votes++;
        nonRoster[ch].set(key, prev);
      }
    }
    rollsOut.push({
      b: bill, s: session, c: ch, d: date,
      vk: bill.replace(/\s+/g, "") + "_" + date.replace(/-/g, "") + "_" + ch + "_" + (ch === "S" ? "rsn" : "rcs") + num,
      m: motion, r: kind === "override" ? "Veto override prevailed" : "Passed", t: [yes, no, other], u: voteUrl(session, bill),
      v: Object.fromEntries(Object.entries(voteMap).sort((a, z) => a[0].localeCompare(z[0]))),
      members: Object.fromEntries(Object.entries(members).sort((a, z) => a[0].localeCompare(z[0]))),
    });
  }
  if (seenSel.size !== billsFile.bills.length * 2) throw new Error("Expected 2 roll calls per curated bill");
  if (unrecognizedNames.length || ambiguousNames.length) throw new Error("Name matching problems: " + JSON.stringify({ unrecognizedNames, ambiguousNames }));
  for (const [k, set] of Object.entries(printedVariants)) memberNames[k] = [...set].sort().join(" / ");

  const SOURCE = "Kentucky General Assembly official bill record pages with legislative history, Acts chapter PDFs, and bill vote history PDFs (apps.legislature.ky.gov) for the 2025 Regular Session and 2026 Regular Session";
  const votesOut = {
    state: "KY", stateName: "Kentucky", legislature: "Kentucky General Assembly", session: SESSION_LABEL, source: SOURCE,
    bills: billsMeta, rolls: rollsOut,
    memberNames: Object.fromEntries(Object.entries(memberNames).sort((a, z) => a[0].localeCompare(z[0]))),
  };

  const listNon = (mp) => [...mp.values()].sort((a, b) => a.name.localeCompare(b.name));
  const unmatchedSenate = senate.filter((s) => !matched.S.has(s.id)).map((s) => s.id);
  const unmatchedHouse = house.filter((h) => !matched.H.has(h.id)).map((h) => h.id);
  const profiledVotes = {};
  for (const p of [...senate, ...house]) {
    const rows = rollsOut.filter((r) => Object.prototype.hasOwnProperty.call(r.v, p.id));
    profiledVotes[p.id] = { name: p.name, office: p.district, matchedRollCallName: Object.keys(p.chamber === "S" ? SENATE_NAMES : HOUSE_NAMES).filter((n) => (p.chamber === "S" ? SENATE_NAMES : HOUSE_NAMES)[n] === p.id).join(" / ") || null, rollCalls: rows.length, yes: rows.filter((r) => r.v[p.id] === "Y").length, no: rows.filter((r) => r.v[p.id] === "N").length, notVoting: rows.filter((r) => r.v[p.id] === "A").length };
  }
  const memberRowsStored = rollsOut.reduce((a, r) => a + Object.keys(r.members).length, 0);
  const kinds = (k) => billsFile.bills.filter((b) => b._kind === k).length;
  const auditOut = {
    state: "KY", stateName: "Kentucky", legislature: "Kentucky General Assembly", session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true && r.historyTallyChecked === true && r.officialTally.every((x, i) => x === r.recomputedTally[i])),
    unrecognizedNames, ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      enactedByGovernorSignature: kinds("signed"),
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
      note: "Every member row printed on each selected official vote history PDF page is stored in the roll's 'members' map in db/ky-legislature-votes.json ('S:' or 'H:' plus the printed roll-call name -> Y/N/A). Kentucky roll calls print surnames; printed variants of the same House member across sessions (2025 'Lewis' and 2026 'Lewis C'; 'Frazier Gordon' and 'Gordon') are normalized to one key, and the printed names are kept in the top-level 'memberNames' map. Only active profiled Kentucky legislators are copied into 'v'. When more Kentucky legislators are profiled, their rows can be matched from 'members' without re-downloading.",
    },
    candidateProfilesOnRollCalls: [],
    nonRosterVoters: {
      note: "Voters on the selected counting floor roll calls who are not active profiled Kentucky legislators in cmp-data.js. Every sitting Kentucky state legislator is profiled, so the only voter logged here is former SD 37 Senator Yates (2025 rolls only).",
      senate: listNon(nonRoster.S),
      house: listNon(nonRoster.H),
    },
    rollSelectionNotes: [
      "For bills the Governor vetoed and the General Assembly enacted by override, each chamber's successful veto override roll call is the final binding enactment vote and is selected. In 2026 the House override roll calls are labeled 'Veto Override'; in 2025 the House override roll calls are labeled 'Final Passage' and are identified by the 'veto overridden' date in the bill history. Senate override roll calls are labeled 'Override Veto Final Passage'.",
      "For bills signed by the Governor or enacted without the Governor's signature, each chamber's last passage vote on the enacted text is selected (House 'Pass' or 'Final Passage'; Senate 'PASS', 'FINAL PASSAGE' or 'FINAL PASS').",
      "Kentucky override votes need a majority of the members elected to each chamber (20 senators, 51 representatives); every selected override roll call meets that threshold.",
      "All selected roll calls are contested (losing side at least 10% of yea + nay), so none is skipped as lopsided.",
    ],
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/ky-legislature-votes.json"), JSON.stringify(votesOut, null, 1) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/ky-legislature-audit.json"), JSON.stringify(auditOut, null, 1) + "\n");
  console.log("SUCCESS! Wrote db/ky-legislature-votes.json and db/ky-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 1));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("profiled:", JSON.stringify(profiledVotes));
}

try { main(); } catch (err) { console.error(err); process.exit(1); }
