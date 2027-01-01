// backfill-new-key.mjs: new issue key stance backfill
//
// When a new stance issue key is added, find positions on it for every politician:
//   (A) re-mine sources already processed (stored GovInfo hearings, saved links,
//       parked Gemini video transcripts) without searching again;
//   (B) targeted deep dive: GovInfo full-text search of hearings (CHRG) and the
//       Congressional Record (CREC) for the key's terms, full scope from the
//       120th back through the 116th Congress; for the 115th and earlier only
//       currently serving officeholders and active candidates.
//
// Quotes are the politician's own verbatim words, cut from the primary source
// text. Every card goes through the existing Pipeline Two gates (speaker match,
// direction, dedupe, curated-card protection) with dryRun. Nothing is published
// unless --live is passed, which this research run never does.
//
//   node scripts/backfill-new-key.mjs --key corporate_bailouts [--terms "a,b"]
//        [--pass A|B|both] [--out DIR] [--cache DIR] [--max-deep N]
//        [--preview https://deploy-preview-N--politidex-org.netlify.app]
//        [--transcripts DIR] [--no-fetch]
//
// See docs/new-key-backfill.md.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runIntake, REFERENCE } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { htmlToText, speakerAttribution, committeeRoles, createSourceCache } from "../netlify/lib/pipeline-two-gates.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, dflt = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const flag = (name) => args.includes(name);
const KEY = opt("--key");
if (!KEY) { console.error("usage: node scripts/backfill-new-key.mjs --key <issue_key> [--terms a,b] [--pass A|B|both]"); process.exit(2); }
const PASS = opt("--pass", "both");
const OUT = path.resolve(opt("--out", path.join("/workspace/new-key-backfill", KEY)));
const CACHE = path.resolve(opt("--cache", "/workspace/govinfo-source-cache"));
const MAX_DEEP = Number(opt("--max-deep", "140"));
const PREVIEW = opt("--preview");
const LIVE = flag("--live");
const NO_FETCH = flag("--no-fetch");
const TRANSCRIPTS = opt("--transcripts");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const defs = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/backfill-new-key-defs.json"), "utf8"));
const DEF = defs.keys[KEY] || {};
const TERMS = (opt("--terms") ? opt("--terms").split(",") : DEF.terms || [KEY.replace(/_/g, " ")]).map((t) => t.trim()).filter(Boolean);
const issueKeys = REFERENCE.issueKeys;
if (!issueKeys.has(KEY)) console.error("warning: " + KEY + " is not a canonical issue key yet; the gates will reject every card until it is registered");

