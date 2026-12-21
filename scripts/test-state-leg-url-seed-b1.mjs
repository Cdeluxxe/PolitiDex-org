#!/usr/bin/env node
// test-state-leg-url-seed-b1.mjs — state-legislator URL seed, batch 1 (ND, OK, NM, DE, ID).
// No network, no database.
//   · seed file schema: same record shape as the Open States member-page file,
//     449 https rows in the five batch states, every row reviewable, URLs unique;
//   · zero overlap with db/raw-ingest-openstates-member-pages-2026-12.json (by
//     politician id and by URL), and that file is byte-identical to HEAD /
//     origin/main when available;
//   · merge order: the seed sits UNDER the Open States file, so an existing row
//     always wins;
//   · PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves the seed out, and every row the
//     seed does not touch is byte-identical with the seed on or off;
//   · net coverage gain: sitting tier-3 legislators in ND, OK, NM, DE, ID who
//     gain a raw-ingest URL (before -> after).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const seed = JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-batch1.json"), "utf8"));
const os = JSON.parse(readFileSync(path.join(root, "db/raw-ingest-openstates-member-pages-2026-12.json"), "utf8"));
const share = JSON.parse(readFileSync(path.join(root, "db/share-index.json"), "utf8"));

let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

const STATES = ["ND", "OK", "NM", "DE", "ID"];
const EXPECT_SEED = { ND: 139, OK: 143, NM: 109, DE: 43, ID: 15 };
const EXPECT_GAIN = { ND: 113, OK: 85, NM: 74, DE: 29, ID: 10 }; // NM 73 -> 74: zamora_nm (final-4 cleanup)
const KEYS = ["accepted_because", "chamber", "district", "openstates_id", "openstates_name", "state", "url"];
const norm = (u) => String(u).toLowerCase().replace(/\/$/, "");

t("seed file: header (version, batch, states, source)", () => {
  assert.equal(seed.version, "state-leg-url-seed-batch1-v1");
  assert.equal(seed.batch, 1);
  assert.deepEqual(seed.states, STATES);
  assert.equal(seed.source, "https://data.openstates.org/people/current/");
  assert.equal(typeof seed.politicians, "object");
});

t("seed file: 449 rows, per-state counts ND 139 / OK 143 / NM 109 / DE 43 / ID 15, summary agrees", () => {
  const P = seed.politicians;
  assert.equal(Object.keys(P).length, 449);
  const by = {};
  for (const v of Object.values(P)) by[v.state] = (by[v.state] || 0) + 1;
  assert.deepEqual(by, EXPECT_SEED);
  assert.equal(seed.summary.seeded, 449);
  const byCh = {};
  for (const v of Object.values(P)) { const k = v.state + " " + v.chamber; byCh[k] = (byCh[k] || 0) + 1; }
  assert.deepEqual(byCh, seed.summary.by_state_chamber);
});

t("seed file: every row has the Open States record shape, an https URL, chamber house/senate, an ocd-person id and review reasons", () => {
  for (const [pid, v] of Object.entries(seed.politicians)) {
    assert.deepEqual(Object.keys(v).sort(), KEYS, pid + " keys");
    assert.match(v.url, /^https:\/\/[^\s]+$/, pid + " url");
    assert.ok(STATES.includes(v.state), pid + " state " + v.state);
    assert.ok(["house", "senate"].includes(v.chamber), pid + " chamber");
    assert.match(v.openstates_id, /^ocd-person\//, pid + " openstates_id");
    assert.ok(typeof v.openstates_name === "string" && v.openstates_name.trim(), pid + " openstates_name");
    assert.ok(Array.isArray(v.accepted_because) && v.accepted_because.length, pid + " accepted_because");
  }
});

t("seed file: URLs unique within the seed", () => {
  const seen = new Map();
  for (const [pid, v] of Object.entries(seed.politicians)) {
    const n = norm(v.url);
    assert.ok(!seen.has(n), v.url + " on both " + seen.get(n) + " and " + pid);
    seen.set(n, pid);
  }
});

t("zero overlap with the existing Open States file (politician ids and URLs)", () => {
  const osIds = new Set(Object.keys(os.politicians));
  const osUrls = new Set(Object.values(os.politicians).map((v) => norm(v.url)));
  assert.deepEqual(Object.keys(seed.politicians).filter((p) => osIds.has(p)), []);
  assert.deepEqual(Object.entries(seed.politicians).filter(([, v]) => osUrls.has(norm(v.url))).map(([p]) => p), []);
});

t("existing Open States file is unchanged (byte-identical to HEAD / origin/main when available)", () => {
  const now = readFileSync(path.join(root, "db/raw-ingest-openstates-member-pages-2026-12.json"));
  for (const ref of ["HEAD", "origin/main"]) {
    let old;
    try { old = execFileSync("git", ["show", ref + ":db/raw-ingest-openstates-member-pages-2026-12.json"], { cwd: root, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { continue; }
    assert.ok(now.equals(old), "differs from " + ref);
  }
});

t("merge order: seed rows go UNDER the Open States rows, so an existing row always wins", () => {
  const core = readFileSync(path.join(root, "netlify/lib/raw-ingest-core.mjs"), "utf8");
  assert.ok(core.includes("politicians: { ...(STATE_LEG_URL_SEED_BATCH1.politicians || {}), ...(OPENSTATES_MEMBER_PAGES.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH2.politicians || {})"), "seed spread before Open States spread");
  assert.ok(core.includes("openstates: OPENSTATES_WITH_STATE_LEG_SEED"), "resolver receives the merged doc");
  assert.ok(core.includes("process.env?.PDX_STATE_LEG_URL_SEED_DISABLED"), "kill switch env read");
  const someOs = Object.keys(os.politicians)[0];
  const merged = { ...seed.politicians, [someOs]: { url: "https://example.invalid/seed" }, ...os.politicians };
  assert.deepEqual(merged[someOs], os.politicians[someOs]);
});

const coreUrl = pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href;
const coreOut = (env) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", [
  "const C = await import(" + JSON.stringify(coreUrl) + ");",
  "const rows = C.ROSTER.map((r) => ({ pid: r.politician_id, tier: r.tier, urls: [...(r.sources || []).map((s) => s && s.url), r.official && r.official.url].filter(Boolean), json: JSON.stringify(r) }));",
  "const res = C.RESOLUTION.resolved.map((x) => ({ pid: x.politician_id, via: x.via, url: x.url }));",
  "console.log(JSON.stringify({ seedApplied: C.STATE_LEG_URL_SEED_APPLIED, rows, res }));",
].join("\n")], { encoding: "utf8", maxBuffer: 1 << 30, env: { ...process.env, ...env } }));

