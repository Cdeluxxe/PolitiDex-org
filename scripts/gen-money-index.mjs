#!/usr/bin/env node
// gen-money-index.mjs — funding and wealth rows for the /money browser.
// Writes db/money-index.json, served by /api/money-index. The browser never fetches /db/.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { readFecSummaryBlock } from "../netlify/lib/fec-money-summary.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const json = (f) => JSON.parse(read(f));

const STATES = {AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming"};
const STATE_NAMES = Object.values(STATES).sort((a, b) => b.length - a.length);

function stateOf(rec, fallback) {
  const txt = " " + String((rec && (rec.s || rec.state)) || "") + " " + String((rec && rec.district) || "") + " " + String(fallback || "") + " ";
  const ab = txt.match(/(?:^|[^A-Za-z])([A-Z]{2})(?:[^A-Za-z]|$)/);
  if (ab && STATES[ab[1]]) return STATES[ab[1]];
  for (const name of STATE_NAMES) {
    if (new RegExp("(^|[^A-Za-z])" + name + "(?=$|[^A-Za-z])", "i").test(txt)) return name;
  }
  return "";
}

function levelOf(office) {
  const o = String(office || "");
  if (/lieutenant governor/i.test(o)) return "other";
  if (/governor/i.test(o)) return "governor";
  if (/senate president|president of the senate/i.test(o)) return "state";
  if (/vice president/i.test(o)) return "exec";
  if (/\bpresident\b/i.test(o) && !/school|board|senate|house|assembly|caucus/i.test(o)) return "exec";
  if (/secretary of|ambassador/i.test(o)) return "exec";
  if (/state senate|state senator|state house|state representative|assembly|state legisl/i.test(o)) return "state";
  if (/u\.?s\.?\s+senat|united states senat|senate candidate|senate nominee|\bsenator\b/i.test(o) && !/state/i.test(o)) return "senate";
  if (/senate/i.test(o) && /chair|whip|leader|ranking|majority|minority/i.test(o) && !/state/i.test(o)) return "senate";
  if (/\b(?:u\.?s\.?\s+rep|rep)\b|dccc|nrcc|house /i.test(o) && !/state/i.test(o)) return "house";
  if (/u\.?s\.?\s+(house|representative)|congressional|u\.?s\.?\s+delegate|resident commissioner|house candidate|\brepresentative\b/i.test(o) && !/state/i.test(o)) return "house";
  if (/house /i.test(o) && /chair|whip|leader|speaker|ranking|caucus/i.test(o)) return "house";
  if (/speaker of the u\.s\. house/i.test(o)) return "house";
  return "other";
}

function partyOf(raw) {
  const p = String(raw || "").trim();
  if (!p) return "";
  if (/republican/i.test(p) || /^(r|rep)$/i.test(p)) return "Republican";
  if (/democrat/i.test(p) || /^(d|dem)$/i.test(p)) return "Democrat";
  if (/independent|unaffiliated|unenrolled|no party|nonpartisan|ind\./i.test(p)) return "Independent";
  return "Other";
}

const PHARMA = /PHARM|PFIZER|MERCK|ELI LILLY|ABBVIE|JOHNSON & JOHNSON|AMGEN|BRISTOL.MYERS|NOVARTIS|GENENTECH|GILEAD|BIOTECH|ASTRAZENECA|SANOFI|BOEHRINGER|TAKEDA|GLAXO/i;
const SECTORS = {
  tech: /TECH|SOFTWARE|GOOGLE|MICROSOFT|APPLE|META PLATFORMS|AMAZON|ORACLE|INTEL|CISCO|SEMICONDUCTOR/i,
  finance: /BANK|SECURIT|INVESTMENT|FINANC|INSURANCE|CREDIT UNION/i,
  realestate: /REAL ESTATE|REALTOR|HOME BUILD/i,
  energy: /ENERGY|OIL|GAS|PETROLEUM|COAL|ELECTRIC|NUCLEAR|SOLAR/i,
  pharma: PHARMA,
  defense: /DEFENSE|LOCKHEED|RAYTHEON|BOEING|NORTHROP|GENERAL DYNAMICS|BAE SYSTEMS|L3HARRIS/i,
};

function extractLiteral(src, marker) {
  const at = src.indexOf(marker);
  if (at < 0) throw new Error("missing " + marker);
  const open = marker[marker.length - 1];
  const close = open === "[" ? "]" : "}";
  let i = src.indexOf(open, at);
  let depth = 0, q = null;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === "\\") { i++; continue; }
      if (ch === q) q = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === String.fromCharCode(96)) { q = ch; continue; }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return src.slice(src.indexOf(open, at), i + 1);
    }
  }
  throw new Error("unclosed " + marker);
}