// ── people ────────────────────────────────────────────────────────────────
const shareIndex = JSON.parse(fs.readFileSync(path.join(ROOT, "db/share-index.json"), "utf8"));
const PEOPLE = shareIndex.people || {};
const topFive = (JSON.parse(fs.readFileSync(path.join(ROOT, "db/most-talked-about.json"), "utf8")).ranking || []).slice(0, 5).map((r) => r.pid);
const fold = (s) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const SUFFIX = /,?\s+(jr\.?|sr\.?|ii|iii|iv)$/i;
function nameParts(n) {
  let s = String(n || "").replace(/"[^"]*"|\u201c[^\u201d]*\u201d|\([^)]*\)/g, " ").replace(SUFFIX, "").trim();
  const parts = fold(s).replace(/[^a-z'\- ]/g, " ").split(/\s+/).filter(Boolean);
  return { first: parts[0] || "", surname: parts[parts.length - 1] || "", parts };
}
const rosterPath = "/workspace/govinfo-drip-staging/federal-roster.json";
const federalRoster = fs.existsSync(rosterPath) ? JSON.parse(fs.readFileSync(rosterPath, "utf8")) : [];
const rosterIds = new Set(federalRoster.map((r) => r.slug).filter((s) => PEOPLE[s]));
const FEDERAL_OFFICE = /U\.S\.|President|Vice President|Governor|Senate (Majority|Minority)|House (Majority|Minority)|Speaker of the|Secretary of|Attorney General|Ambassador/i;
const pool = new Map(); // pid -> {pid, name, office, first, surname, current}
for (const [pid, p] of Object.entries(PEOPLE)) {
  const office = String(p.o || "");
  if (!rosterIds.has(pid) && !FEDERAL_OFFICE.test(office)) continue;
  if (/School District|State (Senate|House|Representative|Senator)/i.test(office) && !rosterIds.has(pid)) continue;
  const np = nameParts(p.n);
  if (!np.surname) continue;
  const current = !/^former\b/i.test(office.trim()) && !/-elect\b/i.test(office);
  pool.set(pid, { pid, name: p.n, office, state: p.s || "", ...np, current });
}
const bySurname = new Map();
for (const p of pool.values()) {
  for (const s of new Set([p.surname, p.parts.slice(-2).join(" ")])) {
    if (!bySurname.has(s)) bySurname.set(s, []);
    bySurname.get(s).push(p);
  }
}
const STATES = ["alabama","alaska","arizona","arkansas","california","colorado","connecticut","delaware","florida","georgia","hawaii","idaho","illinois","indiana","iowa","kansas","kentucky","louisiana","maine","maryland","massachusetts","michigan","minnesota","mississippi","missouri","montana","nebraska","nevada","new hampshire","new jersey","new mexico","new york","north carolina","north dakota","ohio","oklahoma","oregon","pennsylvania","rhode island","south carolina","south dakota","tennessee","texas","utah","vermont","virginia","washington","west virginia","wisconsin","wyoming"];

// ── source cache ──────────────────────────────────────────────────────────
const storedIndex = new Map(); // id -> [paths]
function walk(d, out = []) { let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return out; } for (const e of ents) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else out.push(p); } return out; }
const STORED_DIRS = ["/workspace/govinfo-drip-staging", "/workspace/pipeline-two-work", "/workspace/govinfo-run-20261231-0010", "/workspace/govinfo-intake-diagnosis", "/workspace/yt-drip-test-1228/govinfo"];
for (const d of STORED_DIRS) for (const f of walk(d)) {
  const b = path.basename(f);
  const m = /^((?:CHRG|CREC)-[A-Za-z0-9-]+?)(\.[a-z_]+)?\.(html?|txt)$/.exec(b);
  if (!m) continue;
  let size = 0; try { size = fs.statSync(f).size; } catch { continue; }
  if (size < 5000) continue;
  if (!storedIndex.has(m[1])) storedIndex.set(m[1], []);
  storedIndex.get(m[1]).push({ f, size, ext: m[3], kind: m[2] || "" });
}
const fetchLog = { cachedNew: 0, cachedStored: 0, fetched: 0, failed: 0 };
async function govinfoText(id, url) {
  const cacheFile = path.join(CACHE, id.replace(/[^A-Za-z0-9-]/g, "_") + ".htm");
  if (fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 2000) { fetchLog.cachedNew++; return fs.readFileSync(cacheFile, "utf8"); }
  const stored = (storedIndex.get(id) || []).sort((a, b) => (b.ext.startsWith("htm") - a.ext.startsWith("htm")) || b.size - a.size)[0];
  if (stored) {
    fetchLog.cachedStored++;
    const t = fs.readFileSync(stored.f, "utf8");
    fs.writeFileSync(cacheFile, t);
    return t;
  }
  if (NO_FETCH) return null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "PolitiDex new-key backfill (primary source read)" }, signal: AbortSignal.timeout(45000) });
      if (res.ok) { const t = await res.text(); if (t.length > 2000) { fs.writeFileSync(cacheFile, t); fetchLog.fetched++; return t; } }
      if (res.status === 404) break;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  fetchLog.failed++;
  return null;
}

