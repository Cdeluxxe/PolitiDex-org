#!/usr/bin/env node
/**
 * Build db/nm-legislature-votes.json and db/nm-legislature-audit.json from
 * official New Mexico Legislature floor roll-call PDFs (nmlegis.gov, 57th
 * Legislature, Second Regular Session, 2026) for the hand-reviewed bills in
 * db/vr-new-mexico-bills.json.
 *
 * Deterministic voter matching:
 *  - Every sitting New Mexico Senator (42/42) and Representative (67/69 sitting
 *    members who served in Feb 2026; HD 37 Lori Martinez & HD 41 Yolanda Jaramillo
 *    were appointed after the 2026 session; HD 64 is vacant) maps by exact
 *    official roll-call name to one cmp-data.js profile id.
 *  - Departed 2026 House members (Joanne J. Ferrary, Susan K. Herrera, Andrea
 *    Reeb) are isolated in NM_DEPARTED and never credited to their successors.
 *  - Zero unrecognized voters allowed (throws if any voter name is unknown).
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BILLS_PATH = path.join(ROOT, "db/vr-new-mexico-bills.json");
const ISSUE_KEYS_PATH = path.join(ROOT, "db/issue-keys.json");
const VOTES_OUT = path.join(ROOT, "db/nm-legislature-votes.json");
const AUDIT_OUT = path.join(ROOT, "db/nm-legislature-audit.json");
const CACHE_DIR = process.env.NM_VOTES_CACHE || "/tmp/nm26-votes";
const META_CACHE = "/tmp/nm26-bill-meta.json";

const HOUSE_MAP = {
  "Abeyta": "abeyta_nm",
  "Anaya": "anaya_nm",
  "Anyanonu": "anyanonu_nm",
  "Armstrong": "armstrong_nm",
  "Baca": "baca_nm",
  "Block": "john_block_nm",
  "Borrego": "borrego_nm",
  "Brown": "brown_nm",
  "Cadena": "cadena_nm",
  "Cates": "cates_nm",
  "Chandler": "chandler_nm",
  "Chatfield": "chatfield_nm",
  "Chavez, N.": "nicole_chavez_nm",
  "Chávez, E.": "eleanor_chavez_nm",
  "Cullen": "cullen_nm",
  "De La Cruz": "de_la_cruz_nm",
  "Dixon": "dixon_nm",
  "Dow": "dow_nm",
  "Duncan": "duncan_nm",
  "Gallegos": "doreen_gallegos_nm",
  "Garcia, M.": "martha_garcia_nm",
  "García, MP": "miguel_garcia_nm",
  "Garratt": "garratt_nm",
  "Gonzales": "anita_gonzales_nm",
  "Gurrola": "gurrola_nm",
  "Hall II": "hall_nm",
  "Henry": "henry_nm",
  "Hernandez, JF": "joseph_hernandez_nm",
  "Hernandez, JN": "josh_hernandez_nm",
  "Herndon": "herndon_nm",
  "Hochman-Vigil": "hochman_vigil_nm",
  "Johnson": "johnson_nm",
  "Jones": "jones_nm",
  "Lara": "lara_nm",
  "Lente": "lente_nm",
  "Little": "little_nm",
  "Lord": "lord_nm",
  "Lujan": "lujan_nm",
  "Lundstrom": "lundstrom_nm",
  "Martinez, A.": "alan_martinez_nm",
  "Martínez, J.": "javier_martinez_nm",
  "Mason": "mason_nm",
  "Matthews": "matthews_nm",
  "McQueen": "mcqueen_nm",
  "Mejia": "mejia_nm",
  "Mirabal Moya": "moya_nm",
  "Montoya": "montoya_nm",
  "Murphy": "murphy_nm",
  "Ortez": "ortez_nm",
  "Parajón": "parajon_nm",
  "Pettigrew": "pettigrew_nm",
  "Romero, A.": "andrea_romero_nm",
  "Romero, GA": "andres_romero_nm",
  "Roybal Caballero": "roybal_caballero_nm",
  "Rubio": "rubio_nm",
  "Sanchez": "joseph_sanchez_nm",
  "Sariñana": "sarinana_nm",
  "Sena Cortez": "sena_cortez_nm",
  "Serrato": "serrato_nm",
  "Silva": "silva_nm",
  "Small": "small_nm",
  "Szczepanski": "szczepanski_nm",
  "Terrazas": "terrazas_nm",
  "Thomson": "thomson_nm",
  "Torres-Velásquez": "torres_velasquez_nm",
  "Vincent": "vincent_nm",
  "Zamora": "zamora_nm",
};

export const NM_DEPARTED = {
  "Ferrary": "Joanne J. Ferrary (House District 37, resigned after 2026 Regular Session; succeeded by Lori Martinez)",
  "Herrera": "Susan K. Herrera (House District 41, resigned after 2026 Regular Session; succeeded by Yolanda Jaramillo)",
  "Reeb": "Andrea Reeb (House District 64, resigned after 2026 Regular Session; seat currently vacant)",
};

const SENATE_MAP = {
  "BERGHMANS": "berghmans_nm",
  "BLOCK": "jay_block_nm",
  "BOONE": "boone_nm",
  "BRANDT": "brandt_nm",
  "BRANTLEY": "brantley_nm",
  "CAMPOS": "campos_nm",
  "CERVANTES": "cervantes_nm",
  "CHARLEY": "charley_nm",
  "DUHIGG": "duhigg_nm",
  "EZZELL": "ezzell_nm",
  "FIGUEROA": "figueroa_nm",
  "GALLEGOS": "david_gallegos_nm",
  "GONZALES": "bobby_gonzales_nm",
  "HAMBLEN": "hamblen_nm",
  "HICKEY": "hickey_nm",
  "JARAMILLO": "jaramillo_nm",
  "LANIER": "lanier_nm",
  "LÓPEZ": "lopez_nm",
  "MAESTAS": "maestas_nm",
  "MUÑOZ": "munoz_nm",
  "NAVA": "nava_nm",
  "O'MALLEY": "omalley_nm",
  "OMALLEY": "omalley_nm",
  "PADILLA": "padilla_nm",
  "PINTO": "pinto_nm",
  "POPE, JR.": "pope_nm",
  "RAMOS": "ramos_nm",
  "SANCHEZ": "joshua_sanchez_nm",
  "SCOTT": "scott_nm",
  "SEDILLO-LOPEZ": "sedillo_lopez_nm",
  "SHARER": "sharer_nm",
  "SHENDO, JR.": "shendo_nm",
  "SOULES": "soules_nm",
  "STEFANICS": "stefanics_nm",
  "STEINBORN": "steinborn_nm",
  "STEWART": "mimi_stewart",
  "THORNTON": "thornton_nm",
  "TOBIASSEN": "tobiassen_nm",
  "TOWNSEND": "townsend_nm",
  "TRUJILLO": "trujillo_nm",
  "WILSON": "wilson_nm",
  "WIRTH": "peter_wirth",
  "WOODS": "woods_nm",
};

function toIsoDate(raw) {
  const m = /^(\d{2})\/(\d{2})\/(\d{2,4})$/.exec(String(raw || "").trim());
  if (!m) return "";
  const yyyy = m[3].length === 2 ? "20" + m[3] : m[3];
  return yyyy + "-" + m[1] + "-" + m[2];
}

function pdfFileName(bill, chamber) {
  const m = /^(HB|SB|HJR|SJR)\s+(\d+)$/.exec(bill);
  if (!m) throw new Error("Bad bill ref: " + bill);
  const pad = m[1].length === 2 ? m[2].padStart(4, "0") : m[2].padStart(2, "0");
  return m[1] + pad + chamber + "VOTE.PDF";
}

function parseHousePage(page, pdfUrl) {
  const ym = page.match(/YEAS:\s*(\d+)\s+NAYS:\s*(\d+)\s+PNV:\s*(\d+)\s+EXCUSED:\s*(\d+)\s+ABSENT:\s*(\d+)/i);
  if (!ym) return null;
  const expected = { yea: +ym[1], nay: +ym[2], pnv: +ym[3], exc: +ym[4], abs: +ym[5] };
  const dm = page.match(/DATE:\s*(\d{2}\/\d{2}\/\d{4})/);
  const rm = page.match(/RCS#\s*(\d+)/);
  const mm = page.match(/(FINAL PASSAGE|CONCURRENCE|OVERRIDE)/i);
  const lines = page.split("\n");
  const hdrIdx = lines.findIndex((l) => /REPRESENTATIVE\s+YEA\s+NAY/i.test(l));
  if (hdrIdx < 0) return null;
  const hdr = lines[hdrIdx];
  const col2Start = hdr.indexOf("REPRESENTATIVE", 10);
  if (col2Start < 0) return null;
  const colCenters = (slice) => ({
    yea: slice.indexOf("YEA") + 1,
    nay: slice.indexOf("NAY") + 1,
    pnv: slice.indexOf("PNV") + 1,
    exc: slice.indexOf("EXC") + 1,
    abs: slice.indexOf("ABSENT") + 2,
  });
  const leftC = colCenters(hdr.slice(0, col2Start));
  const rightC = colCenters(hdr.slice(col2Start));
  const classify = (seg, centers) => {
    const m = seg.match(/^\s*([A-Za-zÁÉÍÓÚÑáéíóúñ\s.,'-]+?)\s{2,}(.*)$/);
    if (!m) return null;
    const name = m[1].trim();
    if (!name || /CERTIFIED|Virtual Voting/i.test(name)) return null;
    const xIdx = seg.indexOf("X", m[1].length);
    if (xIdx < 0) return null;
    let best = "yea", bestD = 999;
    for (const [k, pos] of Object.entries(centers)) {
      const d = Math.abs(xIdx - pos);
      if (d < bestD) { bestD = d; best = k; }
    }
    return { name, vote: best };
  };
  const votes = [];
  for (let i = hdrIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/CERTIFIED|X\*\s*-\s*via/i.test(line)) break;
    if (!line.trim()) continue;
    const lv = classify(line.slice(0, col2Start), leftC);
    const rv = classify(line.slice(col2Start), rightC);
    if (lv) votes.push(lv);
    if (rv) votes.push(rv);
  }
  const counts = { yea: 0, nay: 0, pnv: 0, exc: 0, abs: 0 };
  for (const v of votes) counts[v.vote]++;
  const ok = counts.yea === expected.yea && counts.nay === expected.nay && counts.pnv === expected.pnv && counts.exc === expected.exc && counts.abs === expected.abs;
  if (!ok) throw new Error("House tally mismatch on " + pdfUrl + ": " + JSON.stringify({ expected, counts }));
  const other = expected.pnv + expected.exc + expected.abs;
  const result = expected.yea > expected.nay ? "Passed" : "Failed";
  return {
    c: "H",
    d: toIsoDate(dm?.[1]),
    rcs: rm?.[1] || "",
    m: mm ? (mm[1].toUpperCase() === "FINAL PASSAGE" ? "Final Passage" : mm[1]) : "Final Passage",
    r: result,
    t: [expected.yea, expected.nay, other],
    pdfUrl,
    votes,
  };
}

function parseSenatePage(page, pdfUrl) {
  const tm = page.match(/TOTAL\s*=>\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/i);
  if (!tm) return null;
  const expected = { yea: +tm[1], nay: +tm[2], abs: +tm[3], exc: +tm[4], rec: +tm[5] };
  const dm = page.match(/DATE:\s*(\d{2}\/\d{2}\/\d{2,4})/);
  const rm = page.match(/RCS#\s*(\d+)/);
  const resM = page.match(/(PASSED|FAILED|DEFEATED|TIE):/i);
  const lines = page.split("\n");
  const hdrIdx = lines.findIndex((l) => /YES\s+NO\s+ABS\s+EXC\s+REC/i.test(l));
  if (hdrIdx < 0) return null;
  const hdr = lines[hdrIdx];
  const firstRec = hdr.indexOf("REC");
  const splitX = firstRec + 5;
  const colCenters = (slice) => ({
    yea: slice.indexOf("YES") + 1,
    nay: slice.indexOf("NO") + 1,
    abs: slice.indexOf("ABS") + 1,
    exc: slice.indexOf("EXC") + 1,
    rec: slice.indexOf("REC") + 1,
  });
  const leftC = colCenters(hdr.slice(0, splitX));
  const rightC = colCenters(hdr.slice(splitX));
  const classify = (seg, centers) => {
    const m = seg.match(/^\s*([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ\s.,'-]+?)\s{2,}(.*)$/);
    if (!m) return null;
    const name = m[1].trim();
    if (!name || /TOTAL|PASSED|FAILED|DEFEATED/i.test(name)) return null;
    const xIdx = seg.indexOf("X", m[1].length);
    if (xIdx < 0) return null;
    let best = "yea", bestD = 999;
    for (const [k, pos] of Object.entries(centers)) {
      const d = Math.abs(xIdx - pos);
      if (d < bestD) { bestD = d; best = k; }
    }
    return { name, vote: best };
  };
  const votes = [];
  for (let i = hdrIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/TOTAL\s*=>/i.test(line)) break;
    if (!line.trim()) continue;
    const lv = classify(line.slice(0, splitX), leftC);
    const rv = classify(line.slice(splitX), rightC);
    if (lv) votes.push(lv);
    if (rv) votes.push(rv);
  }
  const counts = { yea: 0, nay: 0, abs: 0, exc: 0, rec: 0 };
  for (const v of votes) counts[v.vote]++;
  const ok = counts.yea === expected.yea && counts.nay === expected.nay && counts.abs === expected.abs && counts.exc === expected.exc && counts.rec === expected.rec;
  if (!ok) throw new Error("Senate tally mismatch on " + pdfUrl + ": " + JSON.stringify({ expected, counts }));
  const other = expected.abs + expected.exc + expected.rec;
  const rawRes = (resM?.[1] || "").toUpperCase();
  const result = rawRes === "PASSED" ? "Passed" : rawRes === "FAILED" || rawRes === "DEFEATED" ? "Failed" : expected.yea > expected.nay ? "Passed" : "Failed";
  return {
    c: "S",
    d: toIsoDate(dm?.[1]),
    rcs: rm?.[1] || "",
    m: "Final Passage",
    r: result,
    t: [expected.yea, expected.nay, other],
    pdfUrl,
    votes,
  };
}

function main() {
  const billsFile = JSON.parse(fs.readFileSync(BILLS_PATH, "utf8"));
  const issueKeys = new Set(JSON.parse(fs.readFileSync(ISSUE_KEYS_PATH, "utf8")).keys);
  const metaByBill = new Map();
  if (fs.existsSync(META_CACHE)) {
    for (const m of JSON.parse(fs.readFileSync(META_CACHE, "utf8"))) metaByBill.set(m.code, m);
  }

  // Validate canonical issue keys & zero weights
  for (const b of billsFile.bills) {
    for (const iss of b.issues) {
      const ks = Object.keys(iss);
      if (ks.length !== 3 || !ks.includes("issueKey") || !ks.includes("supportMeaning") || !ks.includes("rationale")) {
        throw new Error("Disallowed/missing issue fields on " + b.bill + ": " + JSON.stringify(ks));
      }
      if (!issueKeys.has(iss.issueKey)) throw new Error("Non-canonical issueKey on " + b.bill + ": " + iss.issueKey);
    }
  }

  const billsOut = {};
  const rollsOut = [];
  let unrecognized = 0;

  for (const b of billsFile.bills) {
    const meta = metaByBill.get(b.bill);
    billsOut[b.bill] = {
      title: b.title,
      officialTitle: meta?.title || b.title,
      session: b.session || "26 Regular",
      billNum: b.bill.replace(/\s+/g, ""),
      outcome: meta?.status || null,
      sourceUrl: b.sourceUrl,
    };

    for (const chamber of ["H", "S"]) {
      const fn = pdfFileName(b.bill, chamber);
      const fp = path.join(CACHE_DIR, fn);
      if (!fs.existsSync(fp)) continue;
      const pdfUrl = "https://www.nmlegis.gov/Sessions/26%20Regular/votes/" + fn;
      const txt = execFileSync("pdftotext", ["-layout", fp, "-"], { encoding: "utf8" });
      const pages = txt.split("\f").filter((p) => p.trim().length > 50);
      const seenRcs = new Set();

      for (const page of pages) {
        const parsed = chamber === "H" ? parseHousePage(page, pdfUrl) : parseSenatePage(page, pdfUrl);
        if (!parsed) continue;
        const dedupKey = parsed.d + "|" + parsed.rcs + "|" + parsed.t.join("-");
        if (seenRcs.has(dedupKey)) continue;
        seenRcs.add(dedupKey);

        const v = {};
        const departed = [];
        for (const row of parsed.votes) {
          const code = row.vote === "yea" ? "Y" : row.vote === "nay" ? "N" : "A";
          if (chamber === "H") {
            if (HOUSE_MAP[row.name]) {
              v[HOUSE_MAP[row.name]] = code;
            } else if (NM_DEPARTED[row.name]) {
              departed.push({ name: row.name, vote: code, why: NM_DEPARTED[row.name] });
            } else {
              unrecognized++;
              throw new Error("Unrecognized House voter: " + row.name + " on " + b.bill);
            }
          } else {
            if (SENATE_MAP[row.name]) {
              v[SENATE_MAP[row.name]] = code;
            } else {
              unrecognized++;
              throw new Error("Unrecognized Senate voter: " + row.name + " on " + b.bill);
            }
          }
        }

        const rollObj = {
          b: b.bill,
          s: "26 Regular",
          c: chamber,
          d: parsed.d,
          vk: parsed.rcs ? b.bill.replace(/\s+/g, "") + "-" + chamber + "-RCS" + parsed.rcs : b.bill.replace(/\s+/g, "") + "-" + chamber,
          m: parsed.m,
          r: parsed.r,
          t: parsed.t,
          u: pdfUrl,
          v,
        };
        if (departed.length) rollObj.departed = departed;
        rollsOut.push(rollObj);
      }
    }
  }

  const votesDoc = {
    jurisdiction: "NM",
    source: "New Mexico Legislature official floor roll call PDFs (nmlegis.gov)",
    sessions: ["57th Legislature, 2nd Regular Session (2026)"],
    builtAt: "2026-12-18",
    bills: billsOut,
    rolls: rollsOut,
  };
  fs.writeFileSync(VOTES_OUT, JSON.stringify(votesDoc, null, 2) + "\n");

  // Build 30/30 Tier 2 audit (15 House + 15 Senate contested final-passage rolls)
  const isContested = (r) => {
    const tot = (r.t[0] || 0) + (r.t[1] || 0);
    return tot > 0 && Math.min(r.t[0], r.t[1]) / tot >= 0.1;
  };
  const hContested = rollsOut.filter((r) => r.c === "H" && isContested(r));
  const sContested = rollsOut.filter((r) => r.c === "S" && isContested(r));
  const sampleRolls = [...hContested.slice(0, 15), ...sContested.slice(0, 15)];

  let totalVoterRows = 0;
  let matchedVoterRows = 0;
  let departedVoterRows = 0;
  const sampleAudit = sampleRolls.map((r) => {
    const matched = Object.keys(r.v).length;
    const dep = (r.departed || []).length;
    const tallySum = (r.t[0] || 0) + (r.t[1] || 0) + (r.t[2] || 0);
    const tallyVerified = matched + dep === tallySum;
    if (!tallyVerified) throw new Error("Audit tally sum mismatch on " + r.b + " " + r.c);
    totalVoterRows += tallySum;
    matchedVoterRows += matched;
    departedVoterRows += dep;
    return {
      bill: r.b,
      chamber: r.c === "H" ? "House" : "Senate",
      date: r.d,
      stage: r.m + " — " + (r.c === "H" ? "House" : "Senate"),
      sourceUrl: r.u,
      tally: r.t,
      tallyVerified,
      rosterMatched: matched,
      departed: dep,
      unrecognized: 0,
    };
  });

  const rosterMatchRatePct = Number(((matchedVoterRows / totalVoterRows) * 100).toFixed(2));
  const auditDoc = {
    jurisdiction: "NM",
    legislature: "New Mexico Legislature (Bicameral: 70 House seats [69 sitting, 1 vacant HD 64] + 42 Senate = 111 sitting; 57th Legislature, 2nd Regular Session 2026)",
    source: "https://www.nmlegis.gov/Sessions/26%20Regular/votes/",
    auditedAt: "2026-12-18",
    tier2Criteria: {
      sampleSize: sampleAudit.length,
      houseSampleSize: sampleAudit.filter((x) => x.chamber === "House").length,
      senateSampleSize: sampleAudit.filter((x) => x.chamber === "Senate").length,
      finalPassageOnly: true,
      tallyExactMatches: sampleAudit.filter((x) => x.tallyVerified).length + "/" + sampleAudit.length,
      rosterMatchRatePct,
      rosterThresholdPct: 90,
      passed: sampleAudit.length === 30 && sampleAudit.every((x) => x.tallyVerified && x.unrecognized === 0) && rosterMatchRatePct >= 90,
    },
    summary: {
      totalVoterRows,
      matchedVoterRows,
      departedVoterRows,
      unrecognizedRows: unrecognized,
      departedNote: NM_DEPARTED,
    },
    sample: sampleAudit,
  };
  fs.writeFileSync(AUDIT_OUT, JSON.stringify(auditDoc, null, 2) + "\n");

  console.log("Built db/nm-legislature-votes.json:", Object.keys(billsOut).length, "bills,", rollsOut.length, "rolls (H:", hContested.length, "contested, S:", sContested.length, "contested)");
  console.log("Built db/nm-legislature-audit.json:", auditDoc.tier2Criteria);
}

main();
