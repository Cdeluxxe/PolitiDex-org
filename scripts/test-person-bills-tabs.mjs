// The outcome tabs on the sponsored-bills section, and the jump that must not
// run on past the heading (person-bills.js, profiles-full.js _pdxNavJump).
import fs from "node:fs";
import vm from "node:vm";
const SRC = fs.readFileSync(new URL("../person-bills.js", import.meta.url), "utf8");
const PF = fs.readFileSync(new URL("../profiles-full.js", import.meta.url), "utf8");
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error("  ✗ " + m); } };
const sb = { window: {}, document: { readyState: "loading", addEventListener() {}, getElementById: () => null, querySelector: () => null } };
sb.window.document = sb.document; vm.runInNewContext(SRC, sb);
const B = sb.window.PDXPersonBills;
const rows = [["enacted", "s"], ["enacted", "c"], ["passed", "c"], ["failed", "c"], ["failed", "s"], ["failed", "c"]]
  .map(([g, r], i) => ({ s: "119", n: "H.R. " + i, t: "t", st: g, g, sl: g, r, a: null, k: [] }));
const n = B.tabCounts(rows);
ok(n.all === 6 && n.failed === 3 && n.passed === 3 && n.enacted === 2 && n.pending === 0, "counts come from the rows: " + JSON.stringify(n));
const h = B.html(rows);
ok(/data-pdx-spb-tab="all" aria-pressed="true"/.test(h), "All is pressed to start");
ok(/data-pdx-spb-tab="pending" aria-pressed="false" disabled/.test(h), "an empty tab is disabled");
ok(/data-pdx-spb-tab="enacted"/.test(h), "Enacted tab shows when one is on file");
ok(!/data-pdx-spb-tab="enacted"/.test(B.html(rows.filter((r) => r.g !== "enacted"))), "no Enacted tab when none");
ok(/data-pdx-sponsored-group="failed"/.test(h) && /data-pdx-sponsored-role="s"/.test(h), "outcome groups and role labels stay");
ok(!/scrollIntoView|scrollTo|scrollTop\s*=/.test(SRC.slice(SRC.indexOf("function filter"), SRC.indexOf("function tagsHtml"))) || /sec\.getBoundingClientRect\(\)\.bottom < floor/.test(SRC), "filter scrolls only when stranded");
// jump: far jumps land in one step; a tap does not cancel the correction
ok(/behavior: far \? 'auto' : 'smooth'/.test(PF), "far jumps are instant");
ok(!/\['wheel', 'touchstart'/.test(PF) && /\['wheel', 'touchmove', 'keydown'\]/.test(PF), "settle stands down for a scroll, not a tap");
ok(!/fix\(false\); \}, 700/.test(PF), "no second smooth glide in the settle");
if (fails) { console.error(`✗ person bills tabs: ${fails} failure(s)`); process.exit(1); }
console.log("✓ person bills tabs: all checks passed");
