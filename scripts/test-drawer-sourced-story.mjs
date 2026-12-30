#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// test-drawer-sourced-story.mjs — the issue drawer tells a sourced story
// ─────────────────────────────────────────────────────────────────────────────
// The drawer used to open on status chips and score context before the reader
// knew what the issue was, with a full-width "Share this" bar between the
// verdict and the record. It now runs, top to bottom:
//
//   1. HEADER ROW — issue title, stated position (the stance store's one entry,
//      with its chips) and the record verdict ("No pattern yet" when there is no
//      word to print) in one row. A small share icon sits in the corner.
//   2. THE ISSUE IN ONE SENTENCE — ISSUE_MAP[key].chip, word for word.
//   3. POSITION — the stance signal.
//   4. FORMAL RECORD — the existing record, opening on the for / against
//      tally, then the vote table and notes (moved above the connections).
//   5. CONNECTIONS AND EVIDENCE — the related-issues lines, Where this
//      conflicts, then one block per source behind the stance. Evidence is
//      absent when there is none; never a placeholder.
//   6. SHARE — a quiet text button at the foot. The old bar is gone.
//
// Checked on the real corpus, under both vocabularies the four pages load
// (alignment-tool.js on the homepage and ballot page, issue-map.js on the
// person and issue pages), plus fixtures for sources, Locker items and the
// conflicts section, and the shell bump.
//
//   node scripts/test-drawer-sourced-story.mjs
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const R = (f) => readFileSync(join(ROOT, f), "utf8");

