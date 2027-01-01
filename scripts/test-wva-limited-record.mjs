#!/usr/bin/env node
/**
 * test-wva-limited-record.mjs — a small record is shown, labelled, never hidden
 * ─────────────────────────────────────────────────────────────────────────────
 * Word vs Action used to show nothing for a profile with 1-2 tested items. Colt's
 * call: count what is on the record, show the result, and say how small it is.
 *
 *   1. THE FULL READ IS UNTOUCHED. Floors are still 3 items / 4 weight, `pct` and
 *      `publishable` are what they were, and read()'s serialized shape has no new key.
 *   2. A LIMITED RECORD EXISTS ONLY WITH 1+ TESTED ITEMS, never while loading, and
 *      never alongside a full read. Nothing tested stays ungraded.
 *   3. IT USES THE SAME ARITHMETIC (directionPct over the same counts).
 *   4. EVERY FACE THAT PRINTS IT PRINTS "Limited record: based on N item(s)":
 *      the letterhead chip, the ring/sub-line and the section. No verdict word.
 *   5. FACES NOT TAUGHT ABOUT IT STILL FAIL CLOSED: compactBadgeHtml() stays empty.
 *   6. THE ABOUT PAGE SAYS IT, in plain words.
 *
 *   node scripts/test-wva-limited-record.mjs
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { makeSandbox } from "./gen-hero-showcase.mjs";
import { buildCorpus } from "./vr-record-corpus.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// The exact per-topic average, written out independently of word-action.js.
const exact = (tested) => {
  let sum = 0, n = 0;
  for (const it of Array.isArray(tested) ? tested : []) {
    if (!it) continue;
    const t = it.test || it;
    let sc = typeof t.score === "number" && Number.isFinite(t.score) ? t.score : null;
    if (sc === null) {
      const tk = String(t.token || "");
      if (tk === "consistent") sc = 100;
      else if (tk === "mixed") sc = 50;
      else if (tk === "contradicts") sc = 0;
    }
    if (sc === null) continue;
    sum += Math.max(0, Math.min(100, sc));
    n++;
  }
  return n ? Math.round(sum / n) : null;
};
const FILES = ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", "stance-helpers.js", "alignment-tool.js", "acct-spotlight-data.js",
  "say-vs-do.js", "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "consistency.js",
  "voting-record.js", "word-action.js", "profile-spine.js"];
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, `${m} — expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const text = (h) => String(h).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

const corpus = buildCorpus(ROOT);
const win = makeSandbox(); const ctx = vm.createContext(win); win.PROFILES = win.CMP_DATA;
for (const f of FILES) vm.runInContext(readFileSync(join(ROOT, f), "utf8"), ctx, { filename: f });
win.PROFILES = win.CMP_DATA;
for (const [pid, recs] of corpus.byMember) { try { win.PDXVotingRecord.noteMember(pid, recs); } catch { /* not a member */ } }
const WA = win.PDXWordAction;
const ROSTER = Object.keys(win.CMP_DATA);

// The hero holds its figure until the promoted stated positions settle, and
// shows "Loading the record…" while that hold is on. A limited record is only
// labelled after the hold clears, which the page does when pdx-stated-positions
// or pdx-pipeline-timeout fires. Read the faces after that, not during the hold.
await new Promise((resolve) => {
  let done = false;
  const finish = () => { if (done) return; done = true; resolve(); };
  try { win.addEventListener("pdx-stated-positions", finish); } catch {}
  try { win.addEventListener("pdx-pipeline-timeout", finish); } catch {}
  try { if (typeof WA.pipelineHold === "function") WA.pipelineHold(); } catch {}
  try {
    const P = win.PDXPipelineStances;
    if (!P || typeof P.settled !== "function" || P.settled()) finish();
  } catch { finish(); }
  setTimeout(finish, 7000);
});

