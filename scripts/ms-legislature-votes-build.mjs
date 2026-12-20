#!/usr/bin/env node
/**
 * Build db/ms-legislature-votes.json and db/ms-legislature-audit.json from
 * official Mississippi Legislature bill history XMLs and House/Senate floor
 * roll-call vote PDFs on billstatus.ls.state.ms.us (2025–2026 Regular Sessions).
 *
 * Usage: node scripts/ms-legislature-votes-build.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE_DIR = "/tmp/ms-cache";
const HIST_DIR = path.join(CACHE_DIR, "history");
const VOTE_DIR = path.join(CACHE_DIR, "votes");
fs.mkdirSync(HIST_DIR, { recursive: true });
fs.mkdirSync(VOTE_DIR, { recursive: true });

const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-mississippi-bills.json"), "utf8"));
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/mississippi.js"), "utf8");
const rosterRows = JSON.parse(rosterSrc.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);

const houseRoster = Object.entries(rosterRows).filter(([, r]) => r.state === "Mississippi" && r.office === "Mississippi State Representative");
const senateRoster = Object.entries(rosterRows).filter(([, r]) => r.state === "Mississippi" && r.office === "Mississippi State Senator");

const DEPARTED_HOUSE = {
  "Brown": "Former Rep. Bo Brown (HD 70) — departed mid-2026; seat vacant on current roster",
  "Lancaster": "Former Rep. Jon Lancaster (HD 22) — resigned in 2025; succeeded via special election",
  "Paden": "Former Rep. Orlando Paden (HD 26) — elected Mayor of Clarksdale in 2025; succeeded via special election",
  "Wallace": "Former Rep. Price Wallace (HD 77) — departed mid-2026; seat vacant on current roster",
};

const DEPARTED_SENATE = {
  "Barnett": "Former Sen. Juan Barnett (SD 34) — departed mid-2026; seat vacant on current roster",
  "Horhn": "Former Sen. John Horhn (SD 26) — elected Mayor of Jackson in 2025; succeeded by Sen. Kamesha Mumford",
  "Jordan": "Former Sen. David Jordan (SD 24) — retired in 2025; succeeded by Sen. Justin Pope",
  "Parker": "Former Sen. David Parker (SD 2) — resigned in 2025; succeeded by Sen. Theresa Gillespie Isom",
  "Polk": "Former Sen. John Polk (SD 44) — departed in 2025; succeeded via special election",
  "Robinson": "Former Sen. Robin Robinson (SD 42) — departed in 2025; succeeded by Sen. Don Hartness",
};

function norm(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function surnameOf(fullName) {
  const cleaned = fullName.replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 3 && /Gillespie Isom$/i.test(cleaned)) return "Gillespie Isom";
  return parts[parts.length - 1];
}

function matchVoter(tok, chamber, year) {
  const roster = chamber === "H" ? houseRoster : senateRoster;
  const departedMap = chamber === "H" ? DEPARTED_HOUSE : DEPARTED_SENATE;

  if (chamber === "H" && tok === "Mr. Speaker") {
    const sp = roster.find(([, r]) => r.name === "Jason White");
    if (!sp) throw new Error("Speaker Jason White missing from MS House roster");
    return { kind: "active", id: sp[0] };
  }

  if (chamber === "H" && tok === "McCray") {
    return { kind: "active", id: "jackson_mccray_ms" };
  }

  if (chamber === "H" && tok === "Bailey" && year === 2025) {
    return { kind: "active", id: "willie_bailey_ms" };
  }

  const distM = tok.match(/\((\d+)(?:st|nd|rd|th)\)/);
  if (distM) {
    const distStr = (chamber === "H" ? "HD " : "SD ") + distM[1];
    const byDist = roster.find(([, r]) => r.district === distStr);
    if (byDist) return { kind: "active", id: byDist[0] };
  }

  const cleanTok = tok.replace(/\s*\(\d+(?:st|nd|rd|th)\)/, "").replace(/\s+(?:Jr\.?|Sr\.?|II|III|IV)$/i, "").trim();
  const cands = roster.filter(([, r]) => norm(surnameOf(r.name)) === norm(cleanTok));
  if (cands.length === 1) {
    return { kind: "active", id: cands[0][0] };
  }

  if (departedMap[cleanTok]) {
    return { kind: "departed", name: cleanTok, why: departedMap[cleanTok] };
  }

  return { kind: "unrecognized", name: tok };
}

async function fetchCached(url, filePath) {
  if (fs.existsSync(filePath) && fs.statSync(filePath).size > 0) {
    return fs.readFileSync(filePath);
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status + " for " + url);
  const buf = Buffer.from(await r.arrayBuffer());
  fs.writeFileSync(filePath, buf);
  return buf;
}

function parseSection(txt, label) {
  const re = new RegExp(label + "--([\\s\\S]*?)(?=\\n\\s*(?:Nays--|Absent|Voting Present|Present--|Vacancies|Necessary|DISCLAIMER|$))");
  const m = txt.match(re);
  if (!m) return { names: [], total: 0 };
  let body = m[1];
  if (/^\s*-*\s*None\b/i.test(body)) return { names: [], total: 0 };
  const tm = body.match(/Total-\s*-\s*(\d+)/);
  const total = tm ? parseInt(tm[1], 10) : -1;
  body = body.replace(/Total-\s*-\s*\d+\.?[\s\S]*$/, "");
  body = body.replace(/-\s*\n\s*/g, "-").replace(/\s+/g, " ").trim().replace(/\.$/, "");
  if (!body) return { names: [], total: total >= 0 ? total : 0 };
  const names = body.split(/,\s*/).map((s) => s.trim()).filter(Boolean);
  return { names, total: total >= 0 ? total : names.length };
}

