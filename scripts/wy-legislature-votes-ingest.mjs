#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// wy-legislature-votes-ingest — Wyoming floor roll calls from the Legislature's
// own public feed, into one static, committed file (display only)
// ─────────────────────────────────────────────────────────────────────────────
// SOURCE. The Wyoming Legislative Service Office's public JSON service, the same
// one wyoleg.gov's own bill pages read. No key, plain fetch, default user agent,
// one request at a time with a pause between them:
//
//   bill list for a year   https://lsoservice.wyoleg.gov/api/BillInformation
//                            ?$filter=Year eq <YEAR>&$select=BillNum,SpecialSessionValue
//   one bill + roll calls  https://lsoservice.wyoleg.gov/api/BillInformation/<YEAR>/<BILL>
//   that year's members    https://lsoservice.wyoleg.gov/api/legislator/<YEAR>/<H|S>
//   citable bill page      https://wyoleg.gov/Legislation/<YEAR>/<BILL>
//
// SCOPE. The 2025 general session and the 2026 budget session (bills whose
// SpecialSessionValue is null), FLOOR votes only (rollCalls[].voteType === "F").
// Committee votes (voteType "C") are left for later.
//
// WHO A NAME IS. A roll call prints surnames ("Harshman"), and an initial only
// when two members of that chamber share one ("Brown, G", "Campbell, E"). A
// printed name is matched against the Legislature's OWN member list for that
// year and chamber (surname, plus the first-name initial when printed) to get a
// district, and that district is matched to the one PolitiDex profile seated
// there whose surname agrees. Anything short of exactly one answer at either
// step is refused: the name is counted and listed as unmatched and no profile
// gets the vote. No guessing, no "whoever holds the seat now".
//
// WHAT IT NEVER DOES. No score, no stance, no issue mapping, no Direction Match,
// no Evidence Locker item, no conflict or alignment input, no database or Blobs
// write. It writes db/wy-legislature-votes.json, which only the profile's
// "State legislature votes" block reads (netlify/lib/wy-legislature-votes.ts).
//
// USAGE
//   node scripts/wy-legislature-votes-ingest.mjs fetch   # polite fetch into the cache
//   node scripts/wy-legislature-votes-ingest.mjs build   # cache → db/wy-legislature-votes.json
//   WY_CACHE=/path overrides the cache dir (default ../pdx-wy-votes-data/cache).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = process.env.WY_CACHE || path.resolve(ROOT, "../pdx-wy-votes-data/cache");
const OUT = path.join(ROOT, "db/wy-legislature-votes.json");
const API = "https://lsoservice.wyoleg.gov/api";
export const YEARS = [2025, 2026];
const PAUSE_MS = 700;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json" } });
      if (r.status === 404) return null;
      if (r.status === 429 || r.status >= 500) { await sleep(5000 * (attempt + 1)); continue; }
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) {
      if (attempt === 2) throw e;
      await sleep(3000 * (attempt + 1));
    }
  }
  throw new Error(`gave up: ${url}`);
}

// Only the fields this lane reads are cached; the bill payload also carries the
// full bill, fiscal note and digest HTML, which are not needed here.
// billTitle is the Legislature's official long title ("AN ACT relating to …"), kept
// next to the short catchTitle so a vote can say what the bill actually does.
const KEEP_BILL = ["bill", "year", "catchTitle", "billTitle", "billStatus", "specialSessionValue", "rollCalls"];

