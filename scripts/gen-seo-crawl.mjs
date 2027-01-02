#!/usr/bin/env node
// gen-seo-crawl.mjs — the crawlable summary Google reads in the initial HTML
// of /p/<pid> and /i/<key>, plus the Utah hub document.
//
// Writes:
//   db/seo-crawl/       per-person score, stance cards, recent votes/actions,
//                       related profiles; per-issue stance cards, bills, people
//   utah.html           /utah hub, linking the Utah delegation, state
//                       legislators, the governor and Utah judges
//
// Facts only, copied from committed snapshots. A date is printed only when the
// source label or a dated source carries one. Nothing is scored here: the Word
// vs Action percentage is the default-lens figure already in
// db/compass-wva-scores.json.
//
//   node scripts/gen-seo-crawl.mjs
//   node scripts/gen-seo-crawl.mjs --check

import { STANCE_FILES } from "./stance-bundle-files.mjs";
import { clip, clean, plainDescription, quotedContent, verbatimFrom, voteTitle } from "./seo-crawl-format.mjs";
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const OUT_DIR = join(ROOT, "db", "seo-crawl");
const HUB = join(ROOT, "utah.html");

const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));

function loadStances() {
  const sandbox = { window: {}, console: { log() {}, warn() {}, error() {} } };
  vm.createContext(sandbox);
  for (const f of STANCE_FILES) {
    vm.runInContext(readFileSync(join(ROOT, f), "utf8"), sandbox, { filename: f });
  }
  return sandbox.window.ISSUE_STANCE_DATA || {};
}

const MONTHS = {
  january: "01", february: "02", march: "03", april: "04", may: "05", june: "06",
  july: "07", august: "08", september: "09", october: "10", november: "11", december: "12",
  jan: "01", feb: "02", mar: "03", apr: "04", jun: "06", jul: "07", aug: "08",
  sep: "09", sept: "09", oct: "10", nov: "11", dec: "12",
};

function dateFromLabel(label) {
  const s = String(label || "");
  let m = s.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (m) return m[1] + "-" + m[2] + "-" + m[3];
  m = s.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2}),\s+(20\d{2})\b/i);
  if (m) return m[3] + "-" + MONTHS[m[1].toLowerCase()] + "-" + String(m[2]).padStart(2, "0");
  return "";
}

function isoDate(v) {
  const s = String(v || "");
  const m = s.match(/^(20\d{2}-\d{2}-\d{2})/);
  return m ? m[1] : dateFromLabel(s);
}

