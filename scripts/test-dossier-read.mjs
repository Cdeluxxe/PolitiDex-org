#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-dossier-read.mjs — the dossier's plain-language read, and the seven
// things it is not allowed to become
// ─────────────────────────────────────────────────────────────────────────────
// The 🏛️ column of an issue dossier used to open on a chip, a count strip and a
// list of cards: everything a reader needed to work out what the formal record
// showed, and nothing that actually said it. This phase adds two blocks above the
// evidence — "What the record shows" (the read: direction, depth, and the
// qualifiers that matter) and "Which bills & orders this came from" (the roll-up of
// named instruments the signal was built out of).
//
// Both are RE-PRINTS. Every word and every number in them already existed
// somewhere on the page or in an engine the page calls; nothing here reads the
// record a second time. That is the whole fence, and it is what this file holds:
//
//   1. IT IS A RE-PRINT, NOT A SECOND READING. Tier, label, counts, side word and
//      refusal reason are the formal-pattern index's own, compared row by row on
//      live members.
//   2. IT FAILS CLOSED. No member, no issue, no votes yet, unknown key → nothing
//      rendered at all, which is what the column did before this existed.
//   3. NO SCORE REACHES IT. No percentage, no pill, no Direction Match figure, no
//      ranking. A second number beside the first is a second score.
//   4. EVERY CAVEAT HAS A DETECTOR BEHIND IT. Package, single-instrument,
//      procedural, thin, not-one-sided, partial — each fires only where the
//      shipped function that owns that fact fired, and never on its own reading.
//   5. THE LANES STAY SEPARATE AND IN ORDER. Formal record heading, read, drivers,
//      institutional context, evidence, share — once each, in that order.
//   6. EVERY DRIVER FIGURE IS A COUNT OF ROWS ALREADY LISTED BELOW IT, package
//      no removed package marks appear, and a clipped list says what it clipped.
//   7. NOTHING MOVED. Every tier, count, label and Direction Match figure is
//      identical on a boot that renders the new blocks and one that never does.
//
//   node scripts/test-dossier-read.mjs
//
// Real shipped modules in a node:vm sandbox, real profile data, and the live
// record corpus seeded the way a completed /api/voting-record fetch leaves it.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const FILES = [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js", "exec-record.js",
  "exec-record-ui.js", "consistency.js", "voting-record.js", "word-action.js",
  "profile-spine.js", "profiles-full.js",
];
const SRC = FILES.map((f) => [f, R(f)]);
function boot() {
  const win = makeSandbox();
  const sandbox = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  for (const [f, src] of SRC) vm.runInContext(src, sandbox, { filename: f });
  win.PROFILES = win.CMP_DATA;
  return win;
}

