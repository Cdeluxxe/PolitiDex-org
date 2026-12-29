// Site-wide five-tier Word vs Action guard, actual topic percentages, blended
// All score, and the Focused (1-3) / Multi-Topic (4+) lens boundary.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const R = f => fs.readFileSync(path.join(ROOT, f), "utf8");
let passed = 0;
const failures = [];
function check(name, fn) {
  try { fn(); passed++; }
  catch (e) { failures.push(name + ": " + (e && e.message || e)); }
}
const LABELS = ["Backed up", "Mostly backs it up", "Mixed record", "Mostly contradicts", "Says one thing, does another"];
const expected = p => { const r = Math.round(p); return r >= 85 ? LABELS[0] : r >= 70 ? LABELS[1] : r >= 50 ? LABELS[2] : r >= 30 ? LABELS[3] : LABELS[4]; };

const win = makeSandbox();
const ctx = vm.createContext(win);
win.PROFILES = win.CMP_DATA;
for (const f of ["cmp-data.js", "politician-stances-core.js", "politician-stances-ext.js", "state-senate-stances.js",
  "stance-helpers.js", "alignment-tool.js", "pdx-issue-family.js", "acct-spotlight-data.js", "say-vs-do.js",
  "exec-action-data.js", "exec-record.js", "exec-record-ui.js", "issue-colors.js", "consistency.js",
  "voting-record.js", "word-action.js", "wva-branch-fair.js"]) vm.runInContext(R(f), ctx, { filename: f });
win.PROFILES = win.CMP_DATA;
const VR = win.PDXVotingRecord, CS = win.PDXConsistency, WA = win.PDXWordAction;

check("shared ladder has exactly five labels and five distinct colors", () => {
  assert.deepEqual(Array.from(win._PDX_WVA_TIER_LABELS), LABELS);
  assert.equal(new Set([100, 75, 60, 40, 0].map(p => win._pdxHeadlineVerdict(p).color)).size, 5);
});
check("63% reads Mixed record and 88% reads Backed up on profile rows", () => {
  for (const [score, label] of [[63, "Mixed record"], [88, "Backed up"]]) {
    const v = CS.proof.rowVerdict({ token: "mixed", score, record: { total: 100, consistent: score, contradicts: 100 - score, hasStance: true } });
    assert.equal(v.label, label);
    assert.equal(v.color, win._pdxHeadlineVerdict(score).color);
    assert.equal(win._pdxWvaTierLabel(score), label);
  }
});
check("every whole score gets a five-tier label on every profile row", () => {
  for (let p = 0; p <= 100; p++) {
    const token = p >= 70 ? "consistent" : p >= 50 ? "mixed" : "contradicts";
    const v = CS.proof.rowVerdict({ token, score: p });
    assert.equal(v.label, expected(p), "score " + p);
    const d = win._pdxHeadlineDescriptor({ label: "old" }, p);
    assert.equal(d.label, expected(p));
    const o = WA.outcomeFor(win._pdxHeadlineVerdict(p).tier);
    assert.equal(o.label, expected(p));
    assert.equal(o.short, expected(p));
  }
  for (const tok of ["consistent", "mixed", "contradicts"]) {
    const o = WA.outcomeFor(tok);
    assert.ok(LABELS.includes(o.label), "outcome label " + o.label);
    assert.ok(LABELS.includes(o.short), "outcome short " + o.short);
  }
});
check("Official Record fallback labels are five-tier labels", () => {
  for (const k of ["consistent", "mixed", "contradicts"]) {
    const m = CS.proof.LABELS[k];
    assert.ok(m && LABELS.includes(m.label), k + ": " + (m && m.label));
  }
  assert.ok(CS.proof || CS.LABELS);
});

