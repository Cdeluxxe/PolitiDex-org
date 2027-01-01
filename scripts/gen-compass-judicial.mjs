#!/usr/bin/env node
// Generates netlify/lib/compass-judicial-roster.json from judicial-data.js
// so Compass resolves judicial profiles (/p/<pid>) alongside executive and
// legislative profiles without inventing scores or party labels.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "judicial-data.js"), "utf8");
const sandbox = { window: {} };
vm.runInNewContext(src, sandbox, { filename: "judicial-data.js" });
const data = sandbox.window.PDX_JUDICIAL;
if (!data || !data.JUDGES) throw new Error("PDX_JUDICIAL.JUDGES missing");

const courtsByKey = Object.fromEntries((data.COURTS || []).map((c) => [c.key, c.label]));
const judges = {};
for (const [pid, j] of Object.entries(data.JUDGES)) {
  if (!j || !j.name) continue;
  judges[pid] = {
    pid,
    name: String(j.name).trim(),
    court: String(j.court || "").trim(),
    courtLabel: courtsByKey[j.court] || String(j.court || "Utah Court"),
    role: String(j.role || "Judge").trim(),
    district: j.district != null ? j.district : null,
    state: "Utah",
    appointedBy: j.appointedBy || (Array.isArray(j.seat) && j.seat[0] && j.seat[0].by) || null,
    appointedWhen: j.appointed || j.appointedWhen || (Array.isArray(j.seat) && j.seat[0] && j.seat[0].when) || null,
    status: j.status || null,
    former: Boolean(j.departed || j.retired || /former|retired/i.test(String(j.status || ""))),
  };
}

const out = {
  source: "judicial-data.js",
  count: Object.keys(judges).length,
  judges,
};
const outPath = path.join(ROOT, "netlify/lib/compass-judicial-roster.json");
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log("Wrote", out.count, "judges to", path.relative(ROOT, outPath));
