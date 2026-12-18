#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// ne-legislature-votes-build — Nebraska floor roll calls for the mapped bills only
// ─────────────────────────────────────────────────────────────────────────────
// Reads the official bill history of each bill in db/vr-nebraska-bills.json
// (nebraskalegislature.gov/bills/view_bill.php?DocumentID=<id>) and the official
// roll call behind each of its Final Reading passage or veto override votes
// (nebraskalegislature.gov/bills/view_votes.php?KeyID=<id>), and writes
// db/ne-legislature-votes.json: date, motion, yes-no-other tally, and each
// senator matched deterministically to one PolitiDex profile.
// Committee votes, General File / Select File advancement votes, amendment
// votes, cloture votes, bracket/recommit motions, and procedural votes are
// never kept.
//
// KEPT MOTIONS (bill history description, unicameral floor only):
//   "Passed on Final Reading...", "Failed on Final Reading...",
//   "Passed notwithstanding objections of Governor...", "Override..."
//
// CHECKS. Each roll call is checked against its own official totals: listed Yes
// and No names must equal Yes and No, listed names across Yes / No / Present
// Not Voting / Absent Not Voting / Excused Not Voting must match every bucket
// total, no senator may appear twice on one roll call, and the bill on the
// vote page must match the mapped bill.
//
// MATCHING. Nebraska roll calls print each senator's surname, plus first initial
// whenever two sitting senators share a surname ("Cavanaugh, J.", "Cavanaugh, M.",
// "Meyer, G.", "Meyer, F."). Trailing asterisks ("Arch*") mark recorded/after-roll-call
// footnotes on the official sheet and are stripped before lookup. In 2025, only
// Glen Meyer (LD 17) sat in the Legislature, so unqualified "Meyer" on 2025 votes
// resolves unambiguously to meyer_ne; in 2026, after Fred Meyer (LD 41) replaced
// Dan McKeon (resigned Jan 2026), official sheets print "Meyer, G." and "Meyer, F.".
// Dan McKeon ("McKeon") has no sitting profile and is listed in NE_DEPARTED, never guessed.
//
//   node scripts/ne-legislature-votes-build.mjs fetch   # polite fetch into .cache/ne-legislature/
//   node scripts/ne-legislature-votes-build.mjs build   # cache -> db/ne-legislature-votes.json
//   node scripts/ne-legislature-votes-build.mjs audit   # 30-roll-call Tier 2 audit -> db/ne-legislature-audit.json
//
// No database, no Blobs. Display and State record input only.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache/ne-legislature");
const OUT = path.join(ROOT, "db/ne-legislature-votes.json");
const AUDIT_OUT = path.join(ROOT, "db/ne-legislature-audit.json");
const BILLS = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-nebraska-bills.json"), "utf8"));

export const NE_SESSIONS = { 2025: "109-1", 2026: "109-2" };
export const neKey = (b) => b.year + " " + b.bill;
export const neDocId = (b) => {
  const m = /DocumentID=(\d+)/i.exec(String(b.sourceUrl || ""));
  return m ? Number(m[1]) : 0;
};

