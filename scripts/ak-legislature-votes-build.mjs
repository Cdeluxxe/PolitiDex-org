#!/usr/bin/env node
/**
 * Build db/ak-legislature-votes.json and db/ak-legislature-audit.json from
 * official Alaska State Legislature BASIS records and House/Senate Journal
 * floor roll calls (akleg.gov, 34th Legislature, 2025–2026) for the
 * hand-reviewed bills in db/vr-alaska-bills.json.
 *
 * Deterministic voter matching:
 *  - Every sitting Alaska Senator (20/20) and Representative (40/40) maps by
 *    exact official Journal roll-call name to one cmp-data.js profile id.
 *  - Mid-session transitions in the 34th Legislature handled explicitly:
 *      * Robyn Niayuq Burke -> Robyn Niayuq Frier (HD 40): both map to frier_ak.
 *      * George Rauscher (HD 29 -> SD O): House & Senate votes map to rauscher_ak.
 *      * Cathy Tilton (HD 26 -> SD M): House & Senate votes map to tilton_ak.
 *      * David Nelson (HD 18) vs Garret Nelson (HD 29): "Nelson" (2025, sole
 *        Nelson) & "D.Nelson" -> nelson_ak; "G.Nelson" -> garret_nelson_ak.
 *  - Departed 34th Legislature Senators Shelley Hughes (former SD M) and Mike
 *    Shower (former SD O) are isolated in AK_DEPARTED and never credited to
 *    their successors.
 *  - Zero unrecognized voters or tally mismatches allowed (throws on any error).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BILLS_PATH = path.join(ROOT, "db/vr-alaska-bills.json");
const ISSUE_KEYS_PATH = path.join(ROOT, "db/issue-keys.json");
const VOTES_OUT = path.join(ROOT, "db/ak-legislature-votes.json");
const AUDIT_OUT = path.join(ROOT, "db/ak-legislature-audit.json");

const HOUSE_MAP = {
  "Allard": "allard_ak",
  "Burke": "frier_ak",
  "Bynum": "bynum_ak",
  "Carrick": "carrick_ak",
  "Costello": "costello_ak",
  "Coulombe": "coulombe_ak",
  "Dibert": "dibert_ak",
  "Edgmon": "edgmon_ak",
  "Eischeid": "eischeid_ak",
  "Elam": "elam_ak",
  "Fields": "fields_ak",
  "Foster": "foster_ak",
  "Frier": "frier_ak",
  "Galvin": "galvin_ak",
  "G.Nelson": "garret_nelson_ak",
  "Gray": "gray_ak",
  "Hall": "hall_ak",
  "Hannan": "hannan_ak",
  "Himschoot": "himschoot_ak",
  "Holland": "holland_ak",
  "Jimmie": "jimmie_ak",
  "Johnson": "johnson_ak",
  "Josephson": "josephson_ak",
  "Kopp": "kopp_ak",
  "McCabe": "mccabe_ak",
  "Mears": "mears_ak",
  "Mina": "mina_ak",
  "Moore": "moore_ak",
  "Nelson": "nelson_ak",
  "D.Nelson": "nelson_ak",
  "Prax": "prax_ak",
  "Rauscher": "rauscher_ak",
  "Ruffridge": "ruffridge_ak",
  "Saddler": "saddler_ak",
  "Schrage": "schrage_ak",
  "Schwanke": "schwanke_ak",
  "St. Clair": "st_clair_ak",
  "Stapp": "stapp_ak",
  "Story": "story_ak",
  "Stutes": "stutes_ak",
  "Tilton": "tilton_ak",
  "Tomaszewski": "tomaszewski_ak",
  "Underwood": "underwood_ak",
  "Vance": "vance_ak",
};

const SENATE_MAP = {
  "Bjorkman": "bjorkman_ak",
  "Claman": "claman_ak",
  "Cronk": "cronk_ak",
  "Dunbar": "dunbar_ak",
  "Giessel": "cathy_giessel",
  "Gray-Jackson": "gray_jackson_ak",
  "Hoffman": "hoffman_ak",
  "Kaufman": "kaufman_ak",
  "Kawasaki": "kawasaki_ak",
  "Kiehl": "kiehl_ak",
  "Merrick": "merrick_ak",
  "Myers": "myers_ak",
  "Olson": "olson_ak",
  "Rauscher": "rauscher_ak",
  "Stedman": "bert_stedman",
  "Stevens": "gary_stevens",
  "Tilton": "tilton_ak",
  "Tobin": "tobin_ak",
  "Wielechowski": "wielechowski_ak",
  "Yundt": "yundt_ak",
};

export const AK_DEPARTED = {
  "Hughes": "Shelley Hughes (former Senate District M, resigned during 34th Legislature; succeeded by Cathy Tilton)",
  "Shower": "Mike Shower (former Senate District O, resigned during 34th Legislature; succeeded by George Rauscher)",
};

function padRoot(bill) {
  const [pre, num] = bill.split(/\s+/);
  return pre + num.padStart(4, " ");
}

function isoDate(mdy) {
  const [m, d, y] = mdy.split("/");
  return y + "-" + m.padStart(2, "0") + "-" + d.padStart(2, "0");
}

function parseNameList(raw) {
  if (!raw) return [];
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned || /^none\.?$/i.test(cleaned)) return [];
  return cleaned.split(",").map((s) => s.replace(/\.$/, "").trim()).filter(Boolean);
}

/**
 * Extract the exact roll call block from an akleg.gov Journal page HTML
 * matching the expected (yeas, nays) tally and avoiding Effective Date votes.
 */