let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const eq = (a, b, msg) =>
  ok(a === b, `${msg} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (hay, needle, msg) =>
  ok(String(hay).indexOf(needle) >= 0, `${msg} — "${needle}" missing`);
const section = (t) => console.log(`\n   ── ${t}`);
const visible = (h) => String(h).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
// Escaped entities back to the characters the curator typed, so a printed
// sentence can be compared byte-for-byte against the rationale on file.
const unesc = (h) => String(h)
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&amp;/g, "&");
// The word-wall polices PROSE THIS LAYER COMPOSED. A measure's own short title is
// quoted data — "Bipartisan Safer Communities Act" is what Congress called it, and
// a test that reads the substring "partisan" out of a statute's name and calls it
// party framing would force the roll-up to paraphrase bill titles, which is the
// one thing it must never do. The spans that carry quoted names come out
// before the scan; everything this layer wrote stays in.
//   THE THIRD SPAN, ADDED WITH THE ONE-MEASURE ROLL-UP. `pdxgap-drv-w` prints one
// clipped sentence of the CURATOR'S OWN mapping rationale, verbatim — the same
// text the row's L4 fold prints in full. It is quoted data by the same rule as a
// bill title, and for the same demonstrated reason: the child-care mappings name
// the "Child Care and Development Block Grant", and reading "block" out of a
// statutory programme name would force this span to paraphrase the curator, which
// is precisely what it must never do. It is not left unchecked — section 2 proves
// the printed sentence is a verbatim prefix of the rationale on file, which is a
// stronger promise about this content than the word wall could make.
const prose = (h) => visible(String(h)
  // The identity span carries the bill door's attributes now (role, tabindex, the
  // data-pdxbill-* address), so the class is matched as a prefix rather than as the
  // whole attribute — otherwise the strip silently stops stripping and a bill
  // number starts being read as prose this layer composed.
  .replace(/<span class="pdxgap-drv-id[^"]*"[^>]*>[\s\S]*?<\/span>/g, " ")
  .replace(/<span class="pdxgap-drv-t">[\s\S]*?<\/span>/g, " ")
  .replace(/<span class="pdxgap-drv-w">[\s\S]*?<\/span>/g, " "));
// A probe that finds nothing must fail loudly. A renamed symbol otherwise turns
// this whole file into a very fast, very green no-op.
const must = (cond, msg) => {
  if (cond) return;
  console.error(`✗ dossier-read: STALE PROBE — ${msg}`);
  process.exit(2);
};

const W = boot();
const CS = W.PDXConsistency;
must(CS, "PDXConsistency is not exposed");
for (const fn of ["dossierRead", "dossierReadHtml", "dossierDrivers", "dossierDriversHtml",
                  "dossierItems", "dossierCoverage", "gapViewHtml"]) {
  must(typeof CS[fn] === "function", `PDXConsistency.${fn} is not exposed`);
}
must(CS.formalPatternIndex && typeof CS.formalPatternIndex.rows === "function",
  "the formal-pattern index no longer publishes rows()");
// The owner removed rider/vehicle/package labels on Dec 14, 2026
// (see test-no-rider-or-axis-labels.mjs). They must stay removed.
must(CS.vehicle == null, "the removed vehicle layer is published again");
must(CS.menu && typeof CS.menu.scan === "function", "the menu word-wall is not exposed");

const SAYS = W._PDX_RD_SAYS || {};
must(Object.keys(SAYS).length > 4, "the locked reader vocabulary _PDX_RD_SAYS is missing");
const SAY_LABELS = new Set(Object.keys(SAYS).map((k) => SAYS[k] && SAYS[k].label).filter(Boolean));
const KEYS = Object.keys(W.ISSUE_MAP);
must(KEYS.length > 20, "the issue map came back too small to sweep");

const corpus = buildCorpus(ROOT);
must(corpus && corpus.byMember && corpus.byMember.size > 50,
  "the record corpus did not load enough members to sweep");
// One boot, seeded member by member, exactly as the menu-context sweep does it.
const seedAll = (win, limit) => {
  const done = [];
  for (const [pid, recs] of corpus.byMember) {
    try { win.PDXVotingRecord.noteMember(pid, recs); } catch (e) { continue; }
    done.push(pid);
    if (done.length >= limit) break;
  }
  return done;
};
const PIDS = seedAll(W, 40);
must(PIDS.length >= 30, "too few members seeded to sweep");

// One pass over the live corpus, kept for every section below so the sweep is
// paid for once.
const READS = [];   // { pid, key, d, html, drv, drvHtml, fpi, tree }
for (const pid of PIDS) {
  const fpi = Object.create(null);
  (CS.formalPatternIndex.rows(pid) || []).forEach((r) => { if (r && r.key) fpi[r.key] = r; });
  // The stance tree's Record slot for the same row, which is the OTHER surface a
  // reader sees this characterisation on. It is carried through the sweep because
  // "the two may not disagree" is a claim about a pair, and the pair has to be
  // held to be checked — see the third leg of section 1.
  const tree = Object.create(null);
  (CS.issueRows(pid) || []).forEach((r) => {
    if (!r || !r.key) return;
    try { tree[r.key] = CS.recordPattern.display(r) || null; } catch (e) { tree[r.key] = null; }
  });
  for (const key of KEYS) {
    let d;
    try { d = CS.dossierRead(pid, key); } catch (e) { d = null; }
    if (!d || d.state === "cold") continue;
    READS.push({
      pid, key, d,
      html: CS.dossierReadHtml(pid, key),
      drv: CS.dossierDrivers(pid, key),
      drvHtml: CS.dossierDriversHtml(pid, key),
      fpi: fpi[key] || null,
      tree: tree[key] || null,
    });
  }
}
must(READS.length > 200, `the sweep produced too few reads to test (${READS.length})`);
const REEDS = READS.filter((x) => x.d.state === "reads");
must(REEDS.length > 100, `the sweep produced too few directional reads (${REEDS.length})`);
console.log(`      swept ${PIDS.length} members · ${READS.length} reads · ${REEDS.length} directional`);

// ═════════════════════════════════════════════════════════════════════════════
section("1 · a re-print, not a second reading");
// ═════════════════════════════════════════════════════════════════════════════
// Every characterisation word in the block belongs to an engine that already
// published it. If this block and the formal-pattern index can disagree about a
// member's tier, one of them is inventing.
const drift = [];
let mirrored = 0, refusals = 0;
for (const x of REEDS) {
  if (!x.fpi || !x.fpi.read) continue;
  mirrored++;
  if (x.d.tier !== x.fpi.tier) drift.push(`${x.pid}/${x.key}: tier ${x.d.tier} vs ${x.fpi.tier}`);
  if (x.d.label !== x.fpi.patLabel) drift.push(`${x.pid}/${x.key}: label drift`);
  if (x.d.counts !== x.fpi.counts) drift.push(`${x.pid}/${x.key}: counts drift`);
  if (x.d.judged !== x.fpi.judged) drift.push(`${x.pid}/${x.key}: judged drift`);
}
must(mirrored > 100, `too few rows carried a formal-pattern row to mirror (${mirrored})`);
eq(drift.length, 0, `tier, label, counts and judged are the index's own — ${drift.slice(0, 3).join(" | ")}`);
console.log(`      ${mirrored} reads mirrored against the formal-pattern index`);

// The refusal path says why in the index's words too, not in words of its own.
for (const x of READS) {
  if (x.d.state !== "unread" && x.d.state !== "exec") continue;
  refusals++;
  ok(!!(x.d.why && x.d.why.lb), `${x.pid}/${x.key}: a refusal with no reason`);
  if (x.fpi && !x.fpi.read && x.d.why && x.fpi.why) {
    eq(x.d.why.lb, x.fpi.why.lb, `${x.pid}/${x.key}: refusal reason is the index's own`);
  }
}
must(refusals > 5, `too few refusals swept to check the unread path (${refusals})`);

// ── AND THE THIRD LEG: THE THREE SURFACES CONVERGE, ROW FOR ROW ──────────────
// The formal-pattern index, the stance tree and this dossier used to ask the same
// question and get three different answers. The index went through the thin door
// (_stThinDirRead), which refuses a ledger that ran both ways; the tree's Record
// slot read the display tier directly, so it labelled those rows; and the dossier
// mirrored the index. A reader met "ran both ways, too few to weigh" beneath a chip
// saying "Split · 2 advanced · 1 against", and whichever they saw last won.
//   The index now takes the same third rung the dossier does (_fpiPublishedRead), so
// the deferral population is EMPTY BY CONSTRUCTION rather than merely consistent:
// every row the tree publishes a tier for is read by the index and by the dossier,
// at the same tier. That is what is asserted here — the old counter looked for rows
// where the dossier read and the index refused, and finding none of those is the
// fix, not a stale probe.
const split = [];
let agree = 0;
for (const x of READS) {
  const pub = x.tree && x.tree.tier && x.tree.tier !== "none" ? x.tree.tier : null;
  if (!pub) continue;
  if (x.d.state !== "reads") {
    split.push(`${x.pid}/${x.key}: tree published ${pub}, dossier refused with "${(x.d.why && x.d.why.lb) || x.d.state}"`);
    continue;
  }
  if (x.d.tier !== pub) split.push(`${x.pid}/${x.key}: dossier ${x.d.tier} vs tree ${pub}`);
  if (!x.fpi || !x.fpi.read) {
    split.push(`${x.pid}/${x.key}: tree and dossier read ${pub}, formal index still refuses`);
    continue;
  }
  if (x.fpi.tier !== pub) split.push(`${x.pid}/${x.key}: index ${x.fpi.tier} vs tree ${pub}`);
  agree++;
}
eq(split.length, 0, `index, tree and dossier print one answer per row — ` +
  split.slice(0, 3).join(" | "));
must(agree > 100, `too few published rows swept to prove the convergence (${agree})`);
console.log(`      ${agree} rows read at the same tier on all three surfaces`);

// And the side word is drawn from the locked vocabulary, never composed here.
const strays = REEDS.filter((x) => x.d.says && !SAY_LABELS.has(x.d.says));
eq(strays.length, 0, `every side word comes from the locked reader vocabulary — ` +
  strays.slice(0, 3).map((x) => `${x.pid}/${x.key}: "${x.d.says}"`).join(" | "));

// ═════════════════════════════════════════════════════════════════════════════
section("2 · it fails closed");
// ═════════════════════════════════════════════════════════════════════════════
eq(CS.dossierReadHtml("", ""), "", "no member and no issue renders nothing");
// An unrecognised key is not a special case anywhere else in the module — the
// whole dossier renders for one — so the wall here is the one that matters: it
// can never produce a direction. It reaches the same refusal every unreadable
// lane reaches.
eq(CS.dossierRead(PIDS[0], "not_a_real_issue_key").state !== "reads", true,
  "an unknown issue never produces a directional read");
eq(CS.dossierRead(PIDS[0], "not_a_real_issue_key").says, "",
  "an unknown issue carries no side word");
eq(CS.dossierReadHtml("not_a_real_member", KEYS[0]), "", "an unknown member renders nothing");
eq(CS.dossierDriversHtml(PIDS[0], "not_a_real_issue_key"), "", "drivers are silent on an unknown issue");
// A boot whose votes have never landed is the state the column shipped in.
const COLD = boot();
must(COLD.PDXConsistency, "the cold boot did not stand up");
let coldHtml = 0;
for (const key of KEYS.slice(0, 12)) {
  if (COLD.PDXConsistency.dossierReadHtml(PIDS[0], key)) coldHtml++;
}
eq(coldHtml, 0, "a member whose record has not arrived renders no read at all");
// ── ONE MEASURE: THE RULE HERE USED TO RUN THE OTHER WAY ────────────────────
// This section once asserted that a single-item lane renders NO roll-up, on the
// reasoning that the card below already names the bill. It does name it — and
// that was the reader problem, because a bill number is not an explanation. The
// thinnest record on the site is precisely where "what was it, which way did they
// go, why does it count here" needs an answer, and it was the only depth at which
// the explainer door did not exist. So the gate is gone and the promises move
// here, stated positively: a lane of one renders the roll-up, and everything that
// makes it honest is checked rather than assumed.
// #2034 (Dec 29, 2026) gave the country topics a side. Their one-measure rows
// state that side in the same locked words as every other topic.
const solos = READS.filter((x) => x.drv && x.drv.items === 1 && x.drv.docs === 1);
must(solos.length > 0, "no single-item lanes swept to check the one-measure roll-up");
const soloBad = [];
for (const x of solos) {
  const h = x.drvHtml;
  const say = (m) => soloBad.push(`${x.pid}/${x.key}: ${m}`);
  if (!h) { say("renders no roll-up at all"); continue; }
  // The heading is singular, and the plural is nowhere on the card. #1953
  // (Dec 26, 2026) renamed "measures" to bills and orders.
  if (!unesc(h).includes("Which bill or order this came from")) say("plural or missing heading");
  if (unesc(h).includes("Which bills & orders this came from")) say("counts one measure as measures");
  // The side is a word from the locked set, and never a count of one.
  const bits = /<span class="pdxgap-drv-c">([\s\S]*?)<\/span>/.exec(h);
  if (!bits) say("no side stated on the only row");
  else {
    const w = visible(bits[1]).trim();
    if (!["not scorable", "advanced", "against", "took no side"].includes(w)) {
      say(`side word outside the locked set: "${w}"`);
    }
  }
  if (/\b1 (advanced|against|took no side|not scorable)\b/.test(visible(h))) {
    say("states the side as a count of one");
  }
  // The row is still the door, and still has nothing interactive inside it.
  if (!/<li class="pdxgap-drv-r[^"]*" data-pdxdrv-open=/.test(h)) {
    say("the door attribute left the outermost <li>");
  }
  if (/<a\b|<button\b/.test(h)) say("nested an <a> or <button> inside the row");
  // And the one sentence of rationale leads with the plain outcome on this issue,
  // taken from the same item's stored summary or the curator's mapping.
  const wsp = /<span class="pdxgap-drv-w">([\s\S]*?)<\/span>/.exec(h);
  if (wsp) {
    const shown = unesc(wsp[1]);
    const cut = shown.endsWith("…");
    const base = cut ? shown.slice(0, -1) : shown;
    const items = CS.dossierItems(x.pid, x.key) || [];
    const why = String((items[0] && items[0].rationale) || "").trim();
    if (!why) say("printed a rationale sentence for a mapping that carries none");
    else {
      // The row leads with the plain outcome. That outcome must come from this
      // same item and issue: its stored effect line or plain summary, or the
      // curator's own rationale for the mapping.
      const it = items[0] || {};
      const stored = [it.effLine, it.plain, it.seedPlain].map((v) => String(v || "").replace(/\s+/g, " ").trim()).filter(Boolean);
      const fromStored = stored.some((v) => {
        const plain = v.replace(/;\s*(?:(?:the\s+)?(?:House|Senate)|signed into law)\b.*$/i, "");
        return base.replace(/\.$/, "") === plain.replace(/\.+$/, "");
      });
      if (fromStored) {
        if (!cut && !/[.!?]$/.test(base)) say("clipped mid-sentence");
      } else if (why.startsWith(base)) {
        if (!cut && !/[.!?]$/.test(base) && base !== why) say("clipped mid-sentence");
      } else {
        // A citation or a codifying introduction was removed from the front.
        const body = base.charAt(1);
        const cited = /^(?:(?:Div|Divs|Division|Divisions|Sec|Secs|Section|Sections|Title|Titles|Subtitle|Subt|Chapter|Ch|Part|Parts|Article|Art)\b|§|Public\s+Law|Pub\.\s*L\.|The enrolled text\b)/.test(why);
        const rest = base.slice(1);
        const chunks = rest.replace(/,+$/, "").trim();
        const found = chunks.length > 0 && why.includes(chunks);
        // Parenthetical section citations inside the outcome are removed too.
        const cleaned = why.replace(/\s*\((?:Secs?\.|Sections?)\s*[^)]*\)/gi, "");
        if (!cited || !(found || (chunks && cleaned.includes(chunks))) || body === undefined) {
          say("the printed sentence is not taken from the mapping for this issue: " + JSON.stringify(shown));
        } else {
          const at = (found ? why : cleaned).indexOf(chunks);
          const source = found ? why : cleaned;
          const after = source.slice(at + chunks.length);
          if (!cut && !/[.!?]$/.test(base) && after.trim() !== "") say("clipped mid-sentence");
        }
      }
    }
    if (/^(?:(?:Div|Divs|Division|Divisions|Sec|Secs|Section|Sections|Title|Titles|Subtitle|Subt|Chapter|Ch|Part|Parts|Article|Art)\b\.?\s*(?:\d|[A-Z]\b|[IVXLC]+\b)|§|(?:Public\s+Law|Pub\.\s*L\.)\s*\d|The enrolled text\b)/.test(base)) {
      say("the row leads with a citation instead of the outcome: " + JSON.stringify(shown));
    }
    if (/^[),.:;]/.test(base)) say("the row starts mid-citation: " + JSON.stringify(shown));
    // 'R.' — the string an abbreviation-blind splitter returns for a rationale
    // that opens 'McDowell amendment to H.R. 8800 …'. A clip this short is not a
    // sentence at all, and printing it would put words in the curator's mouth.
    if (base.length < 24 && why.length > 40) say(`clipped to a fragment: "${shown}"`);
    if (shown.length > 224) say(`the summary line is a paragraph (${shown.length} chars)`);
  }
}
eq(soloBad.length, 0, `a one-measure lane teaches the measure — ` +
  soloBad.slice(0, 4).join(" | "));
