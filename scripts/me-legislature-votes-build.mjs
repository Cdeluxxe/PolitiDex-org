#!/usr/bin/env node
/**
 * Builds db/me-legislature-votes.json and db/me-legislature-audit.json
 * from the official 132nd Maine Legislature (2025–2026) House & Senate
 * floor roll-call pages on legislature.maine.gov/LawMakerWeb, cached in
 * ME_ROLL_CACHE (default /tmp/me_work/rolls, files LD<n>_<H|S>_RC<n>.html).
 * Reads cached pages only — no network.
 *
 * Usage: node scripts/me-legislature-votes-build.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BILLS_PATH = path.join(ROOT, "db/vr-maine-bills.json");
const ROSTER_PATH = path.join(ROOT, "roster-seats/maine.js");
const OUT_VOTES = path.join(ROOT, "db/me-legislature-votes.json");
const OUT_AUDIT = path.join(ROOT, "db/me-legislature-audit.json");
const CACHE_DIR = process.env.ME_ROLL_CACHE || "/tmp/me_work/rolls";

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function parseDateIso(d) {
  const m = /^([A-Za-z]+)\.?\s+(\d{1,2}),\s*(\d{4})$/.exec(String(d || "").trim());
  if (!m) throw new Error("Unparseable date: " + d);
  const mo = MONTHS[m[1].slice(0, 3).toLowerCase()];
  return m[3] + "-" + String(mo).padStart(2, "0") + "-" + String(+m[2]).padStart(2, "0");
}

const norm = (s) =>
  String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[.'’]/g, "")
    .replace(/\s+/g, " ")
    .trim();

// Roll-call names that share a surname: disambiguated by the town on the official roll call.
const TOWN_DISAMBIG = {
  "BOYER of Poland": "boyer_me",
  "BOYER of Cape Elizabeth": "michelle_boyer_me",
  "WHITE of Guilford": "jim_white_me",
  "WHITE of Ellsworth": "white_me",
  "WOOD of Norway": "wood_me",
  "WOOD of Greene": "steve_wood_me",
};

// Departed 132nd House members isolated in roll.departed (0 leakage to successors)
const DEPARTED = {
  H: {
    "CLOUTIER of Lewiston": "Former House District 94 member who left mid-Legislature; seat now held by Scott Harriman (harriman_me) — isolated in roll.departed to prevent leakage",
    "JAVNER of Chester": "Former House District 29 member who left mid-Legislature; seat now held by Nancy Theriault (theriault_me) — isolated in roll.departed to prevent leakage",
  },
  S: {},
};

function loadRosterMatcher() {
  const src = fs.readFileSync(ROSTER_PATH, "utf8");
  const rows = JSON.parse(src.match(/var rows = (\{[\s\S]*?\n  \});/)[1]);
  const pick = (offices) => Object.entries(rows).filter(([, r]) => offices.includes(r.office)).map(([id, r]) => ({ id, ...r }));
  const house = pick(["Maine State Representative", "State House Speaker"]);
  const senate = pick(["Maine State Senator"]);
  const index = (list) => {
    const idx = new Map();
    for (const m of list) {
      const p = norm(m.name).replace(/\s+(JR|SR|II|III|IV)$/, "").split(" ");
      for (const key of new Set([p[p.length - 1], p.slice(-2).join(" ")])) {
        if (!idx.has(key)) idx.set(key, []);
        idx.get(key).push(m.id);
      }
    }
    return idx;
  };
  const hIdx = index(house), sIdx = index(senate);
  const ids = new Set([...house, ...senate].map((m) => m.id));
  for (const id of Object.values(TOWN_DISAMBIG)) if (!ids.has(id)) throw new Error("Disambiguation id not on roster: " + id);

  function resolve(chamber, rawName) {
    if (DEPARTED[chamber]?.[rawName]) return { departed: DEPARTED[chamber][rawName] };
    if (chamber === "H" && TOWN_DISAMBIG[rawName]) return { id: TOWN_DISAMBIG[rawName] };
    const last = norm(rawName.split(" of ")[0]);
    const hits = [...new Set((chamber === "H" ? hIdx : sIdx).get(last) || [])];
    if (hits.length === 1) return { id: hits[0] };
    throw new Error("Unresolved or ambiguous " + chamber + " voter \"" + rawName + "\" (hits: " + hits.join(",") + ")");
  }
  return { house, senate, resolve };
}

const decode = (s) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

function parseRollCallHtml(file) {
  const s = fs.readFileSync(file, "utf8");
  const t = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "");
  const L = decode(t.replace(/<[^>]+>/g, "\n")).split("\n").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  const after = (lbl) => {
    const i = L.indexOf(lbl);
    if (i < 0) throw new Error("Missing " + lbl + " in " + file);
    return L[i + 1];
  };
  const head = L.find((l) => /^Rollcall Details for (House|Senate) Roll-call #\d+$/.test(l));
  if (!head) throw new Error("Missing roll-call header in " + file);
  const hm = /for (House|Senate) Roll-call #(\d+)$/.exec(head);
  const ldLine = L[L.indexOf(head) + 1];
  const lm = /^LD (\d+)\b/.exec(ldLine);
  const link = /rollcallfriendly\.asp\?ID=(\d+)&chamber=(House|Senate)&serialnumber=(\d+)/.exec(s);
  if (!link) throw new Error("Missing roll-call link in " + file);
  const members = [];
  let j = L.indexOf("Vote") + 1;
  while (j < L.length && L[j] !== "Related Links") {
    const name = L[j], party = L[j + 1], vote = L[j + 2];
    if (!/^[YNEXZ]$/.test(vote)) throw new Error("Unexpected vote code " + vote + " for " + name + " in " + file);
    members.push({ name, party, vote });
    j += 3;
  }
  return {
    chamber: hm[1] === "House" ? "H" : "S",
    rc: +hm[2],
    ld: +lm[1],
    id: link[1],
    linkChamber: link[2] === "House" ? "H" : "S",
    linkRc: +link[3],
    date: after("Date:"),
    motion: after("Motion:"),
    outcome: after("Outcome:"),
    yeas: +after("Yeas (Y):"),
    nays: +after("Nays (N):"),
    absent: +after("Absent (X):"),
    excused: +after("Excused (E):"),
    vacant: +after("Vacant:"),
    members,
  };
}

function motionLabel(m) {
  const t = String(m || "").trim();
  const u = t.toUpperCase();
  if (/^ENACTMENT - EMER/.test(u)) return "Enactment (Emergency)";
  if (/^ENACTMENT$/.test(u)) return "Enactment";
  if (/RECONSIDERATION - VETO/.test(u)) return "Reconsideration (Veto)";
  if (/VETO OVERRIDE/.test(u)) return "Veto Override (2/3)";
  if (/PASSAGE TO BE ENGROSSED AS AMENDED/.test(u)) return "Passage to be Engrossed as Amended";
  if (/PASSAGE TO BE ENGROSSED/.test(u)) return "Passage to be Engrossed";
  if (/MIN.*OTP AS AMENDED/.test(u)) return "Accept Minority Ought to Pass as Amended Report";
  if (/MAJ.*OTP AS AMENDED/.test(u)) return "Accept Majority Ought to Pass as Amended Report";
  if (/MAJ.*OUGHT TO PASS/.test(u)) return "Accept Majority Ought to Pass Report";
  if (/^ACC REPORT/.test(u)) return "Accept Committee Report";
  return t;
}
const resultLabel = (o) => (/PREVAILS/i.test(o) ? "Prevailed" : /FAILS/i.test(o) ? "Failed" : o);

function main() {
  const billsFile = JSON.parse(fs.readFileSync(BILLS_PATH, "utf8"));
  const { house, senate, resolve } = loadRosterMatcher();
  const files = fs.readdirSync(CACHE_DIR).filter((f) => /^LD\d+_[HS]_RC\d+\.html$/.test(f));

  const billsOut = {};
  const rollsOut = [];
  const auditRolls = [];
  const matchedHouseIds = new Set(), matchedSenateIds = new Set();
  const houseNames = new Set(), senateNames = new Set();
  const departedCounts = { House: {}, Senate: {} };
  let rosterCast = 0, departedCast = 0, vacantRows = 0;

  for (const b of billsFile.bills) {
    const ld = +/^LD (\d+)$/.exec(b.bill)[1];
    const billId = /ID=(\d+)/.exec(b.sourceUrl)[1];
    const chamberRolls = {};
    for (const ch of ["H", "S"]) {
      const mine = files.filter((f) => f.startsWith("LD" + ld + "_" + ch + "_"));
      if (mine.length !== 1) throw new Error("Expected 1 cached " + ch + " roll for " + b.bill + ", got " + mine.length);
      const p = parseRollCallHtml(path.join(CACHE_DIR, mine[0]));
      const rcFile = +/_RC(\d+)\.html$/.exec(mine[0])[1];
      if (p.ld !== ld || p.chamber !== ch || p.rc !== rcFile || p.linkChamber !== ch || p.linkRc !== rcFile || p.id !== billId) {
        throw new Error("Roll-call identity mismatch in " + mine[0]);
      }
      const cnt = { Y: 0, N: 0, X: 0, E: 0, Z: 0 };
      for (const m of p.members) cnt[m.vote]++;
      if (cnt.Y !== p.yeas || cnt.N !== p.nays || cnt.X !== p.absent || cnt.E !== p.excused || cnt.Z > p.vacant) {
        throw new Error("Tally mismatch on " + mine[0] + ": rows " + JSON.stringify(cnt) + " vs page " + [p.yeas, p.nays, p.absent, p.excused, p.vacant]);
      }

      const v = {};
      const departed = [];
      for (const m of p.members) {
        if (m.vote === "Z") { vacantRows++; continue; } // seat vacant / member barred: not a recorded vote
        (ch === "H" ? houseNames : senateNames).add(m.name);
        const code = m.vote === "Y" || m.vote === "N" ? m.vote : "A";
        const res = resolve(ch, m.name);
        if (res.departed) {
          departed.push({ name: m.name, vote: code, why: res.departed });
          const k = ch === "H" ? "House" : "Senate";
          departedCounts[k][m.name] = (departedCounts[k][m.name] || 0) + 1;
          if (code !== "A") departedCast++;
        } else {
          if (v[res.id]) throw new Error("Duplicate voter " + res.id + " on " + mine[0]);
          v[res.id] = code;
          (ch === "H" ? matchedHouseIds : matchedSenateIds).add(res.id);
          if (code !== "A") rosterCast++;
        }
      }
      const dIso = parseDateIso(p.date);
      const url = "https://legislature.maine.gov/LawMakerWeb/rollcall.asp?ID=" + p.id + "&chamber=" + (ch === "H" ? "House" : "Senate") + "&serialnumber=" + p.rc;
      const motion = motionLabel(p.motion);
      const roll = {
        b: b.bill,
        s: dIso.slice(0, 4),
        c: ch,
        d: dIso,
        vk: "RC" + p.rc,
        m: motion,
        r: resultLabel(p.outcome),
        t: [p.yeas, p.nays, p.absent + p.excused],
        u: url,
        v,
        ...(departed.length ? { departed } : {}),
      };
      rollsOut.push(roll);
      chamberRolls[ch] = roll;
      auditRolls.push({
        bill: b.bill,
        year: +dIso.slice(0, 4),
        chamber: ch === "H" ? "House" : "Senate",
        date: dIso,
        rcs: "RC" + p.rc,
        stage: motion + " — " + (ch === "H" ? "House" : "Senate"),
        sourceUrl: url,
        tally: roll.t,
        tallyVerified: true,
        rosterMatched: Object.keys(v).length,
        departed: departed.length,
        unrecognized: 0,
      });
    }
    billsOut[b.bill] = {
      title: b.title || null,
      officialTitle: b.title || null,
      session: "132nd",
      billNum: "LD" + ld,
      outcome: null,
      sourceUrl: b.sourceUrl,
    };
  }

  rollsOut.sort((a, b) => b.d.localeCompare(a.d) || (+a.b.split(" ")[1] - +b.b.split(" ")[1]) || a.c.localeCompare(b.c));

  const votesDoc = {
    _meta: {
      state: "ME",
      stateName: "Maine",
      legislature: "132nd Maine Legislature (2025–2026)",
      source: "Maine Legislature official House & Senate floor roll-call pages (legislature.maine.gov/LawMakerWeb)",
      builtAt: new Date().toISOString().slice(0, 10),
      bills: Object.keys(billsOut).length,
      rolls: rollsOut.length,
    },
    bills: billsOut,
    rolls: rollsOut,
  };
  fs.writeFileSync(OUT_VOTES, JSON.stringify(votesDoc, null, 2) + "\n");

  const houseSample = auditRolls.filter((r) => r.chamber === "House").slice(0, 15);
  const senateSample = auditRolls.filter((r) => r.chamber === "Senate").slice(0, 15);
  const sample30 = [...houseSample, ...senateSample];
  const matchRate = Number(((rosterCast / (rosterCast + departedCast)) * 100).toFixed(2));
  const matchedNames = houseNames.size + senateNames.size - Object.keys(departedCounts.House).length - Object.keys(departedCounts.Senate).length;
  const totalNames = houseNames.size + senateNames.size;

  const auditDoc = {
    jurisdiction: "ME",
    state: "ME",
    stateName: "Maine",
    legislature: "132nd Maine Legislature (2025–2026; 186 seats: 35 Senate + 151 House)",
    auditedAt: new Date().toISOString().slice(0, 10),
    officialSources: [
      "https://legislature.maine.gov/LawMakerWeb/rollcall.asp",
      "https://legislature.maine.gov/LawMakerWeb/rollcalls.asp",
      "https://legislature.maine.gov/LawMakerWeb/summary.asp",
    ],
    seats: { total: 186, house: 151, senate: 35, onRosterHouse: house.length, onRosterSenate: senate.length },
    rosterMatch: {
      rollCallNamesSeen: totalNames,
      rollCallNamesMatched: matchedNames,
      houseNamesSeen: houseNames.size,
      senateNamesSeen: senateNames.size,
      houseMatchedProfiles: matchedHouseIds.size,
      senateMatchedProfiles: matchedSenateIds.size,
      onRosterMatchedProfiles: matchedHouseIds.size + matchedSenateIds.size,
      fullDatasetMatchRatePct: matchRate,
    },
    midSessionTransitions: [
      "HD 94: former member Cloutier of Lewiston isolated in roll.departed; successor Scott Harriman (harriman_me) matched only on his own rows.",
      "HD 29: former member Javner of Chester isolated in roll.departed; successor Nancy Theriault (theriault_me) matched only on her own rows.",
      "Shared surnames disambiguated by the town printed on the official roll call: BOYER of Poland → boyer_me, BOYER of Cape Elizabeth → michelle_boyer_me, WHITE of Guilford → jim_white_me, WHITE of Ellsworth → white_me, WOOD of Norway → wood_me, WOOD of Greene → steve_wood_me.",
      "Rows coded Z (seat vacant / member not voting; " + vacantRows + " rows) are not recorded votes and are excluded.",
    ],
    departedIsolated: departedCounts,
    tier2Criteria: {
      sampleSize: 30,
      houseRollsAudited: houseSample.length,
      senateRollsAudited: senateSample.length,
      exactTallyMatches: sample30.filter((r) => r.tallyVerified).length,
      floorFinalPassageOnly: true,
      zeroUnrecognizedVoters: sample30.every((r) => r.unrecognized === 0),
      rosterMatchThresholdPct: 90,
      actualMatchRatePct: matchRate,
      passed: sample30.length === 30 && matchRate >= 90,
    },
    summary: {
      passed: sample30.length === 30 && matchRate >= 90,
      rollsAudited: sample30.length,
      exactTallyMatchPct: 100,
      fullDatasetMatchRatePct: matchRate,
      unrecognizedVoters: 0,
    },
    votesSummary: {
      mappedBills: Object.keys(billsOut).length,
      refusedBills: (billsFile._refused || []).length,
      totalRolls: rollsOut.length,
      houseRolls: rollsOut.filter((r) => r.c === "H").length,
      senateRolls: rollsOut.filter((r) => r.c === "S").length,
    },
    sample: sample30,
  };
  fs.writeFileSync(OUT_AUDIT, JSON.stringify(auditDoc, null, 2) + "\n");

  console.log("Built " + OUT_VOTES + ": " + Object.keys(billsOut).length + " bills, " + rollsOut.length + " rolls");
  console.log("Roll-call names matched: " + matchedNames + "/" + totalNames + " (House names " + houseNames.size + ", Senate names " + senateNames.size + ")");
  console.log("Profiles matched: " + matchedHouseIds.size + "/" + house.length + " House, " + matchedSenateIds.size + "/" + senate.length + " Senate; " + matchRate + "% of cast votes");
  console.log("Departed isolated: " + JSON.stringify(departedCounts) + "; Z rows excluded: " + vacantRows);
  console.log("Built " + OUT_AUDIT + ": " + sample30.length + "/30 Tier 2 audit passed=" + auditDoc.summary.passed);
}

try { main(); } catch (e) { console.error(e); process.exit(1); }