function pickChamberVote(actions, chamber) {
  const tag = chamber === "H" ? "(H)" : "(S)";
  const matching = actions.filter((a) =>
    a.desc.includes(tag) &&
    a.vote &&
    /Passed|Concurred|Conference Report Adopted/i.test(a.desc) &&
    !/Reconsider|Tabled|Amendment/i.test(a.desc.replace(/Passed As Amended|Concurred in Amend/gi, ""))
  );
  if (matching.length > 0) return matching[matching.length - 1];
  const any = actions.filter((a) => a.desc.includes(tag) && a.vote);
  return any.length > 0 ? any[any.length - 1] : null;
}

function parseDateFromAction(desc, year) {
  const m = desc.match(/^(\d{2})\/(\d{2})\b/);
  if (!m) throw new Error("Cannot parse MM/DD date from action: " + desc);
  return year + "-" + m[1] + "-" + m[2];
}

function parseMotionFromAction(desc) {
  return desc.replace(/^\d{2}\/\d{2}\s*\([HS]\)\s*/, "").trim();
}

const outBills = {};
const outRolls = [];
const auditSample = [];
const matchedHouseIds = new Set();
const matchedSenateIds = new Set();
let totalMatchedVoteRows = 0;
let totalDepartedVoteRows = 0;
let unrecognizedNames = 0;
let countingRolls = 0;
let lopsidedSkippedRolls = 0;

