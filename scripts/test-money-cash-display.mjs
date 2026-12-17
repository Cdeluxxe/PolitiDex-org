#!/usr/bin/env node
// Cash on hand: missing is "not reported" (never $0); a negative figure is
// flagged, not shown as a real balance.
//   node scripts/test-money-cash-display.mjs
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { totalsFrom } from "../netlify/lib/fec-engine-core.mjs";
import { makeSandbox } from "./gen-hero-showcase.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error("  ✗ " + m); } };
const eq = (a, b, m) => ok(a === b, `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// Engine: missing cash stays null; reported cash, including a negative one, is kept.
eq(totalsFrom({ receipts: 100 }).cashOnHand, null, "no cash figure → null");
eq(totalsFrom({ receipts: 100, last_cash_on_hand_end_period: null }).cashOnHand, null, "null cash → null");
eq(totalsFrom({ receipts: 100, last_cash_on_hand_end_period: "" }).cashOnHand, null, "blank cash → null");
eq(totalsFrom({ receipts: 100, cash_on_hand_end_period: 0 }).cashOnHand, 0, "a reported $0 stays 0");
eq(totalsFrom({ receipts: 100, last_cash_on_hand_end_period: 250.5 }).cashOnHand, 250.5, "a reported figure is kept");
eq(totalsFrom({ receipts: 100, last_cash_on_hand_end_period: -49.93 }).cashOnHand, -49.93, "a negative figure is kept as filed");
eq(totalsFrom({ receipts: 100 }).debts, 0, "other missing totals are unchanged");

// Display.
const win = makeSandbox();
const ctx = vm.createContext(win);
vm.runInContext(readFileSync(join(ROOT, "finance-lane.js"), "utf8"), ctx, { filename: "finance-lane.js" });
const G = win.PDXMoneyGlance;
ok(G && typeof G.fecLines === "function", "finance-lane.js exposes fecLines");
const rec = (cash) => ({ v: 1, cycle: 2026, coverageEnd: "2026-10-14", asOf: "2026-11-30T05:00:00Z",
  totals: { raised: 100000, spent: 90000, cashOnHand: cash, debts: 0, from: {} },
  topCommittees: [], outside: {}, proIsrael: {}, spending: [], sources: {} });
const line = (cash) => G.fecLines(rec(cash)).find((l) => l.key === "totals").text;
ok(/Cash on hand not reported/.test(line(null)), "engine record, missing cash → “not reported”");
ok(!/Cash on hand \$0\b/.test(line(null)), "engine record, missing cash → never $0");
ok(/Cash on hand \$0\b/.test(line(0)), "engine record, reported $0 → $0");
ok(/Cash on hand \$578K/.test(line(577963.71)), "engine record, a normal balance is unchanged");
ok(/Cash on hand \$\-50 \(negative in the FEC filing\)/.test(line(-49.93)), "engine record, negative cash is flagged: " + line(-49.93));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