async function fetchAll() {
  fs.mkdirSync(CACHE, { recursive: true });
  for (const year of YEARS) {
    for (const ch of ["H", "S"]) {
      const f = path.join(CACHE, `legislators-${year}-${ch}.json`);
      if (fs.existsSync(f)) continue;
      const list = await getJson(`${API}/legislator/${year}/${ch}`);
      fs.writeFileSync(f, JSON.stringify((list || []).map((l) => ({
        firstName: l.firstName, lastName: l.lastName, name: l.name, voteName: l.voteName, party: l.party,
        district: l.district, legID: l.legID, chamber: l.chamber, legStatus: l.legStatus,
      }))));
      await sleep(PAUSE_MS);
    }
    const listFile = path.join(CACHE, `bills-${year}.json`);
    let bills;
    if (fs.existsSync(listFile)) bills = JSON.parse(fs.readFileSync(listFile, "utf8"));
    else {
      bills = await getJson(`${API}/BillInformation?$filter=Year%20eq%20${year}&$select=BillNum,SpecialSessionValue`);
      fs.writeFileSync(listFile, JSON.stringify(bills));
      await sleep(PAUSE_MS);
    }
    const nums = bills.filter((b) => b.specialSessionValue == null).map((b) => b.billNum);
    let n = 0;
    for (const num of nums) {
      n++;
      const f = path.join(CACHE, `bill-${year}-${num}.json`);
      // A cached bill from before billTitle was kept is read again (once, politely).
      if (fs.existsSync(f)) {
        let c = null; try { c = JSON.parse(fs.readFileSync(f, "utf8")); } catch { /* refetch */ }
        if (c && (c.missing || Object.prototype.hasOwnProperty.call(c, "billTitle"))) continue;
      }
      const b = await getJson(`${API}/BillInformation/${year}/${num}`);
      const keep = {};
      if (b) for (const k of KEEP_BILL) keep[k] = b[k] ?? null;
      fs.writeFileSync(f, JSON.stringify(b ? keep : { bill: num, year, missing: true }));
      if (n % 50 === 0) console.log(`${year}: ${n}/${nums.length}`);
      await sleep(PAUSE_MS);
    }
    console.log(`${year}: ${nums.length} bills cached`);
  }
}

// ── name matching (pure; exported for the test) ───────────────────────────────
export const normName = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z-]+/g, "").replace(/^-+|-+$/g, "");

/** "Anderson, Brown, G, Brown, L, Smith" → [{surname:"Anderson"}, {surname:"Brown", initial:"G"}, …]. */
export function splitPrintedList(s) {
  const out = [];
  for (const raw of String(s || "").split(",")) {
    const t = raw.trim();
    if (!t) continue;
    if (/^[A-Z]{1,2}\.?$/.test(t) && out.length && !out[out.length - 1].initial) {
      out[out.length - 1].initial = t.replace(/\./g, "");
      out[out.length - 1].printed += ", " + t;
      continue;
    }
    out.push({ surname: t, printed: t });
  }
  return out;
}

/** The surname a PolitiDex profile name ends in ("Steve Harshman" → "harshman"; "Bob Smith Jr." → "smith"). */
export function profileSurname(name) {
  const parts = String(name || "").replace(/\([^)]*\)/g, " ").trim().split(/\s+/)
    .filter((w) => !/^(jr|sr|ii|iii|iv)\.?$/i.test(w));
  return normName(parts[parts.length - 1] || "");
}

/** True when a roster row could be this printed name (surname or printed name, initial when given). */
export function rosterHas(l, p, namesByLegId) {
  const sur = normName(p.surname);
  const named = normName(l.lastName) === sur || normName(String(l.voteName || "").split(",")[0]) === sur ||
    (namesByLegId && l.legID != null && (namesByLegId.get(l.legID) || new Set()).has(sur));
  if (!named) return false;
  if (!p.initial) return true;
  const letters = (x) => String(x || "").replace(/[^A-Za-z]/g, "").toUpperCase();
  return letters(l.firstName).startsWith(letters(p.initial));
}

/**
 * One printed name → one PolitiDex pid, or a refusal with the reason.
 *   roster: the Legislature's member list for that year and chamber
 *           [{firstName, lastName, district:"H37"}]
 *   pool:   PolitiDex profiles seated in that chamber [{pid, name, district:37}]
 */