for (const entry of billsFile.bills) {
  const slug = entry.year + "_" + entry.bill.replace(/\s+/g, "");
  const xmlBuf = await fetchCached(entry.sourceUrl, path.join(HIST_DIR, slug + ".xml"));
  const xml = xmlBuf.toString("latin1");
  const officialTitle = (xml.match(/<LONGTITLE>([\s\S]*?)<\/LONGTITLE>/)?.[1] || entry.title).replace(/\s+/g, " ").trim();

  const actions = [];
  const actRe = /<ACTION>([\s\S]*?)<\/ACTION>/g;
  let am;
  while ((am = actRe.exec(xml))) {
    const ab = am[1];
    actions.push({
      desc: (ab.match(/<ACT_DESC>([^<]+)<\/ACT_DESC>/)?.[1] || "").trim(),
      vote: (ab.match(/<ACT_VOTE>([^<]+)<\/ACT_VOTE>/)?.[1] || "").trim(),
    });
  }

  const approvedAct = actions.find((a) => /Approved by Governor|Law W\/out|Law Without|Veto Overridden/i.test(a.desc));
  const outcome = approvedAct ? "Enacted (" + entry.session + ", " + approvedAct.desc + ")" : "Enacted (" + entry.session + ")";

  outBills[entry.bill] = {
    title: entry.title,
    officialTitle,
    session: entry.session,
    billNum: entry.bill,
    outcome,
    sourceUrl: entry.sourceUrl,
  };

  for (const ch of ["H", "S"]) {
    const act = pickChamberVote(actions, ch);
    if (!act) throw new Error("Missing " + ch + " roll-call vote for " + entry.year + " " + entry.bill);
    const voteUrl = "https://billstatus.ls.state.ms.us/" + act.vote.replace(/^(\.\.\/)+/, "");
    const pdfPath = path.join(VOTE_DIR, entry.year + "_" + ch + "_" + path.basename(voteUrl));
    await fetchCached(voteUrl, pdfPath);

    const txt = execFileSync("pdftotext", ["-layout", pdfPath, "-"], { encoding: "utf8" });
    const yeas = parseSection(txt, "Yeas");
    const nays = parseSection(txt, "Nays");
    const absent = parseSection(txt, "Absent(?:\\s+or|\\s+and)\\s+those\\s+not\\s+voting");
    const present = parseSection(txt, "(?:Voting\\s+)?Present");

    if (yeas.names.length !== yeas.total) {
      throw new Error("Yeas tally mismatch on " + entry.year + " " + entry.bill + " " + ch + ": names=" + yeas.names.length + ", total=" + yeas.total);
    }
    if (nays.names.length !== nays.total) {
      throw new Error("Nays tally mismatch on " + entry.year + " " + entry.bill + " " + ch + ": names=" + nays.names.length + ", total=" + nays.total);
    }

    const v = {};
    const departed = [];
    let rollUnrec = 0;

    const recordList = (names, code) => {
      for (const tok of names) {
        const res = matchVoter(tok, ch, entry.year);
        if (res.kind === "active") {
          v[res.id] = code;
          totalMatchedVoteRows++;
          if (ch === "H") matchedHouseIds.add(res.id);
          else matchedSenateIds.add(res.id);
        } else if (res.kind === "departed") {
          departed.push({ name: res.name, vote: code, why: res.why });
          totalDepartedVoteRows++;
        } else {
          rollUnrec++;
          unrecognizedNames++;
          console.error("UNRECOGNIZED voter on " + entry.year + " " + entry.bill + " " + ch + ": " + res.name);
        }
      }
    };

    recordList(yeas.names, "Y");
    recordList(nays.names, "N");
    recordList([...absent.names, ...present.names], "A");

    const voteDate = parseDateFromAction(act.desc, entry.year);
    const motion = parseMotionFromAction(act.desc);
    const otherTotal = absent.names.length + present.names.length;
    const tally = [yeas.total, nays.total, otherTotal];
    const rc = path.basename(voteUrl, ".pdf");

    const minPct = (yeas.total + nays.total) > 0 ? Math.min(yeas.total, nays.total) / (yeas.total + nays.total) : 0;
    if (minPct >= 0.10) countingRolls++;
    else lopsidedSkippedRolls++;

    const rollObj = {
      b: entry.bill,
      s: entry.session,
      c: ch,
      d: voteDate,
      vk: entry.year + "-" + ch + "-" + rc,
      m: motion,
      r: "Passed",
      t: tally,
      u: voteUrl,
      v,
    };
    if (departed.length > 0) rollObj.departed = departed;
    outRolls.push(rollObj);

    auditSample.push({
      bill: entry.bill,
      chamber: ch === "H" ? "House" : "Senate",
      rc: entry.year + "-" + ch + "-" + rc,
      date: voteDate,
      tally,
      billPageTally: [yeas.total, nays.total],
      matchedVoters: Object.keys(v).length,
      departedVoters: departed.length,
      unrecognized: rollUnrec,
      tallyVerified: yeas.names.length === yeas.total && nays.names.length === nays.total,
      sourceUrl: voteUrl,
    });
  }
}

