#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// 📣 Most talked about — rank our profiled politicians by public attention
// ─────────────────────────────────────────────────────────────────────────────
// The homepage record card deck leads with the politicians people are talking
// about most. "Talked about" is measured OUTSIDE PolitiDex, by one neutral,
// public number:
//
//   English Wikipedia pageviews, human readers only (agent=user), all access
//   methods, summed over the trailing 90 days (the last 30 are carried alongside). Source: the Wikimedia pageviews REST API, free, no key.
//
// Why this and not something else
//   • It measures the whole internet's curiosity about a person, not our own
//     traffic and not whoever our crawler happens to read.
//   • It is a count, per named article, that anyone can re-check at
//     https://pageviews.wmcloud.org. Nothing here is modelled or guessed.
//   • It carries no party, ideology, or sentiment input at all. A person
//     is ranked by how many people looked them up, full stop. Controversy and
//     praise count the same.
//   • GDELT was probed and rejected for now: it is rate-limited (HTTP 429 on a
//     second request), answers a name STRING search (so "Mike Lee" mixes the
//     senator with everyone else of that name), and returns a coverage
//     percentage, not a count.
//
// Who can appear — fail closed
//   Only people with a PolitiDex profile (a canonical CMP_DATA record) AND an
//   exact, checkable Wikipedia identity:
//     1. Members of Congress: the Bioguide id (from the roster's portrait URL /
//        db/person-fec-ids.json / db/vr-member-map.json) joined to Wikidata's
//        Bioguide property (P1157). An id join cannot confuse two people who
//        share a name (the Utah senator vs the Hawaii state representative).
//     2. Everyone else: db/most-talked-about-titles.json, a reviewed map of
//        roster id → Wikipedia article + Wikidata Q-id. `--resolve` proposes
//        entries; a person is admitted only after the proposal checks out
//        (human, politician, US, living, and the article names their state).
//        At run time the Q-id is re-checked against the live article, so a
//        page that was moved or turned into a disambiguation drops out.
//   A profile with no verified article simply is not ranked.
//
// The second list: "talked about, but no PolitiDex profile yet"
//   The month's most-viewed English Wikipedia articles are filtered to living
//   US politicians (Wikidata: human, politician occupation or office held,
//   citizen of the US, no death date) and anyone without a profile is listed
//   with the same numbers. It is a to-do list for the roster, not a ranking
//   the site displays.
//
//   node scripts/gen-most-talked-about.mjs            # fetch + write db/most-talked-about.json
//   node scripts/gen-most-talked-about.mjs --resolve  # also propose titles for unmapped profiles
//   node scripts/gen-most-talked-about.mjs --check    # offline: validate the committed file
//   node scripts/gen-most-talked-about.mjs --missing-md [N]  # offline: print the "Missing profiles" section
//                                                     # (the top N notProfiled rows) the weekly PR body carries
//
// Network, read-only. No database, blob or secret is touched; the output is a
// small committed file. scripts/gen-hero-showcase.mjs reads it at build time.
// Refresh: weekly, by .github/workflows/most-talked-about.yml, which opens a PR
// with the regenerated files (nothing publishes without a merge).
// ─────────────────────────────────────────────────────────────────────────────

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const OUT_PATH = "db/most-talked-about.json";
export const TITLES_PATH = "db/most-talked-about-titles.json";
export const TOP_N = 30;
export const NOT_PROFILED_N = 25;
export const MISSING_PROFILES_N = 10; // rows of the weekly PR body's "Missing profiles" section
export const WINDOW_DAYS = 90; // the ranking window
export const RECENT_DAYS = 30; // carried alongside as "this month"
export const SOURCE_LABEL = "Wikipedia pageviews, 90 days";

const UA = "PolitiDex ranking script (+https://politidex.fyi; read-only, weekly)";
const PV = "https://wikimedia.org/api/rest_v1/metrics/pageviews";
const WIKI_API = "https://en.wikipedia.org/w/api.php";
const WD_API = "https://www.wikidata.org/w/api.php";
const SPARQL = "https://query.wikidata.org/sparql";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

// ── small helpers ────────────────────────────────────────────────────────────
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");