// Static guard: a retired verdict word may not be rendered by any shipped surface.
// Read string and template literals while skipping comments and regular expressions.
function retiredIn(src) {
  const hits = [];
  const bad = /(?:^|>|[✓⚠◑✗]\s*)\s*(?:Backs it up|Backed it up|Backed It Up|Backs It Up|Contradicted|Cuts both ways|Mostly consistent|Often contradicts|Says one thing, votes another)\s*(?:<|:|$)/;
  let line = 1, i = 0, prev = '';
  const record = (body, at) => { if (bad.test(body)) hits.push(at + ': ' + body.slice(0, 120)); };
  const stack = [];
  function template() {
    let body = '', at = line;
    while (i < src.length) {
      const c = src[i];
      if (c === '\\') { if (src[i + 1] === '\n') line++; body += c + (src[i + 1] || ''); i += 2; continue; }
      if (c === String.fromCharCode(96)) { i++; record(body, at); prev = 'value'; return; }
      if (c === '$' && src[i + 1] === '{') { i += 2; record(body, at); stack.push(0); prev = '{'; return; }
      if (c === '\n') line++;
      body += c; i++;
    }
    record(body, at);
  }
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); i = e < 0 ? src.length : e; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? src.length : e + 2; for (let j = i; j < end; j++) if (src[j] === '\n') line++; i = end; continue; }
    if (c === String.fromCharCode(39) || c === String.fromCharCode(34)) {
      const at = line; let body = ''; i++;
      while (i < src.length && src[i] !== c && src[i] !== '\n') {
        if (src[i] === '\\') { body += src[i] + (src[i + 1] || ''); i += 2; } else body += src[i++];
      }
      if (src[i] === c) i++;
      record(body, at); prev = 'value'; continue;
    }
    if (c === String.fromCharCode(96)) { i++; template(); continue; }
    if (c === '/' && (!prev || /^(?:[=(:,!&|?{};[+*%<>~^]|return|typeof|case|=>|in|of)$/.test(prev))) {
      let j = i + 1, cls = false;
      for (; j < src.length && src[j] !== '\n'; j++) {
        if (src[j] === '\\') { j++; continue; }
        if (src[j] === '[') cls = true;
        else if (src[j] === ']') cls = false;
        else if (src[j] === '/' && !cls) break;
      }
      if (j < src.length && src[j] === '/') { i = j + 1; while (/[a-z]/i.test(src[i] || '')) i++; prev = 'value'; continue; }
    }
    if (/[A-Za-z0-9_$]/.test(c)) {
      let j = i + 1; while (j < src.length && /[A-Za-z0-9_$]/.test(src[j])) j++;
      const w = src.slice(i, j); i = j;
      prev = ['return','typeof','case','in','of'].includes(w) ? w : 'value'; continue;
    }
    if (stack.length && c === '{') stack[stack.length - 1]++;
    if (stack.length && c === '}') {
      if (stack[stack.length - 1] === 0) { stack.pop(); i++; template(); continue; }
      stack[stack.length - 1]--;
    }
    prev = c; i++;
  }
  return hits;
}
function retiredInHtml(src) {
  const hits = [];
  const clean = src.replace(/<!--[\s\S]*?-->/g, "");
  for (const m of clean.matchAll(/>([^<>]+)</g)) {
    const t = m[1].trim().replace(/^[✓⚠◑✗]\s*/, "");
    if (/^(Backs it up|Backed it up|Backed It Up|Backs It Up|Contradicted|Cuts both ways|Mostly consistent|Often contradicts|Says one thing, votes another)$/.test(t)) hits.push(t);
  }
  return hits;
}
check("guard detects a retired label", () => {
  assert.equal(retiredIn("var x = { label: 'Backs it up' };").length, 1);
  assert.equal(retiredIn("var x = '<span>Backed it up</span>';").length, 1);
  assert.equal(retiredInHtml("<p>Backed it up</p>").length, 1);
  assert.equal(retiredIn("var x = 'Mostly backs it up';").length, 0);
});
check("no shipped surface prints a retired Word vs Action label", () => {
  const files = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean);
  const bad = [];
  for (const f of files) {
    if (f === "sw.js" || f === "netlify/lib/stance-person-names.mjs") continue;
    const code = (!f.includes("/") && f.endsWith(".js")) || (/^netlify\/(functions|lib)\//.test(f) && /\.(mjs|mts|ts|js)$/.test(f));
    const html = !f.includes("/") && ["index.html", "person.html", "about.html", "issue.html", "compare.html", "align.html"].includes(f);
    if (!code && !html) continue;
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    const src = R(f);
    for (const h of code ? retiredIn(src, f) : retiredInHtml(src)) bad.push(f + (code ? ":" : " ") + h);
  }
  assert.deepEqual(bad, []);
});

check("83% mixed topic contributes its actual 0.83", () => {
  const r = win.PDXBranchFair.topicEqualScore([{ issueKey: "a", test: { score: 83, token: "mixed", judged: 6 } }]);
  assert.ok(Math.abs(r.slots[0].value - 0.83) < 1e-9);
});

