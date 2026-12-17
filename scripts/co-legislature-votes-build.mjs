#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// co-legislature-votes-build — Colorado floor roll calls for the mapped bills only
// ─────────────────────────────────────────────────────────────────────────────
// Reads each bill in db/vr-colorado-bills.json from its official page on
// leg.colorado.gov, keeps that bill's recorded floor votes on passage
// (Third Reading "BILL", "REPASS", "CONCUR", conference report adoption, and
// resolution adoption), reads each of those official vote records
// (leg.colorado.gov/bill_votes/<id>) and writes db/co-legislature-votes.json:
// date, motion, yes-no-other tally and each printed name matched to one
// PolitiDex profile. Committee votes, amendment votes, Committee of the Whole
// votes and procedural motions (re-refer, lay over, limit debate, adhere) are
// never kept.
//
// MATCHING. The vote record prints each member's surname, with a first-name
// initial where two members share it ("Stewart K.", "Pelton B.", "Gonzalez R.").
// A printed name is matched only when exactly one Colorado legislator in that
// chamber fits the surname (and the initial, when printed). "President" on a
// Senate record is the President of the Senate. Anything else that does not fit
// exactly one profile (for example a member who has since left office and has no
// profile) is listed as unmatched, never guessed.
//
//   node scripts/co-legislature-votes-build.mjs fetch   # polite fetch into .cache/co-legislature/
//   node scripts/co-legislature-votes-build.mjs build   # cache -> db/co-legislature-votes.json
//
// No database, no Blobs. Display and State record input only.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache/co-legislature");
const OUT = path.join(ROOT, "db/co-legislature-votes.json");
const BILLS = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-colorado-bills.json"), "utf8"));

// The President of the Senate for the 2025 and 2026 sessions (75th General Assembly).
export const SENATE_PRESIDENT_2025_2026 = "james_coleman";
// Chamber a member served in before moving. William Lindstedt served in the House
// in 2025 (1,058 House votes in the Open States dump), then in the Senate (SD 25)
// in 2026, so his 2025 House votes are his.
export const PRIOR_CHAMBER = { lindstedt_co: { chamber: "H", through: "2025-12-31" } };
// Recorded floor motions on passage that are kept. Everything else is dropped.
export const PASSAGE_MOTIONS = new Set(["BILL", "REPASS", "CONCUR", "ADOPT CCR", "READOPT CCR", "RES", "RESOLUTION"]);

const ent = (s) => String(s).replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#8217;/g, "’").replace(/\s+/g, " ").trim();

/** "HB25-1133" → { year: "2025", prefix: "HB", num: "1133", label: "HB25-1133" }. */
export function coBill(ref) {
  const m = /^([A-Z]+)(\d\d)-(\d+)$/.exec(String(ref || ""));
  return m ? { year: "20" + m[2], prefix: m[1], num: m[3], label: ref } : null;
}
export const billPageUrl = (ref) => "https://leg.colorado.gov/bills/" + String(ref).toLowerCase();

/** Floor vote rows on an official bill page: { chamber, date, calendar, motion, tally, url } in page order (newest first). */
export function parseBillPage(html) {
  const out = [];
  const h = String(html);
  const sections = [];
  const re = /(House|Senate) Votes \(\d+\)/g;
  let m;
  while ((m = re.exec(h))) sections.push({ chamber: m[1] === "Senate" ? "S" : "H", at: m.index });
  for (let i = 0; i < sections.length; i++) {
    const body = h.slice(sections[i].at, i + 1 < sections.length ? sections[i + 1].at : h.indexOf("Amendments (", sections[i].at) > 0 ? h.indexOf("Amendments (", sections[i].at) : h.length);
    const row = /data-label="Date"[^>]*>\s*<span>([^<]+)<\/span>[\s\S]*?data-label="Calendar"[^>]*>\s*<span>([^<]*)<\/span>[\s\S]*?data-label="Motion"[^>]*>\s*<span>([^<]*)<\/span>[\s\S]*?bill-votes-count-yes[^>]*>(\d+)<[\s\S]*?bill-votes-count-no[^>]*>(\d+)<[\s\S]*?bill-votes-count-others[^>]*>(\d+)<[\s\S]*?href="(https:\/\/leg\.colorado\.gov\/bill_votes\/\d+)"/g;
    let r;
    while ((r = row.exec(body))) {
      out.push({ chamber: sections[i].chamber, pageDate: ent(r[1]), calendar: ent(r[2]), motion: ent(r[3]).toUpperCase(), tally: [+r[4], +r[5], +r[6]], url: r[7] });
    }
  }
  return out;
}