const ALIAS = { bking: "brian_king", gleich: "caroline_gleich" };
const rosterPid = (id) => ALIAS[id] || id;

const share = json("db/share-index.json").people || {};
const fundingFile = json("db/person-funding.json");
const funding = fundingFile.people || {};
const committees = fundingFile.committees || {};
let totals = {};
let totalsAsOf = null;
try {
  const t = json("db/person-fec-totals.json");
  totals = t.people || {};
  totalsAsOf = t.asOf || null;
} catch {}

const ftm = read("ftm-data.js");
const summary = readFecSummaryBlock(ftm) || {};
const handList = vm.runInNewContext("(" + extractLiteral(ftm, "var FTM_DATA = [") + ")");
const handFunding = vm.runInNewContext("(" + extractLiteral(ftm, "var FTM_FUNDING = {") + ")");
const wealthList = vm.runInNewContext("(" + extractLiteral(read("wealth-lane.js"), "const WEALTH_DATA = [") + ")");

const financeSrc = read("pdx-finance.js");
const docStart = financeSrc.indexOf("var PDX_FD_DOCUMENTS = {");
const docBlock = financeSrc.slice(docStart, docStart + 6000);
const docIds = [...docBlock.matchAll(/^\s{4}([a-z0-9_]+):\s*\{/gm)].map((m) => m[1]);

function personMeta(pid, extra) {
  extra = extra || {};
  const rec = share[pid] || {};
  const office = rec.o || extra.office || "";
  return {
    name: rec.n || extra.name || pid,
    office,
    level: levelOf(office || extra.office) !== "other" ? levelOf(office || extra.office) : levelOf(extra.office || office),
    state: stateOf(rec, extra.state || extra.office || office),
    party: partyOf(rec.p || extra.party),
  };
}

function committeeName(id) {
  const c = committees[id];
  return Array.isArray(c) ? String(c[0] || "") : "";
}

function pharmaOf(pid) {
  const row = funding[pid];
  if (!row || !Array.isArray(row.top)) return null;
  let sum = 0;
  for (const pair of row.top) if (PHARMA.test(committeeName(pair[0]))) sum += Number(pair[1]) || 0;
  return Math.round(sum);
}

function sectorsOf(pid, hand) {
  const out = new Set();
  if (hand && hand.sectors) {
    const map = { Tech: "tech", Finance: "finance", "Real Estate": "realestate", Energy: "energy", Pharma: "pharma", Defense: "defense" };
    for (const [k, v] of Object.entries(hand.sectors)) if (v > 0 && map[k]) out.add(map[k]);
  }
  const row = funding[pid];
  if (row && Array.isArray(row.top)) {
    for (const pair of row.top) {
      const name = committeeName(pair[0]);
      for (const [sec, re] of Object.entries(SECTORS)) if (re.test(name)) out.add(sec);
    }
  }
  return [...out];
}

const handByPid = new Map();
for (const h of handList) handByPid.set(rosterPid(h.id), Object.assign({}, h, { cardId: h.id }));

const pids = new Set([...Object.keys(totals), ...Object.keys(funding), ...Object.keys(summary), ...handByPid.keys()]);
const fundingRows = [];
for (const pid of [...pids].sort()) {
  const hand = handByPid.get(pid) || null;
  const tot = totals[pid] || null;
  const sum = summary[pid] || null;
  const com = funding[pid] || null;
  const hf = hand ? (handFunding[hand.cardId] || null) : null;
  const meta = personMeta(pid, { name: (hand && hand.name) || (sum && sum.name), office: (hand && hand.office) || (sum && sum.office) });

  let raised = null, raisedCycle = null, raisedSource = null, cash = null, pac = null, small = null, coverageEnd = null, source = null;
  if (tot && tot.raised > 0) {
    raised = tot.raised; raisedCycle = tot.cycle; raisedSource = "fec-summary";
    cash = tot.cashOnHand; pac = tot.pac; small = tot.smallDollar;
    coverageEnd = tot.coverageEnd; source = tot.source;
  }
  let candidateId = raised && tot ? (tot.candidateId || null) : null;
  if (sum && typeof sum.receipts === "number" && sum.receipts > 0) {
    const sumCycle = Number(sum.cycle || 0);
    const haveCycle = Number(raisedCycle || 0);
    if (!raised || sumCycle > haveCycle) {
      raised = sum.receipts; raisedCycle = sum.cycle || raisedCycle; raisedSource = "fec-discovery";
      cash = typeof sum.cashOnHand === "number" ? sum.cashOnHand : null;
      pac = null; small = null;
      candidateId = sum.candidateId || null;
      coverageEnd = sum.coverageEnd || null;
      source = sum.source || null;
    } else if (sumCycle === haveCycle && sum.candidateId && sum.candidateId === candidateId &&
               sum.coverageEnd && coverageEnd && String(sum.coverageEnd) > String(coverageEnd)) {
      // A later report for the same candidate in the same cycle.
      raised = sum.receipts; raisedSource = "fec-discovery";
      if (typeof sum.cashOnHand === "number") cash = sum.cashOnHand;
      coverageEnd = sum.coverageEnd;
      source = sum.source || source;
    }
  }
  if (hf && typeof hf.receipts === "number" && hf.receipts > 0) {
    const handCycle = Number(hf.cycle || 0);
    const fecCycle = Number(raisedCycle || 0);
    const newerFec = fecCycle && handCycle && fecCycle > handCycle;
    const newerHand = handCycle && fecCycle && handCycle > fecCycle;
    if (newerHand || (!newerFec && (!raised || hf.receipts > raised * 2))) {
      const same = String(hf.cycle || raisedCycle || "") === String(raisedCycle || "");
      raised = hf.receipts; raisedCycle = hf.cycle || raisedCycle; raisedSource = "hand-reviewed";
      pac = typeof hf.pac === "number" ? hf.pac : (same ? pac : null);
      small = typeof hf.smallDollar === "number" ? hf.smallDollar : (same ? small : null);
      if (!same) { cash = null; coverageEnd = null; }
      candidateId = null;
      source = hf.source || source;
    } else if (handCycle && handCycle === fecCycle) {
      if (small == null && typeof hf.smallDollar === "number") small = hf.smallDollar;
      if (pac == null && typeof hf.pac === "number") pac = hf.pac;
    }
  } else if (hand && typeof hand.totalRaised === "number" && !raised) {
    raised = hand.totalRaised; raisedSource = "hand-reviewed";
  }
  const committeeTotal = com && typeof com.total === "number" ? com.total : null;
  if (raised == null && committeeTotal != null) {
    raised = committeeTotal;
    raisedSource = "committee-contributions";
    raisedCycle = (fundingFile.cycles || []).join("+");
  }
  if (raised == null) continue;

  fundingRows.push({
    pid,
    cardId: hand ? hand.cardId : pid,
    name: meta.name,
    office: meta.office,
    level: meta.level,
    state: meta.state,
    party: meta.party,
    raised,
    candidateId,
    raisedCycle: raisedCycle == null ? null : String(raisedCycle),
    raisedSource,
    cashOnHand: cash,
    pac,
    smallDollar: small,
    pacShare: raised > 0 && pac != null ? pac / raised : null,
    smallShare: raised > 0 && small != null ? small / raised : null,
    committeeTotal,
    pharma: pharmaOf(pid),
    sectors: sectorsOf(pid, hand),
    coverageEnd,
    source,
    rich: !!hand,
  });
}

const wealthByPid = new Map();
for (const w of wealthList) {
  const pid = rosterPid(w.id);
  const meta = personMeta(pid, { name: w.name, office: w.office });
  const unit = w.unit === "B" ? 1000 : 1;
  wealthByPid.set(pid, {
    pid, cardId: w.id,
    name: w.name || meta.name,
    office: w.office || meta.office,
    level: meta.level === "other" ? levelOf(w.office) : meta.level,
    state: meta.state || stateOf({ s: w.office }, w.office),
    party: meta.party,
    before: w.before, current: w.current, unit: w.unit || "M",
    dollarChangeM: (w.current - w.before) * unit,
    pctChange: w.before ? ((w.current - w.before) / w.before) * 100 : null,
    estimate: true,
    document: docIds.includes(pid) || docIds.includes(w.id),
    source: w.source || "",
    rich: true,
  });
}
for (const id of docIds) {
  const pid = rosterPid(id);
  if (wealthByPid.has(pid)) continue;
  const meta = personMeta(pid);
  wealthByPid.set(pid, {
    pid, cardId: id, name: meta.name, office: meta.office, level: meta.level, state: meta.state, party: meta.party,
    before: null, current: null, unit: null, dollarChangeM: null, pctChange: null,
    estimate: false, document: true, source: "", rich: false,
  });
}

const out = {
  generatedBy: "scripts/gen-money-index.mjs",
  fundingAsOf: totalsAsOf || fundingFile.asOf || null,
  funding: fundingRows,
  wealth: [...wealthByPid.values()].sort((a, b) => a.name.localeCompare(b.name)),
};
fs.writeFileSync(path.join(ROOT, "db/money-index.json"), JSON.stringify(out) + "\n");
console.error("money-index: " + fundingRows.length + " funding rows, " + out.wealth.length + " wealth rows, docs " + docIds.join(","));