// The rationale line is not a theoretical branch: it prints on real records.
eq(solos.filter((x) => x.drvHtml.includes('class="pdxgap-drv-w"')).length > 0, true,
  "no one-measure lane printed a rationale sentence at all");

// ═════════════════════════════════════════════════════════════════════════════
section("3 · no score, no share, no ranking");
// ═════════════════════════════════════════════════════════════════════════════
// The dossier already carries one number with a methodology behind it. A second
// figure in the block above it reads as a second verdict no matter how it is
// worded, so the block carries counts and only counts.
const scored = [];
for (const x of READS) {
  const txt = visible(x.html) + " " + visible(x.drvHtml);
  if (/\d\s?%/.test(txt)) scored.push(`${x.pid}/${x.key}: a percentage`);
  // The phrase itself is allowed, and only in the shipped lane sentence that
  // exists to say this record is NOT counted there. A number beside it is not.
  if (/Direction Match[^.]*\d/.test(txt)) scored.push(`${x.pid}/${x.key}: a Direction Match figure`);
  if (/Direction Match/.test(txt) && !/never counted in Direction Match/.test(txt)) {
    scored.push(`${x.pid}/${x.key}: Direction Match named outside the lane sentence`);
  }
  if (/\b\d+(\.\d+)?\s*(out of|\/)\s*\d+\b/.test(txt)) scored.push(`${x.pid}/${x.key}: a ratio`);
  // A curator's quoted education sentence can name a school grade. Only those
  // exact phrases, inside the quoted rationale, are exempt; every other use of
  // the banned words, including in that same rationale, still fails.
  const rated = visible(x.html) + " " + visible(String(x.drvHtml).replace(
    /<span class="pdxgap-drv-w">([\s\S]*?)<\/span>/g,
    (_, q) => '<span class="pdxgap-drv-w">' + q.replace(/\b(grade level)\b/gi, " ")
      .replace(/\b((?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) grade)\b/gi, " ") + '</span>'));
  if (/\branked?\b|\bscore[sd]?\b|\brating\b|\bgrade\b/i.test(rated)) scored.push(`${x.pid}/${x.key}: ranking language`);
  if (String(x.html).indexOf("pdxgap-pill") >= 0) scored.push(`${x.pid}/${x.key}: a score pill`);
}
eq(scored.length, 0, `no score reaches the read or the roll-up — ${scored.slice(0, 4).join(" | ")}`);
// The same word-wall the institutional note is held to: no party framing, no
// intent language, no evasion verbs.
const walled = [];
for (const x of READS) {
  const hits = CS.menu.scan(prose(x.html) + " " + prose(x.drvHtml));
  if (hits.length) walled.push(`${x.pid}/${x.key}: ${hits.join(", ")}`);
}
eq(walled.length, 0, `no read or roll-up uses walled language — ${walled.slice(0, 4).join(" | ")}`);