/** One official vote record page → { chamber, datetime, date, yes, no, other, members: [[name, vote]] }. */
export function parseVotePage(html) {
  const h = String(html);
  const ch = /Votes by (House|Senate) member/.exec(h);
  if (!ch) throw new Error("vote record has no member table");
  const text = ent(h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " "));
  const dt = /(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d):(\d\d) (AM|PM)/.exec(text);
  if (!dt) throw new Error("vote record has no date");
  let hr = +dt[4] % 12; if (dt[7] === "PM") hr += 12;
  const date = dt[3] + "-" + dt[1] + "-" + dt[2];
  const datetime = date + "T" + String(hr).padStart(2, "0") + ":" + dt[5] + ":" + dt[6];
  const voted = /Motion Voted on (.*?) \d\d\/\d\d\/\d{4}/.exec(text);
  const tbl = h.slice(ch.index);
  const members = [];
  const mr = /<tr role="row">\s*<td>([^<]+)<\/td>[\s\S]*?<span class="vote-tag ([^"]+)">\s*([^<]+?)\s*<\/span>/g;
  let r;
  // A vacant seat is printed as "District N" with "Vacant"; it is not a vote and is dropped.
  while ((r = mr.exec(tbl))) if (ent(r[3]) !== "Vacant") members.push([ent(r[1]), ent(r[3])]);
  // Some Senate records print the President of the Senate twice, once as "President"
  // and once as "Coleman", with the same vote; the official tally counts the vote once.
  const pres = members.find((x) => x[0] === "President"), col = members.find((x) => x[0] === "Coleman");
  if (ch[1] === "Senate" && pres && col && pres[1] === col[1]) members.splice(members.indexOf(col), 1);
  return { chamber: ch[1] === "Senate" ? "S" : "H", date, datetime, votedOn: voted ? voted[1] : null, members };
}

const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const cleanName = (n) => fold(String(n).replace(/\s*\([^)]*\)/g, " ").replace(/[,]?\s+(Jr\.?|Sr\.?|II|III|IV)$/i, ""));

/** Colorado legislator rows from cmp-data.js (sitting, leaders, and any Former rows). */
export function coloradoMembers(root = ROOT) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, "cmp-data.js"), "utf8"), ctx);
  const out = [];
  for (const [pid, r] of Object.entries(ctx.window.CMP_DATA || {})) {
    if (r.state !== "Colorado") continue;
    const o = String(r.office || "");
    let chamber = null;
    if (/^(Former )?Colorado State Senator$|^State Senate President$/.test(o)) chamber = "S";
    else if (/^(Former )?Colorado State Representative$|^State House Speaker$/.test(o)) chamber = "H";
    if (!chamber) continue;
    out.push({ pid, name: r.name, chamber, termStart: r.termStart || null, termEnd: r.termEnd || null });
  }
  return out;
}

/** One printed name → { pid } or { why }. */
export function matchName(printed, chamber, date, members) {
  const nm = String(printed).trim();
  if (nm === "President") return chamber === "S" ? { pid: SENATE_PRESIDENT_2025_2026 } : { why: "no profile fits" };
  const init = /^(.*\S)\s+([A-Z])\.$/.exec(nm);
  const base = fold(init ? init[1] : nm);
  const pool = members.filter((m) => {
    const prior = PRIOR_CHAMBER[m.pid];
    const inPrior = prior && prior.chamber === chamber && date <= prior.through;
    if (m.chamber !== chamber && !inPrior) return false;
    if (m.termStart && m.termStart > date) return false;
    if (m.termEnd && m.termEnd < date) return false;
    const full = cleanName(m.name);
    if (!(full === base || full.endsWith(" " + base))) return false;
    return !init || full.startsWith(init[2].toLowerCase());
  });
  return pool.length === 1 ? { pid: pool[0].pid } : { why: pool.length ? "more than one profile fits" : "no profile fits" };
}

const CODE = { Yes: "Y", No: "N", Absent: "A", Excused: "E" };
const voteId = (url) => String(url).split("/").pop();