const on = coreOut({});
const off = coreOut({ PDX_STATE_LEG_URL_SEED_DISABLED: "1" });
const seedIds = new Set(Object.keys(seed.politicians));
// Batch 2 (WV, AZ, MN, IN, MO, NV) shares the same kill switch, so its rows change between on and off too.
const seed2 = JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-batch2.json"), "utf8"));
const touchedIds = new Set([...seedIds, ...Object.keys(seed2.politicians)]);
const b4Ids = new Set([...Object.keys(JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-batch4.json"), "utf8")).politicians), ...Object.keys(JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-roster-cleanup.json"), "utf8")).politicians), ...Object.keys(JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-mi-hi.json"), "utf8")).politicians), ...Object.keys(JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-maine-133rd.json"), "utf8")).politicians), ...Object.keys(JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-al.json"), "utf8")).politicians), ...Object.keys(JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-ky.json"), "utf8")).politicians), ...Object.keys(JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-ia.json"), "utf8")).politicians), ...Object.keys(JSON.parse(readFileSync(path.join(root, "db/raw-ingest-state-leg-url-seed-final-4.json"), "utf8")).politicians)]); // + the roster-cleanup seed spread after batch 4, the Michigan + Hawaii seed spread after it, and the Maine 133rd seed spread last

t("env kill switch: PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves the seed out", () => {
  assert.equal(on.seedApplied, true);
  assert.equal(off.seedApplied, false);
  const b = new Map(off.rows.map((r) => [r.pid, r]));
  const seededWithUrlOff = off.rows.filter((r) => seedIds.has(r.pid) && b.get(r.pid).urls.length && r.urls.some((u) => Object.values(seed.politicians).some((v) => v.url === u)));
  assert.equal(seededWithUrlOff.length, 0, "no seeded URL attached while disabled");
  // Seeded ids may still be resolved by earlier steps (discovered campaign sites); none may get a step-6 page while disabled.
  const seededResolvedOff = off.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates");
  assert.equal(seededResolvedOff.length, 0, "no seed row resolved by step 6 while disabled");
  const seedUrls = new Set(Object.values(seed.politicians).map((v) => v.url));
  assert.equal(off.rows.filter((r) => seedIds.has(r.pid) && r.urls.some((u) => seedUrls.has(u))).length, 0, "no seeded URL on a row while disabled");
  const seededResolvedOn = on.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates");
  assert.equal(seededResolvedOn.length, 311); // 310 + zamora_nm, whose batch-1 page moved off martin_zamora in the final-4 cleanup
});

// Rows seeded by later batches (2 and 3) change when the shared kill switch is off; they are not "rows the seed does not touch".
// Batch 4 (spread after batch 3) touches its own rows too, including galaviz_id, whose stale Open States ID house row it overrides.
const laterSeedIds = new Set(["db/raw-ingest-state-leg-url-seed-batch2.json", "db/raw-ingest-state-leg-url-seed-batch3.json", "db/raw-ingest-state-leg-url-seed-batch4.json", "db/raw-ingest-state-leg-url-seed-roster-cleanup.json", "db/raw-ingest-state-leg-url-seed-mi-hi.json", "db/raw-ingest-state-leg-url-seed-maine-133rd.json", "db/raw-ingest-state-leg-url-seed-al.json", "db/raw-ingest-state-leg-url-seed-ks.json", "db/raw-ingest-state-leg-url-seed-ky.json", "db/raw-ingest-state-leg-url-seed-ia.json", "db/raw-ingest-state-leg-url-seed-final-4.json"].flatMap((f) => Object.keys(JSON.parse(readFileSync(path.join(root, f), "utf8")).politicians)));
t("every row the seed does not touch is byte-identical with the seed on or off; no row loses a URL", () => {
  const b = new Map(off.rows.map((r) => [r.pid, r]));
  let changedOutside = 0, lost = 0;
  for (const r of on.rows) {
    const o = b.get(r.pid);
    if (!touchedIds.has(r.pid) && !laterSeedIds.has(r.pid) && r.json !== o.json) changedOutside++;
    if (o.urls.length && !r.urls.length) lost++;
  }
  assert.equal(changedOutside, 0);
  assert.equal(lost, 0);
  const onRes = new Set(on.res.map((x) => JSON.stringify(x)));
  for (const x of off.res) assert.ok(onRes.has(JSON.stringify(x)), "resolution lost: " + JSON.stringify(x));
});

t("existing Open States resolutions are unchanged by the seed", () => {
  const osIds = new Set(Object.keys(os.politicians));
  const pick = (o) => o.res.filter((x) => x.via === "openstates" && osIds.has(x.pid) && !laterSeedIds.has(x.pid)).map((x) => JSON.stringify(x));
  assert.ok(pick(off).length > 1000);
  assert.deepEqual(pick(on), pick(off));
  const rowsOn = new Map(on.rows.map((r) => [r.pid, r.json]));
  for (const r of off.rows) if (osIds.has(r.pid) && !laterSeedIds.has(r.pid)) assert.equal(rowsOn.get(r.pid), r.json, r.pid);
});

const STATE_NAME = { "North Dakota": "ND", Oklahoma: "OK", "New Mexico": "NM", Delaware: "DE", Idaho: "ID" };
const sitting = (pid) => {
  const p = share.people?.[pid];
  if (!p || !STATE_NAME[p.s]) return null;
  const o = p.o || "";
  if (/^Former\b/.test(o) || /Candidate/.test(o)) return null;
  if (!/(Representative|Senator|Delegate|Legislat|Assembly)/.test(o)) return null;
  return STATE_NAME[p.s];
};

t("net coverage gain: seeded sitting tier-3 legislators who gain a URL, per state", () => {
  const b = new Map(off.rows.map((r) => [r.pid, r]));
  const gain = {}, before = {}, after = {};
  for (const st of STATES) { gain[st] = 0; before[st] = 0; after[st] = 0; }
  for (const r of on.rows) {
    if (!seedIds.has(r.pid) || r.tier !== 3 || !sitting(r.pid)) continue;
    const st = seed.politicians[r.pid].state;
    if (b.get(r.pid).urls.length) before[st]++;
    if (r.urls.length) after[st]++;
    if (!b.get(r.pid).urls.length && r.urls.length) gain[st]++;
  }
  console.log("    seeded rows before -> after:", STATES.map((st) => st + " " + before[st] + " -> " + after[st]).join(", "));
  console.log("    gained:", STATES.map((st) => st + " " + gain[st]).join(", "), "total", Object.values(gain).reduce((a, x) => a + x, 0));
  assert.deepEqual(gain, EXPECT_GAIN);
  assert.equal(Object.values(gain).reduce((a, x) => a + x, 0), 311);
});

t("net coverage gain: all sitting tier-3 legislators per state (ND 26->139, OK 58->143, NM 35->109, DE 20->49, ID 91->101)", () => {
  const b = new Map(off.rows.map((r) => [r.pid, r]));
  const before = {}, after = {}, total = {};
  for (const st of STATES) { before[st] = 0; after[st] = 0; total[st] = 0; }
  for (const r of on.rows) {
    const st = r.tier === 3 ? sitting(r.pid) : null;
    if (!st) continue;
    total[st]++;
    if (b.get(r.pid).urls.length) before[st]++;
    if (r.urls.length && !(laterSeedIds.has(r.pid) && b4Ids.has(r.pid))) after[st]++; // a URL that batch 4, the roster-cleanup seed or the Michigan + Hawaii seed added later is not counted as of batch 1
  }
  console.log("    sitting tier-3 legislators before -> after:", STATES.map((st) => st + " " + before[st] + " -> " + after[st] + " of " + total[st]).join(", "));
  assert.deepEqual(before, { ND: 26, OK: 58, NM: 35, DE: 20, ID: 91 });
  assert.deepEqual(after, { ND: 139, OK: 143, NM: 109, DE: 49, ID: 101 });
});

t("zamora_nm: batch 1's seeded NM House page now resolves onto zamora_nm (final-4 cleanup moved it off martin_zamora)", () => {
  const r = on.rows.find((x) => x.pid === "zamora_nm");
  assert.ok(seed.politicians.zamora_nm);
  assert.deepEqual(r.urls, [seed.politicians.zamora_nm.url]);
  const mz = on.rows.find((x) => x.pid === "martin_zamora");
  assert.ok(mz && !mz.urls.some((u) => u.toLowerCase() === seed.politicians.zamora_nm.url.toLowerCase()), "martin_zamora no longer holds the NM House page");
});

console.log("\n" + passed + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
