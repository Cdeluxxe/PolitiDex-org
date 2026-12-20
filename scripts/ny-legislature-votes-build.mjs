#!/usr/bin/env node
// Deterministic builder for State 27: New York State Legislature voting record.
//
// Official sources (cached under NY_OFFICIAL_DIR, default /workspace/ny-state-record-work):
//  - Assembly floor votes: live NY Assembly bill pages
//    https://nyassembly.gov/leg/?bn=<BILL>&term=2025&Floor&nbspVotes=Y   (asm/<BILL>.html)
//  - Senate floor votes: official NY Senate bill pages (nysenate.gov/legislation/bills/2025/<BILL>),
//    read from archived official copies on the Wayback Machine because nysenate.gov
//    serves a Cloudflare challenge to automated fetches (wb/*.html, sen_index.json).
//  - Enactment: SIGNED CHAP. actions on the Assembly bill pages.
// Cross-check: Open States NY 2025-2026 roll calls (os/sub_votes.json) compared member by member.
//
// Writes db/ny-legislature-votes.json + db/ny-legislature-audit.json.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIR = process.env.NY_OFFICIAL_DIR || "/workspace/ny-state-record-work";
const SESSION = "2025-2026";

const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-new-york-bills.json"), "utf8"));
const senIndex = JSON.parse(fs.readFileSync(path.join(DIR, "sen_index.json"), "utf8"));
const senSources = JSON.parse(fs.readFileSync(path.join(DIR, "sen_sources.json"), "utf8"));
const osVotes = JSON.parse(fs.readFileSync(path.join(DIR, "os/sub_votes.json"), "utf8"));
const osEnacted = JSON.parse(fs.readFileSync(path.join(DIR, "os/enacted.json"), "utf8"));
const osByBill = new Map(osEnacted.map((r) => [r.bill, r]));

// ── roster ──
const cmpSrc = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
const ctx = {};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.runInNewContext(cmpSrc, ctx);
const cmp = ctx.CMP || Object.values(ctx).find((v) => v && typeof v === "object" && v.stewart_cousins);
if (!cmp) throw new Error("Failed to load CMP from cmp-data.js");
const senateRoster = [];
const assemblyRoster = [];
for (const [id, v] of Object.entries(cmp)) {
  if (!v || typeof v !== "object") continue;
  if (!String(v.state || "").includes("New York")) continue;
  const office = String(v.office || "");
  if (/Candidate|Former/i.test(office)) continue;
  if (/^New York State Senator$|^State Senate Majority Leader$/i.test(office)) senateRoster.push({ id, name: v.name, office, district: v.district || "" });
  else if (/^New York State Assembly Member$|^State Assembly Speaker$/i.test(office)) assemblyRoster.push({ id, name: v.name, office, district: v.district || "" });
}

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^mr\.\s+/, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z\s-]/g, " ")
    .replace(/\s+(jr|sr|ii|iii|iv)\b/g, "")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Senate: official nysenate.gov senator profile slug -> roster id (slug disambiguates the two "Ryan" senators).
const senateBySlugLast = new Map();
for (const m of senateRoster) {
  const toks = norm(m.name).split(" ");
  const last = toks[toks.length - 1];
  const list = senateBySlugLast.get(last) || [];
  list.push(m);
  senateBySlugLast.set(last, list);
}
const SENATE_SLUG_ALIASES = {
  "robert-g-ortt": "ortt_ny",
  "rob-rolison": "rolison_ny",
  "christopher-j-ryan": "ryan_ny",
  "daniel-g-stec": "stec_ny",
  "jacob-ashby": "ashby_ny",
  "bill-weber": "weber_ny",
  "steven-d-rhoads": "rhoads_ny",
};
const rosterIds = new Set([...senateRoster, ...assemblyRoster].map((m) => m.id));
function matchSenator(slug) {
  if (SENATE_SLUG_ALIASES[slug]) return rosterIds.has(SENATE_SLUG_ALIASES[slug]) ? SENATE_SLUG_ALIASES[slug] : null;
  const parts = slug.split("-");
  let last = parts[parts.length - 1];
  if (last === "jr" || last === "sr") last = parts[parts.length - 2];
  // hyphenated surnames: try last token, then last two tokens joined
  for (const cand of [last, parts.slice(-2).join(" "), parts.slice(-3).join(" ")]) {
    const list = senateBySlugLast.get(cand) || [];
    if (list.length === 1) return list[0].id;
    if (list.length > 1) {
      const first = parts[0];
      const f = list.filter((m) => norm(m.name).split(" ")[0] === first);
      if (f.length === 1) return f[0].id;
    }
  }
  return null;
}