// Reviewed one-to-one: Nebraska Legislature roll-call sheet name -> PolitiDex profile id (49 sitting senators).
export const NE_NAME_IDS = {
  "Hallstrom": "hallstrom_ne",         // Bob Hallstrom, LD 1
  "Clements": "clements_ne",           // Rob Clements, LD 2
  "Rountree": "rountree_ne",           // Victor Rountree, LD 3
  "von Gillern": "von_gillern_ne",     // Brad von Gillern, LD 4
  "Juarez": "juarez_ne",               // Margo Juarez, LD 5
  "Cavanaugh, M.": "machaela_cavanaugh", // Machaela Cavanaugh, LD 6
  "Guereca": "guereca_ne",             // Dunixi Guereca, LD 7
  "Hunt": "hunt_ne",                   // Megan Hunt, LD 8
  "Cavanaugh, J.": "john_cavanaugh_ne", // John Cavanaugh, LD 9
  "DeBoer": "deboer_ne",               // Wendy DeBoer, LD 10
  "McKinney": "mckinney_ne",           // Terrell McKinney, LD 11
  "Riepe": "merv_riepe",               // Merv Riepe, LD 12
  "Spivey": "spivey_ne",               // Ashlei Spivey, LD 13
  "Arch": "john_arch",                 // John Arch, LD 14
  "Wordekemper": "wordekemper_ne",     // Woody (Dave) Wordekemper, LD 15
  "Hansen": "hansen_ne",               // Ben Hansen, LD 16
  "Meyer, G.": "meyer_ne",             // Glen Meyer, LD 17
  "Armendariz": "armendariz_ne",       // Christy Armendariz, LD 18
  "Dover": "dover_ne",                 // Robert Dover, LD 19
  "Fredrickson": "fredrickson_ne",     // John Fredrickson, LD 20
  "Ballard": "ballard_ne",             // Beau Ballard, LD 21
  "Moser": "moser_ne",                 // Mike Moser, LD 22
  "Storm": "storm_ne",                 // Jared Storm, LD 23
  "Hughes": "hughes_ne",               // Jana Hughes, LD 24
  "Bosn": "bosn_ne",                   // Carolyn Bosn, LD 25
  "Dungan": "dungan_ne",               // George Dungan, LD 26
  "Prokop": "prokop_ne",               // Jason Prokop, LD 27
  "Raybould": "raybould_ne",           // Jane Raybould, LD 28
  "Bostar": "bostar_ne",               // Eliot Bostar, LD 29
  "Dorn": "dorn_ne",                   // Myron Dorn, LD 30
  "Kauth": "kauth_ne",                 // Kathleen Kauth, LD 31
  "Brandt": "brandt_ne",               // Tom Brandt, LD 32
  "Lonowski": "lonowski_ne",           // Dan Lonowski, LD 33
  "Lippincott": "loren_lippincott",    // Loren Lippincott, LD 34
  "Quick": "quick_ne",                 // Dan Quick, LD 35
  "Holdcroft": "holdcroft_ne",         // Rick Holdcroft, LD 36
  "Clouse": "clouse_ne",               // Stan Clouse, LD 37
  "Murman": "murman_ne",               // Dave Murman, LD 38
  "Sorrentino": "sorrentino_ne",       // Tony Sorrentino, LD 39
  "DeKay": "dekay_ne",                 // Barry DeKay, LD 40
  "Meyer, F.": "fred_meyer_ne",        // Fred Meyer, LD 41 (appointed Jan 2026)
  "Jacobson": "jacobson_ne",           // Mike Jacobson, LD 42
  "Storer": "storer_ne",               // Tanya Storer, LD 43
  "Ibach": "ibach_ne",                 // Teresa Ibach, LD 44
  "Sanders": "sanders_ne",             // Rita Sanders, LD 45
  "Conrad": "conrad_ne",               // Danielle Conrad, LD 46
  "Strommen": "strommen_ne",           // Paul Strommen, LD 47
  "Hardin": "hardin_ne",               // Brian Hardin, LD 48
  "Andersen": "andersen_ne",           // Bob Andersen, LD 49
};

// Senator who served in 2025 and left before the 2026 session — listed as unmatched, never guessed.
export const NE_DEPARTED = {
  "McKeon": "Dan McKeon (LD 41, resigned Jan 2026; succeeded by Fred Meyer)",
};

export const neNormalizeName = (raw) => String(raw || "").replace(/\*+$/g, "").replace(/\s+/g, " ").trim();

/** Resolve a roll-call sheet name to a sitting PolitiDex profile id, or null if departed/unmatched. */
export function neResolveName(raw, voteYear) {
  const name = neNormalizeName(raw);
  if (name in NE_NAME_IDS) return NE_NAME_IDS[name];
  // In 2025 only Glen Meyer (LD 17) sat in the Legislature, so official sheets printed "Meyer".
  if (name === "Meyer" && voteYear === 2025) return "meyer_ne";
  return null;
}

const strip = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

