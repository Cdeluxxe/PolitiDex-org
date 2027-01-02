#!/usr/bin/env node
// gen-seo-answers.mjs — static, lightweight pages that answer direct searches:
// whether a senator, representative or governor votes as they speak, and
// head-to-head comparisons. Reads the shards written by gen-seo-crawl.mjs and
// the scores in db/compass-wva-scores.json. Nothing is scored here.
//
//   node scripts/gen-seo-answers.mjs
//   node scripts/gen-seo-answers.mjs --check
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const ORIGIN = "https://politidex.fyi";
const SENATORS = "/does-my-senator-vote-the-way-they-talk";
const REPS = "/does-my-representative-vote-the-way-they-talk";
const COMPARE = "/compare";
const MANIFEST = "db/seo-answer-pages.json";

const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));
const index = readJson("db/share-index.json");
const wva = readJson("db/compass-wva-scores.json");
const roster = readJson("db/federal-reps-by-district.json").members || [];
const popular = readJson("db/most-talked-about.json").ranking || [];
const people = { ...(index.people || {}), ...(index.judicialPeople || {}) };

const STATES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky",
  LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
  NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
  OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico",
  GU: "Guam", VI: "U.S. Virgin Islands", AS: "American Samoa", MP: "Northern Mariana Islands",
};
const stateCodes = Object.keys(STATES).sort((a, b) => STATES[a].localeCompare(STATES[b]));
const stateOf = (s) => STATES[s] ? s : Object.keys(STATES).find((k) => {
  const v = String(s || "");
  return v === STATES[k] || v.startsWith(STATES[k] + " ") || v.startsWith(k + " ") || v.startsWith(k + "-");
}) || "";

