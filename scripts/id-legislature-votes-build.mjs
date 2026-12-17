#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// id-legislature-votes-build — Idaho floor roll calls for the mapped bills only
// ─────────────────────────────────────────────────────────────────────────────
// Reads each bill in db/vr-idaho-bills.json from its official page on
// legislature.idaho.gov and writes db/id-legislature-votes.json: every recorded
// floor vote on that page (date, motion, result, yes-no-absent tally) with each
// printed name matched to one PolitiDex profile.
//
// MATCHING. A printed name is matched only when exactly one Idaho legislator in
// that chamber fits: the surname, or "Surname(LD)" where the journal adds the
// district (Crane(12), Crane(13), Tanner(13), Tanner(14)). "Mr. Speaker" is the
// Speaker. A name with a parenthetical that is not a district number is a
// SUBSTITUTE's vote (House prints Member(Substitute), Senate prints
// Substitute(Member)); it is never credited to the member and is listed as
// unmatched. Anything else that does not fit exactly one profile is left
// unmatched, never guessed. A member whose termStart is after the vote date is
// not a candidate (new members seated Dec. 1, 2026 have no 2025-26 votes).
//
//   node scripts/id-legislature-votes-build.mjs fetch   # polite fetch into .cache/id-legislature/
//   node scripts/id-legislature-votes-build.mjs build   # cache -> db/id-legislature-votes.json
//
// No database, no Blobs. Display and State record input only.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache/id-legislature");
const OUT = path.join(ROOT, "db/id-legislature-votes.json");
const BILLS = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-idaho-bills.json"), "utf8"));

// Chamber held during the 2025 and 2026 sessions when it differs from the
// member's current office (Galaviz served in the House, LD 16 Seat A, until
// Nov. 30, 2026, then moved to the Senate).
export const CHAMBER_2025_2026 = { galaviz_id: "H" };
export const SPEAKER_2025_2026 = "moyle_id";

const ent = (s) => s.replace(/&#160;|&nbsp;/g, " ").replace(/&#8211;|&ndash;/g, "–").replace(/&#8217;/g, "’").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
export function pageLines(html) {
  return String(html).replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<br\s*\/?>/g, "\n").replace(/<\/(p|tr|div|li|h\d)>/g, "\n").replace(/<[^>]+>/g, " ")
    .split("\n").map(ent).filter(Boolean);
}
const RES = "(PASSED|FAILED|ADOPTED|CONCURRED|LOST|NOT ADOPTED)";
/** Every recorded floor vote on one official bill page, in page order. */
export function parseBillPage(html, year) {
  const lines = pageLines(html);
  const out = [];
  let date = "";
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i];
    if (/^\d\d\/\d\d$/.test(L)) { date = year + "-" + L.slice(0, 2) + "-" + L.slice(3); continue; }
    let m = new RegExp("^(.*?)\\s*[–-]\\s*" + RES + "\\s*-\\s*(\\d+)-(\\d+)-(\\d+)").exec(L), motion;
    if (m) motion = m[1].trim();
    else { m = new RegExp("^()" + RES + "\\s*-\\s*(\\d+)-(\\d+)-(\\d+)").exec(L); if (!m) continue; motion = String(lines[i - 1] || "").replace(/\s*–\s*$/, ""); }
    const y = +m[3], n = +m[4], a = +m[5];
    const ev = { date, motion, result: m[2], t: [y, n, a], chamber: y + n + a >= 60 ? "H" : "S", ayes: [], nays: [], absent: [] };
    for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) {
      const mm = /^(AYES|NAYS|Absent(?: and excused)?)\s*–\s*(.*)$/.exec(lines[j]);
      if (!mm) { if (/^Floor Sponsor|^\d\d\/\d\d$/.test(lines[j])) break; continue; }
      const names = /^None$/i.test(mm[2].trim()) ? [] : mm[2].split(",").map((s) => s.trim()).filter(Boolean);
      if (mm[1] === "AYES") ev.ayes = names; else if (mm[1] === "NAYS") ev.nays = names; else ev.absent = names;
    }
    if (ev.ayes.length !== y || ev.nays.length !== n || ev.absent.length !== a) throw new Error("name lists do not match the tally on " + year + " " + date + " " + motion);
    out.push(ev);
  }
  return out;
}