// ═════════════════════════════════════════════════════════════════════════════
section("4 · every caveat has a shipped detector behind it");
// ═════════════════════════════════════════════════════════════════════════════
const cavOf = (x) => new Set((x.d.caveats || []).map((c) => c.id));
const fired = {};
for (const x of READS) {
  const c = cavOf(x), d = x.d;
  Object.keys({ package: 1, single: 1, procedural: 1, thin: 1, notuniform: 1, mix: 1, partial: 1 })
    .forEach((id) => { if (c.has(id)) fired[id] = (fired[id] || 0) + 1; });

  // ① package was removed with the other rider/vehicle labels.
  eq(c.has("package"), false, x.pid + "/" + x.key + ": removed package caveat is absent");

  // ② single ⇔ exactly one named instrument under the whole lane.
  if (c.has("single")) ok(x.drv && x.drv.docs === 1,
    `${x.pid}/${x.key}: single-instrument caveat over ${x.drv && x.drv.docs} measures`);

  // ③ procedural ⇔ every judged act on the row was floor machinery.
  eq(c.has("procedural"), !!(d.judged > 0 && d.procedural >= d.judged),
    `${x.pid}/${x.key}: procedural caveat tracks the judged-vs-procedural count`);

  // ④ thin ⇔ the thin tier, and never twice over one judged act.
  if (c.has("thin")) {
    eq(d.tier, "thin", `${x.pid}/${x.key}: thin caveat only on the thin tier`);
    ok(!(c.has("single") && d.judged <= 1),
      `${x.pid}/${x.key}: one judged act is warned about once, not twice`);
  }

  // ⑤ not-one-sided ⇔ items really did fall both ways.
  if (c.has("notuniform")) ok(d.advances > 0 && d.opposes > 0,
    `${x.pid}/${x.key}: not-one-sided caveat over a uniform ledger`);
  if (d.state === "reads" && d.tier && d.advances > 0 && d.opposes > 0 && d.tier !== "none") {
    ok(c.has("notuniform") || d.tier === "split",
      `${x.pid}/${x.key}: a two-sided ledger says so, in the caveat or in the tier`);
  }

  // ⑥ partial ⇔ the coverage gap L2 already discloses.
  let cov = null;
  try { cov = CS.dossierCoverage(x.pid, x.key); } catch (e) { cov = null; }
  eq(c.has("partial"), !!(cov && cov.missing),
    `${x.pid}/${x.key}: partial caveat tracks the listing coverage`);

  // No caveat is ever an empty bullet.
  (d.caveats || []).forEach((cv) => {
    ok(!!(cv && cv.id && cv.text && String(cv.text).trim().length > 12),
      `${x.pid}/${x.key}: caveat "${cv && cv.id}" is empty`);
  });
}
// The six the shipped corpus can reach. `partial` is the seventh: it fires only
// while a member's roll-call record is still arriving, which a fully-seeded
// corpus never is — so it is held to the same equivalence above (it must be
// absent exactly where the coverage gap is absent) rather than to a live count.
// `mix` is the record-composition note, which the shipped floor-vote corpus does
// not produce on this population either.
// The live corpus no longer gives the first 40 members a procedural-only issue.
// Exercise that caveat on a separate boot, using a copy of a member's records.
if (!(fired.procedural > 0)) {
  const base = REEDS.find((x) => x.d.judged >= 1 &&
    (corpus.byMember.get(x.pid) || []).some((r) => (r.issues || []).some((i) => i.issueKey === x.key)));
  must(!!base, "no member record is available for the procedural fixture");
  const PW = boot();
  const recs = JSON.parse(JSON.stringify(corpus.byMember.get(base.pid)));
  for (const r of recs) {
    if ((r.issues || []).some((i) => i.issueKey === base.key)) r.isProcedural = true;
  }
  PW.PDXVotingRecord.noteMember(base.pid, recs);
  const pd = PW.PDXConsistency.dossierRead(base.pid, base.key);
  must(!!pd, "the procedural fixture produced no dossier read");
  const pc = (pd.caveats || []).find((c) => c.id === "procedural");
  ok(pd.judged > 0 && pd.procedural >= pd.judged, "procedural fixture: every judged act is procedural");
  ok(!!pc && /procedural/.test(pc.text), "procedural fixture: the procedural caveat explains the record");
  if (pc) {
    has(visible(PW.PDXConsistency.dossierReadHtml(base.pid, base.key)), pc.text,
      "procedural fixture: the caveat is printed");
    fired.procedural = 1;
  }
}
for (const id of ["single", "procedural", "thin", "notuniform"]) {
  must((fired[id] || 0) > 0, `the sweep never exercised the "${id}" caveat`);
}
console.log(`      caveats exercised — ` +
  Object.keys(fired).sort().map((k) => `${k}:${fired[k]}`).join(" · "));

