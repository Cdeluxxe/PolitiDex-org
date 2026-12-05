#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Trending-story coverage check — is everyone named in the news covered?
// ─────────────────────────────────────────────────────────────────────────────
// Goal: when a political story is trending, every politician named in it should
// have an accurate PolitiDex profile with sourced stances. This script finds the
// gaps. It reuses the pieces the "most talked about" ranking already built
// (scripts/gen-most-talked-about.mjs: the Bioguide / reviewed-title identity join,
// the Wikipedia + Wikidata lookups, the pageview counts) and the raw-ingest focus
// lane (db/priority-people.json), and adds nothing else.
//
//   node scripts/gen-trending-coverage.mjs                 # fetch, write db/trending-coverage.json
//   node scripts/gen-trending-coverage.mjs --dry           # fetch and print; write nothing
//   node scripts/gen-trending-coverage.mjs --days 5        # window (default 7, max 14)
//   node scripts/gen-trending-coverage.mjs --queue         # also refresh the focus lane's trending group (groups.T)
//   node scripts/gen-trending-coverage.mjs --check         # offline: validate the committed report
//   node scripts/gen-trending-coverage.mjs --person kennedy_john --text "headline"   # offline: does this profile have sourced stances on what the text is about?
//   node scripts/gen-trending-coverage.mjs --md            # offline: print the report as Markdown (PR body)
//
// 1. STORIES. The English Wikipedia "Current events" portal
//    (Portal:Current_events/<date>, MediaWiki API, no key). Editors write one
//    sourced line per news item with a link to the outlet that reported it; a
//    line is a story here when it links at least one living US politician.
//    Nothing is scraped from a news site, nothing needs a key, and the request
//    says plainly who is asking (the same honest User-Agent as the ranking).
//    SECOND SOURCE: who the public is looking up. The Wikimedia daily "top
//    articles" list (pageviews REST API, the same free service the ranking uses),
//    top 500 English Wikipedia articles per day, last few days. The news portal is
//    worldwide and short, so on its own it misses most US stories (it has no line
//    for the Dec 3, 2026 Nvidia hearing, for example); a US politician who is
//    suddenly in the day's top articles is trending whatever the cause. These
//    people carry their best daily rank and have no story line unless the portal
//    has one.
// 2. PEOPLE. A linked article is a person only when Wikidata says: human, living,
//    US citizen, occupation politician (the ranking's own test).
// 3. MATCH. person → PolitiDex profile by Bioguide id or the reviewed title map
//    (db/most-talked-about-titles.json), the same join the ranking uses; else by
//    an exact full-name match that is flagged "name only, check" and never
//    counted as covered when two profiles share the name.
// 4. FLAGS. missing (no profile), no_stances / thin (fewer than SEVERAL_STANCES
//    stance cards that carry a source link), stale (the profile's office does not
//    match Wikidata's current positions — "check an official source", never a
//    verdict: Wikidata can lag).
// 5. QUEUE. REPORT-ONLY lists plus one focus-lane group:
//      • missing → `missingProfiles`: a to-do for a hand-made profile PR.
//      • thin / none and on the crawler roster → groups.T of db/priority-people.json
//        (only with --queue): the crawler reads their pages first. What it finds
//        still goes through the usual untrusted path (scorer → Evidence Locker).
//      • stale → `verify`: check against Clerk / senate.gov / state SOS by hand.
//
// Read-only: no database, blob or secret is touched; no scoring, Locker, ground
// truth, publish or promotion rule is read or changed. Nobody is ranked by
// party, sentiment or what the story says about them: a person is listed because
// a sourced news line links them.
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import {
  getJson, sleep, pool, titleQids, entities, isLivingUsPolitician, bioguideTitles, bioguideOf,
  windows, fetchViews, loadRoster, readJson,
} from "./gen-most-talked-about.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
export const OUT_PATH = "db/trending-coverage.json";
export const PRIORITY_PATH = "db/priority-people.json";
export const SEVERAL_STANCES = 5; // same bar as raw-ingest-core's "several stated positions"
export const DEFAULT_DAYS = 7;
export const MAX_DAYS = 14;
export const TOP_DAYS = 4; // days of the top-articles list read (most recent first)
export const MAX_TRENDING_QUEUE = 15; // size cap of the focus lane's trending group
const WIKI_API = "https://en.wikipedia.org/w/api.php";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// ── 1. stories: parse one day of the Current events portal ───────────────────
export const portalTitle = (d) => `Portal:Current_events/${d.getUTCFullYear()}_${MONTHS[d.getUTCMonth()]}_${d.getUTCDate()}`;
const isoDay = (d) => d.toISOString().slice(0, 10);