// ── (A) inventory of processed sources ───────────────────────────────────
function processedSources() {
  const out = new Map();
  const ph = "/workspace/govinfo-drip-staging/processed-hearings.json";
  if (fs.existsSync(ph)) for (const h of JSON.parse(fs.readFileSync(ph, "utf8")).hearings || []) {
    out.set(h.packageId, { id: h.packageId, url: h.url, title: h.title, committee: h.committee, date: h.hearingDate || h.dateIssued, congress: Number(h.congress) || Number(h.packageId.slice(5, 8)), kind: "hearing", from: "processed-hearings.json" });
  }
  // packages that produced staged cards in any stored drip/intake file
  for (const d of STORED_DIRS) for (const f of walk(d)) {
    if (!/\.(json|http)$/.test(f)) continue;
    let j; try { j = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    const stack = [j];
    while (stack.length) {
      const x = stack.pop();
      if (!x || typeof x !== "object") continue;
      if (Array.isArray(x)) { stack.push(...x); continue; }
      if (typeof x.quote === "string" && (x.personId || x.pid) && x.issueKey) {
        const u = String(x.url || x.sourceUrl || "");
        const m = /\/pkg\/(CHRG-[0-9a-z]+)\//i.exec(u) || (/^CHRG-/.test(x.packageId || "") ? [null, x.packageId] : null);
        if (m && !out.has(m[1])) out.set(m[1], { id: m[1], url: "https://www.govinfo.gov/content/pkg/" + m[1] + "/html/" + m[1] + ".htm", title: x.sourceLabel || "", date: x.date || null, congress: Number(m[1].slice(5, 8)), kind: "hearing", from: path.basename(f) });
      }
      for (const v of Object.values(x)) if (v && typeof v === "object") stack.push(v);
    }
  }
  return [...out.values()];
}

// parked Gemini transcripts: local copies of the site's video-transcripts store
function transcriptFiles() {
  const dirs = [TRANSCRIPTS, "/workspace/gemini-transcripts", "/workspace/video-transcripts", "/workspace/yt-drip-staging/transcripts"].filter(Boolean);
  const files = [];
  for (const d of dirs) for (const f of walk(d)) if (f.endsWith(".json")) files.push(f);
  const fixture = path.join(ROOT, "scripts/fixtures/video-G1xkgCCvPvY-transcript.json");
  if (fs.existsSync(fixture)) files.push(fixture);
  return [...new Set(files)];
}

// ── speaker turns ─────────────────────────────────────────────────────────
const LABEL = /^[ \t\u2003]{2,}((?:The\s+)?(?:Chairman|Chairwoman|Chairperson|Chair|Ranking Member)|Mr|Ms|Mrs|Miss|Senator|Representative|Dr)\.?\s*([A-Z][A-Za-z'\-]+(?:\s+(?:of\s+)?[A-Z][A-Za-z'\-]+)?)?(?:\s+\[[^\]\n]+\])?\.(?=[ \t]|\n|$)/;
// Text after the hearing transcript (appendix, prepared witness statements, submissions for the
// record) is not spoken by the last member who talked, so it is cut off before turns are split.
function spokenPart(text) {
  const re = /\n[ \t]*APPENDIX(?:ES)?[ \t]*\n/g;
  let m, cut = -1;
  while ((m = re.exec(text))) { if (m.index > text.length * 0.2) { cut = m.index; break; } }
  if (cut < 0) {
    const re2 = /\n[ \t]*(?:Prepared Witness Statements|Statements for the Record|Questions for the Record|Additional Material Submitted for the Record)[ \t]*\n/g;
    while ((m = re2.exec(text))) { if (m.index > text.length * 0.3) { cut = m.index; break; } }
  }
  return cut > 0 ? text.slice(0, cut) : text;
}
const SENATE_NOPER = /^[ \t]{2,}(Senator|Chairman|Chairwoman)\s+([A-Z][A-Za-z'\-]+)\s+(?=[A-Z])/;
function turnsOf(text) {
  text = spokenPart(text);
  const lines = text.split("\n");
  const turns = [];
  let cur = { label: null, title: null, name: null, lines: [] };
  for (const line of lines) {
    const m = LABEL.exec(line) || SENATE_NOPER.exec(line);
    if (m && (m[2] || /chair|ranking/i.test(m[1]))) {
      turns.push(cur);
      cur = { label: (m[1] + (m[2] ? " " + m[2] : "")).replace(/\s+/g, " "), title: m[1], name: m[2] || null, lines: [line.replace(m[0], "")] };
    } else cur.lines.push(line);
  }
  turns.push(cur);
  return turns.map((t) => ({ ...t, text: t.lines.join("\n") }));
}

function memberListOf(text) {
  const firstTurn = text.search(/\n[ \t]{2,}(?:The\s+)?(?:Chairman|Chairwoman|Chair|Mr|Ms|Mrs|Senator)\.?\s+[A-Z][A-Za-z'\-]+\.\s/);
  const end = firstTurn > 0 ? firstTurn : 12000;
  return text.slice(0, Math.max(end, Math.min(text.length, 4000)));
}
// Committee roster only: the pages before CONTENTS. The contents list witnesses, and a witness who
// shares a surname with a politician must never be matched to that politician.
function rosterOf(text) {
  const c = text.search(/C\s*O\s*N\s*T\s*E\s*N\s*T\s*S/);
  if (c > 0) return text.slice(0, c);
  const w = text.search(/\n\s*WITNESSES\s*\n/);
  return text.slice(0, w > 0 ? w : Math.min(text.length, 12000));
}
function headerOf(text) {
  const c = text.search(/C\s*O\s*N\s*T\s*E\s*N\s*T\s*S|\n\s*CONTENTS/);
  return text.slice(0, c > 0 ? c : 12000);
}

// Resolve a hearing speaker label to one roster politician, using the hearing's own member list.
function resolveHearingSpeaker(turn, headerFlat, roles) {
  let surname = null;
  if (turn.name) surname = fold(turn.name).replace(/\s+of\s+[a-z'\-]+$/, "").trim();
  else if (/ranking/i.test(turn.title || "")) { if (roles.ranking.length === 1) surname = nameParts(roles.ranking[0]).surname; else return null; }
  else if (/chair/i.test(turn.title || "")) { if (roles.chair.length) surname = nameParts(roles.chair[roles.chair.length - 1]).surname; else return null; }
  if (!surname) return null;
  let cands = (bySurname.get(surname) || []).slice();
  if (!cands.length && surname.includes(" ")) cands = (bySurname.get(surname.split(" ").pop()) || []).slice();
  if (!cands.length) return null;
  const listed = cands.filter((p) => {
    const sur = p.surname.replace(/[-']/g, "[-']?");
    const first = p.first.replace(/[-']/g, "[-']?");
    return new RegExp("\\b" + first + "\\b.{0,20}\\b" + sur + "\\b").test(headerFlat) || new RegExp("\\b" + sur + "\\b,\\s+(?:[a-z]+\\s+){0,2}" + (STATES.find((s) => headerFlat.includes(s)) ? "" : "")).test(headerFlat) && new RegExp("\\b" + sur + "\\b").test(headerFlat) && cands.length === 1;
  });
  const pick = listed.length ? listed : (cands.length === 1 && new RegExp("\\b" + surname.replace(/[-']/g, "[-']?") + "\\b").test(headerFlat) ? cands : []);
  const uniq = [...new Map(pick.map((p) => [p.pid, p])).values()];
  if (uniq.length === 1) return uniq[0];
  if (uniq.length > 1) {
    // tie-break on state named next to the surname in the member list
    const st = uniq.filter((p) => { const s = fold(p.state).split("·")[0].trim(); return s && headerFlat.includes(s); });
    if (st.length === 1) return st[0];
  }
  return null;
}

// ── sentences and direction ───────────────────────────────────────────────
const termRes = TERMS.map((t) => new RegExp(t, "i"));
function sentences(text) {
  const flat = text.replace(/\s*\n\s*/g, " ").replace(/\s+/g, " ").trim();
  const parts = flat.split(/(?<=[.?!]["'\u201d]?)\s+(?=[A-Z"'\u201c(\[]|\d)/);
  return parts.map((s) => s.trim()).filter(Boolean);
}
function stripReadAloud(text) {
  return String(text).replace(/["“][^"”]{25,}["”]/g, " ");
}
function candidateSpans(turnText) {
  const ss = sentences(turnText);
  const out = [];
  for (let i = 0; i < ss.length; i++) {
    if (!termRes.some((r) => r.test(ss[i]))) continue;
    let span = ss[i];
    // include the previous sentence when the hit is a short reply or starts with a pronoun
    if ((span.length < 90 || /^(that|this|it|they|those|and|but|so)\b/i.test(span)) && i > 0 && !/["“”]/.test(ss[i - 1])) span = ss[i - 1] + " " + span;
    if (span.length > 700) continue;
    if (span.split(" ").length < 6) continue;
    if (/\?\s*$/.test(span)) { continue; } // a question is not a stated position
    if (/\?/.test(span)) continue;
    if (/\b(is it reasonable|will ask|let me ask|do you agree|yes or no)\b/i.test(span)) continue; // question fragments // a span that contains a question is not a clean stated position
    if (/\b(the letter (cited|said|stated)|prepared statement|submitted for the record)\b/i.test(span)) continue;
    span = stripReadAloud(span).replace(/\s+/g, " ").trim();
    span = span.replace(/^(.{0,120}?\bquote it for the record,?\s*)/i, "").trim();
    if (span.split(" ").length < 6) continue;
    if (/\.{4,}|…{2,}/.test(span)) continue; // table of contents leaders
    if (/^(?:according to\b|an? \d{4} (?:study|report)\b|the (?:study|report) (?:found|concluded)\b)/i.test(span)) continue; // study citation, not the speaker position
    // a position stated in the next sentence of the same turn ("... Department of Education ... I agree we must send education back to the states")
    if (i + 1 < ss.length && !termRes.some((r) => r.test(ss[i + 1])) && (span + " " + ss[i + 1]).length <= 700) span = span + " " + ss[i + 1];
    if (/\?/.test(span) || /\b(is it reasonable|will ask|let me ask|do you agree|yes or no)\b/i.test(span)) continue; // the appended next sentence can be a question
    // a speaker label that leaked into the end of the turn is not part of the quote
    span = span.replace(/\s+(?:Mr|Ms|Mrs|Dr|Senator|Representative|Chairman|Chairwoman|The Chairman|The Chairwoman)\.?\s*$/, "").trim();
    if (KEY === "corporate_bailouts" && (/\b(postal service|USPS|highway trust fund|HTF|Argentina|flood|CBRA|coastal barrier)\b/i.test(span) || /\b[A-Z]{2,}\s+appreciates\b/.test(span))) continue;
    if (KEY === "corporate_bailouts" && /\b(farmers?|ranchers?|soybean|agriculture)\b/i.test(span) && !/\b(corporat\w*|compan\w*|banks?|wall street|automakers?|airlines?|industr\w*|businesses)\b/i.test(span)) continue;
    out.push(span);
  }
  return out;
}
const compiled = (DEF.direction || []).map((d) => ({ stance: d.stance, res: d.patterns.map((p) => new RegExp(p, "i")) }));
function directionOf(quote, context) {
  quote = stripReadAloud(quote);
  context = stripReadAloud(context);
  const hits = new Set();
  for (const d of compiled) if (d.res.some((r) => r.test(quote))) hits.add(d.stance);
  if (hits.size === 1) return { stance: [...hits][0], how: "quote" };
  if (hits.size > 1) return { stance: "mixed", how: "quote has both directions" };
  if (DEF.contextDirection === true) {
    const ch = new Set();
    for (const d of compiled) if (d.res.some((r) => r.test(context))) ch.add(d.stance);
    if (ch.size === 1) return { stance: [...ch][0], how: "same turn context" };
  }
  return null;
}
function titleFor(stance) {
  const t = DEF.titles || {};
  return t[stance] || (stance === "support" ? "Supports " + KEY.replace(/_/g, " ") : stance === "oppose" ? "Opposes " + KEY.replace(/_/g, " ") : "Mixed position on " + KEY.replace(/_/g, " "));
}

// ── build candidates from one hearing ─────────────────────────────────────
function congressOf(id) { const m = /^(?:CHRG|CREC)-(\d{2,4})/.exec(id); if (!m) return null; const n = Number(m[1]); return n > 1000 ? n - 1788 : n; } // CREC year handled separately
function crecCongress(date) { const y = Number(String(date).slice(0, 4)); const yy = Number(String(date).slice(5, 7)); const start = yy === 1 && Number(String(date).slice(8, 10)) < 3 ? y - 1 : y; return Math.floor((start - 1789) / 2) + 1; }

function hearingCandidates(src, html, pass, stats) {
  const text = htmlToText(html);
  const headerFlat = fold(rosterOf(text)).replace(/\s+/g, " ");
  const roles = committeeRoles(text);
  const turns = turnsOf(text);
  const out = [];
  const congress = src.congress || congressOf(src.id);
  for (const turn of turns) {
    if (!turn.label) continue;
    if (!termRes.some((r) => r.test(turn.text))) continue;
    const person = resolveHearingSpeaker(turn, headerFlat, roles);
    for (const span of candidateSpans(turn.text)) {
      if (process.env.BK_DEBUG && /send education back|carried out by the Department/.test(span)) console.error("DEBUG", turn.label, person && person.pid, JSON.stringify(span.slice(0,200)));
      stats.candidateQuotes++;
      if (!person) { stats.speakerUnresolved++; continue; }
      if (pass === "B" && congress && congress <= 115 && !person.current) { stats.scopeFiltered++; continue; }
      const dir = directionOf(span, turn.text);
      if (!dir) { stats.noClearPosition++; continue; }
      out.push({ person, quote: span, stance: dir.stance, dirHow: dir.how, src, pass, speakerLabel: turn.label });
    }
  }
  return out;
}

// Congressional Record granule: speaker lines like "Mr. SCHIFF." / "Ms. WARREN."
const CREC_LABEL = /^\s{0,8}(?:Mr|Ms|Mrs|Miss)\.\s+([A-Z][A-Z'\-]+(?:\s+(?:of\s+)?[A-Z][A-Za-z'\-]+)?)\.\s/;
function crecCandidates(src, html, stats) {
  const text = htmlToText(html);
  const lines = text.split("\n");
  const turns = [];
  let cur = { name: null, lines: [] };
  for (const line of lines) {
    const m = CREC_LABEL.exec(line);
    if (m) { turns.push(cur); cur = { name: m[1], lines: [line.replace(CREC_LABEL, "")] }; }
    else if (/^\s{0,8}The (PRESIDING OFFICER|SPEAKER|ACTING PRESIDENT|CHAIR)/.test(line)) { turns.push(cur); cur = { name: null, lines: [] }; }
    else cur.lines.push(line);
  }
  turns.push(cur);
  const out = [];
  const congress = crecCongress(src.date);
  for (const t of turns) {
    if (!t.name) continue;
    const body = t.lines.join("\n");
    if (!termRes.some((r) => r.test(body))) continue;
    const nm = fold(t.name).replace(/\s+of\s+[a-z'\-]+$/, "").trim();
    let cands = bySurname.get(nm) || bySurname.get(nm.split(" ").pop()) || [];
    const stateM = /\s+of\s+([a-z'\-]+)$/.exec(fold(t.name));
    if (cands.length > 1 && stateM) cands = cands.filter((p) => fold(p.state).includes(stateM[1]));
    const person = cands.length === 1 ? cands[0] : null;
    for (const span of candidateSpans(body)) {
      stats.candidateQuotes++;
      if (!person) { stats.speakerUnresolved++; continue; }
      if (congress <= 115 && !person.current) { stats.scopeFiltered++; continue; }
      const dir = directionOf(span, body);
      if (!dir) { stats.noClearPosition++; continue; }
      out.push({ person, quote: span, stance: dir.stance, dirHow: dir.how, src, pass: "B", speakerLabel: t.name });
    }
  }
  return out;
}

function videoCandidates(file, stats) {
  let doc; try { doc = JSON.parse(fs.readFileSync(file, "utf8")); } catch { return []; }
  if (!Array.isArray(doc.segments)) return [];
  const pid = doc.politician_id || doc.pid || null;
  const person = pid && pool.get(pid) ? pool.get(pid) : null;
  const confirmed = doc.identity ? doc.identity.confirmed === true : !!doc.speaker;
  const own = doc.segments.filter((s) => s.own !== false).map((s) => s.text).join(" ");
  const out = [];
  for (const span of candidateSpans(own)) {
    stats.candidateQuotes++;
    if (!person || !confirmed) { stats.speakerUnresolved++; continue; }
    const dir = directionOf(span, own);
    if (!dir) { stats.noClearPosition++; continue; }
    out.push({ person, quote: span, stance: dir.stance, dirHow: dir.how, pass: "A", speakerLabel: doc.speaker || pid, video: true,
      src: { id: doc.video_id, url: "https://www.youtube.com/watch?v=" + doc.video_id, title: doc.title || "Video", date: (doc.published || doc.transcribed_at || "").slice(0, 10), kind: "video" } });
  }
  return out;
}

// ── GovInfo search (B) ────────────────────────────────────────────────────
async function govSearch(query, cap) {
  const key = process.env.GOVINFO_API_KEY;
  if (!key) throw new Error("GOVINFO_API_KEY is not set");
  const res = [];
  let mark = "*";
  while (res.length < cap) {
    const r = await fetch("https://api.govinfo.gov/search?api_key=" + key, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query, pageSize: 100, offsetMark: mark, sorts: [{ field: "publishdate", sortOrder: "DESC" }] }), signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error("GovInfo search HTTP " + r.status);
    const j = await r.json();
    res.push(...(j.results || []));
    if (!j.results?.length || res.length >= j.count) break;
    mark = j.offsetMark;
  }
  return res.slice(0, cap);
}

// ── main ──────────────────────────────────────────────────────────────────
const stats = {
  A: { sourcesScanned: 0, sourcesUnavailable: 0, candidateQuotes: 0, speakerUnresolved: 0, noClearPosition: 0, scopeFiltered: 0 },
  B: { sourcesScanned: 0, sourcesUnavailable: 0, candidateQuotes: 0, speakerUnresolved: 0, noClearPosition: 0, scopeFiltered: 0, searchHits: {} },
};
let candidates = [];
const processed = processedSources();
const processedIds = new Set(processed.map((p) => p.id));

if (PASS === "A" || PASS === "both") {
  for (const src of processed) {
    const html = await govinfoText(src.id, src.url);
    if (!html) { stats.A.sourcesUnavailable++; continue; }
    stats.A.sourcesScanned++;
    candidates.push(...hearingCandidates(src, html, "A", stats.A));
  }
  for (const f of transcriptFiles()) {
    stats.A.sourcesScanned++;
    stats.A.videoTranscripts = (stats.A.videoTranscripts || 0) + 1;
    candidates.push(...videoCandidates(f, stats.A));
  }
}

if (PASS === "B" || PASS === "both") {
  const q = "(" + TERMS.map((t) => (/^[a-z0-9 '\-]+$/i.test(t) ? '"' + t + '"' : t)).join(" OR ") + ")";
  const chrg = await govSearch("collection:CHRG AND " + q, 3000);
  const crec = await govSearch("collection:CREC AND " + q, 3000);
  stats.B.searchHits = { hearings: chrg.length, crecGranules: crec.length };
  const seen = new Set();
  const hearings = [];
  for (const r of chrg) { if (seen.has(r.packageId) || processedIds.has(r.packageId)) continue; seen.add(r.packageId); hearings.push({ id: r.packageId, url: "https://www.govinfo.gov/content/pkg/" + r.packageId + "/html/" + r.packageId + ".htm", title: r.title, date: r.dateIssued, congress: congressOf(r.packageId), kind: "hearing" }); }
  const granules = [];
  const seenG = new Set();
  for (const r of crec) { if (!r.granuleId || seenG.has(r.granuleId)) continue; seenG.add(r.granuleId); granules.push({ id: r.granuleId, url: "https://www.govinfo.gov/content/pkg/" + r.packageId + "/html/" + r.granuleId + ".htm", title: r.title, date: r.dateIssued, kind: "crec" }); }
  // About one third of the deep-dive effort goes to the current top five: sources naming them go first in that share.
  const names = topFive.map((pid) => pool.get(pid)?.surname || nameParts(PEOPLE[pid]?.n).surname).filter(Boolean);
  const budgetH = Math.ceil(MAX_DEEP * 0.7), budgetC = MAX_DEEP - budgetH;
  // About one third of the deep-dive budget is reserved for sources that name one of the current top five.
  const topQueries = topFive.map((pid) => (PEOPLE[pid]?.n || "").split(/\s+/).pop()).filter(Boolean);
  const topH = new Set(), topC = new Set();
  for (const n of topQueries) {
    for (const r of await govSearch("collection:CHRG AND " + q + " AND \"" + n + "\"", 500)) topH.add(r.packageId);
    for (const r of await govSearch("collection:CREC AND " + q + " AND \"" + n + "\"", 500)) if (r.granuleId) topC.add(r.granuleId);
  }
  const pick = (list, budget, topSet) => {
    const share = Math.round(budget / 3);
    const top = list.filter((x) => topSet.has(x.id)).slice(0, share);
    const topIds = new Set(top.map((x) => x.id));
    const rest = list.filter((x) => !topIds.has(x.id)).slice(0, budget - top.length);
    return [...top.map((x) => ({ ...x, topFiveSource: true })), ...rest];
  };
  const H = pick(hearings, budgetH, topH);
  const C = pick(granules, budgetC, topC);
  stats.B.topFiveSources = { hearings: H.filter((x) => x.topFiveSource).length, crecGranules: C.filter((x) => x.topFiveSource).length, hearingsNamingTopFive: hearings.filter((x) => topH.has(x.id)).length, crecNamingTopFive: granules.filter((x) => topC.has(x.id)).length };
  for (const src of H) {
    const html = await govinfoText(src.id, src.url);
    if (!html) { stats.B.sourcesUnavailable++; continue; }
    stats.B.sourcesScanned++;
    candidates.push(...hearingCandidates(src, html, "B", stats.B));
  }
  for (const src of C) {
    const html = await govinfoText(src.id, src.url);
    if (!html) { stats.B.sourcesUnavailable++; continue; }
    stats.B.sourcesScanned++;
    candidates.push(...crecCandidates(src, html, stats.B));
  }
}

// exact duplicate quotes (same person, same quote ignoring case, whitespace, punctuation) are blocked
const norm = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
// Quotes already on file for this key: curated stance bundles and stated-position rows written by
// migrations (for example PR #2062's review-decision cards). A candidate whose quote contains, or is
// contained in, one of those quotes for the same person is skipped so nothing is duplicated.
const onFile = new Map();
function addOnFile(pid, quote) {
  if (!pid || !quote) return;
  if (!onFile.has(pid)) onFile.set(pid, []);
  onFile.get(pid).push(norm(quote));
}
for (const f of ["politician-stances-core.js", "politician-stances-ext.js", "politician-stances.js"]) {
  const fp = path.join(ROOT, f);
  if (!fs.existsSync(fp)) continue;
  const src = fs.readFileSync(fp, "utf8");
  const marks = [...src.matchAll(/(?:^|[,{])\s*"?([a-z0-9_]+)"?\s*:\s*\[/g)].map((m) => ({ pid: m[1], at: m.index }));
  let k = 0;
  const keyRe = new RegExp("issueKey\"?\\s*:\\s*[\"']" + KEY + "[\"']", "g");
  for (const m of src.matchAll(keyRe)) {
    while (k + 1 < marks.length && marks[k + 1].at < m.index) k++;
    const pid = marks[k]?.pid;
    const seg = src.slice(Math.max(0, m.index - 1500), m.index + 1500);
    for (const qq of seg.matchAll(/(?:text|quote)"?\s*:\s*(['"])((?:\\.|(?!\1).)*)\1/g)) addOnFile(pid, qq[2]);
  }
}
const migDir = path.join(ROOT, "netlify/database/migrations");
for (const f of fs.readdirSync(migDir).filter((f) => f.endsWith(".sql"))) {
  const sql = fs.readFileSync(path.join(migDir, f), "utf8");
  if (!sql.includes("'" + KEY + "'")) continue;
  for (const m of sql.matchAll(/\(\s*'([a-z0-9_]+)',\s*'([a-z0-9_]+)',\s*'(support|oppose|mixed)',\s*'((?:[^']|'')*)'/g)) {
    if (m[2] === KEY) addOnFile(m[1], m[4].replace(/''/g, "'"));
  }
}
let alreadyOnFile = 0;
const alreadyList = [];
candidates = candidates.filter((c) => {
  const list = onFile.get(c.person.pid) || [];
  const n = norm(c.quote);
  const hit = list.find((qq) => qq.length > 20 && (n.includes(qq) || qq.includes(n)));
  if (hit) { alreadyOnFile++; alreadyList.push({ personId: c.person.pid, pass: c.pass, quote: c.quote }); return false; }
  return true;
});
const seenQ = new Set();
const deduped = [];
let exactDupes = 0;
// top five first within each pass so the effort share is visible, order otherwise kept
candidates = [...candidates.filter((c) => topFive.includes(c.person.pid)), ...candidates.filter((c) => !topFive.includes(c.person.pid))];
for (const c of candidates) {
  const k = c.person.pid + "|" + norm(c.quote);
  if (seenQ.has(k)) { exactDupes++; continue; }
  seenQ.add(k);
  deduped.push(c);
}

const cards = deduped.map((c) => ({
  personId: c.person.pid,
  politician: c.person.name,
  issueKey: KEY,
  polarity: c.stance,
  title: titleFor(c.stance),
  quote: c.quote,
  date: c.src.date || null,
  sourceLabel: c.src.kind === "crec" ? "Congressional Record, " + c.src.date : c.src.kind === "video" ? "Video transcript (Gemini), " + (c.src.title || "") : "GovInfo hearing transcript, " + (c.src.title || c.src.id),
  sourceType: c.src.kind === "crec" ? "official floor record (GovInfo CREC)" : c.src.kind === "video" ? "video transcript" : "official hearing transcript (GovInfo CHRG)",
  url: c.src.url,
  lane: c.src.kind === "hearing" ? "govinfo_hearing" : c.src.kind === "video" ? "youtube" : "speech",
  ...(c.src.kind !== "hearing" ? { speaker: c.person.name } : {}),
  backfill: { pass: c.pass, directionFrom: c.dirHow, speakerLabel: c.speakerLabel, topFive: topFive.includes(c.person.pid) },
}));
fs.writeFileSync(path.join(OUT, "cards.json"), JSON.stringify({ key: KEY, terms: TERMS, cards }, null, 2) + "\n");

// gates: local dry run (reads nothing live), then optional preview endpoint dry run
async function gate(list) {
  const results = [];
  const batchSeen = new Map();
  for (let i = 0; i < list.length; i += 200) {
    const chunk = list.slice(i, i + 200);
    const r = await runIntake({ cards: chunk }, { dryRun: true, batchSeen });
    results.push(...r.results);
  }
  return results;
}
const local = await gate(cards);
let preview = null;
if (PREVIEW) {
  const tokenFile = "/home/box/.secrets/pipeline_two_intake_token";
  const token = fs.readFileSync(tokenFile, "utf8").trim();
  preview = [];
  for (let i = 0; i < cards.length; i += 200) {
    const chunk = cards.slice(i, i + 200);
    const res = await fetch(PREVIEW.replace(/\/$/, "") + "/api/pipeline-two/intake?dryRun=1", { method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" }, body: JSON.stringify({ cards: chunk, batch: "new-key-backfill-" + KEY }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { preview.push({ error: res.status, detail: j.error || null }); break; }
    preview.push(...(j.results || []));
  }
}
if (LIVE) { console.error("--live is not used by the research run"); }

function tally(results, list) {
  const t = { A: { cards: 0, published: 0, attached: 0, review: 0, rejected: 0, duplicate: 0 }, B: { cards: 0, published: 0, attached: 0, review: 0, rejected: 0, duplicate: 0 } };
  results.forEach((r, i) => { const p = list[i]?.backfill?.pass || "A"; if (!t[p]) return; t[p].cards++; t[p][r.decision] = (t[p][r.decision] || 0) + 1; });
  return t;
}
const report = {
  key: KEY, terms: TERMS, topFive, processedSources: processed.length, fetchLog, exactDuplicateQuotesBlocked: exactDupes, alreadyOnFileSkipped: alreadyOnFile, alreadyOnFile: alreadyList, onFileQuotesKnown: [...onFile.values()].reduce((a, b) => a + b.length, 0),
  candidates: { A: deduped.filter((c) => c.pass === "A").length, B: deduped.filter((c) => c.pass === "B").length, topFive: deduped.filter((c) => topFive.includes(c.person.pid)).length },
  stats,
  localGates: tally(local, cards),
  previewDryRun: preview && !preview.some((p) => p.error) ? tally(preview, cards) : preview,
};
const merged = cards.map((c, i) => ({ ...c, local: { decision: local[i]?.decision, reasons: local[i]?.reasons }, preview: preview && preview[i] ? { decision: preview[i].decision, reasons: preview[i].reasons } : null }));
fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ report, cards: merged }, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