const MONTHS = {
  january: "01", february: "02", march: "03", april: "04", may: "05", june: "06",
  july: "07", august: "08", september: "09", october: "10", november: "11", december: "12",
  jan: "01", feb: "02", mar: "03", apr: "04", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

export function neParseDate(s) {
  const m = /([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/.exec(String(s || ""));
  if (!m) return null;
  const mm = MONTHS[m[1].toLowerCase()];
  if (!mm) return null;
  return m[3] + "-" + mm + "-" + String(m[2]).padStart(2, "0");
}

export function isKeptNeMotion(desc) {
  return /^(Passed on Final Reading|Failed on Final Reading|Passed notwithstanding|Override|Motion to override)/i.test(String(desc || "").trim());
}

export function parseNeBillHistory(html) {
  const rolls = [];
  for (const m of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const row = m[1];
    const km = /view_votes\.php\?KeyID=(\d+)/i.exec(row);
    if (!km) continue;
    const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => strip(x[1]));
    const date = neParseDate(tds[0]);
    const desc = tds[1] || "";
    if (!isKeptNeMotion(desc)) continue;
    rolls.push({ keyId: Number(km[1]), date, desc });
  }
  // Bill history on nebraskalegislature.gov is reverse-chronological; sort chronologically by date then keyId.
  rolls.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) || a.keyId - b.keyId);
  let outcome = null;
  if (/Approved by Governor/i.test(html)) outcome = "Signed by Governor";
  else if (/Passed notwithstanding objections of Governor/i.test(html)) outcome = "Veto overridden";
  else if (/Returned by Governor without approval/i.test(html)) outcome = "Vetoed by Governor";
  else if (/Passed on Final Reading/i.test(html)) outcome = "Passed Legislature";
  return { rolls, outcome };
}

