#!/usr/bin/env node
// test-bill-agreed-amendments-label.mjs — a ping-pong "agreed … with amendment"
// step is labelled as going back to the other chamber, not as agreement.
//
//   node scripts/test-bill-agreed-amendments-label.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const core = await import(pathToFileURL(join(ROOT, "scripts/bill-record-core.mjs")).href);
const ms = await import(pathToFileURL(join(ROOT, "netlify/lib/bill-history-milestones.ts")).href);
const stance = await import(pathToFileURL(join(ROOT, "netlify/lib/bill-timeline-stance.mjs")).href);
const R = (f) => readFileSync(join(ROOT, f), "utf8");
const recs = JSON.parse(R("db/bill-record.json")).records;
const docs = (() => { const d = JSON.parse(R("db/bill-docs.json")); return d.docs || d; })();
const official = JSON.parse(R("bill-official.json"));

let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const eq = (a, b, m) => ok(a === b, m + " (got " + JSON.stringify(a) + ", want " + JSON.stringify(b) + ")");

const HOUSE_BACK = "House agreed with changes — back to the Senate";
const SENATE_BACK = "Senate agreed with changes — back to the House";
const FINAL = "Both chambers agreed to one text";
const label = (x, sitting = "119", origin = "house") => core.stageLabel(x.s, x.c, sitting, origin, x.x);
const rowsOf = (k, src = recs) => { const [s, n] = k.split("|"); const rec = src[k]; const st = core.deriveStatus(s, n, rec); return { st, sl: core.statusLabel(st.st, st.why, s), rows: core.historyRows(s, n, rec, st) }; };

// 1 · the rule, wording by wording
eq(label({ s: "resolved", c: "house", x: "House agreed to Senate amendments with amendments pursuant to H. Res. 1697 (consideration: CR H7072-7113, H7146; text: CR H7072-7108)" }), HOUSE_BACK, "H.R. 2290 Dec 14 House ping-pong");
eq(label({ s: "resolved", c: "house", x: "House agreed to the Senate amendment with amendment pursuant to H.Res. 1703." }), HOUSE_BACK, "H.R. 2317 Dec 16 House ping-pong");
eq(label({ s: "resolved", c: "senate", x: "Senate agreed to the House amendment with an amendment by Voice Vote." }, "119", "house"), SENATE_BACK, "Senate agrees to the House amendment with an amendment");
eq(label({ s: "resolved", c: "senate", x: "Senate concurred in the House amendments with an amendment." }), SENATE_BACK, "Senate concurred with an amendment");
eq(label({ s: "resolved", c: "senate", x: "Senate agreed to the House amendments to Senate amendments 1 and 3 to H.R. 2290 by Voice Vote." }), FINAL, "H.R. 2290 Dec 20 final Senate agreement");
eq(label({ s: "resolved", c: "senate", x: "Senate agreed to the House amendment to S. 240 by Unanimous Consent. (consideration: CR S5020)" }), FINAL, "S. 240 final Senate concurrence");
eq(label({ s: "resolved", c: "house", x: "On motion that the House agree to the Senate amendment Agreed to by the Yeas and Nays: 220 - 211 (Roll no. 72)." }), FINAL, "House agrees to the Senate amendment (final)");
eq(label({ s: "resolved", c: "house", x: "On motion that the House agree to the Senate amendment to the House amendment to the Senate amendment Agreed to by the Yeas and Nays: 243 - 187, 1 Present (Roll no. 404)." }), FINAL, "House agrees to a nested amendment (final)");
eq(label({ s: "resolved", c: "house", x: "House/ concurs with Senate amendment (58-14-3)" }, "2025GS"), FINAL, "Utah concurrence is final");
eq(label({ s: "resolved", c: "senate", x: "Senate/ concurs with House amendment" }, "2024GS"), FINAL, "Utah Senate concurrence is final");
eq(core.stageLabel("resolved", "house", "119", "house"), FINAL, "no text given: unchanged default label");