// Assembly: official vote-list short names -> roster id.
const ASM_ALIASES = {
  "Mr. Speaker": "carl_heastie",
  "Brown EA": "ari_brown_ny", // Eric "Ari" Brown
  "Brown K": "keith_brown_ny",
  "Carroll P": "patrick_carroll_ny",
  "Carroll RC": "robert_carroll_ny",
  "Bichotte Hermel": "hermelyn_ny",
  "Chandler-Waterm": "chandler_waterman_ny",
};
function matchAssembly(name) {
  if (ASM_ALIASES[name]) return rosterIds.has(ASM_ALIASES[name]) ? ASM_ALIASES[name] : null;
  const n = norm(name);
  const hits = assemblyRoster.filter((m) => {
    const rn = norm(m.name);
    return rn === n || rn.endsWith(" " + n) || rn.split(" ").slice(-1)[0] === n;
  });
  return hits.length === 1 ? hits[0].id : null;
}

const decode = (s) =>
  String(s)
    .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;?/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/\u2021/g, "")
    .trim();

// ── Assembly page parser ──
function parseAssembly(bill) {
  const s = fs.readFileSync(path.join(DIR, "asm", bill + ".html"), "utf8");
  const rolls = [];
  for (const blk of s.split("<div class='floor-vote-container'>").slice(1)) {
    const caps = [...blk.matchAll(/DATE:<\/span><span[^>]*>([^<]*)<\/span><span[^>]*>(.*?)<\/span>.*?YEA\/NAY:\s*(\d+)\/(\d+)/gs)];
    caps.forEach((c, i) => {
      const seg = blk.slice(c.index + c[0].length, i + 1 < caps.length ? caps[i + 1].index : blk.length);
      const votes = [...seg.matchAll(/class='vote' >(.*?)<\/div><div class='name'>(.*?)<\/div>/g)].map((m) => [decode(m[1]), decode(m[2])]);
      const [mm, dd, yy] = c[1].trim().split("/");
      rolls.push({ date: `${yy}-${mm}-${dd}`, label: decode(c[2].replace(/<[^>]+>/g, "")).replace(/\s+/g, " "), tally: [Number(c[3]), Number(c[4])], votes });
    });
  }
  const text = decode(s.replace(/<[^>]+>/g, "\n")).split("\n").map((l) => l.trim()).filter(Boolean);
  const signed = [];
  text.forEach((l, i) => {
    const m = l.match(/^signed chap\.(\d+)$/i);
    if (m) {
      const [mm, dd, yy] = text[i - 1].split("/");
      signed.push({ date: `${yy}-${mm}-${dd}`, chapter: Number(m[1]) });
    }
  });
  return { rolls, signed };
}

