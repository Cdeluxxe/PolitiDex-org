#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// sd-legislature-votes-build — South Dakota floor roll calls for the mapped bills only
// ─────────────────────────────────────────────────────────────────────────────
// Reads the official action log of each bill in db/vr-south-dakota-bills.json
// (sdlegislature.gov/api/Bills/ActionLog/<BillId>) and the official roll call
// behind each of its full-chamber votes (sdlegislature.gov/api/Votes/<VoteId>),
// keeps that bill's recorded floor votes on passage, and writes
// db/sd-legislature-votes.json: date, motion, yes-no-other tally, and each
// legislator matched by the Legislature's own PersonId to one PolitiDex profile.
// Committee votes, smoke-out votes, "Place on Calendar" votes, amendment votes,
// reconsider votes, table votes and conference committee reports that were not
// adopted are never kept.
//
// KEPT MOTIONS (action log Description, full chamber only):
//   "Do Pass", "Do Pass as amended", "Concur in amendments",
//   "Conference Committee report adopted", "Veto override".
// A veto override is a vote on whether the bill becomes law, so it counts as a
// vote on passage (HB 1132, 2025: the House failed to override, 27-43).
//
// CHECKS. Each roll call is checked against its own official totals: the Yea and
// Nay rows must equal Yeas and Nays, the listed rows must add up to
// Yeas + Nays + Excused + Absent + Present + NotVoting, no SessionMemberId may
// appear twice, the bill on the roll call must be the mapped bill, and no
// President vote may be recorded. It also cross-checks every kept vote against
// the Open States record of the same roll call: Open States stores the official
// vote URL, so the match is by VoteId, then bill, chamber, yes and no counts,
// and the UTC date of the vote (the official time carries its Central offset).
//
// MATCHING. A roll call lists each member by the SessionMemberId of that
// session. The session member lists (sdlegislature.gov/api/SessionMembers)
// turn it into the Legislature's PersonId, and SD_PERSON_IDS maps that PersonId
// to one sitting profile, reviewed by hand against the official member lists and
// cmp-data.js. Four members who left during 2025 (Tony Venhuizen, David
// Wheeler, Christopher Reder, Richard Vasgaard) have no profile and are listed
// as unmatched, never guessed.
//
//   node scripts/sd-legislature-votes-build.mjs fetch   # polite fetch into .cache/sd-legislature/
//   node scripts/sd-legislature-votes-build.mjs build   # cache -> db/sd-legislature-votes.json
//
// No database, no Blobs. Display and State record input only.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = path.join(ROOT, ".cache/sd-legislature");
const OUT = path.join(ROOT, "db/sd-legislature-votes.json");
const BILLS = JSON.parse(fs.readFileSync(path.join(ROOT, "db/vr-south-dakota-bills.json"), "utf8"));

export const SD_SESSIONS = { 2025: 70, 2026: 71 };
/** Unique key of a mapped bill: the same number can be used in both sessions (SB 190, HB 1220). */
export const sdKey = (b) => b.year + " " + b.bill;
export const sdBillId = (b) => Number(String(b.sourceUrl).split("/").pop());