function parseJournalRollCall(html, expectedY, expectedN) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ").replace(/\d{4}-\d{2}-\d{2}\s+(?:House|Senate)\s+Journal\s+Page\s+\d+/gi, " ");

  const rx = /YEAS:\s*(\d+)\s+NAYS:\s*(\d+)\s+EXCUSED:\s*(\d+)\s+ABSENT:\s*(\d+)([\s\S]{0,2500}?)(?=YEAS:\s*\d+\s+NAYS:|And so,|and so,|There being|The roll was taken|$)/gi;
  const blocks = [];
  let m;
  while ((m = rx.exec(text))) {
    const pre = text.slice(Math.max(0, m.index - 160), m.index);
    const isEffDate = /Effective Date/i.test(pre);
    const yeas = +m[1], nays = +m[2], excused = +m[3], absent = +m[4];
    const body = m[5];
    const yMatch = body.match(/Yeas:\s*([\s\S]*?)(?=Nays:|Excused:|Absent:|$)/i);
    const nMatch = body.match(/Nays:\s*([\s\S]*?)(?=Excused:|Absent:|$)/i);
    const eMatch = body.match(/Excused:\s*([\s\S]*?)(?=Absent:|$)/i);
    const aMatch = body.match(/Absent:\s*([\s\S]*?)$/i);
    // Strip any inline page-break headers like "2026-05-19 Senate Journal Page 2800"
    const stripBreak = (s) => (s || "")
      .replace(/\d{4}-\d{2}-\d{2}\s+(?:House|Senate)\s+Journal\s+Page\s+\d+/gi, " ")
      .replace(/\s+(?:St\.\s+Clair|Gray-Jackson|[A-Z][A-Za-z.'-]+)\s+changed\s+from\s+"(?:YEA|NAY|EXCUSED|ABSENT)"\s+to\s+"(?:YEA|NAY|EXCUSED|ABSENT)"[\s\S]*/gi, "")
      .replace(/\s+(?:Representative|Senator|Speaker|President)\s+[\s\S]*/i, "")
      .trim();
    blocks.push({
      yeas, nays, excused, absent, isEffDate,
      yNames: parseNameList(stripBreak(yMatch?.[1])),
      nNames: parseNameList(stripBreak(nMatch?.[1])),
      eNames: parseNameList(stripBreak(eMatch?.[1])),
      aNames: parseNameList(stripBreak(aMatch?.[1])),
    });
  }
  const exact = blocks.find((b) => !b.isEffDate && b.yeas === expectedY && b.nays === expectedN)
    || blocks.find((b) => b.yeas === expectedY && b.nays === expectedN);
  if (!exact) {
    throw new Error("Could not find roll call block matching Y" + expectedY + " N" + expectedN + " (found: " + blocks.map((b) => b.yeas + "-" + b.nays + (b.isEffDate ? "(eff)" : "")).join(", ") + ")");
  }
  if (exact.yNames.length !== exact.yeas) {
    throw new Error("Yeas count mismatch: expected " + exact.yeas + ", parsed " + exact.yNames.length + " (" + exact.yNames.join(", ") + ")");
  }
  if (exact.nNames.length !== exact.nays) {
    throw new Error("Nays count mismatch: expected " + exact.nays + ", parsed " + exact.nNames.length + " (" + exact.nNames.join(", ") + ")");
  }
  return exact;
}

async function fetchBillData(billObj) {
  const bill = billObj.bill;
  const compactBill = bill.replace(/\s+/g, "");
  const root = encodeURIComponent(padRoot(bill));
  const detailUrl = "https://www.akleg.gov/basis/Bill/Detail/34?Root=" + root;

  const [detailHtml, basisJson] = await Promise.all([
    fetch(detailUrl).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status + " " + detailUrl); return r.text(); }),
    fetch("https://www.akleg.gov/publicservice/basis/bills?session=34&json=true", {
      headers: { "X-Alaska-Legislature-Basis-Version": "1.4", "X-Alaska-Legislature-Basis-Query": "bills;details;bill=" + compactBill }
    }).then((r) => r.json()),
  ]);

  const bItem = basisJson?.Basis?.Bills?.[0] || {};
  const officialTitle = String(bItem.FullTitle || "").replace(/^\s*"|"\s*$/g, "").trim() || billObj.title;
  const outcome = String(bItem.StatusText || "").trim() || null;

  // Parse Final Passage / Concurrence actions from the Bill Detail table
  const rows = [...detailHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const candidates = [];
  for (const m of rows) {
    const rowHtml = m[1];
    const clean = rowHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const vm = clean.match(/(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d+)\s+\(([HS])\)\s+(.+?)\s+Y(\d+)\s+N(\d+|-)(?:\s+E(\d+|-))?(?:\s+A(\d+|-))?/);
    if (!vm) continue;
    const [, mdy, page, ch, actionRaw, yStr, nStr] = vm;
    const action = actionRaw.trim();
    if (/AM NO|AMENDMENT|DISCHARGE|RESCIND|WITHDRAW|TABLE|POSTPONE|RECONSIDER|REFER|SUSPEND|RULE|SPECIAL ORDER|EFFECTIVE DATE|ADVANCED|RETURN|ADOPT/i.test(action)) continue;
    if (!/^(?:PASSED|FAILED PASSAGE|CONCUR|DO NOT CONCUR|THIRD READING)/i.test(action)) continue;
    const y = yStr === "-" ? 0 : +yStr;
    const n = nStr === "-" ? 0 : +nStr;
    const href = rowHtml.match(/href=['"]([^'"]*Journal[^'"]*)['"]/i)?.[1] || "";
    if (!href) continue;
    candidates.push({ ch, date: isoDate(mdy), page, action, y, n, href });
  }

  // Keep the LAST Final Passage / Concurrence vote per chamber
  const lastByCh = new Map();
  for (const c of candidates) lastByCh.set(c.ch, c);

  const rolls = [];
  for (const [ch, item] of lastByCh) {
    let jUrl = "https://www.akleg.gov" + item.href.replace(/ /g, "%20");
    let jHtml = await fetch(jUrl).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status + " " + jUrl); return r.text(); });
    let parsed;
    try {
      parsed = parseJournalRollCall(jHtml, item.y, item.n);
    } catch (e) {
      const pNum = +item.page;
      let found = null;
      for (const p of [pNum, pNum + 1, pNum - 1]) {
        const altUrl = "https://www.akleg.gov/basis/Journal/Pages/34?Chamber=" + ch + "&Page=" + String(p).padStart(5, "0");
        const altHtml = await fetch(altUrl).then((r) => r.ok ? r.text() : "");
        try {
          found = parseJournalRollCall(altHtml, item.y, item.n);
          jUrl = altUrl;
          break;
        } catch {}
      }
      if (!found) throw new Error(bill + " (" + ch + " " + item.date + " p." + item.page + "): " + e.message);
      parsed = found;
    }
    const map = ch === "H" ? HOUSE_MAP : SENATE_MAP;
    const v = {};
    const departed = [];
    const record = (names, code) => {
      for (const nm of names) {
        if (map[nm]) {
          v[map[nm]] = code;
        } else if (ch === "S" && AK_DEPARTED[nm]) {
          departed.push({ name: nm, vote: code, why: AK_DEPARTED[nm] });
        } else {
          throw new Error("UNRECOGNIZED VOTER in " + bill + " (" + ch + " " + item.date + "): '" + nm + "'");
        }
      }
    };
    record(parsed.yNames, "Y");
    record(parsed.nNames, "N");
    record(parsed.eNames, "A");
    record(parsed.aNames, "A");

    const result = /FAILED/i.test(item.action) ? "Failed" : "Passed";
    const motion = /CONCUR/i.test(item.action) ? "Concurrence in Amendments" : "Final Passage";
    const roll = {
      b: bill,
      s: "34th",
      c: ch,
      d: item.date,
      vk: ch + "-" + item.page,
      m: motion,
      r: result,
      t: [parsed.yeas, parsed.nays, parsed.excused + parsed.absent],
      u: jUrl,
      v,
    };
    if (departed.length) roll.departed = departed;
    rolls.push(roll);
  }

  return {
    bill,
    meta: {
      title: billObj.title,
      officialTitle,
      session: "34th",
      billNum: compactBill,
      outcome,
      sourceUrl: billObj.sourceUrl,
    },
    rolls,
  };
}