// ── Senate page parser ──
const MON = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
function parseSenate(bill) {
  const rel = senIndex[bill];
  if (!rel) throw new Error("No archived Senate page for " + bill);
  const s = fs.readFileSync(path.join(DIR, rel), "utf8");
  const heads = [...s.matchAll(/c-vote-detail--date">(.*?)<\/h3>/gs)].map((m) => ({ i: m.index, h: m[1].replace(/\s+/g, " ").trim() }));
  const rolls = [];
  heads.forEach((hd, k) => {
    if (!hd.h.startsWith("Floor Vote")) return;
    const seg = s.slice(hd.i, k + 1 < heads.length ? heads[k + 1].i : s.length);
    const dm = hd.h.match(/([A-Z][a-z]{2})[a-z]*\.? (\d+), (\d{4})/);
    const groups = {};
    for (const gm of seg.matchAll(/c-detail--section-title">\s*(.*?)\s*<\/div>\s*<ul class="c-votes--items">(.*?)<\/ul>/gs)) {
      const lm = gm[1].replace(/\s+/g, " ").trim().match(/^(.*?)\s*\((\d+)\)$/);
      const members = [...gm[2].matchAll(/href="https:\/\/www\.nysenate\.gov\/senators\/([^"/]+)[^"]*"[^>]*>([^<]*)</g)].map((m) => [m[1], decode(m[2])]);
      groups[lm[1].trim().toLowerCase()] = { count: Number(lm[2]), members };
    }
    rolls.push({ date: `${dm[3]}-${MON[dm[1]]}-${String(dm[2]).padStart(2, "0")}`, groups });
  });
  return rolls;
}

const isLopsided = (y, n) => y + n <= 0 || Math.min(y, n) / (y + n) < 0.1;

const billsMeta = {};
const rolls = [];
const matchedSenate = new Set();
const matchedAssembly = new Set();
const nonRosterSenate = new Set();
const nonRosterAssembly = new Set();
const unrecognized = new Set();
let totalRows = 0;
let matchedRows = 0;
let allTalliesVerified = true;
const verification = [];

const osRowsFor = (voteId) => (osVotes.rows[voteId] || []).map(([n, o]) => [n, o]);

for (const b of billsFile.bills) {
  const bill = b.bill;
  const os = osByBill.get(bill);
  if (!os) throw new Error("No Open States record for " + bill);
  const asmPage = parseAssembly(bill);
  const signed = asmPage.signed.find((x) => b.outcome.includes(`Chapter ${x.chapter} of ${x.date.slice(0, 4)}`));
  if (!signed) throw new Error("Enactment not confirmed on Assembly page for " + bill);

  // Assembly: passage roll on the Open States passage date (last 'Assembly Vote' that day)
  const ad = os.H.d.slice(0, 10);
  const asmRolls = asmPage.rolls.filter((r) => r.label.startsWith("Assembly Vote") && r.date === ad);
  if (!asmRolls.length) throw new Error("No Assembly passage roll on " + ad + " for " + bill);
  const ar = asmRolls[asmRolls.length - 1];

  // Senate: floor roll on the Open States passage date (last floor vote that day)
  const sd = os.S.d.slice(0, 10);
  const senRolls = parseSenate(bill).filter((r) => r.date === sd);
  if (!senRolls.length) throw new Error("No Senate floor roll on " + sd + " for " + bill);
  const sr = senRolls[senRolls.length - 1];

  billsMeta[SESSION + "|" + bill] = { title: b.title, officialTitle: os.title || null, session: SESSION, billNum: bill, outcome: b.outcome, sourceUrl: b.sourceUrl };

  // ── Assembly roll ──
  {
    const v = {};
    let y = 0, n = 0, o = 0;
    const officialByName = {};
    for (const [code, name] of ar.votes) {
      totalRows++;
      const c = code === "Yes" ? "Y" : code === "No" ? "N" : "A";
      if (c === "Y") y++; else if (c === "N") n++; else o++;
      officialByName[name === "Mr. Speaker" ? "Heastie" : name] = c === "Y" ? "yes" : c === "N" ? "no" : "excused";
      const id = matchAssembly(name);
      if (id) {
        v[id] = c;
        if (c !== "A") matchedRows++;
        matchedAssembly.add(id);
      } else nonRosterAssembly.add(name);
    }
    const tallyOk = y === ar.tally[0] && n === ar.tally[1];
    const osRows = osRowsFor(os.H.id);
    const osMap = Object.fromEntries(osRows);
    const diffs = [...new Set([...Object.keys(officialByName), ...Object.keys(osMap)])].filter((k) => officialByName[k] !== osMap[k]);
    const osTallyOk = os.H.y === y && os.H.n === n;
    if (!tallyOk || diffs.length || !osTallyOk) allTalliesVerified = false;
    if (isLopsided(y, n)) throw new Error("Lopsided Assembly roll for " + bill);
    verification.push({ bill, chamber: "Assembly", date: ad, officialTally: [y, n, o], listedTally: ar.tally, openStatesTally: [os.H.y, os.H.n], memberDiffsVsOpenStates: diffs.length, tallyOk: tallyOk && osTallyOk });
    rolls.push({
      b: bill, s: SESSION, c: "H", d: ad, vk: "H-" + ad.replace(/-/g, ""),
      m: "Assembly Vote", r: "Passed", t: [y, n, o],
      u: `https://nyassembly.gov/leg/?bn=${bill}&term=2025&Floor&nbspVotes=Y`,
      v,
    });
  }

  // ── Senate roll ──
  {
    const v = {};
    const officialByOs = {};
    const g = sr.groups;
    const cnt = (k) => (g[k] ? g[k].count : 0);
    let listed = 0;
    for (const [lab, grp] of Object.entries(g)) {
      if (grp.members.length !== grp.count) allTalliesVerified = false;
      listed += grp.count;
      const code = lab === "aye" || lab === "aye wr" ? "Y" : lab === "nay" ? "N" : "A";
      for (const [slug] of grp.members) {
        totalRows++;
        officialByOs[slug] = code === "Y" ? "yes" : code === "N" ? "no" : lab;
        const id = matchSenator(slug);
        if (id) {
          v[id] = code;
          if (code !== "A") matchedRows++;
          matchedSenate.add(id);
        } else nonRosterSenate.add(slug);
      }
    }
    const y = cnt("aye") + cnt("aye wr"), n = cnt("nay");
    const o = listed - y - n;
    // member cross-check vs Open States by senator name (slug -> OS full name)
    const osRows = osRowsFor(os.S.id);
    const slugForOsName = (nm) => {
      const last = norm(nm).split(" ").slice(-1)[0];
      const c = Object.keys(officialByOs).filter((slug) => {
        if (slug === "christopher-j-ryan") return nm === "Christopher Ryan";
        if (slug === "sean-m-ryan") return nm === "Sean Ryan";
        const p = slug.split("-");
        let l = p[p.length - 1];
        if (l === "jr") l = p[p.length - 2];
        return l === last || p.slice(-2).join("") === last;
      });
      return c.length === 1 ? c[0] : null;
    };
    const diffs = [];
    for (const [nm, op] of osRows) {
      const slug = slugForOsName(nm);
      if (!slug) { diffs.push(nm + ":unmapped"); continue; }
      const off = officialByOs[slug];
      const offN = off === "yes" || off === "no" ? off : off === "absent" ? "absent" : "excused";
      if (offN !== op) diffs.push(`${nm}:${offN}/${op}`);
    }
    if (osRows.length !== Object.keys(officialByOs).length) diffs.push("rowcount");
    const osTallyOk = os.S.y === y && os.S.n === n;
    if (diffs.length || !osTallyOk) allTalliesVerified = false;
    if (isLopsided(y, n)) throw new Error("Lopsided Senate roll for " + bill);
    verification.push({ bill, chamber: "Senate", date: sd, officialTally: [y, n, o], listedTally: [y, n], openStatesTally: [os.S.y, os.S.n], memberDiffsVsOpenStates: diffs.length, tallyOk: osTallyOk, senateSource: senSources[bill].archiveUrl });
    rolls.push({
      b: bill, s: SESSION, c: "S", d: sd, vk: "S-" + sd.replace(/-/g, ""),
      m: "Senate Floor Vote", r: "Passed", t: [y, n, o],
      u: senSources[bill].officialUrl,
      v,
    });
  }
}

rolls.sort((a, b) => a.d.localeCompare(b.d) || a.b.localeCompare(b.b) || a.c.localeCompare(b.c));

const unmatchedSenate = senateRoster.filter((m) => !matchedSenate.has(m.id));
const unmatchedAssembly = assemblyRoster.filter((m) => !matchedAssembly.has(m.id));
const source = "New York State Legislature official floor roll calls: NY Assembly bill pages (nyassembly.gov/leg, Floor Votes) and NY Senate bill pages (nysenate.gov/legislation/bills, archived official copies)";

const votesOut = { state: "NY", stateName: "New York", source, generatedAt: new Date().toISOString().slice(0, 10), bills: billsMeta, rolls };
const auditOut = {
  state: "NY",
  stateName: "New York",
  generatedAt: votesOut.generatedAt,
  allTalliesVerified,
  verificationMethod: "Each selected roll call's official Aye/Yes and Nay/No tally was recomputed from the member votes on the official chamber page (NY Assembly live bill page; NY Senate bill page via archived official copy) and matched to the Open States roll call; every member's vote was compared with Open States (Assembly 'Mr. Speaker' = Heastie; Senate 'Ryan' entries disambiguated by senator profile slug).",
  unrecognizedNames: [...unrecognized],
  counts: {
    curatedBills: billsFile.bills.length,
    countingRolls: rolls.length,
    senateRolls: rolls.filter((r) => r.c === "S").length,
    assemblyRolls: rolls.filter((r) => r.c === "H").length,
    totalChamberVoteRows: totalRows,
    matchedActiveVoteRows: matchedRows,
    activeSenateRoster: senateRoster.length,
    matchedActiveSenators: matchedSenate.size,
    activeAssemblyRoster: assemblyRoster.length,
    matchedActiveAssembly: matchedAssembly.size,
    nonRosterSenateVoters: nonRosterSenate.size,
    nonRosterAssemblyVoters: nonRosterAssembly.size,
  },
  unmatchedActiveRoster: { senate: unmatchedSenate, assembly: unmatchedAssembly },
  nonRosterVoters: { senate: [...nonRosterSenate].sort(), assembly: [...nonRosterAssembly].sort() },
  rollVerification: verification,
};
fs.writeFileSync(path.join(ROOT, "db/ny-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "db/ny-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");
console.log("NY build complete:", JSON.stringify(auditOut.counts, null, 2));
console.log("allTalliesVerified:", allTalliesVerified);
for (const x of verification) if (!x.tallyOk || x.memberDiffsVsOpenStates) console.log("CHECK", JSON.stringify(x));
if (unmatchedSenate.length || unmatchedAssembly.length) console.log("UNMATCHED ACTIVE ROSTER:", JSON.stringify(auditOut.unmatchedActiveRoster));