// 2 · the records on file
{
  const r = rowsOf("119|H.R. 2317");
  eq(r.rows.find((x) => x.d === "2026-12-16").a, HOUSE_BACK, "H.R. 2317 Dec 16 row label");
  eq(r.sl, HOUSE_BACK, "H.R. 2317 status: the House agreed with changes, so it is back in the Senate");
  const d = docs["119|H.R. 2317"];
  eq(d && d.sl, HOUSE_BACK, "H.R. 2317 generated status label");
  ok(d && d.h.some((x) => x.d === "2026-12-16" && x.a === HOUSE_BACK), "H.R. 2317 generated timeline row");
}
{
  const r = rowsOf("119|H.R. 2290");
  eq(r.rows.find((x) => x.d === "2026-12-20").a, FINAL, "H.R. 2290 Dec 20 row keeps the final label");
  eq(r.sl, "Passed both chambers — not yet law", "H.R. 2290 status unchanged");
  const dec14 = recs["119|H.R. 2290"].a.find((x) => x.d === "2026-12-14");
  if (dec14) {
    eq(r.rows.find((x) => x.d === "2026-12-14").a, HOUSE_BACK, "H.R. 2290 Dec 14 row label");
  } else {
    // PR #1842 adds the Dec 14 step; simulate it so this holds before and after that merge.
    const rec = JSON.parse(JSON.stringify(recs["119|H.R. 2290"]));
    rec.a.push({ d: "2026-12-14", s: "resolved", c: "house", x: "House agreed to Senate amendments with amendments pursuant to H. Res. 1697 (consideration: CR H7072-7113, H7146; text: CR H7072-7108)" });
    rec.a.sort((p, q) => p.d.localeCompare(q.d));
    const sim = rowsOf("119|H.R. 2290", { "119|H.R. 2290": rec });
    eq(sim.rows.find((x) => x.d === "2026-12-14").a, HOUSE_BACK, "H.R. 2290 Dec 14 row label (simulated from #1842)");
    eq(sim.rows.find((x) => x.d === "2026-12-20").a, FINAL, "H.R. 2290 Dec 20 stays final after the Dec 14 step");
    eq(sim.sl, "Passed both chambers — not yet law", "H.R. 2290 final status not regressed by the Dec 14 ping-pong step");
  }
}
{
  const r = rowsOf("119|S. 240");
  eq(r.rows.find((x) => x.s === "resolved").a, FINAL, "S. 240 resolved row keeps the final label");
  eq(r.sl, "Enacted — became law", "S. 240 status unchanged");
}
// H.R. 6703 Dec 16 (House agreed to the Senate amendment with amendments, H. Res. 1704) is a ping-pong step too.
{
  const r = rowsOf("119|H.R. 6703");
  eq(r.rows.find((x) => x.d === "2026-12-16").a, HOUSE_BACK, "H.R. 6703 Dec 16 row label");
  eq(r.rows.find((x) => x.d === "2026-12-17").a, FINAL, "H.R. 6703 Dec 17 Senate agreement keeps the final label");
  eq(r.sl, "Passed both chambers — not yet law", "H.R. 6703 status unchanged by the Dec 16 ping-pong label");
}
// Every other resolved step on file keeps the final label.
{
  let n = 0, bad = [];
  for (const [k, rec] of Object.entries(recs)) for (const x of rec.a || []) {
    if (x.s !== "resolved") continue;
    n++;
    const l = label(x, k.split("|")[0], rec.ch);
    if (l !== FINAL && !(k === "119|H.R. 2317" || (k === "119|H.R. 2290" && x.d === "2026-12-14") || (k === "119|H.R. 6703" && x.d === "2026-12-16"))) bad.push(k + " " + x.d);
  }
  ok(n > 100, "resolved steps scanned (" + n + ")");
  eq(bad.join(","), "", "only the ping-pong steps change label");
}

// 3 · the new label still reads as a milestone, an advancing step, and a share-card step
ok(ms.isMilestone({ date: "2026-12-16", stage: HOUSE_BACK, text: "" }), "House ping-pong row is a milestone");
ok(ms.isMilestone({ date: "2026-12-16", stage: SENATE_BACK, text: "" }), "Senate ping-pong row is a milestone");
eq(stance.stepMotion(HOUSE_BACK, ""), 1, "House ping-pong row advances");
eq(stance.stepMotion(SENATE_BACK, ""), 1, "Senate ping-pong row advances");
eq(stance.stepMotion(FINAL, ""), 1, "final agreement still advances");
{
  const panel = R("bill-detail.js");
  ok(/TL_ADVANCES = \[[^\]]*\(\?:house\|senate\) agreed with changes/.test(panel), "bill panel treats the ping-pong label as advancing");
  const share = R("share-record-image.js");
  ok(/\^\(house\|senate\) agreed with changes/.test(share), "share image recognises the ping-pong label");
}

if (failures.length) {
  console.error("\n✗ bill agreed-with-amendments label: " + failures.length + " failure(s), " + passed + " passed");
  for (const f of failures) console.error("   ✗ " + f);
  process.exit(1);
}
console.log("\n✓ bill agreed-with-amendments label: " + passed + " assertions passed");