// Reviewed one-to-one: South Dakota Legislature PersonId → PolitiDex profile id (105 sitting members).
export const SD_PERSON_IDS = {
  118: "weems_sd", // Keri Weems, H11
  216: "novstrup_sd", // Al Novstrup, H3
  257: "jensen_sd", // Phil Jensen, H33
  280: "hansen_sd", // Jon Hansen, H25
  283: "otten_sd", // Ernie Otten, S6
  305: "stevens_sd", // Mike Stevens, H18
  306: "schoenfish_sd", // Kyle Schoenfish, S19
  327: "greenfield_sd", // Lana Greenfield, H22
  336: "marty_sd", // Sam Marty, S28
  341: "beal_sd", // Arch Beal, S12
  342: "zikmund_sd", // Larry Zikmund, S14
  344: "shorma_sd", // William Shorma, H17
  350: "gosch_sd", // Spencer Gosch, H23
  358: "reed_sd", // Tim Reed, S7
  361: "jamison_sd", // Greg Jamison, H12
  362: "sue_peterson_sd", // Sue Peterson, S13
  363: "kolbeck_sd", // Jack Kolbeck, H13
  364: "smith_sd", // Jamie Smith, S15
  365: "kevin_jensen_sd", // Kevin Jensen, S16
  368: "pischke_sd", // Tom Pischke, S25
  371: "goodwin_sd", // Tim Goodwin, H30
  373: "howard_sd", // Taffy Howard, S34
  375: "chris_karr", // Chris Karr, S11
  380: "reimer_sd", // Rebecca Reimer, H26B
  385: "foster_sd", // Red Dawn Foster, S27
  388: "perry_sd", // Carl Perry, S3
  393: "healy_sd", // Erin Healy, H10
  396: "miskimins_sd", // Paul Miskimins, S20
  398: "pourier_sd", // Peri Pourier, H27
  402: "mulally_sd", // Tina Mulally, H35
  403: "randolph_sd", // Tony Randolph, H35
  15172: "duhamel_sd", // Helene Duhamel, S32
  15230: "overweg_sd", // Marty Overweg, H21
  16379: "crabtree_sd", // Casey Crabtree, S8
  18402: "davis_sd", // Sydney Davis, S17
  18403: "odenbach_sd", // Scott Odenbach, H31
  18404: "fitzgerald_sd", // Mary Fitzgerald, H31
  18405: "aylward_sd", // Aaron Aylward, H6
  18407: "mortenson_sd", // Will Mortenson, H24
  18408: "weisgram_sd", // Mike Weisgram, H24
  18409: "derby_sd", // Mike Derby, H34
  18411: "soye_sd", // Bethany Soye, H9
  18416: "rehfeldt_sd", // Taylor Rehfeldt, H14
  18417: "ladner_sd", // Trish Ladner, H30
  18420: "rohl_sd", // Michael Rohl, S1
  18421: "may_sd", // Liz May, H27
  21020: "kull_sd", // David Kull, H2
  21021: "sjaarda_sd", // John Sjaarda, H2
  21022: "peterson_sd", // Drew Peterson, H19
  21023: "bahmuller_sd", // Jessica Bahmuller, H19
  21025: "lems_sd", // Karla Lems, H16
  21026: "schaefbauer_sd", // Brandei Schaefbauer, H3
  21027: "auch_sd", // Julie Auch, H18
  21029: "mulder_sd", // Brian Mulder, H11
  21030: "deibert_sd", // Randy Deibert, S31
  21031: "degroot_sd", // Roger DeGroot, H7
  21032: "heermann_sd", // Mellissa Heermann, H7
  21033: "massie_sd", // Curt Massie, H33
  21035: "steve_kolbeck_sd", // Steve Kolbeck, S2
  21037: "sauder_sd", // Stephanie Sauder, S4
  21038: "arlint_sd", // Amber Arlint, H12
  21040: "reisch_sd", // Tim Reisch, H8
  21042: "jim_mehlhaff", // Jim Mehlhaff, S24
  21043: "wittman_sd", // Kadyn Wittman, H15
  21044: "kassin_sd", // Chris Kassin, H17
  21047: "liz_larson", // Liz Larson, S10
  21049: "duffy_sd", // Steve Duffy, H32
  21050: "moore_sd", // Scott Moore, H23
  21051: "emery_sd", // Eric Emery, H26A
  23292: "manhart_sd", // Logan Manhart, H1
  23294: "walburg_sd", // Tim Walburg, H8
  23295: "bathke_sd", // Jeff Bathke, H20
  23296: "nolz_sd", // Kaley Nolz, H20
  23297: "hughes_sd", // John Hughes, H13
  23298: "carley_sd", // John Carley, S29
  23299: "uhre_balk_sd", // Nicole Uhre-Balk, H32
  23300: "heinemann_sd", // Leslie Heinemann, H25
  23301: "nelson_sd", // Lauren Nelson, S18
  23302: "lapka_sd", // Mark Lapka, S23
  23303: "voita_sd", // Mykala Voita, S21
  23304: "van_diepen_sd", // Kevin Van Diepen, H22
  23305: "hulse_sd", // Amber Hulse, S30
  23306: "voight_sd", // Curt Voight, S33
  23307: "roby_sd", // Matt Roby, H5
  23308: "garcia_sd", // Josephine Garcia, H5
  23309: "vilhauer_sd", // Glen Vilhauer, S5
  23310: "blanc_sd", // Greg Blanc, S35
  23311: "jorgenson_sd", // Terri Jorgenson, H29
  23312: "rice_sd", // Kathy Rice, H29
  23313: "halverson_sd", // Jim Halverson, H21
  23314: "roe_sd", // Kent Roe, H4
  23315: "jordan_sd", // Dylan Jordan, H4
  23316: "andera_sd", // Bobbi Andera, H10
  23317: "grove_sd", // Tamara Grove, S26
  23318: "schwans_sd", // Tesa Schwans, H9
  23319: "hunt_sd", // Jana Hunt, H28A
  23320: "muckey_sd", // Erik Muckey, H15
  23321: "baxter_sd", // Heather Baxter, H34
  23322: "hohn_sd", // Joy Hohn, S9
  23323: "kayser_sd", // Tony Kayser, H14
  23324: "ismay_sd", // Travis Ismay, H28B
  24354: "czmowski_sd", // Tim Czmowski, H6
  24673: "wipf_sd", // Brandon Wipf, S22
  24697: "fosness_sd", // Nick Fosness, H1
  24759: "shubeck_sd", // John Shubeck, H16
};

