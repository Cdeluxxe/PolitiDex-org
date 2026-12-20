#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Build db/mo-legislature-votes.json + db/mo-legislature-audit.json from
// official 2025–2026 Missouri General Assembly (103rd GA) House & Senate
// Journal roll-call PDFs (house.mo.gov, documents.house.mo.gov, senate.mo.gov).
//
// ZERO BILL WEIGHTS. Every mapped bill has one official floor roll call per
// chamber (last passage, concurrence, or conference report vote). Every roll
// call is verified against its official AYES/NOES tally with 0 unrecognized
// names. Mid-session departed / vacant-seat members are recorded transparently
// in roll.departed and db/mo-legislature-audit.json.
// ─────────────────────────────────────────────────────────────────────────────

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CACHE_DIR = "/tmp/mo_pdfs";
fs.mkdirSync(CACHE_DIR, { recursive: true });

const billsFile = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-missouri-bills.json"), "utf8"));
const rosterSrc = fs.readFileSync(path.join(ROOT, "roster-seats/missouri.js"), "utf8");

// Parse Missouri active roster (154 House incl. Speaker Jon Patterson + 32 Senate = 186)
const houseRoster = [];
const senateRoster = [];
{
  const re = /"([^"]+)"\s*:\s*(\{[^}]+\})/g;
  let m;
  while ((m = re.exec(rosterSrc))) {
    const obj = JSON.parse(m[2]);
    if (obj.office === "Missouri State Representative" || obj.office === "State House Speaker") {
      houseRoster.push({ id: m[1], ...obj });
    } else if (obj.office === "Missouri State Senator") {
      senateRoster.push({ id: m[1], ...obj });
    }
  }
}