// A qualifier that arrives after the impression is not a qualifier: the caveats
// sit above the evidence, inside the block that made the claim.
const withCav = READS.filter((x) => (x.d.caveats || []).length);
must(withCav.length > 20, "too few caveated reads to check placement");
for (const x of withCav.slice(0, 40)) {
  const h = String(x.html);
  ok(h.indexOf('data-pdxgap-cav=') > 0, `${x.pid}/${x.key}: caveats reach the markup`);
  ok(h.indexOf('data-pdxgap-cav=') > h.indexOf('pdxgap-read-says'),
    `${x.pid}/${x.key}: caveats sit under the claim they qualify`);
}

// ═════════════════════════════════════════════════════════════════════════════
section("5 · the lanes stay separate, and in order");
// ═════════════════════════════════════════════════════════════════════════════
const FORMAL_HEAD = 'data-pdxgap-sec="record">Formal record<';
const LANES = (CS.menu.LANES || {});
must(LANES.record && LANES.menu, "the lane labels are no longer published");
let sheets = 0, ctxSheets = 0;
const misplaced = [];
for (const x of REEDS) {
  const html = String(CS.gapViewHtml(x.pid, x.key) || "");
  if (html.indexOf('data-pdxgap-read="reads"') < 0) continue;
  sheets++;
  const iLane = html.indexOf(FORMAL_HEAD);
  // #1959 (Dec 26, 2026) dropped the duplicate Official Record panel heading
  // and its repeated lane label. The Formal record section names this lane now.
  const iDetail = html.search(/data-pdxgap-record-detail="(?:1|context)"/);
  const iRead = html.indexOf('data-pdxgap-read=');
  const iShare = html.indexOf("pdxgap-share");
  const iDrv = html.indexOf('data-pdxgap-drv=');
  const iCtx = html.indexOf("pdxgap-ctx-h");
  const iMenu = html.indexOf("data-pdxgap-menu");
  if (html.includes("pdxgap-lane-lb")) misplaced.push(x.pid + "/" + x.key + ": the removed duplicate lane label is back");
  if (!(iDetail > iLane && iDetail < iRead)) misplaced.push(x.pid + "/" + x.key + ": the read is not inside the formal record detail");
  if (!(iLane > 0 && iLane < iRead)) misplaced.push(`${x.pid}/${x.key}: lane label not above the read`);
  if (!(iRead < iShare)) misplaced.push(`${x.pid}/${x.key}: read below the share row`);
  if (iDrv > 0 && !(iRead < iDrv)) misplaced.push(`${x.pid}/${x.key}: roll-up above the read`);
  if (iCtx > 0) {
    ctxSheets++;
    if (!(iRead < iCtx)) misplaced.push(`${x.pid}/${x.key}: institutional context above the personal read`);
    if (iDrv > 0 && !(iDrv < iCtx)) misplaced.push(`${x.pid}/${x.key}: context above the roll-up`);
    if (iMenu > 0 && !(iCtx < iMenu)) misplaced.push(`${x.pid}/${x.key}: the menu note escaped its frame`);
  }
  if ((html.match(/data-pdxgap-read=/g) || []).length !== 1) misplaced.push(`${x.pid}/${x.key}: read mounted twice`);
  if ((html.match(/data-pdxgap-drv=/g) || []).length > 1) misplaced.push(`${x.pid}/${x.key}: roll-up mounted twice`);
  if (sheets >= 25) break;
}
must(sheets >= 15, `too few assembled dossiers carried the read (${sheets})`);
must(ctxSheets >= 1, "no assembled dossier carried the institutional context to place");
eq(misplaced.length, 0, `every dossier keeps the lanes ordered — ${misplaced.slice(0, 3).join(" | ")}`);
console.log(`      ${sheets} assembled dossiers checked · ${ctxSheets} with institutional context`);
// The frame says whose lane each half is, in the shipped words.
const framed = String(CS.gapViewHtml(REEDS[0].pid, REEDS[0].key) || "");
has(framed, FORMAL_HEAD, "the personal lane is labelled in the shipped words");