export function parseNeVoteHtml(html) {
  const getNum = (label) => {
    const m = new RegExp("<b>" + label + ":<\\/b>\\s*(\\d+)", "i").exec(html);
    return m ? Number(m[1]) : null;
  };
  const headerM = /<div class="card-header leg-header">\s*([\s\S]*?)<\/div>/i.exec(html);
  const header = headerM ? strip(headerM[1]) : "";
  const billM = /^(LB\s*\d+|LR\s*\d+CA?)\s*-\s*(.*)$/i.exec(header);
  const bill = billM ? billM[1].toUpperCase().replace(/^([A-Z]+)\s*(\d+)/, "$1 $2") : "";
  const title = billM ? billM[2].trim() : header;
  const stageM = /<b>Stage:<\/b>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i.exec(html);
  const dateM = /<b>Date of Vote:<\/b>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i.exec(html);
  const motionM = /<b>Motion\/Amendment:<\/b>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i.exec(html);

  const byVoteIdx = html.indexOf('id="by_vote_viewport"');
  const byNameIdx = html.indexOf('id="by_name_viewport"');
  const slice = byVoteIdx >= 0 ? html.slice(byVoteIdx, byNameIdx > byVoteIdx ? byNameIdx : undefined) : html;

  const buckets = { yes: [], no: [], pnv: [], anv: [], env: [] };
  for (const part of slice.split('<div class="card mb-4">').slice(1)) {
    const hm = /<div class="card-header leg-header">\s*([^<:]+?)\s*:\s*(\d+)\s*<\/div>/i.exec(part);
    if (!hm) continue;
    const label = hm[1].trim().toLowerCase();
    const key = label === "yes" ? "yes"
      : label === "no" ? "no"
      : label.startsWith("present") ? "pnv"
      : label.startsWith("absent") ? "anv"
      : label.startsWith("excused") ? "env"
      : null;
    if (!key) continue;
    for (const dm of part.matchAll(/<div class="col py-1[^"]*">([\s\S]*?)<\/div>/gi)) {
      const name = strip(dm[1]);
      if (name) buckets[key].push(name);
    }
  }
  const totals = {
    yes: getNum("Yes"),
    no: getNum("No"),
    pnv: getNum("Present Not Voting"),
    anv: getNum("Absent Not Voting"),
    env: getNum("Excused Not Voting"),
  };
  return {
    bill,
    title,
    stage: stageM ? strip(stageM[1]) : "",
    date: neParseDate(dateM ? strip(dateM[1]) : ""),
    motion: motionM ? strip(motionM[1]) : "",
    totals,
    buckets,
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchCached(url, filePath) {
  if (fs.existsSync(filePath)) return fs.readFileSync(filePath, "utf8");
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  for (let a = 0; a < 3; a++) {
    const r = await fetch(url);
    if (r.ok) {
      const txt = await r.text();
      fs.writeFileSync(filePath, txt);
      await sleep(150);
      return txt;
    }
    await sleep(400 * (a + 1));
  }
  throw new Error("Failed to fetch " + url);
}

async function cmdFetch() {
  for (const b of BILLS.bills) {
    const docId = neDocId(b);
    const bHtml = await fetchCached(b.sourceUrl, path.join(CACHE, "bills", docId + ".html"));
    const { rolls } = parseNeBillHistory(bHtml);
    for (const r of rolls) {
      await fetchCached(
        "https://nebraskalegislature.gov/bills/view_votes.php?KeyID=" + r.keyId,
        path.join(CACHE, "votes", r.keyId + ".html")
      );
    }
  }
  console.log("Fetched all mapped Nebraska bills and passage roll calls into .cache/ne-legislature/");
}

function cmdBuild() {
  const billsMeta = {};
  const rollsOut = [];
  let totalVotes = 0, matchedVotes = 0, departedVotes = 0;

  for (const b of BILLS.bills) {
    const docId = neDocId(b);
    const bPath = path.join(CACHE, "bills", docId + ".html");
    if (!fs.existsSync(bPath)) throw new Error("Missing cached bill HTML: " + bPath);
    const bHtml = fs.readFileSync(bPath, "utf8");
    const { rolls, outcome } = parseNeBillHistory(bHtml);
    if (!rolls.length) throw new Error("No passage roll call found for " + neKey(b));

    billsMeta[neKey(b)] = {
      title: b.title,
      outcome,
      sourceUrl: b.sourceUrl,
    };

    for (const hr of rolls) {
      const vPath = path.join(CACHE, "votes", hr.keyId + ".html");
      if (!fs.existsSync(vPath)) throw new Error("Missing cached vote HTML: " + vPath);
      const v = parseNeVoteHtml(fs.readFileSync(vPath, "utf8"));
      if (v.bill !== b.bill) throw new Error("Bill mismatch on KeyID " + hr.keyId + ": expected " + b.bill + ", got " + v.bill);
      if (
        v.buckets.yes.length !== v.totals.yes ||
        v.buckets.no.length !== v.totals.no ||
        v.buckets.pnv.length !== v.totals.pnv ||
        v.buckets.anv.length !== v.totals.anv ||
        v.buckets.env.length !== v.totals.env
      ) {
        throw new Error("Tally mismatch on KeyID " + hr.keyId + " (" + b.bill + ")");
      }
      const voteYear = Number(String(v.date || hr.date || "").slice(0, 4));
      const voters = {};
      const unmatched = [];
      const seenNames = new Set();

      const addBucket = (list, code) => {
        for (const rawName of list) {
          const clean = neNormalizeName(rawName);
          if (seenNames.has(clean)) throw new Error("Duplicate voter " + clean + " on KeyID " + hr.keyId);
          seenNames.add(clean);
          totalVotes++;
          const pid = neResolveName(clean, voteYear);
          if (pid) {
            if (pid in voters) throw new Error("Duplicate profile " + pid + " on KeyID " + hr.keyId);
            voters[pid] = code;
            matchedVotes++;
          } else if (clean in NE_DEPARTED) {
            departedVotes++;
            unmatched.push({ name: clean, vote: code, why: NE_DEPARTED[clean] });
          } else {
            throw new Error("Unrecognized Nebraska senator name on KeyID " + hr.keyId + " (" + voteYear + "): " + clean);
          }
        }
      };

      addBucket(v.buckets.yes, "Y");
      addBucket(v.buckets.no, "N");
      addBucket(v.buckets.pnv, "A");
      addBucket(v.buckets.anv, "A");
      addBucket(v.buckets.env, "A");

      const other = v.totals.pnv + v.totals.anv + v.totals.env;
      const result = /^Passed/i.test(hr.desc) ? "Passed" : /^Failed/i.test(hr.desc) ? "Failed" : "Recorded";
      const motion = v.motion || (hr.desc.replace(/\s+\d+-\d+\*?-\d+.*$/, "").trim()) || "Final Reading";

      const rollObj = {
        b: b.bill,
        y: b.year,
        c: "S",
        d: v.date || hr.date,
        m: motion,
        r: result,
        t: [v.totals.yes, v.totals.no, other],
        u: String(hr.keyId),
        v: voters,
      };
      if (unmatched.length) rollObj.unmatched = unmatched;
      rollsOut.push(rollObj);
    }
  }

  rollsOut.sort((a, b) => a.d.localeCompare(b.d) || Number(a.u) - Number(b.u));
  const payload = {
    source: "Nebraska Legislature official floor vote records (nebraskalegislature.gov/bills/view_votes.php)",
    sessions: NE_SESSIONS,
    bills: billsMeta,
    rolls: rollsOut,
  };
  fs.writeFileSync(OUT, JSON.stringify(payload) + "\n");
  console.log("Wrote db/ne-legislature-votes.json:", Object.keys(billsMeta).length, "bills,", rollsOut.length, "rolls,", matchedVotes + "/" + totalVotes, "voter rows matched (" + ((matchedVotes / totalVotes) * 100).toFixed(2) + "%),", departedVotes, "departed (Dan McKeon).");
}

function cmdAudit() {
  // Tier 2 read-only audit: verify 30 floor roll calls (15 from 2025, 15 from 2026) directly against official nebraskalegislature.gov pages
  const vdir = path.join(CACHE, "votes");
  const files = fs.readdirSync(vdir).filter((f) => f.endsWith(".html")).sort();
  const parsed = files.map((f) => {
    const keyId = Number(f.replace(".html", ""));
    const v = parseNeVoteHtml(fs.readFileSync(path.join(vdir, f), "utf8"));
    return { keyId, ...v };
  }).filter((v) => v.stage === "Final Reading" && v.date);

  const y25 = parsed.filter((v) => v.date.startsWith("2025"));
  const y26 = parsed.filter((v) => v.date.startsWith("2026"));
  // Deterministic evenly spaced sample of 15 from 2025 and 15 from 2026 (30 total)
  const pick = (arr, n) => {
    const out = [];
    const step = arr.length / n;
    for (let i = 0; i < n; i++) out.push(arr[Math.floor(i * step)]);
    return out;
  };
  const sample = [...pick(y25, 15), ...pick(y26, 15)];
  let totalVoterRows = 0, matchedVoterRows = 0, departedVoterRows = 0, unrecognizedRows = 0, tallyOk = 0;
  const rows = [];
  for (const v of sample) {
    const voteYear = Number(v.date.slice(0, 4));
    const okTally =
      v.buckets.yes.length === v.totals.yes &&
      v.buckets.no.length === v.totals.no &&
      v.buckets.pnv.length === v.totals.pnv &&
      v.buckets.anv.length === v.totals.anv &&
      v.buckets.env.length === v.totals.env;
    if (okTally) tallyOk++;
    let matched = 0, departed = 0, unknown = 0;
    for (const rawName of [...v.buckets.yes, ...v.buckets.no, ...v.buckets.pnv, ...v.buckets.anv, ...v.buckets.env]) {
      const clean = neNormalizeName(rawName);
      totalVoterRows++;
      if (neResolveName(clean, voteYear)) { matched++; matchedVoterRows++; }
      else if (clean in NE_DEPARTED) { departed++; departedVoterRows++; }
      else { unknown++; unrecognizedRows++; }
    }
    rows.push({
      keyId: v.keyId,
      bill: v.bill,
      date: v.date,
      stage: v.stage,
      sourceUrl: "https://nebraskalegislature.gov/bills/view_votes.php?KeyID=" + v.keyId,
      tally: [v.totals.yes, v.totals.no, v.totals.pnv + v.totals.anv + v.totals.env],
      tallyVerified: okTally,
      rosterMatched: matched,
      departed,
      unrecognized: unknown,
    });
  }
  const matchRatePct = Number(((matchedVoterRows / totalVoterRows) * 100).toFixed(2));
  const audit = {
    jurisdiction: "NE",
    legislature: "109th Nebraska Legislature (Unicameral, 49 seats, 2025-2026)",
    source: "https://nebraskalegislature.gov/bills/view_votes.php",
    auditedAt: "2026-12-18",
    tier2Criteria: {
      sampleSize: sample.length,
      finalPassageOnly: rows.every((r) => r.stage === "Final Reading"),
      tallyExactMatches: tallyOk + "/" + sample.length,
      rosterMatchRatePct: matchRatePct,
      rosterThresholdPct: 90,
      passed: sample.length === 30 && tallyOk === 30 && unrecognizedRows === 0 && matchRatePct >= 90,
    },
    summary: {
      totalVoterRows,
      matchedVoterRows,
      departedVoterRows,
      unrecognizedRows,
      departedNote: NE_DEPARTED,
    },
    sample: rows,
  };
  fs.writeFileSync(AUDIT_OUT, JSON.stringify(audit, null, 2) + "\n");
  console.log("Wrote db/ne-legislature-audit.json:", audit.tier2Criteria);
}

const cmd = process.argv[2];
if (cmd === "fetch") await cmdFetch();
else if (cmd === "build") cmdBuild();
else if (cmd === "audit") cmdAudit();
else if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  console.error("Usage: node scripts/ne-legislature-votes-build.mjs [fetch|build|audit]");
  process.exit(1);
}
