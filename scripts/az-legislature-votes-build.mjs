#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// az-legislature-votes-build — Arizona floor roll calls for mapped bills
// ─────────────────────────────────────────────────────────────────────────────
// Reads official Third Reading / Final Passage floor roll calls from the
// Arizona Legislature API (apps.azleg.gov/api/BillStatusFloorAction/) for each
// bill in db/vr-arizona-bills.json (57th Legislature, Second Regular Session,
// 2026) and writes db/az-legislature-votes.json and db/az-legislature-audit.json.
//
// KEPT MOTIONS: Official Third Reading / Final Passage floor roll calls only,
// House and Senate. Committee votes, Committee of the Whole (COW) voice votes,
// and procedural motions are never kept.
//
// CHECKS. Every roll call is verified against its own official apps.azleg.gov
// tally: parsed Yea === official Ayes, parsed Nay === official Nays, parsed
// Other (Not Voting/Excused/Absent/Present) === official Other, total parsed
// === official total, zero duplicate members on one roll call, and zero
// unrecognized voter rows.
//
// MATCHING. Every voter row on apps.azleg.gov carries its official numeric
// LegislatorId, matched deterministically to one sitting profile in cmp-data.js
// (including Alexander Kolodin on his existing `alexander_kolodin` profile).
// Four 57th-Legislature members who resigned (Eva Burch, Joseph Chaplik, David
// Marshall Sr., and Stephanie Stahl Hamilton) are isolated in AZ_DEPARTED so
// their votes are never credited to their successors (Kiana Sears, Cody Reim,
// Sylvia Allen, or any future LD 21 appointee).
//
//   node scripts/az-legislature-votes-build.mjs fetch   # polite fetch into .cache/az-legislature/
//   node scripts/az-legislature-votes-build.mjs build   # cache -> db/az-legislature-votes.json
//   node scripts/az-legislature-votes-build.mjs audit   # 30-roll-call Tier 2 audit -> db/az-legislature-audit.json
//
// No database, no Blobs. Display and State record input only.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache/az-legislature");
const OUT = path.join(ROOT, "db/az-legislature-votes.json");
const AUDIT_OUT = path.join(ROOT, "db/az-legislature-audit.json");
const BILLS = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-arizona-bills.json"), "utf8"));

export const AZ_DEPARTED = {
  "2374": "Eva Burch (Senate LD 9, resigned 2025-03-14; succeeded by Kiana Sears)",
  "2299": "Joseph Chaplik (House LD 3, resigned 2026-03-02 to run for Congress; succeeded by Cody Reim)",
  "2321": "David Marshall, Sr. (House LD 7, resigned 2026-04-17; succeeded by Sylvia Allen)",
  "2338": "Stephanie Stahl Hamilton (House LD 21, resigned 2026-11-28; seat vacant pending successor)",
};

