#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-newly-elected-state-legislative-stated-2026-wave4.mjs — stated positions
// for the Alaska, Montana, South Dakota, Vermont and Utah State Senate and State
// House members elected November 3, 2026 on seats whose district board already
// exists. Same shape as the Tennessee, Maine, Nebraska, Rhode Island and Idaho
// wave (scripts/test-newly-elected-state-legislative-stated-2026-wave3.mjs).
// ─────────────────────────────────────────────────────────────────────────────
// db/newly-elected-state-legislative-stated-2026-11-wave4.json names the winners
// the roster held as candidate rows with no stance entries, each on a seat with
// a board, and politician-stances.js (regenerated into politician-stances-ext.js)
// files each one's own published positions on existing issue keys, marked
// claim:'campaign'. Vermont districts are named ("Grand Isle", "Rutland-9") and
// Alaska Senate districts are lettered, so each record carries the roster's
// district as written and the board file(s) that seat already had.
//
// WHAT THIS SUITE PROVES:
//   1. THE SET: every member in the defined set below is on the roster, sits on
//      a seat whose board exists, and holds stated positions (support / oppose)
//      on existing issue keys, each sourced from the campaign page the record
//      names and marked a campaign claim, not a vote. Every key is in the issue
//      register and in the related-issues map. The five states are new to these
//      waves.
//   2. THE DRAWER'S STATED LINE: for every one of those positions the drawer
//      prints "Stated: Supports|Opposes", and the related-issues block lists a
//      related stated issue as "<issue>: supports · no record".
//   3. WHERE THIS CONFLICTS: a reader on the opposite side of a related pair
//      gets a conflicts line naming both issues, the member's stated side and
//      the reader's side, and the drawer prints it.
//   4. NOTHING ELSE MOVED: every other person's stance entries, the core chunk,
//      the roster, the related-issues map, the drawer code, the routes and the
//      documents are byte-identical to the base; the sitemap lists the set's
//      person pages. No precached file changed, so the shell does not move; no
//      migration.
//
//   node scripts/test-newly-elected-state-legislative-stated-2026-wave4.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { DECLARED_STANCE_PASSES, swCodeOnly, withoutWave5RosterRows, relatedIssuesMapOnly, gapFillKeys, declaredPin, withoutHeroCrawl, withoutDeclaredRelatedIssues } from "./v103-chrome-seams.mjs";
import { withoutAccountabilityVocab } from "./v103-chrome-seams.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
// The commit this pass was built on.
const BASE_REV = "a1e6b97";
const BASE = (f) => {
  try { return execFileSync("git", ["show", `${BASE_REV}:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); }
  catch { return null; }
};
const BASE_LS = () => {
  try { return execFileSync("git", ["ls-tree", "--name-only", BASE_REV], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean); }
  catch { return null; }
};

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const section = (t) => console.log(`   ── ${t}`);

// The defined set: at least these newly elected state legislators carry stated positions.
const ALASKA = ["kathy_simpler", "lisa_keller"];
const MONTANA = ["margaret_mitchell", "jim_riley", "michelle_bianco"];
const SOUTH_DAKOTA = ["adam_bair", "ali_horsted", "june_copperstad"];
const VERMONT = ["jeff_haylon", "phoebe_tucker", "kim_gleason", "hannah_sessions"];
const UTAH = ["iva_williams"];
const SET = ALASKA.concat(MONTANA, SOUTH_DAKOTA, VERMONT, UTAH);
// Members whose stated positions include a pair the related-issues map holds,
// so a conflicts line is reachable on stated positions alone.
const CONFLICT_SET = ["kathy_simpler", "margaret_mitchell", "jim_riley", "adam_bair", "ali_horsted", "june_copperstad", "jeff_haylon", "phoebe_tucker", "kim_gleason", "hannah_sessions", "iva_williams"];
const EARLIER = ["mi", "co", "nv", "mn", "tn", "me", "ne", "ri", "id"];

const REC = JSON.parse(R("db/newly-elected-state-legislative-stated-2026-11-wave4.json"));
const FILES = [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js",
  "exec-record.js", "exec-record-ui.js", "consistency.js", "voting-record.js",
  "word-action.js", "profile-spine.js", "profiles-full.js", "issue-colors.js",
  "related-issues.js",
];
function boot() {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const f of FILES) {
    try { vm.runInContext(R(f), ctx, { filename: f }); } catch (e) { win.__err = `${f}: ${e.message}`; }
  }
  win.PROFILES = win.CMP_DATA;
  return win;
}
const stanceData = (src) => { const w = {}; w.window = w; vm.runInContext(src, vm.createContext(w)); return w.ISSUE_STANCE_DATA || {}; };
const text = (h) => String(h || "").replace(/<span class="pdxri-ico"[^>]*>[^<]*<\/span> /g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const block = (h) => (/<div class="pdxri pdxri-drawer"[\s\S]*?<\/ul><\/div>/.exec(h) || [""])[0];
const lines = (h) => [...block(h).matchAll(/<li class="pdxri-item"[\s\S]*?<\/li>/g)].map((m) => text(m[0]));
const WORD = { support: "supports", oppose: "opposes" };
const SAYS = { support: "Stated: Supports", oppose: "Stated: Opposes" }; // the drawer header chip (v542)
const OTHER = { support: "oppose", oppose: "support" };

// The core stance chunk with the people a LATER declared stance pass moved set
// aside (v103-chrome-seams.mjs): their cards are that pass's product, pinned by
// its own suite. Every other person's entries still compare byte for byte.
const coreSansLater = (src) => {
  if (src == null) return src;
  const own = DECLARED_STANCE_PASSES.findIndex((d) => d.pass === "newly_elected_state_legislative_stated_nov2026_wave4");
  const later = new Set(DECLARED_STANCE_PASSES.slice(own + 1).flatMap((d) => d.pids));
  const w = {}; w.window = w; vm.runInContext(String(src), vm.createContext(w));
  const t = w.ISSUE_STANCE_DATA || {};
  return JSON.stringify(Object.keys(t).filter((p) => !later.has(p)).map((p) => [p, t[p]]));
};
const win = boot();
if (win.__err) failures.push(`boot: ${win.__err}`);
const RI = win.PDXRelatedIssues, CS = win.PDXConsistency, MAP = RI && RI.MAP;
const lbl = (k) => String(win.ISSUE_MAP[k].label).replace(/^[^A-Za-z0-9]+/, "").trim();
const S = win.ISSUE_STANCE_DATA;

// ═════════════════════════════════════════════════════════════════════════════
// These winners took office on January 1, 2027 on the same seats. They retain
// their recorded campaign positions. Every other row keeps its original check.
const SEATED_2027 = {
  iva_williams: {"seat": "ut-statehouse-42", "name": "Iva Williams", "office": "Utah State Representative", "state": "UT District 42", "district": null},
};

section("1 · the defined set holds stated positions on existing issue keys");
// ═════════════════════════════════════════════════════════════════════════════
{
  const recPids = (REC.members || []).map((m) => m.pid);
  for (const pid of SET) ok(recPids.includes(pid), `${pid} is not in db/newly-elected-state-legislative-stated-2026-11-wave4.json`);
  ok(SET.length >= 13, "the defined set shrank");
  // Five states beyond the nine earlier waves covered.
  const states = new Set((REC.members || []).map((m) => m.seat.split("-")[0]));
  ok(states.size === 5 && !EARLIER.some((s) => states.has(s)), `the wave covers ${[...states].join(", ")}`);
  eq(JSON.stringify([...states].sort()), JSON.stringify([...REC.states].sort()), "the record's states do not match its members");
  // No member of this wave was already in an earlier wave.
  for (const f of ["db/newly-elected-state-legislative-stated-2026-11.json", "db/newly-elected-state-legislative-stated-2026-11-wave2.json",
    "db/newly-elected-state-legislative-stated-2026-11-wave3.json"]) {
    const prev = (JSON.parse(R(f)).members || []).map((m) => m.pid);
    for (const pid of SET) ok(!prev.includes(pid), `${pid} is already in ${f}`);
  }
  // Everyone considered and left out carries a reason and no stance entries.
  for (const l of REC.leftOut || []) {
    ok(typeof l.reason === "string" && l.reason.length > 20, `${l.pid}: left out with no reason`);
    ok(!(l.pid in S), `${l.pid}: left out but holds stance entries`);
    ok(!SET.includes(l.pid), `${l.pid}: both left out and in the set`);
  }
  // Only State Senate and State House seats, each with a board that already exists.
  for (const m of REC.members || []) {
    ok(/^[a-z]{2}-state(senate|house)-\d+$/.test(m.seat || ""), `${m.pid}: not a state legislative seat (${m.seat})`);
    const short = String(m.seat).replace("statesenate", "sd").replace("statehouse", "hd");
    ok(Array.isArray(m.boards) && m.boards.length >= 1, `${m.pid}: no board named for ${m.seat}`);
    for (const b of m.boards || []) {
      ok(b === `district-${short}.html` || b.startsWith(`district-${short}-p`), `${m.pid}: ${b} is not a board for ${m.seat}`);
      ok(existsSync(join(ROOT, b)), `${m.pid}: no existing board ${b}`);
      ok(BASE(b) != null || BASE_LS() == null, `${m.pid}: the board ${b} was opened by this pass`);
    }
    const p = win.CMP_DATA[m.pid] || {};
    const seated2027 = SEATED_2027[m.pid];
    if (seated2027) {
      ok(seated2027.seat === m.seat && p.state === seated2027.state && (p.district ?? null) === seated2027.district,
        m.pid + ": the seated roster row is not on " + m.seat);
    } else {
      ok(p.state && m.office.indexOf(p.state) === 0 && String(p.district) === String(m.district), `${m.pid}: the roster row is not on ${m.seat} (${m.district})`);
    }
    if (seated2027) {
      ok(p.candidate === false && p.termStart === "2027-01-01" && !p.termEnd && p.office === seated2027.office,
        m.pid + ": the roster row is not the officeholder seated on January 1, 2027 for this chamber");
    } else {
      ok(p.candidate === true && /State (Senate|House)/.test(p.office || "") && (/statesenate/.test(m.seat) === /State Senate/.test(p.office)), `${m.pid}: the roster row is not a candidate row for this chamber`);
    }
    ok(/^https:\/\//.test(m.source || ""), `${m.pid}: no campaign source`);
    for (const e of S[m.pid] || []) eq(e.source && e.source.url, m.source, `${m.pid} × ${e.issueKey}: not sourced from the campaign page the record names`);
  }
  const ext = stanceData(R("politician-stances-ext.js"));
  const src = stanceData(R("politician-stances.js"));
  for (const m of REC.members || []) {
    const pid = m.pid, list = S[pid] || [];
    ok(!!win.CMP_DATA[pid], `${pid} is not on the roster`);
    ok(/^https:\/\//.test(m.raceCall || ""), `${pid} has no race-call source`);
    ok(list.length >= 1, `${pid} has no stated positions`);
    ok(JSON.stringify(ext[pid]) === JSON.stringify(src[pid]), `${pid}: the ext chunk is not regenerated from politician-stances.js`);
    const keys = list.map((e) => e.issueKey);
    eq(keys.length, new Set(keys).size, `${pid} files two entries on one key`);
    // The gap-fill pass (db/newly-elected-state-legislative-gap-fill-2026-11.json)
    // appends its claims after the wave's own cards.
    eq(JSON.stringify(keys), JSON.stringify(gapFillKeys(pid, m.issueKeys)), `${pid}: the record's issue keys do not match the data`);
    for (const e of list) {
      ok(!!win.ISSUE_MAP[e.issueKey], `${pid}: ${e.issueKey} is not an existing issue key`);
      ok(Array.isArray(MAP && MAP[e.issueKey]), `${pid}: ${e.issueKey} is not in the related-issues map`);
      ok(e.issueStance === "support" || e.issueStance === "oppose", `${pid} × ${e.issueKey}: stance is not support/oppose`);
      eq(e.claim, "campaign", `${pid} × ${e.issueKey}: not marked a campaign claim`);
      ok(e.source && /^https:\/\//.test(e.source.url || "") && e.source.label, `${pid} × ${e.issueKey}: no source`);
      ok(typeof e.text === "string" && e.text.length > 20 && e.text.length <= 240, `${pid} × ${e.issueKey}: text missing or too long`);
      ok(!/\bequity\b|utah[- ]first/i.test(e.text + " " + e.topic), `${pid} × ${e.issueKey}: equity or Utah-first wording`);
    }
    const pm = win._polPositionMap(pid, win.CMP_DATA[pid]) || {};
    for (const e of list) eq(pm[e.issueKey] && pm[e.issueKey].stance, e.issueStance, `${pid} × ${e.issueKey}: the stance map does not publish the stated position`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
section("2 · the drawer's stated line reads the new positions");
// ═════════════════════════════════════════════════════════════════════════════
{
  let related = 0;
  for (const pid of SET) {
    const list = S[pid] || [];
    for (const e of list) {
      const h = CS.gapViewHtml(pid, e.issueKey) || "";
      ok(h.includes(SAYS[e.issueStance]), `${pid} × ${e.issueKey}: the drawer does not print "${SAYS[e.issueStance]}"`);
      const ln = lines(h);
      for (const o of list) {
        if (o === e || !(MAP[e.issueKey] || []).includes(o.issueKey)) continue;
        ok(ln.includes(`${lbl(o.issueKey)}: ${WORD[o.issueStance]} · no record`),
          `${pid} × ${e.issueKey}: the related line for ${o.issueKey} does not read stated — ${JSON.stringify(ln)}`);
        related++;
      }
    }
  }
  ok(related >= CONFLICT_SET.length * 2, `too few related stated lines (${related})`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("3 · a stance against a stated position produces a conflicts line");
// ═════════════════════════════════════════════════════════════════════════════
{
  for (const pid of CONFLICT_SET) {
    const list = S[pid] || [];
    let hit = false;
    for (const e of list) {
      const o = list.find((x) => x !== e && (MAP[e.issueKey] || []).includes(x.issueKey));
      if (!o) continue;
      // The reader stands against the related issue's stated position only.
      win.PDXStanceSides = { list: () => [{ key: o.issueKey, position: OTHER[o.issueStance], priority: "medium" }] };
      const c = (RI.conflictsFor(pid, win.CMP_DATA[pid], e.issueKey) || []).find((x) => x.bKey === o.issueKey);
      if (!ok(!!c, `${pid} × ${e.issueKey} · ${o.issueKey}: no conflicts line`)) continue;
      eq(RI.conflictText(c), `${lbl(e.issueKey)} and ${lbl(o.issueKey)}: on ${lbl(o.issueKey)} they ${o.issueStance}; you ${OTHER[o.issueStance]}.`,
        `${pid} × ${e.issueKey} · ${o.issueKey}: the line does not name both issues, the stated side and the reader's`);
      eq(c.sides[0].how, "stated", `${pid}: the conflict is not read from the stated position`);
      const h = CS.gapViewHtml(pid, e.issueKey) || "";
      ok(h.includes(`data-pdxri-cf="${o.issueKey}"`), `${pid} × ${e.issueKey}: the drawer does not print the conflicts line`);
      // A reader on the same side gets no conflict.
      win.PDXStanceSides = { list: () => [{ key: o.issueKey, position: o.issueStance, priority: "medium" }] };
      eq((RI.conflictsFor(pid, win.CMP_DATA[pid], e.issueKey) || []).length, 0, `${pid} × ${e.issueKey}: an agreeing reader still gets a conflict`);
      hit = true;
      break;
    }
    ok(hit, `${pid}: no stated pair reached the conflicts check`);
  }
  delete win.PDXStanceSides;
}

// ═════════════════════════════════════════════════════════════════════════════
section("4 · nothing else moved; no new route or gate; no shell move, no migration");
// ═════════════════════════════════════════════════════════════════════════════
{
  const base = BASE("politician-stances.js");
  if (base == null) {
    console.log("     (no git baseline — byte-identity checks skipped)");
  } else {
    const before = stanceData(base), after = stanceData(R("politician-stances.js"));
    for (const pid of SET) ok(!(pid in before), `${pid} already had stance entries at the base`);
    const others = Object.keys(before);
    // A LATER declared stance pass may add a card to someone already here; that
    // card is the later pass's product, pinned by its own suite.
    const laterMoved = new Set(DECLARED_STANCE_PASSES.slice(DECLARED_STANCE_PASSES.findIndex((d) => d.pass === "newly_elected_state_legislative_stated_nov2026_wave4") + 1).flatMap((d) => d.pids));
    ok(others.filter((pid) => !laterMoved.has(pid)).every((pid) => JSON.stringify(before[pid]) === JSON.stringify(after[pid])), "another person's stance entries changed");
    // People a LATER declared stance pass added (v103-chrome-seams.mjs) are that
    // pass's product, pinned by its own suite.
    const own = DECLARED_STANCE_PASSES.findIndex((d) => d.pass === "newly_elected_state_legislative_stated_nov2026_wave4");
    const later = new Set(DECLARED_STANCE_PASSES.slice(own + 1).flatMap((d) => d.pids));
    eq(Object.keys(after).filter((pid) => !later.has(pid) || pid in before || SET.includes(pid)).length, others.length + SET.length, "a person other than the set was added");
    for (const f of ["politician-stances-core.js", "cmp-data.js", "cmp-data-detail.js", "related-issues.js", "consistency.js",
      "stance-sides.js", "my-stances.js", "voting-record.js", "person.html", "index.html", "issue.html", "ballot.html", "netlify.toml", "_redirects"]) {
      const b = BASE(f);
      let now = null; try { now = R(f); } catch { /* absent */ }
      // The accountability stances pass's declared vocabulary (v103-chrome-seams.mjs) is that pass's product.
      now = withoutAccountabilityVocab(f, now);
      // A later pass's declared roster block (wave 5) is that pass's product.
      if (f === "cmp-data.js") now = withoutWave5RosterRows(now);
      if (f === "related-issues.js") { eq(relatedIssuesMapOnly(withoutDeclaredRelatedIssues(now)), relatedIssuesMapOnly(b), `${f}: the related-issues map changed`); continue; }
      if (f === "politician-stances-core.js") { eq(coreSansLater(now), coreSansLater(b), `${f} changed`); continue; }
      // consistency.js, index.html and netlify.toml: once only declared later
      // revisions (v103-chrome-seams.mjs) moved them since the base, they pin to HEAD.
      if (f === "index.html") { eq(withoutHeroCrawl(now), withoutHeroCrawl(declaredPin(BASE_REV, f, ROOT)), `${f} changed outside the generated record strip`); continue; }
      if (f === "consistency.js" || f === "netlify.toml") { eq(now, declaredPin(BASE_REV, f, ROOT), `${f} changed`); continue; }
      eq(now, b, `${f} changed`);
    }
    const ls = BASE_LS();
    if (ls) {
      const htmlNow = readdirSync(ROOT).filter((f) => f.endsWith(".html")).sort();
      const htmlBase = ls.filter((f) => f.endsWith(".html")).sort();
      eq(htmlNow.length, htmlBase.length, "a document was added or removed");
      const fnDir = join(ROOT, "netlify/functions");
      let fnNow = []; try { fnNow = readdirSync(fnDir); } catch { /* none */ }
      let fnBase = [];
      try { fnBase = execFileSync("git", ["ls-tree", "--name-only", `${BASE_REV}:netlify/functions`], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean); } catch { /* none */ }
      eq(fnNow.sort().join(","), fnBase.sort().join(","), "a function (route) was added or removed");
    }
  }
  // No precached file changed: politician-stances-core.js (the precached chunk)
  // is byte-identical, and politician-stances-ext.js and sitemap.xml are runtime
  // entries. So the shell does not move and nothing is migrated.
  const sw = R("sw.js");
  const pre = (sw.match(/^  '\/[^']*',$/gm) || []).map((l) => l.slice(4, -2));
  ok(pre.includes("politician-stances-core.js"), "fixture: the precache list");
  ok(!pre.includes("politician-stances-ext.js") && !pre.includes("sitemap.xml"), "a file this pass changed is precached");
  const baseSw = BASE("sw.js");
  if (baseSw != null) {
    // A later pass may move the shell for its own precached file; the worker
    // code and the precache list still compare.
    eq(swCodeOnly(sw), swCodeOnly(declaredPin(BASE_REV, "sw.js", ROOT)), "sw.js changed although no precached file did");
    eq(coreSansLater(R("politician-stances-core.js")), coreSansLater(BASE("politician-stances-core.js")), "the precached stance chunk changed");
  }
  const sm = R("sitemap.xml");
  for (const pid of SET) ok(sm.includes(`<loc>https://politidex.fyi/p/${pid}</loc>`), `${pid}: the sitemap does not list the person page`);
  let migs = []; try { migs = readdirSync(join(ROOT, "netlify/database/migrations")); } catch { /* none */ }
  for (const f of migs) ok(declaredPin(BASE_REV, `netlify/database/migrations/${f}`, ROOT) != null || f === "20261205000000_seed_exec_actions_wave14.sql" /* the later Trump–Massie pass, gated by test-exec-seed.mjs */, `${f}: a migration this pass added`);
}

if (failures.length) {
  console.error(`\n✗ newly-elected state legislative stated (wave 4): ${failures.length} failure(s)\n  - ` + failures.slice(0, 40).join("\n  - "));
  process.exit(1);
}
console.log(`✓ newly-elected state legislative stated (wave 4): all ${passed} assertions passed`);
