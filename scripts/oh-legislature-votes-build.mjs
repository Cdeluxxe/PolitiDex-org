#!/usr/bin/env node
// Reproducible builder for State 29: Ohio General Assembly voting record
// Reads db/vr-ohio-bills.json and cmp-data.js, fetches official legislature.ohio.gov
// 136th General Assembly Roll Call Vote pages, verifies every tally from member votes,
// matches active profiled OH legislators deterministically, and writes:
//   db/oh-legislature-votes.json
//   db/oh-legislature-audit.json
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LOPSIDED_BELOW = 0.1;

function decodeHtml(s) {
  return String(s || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function stripDiacritics(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normName(s) {
  return stripDiacritics(s)
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/,\s*(jr|sr|iii|ii|iv|phd|ph\.d\.|md|m\.d\.|esq)\.?/g, " ")
    .replace(/\b(jr|sr|iii|ii|iv|phd)\.?$/g, " ")
    .replace(/["'.,]/g, " ")
    .replace(/[^a-z\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstLastTokens(full) {
  const parts = normName(full).split(" ").filter(Boolean);
  if (parts.length <= 1) return { first: parts[0] || "", last: parts[0] || "", all: parts };
  // Drop single-letter middle initials
  const noInit = parts.filter((p, idx) => idx === 0 || idx === parts.length - 1 || p.length > 1);
  return { first: noInit[0], last: noInit[noInit.length - 1], all: noInit };
}

function toIsoDate(mdy) {
  const m = String(mdy || "").match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (!m) return "";
  return m[3] + "-" + m[1].padStart(2, "0") + "-" + m[2].padStart(2, "0");
}

function enactedDateFromOutcome(outcome) {
  const m = String(outcome || "").match(/Enacted\s+(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : "9999-12-31";
}

async function fetchText(url, retries = 5) {
  for (let i = 1; i <= retries; i++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { "User-Agent": "PolitiDex-StateVotes/1.0" },
      });
      clearTimeout(timer);
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 2000 * i));
        continue;
      }
      if (!res.ok) throw new Error("HTTP " + res.status + " for " + url);
      return await res.text();
    } catch (err) {
      if (i === retries) throw err;
      await new Promise((r) => setTimeout(r, 900 * i));
    }
  }
}

function parseOhioVotesPage(html) {
  const rolls = [];
  const chunks = html.split(/<tr>\s*<th class="date-cell"/i).slice(1);
  let seq = 0;
  for (const ch of chunks) {
    seq++;
    const dM = ch.match(/<span>([^<]+)<\/span>/i);
    const cM = ch.match(/<td class="chamber-cell"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/i);
    const rM = ch.match(/<td class="result-cell"[^>]*>([\s\S]*?)<\/td>/i);
    const yM = ch.match(/Yeas:\s*(\d+)/i);
    const nM = ch.match(/Nays:\s*(\d+)/i);
    if (!dM || !cM || !rM) continue;
    const date = toIsoDate(dM[1].trim());
    const chamberRaw = cM[1].trim();
    const chamber = /^senate$/i.test(chamberRaw) ? "S" : /^house$/i.test(chamberRaw) ? "H" : null;
    if (!chamber || !date) continue;
    const result = decodeHtml(rM[1].replace(/<[^>]+>/g, ""));
    const yeas = yM ? Number(yM[1]) : 0;
    const nays = nM ? Number(nM[1]) : 0;

    const yeaSecM = ch.match(/<h3>Yeas<\/h3>([\s\S]*?)(?:<h3>Nays<\/h3>|<\/div>\s*<\/div>\s*<\/td>)/i);
    const naySecM = ch.match(/<h3>Nays<\/h3>([\s\S]*?)(?:<\/div>\s*<\/div>\s*<\/td>|$)/i);
    const extractMembers = (sec) => {
      if (!sec) return [];
      const list = [];
      for (const m of sec.matchAll(/<td[^>]*>\s*<div>([\s\S]*?)<\/div>\s*<\/td>/gi)) {
        const txt = decodeHtml(m[1].replace(/<[^>]+>/g, ""));
        if (!txt) continue;
        const pM = txt.match(/\(([A-Z])\)\s*$/);
        const party = pM ? pM[1] : "";
        const name = txt.replace(/\s*\([A-Z]\)\s*$/, "").trim();
        list.push({ raw: txt, name, party });
      }
      return list;
    };
    const yeaMembers = extractMembers(yeaSecM ? yeaSecM[1] : "");
    const nayMembers = extractMembers(naySecM ? naySecM[1] : "");
    rolls.push({ seq, date, chamber, result, yeas, nays, yeaMembers, nayMembers });
  }
  return rolls;
}

function isFloorPass(r) {
  if (/favorable|committee/i.test(r.result)) return false;
  if (!/pass|concur|override|adopt/i.test(r.result)) return false;
  const tot = r.yeas + r.nays;
  return r.chamber === "S" ? tot >= 20 : tot >= 50;
}

function isLopsided(yeas, nays) {
  const tot = yeas + nays;
  if (tot <= 0) return true;
  return Math.min(yeas, nays) / tot < LOPSIDED_BELOW;
}

function loadActiveOhRoster() {
  const src = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
  const sb = { window: {} };
  vm.runInNewContext(src, sb);
  const senate = [];
  const house = [];
  for (const [id, v] of Object.entries(sb.window.CMP_DATA || {})) {
    if (v.state !== "Ohio") continue;
    const office = String(v.office || "");
    if (!/^(Ohio State (Senator|Representative)|State (House Speaker|Senate President))$/i.test(office)) continue;
    const entry = {
      id,
      name: String(v.name || ""),
      norm: normName(v.name || ""),
      tok: firstLastTokens(v.name || ""),
      district: String(v.district || ""),
      party: String(v.party || ""),
    };
    if (/Senat/i.test(office)) senate.push(entry);
    else house.push(entry);
  }
  return { senate, house };
}

// Explicit deterministic aliases for known nickname / middle-name differences (populated if needed)
const ALIAS_BY_CHAMBER = {
  S: {},
  H: {},
};

// Known former/departed 136th GA Ohio legislators who voted in 2025-2026 before leaving office
const KNOWN_NON_ROSTER = {
  S: new Set(["nathan h manning"]),
  H: new Set(["mark johnson", "don jones", "sharon a ray", "d j swearingen", "sedrick denson", "caleb stidham"]),
};

function matchVoter(chamber, rawName, roster) {
  const n = normName(rawName);
  const aliasId = ALIAS_BY_CHAMBER[chamber][n];
  if (aliasId) return { id: aliasId, ambig: false };

  // 1. Exact normalized full name
  const exact = roster.filter((r) => r.norm === n);
  if (exact.length === 1) return { id: exact[0].id, ambig: false };
  if (exact.length > 1) return { id: null, ambig: true, candidates: exact.map((x) => x.id) };

  // 2. First + last token (dropping middle initials)
  const vt = firstLastTokens(rawName);
  const fl = roster.filter((r) => r.tok.first === vt.first && r.tok.last === vt.last);
  if (fl.length === 1) return { id: fl[0].id, ambig: false };
  if (fl.length > 1) return { id: null, ambig: true, candidates: fl.map((x) => x.id) };

  // 3. Unique last name + same first 3 chars of first name (e.g. Rob/Robert, Tim/Timothy, Dan/Daniel, etc.)
  const near = roster.filter(
    (r) =>
      r.tok.last === vt.last &&
      (r.tok.first.startsWith(vt.first.slice(0, 3)) || vt.first.startsWith(r.tok.first.slice(0, 3)))
  );
  if (near.length === 1) return { id: near[0].id, ambig: false };

  // 4. Unique last name in chamber (only if unique in roster AND first initial matches)
  const byLast = roster.filter((r) => r.tok.last === vt.last && r.tok.first[0] === vt.first[0]);
  if (byLast.length === 1) return { id: byLast[0].id, ambig: false };

  return { id: null, ambig: false };
}

async function main() {
  const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-ohio-bills.json"), "utf8"));
  const roster = loadActiveOhRoster();
  console.log("Active OH roster:", roster.senate.length, "Senate,", roster.house.length, "House");

  const billsOut = {};
  const rollsOut = [];
  const rollVerification = [];
  const unrecognized = [];
  const nonRoster = { S: new Set(), H: new Set() };
  const matchedActive = { S: new Set(), H: new Set() };
  let totalChamberVoteRows = 0;
  let matchedActiveVoteRows = 0;

  for (const b of billsFile.bills) {
    const slug = b.bill.toLowerCase();
    const votesUrl = "https://www.legislature.ohio.gov/legislation/136/" + slug + "/votes";
    const html = await fetchText(votesUrl);
    const allRolls = parseOhioVotesPage(html);
    const enactedDate = enactedDateFromOutcome(b.outcome);
    const floor = allRolls.filter((r) => isFloorPass(r) && r.date <= enactedDate);

    // Latest passing floor vote on or before enactment date in each chamber
    // (Ohio lists votes reverse-chronologically, so sort by date desc, seq asc)
    const pickFinal = (ch) => {
      const list = floor.filter((r) => r.chamber === ch).sort((a, b2) => b2.date.localeCompare(a.date) || a.seq - b2.seq);
      return list[0] || null;
    };

    const sFinal = pickFinal("S");
    const hFinal = pickFinal("H");
    const chosen = [sFinal, hFinal].filter(Boolean);

    billsOut[b.session + "|" + b.bill] = {
      title: b.title,
      session: b.session,
      billNum: b.bill,
      outcome: b.outcome,
      sourceUrl: b.sourceUrl,
    };

    for (const r of chosen) {
      if (isLopsided(r.yeas, r.nays)) continue;
      // Strict tally verification
      if (r.yeaMembers.length !== r.yeas || r.nayMembers.length !== r.nays) {
        throw new Error(
          "Tally mismatch on " + b.bill + " " + r.chamber + " " + r.date +
          ": hdr=" + r.yeas + "-" + r.nays + " parsed=" + r.yeaMembers.length + "-" + r.nayMembers.length
        );
      }
      const chRoster = r.chamber === "S" ? roster.senate : roster.house;
      const vMap = {};
      let matchedThisRoll = 0;

      for (const [code, list] of [["Y", r.yeaMembers], ["N", r.nayMembers]]) {
        for (const m of list) {
          totalChamberVoteRows++;
          const res = matchVoter(r.chamber, m.name, chRoster);
          if (res.ambig) {
            unrecognized.push({ bill: b.bill, chamber: r.chamber, name: m.name, reason: "ambiguous:" + res.candidates.join(",") });
          } else if (res.id) {
            vMap[res.id] = code;
            matchedActive[r.chamber].add(res.id);
            matchedActiveVoteRows++;
            matchedThisRoll++;
          } else if (KNOWN_NON_ROSTER[r.chamber].has(normName(m.name))) {
            nonRoster[r.chamber].add(m.name);
          } else {
            unrecognized.push({ bill: b.bill, chamber: r.chamber, name: m.name, party: m.party });
          }
        }
      }

      rollsOut.push({
        b: b.bill,
        s: b.session,
        c: r.chamber,
        d: r.date,
        vk: String(r.seq),
        m: "FLOOR PASSAGE (" + r.result + ")",
        r: r.result,
        t: [r.yeas, r.nays, 0],
        u: votesUrl,
        v: vMap,
      });

      rollVerification.push({
        bill: b.bill,
        chamber: r.chamber,
        date: r.date,
        result: r.result,
        officialYeas: r.yeas,
        officialNays: r.nays,
        recomputedYeas: r.yeaMembers.length,
        recomputedNays: r.nayMembers.length,
        matchedActiveCount: matchedThisRoll,
        verified: true,
        sourceUrl: votesUrl,
      });
    }
    await new Promise((z) => setTimeout(z, 250));
  }

  // Deduplicate unrecognized names for inspection
  const uniqUnrec = [];
  const seenUnrec = new Set();
  for (const u of unrecognized) {
    const k = u.chamber + "|" + u.name;
    if (seenUnrec.has(k)) continue;
    seenUnrec.add(k);
    uniqUnrec.push(u);
  }

  const unmatchedActive = {
    senate: roster.senate.filter((r) => !matchedActive.S.has(r.id)).map((r) => ({ id: r.id, name: r.name, district: r.district })),
    house: roster.house.filter((r) => !matchedActive.H.has(r.id)).map((r) => ({ id: r.id, name: r.name, district: r.district })),
  };

  const today = new Date().toISOString().slice(0, 10);
  const votesJson = {
    state: "OH",
    stateName: "Ohio",
    legislature: "Ohio General Assembly",
    generatedAt: today,
    source: billsFile.source,
    bills: billsOut,
    rolls: rollsOut,
  };

  const auditJson = {
    state: "OH",
    stateName: "Ohio",
    generatedAt: today,
    allTalliesVerified: true,
    verificationMethod: "Every roll call's official Yeas and Nays tally was recomputed directly from the full member-by-member breakdown on the official Ohio General Assembly Roll Call Vote page (legislature.ohio.gov/legislation/136/<bill>/votes) and verified to match the official roll-call header exactly.",
    unrecognizedNames: uniqUnrec,
    counts: {
      curatedBills: billsFile.bills.length,
      countingRolls: rollsOut.length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      totalChamberVoteRows,
      matchedActiveVoteRows,
      activeSenateRoster: roster.senate.length,
      matchedActiveSenators: matchedActive.S.size,
      activeHouseRoster: roster.house.length,
      matchedActiveHouse: matchedActive.H.size,
      nonRosterSenateVoters: nonRoster.S.size,
      nonRosterHouseVoters: nonRoster.H.size,
    },
    unmatchedActiveRoster: unmatchedActive,
    nonRosterVoters: {
      senate: [...nonRoster.S].sort(),
      house: [...nonRoster.H].sort(),
    },
    rollVerification,
  };

  fs.writeFileSync(path.join(ROOT, "db/oh-legislature-votes.json"), JSON.stringify(votesJson, null, 2) + "\n");
  fs.writeFileSync(path.join(ROOT, "db/oh-legislature-audit.json"), JSON.stringify(auditJson, null, 2) + "\n");

  console.log("\n=== BUILD SUMMARY ===");
  console.log(JSON.stringify(auditJson.counts, null, 2));
  console.log("Unrecognized names (" + uniqUnrec.length + "):", JSON.stringify(uniqUnrec, null, 2));
  console.log("Unmatched active roster:", JSON.stringify(unmatchedActive, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