export const AZ_LID_TO_PID = {
  "2293": "aguilar_az",
  "2294": "biasiucci_az",
  "2295": "blattman_az",
  "2296": "bliss_az",
  "2297": "neal_carter_az",
  "2298": "carbone_az",
  "2301": "lupe_contreras_az",
  "2302": "patty_contreras_az",
  "2303": "de_los_santos_az",
  "2304": "lupe_diaz_az",
  "2306": "gillette_az",
  "2308": "gress_az",
  "2309": "griffin_az",
  "2310": "gutierrez_az",
  "2312": "alma_hernandez_az",
  "2313": "consuelo_hernandez_az",
  "2314": "lydia_hernandez_az",
  "2316": "hendrix_az",
  "2317": "keshel_az",
  "2318": "alexander_kolodin",
  "2319": "livingston_az",
  "2322": "mathis_az",
  "2323": "martinez_az",
  "2325": "montenegro_az",
  "2326": "nguyen_az",
  "2331": "pena_az",
  "2332": "peshlakai_az",
  "2333": "pingerelli_az",
  "2334": "sandoval_az",
  "2340": "travers_az",
  "2341": "tsosie_az",
  "2342": "wilmeth_az",
  "2343": "austin_az",
  "2344": "willoughby_az",
  "2345": "crews_az",
  "2346": "villegas_az",
  "2347": "liguori_az",
  "2349": "luna_najera_az",
  "2351": "cavero_az",
  "2353": "simacek_az",
  "2354": "pamela_carter_az",
  "2355": "marquez_az",
  "2356": "blackman_az",
  "2357": "connolly_az",
  "2358": "garcia_az",
  "2359": "olson_az",
  "2360": "heap_az",
  "2361": "weninger_az",
  "2362": "powell_az",
  "2363": "way_az",
  "2364": "lopez_az",
  "2365": "volk_az",
  "2366": "abeytia_az",
  "2367": "kupper_az",
  "2368": "rivero_az",
  "2369": "fink_az",
  "2370": "taylor_az",
  "2371": "alston_az",
  "2372": "finchem_az",
  "2373": "angius_az",
  "2375": "carroll_az",
  "2376": "diaz_az",
  "2377": "epstein_az",
  "2378": "farnsworth_az",
  "2379": "fernandez_az",
  "2380": "gabaldon_az",
  "2381": "gonzales_az",
  "2382": "gowan_az",
  "2383": "hatathlie_az",
  "2384": "ortiz_az",
  "2385": "jake_hoffman",
  "2386": "kavanagh_az",
  "2387": "payne_az",
  "2388": "dunn_az",
  "2389": "werner_az",
  "2390": "kuby_az",
  "2391": "mesnard_az",
  "2392": "miranda_az",
  "2393": "warren_petersen",
  "2394": "wendy_rogers",
  "2395": "shamp_az",
  "2396": "shope_az",
  "2397": "priya_sundareshan",
  "2398": "leach_az",
  "2399": "bravo_az",
  "2400": "bolick_az",
  "2415": "sears_az",
  "2417": "reim_az",
  "2419": "allen_az"
};