const LINK = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g;
const SOURCE = /\[(https?:\/\/[^\s\]]+)\s+\(([^\]]*)\)\]/g;
const NOT_PERSON_NS = /^(?:File|Image|Category|Wikipedia|Portal|Template|Help|Special|Talk|Draft):/i;

export function cleanText(s) {
  return String(s)
    .replace(SOURCE, "")
    .replace(/\{\{[^}]*\}\}/g, "")
    .replace(/<ref[^>]*>.*?<\/ref>|<[^>]+>/g, "")
    .replace(LINK, (_, t, l) => l || t)
    .replace(/'{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** One portal page's wikitext → story lines: [{ date, section, context, text, links:[title], sources:[{label,url}] }]. */
export function parsePortal(wikitext, date) {
  const out = [];
  let section = "";
  const stack = []; // context lines by depth
  for (const raw of String(wikitext || "").split("\n")) {
    const h = raw.match(/^'''(.+?)'''\s*$/);
    if (h) { section = h[1].trim(); stack.length = 0; continue; }
    const m = raw.match(/^(\*+)\s*(.*)$/);
    if (!m) continue;
    const depth = m[1].length, body = m[2];
    stack.length = depth - 1;
    const sources = [...body.matchAll(SOURCE)].map((x) => ({ label: cleanText(x[2]), url: x[1] }));
    const text = cleanText(body);
    if (!sources.length) { stack[depth - 1] = text; continue; } // a heading line for the lines under it
    const links = [...new Set([...body.matchAll(LINK)].map((x) => x[1].trim().replace(/_/g, " ")).filter((t) => !NOT_PERSON_NS.test(t)))];
    out.push({ date, section, context: stack.filter(Boolean).slice(-1)[0] || "", text, links, sources });
  }
  return out;
}

// ── trending: the day's most-viewed articles (pure parse + fetch) ─────────────
export const TOP_PER_DAY = 500;
const SKIP_TITLE = /^(?:Main_Page|Special:|Wikipedia:|Portal:|Help:|File:|Category:|Template:|Talk:|-$)/;
/** Wikimedia "top" reply → [{ title (spaces), rank, views }] for the first `n` articles. */
export function parseTop(json, n = TOP_PER_DAY) {
  const a = (json && json.items && json.items[0] && json.items[0].articles) || [];
  return a.filter((x) => x && x.article && !SKIP_TITLE.test(x.article)).slice(0, n)
    .map((x) => ({ title: String(x.article).replace(/_/g, " "), rank: x.rank, views: x.views }));
}
export const topUrl = (d) => `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}`;

// ── office classes (profile office text vs Wikidata position labels) ─────────
export function officeClass(s, { label = false } = {}) {
  const t = String(s || "").toLowerCase();
  if (!t || /candidate|nominee|elect\b|hopeful/.test(t)) return "";
  // A profile's office ("44th President") that is only ordinal names a past term: nothing to compare.
  if (!label && /\b\d+(?:st|nd|rd|th)\s+president\b/.test(t) && !/&/.test(t)) return "";
  // A Wikidata label must name the federal body: "member of the Minnesota House of Representatives" is not Congress.
  if (label && /house of representatives|senator|member of the (?:united states )?senate/.test(t) && !/united states|u\.s\./.test(t)) return "";
  if (/lieutenant governor|lt\.? governor/.test(t)) return "ltgov";
  if (/vice president/.test(t)) return "vp";
  if (/\bgovernor\b/.test(t)) return "governor";
  if (/\bpresident of the united states\b|\bpresident\b/.test(t) && !/vice|senate|pro tem|state (?:senate|house|board)|council|board|university|company/.test(t)) return "president";
  const us = t.replace(/united states|u\.s\./g, "us"); // so "United States" does not read as "state"
  if (/senator|member of the us senate|president pro tempore|senate (?:majority|minority) leader/.test(us)) return /state senat|state sen\./.test(us) ? "" : "senate";
  if (/representative|member of the us house|speaker of the (?:us )?house|house (?:majority|minority) leader|delegate|resident commissioner/.test(us)) return /state|assembly/.test(us) ? "" : "house";
  if (/mayor/.test(t)) return "mayor";
  if (/secretary|attorney general|director|administrator|chief of staff|press secretary|ambassador|\bu\.?s\.? trade representative|chair of the federal reserve/.test(t)) return "exec";
  return "";
}

/** Wikidata P39 statements → current positions [{ qid, endsTo }] (no end date, or an end in the future). */
export function currentPositions(ent, now = new Date()) {
  const out = [];
  for (const c of (ent && ent.claims && ent.claims.P39) || []) {
    if (c.rank === "deprecated") continue;
    const qid = c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.id;
    if (!qid) continue;
    const end = ((c.qualifiers || {}).P582 || [])[0];
    const endTime = end && end.datavalue && end.datavalue.value && end.datavalue.value.time;
    const ended = endTime && new Date(String(endTime).replace(/^\+/, "").replace(/-00/g, "-01")) <= now;
    out.push({ qid, ended: !!ended, endTime: endTime ? String(endTime).replace(/^\+/, "").slice(0, 10) : null });
  }
  return out;
}

/** Is the profile's office plausible next to Wikidata's positions? Returns a note when it is NOT, else "". */
export function staleNote(profileOffice, positions, labels) {
  const cls = officeClass(profileOffice);
  const former = /^former\b/i.test(String(profileOffice || "").trim());
  const fcls = former ? officeClass(String(profileOffice).replace(/^former\s+/i, "")) : "";
  const withLabel = positions.map((p) => ({ ...p, label: labels[p.qid] || "", cls: officeClass(labels[p.qid] || "", { label: true }) }));
  if (!withLabel.some((p) => p.label)) return ""; // nothing readable to compare
  const current = withLabel.filter((p) => !p.ended && p.cls);
  if (former) {
    const c = current.find((p) => p.cls);
    return c ? `profile says "${profileOffice}", but Wikidata lists a current position: ${c.label}` : "";
  }
  if (!cls) return "";
  if (current.some((p) => p.cls === cls)) return "";
  const last = withLabel.filter((p) => p.cls === cls && p.ended).sort((a, b) => String(b.endTime).localeCompare(String(a.endTime)))[0];
  if (last) return `profile says "${profileOffice}", but Wikidata shows ${last.label} ended ${last.endTime}`;
  if (current.length) return `profile says "${profileOffice}", but Wikidata's current position is ${current[0].label}`;
  return ""; // no positions of this class at all: Wikidata may simply be thin, so say nothing
}

// ── stance counts ────────────────────────────────────────────────────────────
export function stanceCounts(cards) {
  const list = Array.isArray(cards) ? cards : [];
  const sourced = list.filter((c) => c && c.source && /^https?:\/\//.test(String(c.source.url || ""))).length;
  return { cards: list.length, sourced };
}
export function stanceFlag(sourced) { return sourced === 0 ? "no_stances" : sourced < SEVERAL_STANCES ? "thin" : ""; }

// ── topic coverage: does the person have a sourced stance on what the story is about? ──
/** ISSUE_MAP keys whose keywords appear in a text: [{ key, label }]. */
export function issueKeysIn(text, issueMap) {
  const t = String(text || "").toLowerCase();
  const out = [];
  for (const [key, e] of Object.entries(issueMap || {})) {
    if (!e || !Array.isArray(e.keywords)) continue;
    if (e.keywords.some((k) => k.length >= 4 && new RegExp(`\\b${String(k).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t))) out.push({ key, label: e.label });
  }
  return out;
}
/** Of the issues a text is about, the ones the person has NO sourced stance card on. Pure. */
export function topicGaps(text, cards, issueMap) {
  const have = new Set((cards || []).filter((c) => c && c.source && /^https?:\/\//.test(String(c.source.url || ""))).map((c) => c.issueKey).filter(Boolean));
  const keys = issueKeysIn(text, issueMap);
  return { about: keys, missing: keys.filter((k) => !have.has(k.key)) };
}

// ── name matching (fallback, flagged) ────────────────────────────────────────
export const nameKey = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/\(.*?\)/g, "").replace(/\b(?:jr|sr|ii|iii|iv)\b\.?/g, "").replace(/\b[a-z]\.(?=\s|$)/g, "").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();

// ── report assembly (pure) ───────────────────────────────────────────────────
const rankOf = (p) => (p.trending ? p.trending.bestRank : 9999);
export function buildReport({ stories, people, generated, window, sourceNote }) {
  const rows = people.slice().sort((a, b) => rankOf(a) - rankOf(b) || b.mentions - a.mentions || (a.name < b.name ? -1 : 1));
  const gaps = rows.filter((p) => p.flags.length);
  const queue = {
    missingProfiles: gaps.filter((p) => p.flags.includes("missing")).map((p) => ({
      name: p.name, wikipedia: p.title, qid: p.qid, description: p.description, mentions: p.mentions, bestDailyRank: p.trending ? p.trending.bestRank : null, views30: p.views30, storyIds: p.storyIds,
    })),
    crawl: gaps.filter((p) => p.profile && (p.flags.includes("no_stances") || p.flags.includes("thin")) && p.profile.match === "id").map((p) => ({
      pid: p.profile.pid, name: p.name, office: p.profile.office, flag: p.flags.includes("no_stances") ? "no_stances" : "thin",
      sourcedStances: p.stances.sourced, plannable: !!p.plannable, mentions: p.mentions, bestDailyRank: p.trending ? p.trending.bestRank : null, storyIds: p.storyIds,
    })),
    verify: gaps.filter((p) => p.flags.includes("stale")).map((p) => ({ pid: p.profile.pid, name: p.name, office: p.profile.office, note: p.staleNote, storyIds: p.storyIds })),
    checkMatch: gaps.filter((p) => p.flags.includes("check_match")).map((p) => ({ name: p.name, profile: p.profile.pid, match: p.profile.match, note: p.profile.note || "" })),
  };
  return {
    _comment: "GENERATED by scripts/gen-trending-coverage.mjs — report only. Political stories are the English Wikipedia Current events portal's sourced news lines that link at least one living US politician (Wikidata: human, living, US, politician). Each person is matched to a PolitiDex profile (Bioguide id or reviewed title; else flagged name match) and flagged missing, no_stances / thin (fewer than five stance cards with a source link) or stale (profile office differs from Wikidata's current positions — check an official source). Nothing here is a score, a stance or a publish step. `queue.crawl` feeds groups.T of db/priority-people.json (the raw-ingest focus lane); `queue.missingProfiles` and `queue.verify` are hand-made PRs.",
    generated, window, source: sourceNote,
    counts: {
      stories: stories.length, people: rows.length, withGaps: gaps.length,
      missing: queue.missingProfiles.length, noStances: gaps.filter((p) => p.flags.includes("no_stances")).length,
      thin: gaps.filter((p) => p.flags.includes("thin")).length, checkMatch: queue.checkMatch.length, stale: queue.verify.length, covered: rows.length - gaps.length,
    },
    stories, people: rows, queue,
  };
}

export function validateReport(r) {
  const errs = [];
  if (!r || typeof r !== "object") return ["not an object"];
  if (!Array.isArray(r.stories) || !Array.isArray(r.people)) return ["stories / people missing"];
  r.stories.forEach((s, i) => {
    if (s.id !== i + 1) errs.push(`story ${i} id ${s.id}`);
    if (!s.text || !s.date) errs.push(`story ${s.id} missing text/date`);
    if (!Array.isArray(s.sources) || !s.sources.length || !s.sources.every((x) => /^https?:\/\//.test(x.url))) errs.push(`story ${s.id} has no source link`);
  });
  const ids = new Set(r.stories.map((s) => s.id));
  for (const p of r.people) {
    if (!p.name || !p.qid) errs.push(`person missing name/qid`);
    for (const id of p.storyIds || []) if (!ids.has(id)) errs.push(`${p.name}: unknown story ${id}`);
    const f = p.flags || [];
    if (f.includes("missing") && p.profile) errs.push(`${p.name}: missing but has a profile`);
    if (!f.includes("missing") && !p.profile) errs.push(`${p.name}: no profile but not flagged missing`);
    if (p.profile && p.profile.match !== "id" && !f.includes("check_match")) errs.push(`${p.name}: name-only match not flagged check_match`);
    if (p.profile) {
      const want = stanceFlag(p.stances.sourced);
      if (want && !f.includes(want)) errs.push(`${p.name}: ${p.stances.sourced} sourced stances but not flagged ${want}`);
      if (!want && (f.includes("thin") || f.includes("no_stances"))) errs.push(`${p.name}: flagged thin with ${p.stances.sourced} sourced stances`);
    }
  }
  const q = r.queue || {};
  for (const c of q.crawl || []) if (!r.people.some((p) => p.profile && p.profile.pid === c.pid)) errs.push(`queue.crawl ${c.pid} is not a person in the report`);
  for (const m of q.missingProfiles || []) if (r.people.some((p) => p.qid === m.qid && p.profile)) errs.push(`queue.missingProfiles lists a profiled person ${m.name}`);
  return errs;
}

/** The pids for groups.T: thin / no-stance people matched by id, plannable on the crawler roster, most-mentioned first, capped. */
export function trendingGroup(report, rosterIds, cap = MAX_TRENDING_QUEUE) {
  return (report.queue.crawl || []).filter((c) => c.plannable && rosterIds.has(c.pid)).slice(0, cap).map((c) => ({
    pid: c.pid, name: c.name, office: c.office, why: c.flag === "no_stances" ? "trending_no_stances" : "trending_thin", bestDailyRank: c.bestDailyRank, mentions: c.mentions,
  }));
}

export function reportMarkdown(r) {
  const L = [`# Trending-story coverage (${r.window.start} to ${r.window.end})`, ""];
  L.push(`${r.counts.stories} sourced news lines and each day's most-viewed Wikipedia articles name ${r.counts.people} living US politicians. ${r.counts.covered} have a profile with sourced stances. Gaps: ${r.counts.missing} missing, ${r.counts.noStances} with no sourced stances, ${r.counts.thin} thin, ${r.counts.stale} possibly stale, ${r.counts.checkMatch} matched by name only (check).`, "");
  const row = (p) => `| ${p.name} | ${p.trending ? `#${p.trending.bestRank} (${p.trending.peakDay})` : "-"} | ${p.mentions} | ${p.profile ? `${p.profile.pid} (${p.profile.office})` : "no profile"} | ${p.profile ? p.stances.sourced : "-"} | ${p.flags.join(", ")}${p.staleNote ? ` — ${p.staleNote}` : ""} |`;
  L.push("| Person | Best daily rank | Story lines | Profile | Sourced stances | Flags |", "|---|---|---:|---|---:|---|");
  r.people.filter((p) => p.flags.length).forEach((p) => L.push(row(p)));
  const cov = r.people.filter((p) => !p.flags.length);
  if (cov.length) L.push("", `Covered (profile with ${SEVERAL_STANCES}+ sourced stances): ${cov.map((p) => `${p.name} (${p.stances.sourced})`).join(", ")}.`);
  const miss = r.people.filter((p) => p.flags.includes("missing"));
  if (miss.length) L.push("", "Missing, who they are (Wikidata): " + miss.map((p) => `${p.name} — ${p.description || "no description"}`).join("; ") + ". A person here may not hold office; check before adding a profile.");
  L.push("", "Report only. Profiles are added by hand in their own PR; stale offices are checked against an official source first.");
  return L.join("\n") + "\n";
}

// ── network + main ───────────────────────────────────────────────────────────
export function loadIssueMap() {
  const vm = createRequire(import.meta.url)("node:vm");
  const w = {}; w.window = w; vm.createContext(w);
  vm.runInContext(readFileSync(join(ROOT, "issue-map.js"), "utf8"), w, { filename: "issue-map.js" });
  return w.ISSUE_MAP || {};
}

async function fetchPortal(d) {
  const j = await getJson(`${WIKI_API}?action=parse&format=json&prop=wikitext&page=${encodeURIComponent(portalTitle(d))}`).catch(() => null);
  return j && j.parse && j.parse.wikitext ? j.parse.wikitext["*"] : null;
}

async function positionLabels(qids) {
  const out = {};
  for (let i = 0; i < qids.length; i += 50) {
    const j = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=en&ids=${qids.slice(i, i + 50).join("|")}`);
    for (const [q, e] of Object.entries(j.entities || {})) out[q] = (e.labels && e.labels.en && e.labels.en.value) || "";
    await sleep(200);
  }
  return out;
}

export async function run({ days = DEFAULT_DAYS, now = new Date() } = {}) {
  const dayList = Array.from({ length: days }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i)));
  const items = [];
  for (const d of dayList) { const wt = await fetchPortal(d); if (wt) items.push(...parsePortal(wt, isoDay(d))); await sleep(200); }

  // the public's day-by-day top articles (newest complete days)
  const topDays = Math.min(days, TOP_DAYS);
  const tops = [];
  for (let i = 0; i < topDays; i++) {
    const d = dayList[i];
    const j = await getJson(topUrl(d)).catch(() => null);
    if (j && !j.__404) tops.push({ date: isoDay(d), rows: parseTop(j) });
    await sleep(200);
  }

  // every linked / trending article → Wikidata → keep living US politicians
  const titles = [...new Set([...items.flatMap((s) => s.links), ...tops.flatMap((t) => t.rows.map((r) => r.title))])];
  const tq = await titleQids(titles);
  const qids = [...new Set(Object.values(tq).filter(Boolean).map((x) => x.qid))];
  const ents = await entities(qids);
  const polByTitle = {};
  for (const t of titles) { const x = tq[t]; if (x && isLivingUsPolitician(ents[x.qid])) polByTitle[t] = x; }
  const storiesRaw = items.filter((s) => s.links.some((t) => polByTitle[t]));
  const stories = storiesRaw.map((s, i) => ({
    id: i + 1, date: s.date, section: s.section, topic: s.context, text: s.text, sources: s.sources,
    people: [...new Set(s.links.filter((t) => polByTitle[t]).map((t) => polByTitle[t].title))],
  }));

  // roster + identities (same join as the ranking)
  const cmp = await loadRoster();
  const fecIds = readJson("db/person-fec-ids.json");
  const mm = readJson("db/vr-member-map.json").map || {}; const memberMap = {}; for (const [b, slug] of Object.entries(mm)) memberMap[slug] = b;
  const titlesFile = existsSync(join(ROOT, "db/most-talked-about-titles.json")) ? readJson("db/most-talked-about-titles.json") : { titles: {} };
  const bio = {}; for (const [pid, rec] of Object.entries(cmp)) { const b = bioguideOf(pid, rec, fecIds, memberMap); if (b) bio[pid] = b; }
  const bt = await bioguideTitles([...new Set(Object.values(bio))]);
  const qidToPid = {};
  for (const [pid, b] of Object.entries(bio)) if (bt[b]) qidToPid[bt[b].qid] = qidToPid[bt[b].qid] || pid;
  for (const [pid, t] of Object.entries(titlesFile.titles || {})) if (cmp[pid] && !qidToPid[t.qid]) qidToPid[t.qid] = pid;
  const byName = {}; for (const [pid, rec] of Object.entries(cmp)) (byName[nameKey(rec.name)] = byName[nameKey(rec.name)] || []).push(pid);

  // stances (committed data only), crawler roster
  const { default: vm } = await import("node:vm");
  const G = await import("./gen-hero-showcase.mjs");
  const win = G.makeSandbox(); const ctx = vm.createContext(win);
  for (const f of ["cmp-data.js", "profile-evidence.js", "politician-stances.js"]) vm.runInContext(readFileSync(join(ROOT, f), "utf8"), ctx, { filename: f });
  const issueMap = loadIssueMap();
  const log = console.log; console.log = () => {};
  const core = await import("../netlify/lib/raw-ingest-core.mjs");
  console.log = log;
  const plannable = new Set(core.ROSTER.filter((r) => (r.sources || []).length || r.official).map((r) => r.politician_id));

  // people
  const byQid = {};
  storiesRaw.forEach((s, i) => { for (const t of s.links) { const x = polByTitle[t]; if (!x) continue; const p = (byQid[x.qid] = byQid[x.qid] || { title: x.title, qid: x.qid, days: new Set(), ids: new Set(), mentions: 0 }); p.mentions++; p.days.add(s.date); p.ids.add(i + 1); } });
  for (const t of tops) for (const r of t.rows) {
    const x = tq[r.title]; if (!x || !polByTitle[r.title]) continue;
    const p = (byQid[x.qid] = byQid[x.qid] || { title: x.title, qid: x.qid, days: new Set(), ids: new Set(), mentions: 0 });
    p.top = p.top || { bestRank: r.rank, peakViews: r.views, peakDay: t.date, days: 0 };
    p.top.days++;
    if (r.rank < p.top.bestRank) { p.top.bestRank = r.rank; }
    if (r.views > p.top.peakViews) { p.top.peakViews = r.views; p.top.peakDay = t.date; }
  }
  const w = windows(now);
  const posQ = new Set();
  const list = Object.values(byQid);
  for (const p of list) for (const c of currentPositions(ents[p.qid], now)) posQ.add(c.qid);
  const labels = await positionLabels([...posQ]);
  const views = await pool(list, 2, async (p) => { const v = await fetchViews(p.title, w); await sleep(120); return v; });
  const people = list.map((p, i) => {
    const ent = ents[p.qid];
    let pid = qidToPid[p.qid] || null, match = pid ? "id" : null, note = "";
    if (!pid) {
      const hits = byName[nameKey(p.title)] || [];
      if (hits.length === 1) { pid = hits[0]; match = "name"; note = "same name only; check it is the same person"; }
      else if (hits.length > 1) { pid = hits[0]; match = "ambiguous"; note = `${hits.length} profiles share this name (${hits.join(", ")}); check which is them`; }
    }
    const rec = pid ? cmp[pid] : null;
    const st = pid ? stanceCounts(win.ISSUE_STANCE_DATA[pid]) : { cards: 0, sourced: 0 };
    const flags = [];
    let sNote = "";
    if (!rec) flags.push("missing");
    else {
      const sf = stanceFlag(st.sourced); if (sf) flags.push(sf);
      if (match !== "id") flags.push("check_match"); // same name only: never counted as covered, never queued
    }
    if (rec && match === "id") {
      sNote = staleNote(rec.office, currentPositions(ent, now), labels); if (sNote) flags.push("stale");
    }
    const tg = pid && match === "id" ? topicGaps([...p.ids].map((i) => storiesRaw[i - 1].text).join(" "), win.ISSUE_STANCE_DATA[pid], issueMap) : null;
    return {
      name: rec ? rec.name : p.title, title: p.title, qid: p.qid,
      description: (ent.descriptions && ent.descriptions.en && ent.descriptions.en.value) || "",
      mentions: p.mentions, days: [...p.days].sort(), storyIds: [...p.ids], trending: p.top || null, views30: (views[i] && views[i].views30) || 0,
      profile: rec ? { pid, office: rec.office, state: rec.state, match, ...(note ? { note } : {}) } : null,
      stances: st, ...(tg && tg.about.length ? { storyTopics: tg } : {}), plannable: pid ? plannable.has(pid) : false, flags, ...(sNote ? { staleNote: sNote } : {}),
    };
  });
  const report = buildReport({
    stories, people, generated: isoDay(now),
    window: { days, start: isoDay(dayList[dayList.length - 1]), end: isoDay(dayList[0]), topArticleDays: tops.map((t) => t.date) },
    sourceNote: { name: "Wikipedia Current events portal", api: `${WIKI_API}?action=parse&page=Portal:Current_events/<date>`, identity: "Wikidata (human, living, US, politician); Bioguide id / reviewed titles for profile match", attention: "English Wikipedia pageviews, trailing 30 days (the ranking's own measure)" },
  });
  return report;
}

async function main() {
  const argv = process.argv.slice(2), args = new Set(argv);
  if (args.has("--check") || args.has("--md")) {
    const r = JSON.parse(readFileSync(join(ROOT, OUT_PATH), "utf8"));
    const errs = validateReport(r);
    if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
    if (args.has("--md")) { process.stdout.write(reportMarkdown(r)); return; }
    console.log(`✓ ${OUT_PATH} valid — ${r.counts.stories} stories, ${r.counts.people} people, ${r.counts.withGaps} with gaps`);
    return;
  }
  if (args.has("--person")) {
    const pid = argv[argv.indexOf("--person") + 1], text = argv[argv.indexOf("--text") + 1] || "";
    const vm = await import("node:vm"), G = await import("./gen-hero-showcase.mjs");
    const win = G.makeSandbox(); const ctx = vm.createContext(win);
    for (const f of ["cmp-data.js", "profile-evidence.js", "politician-stances.js"]) vm.runInContext(readFileSync(join(ROOT, f), "utf8"), ctx, { filename: f });
    const rec = win.CMP_DATA[pid]; if (!rec) { console.error(`no profile ${pid}`); process.exit(1); }
    const cards = win.ISSUE_STANCE_DATA[pid] || [];
    console.log(JSON.stringify({ pid, name: rec.name, office: rec.office, stances: stanceCounts(cards), topics: topicGaps(text, cards, loadIssueMap()), cards: cards.map((c) => ({ topic: c.topic, issueKey: c.issueKey, source: c.source && c.source.url })) }, null, 1));
    return;
  }
  const di = argv.indexOf("--days");
  const days = Math.min(MAX_DAYS, Math.max(1, Number(di >= 0 ? argv[di + 1] : DEFAULT_DAYS) || DEFAULT_DAYS));
  const report = await run({ days });
  const errs = validateReport(report);
  if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
  process.stdout.write(reportMarkdown(report));
  if (args.has("--dry")) return;
  writeFileSync(join(ROOT, OUT_PATH), JSON.stringify(report, null, 1) + "\n");
  console.log(`✓ wrote ${OUT_PATH}`);
  if (args.has("--queue")) {
    const core = await import("../netlify/lib/raw-ingest-core.mjs");
    const doc = JSON.parse(readFileSync(join(ROOT, PRIORITY_PATH), "utf8"));
    const group = trendingGroup(report, new Set(core.ROSTER.map((r) => r.politician_id)));
    doc.groups.T = { label: "Trending: thin or no stances, named in this week's sourced news (scripts/gen-trending-coverage.mjs). Read first by the focus lane; refreshed with the report.", people: group };
    doc.counts.T = group.length;
    writeFileSync(join(ROOT, PRIORITY_PATH), JSON.stringify(doc, null, 1) + "\n");
    console.log(`✓ groups.T in ${PRIORITY_PATH}: ${group.length} people`);
  }
}

if (process.argv[1] && process.argv[1].endsWith("gen-trending-coverage.mjs")) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
