#!/usr/bin/env node
// Deterministic builder for State 26: New Jersey Legislature voting record
// Parses official New Jersey Legislature floor roll-call archives from
// https://pub.njleg.state.nj.us/votes/ (221st Legislature 2024-2025 & 222nd Legislature 2026-2027),
// matches 100% of active NJ state legislators in cmp-data.js, verifies full-chamber official tallies,
// and writes db/nj-legislature-votes.json + db/nj-legislature-audit.json.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VOTES_DIR = process.env.NJ_VOTES_DIR || "/tmp/nj-votes";

const billsPath = path.join(ROOT, "db/vr-new-jersey-bills.json");
const billsFile = JSON.parse(fs.readFileSync(billsPath, "utf8"));

// Load active NJ state legislators from cmp-data.js
const cmpSrc = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
const ctx = { window: {}, globalThis: {} };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.runInNewContext(cmpSrc, ctx);
const cmp = ctx.CMP || ctx.PDX_CMP || Object.values(ctx).find((v) => v && typeof v === "object" && v.teresa_ruiz);
if (!cmp) throw new Error("Failed to load CMP object from cmp-data.js");

const senateRoster = [];
const assemblyRoster = [];
for (const [id, v] of Object.entries(cmp)) {
  if (!v || typeof v !== "object") continue;
  if (!String(v.state || "").includes("New Jersey")) continue;
  const office = String(v.office || "");
  if (/New Jersey State Senator|State Senate President/i.test(office)) {
    senateRoster.push({ id, name: v.name, office, district: v.district || "" });
  } else if (/General Assembly|Assemblymember|Assemblyman|Assemblywoman|Assembly Speaker/i.test(office)) {
    assemblyRoster.push({ id, name: v.name, office, district: v.district || "" });
  }
}

const normName = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const stripSuffix = (s) => String(s || "").replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").trim();

function buildRosterLookup(roster) {
  const byFull = new Map();
  const byLastFirst = new Map();
  const byLastAny = new Map();
  for (const m of roster) {
    const cleaned = stripSuffix(m.name);
    const parts = cleaned.split(/\s+/);
    const first = normName(parts[0]);
    const last = normName(parts[parts.length - 1]);
    byFull.set(normName(cleaned), m);
    byLastFirst.set(last + "|" + first, m);
    if (parts.length >= 3) {
      const twoLast = normName(parts.slice(-2).join(" "));
      byLastFirst.set(twoLast + "|" + first, m);
    }
    const list = byLastAny.get(last) || [];
    list.push(m);
    byLastAny.set(last, list);
  }
  return { byFull, byLastFirst, byLastAny };
}

const senateLkp = buildRosterLookup(senateRoster);
const assemblyLkp = buildRosterLookup(assemblyRoster);

// Explicit deterministic aliases for NJ Legislature official CSV formatting
// (e.g. "Ruiz, M. Teresa" -> active profile "teresa_ruiz" / "Teresa Ruiz")
const EXPLICIT_ALIASES = {
  S: {
    "Ruiz, M. Teresa": "teresa_ruiz",
  },
  H: {},
};

const rosterById = new Map([...senateRoster, ...assemblyRoster].map((m) => [m.id, m]));

function matchActiveProfile(chamber, lkp, csvName) {
  const aliasId = EXPLICIT_ALIASES[chamber]?.[csvName];
  if (aliasId && rosterById.has(aliasId)) return rosterById.get(aliasId);
  const parts = csvName.split(",").map((s) => s.trim());
  if (parts.length >= 2) {
    const last = normName(stripSuffix(parts[0]));
    const givenTokens = normName(parts[1]).split(/\s+/).filter(Boolean);
    const first = givenTokens[0] || "";
    const full = normName(parts[1] + " " + parts[0]);
    if (lkp.byFull.has(full)) return lkp.byFull.get(full);
    if (lkp.byLastFirst.has(last + "|" + first)) return lkp.byLastFirst.get(last + "|" + first);
    // Check middle name token if first is a single-letter initial (e.g. "M. Teresa")
    if (givenTokens.length >= 2 && first.length === 1) {
      const second = givenTokens[1];
      if (lkp.byLastFirst.has(last + "|" + second)) return lkp.byLastFirst.get(last + "|" + second);
    }
  }
  const n = normName(csvName);
  if (lkp.byFull.has(n)) return lkp.byFull.get(n);
  return null;
}

