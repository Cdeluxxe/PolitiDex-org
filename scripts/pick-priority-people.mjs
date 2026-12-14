#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// pick-priority-people.mjs — ONE-TIME pick of the crawler's focus list
// ─────────────────────────────────────────────────────────────────────────────
// Writes db/priority-people.json, the fixed set list the raw-ingest focus lane
// (netlify/lib/raw-ingest-core.mjs, planRun) works first and most often. It is
// NOT a weekly ranking: after this run the file is hand-curated (add or remove
// ids by editing it). The public attention number used for the one-time pick is
// the same neutral one as the homepage ranking (scripts/gen-most-talked-about.mjs):
// English Wikipedia pageviews, human readers, trailing 90 days. No key, no party
// or sentiment input; nothing is written to any live store.
//
//   Group A — 200 people with a PolitiDex profile AND a federal voting record
//     · all 100 sitting senators (db/vr-member-map.json, serving the 119th)
//     · House leadership: the Speaker, majority / minority leaders and whips,
//       the two caucus / conference chairs, and full-committee chairs
//     · the rest of the 200 are House members with a record but NO curated stance
//       yet (db/share-stances.json), highest 90-day pageviews first
//   Group B — 100 high-profile people with NO federal voting record (candidates,
//     governors, executive-branch officials), highest pageviews first. Only
//     people with a reviewed, live-checked Wikipedia identity can be ranked
//     (db/most-talked-about-titles.json); everyone else is simply not eligible.
//   Left out on purpose: Wyoming legislators (pilot state, separate track),
//   state / local officials, anyone whose office reads "Former …", and former
//   presidents with no current role.
//
//   node scripts/pick-priority-people.mjs            # fetch + write db/priority-people.json
//   node scripts/pick-priority-people.mjs --check    # offline: validate the committed file
//
// Network is read-only (Wikimedia + Wikidata). Offline checks: scripts/test-priority-people.mjs.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { windows, fetchViews, bioguideTitles, titleQids, entities } from "./gen-most-talked-about.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const OUT_PATH = "db/priority-people.json";
export const GROUP_A_SIZE = 200;
export const GROUP_B_SIZE = 100;
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// House leadership by the office text on the roster. Ranking members and party
// campaign / ideology caucuses are not leadership for this list.
export const HOUSE_LEADERSHIP = /^(Speaker of the U\.S\. House|U\.S\. House (Majority|Minority) Leader|House (Majority|Minority) (Leader|Whip)|Assistant House Democratic Leader|House Democratic Caucus (Chair|Vice Chair)|House Republican Conference Chair|House .*Chair)$/;
export const NOT_LEADERSHIP = /Ranking|Freedom Caucus|Progressive|Black Caucus|Study Committee|NRCC|DCCC/;
export const STATE_OR_LOCAL = /state (representative|senator|house|senate|assembly)|assembly ?member|delegate|county|city council|school board|legislat|mayor of (?!new york)/i;
export const NOT_CURRENT = /^Former|^\d+(st|nd|rd|th)( & \d+(st|nd|rd|th))? President$/;
// The sitting presidency's ordinal (Trump's second term is the 47th). Bump on an inauguration.
export const CURRENT_PRESIDENCY = 47;
// A past-tense office: "Former ..." or an ordinal President title ("46th President"). A multi-term
// title ("45th & 47th President") is current when ANY listed term is the sitting presidency.
export function isNotCurrentOffice(office) {
  const o = String(office || "").trim();
  if (!NOT_CURRENT.test(o)) return false;
  if (/^Former/.test(o)) return true;
  const terms = (o.match(/\d+(?=(?:st|nd|rd|th))/g) || []).map(Number);
  return !terms.includes(CURRENT_PRESIDENCY);
}

// Human, US citizen, no date of death. The weekly ranking also demands a
// "politician" occupation to keep a top-articles scan from ranking CEOs; here
// every candidate is already a roster profile with a reviewed Wikipedia match,
// and many officials are listed on Wikidata as lawyers or businesspeople.
const claimIds = (ent, prop) => ((ent && ent.claims && ent.claims[prop]) || []).map((c) => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.id).filter(Boolean);
export function isLivingUsHuman(ent) {
  if (!ent || !ent.claims) return false;
  return claimIds(ent, "P31").includes("Q5") && !(ent.claims.P570 || []).length && claimIds(ent, "P27").includes("Q30");
}

export function isHouseLeader(office) {
  const o = String(office || "");
  return HOUSE_LEADERSHIP.test(o) && !NOT_LEADERSHIP.test(o);
}