const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (v) => String(v || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const safeUrl = (u) => /^https?:\/\//i.test(String(u || "")) ? String(u) : "";
const link = (href, label) => '<a href="' + esc(href) + '">' + esc(label) + "</a>";

function ladder(pct) {
  if (pct >= 85) return "Backed up";
  if (pct >= 70) return "Mostly backs it up";
  if (pct >= 50) return "Mixed record";
  if (pct >= 30) return "Mostly contradicts";
  return "Says one thing, does another";
}
function scoreOf(id) {
  const p = wva.people && wva.people[id];
  if (!p || !p.lenses) return null;
  const def = p.def || "focused";
  const row = p.lenses[def];
  if (!Array.isArray(row) || typeof row[0] !== "number") return null;
  const labels = (wva.lensLabels && (p.gov ? wva.lensLabels.governor : p.exec ? wva.lensLabels.executive : wva.lensLabels.legislator)) || {};
  let lens = labels[def] || { focused: "Focused bills", all: "All Votes", bundled: "Bills Signed or Vetoed" }[def] || "";
  if (def === "all" && (p.exec || p.gov)) lens = "All Actions";
  const pct = Math.round(row[0]);
  return { pct, label: ladder(pct), lens, n: row[1] || 0 };
}
const shards = new Map();
function shard(id) {
  if (!shards.has(id)) {
    const f = join(ROOT, "db/seo-crawl/person", id + ".json");
    shards.set(id, /^[A-Za-z0-9_-]+$/.test(id) && existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {});
  }
  return shards.get(id);
}
const members = new Map(roster.map((m) => [m.id, m]));
function name(id) { return (people[id] && people[id].n) || (members.get(id) && members.get(id).name) || id; }
function role(id) {
  const m = members.get(id);
  if (m) {
    const office = m.role === "senator" ? "U.S. Senator" :
      (["DC", "PR", "GU", "VI", "AS", "MP"].includes(m.state) ? "U.S. House Delegate" :
        "U.S. Representative" + (m.district === 0 ? " (at large)" : m.district ? ", District " + m.district : ""));
    return [office, STATES[m.state] || m.state, m.party].filter(Boolean).join(" · ");
  }
  const p = people[id] || {};
  const party = { R: "Republican", D: "Democratic", I: "Independent" }[p.p] || "";
  return [p.o, STATES[stateOf(p.s)] || "", party].filter(Boolean).join(" · ");
}
const personLink = (id) => link("/p/" + encodeURIComponent(id), name(id));
function issueName(k) {
  const v = index.issues && index.issues[k];
  const s = typeof v === "string" ? v : String(k || "").replace(/_/g, " ");
  return s.replace(/^[^\p{L}\p{N}]+/u, "").trim() || k;
}
const byName = (a, b) => name(a).localeCompare(name(b), "en") || a.localeCompare(b, "en");

function scoreHtml(id) {
  const s = scoreOf(id);
  if (!s) return '<span class="muted">Not enough checked record to score yet</span>';
  return "<strong>" + s.pct + "%</strong> · " + esc(s.label) +
    '<span class="sub">' + esc(s.lens) + " · " + s.n + (s.n === 1 ? " topic checked" : " topics checked") + "</span>";
}
function answerSentence(id) {
  const s = scoreOf(id);
  if (!s) return name(id) + " does not yet have enough checked record for a Word vs Action score.";
  return name(id) + ": " + s.pct + "%, " + s.label + " (" + s.lens.toLowerCase() + ", " + s.n + (s.n === 1 ? " topic" : " topics") + ").";
}
function flips(id, k) {
  const f = wva.people?.[id]?.flips || [];
  return f.find((x) => Array.isArray(x) && x[0] === k) || null;
}
function stanceHtml(id, c) {
  if (!c) return '<span class="muted">No position shown here</span>';
  const body = c.vq === 1
    ? '<span class="quote" data-verbatim="1">“' + esc(c.q) + "”</span>"
    : '<span class="description">' + esc(c.q) + "</span>";
  const bits = [];
  if (c.d) bits.push('<time datetime="' + esc(c.d) + '">' + esc(c.d) + "</time>");
  const u = safeUrl(c.u);
  if (u) bits.push('<a href="' + esc(u) + '" rel="nofollow noopener">' + esc(c.s || "Source") + "</a>");
  else if (c.s) bits.push(esc(c.s));
  const f = flips(id, c.k);
  return body + (f ? '<p class="sub">Changed position: ' + esc(f[1]) + ". " + esc(f[2]) + ".</p>" : "") +
    (bits.length ? '<p class="sub">' + bits.join(" · ") + "</p>" : "");
}
function topic(id, k, h) {
  const label = issueName(k) || h;
  return index.issues && index.issues[k] ? link("/i/" + encodeURIComponent(k), label) : esc(h || label);
}
function topicScore(id, k) {
  const s = scoreOf(id), p = wva.people?.[id];
  const row = p && p.topics && p.topics[k];
  if (!s || !Array.isArray(row) || typeof row[0] !== "number") return '<span class="muted">Not scored</span>';
  const pct = Math.round(row[0]);
  return '<span class="topic-score">' + pct + "% · " + esc(ladder(pct)) + "</span>";
}
function billLabel(v) {
  const n = String(v.n || "").trim(), t = String(v.t || "").trim();
  if (!n) return t || "Vote";
  if (!t) return n;
  if (t.toLowerCase().startsWith(n.toLowerCase())) return t;
  return n + " · " + t;
}
function billHtml(v) {
  const label = billLabel(v);
  if (v.b && v.b.includes("|")) {
    const i = v.b.indexOf("|");
    return link("/b/" + encodeURIComponent(v.b.slice(0, i)) + "/" + encodeURIComponent(v.b.slice(i + 1)), label);
  }
  if (v.h && v.h.startsWith("/")) return link(v.h, label);
  return esc(label);
}
function pos(p) {
  const s = String(p || "").toLowerCase();
  return ({ yea: "Yea", yes: "Yea", aye: "Yea", nay: "Nay", no: "Nay", not_voting: "Not voting", signed: "Signed", vetoed: "Vetoed", present: "Present" })[s] || (s ? s[0].toUpperCase() + s.slice(1) : "Not shown");
}
function votesHtml(id, limit = 3) {
  const list = (shard(id).votes || []).slice(0, limit);
  if (!list.length) return '<p class="muted">No recent votes or actions on file here.</p>';
  return '<ul class="plain">' + list.map((v) => {
    const u = safeUrl(v.u);
    return "<li><strong>" + esc(pos(v.pos)) + "</strong> on " + billHtml(v) +
      '<span class="sub">' + esc(v.d || "") + (u ? ' · <a href="' + esc(u) + '" rel="nofollow noopener">Official record</a>' : "") + "</span></li>";
  }).join("") + "</ul>";
}

// ── Choose comparisons ──────────────────────────────────────────────────────
const senators = roster.filter((m) => m.role === "senator" && people[m.id]);
const house = roster.filter((m) => m.role === "representative" && people[m.id]);
const governors = Object.entries(people)
  .filter(([id, p]) => /^Governor$/i.test(String(p.o || "").trim()) && STATES[stateOf(p.s)])
  .map(([id]) => id);
const pairs = [];
const seenPairs = new Set();
const usedSlugs = new Set();
function addPair(a, b, group) {
  if (!a || !b || a === b || !people[a] || !people[b]) return;
  const key = [a, b].sort().join("|");
  if (seenPairs.has(key)) return;
  // A comparison needs scored records for both people and some sourced detail.
  if (!scoreOf(a) || !scoreOf(b)) return;
  if (!(shard(a).stances || []).length && !(shard(a).votes || []).length) return;
  if (!(shard(b).stances || []).length && !(shard(b).votes || []).length) return;
  seenPairs.add(key);
  let s = slug(name(a)) + "-vs-" + slug(name(b));
  if (usedSlugs.has(s)) s += "-" + slug(a) + "-" + slug(b);
  usedSlugs.add(s);
  pairs.push({ a, b, group, slug: s, path: COMPARE + "/" + s });
}
for (const st of stateCodes) {
  const ss = senators.filter((m) => m.state === st).map((m) => m.id).sort(byName);
  if (ss.length === 2) addPair(ss[0], ss[1], "U.S. senators from the same state");
}
const popIds = popular.map((p) => p.pid).filter((id) => people[id] && scoreOf(id));
const partyOf = (id) => {
  const m = members.get(id);
  const p = String((m && m.party) || people[id]?.p || "");
  if (/^R|Republican/i.test(p)) return "R";
  if (/^D|Democrat/i.test(p)) return "D";
  return "I";
};
for (const id of popIds) {
  const mine = partyOf(id);
  const sameRole = (x) => (members.get(id)?.role && members.get(x)?.role === members.get(id)?.role) ? 0 : 1;
  const candidates = popIds.filter((x) => x !== id && partyOf(x) !== mine);
  candidates.sort((x, y) => sameRole(x) - sameRole(y));
  let added = 0;
  for (const other of candidates) {
    const before = pairs.length;
    addPair(id, other, "Most-viewed politicians");
    if (pairs.length > before || seenPairs.has([id, other].sort().join("|"))) added++;
    if (added >= 1) break;
  }
}
// One House comparison per state: the first two representatives with scores,
// preferring representatives from different parties.
for (const st of stateCodes) {
  const hs = house.filter((m) => m.state === st && scoreOf(m.id)).map((m) => m.id);
  if (hs.length < 2) continue;
  hs.sort((a, b) => {
    const ra = popular.findIndex((p) => p.pid === a), rb = popular.findIndex((p) => p.pid === b);
    return (ra < 0 ? 999 : ra) - (rb < 0 ? 999 : rb) || name(a).localeCompare(name(b), "en");
  });
  const a = hs[0];
  const b = hs.find((x) => x !== a && partyOf(x) !== partyOf(a)) || hs[1];
  addPair(a, b, "U.S. House representatives from the same state");
}
for (const [a, b] of [["cox", "gavin_newsom"]]) addPair(a, b, "Governors");

const pairsOf = (id) => pairs.filter((p) => p.a === id || p.b === id);
const pairName = (p) => name(p.a) + " vs " + name(p.b);

const CSS = 'body{margin:0;background:#0a0f1e;color:#eef4ff;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.5}' +
'main{max-width:1080px;margin:0 auto;padding:28px 18px 64px}*{box-sizing:border-box}a{color:#f5c842;overflow-wrap:anywhere}h1{font-size:2rem;line-height:1.2;margin:0 0 12px}h2{font-size:1.35rem;margin:32px 0 10px}h3{font-size:1.1rem;margin:18px 0 8px}p{color:#c9d8f2;max-width:75ch}nav{margin:0 0 20px;font-size:.95rem}.states{display:flex;flex-wrap:wrap;gap:4px 12px}.table{overflow-x:auto;border:1px solid #263451;border-radius:10px}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:10px 12px;border-bottom:1px solid #263451}th{background:#111b30;font-weight:600}tr:last-child td{border-bottom:0}.sub{display:block;color:#9fb4d4;font-size:.85rem;margin:4px 0 0}.muted{color:#9fb4d4}.answer{font-size:1.08rem;color:#eef4ff;background:#111b30;padding:14px 16px;border-left:4px solid #f5c842;border-radius:6px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.card{background:#10182b;border:1px solid #263451;border-radius:10px;padding:14px 16px;min-width:0}.card h3{margin-top:0}.plain{padding-left:20px;margin:8px 0}.plain li{margin:0 0 10px}.cards{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px 18px}.cards li,.plain li{overflow-wrap:anywhere}details{margin:8px 0}summary{cursor:pointer;color:#f5c842;padding:4px 0}footer{margin-top:40px;border-top:1px solid #263451;padding-top:16px}.topic-score{font-weight:600}@media(max-width:640px){main{padding:20px 14px 48px}h1{font-size:1.65rem}.grid{grid-template-columns:1fr}th,td{padding:8px 7px;font-size:.92rem}}';

function page({ path, title, description, h1, crumbs = [], body, extraLd = [] }) {
  const url = ORIGIN + path;
  const trail = [{ name: "PolitiDex", item: ORIGIN + "/" }, ...crumbs.map((c) => ({ name: c.name, item: ORIGIN + c.path })), { name: h1, item: url }];
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", name: title, description, url, isPartOf: { "@type": "WebSite", name: "PolitiDex", url: ORIGIN + "/" } },
      { "@type": "BreadcrumbList", itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: t.item })) },
      ...extraLd,
    ],
  };
  return "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n" +
    "<title>" + esc(title) + "</title>\n<meta name=\"description\" content=\"" + esc(description) + "\">\n" +
    '<link rel="canonical" href="' + esc(url) + '">\n' +
    '<meta property="og:title" content="' + esc(title) + '">\n<meta property="og:description" content="' + esc(description) + '">\n' +
    '<meta property="og:url" content="' + esc(url) + '">\n<meta property="og:image" content="' + ORIGIN + '/assets/og-image.png">\n' +
    '<meta property="og:type" content="website">\n<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "<\/script>\n" +
    "<style>" + CSS + "</style>\n</head>\n<body>\n<main>\n<nav aria-label=\"Breadcrumb\">" + link("/", "PolitiDex") +
    crumbs.map((c) => " · " + link(c.path, c.name)).join("") +
    " · " + link("/reps", "Who represents me") + "</nav>\n<h1>" + esc(h1) + "</h1>\n" + body +
    "\n<footer><nav aria-label=\"Related pages\">" + [link(SENATORS, "Do senators vote as they speak?"), link(REPS, "Representatives and governors"), link(COMPARE, "Head-to-head comparisons"), link("/utah", "Utah politicians"), link("/about", "How PolitiDex works")].join(" · ") + "</nav></footer>\n</main>\n</body>\n</html>\n";
}