function cleanUrl(u) {
  const s = String(u || "").trim();
  if (!/^https?:\/\//i.test(s)) return "";
  return s;
}

function stanceCard(s, name = "") {
  const quote = clean(s.text || s.topic);
  if (!quote || !s.issueKey) return null;
  const sources = Array.isArray(s.sources) ? s.sources : [];
  const primary = s.source && typeof s.source === "object" ? s.source : {};
  let url = cleanUrl(primary.url || primary.link);
  let label = String(primary.label || "").trim();
  let date = isoDate(primary.date) || dateFromLabel(label);

  // A verbatim entry keeps the date and link of the source that carries it.
  const denied = s.verbatim === false || s.isVerbatim === false;
  const own = denied ? "" : verbatimFrom(s, "text", name);
  let spoken = own;
  if (own) {
    const match = sources.find((src) => {
      if (!src || !src.excerpt) return false;
      const ex = quotedContent(src.excerpt) || clean(src.excerpt);
      return ex.includes(own) || (ex.length > 20 && own.includes(ex));
    });
    if (match && cleanUrl(match.link || match.url)) {
      url = cleanUrl(match.link || match.url);
      label = String(match.label || "").trim();
      date = isoDate(match.date) || dateFromLabel(label);
    }
  }
  if (!spoken && !denied) spoken = verbatimFrom(primary, "excerpt", name);
  if (!spoken && !denied) {
    for (const src of sources) {
      const v = verbatimFrom(src, "excerpt", name);
      if (!v) continue;
      spoken = v;
      url = cleanUrl(src.link || src.url);
      label = String(src.label || "").trim();
      date = isoDate(src.date) || dateFromLabel(label);
      break;
    }
  }

  // Not verbatim: keep the card's description, without adding quotation marks.
  // If the stored text was wrapped in quotes but describes the person, unwrap it.
  const body = spoken || plainDescription(quote, name);
  for (const src of sources) {
    if (url && date) break;
    if (!src) continue;
    const u = cleanUrl(src.link || src.url);
    const d = isoDate(src.date) || dateFromLabel(src.label);
    // Fill gaps from the same source, or from any source if no link is known yet.
    if (url && u !== url && spoken) continue;
    if (u && !url) url = u;
    if (src.label && (!label || (d && !date))) label = String(src.label).trim();
    if (!date && d) date = d;
  }
  const card = { k: s.issueKey, q: clip(body, 420) };
  if (spoken) card.vq = 1;
  if (s.topic) card.h = clip(s.topic, 90);
  const word = s.issueStance || s.pos || "";
  if (word) card.w = clip(word, 16);
  if (date) card.d = date;
  if (label) card.s = clip(label, 160);
  if (url) card.u = url;
  return card;
}

function ladder(pct) {
  if (pct >= 85) return "Backed up";
  if (pct >= 70) return "Mostly backs it up";
  if (pct >= 50) return "Mixed record";
  if (pct >= 30) return "Mostly contradicts";
  return "Says one thing, does another";
}

const LENS_LABEL = {
  focused: "Focused bills",
  all: "All Votes",
  bundled: "Bills Signed or Vetoed",
};

function scoreOf(pid, wva) {
  const p = wva.people && wva.people[pid];
  if (!p || !p.lenses) return null;
  const def = p.def || "focused";
  const row = p.lenses[def];
  if (!Array.isArray(row) || typeof row[0] !== "number") return null;
  const pct = Math.round(row[0]);
  const labels = (wva.lensLabels && (p.gov ? wva.lensLabels.governor : p.exec ? wva.lensLabels.executive : wva.lensLabels.legislator)) || {};
  let lens = labels[def] || LENS_LABEL[def] || "";
  if (def === "all" && (p.exec || p.gov)) lens = "All Actions";
  return { pct, label: ladder(pct), lens, n: row[1] || 0 };
}

function measureNumber(m) {
  if (!m) return "";
  if (typeof m === "string") return m;
  return m.number || m.bill || "";
}

function measureTitle(rc, m) {
  if (rc.voteDesc) return String(rc.voteDesc);
  if (m && typeof m === "object" && m.title) return String(m.title);
  return String(rc.question || "");
}

function collectVotes() {
  const byPerson = new Map();
  const add = (pid, row) => {
    if (!pid || !row.d) return;
    if (!byPerson.has(pid)) byPerson.set(pid, []);
    byPerson.get(pid).push(row);
  };
  const files = readdirSync(join(ROOT, "db")).filter((f) => /^vr-.*\.json$/.test(f)).sort();
  for (const f of files) {
    let v;
    try { v = readJson("db/" + f); } catch { continue; }
    const rolls = [];
    for (const key of ["votes", "rollCalls"]) if (Array.isArray(v[key])) rolls.push(...v[key].map((rc) => ({ rc, measure: rc.measure })));
    if (Array.isArray(v.measures) && /^vr-utah-vote-seed/.test(f)) {
      for (const m of v.measures) {
        for (const rc of m.rollcalls || []) rolls.push({ rc, measure: m, utah: true });
      }
    }
    for (const { rc, measure, utah } of rolls) {
      const members = rc.memberVotes || rc.votes || [];
      if (!Array.isArray(members)) continue;
      const date = isoDate(rc.voteDate);
      if (!date) continue;
      const number = measureNumber(measure) || measureNumber(rc.measure);
      const sitting = utah
        ? String((measure && measure.session) || rc.session || "")
        : String(rc.congress || "");
      const chamber = String(rc.chamber || "").toLowerCase().replace(/\s+/g, "-");
      const session = rc.session;
      const roll = rc.rollNumber;
      let href = "";
      if (!utah && rc.congress && chamber && session && roll) {
        href = "/vote/" + rc.congress + "/" + chamber + "/" + session + "/" + roll;
      }
      const bill = sitting && number ? sitting + "|" + number : "";
      const title = measureTitle(rc, measure).replace(/\s+/g, " ").trim();
      const question = String(rc.question || "").replace(/\s+/g, " ").trim();
      const source = cleanUrl(rc.sourceUrl) || cleanUrl(rc.pageUrl);
      for (const mv of members) {
        const pid = mv && mv.politicianId;
        const pos = String((mv && mv.position) || "").toLowerCase();
        if (!pid || !pos) continue;
        add(pid, {
          d: date,
          pos,
          t: title || question,
          q: question,
          n: number,
          b: bill,
          h: href,
          u: source,
          key: [sitting, chamber, session, roll, number].join("|"),
          passage: /passage|concurrence/i.test(question + " " + (rc.actionType || "")),
        });
      }
    }
  }
  // Governor signatures and vetoes are actions, not votes.
  try {
    const ex = readJson("db/vr-utah-exec-seed.json");
    for (const a of ex.acts || []) {
      if (!a || !a.politicianId) continue;
      const date = isoDate(a.actedAt || a.printedDate);
      if (!date) continue;
      const kind = String(a.actionType || "");
      const pos = /veto/i.test(kind) ? "vetoed" : /sign/i.test(kind) ? "signed" : String(a.printedText || kind).toLowerCase();
      add(a.politicianId, {
        d: date,
        pos,
        t: a.title || a.number || "",
        q: a.printedText || "",
        n: a.number || "",
        b: a.session && a.number ? a.session + "|" + a.number : "",
        h: "",
        u: cleanUrl(a.sourceUrl),
        key: "exec|" + (a.session || "") + "|" + (a.number || "") + "|" + kind,
        passage: true,
        action: true,
      });
    }
  } catch {}
  return byPerson;
}

function pickVotes(rows, billDocs) {
  const seen = new Set();
  const uniq = [];
  for (const r of rows) {
    if (seen.has(r.key)) continue;
    seen.add(r.key);
    uniq.push(r);
  }
  uniq.sort((a, b) => b.d.localeCompare(a.d) || String(a.key).localeCompare(String(b.key)));
  const passage = uniq.filter((r) => r.passage);
  const chosen = (passage.length >= 3 ? passage : uniq).slice(0, 6);
  return chosen.map((r) => {
    const doc = r.b && billDocs[r.b] ? billDocs[r.b].t : "";
    const out = { d: r.d, pos: r.pos, t: clip(voteTitle(r.t || r.q || "", r.n, doc), 160) };
    if (r.n) out.n = r.n;
    if (r.q && r.q !== r.t) {
      const question = clip(r.q, 140);
      if (question) out.q = question;
    }
    if (r.b && billDocs[r.b]) out.b = r.b;
    if (r.h) out.h = r.h;
    if (r.u) out.u = r.u;
    if (r.action) out.a = 1;
    return out;
  });
}

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function isUtah(p) {
  return /utah/i.test(String(p && p.s || ""));
}

function hubHtml(index) {
  const people = index.people || {};
  const judges = index.judicialPeople || {};
  const rows = Object.entries(people).filter(([, p]) => isUtah(p) || /^UT\b/.test(String(p.s || "")) || /\bUtah\b/.test(String(p.o || ""))).map(([id, p]) => ({ id, n: p.n, o: String(p.o || "") }));
  const byName = (a, b) => a.n.localeCompare(b.n) || a.id.localeCompare(b.id);
  const delegation = rows.filter((r) => /U\.S\. Senator|U\.S\. Representative|U\.S\. Rep\b/i.test(r.o) && !/candidate|former/i.test(r.o)).sort(byName);
  const governor = rows.filter((r) => /^Governor$/i.test(r.o.trim())).sort(byName);
  const statewide = rows.filter((r) => /Attorney General|State Auditor|State Treasurer|Superintendent/i.test(r.o) && !/former|candidate/i.test(r.o)).sort(byName);
  const legislators = rows.filter((r) => /(Utah|UT) State (Senator|Representative)|UT State (Senator|Representative)|UT House Speaker|Utah House Speaker|Utah Senate President/i.test(r.o) && !/candidate|former/i.test(r.o)).sort(byName);
  const judgeRows = Object.entries(judges).filter(([, p]) => isUtah(p) || !p.s).map(([id, p]) => ({ id, n: p.n, o: String(p.o || "") })).sort(byName);

  const list = (items) => items.map((r) =>
    '<li><a href="/p/' + esc(encodeURIComponent(r.id)) + '">' + esc(r.n) + "</a>" +
    (r.o ? ' <span>' + esc(r.o) + "</span>" : "") + "</li>"
  ).join("\n");

  const section = (id, title, items) => items.length
    ? '<section id="' + id + '"><h2>' + esc(title) + "</h2><ul>\n" + list(items) + "\n</ul></section>"
    : "";

  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "PolitiDex", item: "https://politidex.fyi/" },
      { "@type": "ListItem", position: 2, name: "Utah", item: "https://politidex.fyi/utah" },
    ],
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Utah Politicians: Delegation, Legislature, Governor &amp; Judges | PolitiDex</title>
  <meta name="description" content="Utah officials on PolitiDex: the congressional delegation, the governor, the state legislature and Utah judges, each linked to a sourced Word vs Action file.">
  <link rel="canonical" href="https://politidex.fyi/utah">
  <meta property="og:title" content="Utah Politicians: Delegation, Legislature, Governor &amp; Judges | PolitiDex">
  <meta property="og:description" content="Utah officials on PolitiDex: the congressional delegation, the governor, the state legislature and Utah judges.">
  <meta property="og:url" content="https://politidex.fyi/utah">
  <meta property="og:image" content="https://politidex.fyi/assets/og-image.png">
  <meta property="og:type" content="website">
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
  <style>
    body{margin:0;background:#0a0f1e;color:#eef4ff;font-family:Barlow,system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.5}
    main{max-width:980px;margin:0 auto;padding:36px 20px 64px}
    a{color:#f5c842}
    h1{font-size:2rem;margin:0 0 8px}
    h2{font-size:1.25rem;margin:28px 0 8px}
    p{color:#c9d8f2;max-width:70ch}
    ul{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:6px 18px}
    li span{color:#9fb4d4;font-size:.9rem}
    nav{margin:0 0 18px;font-size:.95rem}
  </style>
</head>
<body>
  <main>
    <nav><a href="/">PolitiDex</a> · <a href="/courts">Utah courts</a> · <a href="/does-my-senator-vote-the-way-they-talk#utah">Utah senators</a> · <a href="/does-my-representative-vote-the-way-they-talk#utah">Utah representatives and governor</a> · <a href="/compare">Compare politicians</a></nav>
    <h1>Utah politicians</h1>
    <p>The Utah delegation in Congress, Utah's governor, current state legislators, and Utah judges. Each name opens that person's file, with sourced positions and the official record.</p>
    ${section("delegation", "Utah delegation in Congress", delegation)}
    ${section("governor", "Governor", governor)}
    ${section("statewide", "Statewide officials", statewide)}
    ${section("legislature", "Utah Legislature", legislators)}
    ${section("judges", "Utah judges", judgeRows)}
  </main>
</body>
</html>
`;
}

function build() {
  const index = readJson("db/share-index.json");
  const wva = readJson("db/compass-wva-scores.json");
  const billDocs = readJson("db/bill-docs.json").docs || {};
  const stances = loadStances();
  const votes = collectVotes();
  const peopleIndex = { ...(index.people || {}), ...(index.judicialPeople || {}) };

  const people = {};
  const issuePeople = {};

  const ids = new Set([...Object.keys(peopleIndex), ...Object.keys(stances), ...votes.keys()]);
  for (const pid of [...ids].sort()) {
    const list = Array.isArray(stances[pid]) ? stances[pid] : [];
    const cards = [];
    const seenQ = new Set();
    const seenK = new Set();
    const name = peopleIndex[pid] ? peopleIndex[pid].n : "";
    const ranked = list.map((s) => s && typeof s === "object" ? stanceCard(s, name) : null).filter(Boolean);
    ranked.sort((a, b) => Number(!!b.u) - Number(!!a.u) || Number(!!b.vq) - Number(!!a.vq) || Number(!!b.d) - Number(!!a.d));
    for (const c of ranked) {
      const qk = c.q.toLowerCase();
      if (seenQ.has(qk) || seenK.has(c.k)) continue;
      seenQ.add(qk);
      seenK.add(c.k);
      cards.push(c);
      const who = peopleIndex[pid];
      if (who) {
        if (!issuePeople[c.k]) issuePeople[c.k] = [];
        issuePeople[c.k].push({ id: pid, n: who.n, card: c });
      }
      if (cards.length >= 5) break;
    }
    const rec = {};
    const score = scoreOf(pid, wva);
    if (score) rec.score = score;
    if (cards.length) rec.stances = cards;
    const vrows = votes.get(pid) || [];
    const picked = pickVotes(vrows, billDocs);
    if (picked.length) rec.votes = picked;
    if (Object.keys(rec).length) people[pid] = rec;
  }

  // Identifiers for the Person structured data on each profile.
  {
    const fec = existsSync(join(ROOT, "db/person-fec-ids.json")) ? (readJson("db/person-fec-ids.json").people || {}) : {};
    const congress = new Map(
      (existsSync(join(ROOT, "db/vr-member-map.json")) ? (readJson("db/vr-member-map.json").members || []) : []).map((m) => [m.slug, m]),
    );
    const roster = new Map(
      (existsSync(join(ROOT, "db/federal-reps-by-district.json")) ? (readJson("db/federal-reps-by-district.json").members || []) : []).map((m) => [m.id, m]),
    );
    for (const pid of [...new Set([...Object.keys(peopleIndex), ...congress.keys(), ...Object.keys(fec)])].sort()) {
      if (!peopleIndex[pid]) continue;
      const info = peopleIndex[pid], f = fec[pid] || {}, c = congress.get(pid) || {}, m = roster.get(pid);
      const entity = {};
      const bio = f.bioguide || c.bioguide;
      if (bio && /^[A-Z][0-9]{6}$/.test(bio)) entity.bioguide = bio;
      if (Array.isArray(f.fec) && f.fec.length) entity.fec = f.fec.filter(Boolean);
      const party = m?.party || c.party || { R: "Republican", D: "Democratic", I: "Independent" }[info.p];
      if (party) entity.party = party;
      const answer = [];
      if (m?.role === "senator") {
        answer.push({ u: "/does-my-senator-vote-the-way-they-talk#" + String(m.state).toLowerCase(), n: "Does my senator vote the way they talk?" });
      } else if (m?.role === "representative" || /^Governor$/i.test(String(info.o || "").trim())) {
        answer.push({ u: "/does-my-representative-vote-the-way-they-talk", n: "Does my representative vote the way they talk?" });
      }
      if (answer.length) entity.answers = answer;
      if (Object.keys(entity).length) {
        if (!people[pid]) {
          // A member of Congress without a summary still gets official identifiers.
          if (!entity.bioguide && !entity.answers) continue;
          people[pid] = {};
        }
        people[pid].entity = entity;
      }
    }
  }

  // Related profiles: same state, current office, excluding self. Prefer the
  // delegation and statewide officers, then legislators, capped.
  const utahish = Object.entries(index.people || {});
  for (const pid of Object.keys(people)) {
    const me = peopleIndex[pid];
    if (!me) continue;
    const state = String(me.s || "");
    if (!state) continue;
    const peers = utahish
      .filter(([id, p]) => id !== pid && String(p.s || "") === state && !/candidate|former/i.test(String(p.o || "")))
      .map(([id, p]) => ({ id, n: p.n, o: String(p.o || "") }));
    const rank = (o) => /U\.S\. Senator/.test(o) ? 0 : /^Governor$/.test(o) ? 1 : /U\.S\. Representative/.test(o) ? 2 : /State Senator|State Representative|UT State/.test(o) ? 4 : 3;
    peers.sort((a, b) => rank(a.o) - rank(b.o) || a.n.localeCompare(b.n));
    const related = peers.slice(0, 6).map((p) => ({ id: p.id, n: p.n }));
    if (related.length) people[pid].related = related;
    if (/utah/i.test(state)) people[pid].utah = 1;
  }

  // The live panel adds topic navigation after fetching it. Ship the snapshot
  // with the page so the panel can reserve exactly that space from its first frame.
  let tree = null;
  try {
    const doc = {
      readyState: "loading",
      addEventListener() {},
      getElementById() { return null; },
      createElement() { return {}; },
      head: { appendChild() {} },
    };
    const win = {};
    const ctx = { window: win, document: doc, location: { search: "" }, console, setTimeout };
    vm.createContext(ctx);
    vm.runInContext(readFileSync(join(ROOT, "issue-subtopic-tree-data.js"), "utf8"), ctx, { filename: "issue-subtopic-tree-data.js" });
    vm.runInContext(readFileSync(join(ROOT, "issue-subtopic-tree.js"), "utf8"), ctx, { filename: "issue-subtopic-tree.js" });
    tree = win.PDXIssueSubtopicTree || null;
  } catch (e) { throw new Error("Could not build topic navigation: " + e.message); }

  const issues = {};
  const issueNames = index.issues || {};
  for (const key of Object.keys(issueNames).sort()) {
    const holders = (issuePeople[key] || []).slice();
    holders.sort((a, b) => Number(!!b.card.vq) - Number(!!a.card.vq) || a.n.localeCompare(b.n) || a.id.localeCompare(b.id));
    const cards = [];
    const seen = new Set();
    for (const h of holders) {
      if (seen.has(h.id)) continue;
      seen.add(h.id);
      const c = { id: h.id, n: h.n, q: h.card.q };
      if (h.card.vq) c.vq = 1;
      if (h.card.d) c.d = h.card.d;
      if (h.card.s) c.s = h.card.s;
      if (h.card.u) c.u = h.card.u;
      if (h.card.w) c.w = h.card.w;
      cards.push(c);
      if (cards.length >= 6) break;
    }
    const bills = [];
    for (const [bk, doc] of Object.entries(billDocs)) {
      const hit = (doc.m || []).some((m) => m && m.k === key);
      if (!hit) continue;
      const [sitting, number] = bk.split("|");
      bills.push({ s: sitting, n: number, t: doc.t || number });
    }
    bills.sort((a, b) => String(b.s).localeCompare(String(a.s)) || String(a.n).localeCompare(String(b.n)));
    const rec = {};
    if (cards.length) rec.cards = cards;
    if (bills.length) rec.bills = bills.slice(0, 8);
    if (tree) {
      const core = tree.coreHtml(key), strip = tree.stripHtml(key);
      if (core || strip) rec.nav = { core, strip };
    }
    if (Object.keys(rec).length) issues[key] = rec;
  }

  const out = {
    _generatedBy: "scripts/gen-seo-crawl.mjs",
    _note: "Crawl summary for the initial HTML of profile and issue pages. Scores are the default Word vs Action lens from db/compass-wva-scores.json. Dates appear only when a source carries one. Do not hand-edit.",
    people,
    issues,
  };
  return { json: JSON.stringify(out) + "\n", hub: hubHtml(index) };
}

const built = build();

// One small file per person and per issue, so the edge reads only the record
// the request is for. db/seo-crawl/person/<pid>.json, db/seo-crawl/issue/<key>.json.
function shardsOf(built) {
  const data = JSON.parse(built.json);
  const files = new Map();
  for (const [id, rec] of Object.entries(data.people)) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("unsafe person id " + id);
    files.set(join("person", id + ".json"), JSON.stringify(rec) + "\n");
  }
  for (const [key, rec] of Object.entries(data.issues)) {
    if (!/^[A-Za-z0-9_-]+$/.test(key)) throw new Error("unsafe issue key " + key);
    files.set(join("issue", key + ".json"), JSON.stringify(rec) + "\n");
  }
  return files;
}

function existingShards() {
  const have = new Map();
  for (const sub of ["person", "issue"]) {
    const dir = join(OUT_DIR, sub);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      have.set(join(sub, f), readFileSync(join(dir, f), "utf8"));
    }
  }
  return have;
}

const want = shardsOf(built);
const have = existingShards();
const changed = [];
for (const [rel, body] of want) if (have.get(rel) !== body) changed.push(rel);
const removed = [...have.keys()].filter((rel) => !want.has(rel));
const prevHub = existsSync(HUB) ? readFileSync(HUB, "utf8") : "";
const staleHub = prevHub !== built.hub;
const staleShards = changed.length > 0 || removed.length > 0;

if (CHECK) {
  console.log("db/seo-crawl shards: " + (staleShards ? "WOULD CHANGE (" + changed.length + " changed, " + removed.length + " removed)" : "current (" + want.size + ")"));
  console.log("utah.html: " + (staleHub ? "WOULD CHANGE" : "current"));
  process.exit(staleShards || staleHub ? 1 : 0);
}
for (const rel of changed) {
  const dest = join(OUT_DIR, rel);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, want.get(rel));
}
for (const rel of removed) rmSync(join(OUT_DIR, rel));
if (staleHub) writeFileSync(HUB, built.hub);
console.log("db/seo-crawl shards " + want.size + " (" + changed.length + " written, " + removed.length + " removed)");
console.log("utah.html " + (staleHub ? "written" : "unchanged"));