export const SD_DEPARTED = {
  21046: "Tony Venhuizen (House HD 13, left 2025-01-29)",
  18412: "David Wheeler (Senate SD 22, left 2025-04-24)",
  23293: "Christopher Reder (House HD 1, left 2025-05-01)",
  18401: "Richard Vasgaard (House HD 16, left 2025-08-27)",
};

export const PASSAGE_MOTIONS = new Set(["Do Pass", "Do Pass as amended", "Concur in amendments", "Conference Committee report adopted", "Veto override"]);
const CODE = { Yea: "Y", Nay: "N", Excused: "A", Absent: "A", "Not Voting": "A", Present: "A" };

export const actionLogUrl = (billId) => "https://sdlegislature.gov/api/Bills/ActionLog/" + billId;
export const voteUrl = (voteId) => "https://sdlegislature.gov/api/Votes/" + voteId;
export const membersUrl = (sessionId) => "https://sdlegislature.gov/api/SessionMembers/Session/" + sessionId;

/** Kept full-chamber passage votes of one bill's official action log. */
export function passageActions(log) {
  const out = [];
  for (const a of Array.isArray(log) ? log : []) {
    const ac = a?.ActionCommittee || {};
    if (!a?.Vote || !ac.FullBody) continue;
    if (!PASSAGE_MOTIONS.has(String(a.Description || "").trim())) continue;
    if (ac.Body !== "H" && ac.Body !== "S") continue;
    out.push({ a, chamber: ac.Body, motion: String(a.Description).trim(), voteId: Number(a.Vote.VoteId) });
  }
  return out;
}

/** SessionMemberId → { personId, name } for one session's member list. */
export function sessionMemberMap(list) {
  const m = new Map();
  for (const x of Array.isArray(list) ? list : []) m.set(Number(x.SessionMemberId), { personId: Number(x.PersonId), name: x.FirstName + " " + x.LastName });
  return m;
}

/**
 * One kept roll call → { yes, no, other, rows: [[personId, code, name]] }.
 * Throws if the record does not agree with its own official totals.
 */
export function readRecord(v, action, members, label, expect) {
  if (!v || !Array.isArray(v.RollCalls)) throw new Error("no roll call on " + label);
  if (v.PresidentVote !== null && v.PresidentVote !== undefined) throw new Error("a President vote is recorded on " + label);
  const b = (v.Bill || [])[0];
  if (expect && (!b || b.BillType + " " + Number(b.BillNumberOnly ?? b.BillNumber) !== expect.bill)) throw new Error("roll call is for another bill on " + label);
  const rows = [], seen = new Set();
  const count = { Y: 0, N: 0 };
  for (const x of v.RollCalls) {
    const smid = Number(x.SessionMemberId);
    if (!Number.isInteger(smid)) throw new Error("row without a SessionMemberId on " + label);
    if (seen.has(smid)) throw new Error("SessionMemberId " + smid + " listed twice on " + label);
    seen.add(smid);
    if (!(x.Vote1 in CODE)) throw new Error("unknown vote word " + x.Vote1 + " on " + label);
    const code = CODE[x.Vote1];
    if (code !== "A") count[code]++;
    const mem = members.get(smid);
    rows.push([mem ? mem.personId : null, code, mem ? mem.name : x.FirstName + " " + x.LastName]);
  }
  const t = (k) => Number(v[k] || 0);
  if (count.Y !== t("Yeas") || count.N !== t("Nays")) throw new Error("Yea/Nay rows do not match the official totals on " + label);
  if (action?.Vote && (Number(action.Vote.Yeas) !== t("Yeas") || Number(action.Vote.Nays) !== t("Nays"))) throw new Error("action log totals differ from the roll call on " + label);
  const total = t("Yeas") + t("Nays") + t("Excused") + t("Absent") + t("Present") + t("NotVoting");
  if (rows.length !== total) throw new Error("member list has " + rows.length + " rows, official totals add to " + total + ", on " + label);
  return { yes: t("Yeas"), no: t("Nays"), other: rows.length - t("Yeas") - t("Nays"), rows };
}