const method = '<section><h2>How to read these scores</h2><p>Word vs Action compares what a politician said with their official record. Each score uses the same default view as that person\'s profile: focused bills for legislators, and bills signed or vetoed for executives. 85–100% Backed up; 70–84% Mostly backs it up; 50–69% Mixed record; 30–49% Mostly contradicts; 0–29% Says one thing, does another. The score measures consistency, not whether a policy is good or bad. People whose records have not been checked are listed without a score.</p></section>';

const files = new Map();
const urls = [];
function add(path, file, html) { files.set(file, html); urls.push(path); }

function summary(ids) {
  const scored = ids.map(scoreOf).filter(Boolean);
  if (!scored.length) return "None of these records has enough checked information for a score yet.";
  const high = scored.filter((s) => s.pct >= 70).length;
  const mixed = scored.filter((s) => s.pct >= 50 && s.pct < 70).length;
  const low = scored.filter((s) => s.pct < 50).length;
  return "It depends on the politician. Of " + scored.length + " scored here, " + high +
    " mostly or fully back up their words (70% or higher), " + mixed + " have a mixed record (50–69%), and " + low +
    " mostly contradict their words (below 50%)." + (ids.length > scored.length ? " " + (ids.length - scored.length) + " do not have a score yet." : "");
}
function row(id, showRole = false) {
  return "<tr><td>" + personLink(id) + (showRole ? '<span class="sub">' + esc(role(id)) + "</span>" : '<span class="sub">' + esc(members.get(id)?.party || "") + "</span>") + "</td><td>" + scoreHtml(id) + "</td></tr>";
}