let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m}\n      got:  ${JSON.stringify(a)}\n      want: ${JSON.stringify(b)}`);

const BASE = (vocab) => [
  "cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", vocab,
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js",
  "exec-record.js", "exec-record-ui.js", "consistency.js", "voting-record.js",
  "word-action.js", "profile-spine.js", "profiles-full.js", "issue-colors.js",
  "related-issues.js", "share-anywhere.js",
];
const corpus = buildCorpus(ROOT);

function boot(opts = {}) {
  const win = makeSandbox();
  const ctx = vm.createContext(win);
  win.PROFILES = win.CMP_DATA;
  const files = BASE(opts.vocab || "alignment-tool.js").concat(opts.locker ? ["profile-locker.js"] : []);
  for (const f of files) {
    try { vm.runInContext(R(f), ctx, { filename: f }); } catch (e) { win.__err = (win.__err || "") + `${f}: ${e.message}; `; }
    if (f === "state-senate-stances.js" && opts.cards) opts.cards(win);
  }
  win.PROFILES = win.CMP_DATA;
  for (const [pid, recs] of corpus.byMember) {
    try { win.PDXVotingRecord.noteMember(pid, recs); } catch { /* not a member */ }
  }
  return win;
}

// Section markers, in the order the drawer must print them.
const M = {
  icon: 'data-pdxgap-share="icon"',
  header: 'data-pdxgap-sec="header"',
  sentence: 'data-pdxgap-sec="sentence"',
  signal: 'data-pdxgap-sec="connections"',
  related: 'class="pdxri pdxri-drawer"',
  conflicts: 'class="pdxri-conflicts"',
  evidence: 'data-pdxgap-sec="evidence"',
  record: 'data-pdxgap-sec="record"',
  text: 'data-pdxgap-share="text"',
};
const ORDER = ["header", "sentence", "signal", "record", "related", "conflicts", "evidence", "text"];
function orderFaults(h, tag) {
  const out = [];
  let last = -1, lastName = "";
  for (const k of ORDER) {
    const i = h.indexOf(M[k]);
    if (i < 0) continue;
    if (h.indexOf(M[k], i + 1) >= 0 && k !== "related") out.push(`${tag}: ${k} printed twice`);
    if (i < last) out.push(`${tag}: ${k} sits before ${lastName}`);
    last = i; lastName = k;
  }
  // The vote table and every formal-record part sit after the record marker.
  const rec = h.indexOf(M.record);
  for (const r of ['data-pdxlg-tally="1"', '<table class="pdxlg-t">', 'class="pdxgap-how"', 'class="pdxgap-sides']) {
    const i = h.indexOf(r);
    if (i >= 0 && i < rec) out.push(`${tag}: ${r} sits above the formal record`);
  }
  return out;
}
// The header block: from the start to the end of the identity strip.
const headOf = (h) => h.slice(0, Math.max(0, h.indexOf(M.sentence) >= 0 ? h.indexOf(M.sentence) : h.indexOf(M.record)));
const hrowOf = (h) => { const i = h.indexOf(M.header); const j = h.indexOf('<div class="pdxgap-id">', i); return i >= 0 ? h.slice(i, j > i ? j : undefined) : ""; };
const text = (h) => String(h || "").replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const SAMPLE = ["lee", "schiff", "trump", "ryan_arbon", "warren", "cruz", "romney", "ocasio_cortez", "sanders", "mcconnell"];

// ── 1 · order on the real corpus, under both vocabularies ──────────────────
for (const [vocab, pages] of [["alignment-tool.js", "homepage, ballot"], ["issue-map.js", "person, issue"]]) {
  const win = boot({ vocab });
  if (win.__err) failures.push(`boot (${vocab}): ${win.__err}`);
  const CS = win.PDXConsistency;
  let sheets = 0, withEv = 0, ledger = 0, chipN = 0;
  for (const pid of SAMPLE) {
    if (!win.CMP_DATA[pid]) continue;
    for (const r of CS.issueRows(pid) || []) {
      const h = CS.gapViewHtml(pid, r.key) || "";
      if (!h) continue;
      sheets++;
      const tag = `${pages} · ${pid} × ${r.key}`;
      orderFaults(h, tag).forEach((f) => failures.push(f));
      ok(h.indexOf(M.header) >= 0, `${tag}: no header row`);
      ok(h.indexOf(M.record) >= 0, `${tag}: no formal record section`);
      // Header row: title, then stance (if any), then the verdict — together.
      const row = hrowOf(h);
      ok(/class="pdxgap-title/.test(row), `${tag}: the title is not in the header row`);
      const s = CS.statedStance(pid, r.key);
      if (s) ok(row.indexOf(`data-pdx-stance="${r.key}"`) >= 0, `${tag}: the stated position is not in the header row`);
      // The chip reads "Stated:", never "Campaign position:", "Says:" or "Said:".
      if (s) {
        ok(/Stated: (Supports|Opposes|Mixed)/.test(text(row)), `${tag}: the header chip does not read "Stated:"`);
        ok(!/Campaign position:/.test(row), `${tag}: the header still reads "Campaign position:"`);
        ok(!/\bSays: |\bSaid:/.test(text(row)), `${tag}: the header still reads "Says:" / "Said:"`);
        chipN++;
      }
      ok(/class="pdxlg-find"|class="pdxgap-rel-hero"|class="pdxdv-rel"|data-pdxgap-nopat="1"/.test(row), `${tag}: no verdict (or No pattern yet) in the header row`);
      ok((h.match(/data-pdx-stance="/g) || []).length <= 1, `${tag}: the stance element is printed twice`);
      // The sentence is the register's line, word for word.
      const chip = win.ISSUE_MAP[r.key] && win.ISSUE_MAP[r.key].chip;
      if (chip) {
        const m = /<(?:p|a)\b[^>]*data-pdxgap-sec="sentence"[^>]*>([^<]*)<\/(?:p|a)>/.exec(h);
        eq(m && text(m[1]), text(chip.replace(/&/g, "&amp;")), `${tag}: the issue sentence is not the register's line`);
        ok(m && /\bpdxgap-sumchip\b/.test(m[0]), `${tag}: the issue sentence is not a topic chip`);
      } else ok(h.indexOf(M.sentence) < 0, `${tag}: a sentence printed for a key with no register line`);
      // Signal only with a stance.
      ok(!!s === (h.indexOf(M.signal) >= 0), `${tag}: the stance signal does not follow the stance store`);
      // Share: icon in the header, text at the foot, no old bar.
      ok(headOf(h).indexOf(M.icon) >= 0 && h.indexOf(M.icon) === h.lastIndexOf(M.icon), `${tag}: the share icon is not in the header, once`);
      ok(h.indexOf('<div class="pdxgap-h pdxgap-h2">') === 0, `${tag}: the drawer does not open on the header`);
      ok(h.lastIndexOf(M.text) > h.lastIndexOf('class="pdxgap-foot"'), `${tag}: the text share is not at the bottom`);
      ok(!/pdxsa-block|pdxsa-wrap-block|>Share this<|class="pdxsa-hint"/.test(h), `${tag}: the full-width Share this bar is still there`);
      if (h.indexOf(M.evidence) >= 0) withEv++;
      if (h.indexOf('data-pdxlg-tally="1"') >= 0) ledger++;
    }
  }
  ok(sheets > 50, `${vocab}: only ${sheets} drawers rendered`);
  ok(ledger > 5, `${vocab}: only ${ledger} ledger drawers — the formal-record order is untested`);
  ok(withEv > 5, `${vocab}: only ${withEv} drawers carried evidence`);
  ok(chipN > 20, `${vocab}: only ${chipN} drawers carried a stance chip`);
  console.log(`   ${vocab}: ${sheets} drawers · ${ledger} with a vote table · ${withEv} with evidence`);
}