if (unrecognizedNames > 0) {
  throw new Error("Aborting: " + unrecognizedNames + " unrecognized voter names");
}

const votesOut = {
  _meta: {
    state: "MS",
    stateName: "Mississippi",
    legislature: "Mississippi Legislature (2025–2026 Regular Sessions)",
    source: "Mississippi Legislature official bill history XMLs and House & Senate floor roll-call PDFs (billstatus.ls.state.ms.us)",
    builtBy: "scripts/ms-legislature-votes-build.mjs",
    billCount: Object.keys(outBills).length,
    rollCount: outRolls.length,
  },
  bills: outBills,
  rolls: outRolls,
};

const auditOut = {
  state: "MS",
  stateName: "Mississippi",
  legislature: "Mississippi Legislature (2025–2026 Regular Sessions)",
  source: "Mississippi Legislature official bill history XMLs and House & Senate floor roll-call PDFs (billstatus.ls.state.ms.us)",
  seats: {
    total: 174,
    house: 122,
    senate: 52,
    onRosterHouse: houseRoster.length,
    onRosterSenate: senateRoster.length,
    vacantOnRoster: ["SD 34", "HD 70", "HD 77"],
  },
  summary: {
    mappedBills: Object.keys(outBills).length,
    totalRolls: outRolls.length,
    houseRolls: outRolls.filter((r) => r.c === "H").length,
    senateRolls: outRolls.filter((r) => r.c === "S").length,
    countingRolls,
    lopsidedSkippedRolls,
    totalMatchedVoteRows,
    totalDepartedVoteRows,
    unrecognizedNames,
    allTalliesVerified: auditSample.every((s) => s.tallyVerified),
  },
  rosterMatch: {
    houseRosterSize: houseRoster.length,
    houseMatchedProfiles: matchedHouseIds.size,
    houseMatchRatePct: +((matchedHouseIds.size / houseRoster.length) * 100).toFixed(2),
    senateRosterSize: senateRoster.length,
    senateMatchedProfiles: matchedSenateIds.size,
    senateMatchRatePct: +((matchedSenateIds.size / senateRoster.length) * 100).toFixed(2),
    fullDatasetMatchRatePct: +(((matchedHouseIds.size + matchedSenateIds.size) / (houseRoster.length + senateRoster.length)) * 100).toFixed(2),
  },
  midSessionTransitions: [
    ...Object.entries(DEPARTED_HOUSE).map(([name, why]) => "House " + name + ": " + why),
    ...Object.entries(DEPARTED_SENATE).map(([name, why]) => "Senate " + name + ": " + why),
    "House Bailey disambiguation: 2025 roll calls list sole Rep. Bailey as 'Bailey' (Willie Bailey, HD 49); after Perry Bailey (HD 23) won the late-2025 special election, 2026 roll calls distinguish 'Bailey (23rd)' and 'Bailey (49th)'.",
    "Speaker Jason White (HD 48, white_ms) votes on House roll calls as 'Mr. Speaker'.",
  ],
  sample: auditSample,
};

fs.writeFileSync(path.join(ROOT, "db/ms-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "db/ms-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

console.log("Built db/ms-legislature-votes.json & db/ms-legislature-audit.json:");
console.log(JSON.stringify({ summary: auditOut.summary, rosterMatch: auditOut.rosterMatch }, null, 2));