// Senators, grouped by state.
{
  const ids = senators.map((m) => m.id);
  let body = '<p class="answer">' + esc(summary(ids)) + "</p><p>Find your state to see each U.S. senator's Word vs Action score, or open a profile for their words, sources and votes. Not sure who your senators are? Use " + link("/reps", "Who represents me") + ".</p>";
  body += '<nav class="states" aria-label="States">' + stateCodes.filter((st) => senators.some((m) => m.state === st)).map((st) => link("#" + st.toLowerCase(), STATES[st])).join("") + "</nav>";
  for (const st of stateCodes) {
    const ss = senators.filter((m) => m.state === st).map((m) => m.id).sort(byName);
    if (!ss.length) continue;
    body += '<section id="' + st.toLowerCase() + '"><h2>' + esc(STATES[st]) + '</h2><div class="table"><table><thead><tr><th scope="col">Senator</th><th scope="col">Word vs Action</th></tr></thead><tbody>' + ss.map((id) => row(id)).join("") + "</tbody></table></div>";
    const evidence = ss.map((id) => (shard(id).stances || []).find((c) => c.vq === 1) && { id, c: shard(id).stances.find((c) => c.vq === 1) }).filter(Boolean);
    if (evidence.length) {
      body += "<details><summary>What " + esc(STATES[st]) + "'s senators said</summary>" + evidence.map(({ id, c }) =>
        "<div><strong>" + esc(name(id)) + "</strong> · " + topic(id, c.k, c.h) + "<br>" + stanceHtml(id, c) + "</div>").join("") + "</details>";
    }
    const p = ss.length === 2 && pairs.find((x) => [x.a, x.b].sort().join("|") === ss.slice().sort().join("|"));
    body += '<p class="sub">' + (p ? link(p.path, "Compare " + name(p.a) + " and " + name(p.b)) + " · " : "") +
      link(REPS + "#" + st.toLowerCase(), STATES[st] + " representatives and governor") + (st === "UT" ? " · " + link("/utah", "All Utah politicians") : "") + "</p></section>";
  }
  body += method;
  const h1 = "Does my senator vote the way they talk?";
  add(SENATORS, SENATORS.slice(1) + ".html", page({
    path: SENATORS, h1, title: "Does My Senator Vote the Way They Talk? All 50 States | PolitiDex",
    description: "See whether your U.S. senators vote the way they talk. Word vs Action scores for senators in every state, with links to their words and votes.",
    body,
  }));
}