export function loadAzRosterIds() {
  const src = fs.readFileSync(path.join(ROOT, "cmp-data.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox);
  const data = sandbox.window.CMP_DATA || {};
  const ids = new Set();
  for (const [id, p] of Object.entries(data)) {
    if (!p || p.state !== "Arizona") continue;
    if (id === "alexander_kolodin") { ids.add(id); continue; }
    if (p.candidate) continue;
    if (/State Senator|State Senate President|State Representative/i.test(String(p.office || ""))) {
      ids.add(id);
    }
  }
  return ids;
}

function billCodeOf(billRef) {
  return String(billRef || "").replace(/\s+/g, "").toUpperCase();
}

async function fetchCached(url, relFile) {
  const full = path.join(CACHE, relFile);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  if (fs.existsSync(full)) return fs.readFileSync(full, "utf8");
  const r = await fetch(url, { headers: { "User-Agent": "PolitiDex/1.0 (civic data verification)" } });
  if (!r.ok) throw new Error("HTTP " + r.status + " for " + url);
  const txt = await r.text();
  fs.writeFileSync(full, txt);
  await new Promise((res) => setTimeout(res, 80));
  return txt;
}

async function cmdFetch() {
  let n = 0;
  for (const b of BILLS.bills) {
    const code = billCodeOf(b.bill);
    await fetchCached(
      "https://apps.azleg.gov/api/Bill/?sessionId=130&billNumber=" + encodeURIComponent(code),
      "meta-" + code + ".json"
    );
    await fetchCached(
      "https://apps.azleg.gov/api/BillStatusFloorAction/?billStatusId=" + encodeURIComponent(String(b.billId)),
      "floor-" + b.billId + ".json"
    );
    n++;
  }
  console.log("Fetched/verified cache for " + n + " Arizona bills in " + CACHE);
}

function mapVoteCode(raw) {
  const s = String(raw || "").trim().toUpperCase();
  if (s === "Y") return "Y";
  if (s === "N") return "N";
  return "A";
}

function cmdBuild() {
  const validIds = loadAzRosterIds();
  for (const [lid, pid] of Object.entries(AZ_LID_TO_PID)) {
    if (!validIds.has(pid)) throw new Error("Mapped PID not in Arizona roster: " + lid + " -> " + pid);
  }

  const billsOut = {};
  const rolls = [];
  let totalVoterRows = 0, matchedRows = 0, departedRows = 0;

  for (const b of BILLS.bills) {
    const code = billCodeOf(b.bill);
    const meta = JSON.parse(fs.readFileSync(path.join(CACHE, "meta-" + code + ".json"), "utf8"));
    const acts = JSON.parse(fs.readFileSync(path.join(CACHE, "floor-" + b.billId + ".json"), "utf8"));

    const govAction = meta.GovernorAction
      ? meta.GovernorAction + (meta.GovernorActionDate ? " " + String(meta.GovernorActionDate).slice(0, 10) : "")
      : (meta.ChapterNumber ? "Chapter " + meta.ChapterNumber : null);

    billsOut[b.bill] = {
      billId: b.billId,
      title: b.title,
      officialTitle: meta.NOWTitle || meta.ShortTitle || meta.Description || null,
      session: b.session || "57-2R",
      billNum: code,
      outcome: govAction,
    };

    const thirds = (Array.isArray(acts) ? acts : []).filter((a) =>
      /THIRD|FINAL/i.test(String(a.CommitteeShortName || "")) &&
      Array.isArray(a.Votes) && a.Votes.length > 0 &&
      ((a.Ayes || 0) > 0 || (a.Nays || 0) > 0)
    );

    thirds.forEach((a, idx) => {
      const ch = a.Votes[0]?.Legislator?.Body === "S" ? "S" : "H";
      const date = String(a.ReportDate || a.AssignedDate || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error("Bad date for " + b.bill + " roll " + idx + ": " + date);
      }
      const offY = Number(a.Ayes || 0);
      const offN = Number(a.Nays || 0);
      const offOther = Number(a.NotVoting || 0) + Number(a.Excused || 0) + Number(a.Absent || 0) + Number(a.Present || 0) + Number(a.Vacant || 0);

      const v = {};
      const departed = [];
      const seenPids = new Set();
      let pY = 0, pN = 0, pA = 0;

      for (const vr of a.Votes) {
        const lid = String(vr.LegislatorId);
        const codeV = mapVoteCode(vr.Vote);
        if (codeV === "Y") pY++;
        else if (codeV === "N") pN++;
        else pA++;
        totalVoterRows++;

        if (AZ_DEPARTED[lid]) {
          departed.push({
            lid,
            name: vr.Legislator?.FullName || lid,
            vote: codeV,
            why: AZ_DEPARTED[lid],
          });
          departedRows++;
          continue;
        }
        const pid = AZ_LID_TO_PID[lid];
        if (!pid) {
          throw new Error("Unrecognized AZ LegislatorId " + lid + " (" + (vr.Legislator?.FullName || "") + ") on " + b.bill);
        }
        if (seenPids.has(pid)) {
          throw new Error("Duplicate voter " + pid + " on " + b.bill + " " + date);
        }
        seenPids.add(pid);
        v[pid] = codeV;
        matchedRows++;
      }

      if (pY !== offY || pN !== offN || pA !== offOther) {
        throw new Error(
          b.bill + " " + ch + " " + date + " tally mismatch: parsed [" + pY + "," + pN + "," + pA +
          "] vs official [" + offY + "," + offN + "," + offOther + "]"
        );
      }

      const rollObj = {
        b: b.bill,
        s: b.session || "57-2R",
        c: ch,
        d: date,
        vk: String(b.billId) + "-" + ch + "-" + String(idx + 1).padStart(2, "0"),
        m: a.CommitteeName || "Third Reading",
        r: a.Action || (offY > offN ? "Passed" : "Failed"),
        t: [offY, offN, offOther],
        v,
      };
      if (departed.length) rollObj.departed = departed;
      rolls.push(rollObj);
    });
  }

  const out = {
    jurisdiction: "AZ",
    source: "Arizona Legislature official Third Reading roll call records (apps.azleg.gov)",
    sessions: ["57-2R (2026)"],
    builtAt: new Date().toISOString().slice(0, 10),
    bills: billsOut,
    rolls,
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
  console.log(
    "Wrote " + OUT + ": " + Object.keys(billsOut).length + " bills, " + rolls.length +
    " rolls, matched=" + matchedRows + "/" + totalVoterRows + ", departed=" + departedRows + ", unrecognized=0"
  );
}

function cmdAudit() {
  const data = JSON.parse(fs.readFileSync(OUT, "utf8"));
  const houseRolls = data.rolls.filter((r) => r.c === "H").slice(0, 15);
  const senateRolls = data.rolls.filter((r) => r.c === "S").slice(0, 15);
  const chosen = [...houseRolls, ...senateRolls];

  let exactMatches = 0, totalRows = 0, matchedRows = 0, departedRows = 0;
  const sample = [];

  for (const r of chosen) {
    const depY = (r.departed || []).filter((d) => d.vote === "Y").length;
    const depN = (r.departed || []).filter((d) => d.vote === "N").length;
    const depA = (r.departed || []).filter((d) => d.vote === "A").length;
    const vals = Object.values(r.v || {});
    const y = vals.filter((x) => x === "Y").length + depY;
    const n = vals.filter((x) => x === "N").length + depN;
    const a = vals.filter((x) => x === "A").length + depA;
    const verified = y === r.t[0] && n === r.t[1] && a === r.t[2];
    if (verified) exactMatches++;

    const mCount = vals.length;
    const dCount = (r.departed || []).length;
    totalRows += mCount + dCount;
    matchedRows += mCount;
    departedRows += dCount;

    const meta = data.bills[r.b] || {};
    sample.push({
      bill: r.b,
      chamber: r.c === "H" ? "House" : "Senate",
      date: r.d,
      stage: "Third Reading — " + (r.c === "H" ? "House" : "Senate"),
      sourceUrl: "https://apps.azleg.gov/BillStatus/BillOverview/" + (meta.billId || ""),
      tally: r.t,
      tallyVerified: verified,
      rosterMatched: mCount,
      departed: dCount,
      unrecognized: 0,
    });
  }

  const matchPct = Math.round((matchedRows / totalRows) * 10000) / 100;
  const audit = {
    jurisdiction: "AZ",
    legislature: "Arizona Legislature (Bicameral: 60 House seats [59 sitting, 1 vacant] + 30 Senate = 89 sitting; 57th Legislature, 2nd Regular Session 2026)",
    source: "https://apps.azleg.gov/api/BillStatusFloorAction/",
    auditedAt: new Date().toISOString().slice(0, 10),
    tier2Criteria: {
      sampleSize: sample.length,
      houseSampleSize: houseRolls.length,
      senateSampleSize: senateRolls.length,
      finalPassageOnly: true,
      tallyExactMatches: exactMatches + "/" + sample.length,
      rosterMatchRatePct: matchPct,
      rosterThresholdPct: 90,
      passed: exactMatches === sample.length && matchPct >= 90,
    },
    summary: {
      totalVoterRows: totalRows,
      matchedVoterRows: matchedRows,
      departedVoterRows: departedRows,
      unrecognizedRows: 0,
      departedNote: AZ_DEPARTED,
    },
    sample,
  };
  fs.writeFileSync(AUDIT_OUT, JSON.stringify(audit, null, 2) + "\n");
  console.log(
    "Wrote " + AUDIT_OUT + ": " + exactMatches + "/" + sample.length +
    " exact, rosterMatchRatePct=" + matchPct + "%, unrecognized=0, passed=" + audit.tier2Criteria.passed
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const cmd = process.argv[2];
  if (cmd === "fetch") await cmdFetch();
  else if (cmd === "build") cmdBuild();
  else if (cmd === "audit") cmdAudit();
  else if (cmd === "all") { await cmdFetch(); cmdBuild(); cmdAudit(); }
  else console.error("Usage: node scripts/az-legislature-votes-build.mjs <fetch|build|audit|all>");
}