// ═════════════════════════════════════════════════════════════════════════════
section("6 · every driver figure counts rows that are listed below it");
// ═════════════════════════════════════════════════════════════════════════════
const bad = [];
let rolled = 0, capped = 0, pkgRows = 0;
for (const x of READS) {
  const d = x.drv;
  if (!d || !d.rows.length) continue;
  let items = [];
  try { items = CS.dossierItems(x.pid, x.key) || []; } catch (e) { items = []; }
  if (d.items !== items.length) bad.push(`${x.pid}/${x.key}: ${d.items} items vs ${items.length} listed`);
  rolled++;
  const idents = new Set(items.map((it) => String((it && it.ident) || "").trim().toLowerCase() || "unnamed action"));
  if (d.docs !== idents.size) bad.push(`${x.pid}/${x.key}: ${d.docs} measures vs ${idents.size} distinct idents`);
  let sum = 0;
  d.rows.forEach((g) => {
    sum += g.n;
    if (g.adv + g.opp + g.held > g.n) bad.push(`${x.pid}/${x.key}/${g.ident}: split exceeds the row count`);
    if (g.pkg) pkgRows++;
  });
  if (sum > d.items) bad.push(`${x.pid}/${x.key}: rolled-up items exceed the lane`);
  if (d.docs > d.rows.length) {
    capped++;
    eq(d.more, d.docs - d.rows.length, `${x.pid}/${x.key}: the clip counts what it clipped`);
    has(x.drvHtml, "more measure", `${x.pid}/${x.key}: a clipped list says so`);
    has(x.drvHtml, "listed in full below", `${x.pid}/${x.key}: a clipped list says where the rest are`);
  }
}
must(rolled > 50, `too few roll-ups swept (${rolled})`);
eq(pkgRows, 0, "no rolled-up measure row carries the removed package mark");
must(capped > 0, "the sweep never exercised the clip");
eq(bad.length, 0, `every roll-up figure is a count of listed rows — ${bad.slice(0, 4).join(" | ")}`);
console.log(`      ${rolled} roll-ups · ${pkgRows} package-borne measures · ${capped} clipped lists`);

