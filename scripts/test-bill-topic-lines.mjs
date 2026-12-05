#!/usr/bin/env node
// test-bill-topic-lines.mjs — the hand-picked topic lines of a ledger bill (S. 5653).
//   1. Every line cites a ledger provision by `ref`, and that provision exists.
//   2. Every topic it lists is a topic the ledger maps the bill to, and every mapped
//      topic has at least one line.
//   3. A line survives the page's own filter (topicLinesFrom) word for word, so what
//      is written here is what prints.
//   4. Every number in a line (money, days, years, percentages) is in the cited
//      provision's own text; nothing is added.
//   5. Lines are short (45 words or fewer), one sentence, and judge nothing.
//   6. The generated files carry exactly these lines (plains) and the short name.
//   node scripts/test-bill-topic-lines.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { topicLinesFrom } from "../netlify/lib/bill-topic-line.ts";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

const HAND = J("db/bill-topic-lines.json");
const ledger = J("db/bill-standard/119-s-5653.json");
const prov = new Map(ledger.provisions.map((p) => [p.ref, p]));
const mapped = new Set(ledger.issues.map((x) => x.issueKey));
const official = J("bill-official.json");
const nums = (t) => (String(t).match(/\$?\d[\d,.]*(?:\s?(?:million|billion))?|\b\d+(?:st|nd|rd|th)\b/g) || []).map((x) => x.replace(/[,.]$/, "").replace(/\s+/g, " "));

const bill = HAND["119|S. 5653"];
ok(!!bill, "S. 5653 is in db/bill-topic-lines.json");
for (const k of mapped) ok((bill[k] || []).length > 0, `${k}: has at least one hand-picked line`);
for (const [k, list] of Object.entries(bill)) {
  ok(mapped.has(k), `${k}: is a topic the ledger maps S. 5653 to`);
  const lines = list.map((x) => x.line);
  for (const x of list) {
    const p = prov.get(x.ref);
    ok(!!p, `${k}: ref "${x.ref}" is a ledger provision`);
    if (!p) continue;
    const src = `${p.plain} ${p.label || ""} ${p.textQuote || ""}`;
    for (const n of nums(x.line)) ok(src.includes(n) || src.replace(/,/g, "").includes(n.replace(/,/g, "")), `${k}: "${n}" in "${x.line.slice(0, 50)}…" is in ${x.ref}`);
    ok(x.line.split(/\s+/).length <= 45, `${k}: line is 45 words or fewer (${x.ref})`);
    ok(!/\b(?:cut against|undermine|helps|hurts|weakens|threatens)\b/i.test(x.line), `${k}: line does not judge (${x.ref})`);
  }
  const got = topicLinesFrom(lines);
  ok(JSON.stringify(got) === JSON.stringify([...new Set(lines)]), `${k}: the page's filter prints every line unchanged (got ${got.length} of ${lines.length})`);
  const pl = official.plains["119|S. 5653"] && official.plains["119|S. 5653"][k];
  ok(JSON.stringify(pl) === JSON.stringify(lines), `${k}: bill-official.json plains carry these lines`);
}
ok(official.docs["119|S. 5653"].n === "BAAJA", "bill-official.json names the short name BAAJA");
console.log(failures.length ? failures.map((f) => "  ✗ " + f).join("\n") : "", `\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);