async function main() {
  const si = readJson("db/share-index.json").people;
  const vr = readJson("db/vr-member-map.json").members.filter((m) => m.serving119);
  const stances = readJson("db/share-stances.json").positions;
  const titles = readJson("db/most-talked-about-titles.json").titles;
  const w = windows();
  const recordPids = new Set(readJson("db/vr-member-map.json").members.map((m) => m.slug));
  // Group B asks "no record yet": a former member now in an executive role (Rubio, Secretary of State) is not serving in the 119th.
  const servingRecordPids = new Set(readJson("db/vr-member-map.json").members.filter((m) => m.serving119).map((m) => m.slug));

  const skipped = [];
  const person = (pid, why, extra = {}) => ({ pid, name: si[pid].n, office: si[pid].o, state: si[pid].s, why, ...extra });

  // ── Group A ────────────────────────────────────────────────────────────────
  const senators = vr.filter((m) => m.chamber === "senate" && si[m.slug]).map((m) => m.slug).sort();
  const house = vr.filter((m) => m.chamber === "house" && si[m.slug]);
  const leaders = house.filter((m) => isHouseLeader(si[m.slug].o)).map((m) => m.slug).sort();
  const pinned = new Set([...senators, ...leaders]);
  const pool = house.filter((m) => !pinned.has(m.slug) && !stances[m.slug]);
  console.log(`Group A: ${senators.length} senators, ${leaders.length} House leaders, ${pool.length} House members with a record and no stance`);

  const bt = await bioguideTitles(pool.map((m) => m.bioguide));
  const rows = [];
  for (const m of pool) {
    const t = bt[m.bioguide];
    if (!t) { skipped.push({ pid: m.slug, name: si[m.slug].n, reason: "no English Wikipedia article joined by Bioguide id — cannot be ranked by pageviews" }); continue; }
    const v = await fetchViews(t.title, w); await sleep(120);
    if (!v) { skipped.push({ pid: m.slug, name: si[m.slug].n, reason: "no pageview data for the article" }); continue; }
    rows.push({ pid: m.slug, title: t.title, qid: t.qid, ...v });
  }
  rows.sort((a, b) => b.views90 - a.views90 || (a.pid < b.pid ? -1 : 1));
  const fill = rows.slice(0, Math.max(0, GROUP_A_SIZE - pinned.size));
  const A = [
    ...senators.map((p) => person(p, "senate")),
    ...leaders.map((p) => person(p, "house_leadership")),
    ...fill.map((r) => person(r.pid, "house_no_stance_by_pageviews", { views90: r.views90 })),
  ];

  // ── Group B ────────────────────────────────────────────────────────────────
  const inA = new Set(A.map((p) => p.pid));
  const cand = Object.entries(titles).filter(([pid]) => si[pid] && !servingRecordPids.has(pid) && !inA.has(pid));
  const eligible = [];
  for (const [pid, t] of cand) {
    const o = si[pid].o || "";
    if (isNotCurrentOffice(o)) { skipped.push({ pid, name: si[pid].n, reason: `office "${o}" is not a current role` }); continue; }
    if (STATE_OR_LOCAL.test(o)) { skipped.push({ pid, name: si[pid].n, reason: `state / local office "${o}"` }); continue; }
    eligible.push([pid, t]);
  }
  // Live re-check of every Wikipedia identity (as the weekly ranking does).
  const live = await titleQids(eligible.map(([, t]) => t.title));
  const ents = await entities([...new Set(eligible.map(([, t]) => t.qid))]);
  const brows = [];
  for (const [pid, t] of eligible) {
    const l = live[t.title];
    if (!l || l.qid !== t.qid || !isLivingUsHuman(ents[t.qid])) { skipped.push({ pid, name: si[pid].n, reason: "Wikipedia identity did not re-check (moved, ambiguous, or not a living US person)" }); continue; }
    const v = await fetchViews(l.title, w); await sleep(120);
    if (v) brows.push({ pid, title: l.title, qid: t.qid, ...v });
  }
  brows.sort((a, b) => b.views90 - a.views90 || (a.pid < b.pid ? -1 : 1));
  const B = brows.slice(0, GROUP_B_SIZE).map((r) => person(r.pid, "no_record_by_pageviews", { views90: r.views90 }));
  const belowCutoff = brows.length - B.length; // eligible, ranked, but outside the top GROUP_B_SIZE

  const file = {
    _comment: "FIXED focus list for the raw-ingest focus lane (netlify/lib/raw-ingest-core.mjs planRun). Picked ONCE by scripts/pick-priority-people.mjs from public Wikipedia pageviews (human readers, trailing 90 days, no key); NOT refreshed weekly. Hand-curate by editing: the lane reads groups.A.people then groups.B.people, in file order. Group A = profile + federal voting record; Group B = high-profile, no record, goal: find all their stances. Nothing here changes scoring, the Evidence Locker, or publish / promotion rules.",
    version: 1,
    picked: new Date().toISOString().slice(0, 10),
    window: { days: 90, start: w.start90, end: w.end },
    source: "English Wikipedia pageviews, agent=user, all-access (https://pageviews.wmcloud.org)",
    counts: { A: A.length, B: B.length, senators: senators.length, houseLeadership: leaders.length, houseFill: fill.length, skipped: skipped.length, groupBBelowCutoff: belowCutoff },
    groups: {
      A: { label: "Profile + federal voting record", people: A },
      B: { label: "High-profile, no record yet — find all their stances", people: B },
    },
    skipped,
  };
  writeFileSync(join(ROOT, OUT_PATH), JSON.stringify(file, null, 1) + "\n");
  console.log(`✓ wrote ${OUT_PATH} — A ${A.length} (${senators.length} senators + ${leaders.length} leaders + ${fill.length} House), B ${B.length}, skipped ${skipped.length}`);
}

if (process.argv[1] && process.argv[1].endsWith("pick-priority-people.mjs")) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
