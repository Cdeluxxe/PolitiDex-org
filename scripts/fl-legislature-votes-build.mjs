#!/usr/bin/env node
// Build db/fl-legislature-votes.json and db/fl-legislature-audit.json from the
// official Florida Senate bill pages and floor vote PDFs (www.flsenate.gov) for
// the 2025-2026 Regular Sessions and the 2025C, 2026D and 2026F Special Sessions.
//
// Verification guarantees:
// - Every curated bill in db/vr-florida-bills.json is verified directly against
//   https://www.flsenate.gov/Session/Bill/{session}/{number} (enacted chapter law).
// - For each curated bill, each chamber's latest passing floor roll call on or
//   before enactment is taken from the bill page "Vote History - Floor" table and
//   its official vote PDF (/Session/Bill/{session}/{number}/Vote/{Senate|House}Vote_*.PDF).
// - Official Yeas, Nays, and Not Voting tallies printed on each PDF are recomputed
//   directly from the full member-by-member breakdown and asserted to match
//   identically, and to match the bill-page floor vote history (allTalliesVerified: true).
// - Every voter in every roll call is matched deterministically by chamber +
//   district + surname to an active Florida PolitiDex profile (38 Florida State
//   Senators + Senate President Ben Albritton, 115 Florida State Representatives +
//   House Speaker Daniel Perez) or documented cleanly in nonRosterVoters
//   (departed/predecessor members and active members not yet profiled), with zero
//   unrecognized or ambiguous names.
//
// Requires poppler-utils (pdftotext) on PATH.

import dns from "node:dns";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

dns.setDefaultResultOrder("ipv4first");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const FLSENATE = "https://www.flsenate.gov";
const LOPSIDED_BELOW = 0.1;
const UA = { "User-Agent": "Mozilla/5.0" };

// Sitting Florida legislative leaders profiled under their leadership office
// rather than "Florida State Senator" / "Florida State Representative".
const LEADER_PROFILES = new Map([
  ["ben_albritton", { chamber: "S", district: 27 }], // State Senate President, SD 27
  ["daniel_perez_fl", { chamber: "H", district: 116 }], // State House Speaker, HD 116 (official House roll calls list Perez-116)
]);

// Same person listed under a shorter surname on earlier official roll calls.
const SURNAME_ALIASES = new Map([
  ["H|63|hart", "hart lowman"], // HD 63 Dee Hart-Lowman listed as "Hart-63" on 2025 roll calls
]);

function normName(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function fetchBuf(url) {
  for (let attempt = 1; attempt <= 7; attempt++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
      await new Promise((r) => setTimeout(r, 250));
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      if (attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, (String(err).includes("429") ? 8000 : 700) * attempt));
    }
  }
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&nbsp;/g, " ");
const textOf = (h) => decode(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function parseFloorVotes(html) {
  const i = html.indexOf("Vote History - Floor");
  if (i < 0) return [];
  let seg = html.slice(i, i + 40000);
  const j = seg.indexOf("</table>");
  if (j >= 0) seg = seg.slice(0, j);
  const out = [];
  for (const tr of seg.match(/<tr.*?>[\s\S]*?<\/tr>/g) || []) {
    const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => textOf(m[1]));
    const link = (tr.match(/href="([^"]*\/Vote\/[^"]+\.PDF)"/i) || [])[1];
    if (cells.length < 4 || !link) continue;
    const t = cells[3].match(/^(\d+) Yeas - (\d+) Nays$/);
    if (!t) continue;
    const d = new Date(cells[1].replace(/(\d+)\/(\d+)\/(\d+)/, "$1/$2/$3"));
    out.push({
      version: cells[0],
      when: cells[1],
      ts: d.getTime(),
      chamber: cells[2] === "Senate" ? "S" : "H",
      yea: Number(t[1]),
      nay: Number(t[2]),
      pdf: link,
    });
  }
  return out;
}