// House and governors.
{
  const ids = [...house.map((m) => m.id), ...governors];
  let body = '<p class="answer">' + esc(summary(ids)) + '</p><p>Word vs Action scores for U.S. House members and state governors, by state. Looking for senators? See ' + link(SENATORS, "Does my senator vote the way they talk?") + "</p>";
  const states = stateCodes.filter((st) => house.some((m) => m.state === st) || governors.some((id) => stateOf(people[id].s) === st));
  body += '<nav class="states" aria-label="States">' + states.map((st) => link("#" + st.toLowerCase(), STATES[st])).join("") + "</nav>";
  for (const st of states) {
    const hs = house.filter((m) => m.state === st).sort((a, b) => (a.district || 0) - (b.district || 0) || byName(a.id, b.id)).map((m) => m.id);
    const gs = governors.filter((id) => stateOf(people[id].s) === st).sort(byName);
    body += '<section id="' + st.toLowerCase() + '"><h2>' + esc(STATES[st]) + '</h2><div class="table"><table><thead><tr><th scope="col">Official</th><th scope="col">Word vs Action</th></tr></thead><tbody>' + [...gs, ...hs].map((id) => row(id, true)).join("") + "</tbody></table></div>";
    const p = pairs.find((x) => x.group.startsWith("U.S. House") && hs.includes(x.a) && hs.includes(x.b));
    if (p) body += '<p class="sub">' + link(p.path, "Compare " + name(p.a) + " and " + name(p.b)) + "</p>";
    body += "</section>";
  }
  body += method;
  add(REPS, REPS.slice(1) + ".html", page({
    path: REPS, h1: "Does my representative vote the way they talk?",
    title: "Does My Representative Vote the Way They Talk? | PolitiDex",
    description: "Check whether your U.S. House representative and governor follow through on what they say. Word vs Action scores by state, linked to sourced records.",
    body,
  }));
}