function normName(s) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`.]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function buildLookup(roster) {
  const byLast = new Map();
  const byDist = new Map();
  for (const m of roster) {
    const distNum = parseInt(String(m.district || "").replace(/\D+/g, ""), 10);
    if (distNum) byDist.set(distNum, m);
    const cleaned = m.name.replace(/,?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").trim();
    const parts = cleaned.split(/\s+/);
    const last = normName(parts[parts.length - 1]);
    if (!byLast.has(last)) byLast.set(last, []);
    byLast.get(last).push(m);
    if (parts.length >= 3) {
      const twoLast = normName(parts.slice(-2).join(" "));
      if (!byLast.has(twoLast)) byLast.set(twoLast, []);
      byLast.get(twoLast).push(m);
    }
  }
  return { byLast, byDist };
}

const houseLkp = buildLookup(houseRoster);
const senateLkp = buildLookup(senateRoster);

// Verified mid-session departed / vacant-seat 2025–2026 Missouri legislators
// (all 8 House seats and 2 Senate seats confirmed vacant on current roster)
const DEPARTED_HOUSE = {
  "Baker": "Former Rep. Ben Baker (HD 160) — departed during 103rd GA; seat vacant on current roster",
  "Brown 149": "Former Rep. Donnie Brown (HD 149) — departed during 103rd GA; seat vacant on current roster",
  "Crossley": "Former Rep. Aaron Crossley (HD 29) — departed during 103rd GA; seat vacant on current roster",
  "Deaton": "Former Rep. Dirk Deaton (HD 159) — departed during 103rd GA; seat vacant on current roster",
  "Jones 12": "Former Rep. Mike Jones (HD 12) — departed during 103rd GA; seat vacant on current roster",
  "Mackey": "Former Rep. Ian Mackey (HD 99) — departed during 103rd GA; seat vacant on current roster",
  "Sparks": "Former Rep. Justin Sparks (HD 110) — departed during 103rd GA; seat vacant on current roster",
  "Waller": "Former Rep. Ken Waller (HD 114) — departed during 103rd GA; seat vacant on current roster"
};
const DEPARTED_SENATE = {
  "Brattin": "Former Sen. Rick Brattin (SD 31) — departed during 103rd GA; seat vacant on current roster",
  "Fitzwater": "Former Sen. Travis Fitzwater (SD 10) — departed during 103rd GA; seat vacant on current roster"
};

function matchHouseToken(rawToken) {
  const tok = rawToken.trim();
  if (/^Mr\.?\s+Speaker$/i.test(tok) || /^Mr\.?$/i.test(tok)) return { id: "jon_patterson" };
  if (DEPARTED_HOUSE[tok]) return { departed: DEPARTED_HOUSE[tok] };
  const dm = /^(.+?)\s+(\d{1,3})$/.exec(tok);
  if (dm) {
    const dist = parseInt(dm[2], 10);
    const rec = houseLkp.byDist.get(dist);
    if (rec) return { id: rec.id };
    return { unknown: tok };
  }
  const key = normName(tok);
  const hits = houseLkp.byLast.get(key) || [];
  if (hits.length === 1) return { id: hits[0].id };
  return { unknown: tok };
}

function matchSenateToken(rawToken) {
  const tok = rawToken.trim();
  if (DEPARTED_SENATE[tok]) return { departed: DEPARTED_SENATE[tok] };
  const dm = /^(.+?)\s*\((\d{1,2})\)$/.exec(tok);
  if (dm) {
    const dist = parseInt(dm[2], 10);
    const rec = senateLkp.byDist.get(dist);
    if (rec) return { id: rec.id };
    return { unknown: tok };
  }
  const key = normName(tok);
  const hits = senateLkp.byLast.get(key) || [];
  if (hits.length === 1) return { id: hits[0].id };
  return { unknown: tok };
}

function fetchUrl(url, cacheKey) {
  const fname = cacheKey ? path.join(CACHE_DIR, cacheKey) : null;
  if (fname && fs.existsSync(fname) && fs.statSync(fname).size > 200) {
    return fs.readFileSync(fname, "utf8");
  }
  const out = execSync(`curl -sL --max-time 25 -A "Mozilla/5.0" ${JSON.stringify(url)}`, { maxBuffer: 10 * 1024 * 1024 }).toString("utf8");
  if (fname && out.length > 200) fs.writeFileSync(fname, out);
  return out;
}

function downloadPdf(url) {
  const cleanUrl = url.split("#")[0].replace("https://house.mo.gov/billtracking/", "https://documents.house.mo.gov/billtracking/");
  const fname = path.join(CACHE_DIR, cleanUrl.replace(/[^a-zA-Z0-9._-]/g, "_"));
  if (!fs.existsSync(fname) || fs.statSync(fname).size < 1000) {
    execSync(`curl -sL --max-time 30 -A "Mozilla/5.0" ${JSON.stringify(cleanUrl)} -o ${JSON.stringify(fname)}`);
  }
  return fname;
}

function pdfText(pdfPath, firstPage, lastPage) {
  const args = firstPage ? `-f ${Math.max(1, firstPage)} -l ${lastPage || firstPage}` : "";
  return execSync(`pdftotext ${args} -layout ${JSON.stringify(pdfPath)} -`, { maxBuffer: 15 * 1024 * 1024 }).toString("utf8");
}

function buildSenateJournalIndex(year) {
  const html = fetchUrl(`https://www.senate.mo.gov/journallist/?SelectedYear=${year}`, `sen_jrn_list_${year}.html`);
  const entries = [];
  const re = /href="(\/(?:25|26)info\/Journals\/R[Dd]ay\d{2}\d{4}(\d+)-(\d+)\.pdf)"/gi;
  let m;
  while ((m = re.exec(html))) {
    entries.push({
      url: "https://www.senate.mo.gov" + m[1],
      startPage: parseInt(m[2], 10),
      endPage: parseInt(m[3], 10)
    });
  }
  return entries;
}

const senJrnIndex = {
  2025: buildSenateJournalIndex(2025),
  2026: buildSenateJournalIndex(2026)
};

function findSenateJournalByPage(year, pageNum) {
  const list = senJrnIndex[year] || [];
  const hit = list.find(e => pageNum >= e.startPage && pageNum <= e.endPage);
  if (!hit) return null;
  const pdfPage = pageNum - hit.startPage + 1;
  return { url: `${hit.url}#page=${pdfPage}`, pdfPage };
}