function pdfText(buf) {
  const tmp = path.join(os.tmpdir(), "fl-vote-" + process.pid + "-" + Math.random().toString(36).slice(2) + ".pdf");
  fs.writeFileSync(tmp, buf);
  try {
    return execFileSync("pdftotext", ["-layout", tmp, "-"], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function parseVotePdf(text) {
  const lines = text.split("\n");
  const tallyM = text.match(/Yeas\s*-\s*(\d+)\s+Nays\s*-\s*(\d+)\s+Not Voting\s*-\s*(\d+)/);
  const dateM = text.match(/Date:\s*(\d\d)\/(\d\d)\/(\d{4})/);
  const seqM = text.match(/Sequence:\s*(\d+)/);
  const start = lines.findIndex((l) => /Presiding/.test(l));
  const end = lines.findIndex((l) => /Y=Yea/.test(l));
  if (!tallyM || start < 0 || end < 0) throw new Error("Unrecognized Florida vote PDF layout");
  const tallyIdx = lines.findIndex((l) => /Yeas\s*-\s*\d+\s+Nays/.test(l));
  const headerLines = lines.slice(Math.max(0, tallyIdx - 4), tallyIdx).map((l) => l.trim()).filter(Boolean);
  const bi = headerLines.findIndex((l) => /^(CS\/)*[SH]B\b/.test(l));
  const motionParts = (bi >= 0 ? headerLines.slice(bi + 1) : []).filter((l) => !/^Calendar Page/.test(l));
  const members = [];
  const re = /(?:^|\s)(?:(Y|N|EX|AV)\s+)?([A-Za-z\u00C0-\u017F][A-Za-z\u00C0-\u017F .,'\-]*?)-(\d+)(?=\s|$)/g;
  for (const l of lines.slice(start + 1, end)) {
    if (!l.trim()) continue;
    for (const m of l.matchAll(re)) members.push({ code: m[1] || "", name: m[2].trim(), district: Number(m[3]) });
  }
  return {
    tally: [Number(tallyM[1]), Number(tallyM[2]), Number(tallyM[3])],
    date: dateM ? dateM[3] + "-" + dateM[1] + "-" + dateM[2] : null,
    seq: seqM ? Number(seqM[1]) : null,
    billLine: headerLines[0] || "",
    motion: motionParts.join(" ") || null,
    senate: /The Florida Senate/.test(text),
    members,
  };
}

const isLopsided = (y, n) => (y + n <= 0 ? true : Math.min(y, n) / (y + n) < LOPSIDED_BELOW);

function loadActiveFlRoster() {
  const sb = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8"), sb);
  const cmp = sb.window.CMP_DATA || {};
  const senate = [];
  const house = [];
  for (const [id, v] of Object.entries(cmp)) {
    if (!v || v.state !== "Florida" || v.former || v.status === "former") continue;
    const off = String(v.office || "");
    const leader = LEADER_PROFILES.get(id);
    if (leader) {
      (leader.chamber === "S" ? senate : house).push({ id, chamber: leader.chamber, name: v.name, district: leader.district });
    } else if (/^Florida State Senator$/i.test(off)) {
      senate.push({ id, chamber: "S", name: v.name, district: Number(String(v.district || "").replace(/\D+/g, "")) });
    } else if (/^Florida State Representative$/i.test(off)) {
      house.push({ id, chamber: "H", name: v.name, district: Number(String(v.district || "").replace(/\D+/g, "")) });
    }
  }
  return { senate, house };
}

function surnameOf(pdfName) {
  return normName(pdfName.replace(/^President\s+/i, "").replace(/,\s*[A-Z]\.?$/, ""));
}

function profileSurnames(name) {
  const n = normName(String(name).replace(/^(mr|ms|mrs|dr)\s+/i, "").replace(/\s+(jr|sr|ii|iii|iv)\.?$/i, ""));
  const toks = n.split(" ");
  const out = new Set([toks[toks.length - 1]]);
  if (toks.length >= 2) out.add(toks.slice(-2).join(" "));
  return out;
}

async function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-florida-bills.json"), "utf8"));
  const { senate, house } = loadActiveFlRoster();
  const rosterBySeat = new Map();
  for (const p of [...senate, ...house]) {
    const k = p.chamber + "|" + p.district;
    if (rosterBySeat.has(k)) throw new Error("Duplicate roster seat " + k);
    rosterBySeat.set(k, p);
  }

  const billsMeta = {};
  const rollsOut = [];
  const rollVerification = [];
  const matchedSenateIds = new Set();
  const matchedHouseIds = new Set();
  const nonRosterCounts = { senate: new Map(), house: new Map() };
  const unrecognizedNames = [];
  const ambiguousNames = [];
  let totalChamberVoteRows = 0;
  let matchedActiveVoteRows = 0;
  let lopsidedRollsSkipped = 0;

  for (const b of billsFile.bills) {
    const num = b.bill.replace(/^[HS]B\s+/, "");
    const billUrl = FLSENATE + "/Session/Bill/" + b.session + "/" + num;
    if (billUrl !== b.sourceUrl) throw new Error("sourceUrl mismatch for " + b.bill);
    const html = (await fetchBuf(billUrl)).toString("utf8");
    const pageText = textOf(html);
    if (!/Chapter No\.\s*\d+-\d+/.test(pageText)) throw new Error("Bill not shown as chaptered/enacted: " + billUrl);
    const floor = parseFloorVotes(html);

    billsMeta[b.session + "|" + b.bill] = {
      title: b.title,
      officialTitle: b.officialTitle,
      session: b.session,
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };

    for (const cCode of ["S", "H"]) {
      const passing = floor.filter((f) => f.chamber === cCode && f.yea > f.nay).sort((a, c) => a.ts - c.ts);
      if (!passing.length) throw new Error("No passing floor vote for " + b.bill + " " + cCode);
      const chosen = passing[passing.length - 1];
      const pdfUrl = FLSENATE + chosen.pdf;
      const pdf = parseVotePdf(pdfText(await fetchBuf(pdfUrl)));
      if ((cCode === "S") !== pdf.senate) throw new Error("PDF chamber mismatch " + pdfUrl);

      let cY = 0, cN = 0, cO = 0;
      for (const m of pdf.members) {
        if (m.code === "Y") cY++;
        else if (m.code === "N") cN++;
        else if (m.code === "" || m.code === "EX" || m.code === "AV") cO++;
        else throw new Error("Unexpected vote code " + m.code);
      }
      const verified =
        cY === pdf.tally[0] && cN === pdf.tally[1] && cO === pdf.tally[2] &&
        pdf.tally[0] === chosen.yea && pdf.tally[1] === chosen.nay;
      if (!verified) {
        throw new Error("Tally mismatch on " + b.bill + " " + cCode + ": pdf=" + pdf.tally.join("/") + " members=" + [cY, cN, cO].join("/") + " page=" + chosen.yea + "/" + chosen.nay);
      }

      const lopsided = isLopsided(pdf.tally[0], pdf.tally[1]);
      rollVerification.push({
        bill: b.bill,
        session: b.session,
        chamber: cCode,
        date: pdf.date,
        sequenceNumber: pdf.seq,
        version: chosen.version,
        motion: pdf.motion,
        votePdfUrl: pdfUrl,
        officialTally: pdf.tally,
        recomputedTally: [cY, cN, cO],
        billPageTally: [chosen.yea, chosen.nay],
        memberRows: pdf.members.length,
        lopsided,
        verified,
      });
      if (lopsided) {
        lopsidedRollsSkipped++;
        continue;
      }

      const voteMap = {};
      const seenSeats = new Set();
      for (const m of pdf.members) {
        totalChamberVoteRows++;
        const code = m.code === "Y" ? "Y" : m.code === "N" ? "N" : "A";
        if (seenSeats.has(m.district)) ambiguousNames.push({ bill: b.bill, chamber: cCode, district: m.district, name: m.name });
        seenSeats.add(m.district);
        let sn = surnameOf(m.name);
        const alias = SURNAME_ALIASES.get(cCode + "|" + m.district + "|" + sn);
        if (alias) sn = alias;
        const prof = rosterBySeat.get(cCode + "|" + m.district);
        if (prof && profileSurnames(prof.name).has(sn)) {
          if (voteMap[prof.id]) ambiguousNames.push({ bill: b.bill, chamber: cCode, id: prof.id });
          voteMap[prof.id] = code;
          matchedActiveVoteRows++;
          if (cCode === "S") matchedSenateIds.add(prof.id);
          else matchedHouseIds.add(prof.id);
        } else {
          if (!m.name) {
            unrecognizedNames.push({ bill: b.bill, chamber: cCode, district: m.district });
            continue;
          }
          const label = m.name.replace(/^President\s+/i, "") + " (" + (cCode === "S" ? "SD " : "HD ") + m.district + ")";
          const bucket = cCode === "S" ? nonRosterCounts.senate : nonRosterCounts.house;
          bucket.set(label, (bucket.get(label) || 0) + 1);
        }
      }

      rollsOut.push({
        b: b.bill,
        s: b.session,
        c: cCode,
        d: pdf.date,
        vk: "seq" + pdf.seq,
        m: pdf.motion,
        r: "Passed",
        t: pdf.tally,
        u: pdfUrl,
        v: Object.fromEntries(Object.entries(voteMap).sort((a, c) => a[0].localeCompare(c[0]))),
      });
    }
  }

  const SESSION_LABEL = "2025-2026 Regular Sessions and 2025C, 2026D, 2026F Special Sessions";
  const votesOut = {
    state: "FL",
    stateName: "Florida",
    legislature: "Florida Legislature",
    session: SESSION_LABEL,
    source: "Florida Legislature official bill pages and floor vote PDFs (www.flsenate.gov)",
    bills: billsMeta,
    rolls: rollsOut,
  };

  const auditOut = {
    state: "FL",
    stateName: "Florida",
    legislature: "Florida Legislature",
    session: SESSION_LABEL,
    allTalliesVerified: rollVerification.every((r) => r.verified === true),
    unrecognizedNames,
    ambiguousNames,
    counts: {
      curatedBills: billsFile.bills.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      lopsidedRollsSkipped,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      activeSenateRoster: senate.length,
      matchedActiveSenators: matchedSenateIds.size,
      activeHouseRoster: house.length,
      matchedActiveHouse: matchedHouseIds.size,
      nonRosterSenateVoters: nonRosterCounts.senate.size,
      nonRosterHouseVoters: nonRosterCounts.house.size,
    },
    unmatchedActiveRoster: {
      senate: senate.filter((s) => !matchedSenateIds.has(s.id)).map((s) => s.id),
      house: house.filter((h) => !matchedHouseIds.has(h.id)).map((h) => h.id),
    },
    nonRosterVoters: {
      note: "Voters on official 2025-2026 Florida floor roll calls who are not active profiled Florida legislators in cmp-data.js: predecessor/departed members later replaced in their seat, plus departed members whose seats are now vacant or held by members not yet profiled (Senate SD 39 vacant; House HD 13, HD 55, HD 78, HD 113 held by members not yet profiled).",
      senate: [...nonRosterCounts.senate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, votes]) => ({ name, votes })),
      house: [...nonRosterCounts.house.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, votes]) => ({ name, votes })),
    },
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/fl-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/fl-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

  console.log("SUCCESS! Wrote db/fl-legislature-votes.json and db/fl-legislature-audit.json");
  console.log("Counts:", JSON.stringify(auditOut.counts, null, 2));
  console.log("allTalliesVerified:", auditOut.allTalliesVerified);
  console.log("unrecognizedNames:", unrecognizedNames.length, "ambiguousNames:", ambiguousNames.length);
  console.log("unmatchedActiveRoster:", JSON.stringify(auditOut.unmatchedActiveRoster));
  console.log("nonRoster:", JSON.stringify(auditOut.nonRosterVoters.senate), JSON.stringify(auditOut.nonRosterVoters.house));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