export function build(cache, members) {
  const rolls = [], bills = {};
  let matched = 0, unmatchedN = 0;
  for (const b of BILLS.bills) {
    const html = cache.bills[b.bill];
    if (!html) throw new Error("no cached page for " + b.bill);
    const law = /Became Law/.test(html) ? "Became law." : /Governor Vetoed|VETOED by Governor/.test(html) ? "Vetoed by the Governor." : null;
    bills[b.bill] = { title: b.title, outcome: law };
    const rows = parseBillPage(html).filter((x) => PASSAGE_MOTIONS.has(x.motion));
    for (const row of rows) {
      const vp = cache.votes[voteId(row.url)];
      if (!vp) throw new Error("no cached vote record " + row.url + " for " + b.bill);
      const p = parseVotePage(vp);
      if (p.chamber !== row.chamber) throw new Error("chamber mismatch on " + row.url);
      const yes = p.members.filter((x) => x[1] === "Yes").length, no = p.members.filter((x) => x[1] === "No").length;
      const other = p.members.length - yes - no;
      if (yes !== row.tally[0] || no !== row.tally[1] || other !== row.tally[2]) throw new Error("member list does not match the tally on " + row.url);
      const v = {}, unmatched = [];
      for (const [nm, word] of p.members) {
        const code = CODE[word] || "A";
        const hit = matchName(nm, p.chamber, p.date, members);
        if (hit.pid && !v[hit.pid]) { v[hit.pid] = code === "E" ? "A" : code; matched++; }
        else { unmatched.push({ name: nm, vote: code === "E" ? "A" : code, why: hit.pid ? "printed twice" : hit.why }); unmatchedN++; }
      }
      rolls.push({ b: b.bill, c: p.chamber, d: p.date, ts: p.datetime, m: row.calendar + " · " + row.motion, r: null, t: [yes, no, other], u: voteId(row.url), v, ...(unmatched.length ? { unmatched } : {}) });
    }
  }
  // Oldest first, so the last row per bill and chamber is that chamber's last vote.
  rolls.sort((a, b) => a.ts.localeCompare(b.ts) || a.u.localeCompare(b.u));
  return {
    _comment: "GENERATED by scripts/co-legislature-votes-build.mjs build — do not edit by hand. Official Colorado General Assembly floor votes on passage (leg.colorado.gov vote records) for the bills in db/vr-colorado-bills.json only. v maps a PolitiDex id to Y (yes), N (no) or A (absent or excused). u is the vote record id (https://leg.colorado.gov/bill_votes/<u>). Any printed name that does not fit exactly one profile is listed under unmatched, never guessed. Read only by netlify/lib/co-legislature-votes.ts.",
    source: "Colorado General Assembly vote records (leg.colorado.gov)",
    stats: { bills: BILLS.bills.length, rolls: rolls.length, matchedVotes: matched, unmatchedVotes: unmatchedN },
    bills, rolls,
  };
}

function readCache() {
  const bills = {}, votes = {};
  for (const b of BILLS.bills) {
    const f = path.join(CACHE, b.bill + ".html");
    if (fs.existsSync(f)) bills[b.bill] = fs.readFileSync(f, "utf8");
  }
  const vd = path.join(CACHE, "votes");
  if (fs.existsSync(vd)) for (const f of fs.readdirSync(vd)) votes[f.replace(/\.html$/, "")] = fs.readFileSync(path.join(vd, f), "utf8");
  return { bills, votes };
}

async function get(url) {
  const r = await fetch(url, { headers: { "user-agent": "PolitiDex state record build (politidex.fyi)" } });
  if (!r.ok) throw new Error(url + " -> " + r.status);
  const t = await r.text();
  await new Promise((res) => setTimeout(res, 1000));
  return t;
}

async function main() {
  const mode = process.argv[2];
  if (mode === "fetch") {
    fs.mkdirSync(path.join(CACHE, "votes"), { recursive: true });
    for (const b of BILLS.bills) {
      const f = path.join(CACHE, b.bill + ".html");
      if (!fs.existsSync(f)) fs.writeFileSync(f, await get(billPageUrl(b.bill)));
      for (const row of parseBillPage(fs.readFileSync(f, "utf8"))) {
        if (!PASSAGE_MOTIONS.has(row.motion)) continue;
        const vf = path.join(CACHE, "votes", voteId(row.url) + ".html");
        if (!fs.existsSync(vf)) fs.writeFileSync(vf, await get(row.url));
      }
    }
    console.log("fetch: cache ready");
  } else if (mode === "build") {
    const out = build(readCache(), coloradoMembers());
    fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
    console.log("build:", JSON.stringify(out.stats));
  } else if (mode) {
    console.error("usage: co-legislature-votes-build.mjs fetch|build"); process.exit(2);
  }
}
if (import.meta.url === "file://" + process.argv[1]) await main();
