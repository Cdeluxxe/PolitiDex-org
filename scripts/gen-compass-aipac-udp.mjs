#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// gen-compass-aipac-udp.mjs — United Democracy Project spending per profile, for Compass
// ─────────────────────────────────────────────────────────────────────────────
// Reads the `aipacFec` field that /api/person-coverage?fields=money&pid=<pid>
// serves for every profile in db/person-fec-ids.json, slowly and with backoff on
// HTTP 429, and writes netlify/lib/compass-aipac-udp.json: only the profiles
// with United Democracy Project (C00799031) independent-expenditure rows.
//
//   node scripts/gen-compass-aipac-udp.mjs                  pull live, then write
//   node scripts/gen-compass-aipac-udp.mjs --from <pull.json>  reuse a saved pull
//   node scripts/gen-compass-aipac-udp.mjs --save <pull.json>  keep the raw pull
//
// A negative net on a candidate and side is a refund or adjustment filed by the
// committee, not spending. Those rows are kept but marked kind "refund".
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "netlify/lib/compass-aipac-udp.json");
const BASE = "https://politidex.fyi/api/person-coverage?fields=money&pid=";
const UDP = "C00799031";
const args = process.argv.slice(2);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : ""; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pullAll(pids) {
  const res = {};
  let delay = 1200;
  for (const pid of pids) {
    for (let tries = 0; ; tries++) {
      let status = 0, retryAfter = 0;
      try {
        const r = await fetch(BASE + encodeURIComponent(pid), { signal: AbortSignal.timeout(30000) });
        status = r.status;
        if (r.ok) { res[pid] = (await r.json()).aipacFec ?? null; break; }
        retryAfter = Number(r.headers.get("retry-after")) || 0;
      } catch (e) { status = String(e && e.message); }
      if (tries >= 8) throw new Error("gave up on " + pid + " (" + status + ")");
      const wait = Math.max(retryAfter * 1000, Math.min(120000, 10000 * 2 ** tries));
      console.error("retry", pid, status, "wait", Math.round(wait / 1000) + "s");
      await sleep(wait);
      if (status === 429) delay = Math.min(4000, delay * 1.5);
    }
    await sleep(delay);
  }
  return res;
}

const ids = JSON.parse(readFileSync(join(ROOT, "db/person-fec-ids.json"), "utf8")).people;
const pids = Object.keys(ids).sort();
const from = opt("--from");
const pull = from ? JSON.parse(readFileSync(from, "utf8")) : await pullAll(pids);
if (opt("--save")) writeFileSync(opt("--save"), JSON.stringify(pull));

const failed = pids.filter((p) => !(p in pull) || (pull[p] && typeof pull[p] === "object" && "err" in pull[p]));
if (failed.length) { console.error("pull incomplete: " + failed.length + " profiles missing or failed"); process.exit(1); }

const people = {};
let asOf = "";
let spending = 0, refunds = 0;
for (const pid of pids) {
  const rec = pull[pid];
  if (!rec || !Array.isArray(rec.rows)) continue;
  const rows = rec.rows.filter((r) => r.committeeId === UDP && r.kind === "outside");
  if (!rows.length) continue;
  asOf = rec.asOf || asOf;
  people[pid] = rows
    .slice()
    .sort((a, b) => b.cycle - a.cycle || String(a.side).localeCompare(String(b.side)))
    .map((r) => {
      const refund = !(r.amount > 0);
      if (refund) refunds++; else spending++;
      return {
        cycle: r.cycle,
        side: r.side,
        amount: r.amount,
        count: r.count,
        kind: refund ? "refund" : "spending",
        candidateId: r.candidateId,
        lastDate: r.lastDate || null,
        fec: r.links && r.links.filings,
      };
    });
}
const out = {
  _generatedBy: "scripts/gen-compass-aipac-udp.mjs",
  _note: "United Democracy Project (C00799031) independent expenditures matched to PolitiDex profiles by FEC candidate id, from /api/person-coverage aipacFec. kind refund = a negative net (refund or adjustment), not spending.",
  source: "FEC independent expenditures, United Democracy Project (C00799031)",
  committee: { id: UDP, name: "United Democracy Project", url: "https://www.fec.gov/data/committee/" + UDP + "/" },
  asOf,
  cycles: [2024, 2026],
  profilesChecked: pids.length,
  counts: { people: Object.keys(people).length, spendingRows: spending, refundRows: refunds },
  people,
};
writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
console.log("wrote", OUT, JSON.stringify(out.counts), "asOf", asOf);