function blend(F, M, nF, nM) {
  const c = { console };
  c.window = c; c.globalThis = c;
  let lens = "all";
  const read = p => ({ pct: p, publishable: true, tested: p == null ? [] : [{ issueKey: "a", test: { score: p, token: p >= 70 ? "consistent" : "mixed", judged: 4 } }] });
  c.PDXVotingRecord = {
    billFocusCounts: () => ({ total: nF + nM, all: nF + nM, focused: nF, bundled: nM }),
    withBillFocusLens: (l, fn) => { const prev = lens; lens = l; try { return fn(); } finally { lens = prev; } },
  };
  c.PDXWordAction = { read: () => read(lens === "focused" ? F : lens === "bundled" ? M : 0) };
  vm.createContext(c);
  vm.runInContext(R("stance-helpers.js"), c);
  vm.runInContext(R("wva-branch-fair.js"), c);
  return c.PDXBranchFair.lensScores("test");
}
check("All is the action-count-weighted blend and stays between Focused and Multi-Topic", () => {
  const a = blend(63, 88, 3, 2);
  assert.equal(a.focused.pct, 63);
  assert.equal(a.focused.word, "Mixed record");
  assert.equal(a.bundled.pct, 88);
  assert.equal(a.bundled.word, "Backed up");
  assert.equal(a.all.pct, 73);
  assert.equal(a.all.word, "Mostly backs it up");
  for (const F of [0, 20, 63, 85, 100]) for (const M of [0, 35, 70, 88, 100]) for (const [nf, nm] of [[1, 1], [9, 1], [1, 9]]) {
    const r = blend(F, M, nf, nm);
    assert.equal(r.all.pct, Math.round((F * nf + M * nm) / (nf + nm)));
    assert.ok(r.all.pct >= Math.min(F, M) && r.all.pct <= Math.max(F, M));
    assert.equal(r.all.word, expected(r.all.pct));
  }
});

check("All blends unrounded lens scores and rounds only the final result", () => {
  const c = { console };
  c.window = c; c.globalThis = c;
  let lens = "all";
  const topics = scores => scores.map((score, i) => ({
    issueKey: "topic_" + i,
    test: { score, token: "consistent", judged: 4 }
  }));
  // Mean focused = 89.75, mean multi = 87.25: weighted blend = 89.3368.
  const data = {
    focused: topics([100, 89, 85, 85]),
    bundled: topics([88, 87, 87, 87]),
    all: topics([88])
  };
  c.PDXVotingRecord = {
    billFocusCounts: () => ({ total: 674, all: 674, focused: 563, bundled: 111 }),
    withBillFocusLens: (l, fn) => { const prev = lens; lens = l; try { return fn(); } finally { lens = prev; } }
  };
  c.PDXWordAction = { read: () => ({ pct: 88, publishable: true, tested: data[lens] }) };
  vm.createContext(c);
  vm.runInContext(R("stance-helpers.js"), c);
  vm.runInContext(R("wva-branch-fair.js"), c);
  const r = c.PDXBranchFair.lensScores("test");
  const exact = (89.75 * 563 + 87.25 * 111) / 674;
  assert.equal(r.focused.pct, 90);
  assert.equal(r.bundled.pct, 87);
  assert.ok(Math.abs(r.focused.exactPct - 89.75) < 1e-9);
  assert.ok(Math.abs(r.bundled.exactPct - 87.25) < 1e-9);
  assert.ok(Math.abs(r.all.exactPct - exact) < 1e-9);
  assert.ok(r.all.exactPct >= r.bundled.exactPct && r.all.exactPct <= r.focused.exactPct);
  assert.equal(r.all.pct, 89);
  assert.equal(r.all.word, "Backed up");
});

check("three distinct keys are Focused; four are Multi-Topic", () => {
  assert.equal(VR.focusedMaxTopics, 3);
  const item = (id, keys) => ({
    kind: "vote", measureId: id, measureType: "bill", number: "H.R. " + id, title: "Test " + id,
    chamber: "house", status: "passed_house", date: "2026-02-01T12:00:00.000Z", action: "On Passage",
    actionType: "passage", position: "yea", result: "Passed", congress: 119, session: 2, rollNumber: id,
    issues: keys.map(issueKey => ({ issueKey, supportMeaning: "yea_supports" })),
  });
  const three = item(91001, ["gun_rights", "border_security", "privacy_surveillance", "gun_rights"]);
  const four = item(91002, ["gun_rights", "border_security", "privacy_surveillance", "healthcare_costs"]);
  const one = item(91003, ["gun_rights"]);
  VR.noteMember("massie", [three, four, one]);
  const c = VR.billFocusCounts("massie");
  assert.equal(c.focused, 2);
  assert.equal(c.bundled, 1);
  const ids = l => Array.from(VR.withBillFocusLens(l, () => VR.memberRecords("massie"))).map(r => r.measureId).sort();
  assert.deepEqual(ids("focused"), [91001, 91003]);
  assert.deepEqual(ids("bundled"), [91002]);
});

const { classifyWvaScore } = await import(pathToFileURL(path.join(ROOT, "netlify/lib/compass-site-knowledge.mjs")).href);
check("Compass uses the same five tiers", () => {
  for (let p = 0; p <= 100; p++) assert.equal(classifyWvaScore(p, 100 - p).label, expected(p), "Compass " + p);
});

if (failures.length) {
  for (const f of failures) console.error("✗ " + f);
  console.error("site-wide five-tier: " + passed + " passed, " + failures.length + " failed");
  process.exit(1);
}
console.log("✓ site-wide five-tier: " + passed + " passed");