// Comparison hub.
{
  const groups = [...new Set(pairs.map((p) => p.group))];
  let body = '<p class="answer">Compare two politicians side by side: their Word vs Action scores, their positions on the same issues, and their recent votes or actions.</p><p>To compare politicians with your own views, use ' + link("/align", "Alignment") + ".</p>";
  for (const g of groups) {
    body += "<section><h2>" + esc(g) + '</h2><ul class="cards">' + pairs.filter((p) => p.group === g).map((p) =>
      "<li>" + link(p.path, pairName(p)) + '<span class="sub">' + esc([p.a, p.b].map((id) => {
        const m = members.get(id);
        return m ? (STATES[m.state] || m.state) : (STATES[stateOf(people[id]?.s)] || "");
      }).filter((v, i, a) => v && a.indexOf(v) === i).join(" / ")) + "</span></li>").join("") + "</ul></section>";
  }
  body += method;
  add(COMPARE, "compare.html", page({
    path: COMPARE, h1: "Compare politicians head to head",
    title: "Compare Politicians Head to Head: Scores, Positions & Votes | PolitiDex",
    description: "Head-to-head comparisons of U.S. senators, representatives and other politicians, with Word vs Action scores, sourced positions and votes.",
    body,
  }));
}

const fecPeople = existsSync(join(ROOT, "db/person-fec-ids.json")) ? (readJson("db/person-fec-ids.json").people || {}) : {};
const congressPeople = new Map(
  (existsSync(join(ROOT, "db/vr-member-map.json")) ? (readJson("db/vr-member-map.json").members || []) : []).map((m) => [m.slug, m]),
);
function personEntity(id) {
  const url = ORIGIN + "/p/" + encodeURIComponent(id);
  const e = { "@type": "Person", "@id": url + "#person", name: name(id), url };
  const m = members.get(id), f = fecPeople[id] || {}, c = congressPeople.get(id) || {};
  const office = m ? (m.role === "senator" ? "U.S. Senator" : "U.S. Representative") : people[id]?.o;
  if (office) e.jobTitle = office;
  const party = m?.party || c.party || { R: "Republican", D: "Democratic", I: "Independent" }[people[id]?.p];
  if (party) e.affiliation = { "@type": "Organization", name: /Republican|Democratic|Independent/.test(party) && !/Party/.test(party) && party !== "Independent" ? party + " Party" : party };
  const bioguide = f.bioguide || c.bioguide;
  const same = [], ids = [];
  if (bioguide && /^[A-Z][0-9]{6}$/.test(bioguide)) {
    same.push("https://bioguide.congress.gov/search/bio/" + bioguide);
    ids.push({ "@type": "PropertyValue", propertyID: "Biographical Directory of the United States Congress", value: bioguide });
  }
  for (const fid of f.fec || []) {
    same.push("https://www.fec.gov/data/candidate/" + encodeURIComponent(fid) + "/");
    ids.push({ "@type": "PropertyValue", propertyID: "FEC candidate ID", value: fid });
  }
  if (same.length) { e.sameAs = same; e.identifier = ids; }
  return e;
}