/** UTC calendar day of an official time with its offset ("2025-03-12T10:00:00-05:00"), or null. */
export function utcDay(ts) {
  const d = new Date(String(ts || ""));
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/** Open States floor roll calls keyed by the official VoteId in their source URL. */
export function readOpenStates(dir) {
  const orgs = {};
  for (const l of fs.readFileSync(path.join(dir, "organizations.tsv"), "utf8").split("\n")) { const f = l.split("	"); if (f[3]) orgs[f[3]] = f[5]; }
  const bills = {};
  for (const l of fs.readFileSync(path.join(dir, "bills.tsv"), "utf8").split("\n")) { const f = l.split("	"); if (f[3]) bills[f[3]] = f[4]; }
  const vc = {};
  for (const l of fs.readFileSync(path.join(dir, "votecounts.tsv"), "utf8").split("\n")) { const f = l.split("	"); if (f[3]) (vc[f[3]] ||= {})[f[1]] = +f[2]; }
  const out = new Map();
  for (const l of fs.readFileSync(path.join(dir, "voteevents.tsv"), "utf8").split("\n")) {
    const f = l.split("	");
    const m = /\/Votes\/(\d+)/.exec(f[f.length - 1] || "");
    if (!m) continue;
    const ch = orgs[f[12]];
    if (ch !== "lower" && ch !== "upper") continue;
    const c = vc[f[3]] || {};
    out.set(m[1], { bill: bills[f[9]], c: ch === "lower" ? "H" : "S", d: String(f[7]).slice(0, 10), y: c.yes || 0, n: c.no || 0 });
  }
  return out;
}

export function outcomeOf(log) {
  const ds = (Array.isArray(log) ? log : []).map((a) => String(a.Description || ""));
  if (ds.some((d) => /veto sustained/i.test(d))) return "Vetoed by the Governor.";
  if (ds.some((d) => /^Signed by the Governor/i.test(d))) return "Became law.";
  if (ds.some((d) => /^Vetoed by the Governor/i.test(d))) return "Vetoed by the Governor.";
  return "Did not pass.";
}

export function build(cache, openStates) {
  const rolls = [], bills = {};
  let matched = 0, unmatchedN = 0, osChecked = 0;
  for (const b of BILLS.bills) {
    const key = sdKey(b), id = sdBillId(b);
    const c = cache[key];
    if (!c || !c.log) throw new Error("no cached action log for " + key);
    const members = sessionMemberMap(c.members);
    bills[key] = { bill: b.bill, year: b.year, title: b.title, outcome: outcomeOf(c.log), sourceUrl: b.sourceUrl };
    for (const { a, chamber, motion, voteId } of passageActions(c.log)) {
      const label = key + " vote " + voteId;
      const rec = readRecord(c.votes?.[voteId], a, members, label, { bill: b.bill });
      const ts = String(a.ActionDate);
      const d = ts.slice(0, 10);
      if (openStates) {
        const o = openStates.get(String(voteId));
        if (!o) throw new Error("Open States has no roll call for " + label);
        if (o.bill !== b.bill || o.c !== chamber || o.y !== rec.yes || o.n !== rec.no) throw new Error("Open States roll call differs for " + label);
        if (o.d !== d && o.d !== utcDay(ts)) throw new Error("Open States date differs for " + label);
        osChecked++;
      }
      const vv = {}, unmatched = [];
      for (const [pid, code, name] of rec.rows) {
        const prof = pid !== null ? SD_PERSON_IDS[pid] : undefined;
        if (prof && !vv[prof]) { vv[prof] = code; matched++; }
        else { unmatched.push({ name: (pid !== null && SD_DEPARTED[pid]) || name, vote: code, why: prof ? "profile listed twice" : pid !== null && SD_DEPARTED[pid] ? "left office in 2025; no profile" : "no profile fits" }); unmatchedN++; }
      }
      rolls.push({ b: b.bill, y: b.year, c: chamber, d, ts, m: motion, r: a.Result === "P" ? "Passed" : a.Result === "F" ? "Failed" : null, t: [rec.yes, rec.no, rec.other], u: String(voteId), v: vv, ...(unmatched.length ? { unmatched } : {}) });
    }
  }
  rolls.sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts) || (+a.u) - (+b.u));
  return {
    _comment: "GENERATED by scripts/sd-legislature-votes-build.mjs build — do not edit by hand. Official South Dakota Legislature floor votes on passage (sdlegislature.gov/api/Votes) for the bills in db/vr-south-dakota-bills.json only. b + y name the bill (the same number can be used in both sessions). v maps a PolitiDex id to Y (yes), N (no) or A (excused, absent or not voting). u is the Legislature's VoteId. A PersonId that does not fit exactly one profile (members who left office in 2025) is listed under unmatched, never guessed. Read only by netlify/lib/sd-legislature-votes.ts.",
    source: "South Dakota Legislature floor vote records (sdlegislature.gov)",
    stats: { bills: BILLS.bills.length, rolls: rolls.length, matchedVotes: matched, unmatchedVotes: unmatchedN, openStatesChecked: osChecked },
    bills, rolls,
  };
}