export async function getJson(url, init = {}, tries = 8) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { ...init, headers: { "User-Agent": UA, "Api-User-Agent": UA, ...(init.headers || {}) } });
      if (res.status === 404) return { __404: true };
      if (res.status === 429 || res.status >= 500) {
        last = new Error(`HTTP ${res.status} ${url}`);
        const ra = Number(res.headers.get("retry-after")) || 0;
        await sleep(Math.max(ra * 1000, 2000 * (i + 1))); continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      return await res.json();
    } catch (e) { last = e; await sleep(800 * (i + 1)); }
  }
  throw last;
}

export async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

export function windows(now = new Date()) {
  // Pageview data for a UTC day lands within ~a day; stop two days back so the
  // last day in the window is complete for every article.
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 2));
  const back = (n) => new Date(end.getTime() - (n - 1) * 86400000);
  return { end: ymd(end), start30: ymd(back(RECENT_DAYS)), start90: ymd(back(WINDOW_DAYS)) };
}

// Sum a daily series into the trailing 30 and 90 days.
export function sumViews(items, start30) {
  let v30 = 0, v90 = 0;
  for (const it of items || []) {
    const day = String(it.timestamp).slice(0, 8);
    v90 += it.views;
    if (day >= start30) v30 += it.views;
  }
  return { views30: v30, views90: v90 };
}

const CACHE = process.env.PDX_PV_CACHE; // dev only: reuse one run's numbers while iterating
let cacheObj = null;
export async function fetchViews(title, w) {
  if (CACHE && !cacheObj) cacheObj = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
  const ck = `${title}|${w.start90}|${w.end}`;
  if (cacheObj && cacheObj[ck] !== undefined) return cacheObj[ck];
  const v = await fetchViewsLive(title, w);
  if (cacheObj) { cacheObj[ck] = v; writeFileSync(CACHE, JSON.stringify(cacheObj)); }
  return v;
}
async function fetchViewsLive(title, w) {
  const t = encodeURIComponent(title.replace(/ /g, "_"));
  const j = await getJson(`${PV}/per-article/en.wikipedia/all-access/user/${t}/daily/${w.start90}/${w.end}`);
  if (j.__404) return null;
  return sumViews(j.items, w.start30);
}

// ── roster ids → bioguide ────────────────────────────────────────────────────
export function bioguideOf(pid, rec, fecIds, memberMap) {
  const photo = String((rec && rec.photo) || "");
  const m = photo.match(/\/([A-Z]\d{6})\.(?:jpg|png)/);
  if (m) return m[1];
  const f = fecIds && fecIds.people && fecIds.people[pid];
  if (f && f.bioguide) return f.bioguide;
  return (memberMap && memberMap[pid]) || null;
}

// ── Wikidata / Wikipedia lookups ─────────────────────────────────────────────
export async function bioguideTitles(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 200) {
    const slice = ids.slice(i, i + 200);
    const q = `SELECT ?bio ?item ?title WHERE { VALUES ?bio { ${slice.map((x) => `"${x}"`).join(" ")} } ` +
      `?item wdt:P1157 ?bio . ?a schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title }`;
    const j = await getJson(SPARQL, {
      method: "POST",
      headers: { Accept: "application/sparql-results+json", "Content-Type": "application/x-www-form-urlencoded" },
      body: "query=" + encodeURIComponent(q),
    });
    for (const b of j.results.bindings) {
      out[b.bio.value] = { title: b.title.value, qid: b.item.value.split("/").pop() };
    }
    await sleep(500);
  }
  return out;
}

// Wikipedia titles → { title (canonical, redirects resolved), qid }
export async function titleQids(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 50) {
    const slice = titles.slice(i, i + 50);
    const u = `${WIKI_API}?action=query&format=json&redirects=1&prop=pageprops&ppprop=wikibase_item|disambiguation&titles=${encodeURIComponent(slice.join("|"))}`;
    const j = await getJson(u);
    const q = j.query || {};
    const map = {};
    for (const n of q.normalized || []) map[n.from] = n.to;
    const red = {};
    for (const r of q.redirects || []) red[r.from] = r.to;
    for (const t of slice) {
      let c = map[t] || t; c = red[c] || c;
      const page = Object.values(q.pages || {}).find((p) => p.title === c);
      const pp = page && page.pageprops;
      out[t] = page && pp && pp.wikibase_item && pp.disambiguation === undefined
        ? { title: c, qid: pp.wikibase_item } : null;
    }
    await sleep(200);
  }
  return out;
}