for (const p of pairs) {
  const { a, b } = p;
  const sa = scoreOf(a), sb = scoreOf(b);
  const diff = Math.abs(sa.pct - sb.pct);
  let lead = answerSentence(a) + " " + answerSentence(b) + " ";
  if (sa.lens !== sb.lens) lead += "Their scores use different views of the record, so compare them with care.";
  else if (diff === 0) lead += "Both have the same Word vs Action score.";
  else lead += (sa.pct > sb.pct ? name(a) : name(b)) + " has the higher Word vs Action score, by " + diff + (diff === 1 ? " percentage point." : " percentage points.");

  let body = '<p class="answer">' + esc(lead) + "</p>";
  body += '<div class="table"><table><thead><tr><th scope="col"></th><th scope="col">' + personLink(a) + '</th><th scope="col">' + personLink(b) + "</th></tr></thead><tbody>" +
    '<tr><th scope="row">Office</th><td>' + esc(role(a)) + "</td><td>" + esc(role(b)) + "</td></tr>" +
    '<tr><th scope="row">Word vs Action</th><td>' + scoreHtml(a) + "</td><td>" + scoreHtml(b) + "</td></tr></tbody></table></div>";

  const ta = wva.people[a]?.topics || {}, tb = wva.people[b]?.topics || {};
  const common = Object.keys(ta).filter((k) => tb[k]);
  common.sort((x, y) => ((ta[y][1] || 0) + (tb[y][1] || 0)) - ((ta[x][1] || 0) + (tb[x][1] || 0)) || issueName(x).localeCompare(issueName(y), "en"));
  if (common.length) {
    body += '<h2>Word vs Action on the same topics</h2><div class="table"><table><thead><tr><th scope="col">Topic</th><th scope="col">' + esc(name(a)) + '</th><th scope="col">' + esc(name(b)) + "</th></tr></thead><tbody>" +
      common.map((k) => "<tr><td>" + topic(a, k) + "</td><td>" + topicScore(a, k) + "</td><td>" + topicScore(b, k) + "</td></tr>").join("") + "</tbody></table></div>";
  }

  body += '<h2>Stated positions</h2><div class="grid">' + [a, b].map((id) => {
    const cs = shard(id).stances || [];
    return '<section class="card"><h3>' + personLink(id) + "</h3>" +
      (cs.length ? '<ul class="plain">' + cs.map((c) => "<li><strong>" + topic(id, c.k, c.h) + "</strong><br>" + stanceHtml(id, c) + "</li>").join("") + "</ul>" : '<p class="muted">No stated positions on file here.</p>') + "</section>";
  }).join("") + "</div>";

  const va = shard(a).votes || [], vb = shard(b).votes || [];
  const shared = [];
  for (const x of va) {
    const y = vb.find((v) => (x.h && v.h === x.h) || (x.b && v.b === x.b && x.d === v.d && (x.q || "") === (v.q || "")));
    if (y) shared.push([x, y]);
  }
  if (shared.length) {
    body += '<h2>Votes on the same measure</h2><div class="table"><table><thead><tr><th scope="col">Measure</th><th scope="col">' + esc(name(a)) + '</th><th scope="col">' + esc(name(b)) + "</th></tr></thead><tbody>" +
      shared.map(([x, y]) => "<tr><td>" + billHtml(x) + '<span class="sub">' + esc(x.d) + "</span></td><td>" + esc(pos(x.pos)) + "</td><td>" + esc(pos(y.pos)) + "</td></tr>").join("") + "</tbody></table></div>";
  }
  body += '<h2>Recent key votes and actions</h2><div class="grid">' + [a, b].map((id) => '<section class="card"><h3>' + personLink(id) + "</h3>" + votesHtml(id, 6) + "</section>").join("") + "</div>";

  const more = [...new Set([...pairsOf(a), ...pairsOf(b)])].filter((x) => x !== p);
  if (more.length) body += '<h2>More comparisons</h2><ul class="cards">' + more.map((x) => "<li>" + link(x.path, pairName(x)) + "</li>").join("") + "</ul>";
  body += method;
  const h1 = pairName(p);
  add(p.path, "compare/" + p.slug + ".html", page({
    path: p.path, h1, crumbs: [{ name: "Comparisons", path: COMPARE }],
    title: h1 + ": Positions, Votes & Word vs Action | PolitiDex",
    description: "Compare " + name(a) + " and " + name(b) + ": Word vs Action scores of " + sa.pct + "% and " + sb.pct + "%, their stated positions, and recent votes.",
    body,
    extraLd: [a, b].map(personEntity),
  }));
}

const manifest = JSON.stringify({
  _generatedBy: "scripts/gen-seo-answers.mjs",
  urls,
}, null, 2) + "\n";
files.set(MANIFEST, manifest);

const existing = new Set([MANIFEST, SENATORS.slice(1) + ".html", REPS.slice(1) + ".html", "compare.html"].filter((f) => existsSync(join(ROOT, f))));
if (existsSync(join(ROOT, "compare"))) {
  for (const f of readdirSync(join(ROOT, "compare"))) if (f.endsWith(".html")) existing.add("compare/" + f);
}
const changed = [...files].filter(([f, body]) => !existsSync(join(ROOT, f)) || readFileSync(join(ROOT, f), "utf8") !== body);
const removed = [...existing].filter((f) => !files.has(f));
if (CHECK) {
  if (changed.length || removed.length) {
    console.error("SEO answer pages: WOULD CHANGE (" + changed.length + " changed, " + removed.length + " removed)");
    process.exit(1);
  }
  console.log("SEO answer pages: current (" + urls.length + ")");
} else {
  for (const [f, body] of changed) {
    mkdirSync(dirname(join(ROOT, f)), { recursive: true });
    writeFileSync(join(ROOT, f), body);
  }
  for (const f of removed) rmSync(join(ROOT, f));
  console.log("SEO answer pages: " + urls.length + " (" + changed.length + " written, " + removed.length + " removed)");
}