function readCache() {
  const members = {};
  for (const s of Object.values(SD_SESSIONS)) {
    const f = path.join(CACHE, "members-" + s + ".json");
    if (fs.existsSync(f)) members[s] = JSON.parse(fs.readFileSync(f, "utf8"));
  }
  const cache = {};
  for (const b of BILLS.bills) {
    const id = sdBillId(b), f = path.join(CACHE, "al-" + id + ".json");
    if (!fs.existsSync(f)) continue;
    const log = JSON.parse(fs.readFileSync(f, "utf8"));
    const votes = {};
    for (const { voteId } of passageActions(log)) {
      const vf = path.join(CACHE, "vote-" + voteId + ".json");
      if (fs.existsSync(vf)) votes[voteId] = JSON.parse(fs.readFileSync(vf, "utf8"));
    }
    cache[sdKey(b)] = { log, votes, members: members[SD_SESSIONS[b.year]] };
  }
  return cache;
}

async function get(url) {
  const r = await fetch(url, { headers: { "user-agent": "PolitiDex state record build (politidex.fyi)" } });
  if (!r.ok) throw new Error(url + " -> " + r.status);
  const t = await r.text();
  JSON.parse(t);
  await new Promise((res) => setTimeout(res, 400));
  return t;
}

async function main() {
  const mode = process.argv[2];
  if (mode === "fetch") {
    fs.mkdirSync(CACHE, { recursive: true });
    for (const s of Object.values(SD_SESSIONS)) {
      const f = path.join(CACHE, "members-" + s + ".json");
      if (!fs.existsSync(f)) fs.writeFileSync(f, await get(membersUrl(s)));
    }
    for (const b of BILLS.bills) {
      const id = sdBillId(b), f = path.join(CACHE, "al-" + id + ".json");
      if (!fs.existsSync(f)) fs.writeFileSync(f, await get(actionLogUrl(id)));
      for (const { voteId } of passageActions(JSON.parse(fs.readFileSync(f, "utf8")))) {
        const vf = path.join(CACHE, "vote-" + voteId + ".json");
        if (!fs.existsSync(vf)) fs.writeFileSync(vf, await get(voteUrl(voteId)));
      }
    }
    console.log("fetch: cache ready");
  } else if (mode === "build") {
    const osDir = process.argv[3] || "/workspace/state-south-dakota-notes/sd";
    const os = fs.existsSync(path.join(osDir, "voteevents.tsv")) && fs.existsSync(path.join(osDir, "votecounts.tsv")) ? readOpenStates(osDir) : null;
    if (!os) console.warn("build: Open States extract not found, skipping the Open States cross-check");
    const out = build(readCache(), os);
    fs.writeFileSync(OUT, JSON.stringify(out) + "\n");
    console.log("build:", JSON.stringify(out.stats));
  } else {
    console.error("usage: sd-legislature-votes-build.mjs fetch|build [openstates-dir]"); process.exit(2);
  }
}
if (import.meta.url === "file://" + process.argv[1]) await main();