/** Idaho legislator rows from cmp-data.js: sitting and Former, with the chamber held in 2025-2026. */
export function idahoMembers(root = ROOT) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, "cmp-data.js"), "utf8"), ctx);
  const out = [];
  for (const [pid, r] of Object.entries(ctx.window.CMP_DATA || {})) {
    const m = /^(?:Former )?Idaho State (Representative|Senator)$/.exec(String(r.office || ""));
    if (!m || r.state !== "Idaho") continue;
    const chamber = CHAMBER_2025_2026[pid] || (m[1] === "Senator" ? "S" : "H");
    out.push({ pid, name: r.name, chamber, ld: Number(String(r.district || "").replace(/\D/g, "")) || null, termStart: r.termStart || null });
  }
  return out;
}
const lastName = (n) => String(n).replace(/\s+(Jr\.|Sr\.|II|III)$/, "").trim().toLowerCase();
/** One printed name → { pid } or { why }. */
export function matchName(printed, chamber, date, members) {
  const nm = String(printed).trim();
  if (/\((?!\d+\))[^)]*\)$/.test(nm)) return { why: "substitute" };
  if (nm === "Mr. Speaker") return chamber === "H" ? { pid: SPEAKER_2025_2026 } : { why: "no match" };
  const d = /\((\d+)\)$/.exec(nm);
  const base = nm.replace(/\(\d+\)$/, "").trim().toLowerCase();
  const pool = members.filter((m) => m.chamber === chamber && (!m.termStart || m.termStart <= date || CHAMBER_2025_2026[m.pid])
    && (lastName(m.name) === base || lastName(m.name).endsWith(" " + base)) && (!d || m.ld === +d[1]));
  return pool.length === 1 ? { pid: pool[0].pid } : { why: pool.length ? "more than one profile fits" : "no profile fits" };
}

export const billId = (bk) => bk.split("/")[1];
export const pageUrl = (bk) => { const [y, id] = bk.split("/"); return "https://legislature.idaho.gov/sessioninfo/" + y + "/legislation/" + id + "/"; };

export function build(pagesByBill, members) {
  const rolls = [], bills = {};
  let matched = 0, unmatchedN = 0, subs = 0;
  for (const b of BILLS.bills) {
    const html = pagesByBill[b.bill];
    if (!html) throw new Error("no cached page for " + b.bill);
    const ch = /Session&#160;Law&#160;Chapter&#160;(\d+)|Session Law Chapter (\d+)/.exec(html);
    bills[b.bill] = { title: b.title, outcome: ch ? "Signed into law (Session Law Chapter " + (ch[1] || ch[2]) + ")." : null };
    for (const ev of parseBillPage(html, String(b.year))) {
      const v = {}, unmatched = [];
      for (const [list, code] of [[ev.ayes, "Y"], [ev.nays, "N"], [ev.absent, "A"]]) for (const nm of list) {
        const hit = matchName(nm, ev.chamber, ev.date, members);
        if (hit.pid && !v[hit.pid]) { v[hit.pid] = code; matched++; }
        else { unmatched.push({ name: nm, vote: code, why: hit.why || "listed twice" }); unmatchedN++; if (hit.why === "substitute") subs++; }
      }
      rolls.push({ b: b.bill, c: ev.chamber, d: ev.date, m: ev.motion, r: ev.result, t: ev.t, v, ...(unmatched.length ? { unmatched } : {}) });
    }
  }
  return {
    _comment: "GENERATED by scripts/id-legislature-votes-build.mjs build — do not edit by hand. Official Idaho Legislature floor votes (legislature.idaho.gov bill pages) for the bills in db/vr-idaho-bills.json only. v maps a PolitiDex id to Y (aye), N (nay) or A (absent/excused). A substitute's vote and any name that does not fit exactly one profile are listed under unmatched, never guessed. Read only by netlify/lib/id-legislature-votes.ts.",
    source: "Idaho Legislature bill pages (legislature.idaho.gov)",
    stats: { bills: BILLS.bills.length, rolls: rolls.length, matchedVotes: matched, unmatchedVotes: unmatchedN, substituteVotes: subs },
    bills, rolls,
  };
}

async function main() {
  const mode = process.argv[2];
  if (mode === "fetch") {
    fs.mkdirSync(CACHE, { recursive: true });
    for (const b of BILLS.bills) {
      const f = path.join(CACHE, b.bill.replace("/", "-") + ".html");
      if (fs.existsSync(f)) continue;
      const r = await fetch(pageUrl(b.bill), { headers: { "user-agent": "PolitiDex state record build (politidex.fyi)" } });
      if (!r.ok) throw new Error(pageUrl(b.bill) + " -> " + r.status);
      fs.writeFileSync(f, await r.text());
      await new Promise((res) => setTimeout(res, 1500));
    }
    console.log("fetch: cache ready");
  } else if (mode === "build") {
    const pages = {};
    for (const b of BILLS.bills) pages[b.bill] = fs.readFileSync(path.join(CACHE, b.bill.replace("/", "-") + ".html"), "utf8");
    const out = build(pages, idahoMembers());
    fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
    console.log("build:", JSON.stringify(out.stats));
  } else if (mode) {
    console.error("usage: id-legislature-votes-build.mjs fetch|build"); process.exit(2);
  }
}
if (import.meta.url === "file://" + process.argv[1]) await main();