export function matchPrinted(p, roster, pool, namesByLegId) {
  const sur = normName(p.surname);
  // The Legislature's own list says how each member's name is PRINTED on roll
  // calls (voteName: "Brown, G", or a surname that differs from lastName). Match
  // on either, so a member listed under one name and printed under another is
  // still found; an initial, when printed, must fit the member's first name.
  const printedAs = (l) => normName(String(l.voteName || "").split(",")[0]);
  // A member the Legislature's list names differently in another year (same legID) is
  // found by either name: e.g. Laura Taliaferro, printed "Pearson" on 2025 and 2026 votes.
  const listedAs = (l) => namesByLegId && l.legID != null && (namesByLegId.get(l.legID) || new Set()).has(sur);
  let cands = (roster || []).filter((l) => normName(l.lastName) === sur || printedAs(l) === sur || listedAs(l));
  // "JT" fits first name "J.T."; letters only, case-blind.
  const letters = (x) => String(x || "").replace(/[^A-Za-z]/g, "").toUpperCase();
  if (p.initial) cands = cands.filter((l) => letters(l.firstName).startsWith(letters(p.initial)));
  if (cands.length === 0) return { pid: null, reason: "not on the Legislature's member list for that year and chamber" };
  if (cands.length > 1) return { pid: null, reason: "ambiguous: more than one member prints this way" };
  const m = cands[0];
  const dist = parseInt(String(m.district || "").replace(/^[A-Z]+/i, ""), 10);
  // The profile's surname must be one of the names the Legislature itself lists
  // for this same member (same legID): last name or printed name, in any year read.
  const own = new Set([normName(m.lastName), printedAs(m), ...(namesByLegId && m.legID != null ? [...(namesByLegId.get(m.legID) || [])] : [])].filter(Boolean));
  const seated = (pool || []).filter((x) => x.district === dist && own.has(profileSurname(x.name)));
  if (seated.length === 0) return { pid: null, member: m, reason: "no PolitiDex profile seated in that district under that name" };
  if (seated.length > 1) return { pid: null, member: m, reason: "ambiguous: more than one PolitiDex profile fits" };
  return { pid: seated[0].pid, member: m };
}

/**
 * The Legislature's action line → { motion, result }, in its own words.
 *   "S 3rd Reading:Passed 29-2-0-0-0"    → 3rd Reading / Passed
 *   "H COW:Failed 20-40-2-0-0"           → Committee of the Whole / Failed
 *   "Amendment adopted 35-25-2-0-0"      → Amendment HB0001H3001 / Adopted
 *   "H Adopted HB0011JC001: 50-10-…"     → Adopted HB0011JC001 / Adopted
 *   "Veto Override 45-15-…" / "Did Not Override Veto …" → Veto override / Passed | Failed
 * Anything else keeps its own text as the motion, with no result.
 */
export function parseAction(a, amendmentNumber) {
  const s = String(a || "").trim().replace(/\s*:?\s*\d+(?:-\d+){2,4}\s*$/, "").trim();
  let m;
  if ((m = /^amendment\s+(adopted|failed)$/i.exec(s))) {
    return { motion: "Amendment" + (amendmentNumber ? " " + String(amendmentNumber).trim() : ""), result: m[1].toLowerCase() === "adopted" ? "Adopted" : "Failed" };
  }
  if (/^veto override$/i.test(s)) return { motion: "Veto override", result: "Passed" };
  if (/^did not override veto$/i.test(s)) return { motion: "Veto override", result: "Failed" };
  if (/^line item veto override$/i.test(s)) return { motion: "Line item veto override", result: "Passed" };
  if (/^did not override line item veto$/i.test(s)) return { motion: "Line item veto override", result: "Failed" };
  // Introduction votes (budget session): the feed's wording says which way it went.
  if ((m = /^(?:H|S)\s+introduced and referred to\s+(.*)$/i.exec(s))) return { motion: "Introduction, referred to " + m[1].trim(), result: "Passed" };
  if (/^(?:H|S)\s+failed introduction$/i.test(s)) return { motion: "Introduction", result: "Failed" };
  if ((m = /^:?\s*recalled from committee pursuant to (.*)$/i.exec(s))) return { motion: "Recalled from committee (" + m[1].replace(/:\s*$/, "").trim() + ")", result: null };
  if ((m = /^(?:H|S)\s+adopted\s*(\S*)\s*:?$/i.exec(s))) return { motion: ("Adopted " + m[1]).trim(), result: "Adopted" };
  if ((m = /^(?:H|S)\s+(.*?)\s*:\s*(passed|failed)$/i.exec(s))) {
    const mo = m[1].replace(/^COW$/i, "Committee of the Whole");
    return { motion: mo || null, result: m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase() };
  }
  return { motion: s.replace(/^:\s*/, "") || null, result: null };
}

/** One member's votes → { c, s } where s[k] is their code on the k-th roll call of chamber c, "-" when not printed. */
export function packVotes(rolls, v) {
  let s = "";
  rolls.forEach((r, i) => { if (r.c === v.c) s += v.cells.get(i) || "-"; });
  return { c: v.c, s };
}