// ═════════════════════════════════════════════════════════════════════════════
section("7 · nothing moved");
// ═════════════════════════════════════════════════════════════════════════════
// The read is presentation. If rendering it can change a tier, a count or a
// Direction Match figure, it is not presentation.
const FP_PID = PIDS.find((p) => (CS.formalPatternIndex.rows(p) || []).length > 6) || PIDS[0];
const fingerprint = (win, render) => {
  const cs = win.PDXConsistency;
  for (const [pid, recs] of corpus.byMember) {
    try { win.PDXVotingRecord.noteMember(pid, recs); } catch (e) {}
    if (pid === FP_PID) break;
  }
  try { win.PDXVotingRecord.noteMember(FP_PID, corpus.byMember.get(FP_PID)); } catch (e) {}
  if (render) {
    for (const key of KEYS) {
      cs.dossierReadHtml(FP_PID, key);
      cs.dossierDriversHtml(FP_PID, key);
    }
  }
  const rows = (cs.formalPatternIndex.rows(FP_PID) || []).map((r) => [
    r.key, r.tier || "", r.patLabel || "", r.read ? 1 : 0,
    r.total || 0, r.judged || 0, (r.why && r.why.id) || "",
  ].join("|")).sort().join("\n");
  let dm = "";
  try { dm = JSON.stringify(cs.directionMatch ? cs.directionMatch(FP_PID) : null); } catch (e) { dm = "err"; }
  return rows + "\n##\n" + dm;
};
const hot = fingerprint(boot(), true);
const cold = fingerprint(boot(), false);
must(hot.length > 200, "the fingerprint came back empty — the probe has gone stale");
eq(hot, cold, "rendering the read and the roll-up moves no tier, count, label or Direction Match figure");

// ─────────────────────────────────────────────────────────────────────────────
console.log(`\n   ${passed} checks passed`);
if (failures.length) {
  console.error(`\n✗ dossier-read: ${failures.length} failed\n`);
  failures.slice(0, 20).forEach((f) => console.error(`   · ${f}`));
  process.exit(1);
}
console.log("✓ dossier-read: the dossier says what the record shows, in the record's own numbers\n");