async function main() {
  const billsFile = JSON.parse(fs.readFileSync(BILLS_PATH, "utf8"));
  const issueKeysRaw = JSON.parse(fs.readFileSync(ISSUE_KEYS_PATH, "utf8"));
  const validKeys = new Set(Array.isArray(issueKeysRaw) ? issueKeysRaw : (issueKeysRaw.keys || Object.keys(issueKeysRaw)));

  // Validate issueKeys and no-weights rule
  for (const b of billsFile.bills) {
    for (const iss of b.issues) {
      if (!validKeys.has(iss.issueKey)) throw new Error("Invalid issueKey " + iss.issueKey + " on " + b.bill);
      const extra = Object.keys(iss).filter((k) => !["issueKey", "supportMeaning", "rationale"].includes(k));
      if (extra.length) throw new Error("Forbidden fields on " + b.bill + ": " + extra.join(","));
    }
  }

  const billsOut = {};
  const rollsOut = [];
  for (let i = 0; i < billsFile.bills.length; i += 6) {
    const batch = billsFile.bills.slice(i, i + 6);
    const res = await Promise.all(batch.map(fetchBillData));
    for (const r of res) {
      billsOut[r.bill] = r.meta;
      rollsOut.push(...r.rolls);
    }
  }

  // Sort rolls deterministically
  rollsOut.sort((a, b) => a.b.localeCompare(b.b) || a.c.localeCompare(b.c) || a.d.localeCompare(b.d));

  // Stats
  const memberVotes = {};
  let totalVoteCells = 0;
  let countingRolls = 0;
  let lopsidedRolls = 0;
  let departedVotes = 0;
  for (const r of rollsOut) {
    const y = r.t[0] || 0, n = r.t[1] || 0;
    const isLopsided = (y + n <= 0) || (Math.min(y, n) / (y + n) < 0.1);
    if (isLopsided) lopsidedRolls++;
    else countingRolls++;
    for (const [pid, code] of Object.entries(r.v)) {
      totalVoteCells++;
      if (!isLopsided && (code === "Y" || code === "N")) {
        memberVotes[pid] = (memberVotes[pid] || 0) + 1;
      }
    }
    if (r.departed) departedVotes += r.departed.length;
  }

  const votesPayload = {
    _meta: {
      state: "AK",
      stateName: "Alaska",
      legislature: "34th Alaska State Legislature (2025–2026)",
      source: "Alaska State Legislature official BASIS & House/Senate Journals (akleg.gov)",
      builtAt: new Date().toISOString().slice(0, 10),
      stats: {
        mappedBills: billsFile.bills.length,
        totalRolls: rollsOut.length,
        countingRolls,
        lopsidedRolls,
        totalVoteCells,
        membersWithCountingVotes: Object.keys(memberVotes).length,
        departedVotesIsolated: departedVotes,
      },
    },
    bills: billsOut,
    rolls: rollsOut,
  };

  const auditPayload = {
    state: "AK",
    stateName: "Alaska",
    legislature: "34th Alaska State Legislature (2025–2026)",
    auditedAt: new Date().toISOString().slice(0, 10),
    officialSources: [
      "https://www.akleg.gov/publicservice/basis/members?session=34&json=true",
      "https://akleg.gov/house.php",
      "https://akleg.gov/senate.php",
      "https://www.akleg.gov/basis/Home/BillsandLaws?session=34"
    ],
    seats: { total: 60, house: 40, senate: 20, vacant: 0 },
    rosterMatch: {
      onRoster: 60,
      houseMatched: 40,
      senateMatched: 20,
      shellsAdded: 0,
      membersWithCountingVotes: Object.keys(memberVotes).length,
    },
    midSessionTransitions: [
      "HD 40: Robyn Niayuq Burke changed surname to Robyn Niayuq Frier (same member; both 2025 'Burke' and 2026 'Frier' votes map to frier_ak).",
      "HD 29 -> SD O: George Rauscher moved from House District 29 to Senate District O; both House and Senate votes map to rauscher_ak. Garret Nelson (garret_nelson_ak) succeeded him in HD 29.",
      "HD 26 -> SD M: Cathy Tilton moved from House District 26 to Senate District M; both House and Senate votes map to tilton_ak. Steve St. Clair (st_clair_ak) succeeded her in HD 26.",
      "House Nelson disambiguation: David Nelson (HD 18, nelson_ak) was sole 'Nelson' in 2025 and 'D.Nelson' in 2026; Garret Nelson (HD 29, garret_nelson_ak) is 'G.Nelson' in 2026."
    ],
    departedIsolated: AK_DEPARTED,
    votesSummary: votesPayload._meta.stats,
  };

  fs.writeFileSync(VOTES_OUT, JSON.stringify(votesPayload, null, 2) + "\n");
  fs.writeFileSync(AUDIT_OUT, JSON.stringify(auditPayload, null, 2) + "\n");
  console.log("SUCCESS:", JSON.stringify(votesPayload._meta.stats, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