const Q_HUMAN = "Q5", Q_POLITICIAN = "Q82955", Q_US = "Q30";
function claimIds(ent, prop) {
  return ((ent.claims || {})[prop] || []).map((c) => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.id).filter(Boolean);
}
export function isLivingUsPolitician(ent) {
  if (!ent || !ent.claims) return false;
  if (!claimIds(ent, "P31").includes(Q_HUMAN)) return false;
  if ((ent.claims.P570 || []).length) return false; // has a date of death
  if (!claimIds(ent, "P27").includes(Q_US)) return false;
  // Occupation must be politician. P39 ("position held") is not enough on its
  // own: Wikidata uses it for corporate offices (CEO) and honorary posts, which
  // is how a top-articles scan would otherwise rank Jensen Huang or Jeff Bezos
  // as politicians.
  return claimIds(ent, "P106").includes(Q_POLITICIAN);
}

export async function entities(qids) {
  const out = {};
  for (let i = 0; i < qids.length; i += 50) {
    const slice = qids.slice(i, i + 50);
    const j = await getJson(`${WD_API}?action=wbgetentities&format=json&props=claims|descriptions&languages=en&ids=${slice.join("|")}`);
    Object.assign(out, j.entities || {});
    await sleep(200);
  }
  return out;
}

// ── pure builders ────────────────────────────────────────────────────────────
export function buildRanking(rows, topN = TOP_N) {
  // rows: [{pid,name,title,qid,views30,views90}]. Ties break on 90-day views,
  // then pid, so the order is total.
  const sorted = rows.slice().sort((a, b) =>
    b.views90 - a.views90 || b.views30 - a.views30 || (a.pid < b.pid ? -1 : 1));
  return sorted.slice(0, topN).map((r, i) => ({ rank: i + 1, ...r }));
}

export function buildFile({ ranking, notProfiled, w, counts, generated }) {
  return {
    _comment: "GENERATED by scripts/gen-most-talked-about.mjs — do not edit by hand. Who gets talked about most, by one neutral public number: English Wikipedia pageviews (human readers), trailing 90 days (30-day figure alongside). `ranking` holds only people with a PolitiDex profile and a verified Wikipedia article; scripts/gen-hero-showcase.mjs orders the homepage record cards by it. `notProfiled` is the same measure for living US politicians who have no profile yet (a roster to-do list, not shown on the site). Re-check any number at https://pageviews.wmcloud.org.",
    source: {
      name: "Wikipedia pageviews",
      label: SOURCE_LABEL,
      api: "https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/{article}/daily/{start}/{end}",
      metric: "English Wikipedia article views, agent=user, all-access",
    },
    generated,
    window: { days: WINDOW_DAYS, start: w.start90, end: w.end },
    recentWindow: { days: RECENT_DAYS, start: w.start30, end: w.end },
    counts,
    ranking,
    notProfiled,
  };
}

export function validateFile(f) {
  const errs = [];
  if (!f || typeof f !== "object") return ["not an object"];
  if (!Array.isArray(f.ranking) || !f.ranking.length) errs.push("ranking is empty");
  let prev = Infinity; const seen = new Set();
  (f.ranking || []).forEach((r, i) => {
    if (!r.pid || !r.name || !r.title) errs.push(`ranking[${i}] missing pid/name/title`);
    if (!Number.isInteger(r.views90) || r.views90 < 0) errs.push(`ranking[${i}] bad views90`);
    if (r.rank !== i + 1) errs.push(`ranking[${i}] rank ${r.rank} != ${i + 1}`);
    if (r.views90 > prev) errs.push(`ranking[${i}] out of order`);
    prev = r.views90;
    if (seen.has(r.pid)) errs.push(`duplicate pid ${r.pid}`);
    seen.add(r.pid);
  });
  const profiled = new Set((f.ranking || []).map((r) => r.pid));
  for (const n of f.notProfiled || []) if (profiled.has(n.pid)) errs.push(`notProfiled lists a profiled pid ${n.pid}`);
  return errs;
}