console.log("\n   ── 1 · the full read did not move");
{
  eq(WA.MIN_TESTED_ITEMS, 3, "reported item floor constant");
  eq(WA.MIN_TESTED_WEIGHT, 4, "reported weight floor constant");
  eq(WA.FULL_READ_ITEMS, 2, "full-read floor");
  const r = WA.read("lee", win.CMP_DATA.lee);
  ok(!Object.keys(r).includes("limited"), "read() gained an enumerable key, so its serialized shape moved");
  ok(r.publishable === true && typeof r.pct === "number", "a full read stopped publishing");
  eq(r.limited, null, "a full read carries a limited record");
}

console.log("\n   ── 2-5 · the limited record, face by face");
let n = 0, one = 0, two = 0, full = 0;
for (const pid of ROSTER) {
  const p = win.CMP_DATA[pid];
  let r; try { r = WA.read(pid, p); } catch { continue; }
  if (!r) continue;
  if (r.pct !== null) { full++; eq(r.limited, null, `${pid}: a full read also carries a limited record`); continue; }
  if (!r.limited) {
    // ungraded: nothing tested, loading, or the formal lane vetoed it
    const c = r.coverage;
    ok(c.tested === 0 || c.warming || WA.noFormalLane(pid, r, p) || WA.untestedFormalLane(pid, r, p),
      `${pid}: tested ${c.tested} item(s), not loading, lane readable — and still ungraded`);
    continue;
  }
  n++;
  const L = r.limited, t = r.coverage.tested;
  if (t === 1) one++; if (t === 2) two++;
  ok(t >= 1, `${pid}: limited record with nothing tested`);
  eq(L.n, t, `${pid}: the count is not the tested set`);
  eq(L.pct, exact(r.tested), `${pid}: limited pct is not the same arithmetic`);
  eq(r.publishable, false, `${pid}: limited read marked publishable`);
  eq(L.label, `Limited record: based on ${t} item${t === 1 ? "" : "s"}`, `${pid}: label`);
  // faces
  eq(WA.compactBadgeHtml(pid, p), "", `${pid}: the full-read chip printed below the floor`);
  const chip = text(WA.limitedChipHtml(pid, p));
  eq(chip, `${L.pct}% · ${L.label}`, `${pid}: limited chip text`);
  ok(!/Backs it up|Mixed record|Red flag|Contradict/i.test(chip), `${pid}: chip carries a verdict word`);
  const h = WA.heroRead(pid, p);
  ok(h && h.limited === true && h.sub === L.label && h.text === L.pct + "%", `${pid}: hero is not the labelled limited result`);
  const sec = WA.sectionHtml(pid, p);
  ok(sec.indexOf(`data-pdxwa-limited="1"`) > 0 && text(sec).indexOf(L.label) >= 0, `${pid}: section does not carry the label`);
  ok(!/Backs it up/.test(text(sec).slice(0, 600)), `${pid}: section top carries a verdict word`);
}
ok(n >= 5, `only ${n} limited records in the offline corpus — too few to prove anything`);
// With the floor at 2 tested items, a limited record can only rest on 1 item.
  ok(one > 0 && two === 0, `limited records should all rest on 1 item (1-item ${one}, 2-item ${two})`);
console.log(`      ${full} full reads, ${n} limited records (${one} on 1 item, ${two} on 2 items)`);

console.log("\n   ── 6 · the About page says it");
{
  const about = readFileSync(join(ROOT, "about.html"), "utf8");
  ok(/Limited record: based on 1 item/.test(about), "About page does not show the label");
  ok(!/Below that there is no number <em>and no verdict<\/em>/.test(about), "About page still says there is no number below the floor");
  ok(/at least <strong class="text-white">2 tested items<\/strong>/.test(about), "About page lost the full-read floor");
}

if (failures.length) {
  console.error(`\n✗ wva limited record: ${failures.length} failure(s), ${passed} passed\n`);
  for (const f of failures.slice(0, 12)) console.error("   · " + f);
  process.exit(1);
}
console.log(`\n✓ wva limited record: a small record is shown, labelled with its count, never hidden — ${passed} assertions passed`);