// ── 1b · the four pages load the drawer and its readers ─────────────────────
for (const [page, vocab] of [["index.html", "alignment-tool.js"], ["person.html", "issue-map.js"], ["issue.html", "issue-map.js"], ["ballot.html", "alignment-tool.js"]]) {
  const doc = R(page).replace(/<!--[\s\S]*?-->/g, "");
  for (const f of ["consistency.js", "related-issues.js", vocab]) {
    ok(new RegExp(`<script[^>]+src="/?${f.replace(/\./g, "\\.")}`).test(doc), `${page} does not load ${f}`);
  }
}

// ── 2 · a stance with a sources array renders one block per source ──────────
{
  const PID = "ryan_arbon", KEY = "housing_build";
  const win = boot({
    cards: (w) => {
      w.ISSUE_STANCE_DATA[PID].push({
        topic: "Fixture", pos: "support", issueKey: KEY, issueStance: "support", text: "Fixture stance text.",
        source: { label: "Single source", url: "https://example.org/single" },
        sources: [
          { label: "First source", url: "https://example.org/one", excerpt: "First excerpt behind the stance." },
          { label: "Second source", url: "https://example.org/two", summary: "Second summary behind the stance." },
          { label: "Not a link", url: "javascript:alert(1)", excerpt: "never printed" },
        ],
      });
    },
  });
  const CS = win.PDXConsistency;
  const s = CS.statedStance(PID, KEY);
  ok(s && s.side === "support" && s.source === "curated", "fixture: the sources card is not the stated stance");
  const h = CS.gapViewHtml(PID, KEY) || "";
  orderFaults(h, "sources fixture").forEach((f) => failures.push(f));
  const ev = (/<section class="pdxgap-ev"[\s\S]*?<\/section>/.exec(h) || [""])[0];
  ok(ev, "a stance with a sources array prints no evidence section");
  const items = [...ev.matchAll(/<li class="pdxgap-ev-item"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  eq(items.length, 2, "one block per linked source");
  ok(/First excerpt behind the stance\.[\s\S]*href="https:\/\/example\.org\/one"[\s\S]*First source ↗/.test(items[0] || ""), "the first block lacks its excerpt then link");
  ok(/Second summary behind the stance\.[\s\S]*href="https:\/\/example\.org\/two"[\s\S]*Second source ↗/.test(items[1] || ""), "the second block lacks its summary then link");
  ok(!/javascript:|never printed|example\.org\/single/.test(ev), "a non-link source, or the superseded single source, was printed");
  ok(h.indexOf(M.evidence) > h.indexOf(M.signal) && h.indexOf(M.evidence) > h.indexOf(M.record), "evidence does not sit below the formal record");
}

// ── 3 · a promoted Locker stance, and a Locker item behind a curated one ─────
{
  const win = boot({ locker: true });
  const CS = win.PDXConsistency, L = win.PDXProfileLocker;
  ok(L && typeof L.ingest === "function", "profile-locker.js did not load");
  const rs = CS.statedStance("lee", "lands_preserve");
  ok(!rs, "fixture: Lee already has a stance on Protect Public Lands");
  const kp = CS.statedStance("lee", "lands_keep_public");
  L.ingest({ items: { lee: [
    { headline: "Lee backs protecting wild places", issueKey: "lands_preserve",
      source: { label: "Locker source A", url: "https://example.org/locker-a" },
      pipeline: { position: "support", confidence: 0.92, excerpt: "We should protect these wild places for our grandchildren." } },
    { headline: "Lee on keeping lands public", issueKey: "lands_keep_public",
      source: { label: "Locker source B", url: "https://example.org/locker-b" },
      pipeline: { position: kp && kp.side, confidence: 0.95, excerpt: "A statement on the same side as the card." } },
    { headline: "Lee on the other side", issueKey: "lands_keep_public",
      source: { label: "Locker source C", url: "https://example.org/locker-c" },
      pipeline: { position: kp && kp.side === "support" ? "oppose" : "support", confidence: 0.95, excerpt: "Other side." } },
  ] } });
  const ps = CS.statedStance("lee", "lands_preserve");
  ok(ps && ps.source === "pipeline", "the Locker item did not promote a stance");
  const h = CS.gapViewHtml("lee", "lands_preserve") || "";
  orderFaults(h, "locker fixture").forEach((f) => failures.push(f));
  ok(/Pipeline-sourced/.test(hrowOf(h)), "the header row lost the Pipeline-sourced chip");
  ok(/Stronger signal/.test(hrowOf(h)), "the header row lost the Stronger signal chip");
  ok(/Stated: Supports/.test(text(hrowOf(h))) && !/\bSaid:/.test(text(hrowOf(h))),
    "a pipeline stance in the header does not read \u201cStated: Supports\u201d");
  const ev = (/<section class="pdxgap-ev"[\s\S]*?<\/section>/.exec(h) || [""])[0];
  ok(/data-pdxgap-ev="locker"[\s\S]*We should protect these wild places[\s\S]*href="https:\/\/example\.org\/locker-a"/.test(ev),
    "the promoted Locker stance does not render its item's excerpt and link");
  // Curated stance + a Locker item on the same side: the item backs it; the other side does not.
  const h2 = CS.gapViewHtml("lee", "lands_keep_public") || "";
  const ev2 = (/<section class="pdxgap-ev"[\s\S]*?<\/section>/.exec(h2) || [""])[0];
  ok(/example\.org\/locker-b/.test(ev2) && /A statement on the same side/.test(ev2), "a matching Locker item does not back the curated stance");
  ok(!/example\.org\/locker-c/.test(ev2), "a Locker item stating the other side was printed as evidence");
}

// ── 4 · no sources → no evidence section, and no placeholder ───────────────
{
  const win = boot();
  const CS = win.PDXConsistency;
  const s = CS.statedStance("lee", "lands_keep_public");
  ok(s && !s.url, "fixture: Lee's Keep Public Lands Public stance now carries a link; pick another");
  const h = CS.gapViewHtml("lee", "lands_keep_public") || "";
  ok(h.indexOf(M.evidence) < 0 && !/pdxgap-ev/.test(h), "a stance with no sources printed an evidence section");
  ok(!/>Evidence</.test(h), "an evidence heading or placeholder printed with nothing behind it");
  const h2 = CS.gapViewHtml("lee", "lands_preserve") || "";
  ok(!CS.statedStance("lee", "lands_preserve") && h2.indexOf(M.evidence) < 0, "a drawer with no stance printed evidence");
  ok(h2.indexOf(M.signal) < 0, "a drawer with no stance printed a stance signal");
}

// ── 4b · the flagstone record: Talarico × Tackle the Cost of Living ─────────
{
  const PID = "james_talarico", KEY = "cost_living";
  for (const vocab of ["alignment-tool.js", "issue-map.js"]) {
    const win = boot({ vocab });
    const CS = win.PDXConsistency;
    const cards = (win.ISSUE_STANCE_DATA[PID] || []).filter((c) => c.issueKey === KEY);
    eq(cards.length, 1, `${vocab}: Talarico has one cost-of-living card`);
    const c = cards[0] || {};
    eq(c.position, "support", "the flagstone record's position");
    eq(c.status, "active", "the flagstone record's status");
    eq((c.sources || []).length, 2, "the flagstone record has two sources");
    for (const [i, x] of (c.sources || []).entries()) {
      ok(x && typeof x.type === "string" && x.type.trim(), `flagstone source ${i}: type`);
      ok(x && "date" in x && (x.date === null || /^\d{4}-\d{2}-\d{2}$/.test(x.date)), `flagstone source ${i}: date`);
      ok(x && /^https:\/\//.test(x.link || ""), `flagstone source ${i}: link`);
      ok(x && typeof x.excerpt === "string" && x.excerpt.trim(), `flagstone source ${i}: excerpt`);
      ok(x && ["strong", "weak", "mention"].includes(x.weight), `flagstone source ${i}: weight`);
    }
    ok((c.sources || []).some((x) => x.date === "2026-11-03" && /victory speech/.test(x.type)), "the Nov 3 victory speech is a source");
    ok((c.sources || []).some((x) => /jamestalarico\.com\/issue\//.test(x.link)), "the campaign issue page is a source");
    const s = CS.statedStance(PID, KEY);
    ok(s && s.side === "support" && s.source === "curated", `${vocab}: the record is not Talarico's stated stance`);
    const h = CS.gapViewHtml(PID, KEY) || "";
    orderFaults(h, "flagstone").forEach((f) => failures.push(f));
    ok(/Stated: Supports/.test(text(hrowOf(h))), `${vocab}: Talarico's header does not read "Stated: Supports"`);
    const ev = (/<section class="pdxgap-ev"[\s\S]*?<\/section>/.exec(h) || [""])[0];
    const items = [...ev.matchAll(/<li class="pdxgap-ev-item"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
    // The victory speech is filed as a mention, and a mention is not a statement
    // of the position, so the stated evidence (and its source count) lists only
    // the campaign issue page.
    const shown = (c.sources || []).filter((x) => x.weight !== "mention");
    eq(shown.length, 1, "one non-mention source on the flagstone record");
    eq(items.length, shown.length, `${vocab}: Talarico's drawer shows one evidence block (the mention is left out)`);
    for (const [i, x] of shown.entries()) {
      const it = items[i] || "";
      ok(/<p class="pdxgap-ev-sum">[^<]+<\/p>/.test(it), `${vocab}: evidence block ${i} has no excerpt`);
      ok(text(it).includes(text(x.excerpt).replace(/\s+/g, " ").slice(0, 30)), `${vocab}: evidence block ${i} is not its source's excerpt`);
      ok(it.includes(`href="${x.link}"`), `${vocab}: evidence block ${i} does not link its source`);
    }
  }
  // Every other Talarico card is untouched: no `sources` array, no status field.
  // The ground-truth stated positions (each tagged `groundTruth`, pinned by
  // scripts/test-stance-ground-truth-live-store.mjs) are filed in the same
  // locked schema on purpose and are set aside here.
  const win = boot();
  for (const c of win.ISSUE_STANCE_DATA.james_talarico || []) {
    if (c.issueKey === "cost_living" || c.groundTruth) continue;
    // public_schools and gun_safety now cite his own campaign pages (the Public
    // Schools & Teacher Pay card is filed under public_schools).
    if (c.issueKey === "public_schools" || c.issueKey === "gun_safety") {
      const expected = c.issueKey === "public_schools"
        ? "https://jamestalarico.com/issue/public-education/"
        : "https://jamestalarico.com/issue/public-safety-justice/";
      eq(c.source && c.source.url, expected, "Talarico " + c.issueKey + ": campaign source");
      eq(JSON.stringify((c.sources || []).map((x) => x.link)), JSON.stringify([expected]), "Talarico " + c.issueKey + ": campaign evidence");
      ok(!c.status && !c.position, "Talarico " + c.issueKey + ": no status or position field was added");
      const CS = win.PDXConsistency;
      const stated = CS.statedStance("james_talarico", c.issueKey);
      const list = stated ? (CS.statedStanceSources("james_talarico", c.issueKey, stated) || []) : [];
      eq(JSON.stringify(list.map((e) => e.url)), JSON.stringify([expected]), "Talarico " + c.issueKey + ": stated sources are exactly the campaign page");
      continue;
    }
    ok(!c.sources && !c.status && !c.position, `Talarico ${c.issueKey}: an untouched card gained record fields`);
  }
  const w2 = boot({ vocab: "issue-map.js" });
  for (const w of [win, w2]) {
    const vocab = w === win ? "alignment-tool.js" : "issue-map.js";
    for (const [key, url] of [
      ["public_schools", "https://jamestalarico.com/issue/public-education/"],
      ["gun_safety", "https://jamestalarico.com/issue/public-safety-justice/"],
    ]) {
      const cards = (w.ISSUE_STANCE_DATA.james_talarico || []).filter((c) => c.issueKey === key);
      eq(cards.length, 1, vocab + ": Talarico " + key + " has one card");
      const h = w.PDXConsistency.gapViewHtml("james_talarico", key) || "";
      const ev = (/<section class="pdxgap-ev"[\s\S]*?<\/section>/.exec(h) || [""])[0];
      ok(ev.includes('href="' + url + '"'), vocab + ": Talarico " + key + ": drawer evidence links his campaign page");
      ok(!h.includes("ballotpedia.org/James_Talarico"), vocab + ": Talarico " + key + " drawer no longer links Ballotpedia");
    }
  }
}

// ── 5 · Where this conflicts keeps its place ───────────────────────────────
{
  const win = boot();
  const CS = win.PDXConsistency;
  const pm = win._polPositionMap("lee", win.CMP_DATA.lee) || {};
  const kp = pm.lands_keep_public && pm.lands_keep_public.stance;
  win.PDXStanceSides = { list: () => [{ key: "lands_keep_public", position: kp === "support" ? "oppose" : "support", priority: "medium" }] };
  const h = CS.gapViewHtml("lee", "lands_preserve") || "";
  const c0 = h.indexOf(M.conflicts), at = h.indexOf(M.related);
  ok(c0 > 0, "the conflicts section did not print when the rules are met");
  ok(at >= 0 && c0 > at, "the conflicts section is not after the related-issues lines");
  ok(c0 > h.indexOf(M.record) && c0 > h.indexOf('data-pdxlg-tally="1"'), "the conflicts section is not below the record");
  orderFaults(h, "conflicts").forEach((f) => failures.push(f));
}

// ── 6 · wiring and the shell ───────────────────────────────────────────────
{
  const cs = R("consistency.js"), sw = R("sw.js");
  ok(!/text: 'Share this' \}/.test(cs), "the full-width Share this bar is still in consistency.js");
  ok(/_rcShareHtml\(pid, issueKey, \{ block: true \}\)/.test(cs), "the 🏛️ column lost its own share");
  ok(/v540 - [\s\S]*?MIGRATION COST: none/.test(sw), "the shell's v540 note is missing or does not say no migration");
  ok(Number((sw.match(/const CACHE_VERSION = 'v(\d+)'/) || [])[1]) >= 540, "the shell did not move for the drawer");
  ok(/v541 - [\s\S]*?MIGRATION COST: none/.test(sw), "the shell's v541 note is missing or does not say no migration");
  ok(Number((sw.match(/const CACHE_VERSION = 'v(\d+)'/) || [])[1]) >= 541, "the shell did not move for the chip wording");
  ok(/_GAP_STANCE_LEAD = 'Stated:'/.test(cs), "the drawer's stance lead is not \u201cStated:\u201d");
  ok(!/Campaign position:/.test(cs), "consistency.js still carries \u201cCampaign position:\u201d");
  ok(/v542 - [\s\S]*?MIGRATION COST: none/.test(sw), "the shell's v542 note is missing or does not say no migration");
  ok(Number((sw.match(/const CACHE_VERSION = 'v(\d+)'/) || [])[1]) >= 542, "the shell did not move for the Stated: chip");
  ok(!sw.includes("  '/consistency.js',\n"), "consistency.js is runtime-cached, not on the v622 gateway-only precache");
}


// ── 1c · the issue sentence is a coloured door to the issue file ───────────
// Under the person, the register line is a topic chip in the issue's family
// colour. When PDXIssueFamily can build the address it is an <a href="/i/<key>">
// (with the pid so the file can offer a way back). Text stays escaped. Without
// the family table the chip still paints, but stays an inert <p>.
{
  const win = boot({ vocab: "issue-map.js" });
  vm.runInContext(R("pdx-issue-family.js"), win, { filename: "pdx-issue-family.js" });
  const h = win.PDXConsistency.gapViewHtml("cox", "water") || "";
  const m = /<(?:p|a)\b[^>]*data-pdxgap-sec="sentence"[^>]*>([^<]*)<\/(?:p|a)>/.exec(h);
  ok(!!m, "water drawer: the issue sentence is present");
  eq(m && text(m[1]), "Conserve water and protect rivers and lakes", "water drawer: the chip text is the register line");
  ok(m && m[0].startsWith("<a "), "water drawer: the sentence is a link when the family table is present");
  ok(m && /href="\/i\/water/.test(m[0]), "water drawer: the sentence links to the /i/water issue page");
  ok(m && /\bpdxc-ic\b/.test(m[0]) && /--pdx-ic:/.test(m[0]), "water drawer: the chip carries the issue family colour");
  ok(/class="pdxgap-brand"/.test(h) && /politidex-wordmark-360\.png/.test(h),
    "water drawer: the wordmark opens the header, top left");
  ok(h.indexOf("pdxgap-brand") < h.indexOf("pdxgap-id"), "water drawer: the wordmark precedes the identity strip");
  // Fail-closed: no family table, still a coloured chip, not a guessed href.
  const bare = boot({ vocab: "issue-map.js" });
  const h2 = bare.PDXConsistency.gapViewHtml("cox", "water") || "";
  const m2 = /<(?:p|a)\b[^>]*data-pdxgap-sec="sentence"[^>]*>/.exec(h2);
  ok(m2 && m2[0].startsWith("<p "), "water drawer: without the family table the sentence stays an inert <p>");
  ok(m2 && /\bpdxc-ic\b/.test(m2[0]), "water drawer: the chip still carries the issue colour when unlinked");
  ok(!/href="\/i\//.test(m2[0]), "water drawer: no guessed issue href when the family table is absent");
}

if (failures.length) {
  console.error(`✗ ${failures.length} failure(s), ${passed} passed`);
  for (const f of failures.slice(0, 60)) console.error("  - " + f);
  process.exit(1);
}
console.log(`✓ issue drawer tells a sourced story — ${passed} checks passed`);