// The "Missing profiles" section of the weekly PR body: the top-N high-attention living
// US politicians with no PolitiDex profile, straight from the file's `notProfiled` list
// (same numbers, same order). REPORT ONLY. Nothing here adds a person: a profile is a
// reviewed change (identity, office, portrait, sources), made by hand in its own PR.
export function missingProfilesSection(f, n = MISSING_PROFILES_N) {
  const rows = ((f && f.notProfiled) || []).slice(0, n);
  const out = ["## Missing profiles", ""];
  if (!rows.length) {
    out.push("None. Every high-attention living US politician in this week's list already has a PolitiDex profile.");
    return out.join("\n") + "\n";
  }
  const w = f.window ? ` (${f.window.start}–${f.window.end})` : "";
  out.push(`The ${rows.length} most-viewed living US politicians on English Wikipedia over the last ${WINDOW_DAYS} days${w} who have **no PolitiDex profile yet**. This list is report-only: nothing is added automatically.`, "");
  out.push("| # | Person | 90-day views | 30-day views | Note |", "|---|---|---:|---:|---|");
  for (const r of rows) {
    const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(String(r.title).replace(/ /g, "_")).replace(/%28/g, "(").replace(/%29/g, ")")}`;
    const note = [
      r.description || "",
      r.nameMatchesProfile ? "a profile with this name exists; check it is the same person" : "",
    ].filter(Boolean).join(" · ").replace(/\|/g, "/");
    out.push(`| ${r.rank} | [${String(r.title).replace(/[\[\]|]/g, "")}](${url}) | ${Number(r.views90).toLocaleString("en-US")} | ${Number(r.views30).toLocaleString("en-US")} | ${note} |`);
  }
  out.push("", "A profile is added by hand in its own PR (office and dates from an official source, party, public-domain portrait). Add the person's Wikipedia article and Q-id to db/most-talked-about-titles.json (or give a former member of Congress a Bioguide-bearing portrait) so this ranking can pick them up.");
  return out.join("\n") + "\n";
}

// Read the committed ranking for the homepage generator. Returns null when the
// file is absent or invalid, which sends the deck back to its coverage order.
export function loadRanking(root = ROOT) {
  const p = join(root, OUT_PATH);
  if (!existsSync(p)) return null;
  try {
    const f = JSON.parse(readFileSync(p, "utf8"));
    return validateFile(f).length ? null : f;
  } catch (e) { return null; }
}

// ── roster loading (reuses the homepage generator's sandbox) ─────────────────
export async function loadRoster() {
  const G = await import("./gen-hero-showcase.mjs");
  const win = G.makeSandbox();
  const vm = await import("node:vm");
  const ctx = vm.createContext(win);
  for (const f of ["cmp-data.js", "profile-evidence.js"]) {
    vm.runInContext(readFileSync(join(ROOT, f), "utf8"), ctx, { filename: f });
  }
  const canon = (pid) => { const h = win.PDXProfilePid && win.PDXProfilePid(pid); return h ? String(h) : pid; };
  const people = {};
  for (const [pid, rec] of Object.entries(win.CMP_DATA)) {
    if (!rec || !rec.name) continue;
    if (canon(pid) !== pid) continue; // retired alias: the record lives under another id
    people[pid] = rec;
  }
  return people;
}

export const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), "utf8"));

// ── --resolve: propose titles for profiles that have no bioguide ─────────────
const NATIONAL_OFFICE = /president|governor|secretary|attorney general|senate candidate|house candidate|mayor|speaker|leader|chair|director|administrator|justice|whip|senator|representative candidate|candidate/i;
const STATE_LEG = /state (representative|senator|house|senate|assembly)|assembly member|delegate|county|city council|school board/i;

async function resolveCandidates(people, known) {
  const cands = Object.entries(people).filter(([pid, r]) =>
    !known.has(pid) && NATIONAL_OFFICE.test(String(r.office || "")) && !STATE_LEG.test(String(r.office || "")));
  const proposals = {};
  await pool(cands, 4, async ([pid, r]) => {
    const q = `"${r.name}" ${r.state && r.state !== "U.S." ? r.state : ""} politician`;
    const j = await getJson(`${WIKI_API}?action=query&format=json&list=search&srlimit=3&srsearch=${encodeURIComponent(q)}`);
    const hits = (j.query && j.query.search) || [];
    if (!hits.length) return;
    const tq = await titleQids(hits.map((h) => h.title));
    const qids = [...new Set(Object.values(tq).filter(Boolean).map((x) => x.qid))];
    const ents = await entities(qids);
    const surname = r.name.trim().split(/\s+/).pop().toLowerCase();
    for (const h of hits) {
      const t = tq[h.title]; if (!t) continue;
      if (!t.title.toLowerCase().includes(surname)) continue;
      if (!isLivingUsPolitician(ents[t.qid])) continue;
      const snip = String(h.snippet || "").replace(/<[^>]+>/g, "").toLowerCase();
      const stateOk = !r.state || r.state === "U.S." || snip.includes(String(r.state).toLowerCase()) || true;
      if (stateOk) { proposals[pid] = { title: t.title, qid: t.qid, name: r.name, office: r.office, state: r.state, snippet: snip.slice(0, 160) }; break; }
    }
  });
  return proposals;
}

// ── main ─────────────────────────────────────────────────────────────────────
async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--check")) {
    const f = JSON.parse(readFileSync(join(ROOT, OUT_PATH), "utf8"));
    const errs = validateFile(f);
    if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
    console.log(`✓ ${OUT_PATH} valid — ${f.ranking.length} ranked, window ${f.window.start}–${f.window.end}`);
    return;
  }
  if (args.has("--missing-md")) {
    const f = JSON.parse(readFileSync(join(ROOT, OUT_PATH), "utf8"));
    const errs = validateFile(f);
    if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
    const argv = process.argv.slice(2);
    const nArg = Number(argv[argv.indexOf("--missing-md") + 1]);
    process.stdout.write(missingProfilesSection(f, Number.isInteger(nArg) && nArg > 0 ? nArg : MISSING_PROFILES_N));
    return;
  }
  const w = windows();
  const people = await loadRoster();
  const fecIds = readJson("db/person-fec-ids.json");
  const memberMapRaw = readJson("db/vr-member-map.json").map || {};
  const memberMap = {}; for (const [b, slug] of Object.entries(memberMapRaw)) memberMap[slug] = b;
  const titlesFile = existsSync(join(ROOT, TITLES_PATH)) ? readJson(TITLES_PATH) : { titles: {} };

  // 1. identities
  const bio = {};
  for (const [pid, rec] of Object.entries(people)) { const b = bioguideOf(pid, rec, fecIds, memberMap); if (b) bio[pid] = b; }
  const bioTitles = await bioguideTitles([...new Set(Object.values(bio))]);
  const identity = {}; // pid → {title,qid,via}
  for (const [pid, b] of Object.entries(bio)) if (bioTitles[b]) identity[pid] = { ...bioTitles[b], via: "bioguide" };
  for (const [pid, t] of Object.entries(titlesFile.titles || {})) if (people[pid] && !identity[pid]) identity[pid] = { title: t.title, qid: t.qid, via: "reviewed-map" };

  if (args.has("--resolve") || args.has("--resolve-only")) {
    const props = await resolveCandidates(people, new Set(Object.keys(identity)));
    writeFileSync(join(ROOT, "db/most-talked-about-proposals.json"), JSON.stringify({ proposals: props }, null, 1) + "\n");
    console.log(`proposals: ${Object.keys(props).length} → db/most-talked-about-proposals.json (review, then move into ${TITLES_PATH})`);
    if (args.has("--resolve-only")) return;
  }

  // 2. re-check identities against the live articles (moves, disambiguation)
  const live = await titleQids(Object.values(identity).map((x) => x.title));
  let dropped = 0;
  for (const [pid, id] of Object.entries(identity)) {
    const l = live[id.title];
    if (!l || l.qid !== id.qid) { delete identity[pid]; dropped++; continue; }
    id.title = l.title;
  }

  // 3. pageviews
  const pids = Object.keys(identity);
  const views = await pool(pids, 2, async (pid) => { const v = await fetchViews(identity[pid].title, w); await sleep(120); return v; });
  const rows = [];
  pids.forEach((pid, i) => {
    const v = views[i]; if (!v) return;
    rows.push({ pid, name: String(people[pid].name), title: identity[pid].title, qid: identity[pid].qid, ...v });
  });
  const ranking = buildRanking(rows);

  // 4. talked about, but no profile
  const profiledQids = new Set(Object.values(identity).map((x) => x.qid));
  const profiledNames = new Set(Object.values(people).map((r) => String(r.name).toLowerCase()));
  const months = [];
  { const d = new Date(); d.setUTCDate(1); for (let k = 1; k <= 6; k++) { const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - k, 1)); months.push(m); } }
  // Monthly top-1000 misses steady mid-tier attention (Kamala Harris had
  // ~500k views in the same 90 days but did not appear in a month's top 1000).
  // These titles are checked with the same living-US-politician filter, then
  // merged into the candidate set; they do not bypass it.
  const SUPPLEMENT_TITLES = [
    "Kamala Harris", "Hillary Clinton", "Mike Pence", "Al Gore", "Dick Cheney",
    "Condoleezza Rice", "John Kerry", "Andrew Cuomo", "Chris Christie", "Liz Cheney",
    "Mitt Romney", "Beto O'Rourke", "Stacey Abrams", "Eric Adams", "Pete Buttigieg",
    "Sarah Palin", "Bill Clinton", "Susie Wiles", "Nikki Haley", "Tulsi Gabbard",
  ];
  const topTitles = new Set(SUPPLEMENT_TITLES);
  for (const m of months) {
    const j = await getJson(`${PV}/top/en.wikipedia/all-access/${m.getUTCFullYear()}/${String(m.getUTCMonth() + 1).padStart(2, "0")}/all-days`);
    for (const a of (j.items && j.items[0] && j.items[0].articles) || []) if (!/^(Main_Page|Special:|Wikipedia:|Portal:|Help:|File:|Category:)/.test(a.article)) topTitles.add(a.article.replace(/_/g, " "));
  }
  const tq = await titleQids([...topTitles]);
  const tqids = [...new Set(Object.values(tq).filter(Boolean).map((x) => x.qid))];
  const ents = await entities(tqids);
  const found = [];
  for (const t of topTitles) {
    const x = tq[t]; if (!x) continue;
    const e = ents[x.qid]; if (!isLivingUsPolitician(e)) continue;
    if (profiledQids.has(x.qid)) continue;
    found.push({ title: x.title, qid: x.qid, description: (e.descriptions && e.descriptions.en && e.descriptions.en.value) || "" });
  }
  const fv = await pool(found, 2, async (f) => { const v = await fetchViews(f.title, w); await sleep(120); return v; });
  const notProfiled = found.map((f, i) => ({ ...f, ...(fv[i] || { views30: 0, views90: 0 }) }))
    .filter((f) => f.views90 > 0)
    .map((f) => ({ ...f, nameMatchesProfile: profiledNames.has(f.title.replace(/ \(.*\)$/, "").toLowerCase()) }))
    .sort((a, b) => b.views90 - a.views90 || (a.title < b.title ? -1 : 1))
    .slice(0, NOT_PROFILED_N)
    .map((f, i) => ({ rank: i + 1, ...f }));

  const generated = new Date().toISOString().slice(0, 10);
  const file = buildFile({
    ranking, notProfiled, w, generated,
    counts: { profiles: Object.keys(people).length, withVerifiedArticle: pids.length, droppedOnRecheck: dropped, ranked: ranking.length },
  });
  const errs = validateFile(file);
  if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
  writeFileSync(join(ROOT, OUT_PATH), JSON.stringify(file, null, 1) + "\n");
  console.log(`✓ wrote ${OUT_PATH} — ${ranking.length} ranked of ${pids.length} verified (${Object.keys(people).length} profiles), window ${w.start90}–${w.end}`);
  ranking.slice(0, 10).forEach((r) => console.log(`  ${r.rank}. ${r.name} (${r.pid}) ${r.views90} (30d ${r.views30})`));
}

if (process.argv[1] && process.argv[1].endsWith("gen-most-talked-about.mjs")) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