// ── build ─────────────────────────────────────────────────────────────────────
function profilePool() {
  const src = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
  const w = {}; w.window = w;
  new Function("window", src)(w);
  const pools = { H: [], S: [] };
  for (const [pid, d] of Object.entries(w.CMP_DATA || {})) {
    if (!/^wyoming$/i.test(String(d.state || "").trim())) continue;
    const o = String(d.heldOffice || d.office || "");
    const ch = /^Wyoming State Representative$/i.test(o) ? "H" : /^Wyoming State Senator$/i.test(o) ? "S" : null;
    if (!ch) continue;
    const dm = /(\d+)/.exec(String(d.district || ""));
    pools[ch].push({ pid, name: d.name || "", district: dm ? +dm[1] : null });
  }
  return pools;
}

const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const CODE = { yesVotes: "Y", noVotes: "N", excusedVotes: "E", absentVotes: "A", conflictVotes: "C" };
const COUNT = { yesVotes: "yesVotesCount", noVotes: "noVotesCount", excusedVotes: "excusedVotesCount", absentVotes: "absentVotesCount", conflictVotes: "conflictVotesCount" };

function build() {
  const pools = profilePool();
  const bills = {}, billTitles = {}, rolls = [], votes = {}, unmatched = new Map();
  const stats = { years: YEARS, billsRead: 0, billsWithFloorVotes: 0, floorRollCalls: 0, rollCallsSkippedCountMismatch: 0,
    committeeRollCallsSkipped: 0, memberVotes: 0, memberVotesUnmatched: 0 };
  const matchedPids = new Set();
  stats.rollCallsSkippedChamberMismatch = 0; stats.duplicateRollCallsDropped = 0;
  const seenRolls = new Set();
  // Every name the Legislature itself lists for a member (by legID), across the years read.
  const namesByLegId = new Map();
  for (const year of YEARS) for (const ch of ["H", "S"]) {
    for (const l of readJson(path.join(CACHE, `legislators-${year}-${ch}.json`))) {
      const set = namesByLegId.get(l.legID) || new Set();
      set.add(normName(l.lastName)); set.add(normName(String(l.voteName || "").split(",")[0]));
      namesByLegId.set(l.legID, set);
    }
  }
  for (const year of YEARS) {
    const roster = { H: readJson(path.join(CACHE, `legislators-${year}-H.json`)), S: readJson(path.join(CACHE, `legislators-${year}-S.json`)) };
    const list = readJson(path.join(CACHE, `bills-${year}.json`)).filter((b) => b.specialSessionValue == null);
    for (const { billNum } of list) {
      const f = path.join(CACHE, `bill-${year}-${billNum}.json`);
      if (!fs.existsSync(f)) throw new Error(`not cached: ${f} — run fetch first`);
      const b = readJson(f);
      if (b.missing) continue;
      stats.billsRead++;
      const floor = (b.rollCalls || []).filter((r) => r.voteType === "F");
      stats.committeeRollCallsSkipped += (b.rollCalls || []).filter((r) => r.voteType === "C").length;
      if (!floor.length) continue;
      const bk = `${year}/${billNum}`;
      let used = false;
      for (const r of floor) {
        const ch = r.chamber === "H" || r.chamber === "S" ? r.chamber : null;
        const day = /^(\d{4}-\d{2}-\d{2})/.exec(String(r.voteDate || ""))?.[1];
        if (!ch || !day) continue;
        // The action line names the chamber it happened in ("S 3rd Reading…"). When it
        // disagrees with the chamber field, the feed contradicts itself: skip and count.
        const lead = /^\s*:?\s*(H|S)\s/.exec(String(r.action || ""))?.[1];
        if (lead && lead !== ch) { stats.rollCallsSkippedChamberMismatch++; continue; }
        // Every printed list must hold exactly as many names as its own count says,
        // or the roll call is left out whole: a misread list is never half-used.
        const lists = {};
        let ok = true;
        for (const k of Object.keys(CODE)) {
          lists[k] = splitPrintedList(r[k]);
          if (lists[k].length !== (Number(r[COUNT[k]]) || 0)) ok = false;
        }
        if (!ok) { stats.rollCallsSkippedCountMismatch++; continue; }
        // A roll call labelled one chamber whose printed names are the OTHER chamber's
        // members (and not its own) contradicts itself too: skip and count.
        const other = ch === "H" ? "S" : "H";
        const allNames = Object.values(lists).flat();
        const own = (p) => (roster[ch] || []).some((l) => rosterHas(l, p, namesByLegId));
        const theirs = (p) => (roster[other] || []).some((l) => rosterHas(l, p, namesByLegId));
        if (allNames.some((p) => !own(p) && theirs(p))) { stats.rollCallsSkippedChamberMismatch++; continue; }
        // The feed can list one roll call twice under the same vote id: keep one.
        const dupKey = `${bk}|${r.voteID}|${ch}`;
        if (seenRolls.has(dupKey)) { stats.duplicateRollCallsDropped++; continue; }
        seenRolls.add(dupKey);
        const idx = rolls.length;
        const act = parseAction(r.action, r.amendmentNumber);
        rolls.push({ b: bk, v: r.voteID, c: ch, d: day, m: act.motion, r: act.result,
          t: [r.yesVotesCount, r.noVotesCount, r.excusedVotesCount, r.absentVotesCount, r.conflictVotesCount].map((n) => Number(n) || 0) });
        stats.floorRollCalls++;
        used = true;
        for (const k of Object.keys(CODE)) {
          for (const p of lists[k]) {
            stats.memberVotes++;
            const res = matchPrinted(p, roster[ch], pools[ch], namesByLegId);
            if (!res.pid) {
              stats.memberVotesUnmatched++;
              const key = `${year}|${ch}|${p.printed}`;
              const u = unmatched.get(key) || { year, chamber: ch === "H" ? "House" : "Senate", printed: p.printed,
                member: res.member ? `${res.member.firstName} ${res.member.lastName} (${res.member.district})` : null,
                reason: res.reason, votes: 0 };
              u.votes++;
              unmatched.set(key, u);
              continue;
            }
            matchedPids.add(res.pid);
            (votes[res.pid] ||= { c: ch, cells: new Map() }).cells.set(idx, CODE[k]);
          }
        }
      }
      if (used) {
        stats.billsWithFloorVotes++; bills[bk] = b.catchTitle || null;
        const long = String(b.billTitle || "").replace(/\s+/g, " ").trim();
        if (long) billTitles[bk] = long;
      }
    }
  }
  const allPids = [...pools.H, ...pools.S].map((x) => x.pid);
  stats.profiles = allPids.length;
  stats.profilesMatched = allPids.filter((p) => matchedPids.has(p)).length;
  const out = {
    _generatedBy: "scripts/wy-legislature-votes-ingest.mjs build (from the Wyoming LSO public feed, lsoservice.wyoleg.gov)",
    _note: "DISPLAY ONLY. Wyoming Legislature floor roll calls for the profile's State legislature votes block " +
      "(netlify/lib/wy-legislature-votes.ts). Never read by scoring, Direction Match, the Evidence Locker, conflicts or alignment. " +
      "billTitles[b]: the Legislature's official long title (billTitle, \"AN ACT relating to …\"), word for word. rolls[i]: b bill (year/number), v the Legislature's vote id, c chamber H|S, d date, m motion, r result, " +
      "t tally [yes,no,excused,absent,conflict]. votes[pid] = {c, s}: s[k] is the member's vote on the k-th roll " +
      "of chamber c (rolls filtered to c, in file order): Y yes, N no, E excused, A absent, C conflict, - not printed for them.",
    source: { name: "Wyoming Legislature roll call", feed: "https://lsoservice.wyoleg.gov/api/BillInformation/<year>/<bill>", billPage: "https://wyoleg.gov/Legislation/<year>/<bill>" },
    sessions: ["2025 General Session", "2026 Budget Session"],
    stats,
    unmatched: [...unmatched.values()].sort((a, b) => b.votes - a.votes || a.printed.localeCompare(b.printed)),
    profilesWithoutVotes: allPids.filter((p) => !matchedPids.has(p)).sort(),
    bills,
    billTitles,
    rolls,
    votes: Object.fromEntries(Object.keys(votes).sort().map((p) => [p, packVotes(rolls, votes[p])])),
  };
  fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
  console.log(JSON.stringify(stats, null, 1));
  console.log("unmatched printed names:", out.unmatched.map((u) => `${u.year} ${u.chamber} "${u.printed}" ×${u.votes} — ${u.reason}${u.member ? " [" + u.member + "]" : ""}`).join("\n  "));
  console.log("profiles without votes:", out.profilesWithoutVotes.join(", ") || "none");
  console.log(`wrote ${path.relative(ROOT, OUT)} (${fs.statSync(OUT).size} bytes)`);
}

const mode = process.argv[2];
if (mode === "fetch") await fetchAll();
else if (mode === "build") build();