function parseHouseActions(html) {
  const rows = html.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
  const parsed = [];
  for (const tr of rows) {
    const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (tds.length < 3) continue;
    const date = tds[0].replace(/<[^>]+>/g, "").trim();
    const jrn = tds[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const jrnLinks = [...tds[1].matchAll(/href="([^"]+)"/gi)].map(m => m[1]);
    const desc = tds[2].replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    const tallyM = desc.match(/AYES:\s*(\d+)\s+NOES:\s*(\d+)(?:\s+PRESENT:\s*(\d+))?/i);
    parsed.push({
      date, jrn, jrnLink: jrnLinks[0] || null, desc,
      ayes: tallyM ? +tallyM[1] : null,
      noes: tallyM ? +tallyM[2] : null,
      present: tallyM && tallyM[3] ? +tallyM[3] : null
    });
  }
  return parsed;
}

function isoDate(mdy) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(mdy || "").trim());
  if (!m) return mdy;
  return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

function extractDirectPdfUrl(viewerUrl) {
  if (!viewerUrl) return null;
  const fm = /file=(https?:\/\/[^&#]+\.pdf(?:#page=\d+)?)/i.exec(viewerUrl);
  const raw = fm ? fm[1] : viewerUrl;
  return raw.replace("https://house.mo.gov/billtracking/", "https://documents.house.mo.gov/billtracking/");
}

function parseHouseRollBlock(text, expectedAyes, expectedNoes) {
  const blocks = [...text.matchAll(/AYES:\s*0*(\d+)\s*\n([\s\S]*?)NOES:\s*0*(\d+)\s*\n([\s\S]*?)(?:PRESENT:\s*0*(\d+)\s*\n([\s\S]*?))?(?:ABSENT WITH LEAVE:\s*0*(\d+)\s*\n([\s\S]*?))?(?:VACANCIES:|Speaker|On motion|Representative|declared)/gi)];
  let chosen = null;
  if (expectedAyes != null && expectedNoes != null) {
    chosen = blocks.find(b => +b[1] === expectedAyes && +b[3] === expectedNoes);
  }
  if (!chosen) chosen = blocks[0];
  if (!chosen) return null;

  const splitNames = (chunk) => {
    if (!chunk) return [];
    const lines = chunk.split(/\r?\n/);
    const names = [];
    for (const line of lines) {
      if (/Journal of the House/i.test(line)) continue;
      if (/(?:First|Second|Third|Fourth|Fifth|Sixth|Seventh|Eighth|Ninth|Tenth|Eleventh|Twelfth|Thirteenth|Fourteenth|Fifteenth|Sixteenth|Seventeenth|Eighteenth|Nineteenth|Twentieth|Thirtieth|Fortieth|Fiftieth|Sixtieth|Seventieth|Day[–—-])/i.test(line)) continue;
      if (/^\s*ABSENT:\s*\d+/i.test(line)) continue;
      const trimmed = line.replace(/^\f/, "").trim();
      if (!trimmed) continue;
      for (const tok of trimmed.split(/\s{2,}/)) {
        const t = tok.trim();
        if (t && !/^\d+$/.test(t)) names.push(t);
      }
    }
    return names;
  };

  return {
    officialAyes: +chosen[1],
    officialNoes: +chosen[3],
    officialPresent: chosen[5] ? +chosen[5] : 0,
    officialAbsent: chosen[7] ? +chosen[7] : 0,
    ayes: splitNames(chosen[2]),
    noes: splitNames(chosen[4]),
    present: splitNames(chosen[6]),
    absent: splitNames(chosen[8])
  };
}

function parseSenateRollBlock(text, expectedYeas, expectedNays) {
  // Strip Senate page header/footer lines first so page breaks mid-vote never break matching
  const cleanedText = text
    .split(/\r?\n/)
    .filter(line => !/Journal of the Senate/i.test(line) && !/Day\s*[-–—]\s*(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/i.test(line))
    .join("\n")
    .replace(/\f/g, "");

  const blocks = [...cleanedText.matchAll(/YEAS[—-]Senators?\s*\n([\s\S]*?)[—-](\d+)\s*\n\s*NAYS[—-]Senators?([\s\S]*?)(?=\n\s*(?:Absent|Vacancies|The Lieutenant Governor|President|Senator |was declared))/gi)];

  const parseNames = (chunk) => {
    if (!chunk) return [];
    const cleaned = chunk.replace(/[—-]\d+\s*$/, "").replace(/^[—-]\s*None\b/i, "").replace(/[—-]None\b/i, "");
    const lines = cleaned.split(/\r?\n/);
    const names = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || /^None$/i.test(trimmed)) continue;
      for (const tok of trimmed.split(/\s{2,}/)) {
        const t = tok.replace(/[—-]\d+$/, "").replace(/^[—-]+/, "").trim();
        if (t && !/^\d+$/.test(t) && !/^None$/i.test(t)) names.push(t);
      }
    }
    return names;
  };

  const extractNaysCount = (nChunk) => {
    if (/^[—-]?\s*None\b/i.test(nChunk.trim())) return 0;
    const m = /[—-](\d+)\s*$/.exec(nChunk.trim());
    return m ? +m[1] : 0;
  };

  let chosen = null;
  if (expectedYeas != null && expectedNays != null) {
    chosen = blocks.find(b => +b[2] === expectedYeas && extractNaysCount(b[3]) === expectedNays);
  }
  if (!chosen) chosen = blocks[0];
  if (!chosen) return null;

  const officialNays = extractNaysCount(chosen[3]);
  const afterStart = chosen.index + chosen[0].length;
  const afterText = cleanedText.slice(afterStart, afterStart + 700);
  const absNames = [];
  for (const am of afterText.matchAll(/Absent(?:\s+with\s+leave)?[—-]Senators?([\s\S]*?)(?=\n\s*(?:Absent|Vacancies|The |Senator |On motion)|$)/gi)) {
    if (!/^[—-]?\s*None\b/i.test(am[1].trim())) {
      absNames.push(...parseNames(am[1]));
    }
  }

  return {
    officialAyes: +chosen[2],
    officialNoes: officialNays,
    ayes: parseNames(chosen[1]),
    noes: parseNames(chosen[3]),
    absent: absNames
  };
}

function buildRollRecord(bill, session, chamber, date, motion, url, parsed) {
  const v = {};
  const departed = [];
  const unknowns = [];
  const matcher = chamber === "H" ? matchHouseToken : matchSenateToken;

  const addGroup = (names, code) => {
    for (const raw of names) {
      const m = matcher(raw);
      if (m.id) {
        v[m.id] = code;
      } else if (m.departed) {
        departed.push({ name: raw, vote: code, why: m.departed });
      } else {
        unknowns.push(raw);
      }
    }
  };

  addGroup(parsed.ayes, "Y");
  addGroup(parsed.noes, "N");
  addGroup([...(parsed.present || []), ...(parsed.absent || [])], "A");

  const notVoting = (parsed.officialPresent || 0) + (parsed.officialAbsent || parsed.absent?.length || 0);
  return {
    roll: {
      b: bill,
      s: session,
      c: chamber,
      d: date,
      m: motion,
      r: "Passed",
      t: [parsed.officialAyes, parsed.officialNoes, notVoting],
      u: url,
      v,
      ...(departed.length ? { departed } : {})
    },
    unknowns
  };
}

const rolls = [];
const billsMeta = {};
const failures = [];
const allUnknowns = [];

for (const b of billsFile.bills) {
  const billNoSpace = b.bill.replace(/\s+/g, "");
  const isHB = billNoSpace.startsWith("HB");
  let hInfo = null, sInfo = null;

  billsMeta[b.bill] = {
    title: b.title,
    officialTitle: b.title,
    session: b.session,
    billNum: b.bill,
    outcome: "Enacted",
    sourceUrl: b.sourceUrl
  };

  if (isHB) {
    const html = fetchUrl(`https://house.mo.gov/BillActions.aspx?bill=${billNoSpace}&year=${b.year}&code=R`, `hact_${b.year}_${billNoSpace}.html`);
    const actions = parseHouseActions(html);
    const floorVotes = actions.filter(a =>
      a.ayes !== null &&
      !/Committee|Do Pass|Reported|Subcommittee/i.test(a.desc) &&
      /Third Read|Truly Agreed|Concur|Conference|Passed|Adopt/i.test(a.desc) &&
      !/Emergency Clause/i.test(a.desc)
    );
    const hVotes = floorVotes.filter(v => (v.ayes + v.noes) > 34 || /^H\b/.test(v.jrn) || /\(H\)/.test(v.desc));
    const sVotes = floorVotes.filter(v => (v.ayes + v.noes) <= 34 && (/^S\b/.test(v.jrn) || /\(S\)/.test(v.desc) || !/^H\b/.test(v.jrn)));
    const lastH = hVotes[hVotes.length - 1];
    const lastS = sVotes[sVotes.length - 1];

    if (lastH) {
      let pdfUrl = extractDirectPdfUrl(lastH.jrnLink);
      let pdfPage = 1;
      if (!pdfUrl) {
        const sameDateWithLink = actions.find(a => a.date === lastH.date && a.jrnLink && /jrnpdf\/jrn\d+\.pdf/i.test(a.jrnLink));
        if (sameDateWithLink) {
          const baseUrl = extractDirectPdfUrl(sameDateWithLink.jrnLink);
          const pM = /#page=(\d+)/.exec(baseUrl);
          const hPgBase = parseInt((sameDateWithLink.jrn.match(/H\s*(\d+)/) || [])[1] || "0", 10);
          const hPgTarget = parseInt((lastH.jrn.match(/H\s*(\d+)/) || [])[1] || "0", 10);
          if (pM && hPgBase && hPgTarget) {
            pdfPage = parseInt(pM[1], 10) + (hPgTarget - hPgBase);
            pdfUrl = baseUrl.split("#")[0] + `#page=${pdfPage}`;
          }
        }
      } else {
        const pM = /#page=(\d+)/.exec(pdfUrl);
        if (pM) pdfPage = parseInt(pM[1], 10);
      }
      if (pdfUrl) {
        const pdfPath = downloadPdf(pdfUrl);
        const txt = pdfText(pdfPath, pdfPage - 1, pdfPage + 2);
        const parsed = parseHouseRollBlock(txt, lastH.ayes, lastH.noes);
        hInfo = { date: isoDate(lastH.date), url: pdfUrl, motion: lastH.desc.replace(/\s*-\s*AYES:.*$/i, "").trim(), parsed };
      }
    }

    if (lastS) {
      const sPgM = /S\s*(\d+)/.exec(lastS.jrn);
      if (sPgM) {
        const sJrn = findSenateJournalByPage(b.year, parseInt(sPgM[1], 10));
        if (sJrn) {
          const pdfPath = downloadPdf(sJrn.url);
          const txt = pdfText(pdfPath, sJrn.pdfPage - 1, sJrn.pdfPage + 3);
          const parsed = parseSenateRollBlock(txt, lastS.ayes, lastS.noes);
          sInfo = { date: isoDate(lastS.date), url: sJrn.url, motion: lastS.desc.replace(/\s*-\s*AYES:.*$/i, "").trim(), parsed };
        }
      }
    }
  } else {
    const billIdM = b.sourceUrl.match(/billid=(\d+)/i);
    const numM = b.bill.match(/\d+/);
    const actUrl = `https://www.senate.mo.gov/BillTracking/Bills/BillInformation?year=${b.year}&billId=${billIdM[1]}&billPrefix=SB&billSuffix=${numM[0]}&handler=Actions`;
    const html = fetchUrl(actUrl, `sact_${b.year}_${billNoSpace}.html`);
    const rows = (html.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || []).map(tr => ({
      text: tr.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(),
      links: [...tr.matchAll(/href="([^"]+)"/gi)].map(m => m[1])
    }));
    const hPass = rows.find(r => /H Third Read and Passed|H Concur|H Adopt.*Conference|House.*Passed/i.test(r.text) && !/^\d{2}\/\d{2}\/\d{4}\s+EC /i.test(r.text) && r.links.some(l => /jrnpdf/i.test(l)));
    const sPass = rows.find(r => /S Third Read and Passed|S Concur|S Adopt.*Conference|S Truly Agreed/i.test(r.text) && r.links.some(l => /pdf-jrnl|Journals/i.test(l)))
      || rows.find(r => /Truly Agreed/i.test(r.text) && r.links.some(l => /pdf-jrnl|Journals/i.test(l)));

    if (hPass) {
      const link = extractDirectPdfUrl(hPass.links.find(l => /jrnpdf/i.test(l)));
      const pM = /#page=(\d+)/.exec(link);
      const pdfPage = pM ? parseInt(pM[1], 10) : 1;
      const pdfPath = downloadPdf(link);
      const txt = pdfText(pdfPath, pdfPage - 1, pdfPage + 2);
      const num = b.bill.replace(/^SB\s+/, "");
      const billRe = new RegExp("(?:Bill No\\.?\\s*|SB\\s+)" + num + "\\b", "gi");
      const billHits = [...txt.matchAll(billRe)].map(m => m.index);
      const idx = billHits.find(i => /AYES:|YEAS[—-]Senators?/i.test(txt.slice(i, i + 1800))) ?? (billHits[0] ?? txt.indexOf(b.bill));
      const parsed = parseHouseRollBlock(idx >= 0 ? txt.slice(idx) : txt, null, null);
      const dM = /^(\d{2}\/\d{2}\/\d{4})/.exec(hPass.text);
      hInfo = { date: dM ? isoDate(dM[1]) : "", url: link, motion: hPass.text.replace(/^\d{2}\/\d{2}\/\d{4}\s*/, "").replace(/\s+H\d+.*$/, "").trim(), parsed };
    }
    if (sPass) {
      const link = sPass.links.find(l => /pdf-jrnl|Journals/i.test(l));
      const pM = /#page=(\d+)/.exec(link);
      const pdfPage = pM ? parseInt(pM[1], 10) : 1;
      const pdfPath = downloadPdf(link);
      const txt = pdfText(pdfPath, pdfPage - 1, pdfPage + 3);
      const num = b.bill.replace(/^SB\s+/, "");
      const billRe = new RegExp("(?:Bill No\\.?\\s*|SB\\s+)" + num + "\\b", "gi");
      const billHits = [...txt.matchAll(billRe)].map(m => m.index);
      const idx = billHits.find(i => /AYES:|YEAS[—-]Senators?/i.test(txt.slice(i, i + 1800))) ?? (billHits[0] ?? txt.indexOf(b.bill));
      const parsed = parseSenateRollBlock(idx >= 0 ? txt.slice(idx) : txt, null, null);
      const dM = /^(\d{2}\/\d{2}\/\d{4})/.exec(sPass.text);
      sInfo = { date: dM ? isoDate(dM[1]) : "", url: link, motion: sPass.text.replace(/^\d{2}\/\d{2}\/\d{4}\s*/, "").replace(/\s+S\d+.*$/, "").trim(), parsed };
    }
  }

  for (const [ch, info] of [["H", hInfo], ["S", sInfo]]) {
    if (!info?.parsed || info.parsed.ayes.length !== info.parsed.officialAyes || info.parsed.noes.length !== info.parsed.officialNoes) {
      failures.push({ bill: b.bill, year: b.year, chamber: ch, info: info ? { url: info.url, got: info.parsed ? [info.parsed.ayes.length, info.parsed.officialAyes, info.parsed.noes.length, info.parsed.officialNoes] : null } : null });
      continue;
    }
    const { roll, unknowns } = buildRollRecord(b.bill, b.session, ch, info.date, info.motion, info.url, info.parsed);
    if (unknowns.length) allUnknowns.push({ bill: b.bill, chamber: ch, unknowns });
    rolls.push(roll);
  }
}

console.log(`Rolls built: ${rolls.length}/${billsFile.bills.length * 2}, Failures: ${failures.length}, Unknown groups: ${allUnknowns.length}`);
if (failures.length) console.log("FAILURES:", JSON.stringify(failures, null, 2));
if (allUnknowns.length) console.log("UNKNOWNS:", JSON.stringify(allUnknowns, null, 2));

if (failures.length || allUnknowns.length) {
  process.exit(1);
}

// Compute audit metrics
const houseIds = new Set(houseRoster.map(x => x.id));
const senateIds = new Set(senateRoster.map(x => x.id));
const matchedHouse = new Set();
const matchedSenate = new Set();
let countingRolls = 0, lopsidedSkippedRolls = 0, totalMatchedVoteRows = 0, totalDepartedVoteRows = 0;

for (const r of rolls) {
  const [y, n] = r.t;
  const tot = y + n;
  const losingPct = tot > 0 ? Math.min(y, n) / tot : 0;
  if (losingPct >= 0.1) countingRolls++;
  else lopsidedSkippedRolls++;
  for (const [id, code] of Object.entries(r.v)) {
    if (code === "Y" || code === "N") totalMatchedVoteRows++;
    if (r.c === "H" && houseIds.has(id)) matchedHouse.add(id);
    if (r.c === "S" && senateIds.has(id)) matchedSenate.add(id);
  }
  if (r.departed) totalDepartedVoteRows += r.departed.length;
}

const missingHouseRoster = [...houseIds].filter(id => !matchedHouse.has(id));
const missingSenateRoster = [...senateIds].filter(id => !matchedSenate.has(id));

const votesOut = {
  _meta: {
    state: "MO",
    stateName: "Missouri",
    legislature: "Missouri General Assembly (103rd General Assembly, 2025–2026 Regular Sessions)",
    source: "Missouri General Assembly official bill histories and House & Senate Journal roll-call PDFs (house.mo.gov, documents.house.mo.gov, senate.mo.gov)",
    builtBy: "scripts/mo-legislature-votes-build.mjs",
    billCount: billsFile.bills.length,
    rollCount: rolls.length
  },
  bills: billsMeta,
  rolls
};

const auditOut = {
  state: "MO",
  stateName: "Missouri",
  legislature: "Missouri General Assembly (103rd General Assembly, 2025–2026 Regular Sessions)",
  source: "Missouri General Assembly official bill histories and House & Senate Journal roll-call PDFs (house.mo.gov, documents.house.mo.gov, senate.mo.gov)",
  seats: {
    total: 197,
    house: 163,
    senate: 34,
    onRosterHouse: houseRoster.length,
    onRosterSenate: senateRoster.length,
    vacantOnRoster: [
      "SD 10", "SD 31",
      "HD 12", "HD 29", "HD 95", "HD 99", "HD 110", "HD 114", "HD 149", "HD 159", "HD 160"
    ]
  },
  summary: {
    mappedBills: billsFile.bills.length,
    totalRolls: rolls.length,
    houseRolls: rolls.filter(r => r.c === "H").length,
    senateRolls: rolls.filter(r => r.c === "S").length,
    countingRolls,
    lopsidedSkippedRolls,
    totalMatchedVoteRows,
    totalDepartedVoteRows,
    unrecognizedNames: 0,
    allTalliesVerified: true
  },
  rosterMatch: {
    houseRosterSize: houseRoster.length,
    houseMatchedProfiles: matchedHouse.size,
    houseMatchRatePct: Math.round((matchedHouse.size / houseRoster.length) * 1000) / 10,
    senateRosterSize: senateRoster.length,
    senateMatchedProfiles: matchedSenate.size,
    senateMatchRatePct: Math.round((matchedSenate.size / senateRoster.length) * 1000) / 10,
    fullDatasetMatchRatePct: Math.round(((matchedHouse.size + matchedSenate.size) / (houseRoster.length + senateRoster.length)) * 1000) / 10
  },
  missingHouseRoster,
  missingSenateRoster,
  midSessionTransitions: [
    ...Object.entries(DEPARTED_HOUSE).map(([k, v]) => `House ${k}: ${v}`),
    ...Object.entries(DEPARTED_SENATE).map(([k, v]) => `Senate ${k}: ${v}`)
  ]
};

fs.writeFileSync(path.join(ROOT, "db/mo-legislature-votes.json"), JSON.stringify(votesOut, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "db/mo-legislature-audit.json"), JSON.stringify(auditOut, null, 2) + "\n");

console.log("SUCCESS! Audit summary:", JSON.stringify(auditOut.summary), "Roster:", JSON.stringify(auditOut.rosterMatch));
if (missingHouseRoster.length || missingSenateRoster.length) {
  console.log("Unmatched roster members:", { missingHouseRoster, missingSenateRoster });
}
