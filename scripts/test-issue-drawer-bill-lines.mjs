// The issue drawer's bill list says HOW each bill touches the topic, the topic rows on
// /b/ and in the panel wear their core family's colour, and the ALSO TOUCHES chips and
// rows have working doors. Existing data only; nothing is composed.
import { readFileSync } from "node:fs";
import vm from "node:vm";
const R = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

// 1 · bill-topic-lines.js is a byte-for-byte copy of the panel's topic-line block
const BD = R("bill-detail.js"), TL = R("bill-topic-lines.js");
const cut = (s) => s.slice(s.indexOf("  // <topic-line>"), s.indexOf("  // </topic-line>"));
ok(cut(BD).length > 5000 && cut(BD) === cut(TL), "bill-topic-lines.js carries the panel's topic-line block unchanged");
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(TL, ctx);
const L = ctx.window.PDXBillTopicLines;
ok(L && typeof L.from === "function", "it publishes PDXBillTopicLines.from");
ok(L.from(["States that NEPA sets a procedure that produces an informational document and does not require any particular decision."]).length === 0, "a findings sentence is not a line");
ok(L.from(["Bars NEPA lawsuits filed more than 150 days after a permit is published."]).length === 1, "a concrete change is a line");

// 2 · the drawer
const IF = R("issue-file.js"), CSS = R("issue-file.css");
ok(/var href = billDocHref\(h\);/.test(IF), "a drawer bill still links to the bill's page");
ok(/data-pdx-bill-how/.test(IF) && /plains/.test(IF) && /effects/.test(IF), "the drawer reads plains, then the stored effect line");
ok(/if \(!lines\.length\) continue;/.test(IF), "a bill with no line prints nothing extra");
ok(/\.pdxif-how:empty\s*\{\s*display: none/.test(CSS) && /min-height: 44px/.test(CSS.slice(CSS.indexOf(".pdxif-how-more"))), "empty slot hidden; Show full is a 44px target");

// 3 · /b/ document and panel
const EDGE = R("netlify/edge-functions/share-preview.ts"), BH = R("bill.html");
ok(/id="pdx-topic-\$\{attr\(k\)\}" data-pdx-bill-issue-key/.test(EDGE), "each /b/ topic row is an anchor target carrying its key");
ok(/Quick look/.test(EDGE) && /Open the issue page/.test(EDGE) && /data-pdx-open-drawer/.test(EDGE), "each /b/ row has Quick look and Open the issue page");
ok(/\[data-pdx-bill-issue-key\]/.test(BH) && /IC\.skin/.test(BH), "bill.html tints rows through PDXIssueColors.skin, as the chips");
ok(/\[data-pdx-bill-also\] a\[data-pdx-bill-tag\]/.test(BH) && /pdx-flash/.test(BH), "chips scroll to their row and flash it");
ok(/\.pdx-bill-act \{[^}]*min-height: 44px/.test(BH), "/b/ row buttons are 44px");
ok(/id="bd-topic-/.test(BD) && /icAttr\(sk\)/.test(BD.slice(BD.indexOf("bd-topic-") - 200, BD.indexOf("bd-topic-") + 200)), "panel rows carry the family skin");
ok(/bd-omni-row\[data-ic="on"\]/.test(BD) && /bd-omni-act\{[^}]*min-height:44px/.test(BD), "panel row colour and 44px buttons");

if (failures.length) { console.error(`\n✗ issue drawer bill lines: ${failures.length} failure(s), ${passed} passed\n`); for (const f of failures) console.error("  · " + f); process.exit(1); }
console.log(`\n✓ issue drawer bill lines: drawer lines, family-coloured topic rows and chip doors — ${passed} checks passed`);