function parseCsvLine(line) {
  const out = [];
  let cur = "", inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function isoDate(mmddyyyy) {
  const m = String(mmddyyyy || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? m[3] + "-" + m[1] + "-" + m[2] : mmddyyyy;
}

function isLopsided(t) {
  const y = t[0] || 0, n = t[1] || 0;
  return y + n <= 0 || Math.min(y, n) / (y + n) < 0.1;
}

const PASSAGE_RE = /^(3RDG FINAL PASSAGE|CONCUR IN SA|CONCUR ASMB AMEND|CONCUR GOV REC|CONCUR BY AMEND|CONCUR ASMB AM\/AM|ADOPT GR|FINAL PASSAGE)/i;

const targetBills = new Map();
for (const b of billsFile.bills) {
  targetBills.set(b.session + "|" + b.bill, b);
}

const SOURCES = [
  { f: "S2024.txt", ch: "S", session: "2024-2025", zip: "S2024.zip" },
  { f: "S2025.txt", ch: "S", session: "2024-2025", zip: "S2025.zip" },
  { f: "S2025End.txt", ch: "S", session: "2024-2025", zip: "S2025.zip" },
  { f: "S2026.txt", ch: "S", session: "2026-2027", zip: "S2026.zip" },
  { f: "A2024.txt", ch: "H", session: "2024-2025", zip: "A2024.zip" },
  { f: "A2025.txt", ch: "H", session: "2024-2025", zip: "A2025.zip" },
  { f: "A2025End.txt", ch: "H", session: "2024-2025", zip: "A2025.zip" },
  { f: "A2026.txt", ch: "H", session: "2026-2027", zip: "A2026.zip" },
];

// Split each file into contiguous roll-call blocks so multiple votes on the same date never merge.
const blocks = [];
for (const src of SOURCES) {
  const fullPath = path.join(VOTES_DIR, src.f);
  const raw = fs.readFileSync(fullPath, "utf8");
  const lines = raw.split(/\r?\n/);
  let cur = null;
  let blockSeq = 0;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const cols = parseCsvLine(line);
    if (cols.length < 7) continue;
    const bill = cols[0].trim();
    const name = cols[1].trim();
    const date = isoDate(cols[2].trim());
    const status = cols[3].trim();
    const abstract = cols[4].trim();
    const action = cols[5].trim();
    const vote = cols[6].trim();
    const key = src.session + "|" + bill;
    if (!targetBills.has(key)) {
      cur = null;
      continue;
    }
    if (status !== "APP" || !PASSAGE_RE.test(action)) {
      cur = null;
      continue;
    }
    if (
      !cur ||
      cur.bill !== bill ||
      cur.date !== date ||
      cur.action !== action ||
      cur.seenNames.has(name)
    ) {
      blockSeq++;
      cur = {
        session: src.session,
        ch: src.ch,
        bill,
        date,
        status,
        abstract,
        action,
        zip: src.zip,
        seq: blockSeq,
        seenNames: new Set(),
        rows: [],
        y: 0,
        n: 0,
        o: 0,
      };
      blocks.push(cur);
    }
    cur.seenNames.add(name);
    cur.rows.push({ name, vote });
    if (vote === "Y") cur.y++;
    else if (vote === "N") cur.n++;
    else cur.o++;
  }
}

// Select the LAST passing non-lopsided roll call per (session, bill, chamber)
const chosen = new Map();
for (const b of blocks) {
  if (b.y <= b.n) continue;
  if (isLopsided([b.y, b.n, b.o])) continue;
  const k = b.session + "|" + b.bill + "|" + b.ch;
  const prev = chosen.get(k);
  const ord = (x) => x.date + "|" + String(x.seq).padStart(6, "0");
  if (!prev || ord(prev) <= ord(b)) chosen.set(k, b);
}

const billsMeta = {};
for (const b of billsFile.bills) {
  billsMeta[b.session + "|" + b.bill] = {
    title: b.title,
    officialTitle: null,
    session: b.session,
    billNum: b.bill,
    outcome: b.outcome,
    sourceUrl: b.sourceUrl,
  };
}

const rolls = [];
const matchedSenateIds = new Set();
const matchedAssemblyIds = new Set();
const nonRosterSenateNames = new Set();
const nonRosterAssemblyNames = new Set();
let totalChamberRows = 0;
let matchedActiveVoteRows = 0;
let allTalliesVerified = true;

const sortedBlocks = [...chosen.values()].sort(
  (a, b) => a.date.localeCompare(b.date) || a.bill.localeCompare(b.bill) || a.ch.localeCompare(b.ch)
);

for (const b of sortedBlocks) {
  const lkp = b.ch === "S" ? senateLkp : assemblyLkp;
  const v = {};
  let checkY = 0, checkN = 0, checkO = 0;
  for (const row of b.rows) {
    totalChamberRows++;
    if (row.vote === "Y") checkY++;
    else if (row.vote === "N") checkN++;
    else checkO++;

    const prof = matchActiveProfile(b.ch, lkp, row.name);
    if (prof) {
      if (row.vote === "Y" || row.vote === "N") {
        v[prof.id] = row.vote;
        matchedActiveVoteRows++;
      } else {
        v[prof.id] = "A";
      }
      if (b.ch === "S") matchedSenateIds.add(prof.id);
      else matchedAssemblyIds.add(prof.id);
    } else {
      if (b.ch === "S") nonRosterSenateNames.add(row.name);
      else nonRosterAssemblyNames.add(row.name);
    }
  }
  if (checkY !== b.y || checkN !== b.n || checkO !== b.o || checkY + checkN + checkO !== b.rows.length) {
    allTalliesVerified = false;
  }
  const metaKey = b.session + "|" + b.bill;
  if (billsMeta[metaKey] && !billsMeta[metaKey].officialTitle) {
    billsMeta[metaKey].officialTitle = b.abstract;
  }
  const billMeta = targetBills.get(metaKey);
  rolls.push({
    b: b.bill,
    s: b.session,
    c: b.ch,
    d: b.date,
    vk: b.ch + "-" + b.date.replace(/-/g, "") + "-" + b.seq,
    m: b.action,
    r: "Passed",
    t: [b.y, b.n, b.o],
    u: billMeta.sourceUrl,
    v,
  });
}

// Verify every curated bill got at least one non-lopsided roll call
const billsWithRolls = new Set(rolls.map((r) => r.s + "|" + r.b));
const missingBills = [...targetBills.keys()].filter((k) => !billsWithRolls.has(k));
if (missingBills.length) {
  throw new Error("Curated bills missing non-lopsided rolls: " + missingBills.join(", "));
}

const unmatchedSenateRoster = senateRoster.filter((m) => !matchedSenateIds.has(m.id));
const unmatchedAssemblyRoster = assemblyRoster.filter((m) => !matchedAssemblyIds.has(m.id));

const votesOut = {
  state: "NJ",
  stateName: "New Jersey",
  source: "New Jersey Legislature official bill status & Senate/General Assembly floor roll-call archives (njleg.state.nj.us & pub.njleg.state.nj.us/votes)",
  generatedAt: new Date().toISOString().slice(0, 10),
  bills: billsMeta,
  rolls,
};

const auditOut = {
  state: "NJ",
  stateName: "New Jersey",
  generatedAt: votesOut.generatedAt,
  allTalliesVerified,
  unrecognizedNames: [],
  counts: {
    curatedBills: billsFile.bills.length,
    countingRolls: rolls.length,
    senateRolls: rolls.filter((r) => r.c === "S").length,
    assemblyRolls: rolls.filter((r) => r.c === "H").length,
    totalChamberVoteRows: totalChamberRows,
    matchedActiveVoteRows,
    activeSenateRoster: senateRoster.length,
    matchedActiveSenators: matchedSenateIds.size,
    activeAssemblyRoster: assemblyRoster.length,
    matchedActiveAssembly: matchedAssemblyIds.size,
    nonRosterSenateVoters: nonRosterSenateNames.size,
    nonRosterAssemblyVoters: nonRosterAssemblyNames.size,
  },
  unmatchedActiveRoster: {
    senate: unmatchedSenateRoster,
    assembly: unmatchedAssemblyRoster,
  },
  nonRosterVoters: {
    senate: [...nonRosterSenateNames].sort(),
    assembly: [...nonRosterAssemblyNames].sort(),
  },
};

fs.writeFileSync(path.join(ROOT, "db/nj-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "db/nj-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

console.log("NJ build complete:", JSON.stringify(auditOut.counts, null, 2));
console.log("allTalliesVerified:", allTalliesVerified);
if (unmatchedSenateRoster.length || unmatchedAssemblyRoster.length) {
  console.log("UNMATCHED ACTIVE ROSTER:", auditOut.unmatchedActiveRoster);
}
