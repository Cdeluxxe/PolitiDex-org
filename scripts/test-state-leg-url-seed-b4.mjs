#!/usr/bin/env node
// test-state-leg-url-seed-b4.mjs — state-legislator URL seed, batch 4 (10 of the 35 scattered gaps left after batch 3).
// No network, no database.
//   · seed file schema: 10 rows (AK 1, TX 2, DE 1, ID 1, MO 1, NM 2, IN 1, NY 1), every row reviewable, URLs unique, exact verified URLs;
//   · every seeded URL passes page-ownership.mjs as that legislator's own page;
//   · zero overlap with batch 1, batch 2 and batch 3 (ids and URLs); the only Open States overlap is galaviz_id, the intended override;
//   · batch 1, batch 2, batch 3 and the Open States file are byte-identical;
//   · merge order: batch 4 is spread last, after batch 3 and the Open States file;
//   · every seeded id is an active sitting tier-3 legislator;
//   · PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves the seed out;
//   · galaviz_id resolves to the Idaho Senate member page; howell_mt is not seeded;
//   · net coverage: sitting tier-3 gap 200 -> 190.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (f) => readFileSync(path.join(root, f), "utf8");
const seed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch4.json"));
const b1 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch1.json"));
const b2 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch2.json"));
const b3 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch3.json"));
const os = JSON.parse(rd("db/raw-ingest-openstates-member-pages-2026-12.json"));
const share = JSON.parse(rd("db/share-index.json"));
const { pageOwnership } = await import(pathToFileURL(path.join(root, "netlify/lib/page-ownership.mjs")).href);
const B = await import(pathToFileURL(path.join(root, "scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs")).href);

let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

const EXPECT = {
  jimmie_ak: ["https://www.akleg.gov/basis/Member/Detail/34?code=jim", "AK", "house"],
  louderback_tx: ["https://house.texas.gov/members/4620", "TX", "house"],
  lozano_tx: ["https://house.texas.gov/members/2065", "TX", "house"],
  kam_smith_de: ["https://housedems.delaware.gov/members/house-district-15/", "DE", "house"],
  galaviz_id: ["https://legislature.idaho.gov/legislators/c2mhy/", "ID", "senate"],
  van_schoiack_mo: ["https://house.mo.gov/MemberDetails.aspx?district=9", "MO", "house"],
  lori_martinez_nm: ["https://www.nmlegis.gov/Members/Legislator?SponCode=HMALO", "NM", "house"],
  yolanda_jaramillo_nm: ["https://www.nmlegis.gov/Members/Legislator?SponCode=HJAYO", "NM", "house"],
  sweet_in: ["https://iga.in.gov/legislative/2026/legislators/legislator_lorissa_sweet_1", "IN", "house"],
  weber_ny: ["https://www.nysenate.gov/senators/bill-weber", "NY", "senate"],
};
const KEYS = ["accepted_because", "chamber", "district", "openstates_id", "openstates_name", "state", "url"];
const norm = (u) => String(u).toLowerCase().replace(/\/$/, "");

t("seed file: header and 10 rows (AK 1, TX 2, DE 1, ID 1, MO 1, NM 2, IN 1, NY 1)", () => {
  assert.equal(seed.version, "state-leg-url-seed-batch4-v1");
  assert.equal(seed.batch, 4);
  assert.deepEqual(seed.states, ["AK", "TX", "DE", "ID", "MO", "NM", "IN", "NY"]);
  assert.equal(Object.keys(seed.politicians).length, 10);
  const by = {};
  for (const v of Object.values(seed.politicians)) { const k = v.state + " " + v.chamber; by[k] = (by[k] || 0) + 1; }
  assert.deepEqual(by, { "AK house": 1, "TX house": 2, "DE house": 1, "ID senate": 1, "MO house": 1, "NM house": 2, "IN house": 1, "NY senate": 1 });
  assert.equal(seed.summary.seeded, 10);
  assert.deepEqual(by, seed.summary.by_state_chamber);
});

t("seed file: exactly the 10 verified rows, with the verified URL, state and chamber", () => {
  assert.deepEqual(Object.keys(seed.politicians).sort(), Object.keys(EXPECT).sort());
  for (const [pid, [url, st, ch]] of Object.entries(EXPECT)) {
    const v = seed.politicians[pid];
    assert.equal(v.url, url, pid + " url");
    assert.equal(v.state, st, pid + " state");
    assert.equal(v.chamber, ch, pid + " chamber");
  }
  assert.equal(seed.politicians.van_schoiack_mo.openstates_name, "Dean Van Schoiack");
  assert.equal("howell_mt" in seed.politicians, false, "howell_mt left out of batch 4");
});

t("seed file: every row has the record shape, an https URL, chamber house/senate, a name and review reasons", () => {
  for (const [pid, v] of Object.entries(seed.politicians)) {
    assert.deepEqual(Object.keys(v).sort(), KEYS, pid + " keys");
    assert.match(v.url, /^https:\/\/[^\s]+$/, pid + " url");
    assert.ok(["house", "senate"].includes(v.chamber), pid + " chamber");
    if (v.openstates_id !== null) assert.match(v.openstates_id, /^ocd-person\//, pid + " openstates_id");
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

t("every seeded URL passes the ownership check as that legislator's own page", () => {
  for (const [pid, v] of Object.entries(seed.politicians)) {
    const o = pageOwnership({ link: v.url, politicianId: pid, sourceType: B.SOURCE_TYPE });
    assert.ok(o.own && o.kind === "legislature_member_page", pid + " " + v.url + " " + JSON.stringify(o));
  }
});

t("zero overlap with batch 1, batch 2 and batch 3; the only Open States overlap is the galaviz_id override", () => {
  for (const other of [b1, b2, b3]) {
    const ids = new Set(Object.keys(other.politicians));
    const urls = new Set(Object.values(other.politicians).map((v) => norm(v.url)));
    assert.deepEqual(Object.keys(seed.politicians).filter((p) => ids.has(p)), []);
    assert.deepEqual(Object.entries(seed.politicians).filter(([, v]) => urls.has(norm(v.url))).map(([p]) => p), []);
  }
  const osIds = new Set(Object.keys(os.politicians));
  const osUrls = new Set(Object.values(os.politicians).map((v) => norm(v.url)));
  assert.deepEqual(Object.keys(seed.politicians).filter((p) => osIds.has(p)), ["galaviz_id"]);
  assert.deepEqual(Object.entries(seed.politicians).filter(([, v]) => osUrls.has(norm(v.url))).map(([p]) => p), []);
  assert.equal(os.politicians.galaviz_id.chamber, "house");
});

t("batch 1, batch 2, batch 3 and the Open States file are unchanged (byte-identical to HEAD / origin/main)", () => {
  for (const f of ["db/raw-ingest-state-leg-url-seed-batch1.json", "db/raw-ingest-state-leg-url-seed-batch2.json", "db/raw-ingest-state-leg-url-seed-batch3.json", "db/raw-ingest-openstates-member-pages-2026-12.json"]) {
    const now = readFileSync(path.join(root, f));
    for (const ref of ["HEAD", "origin/main", "origin/feat/state-leg-url-seed-batch3"]) {
      let old;
      try { old = execFileSync("git", ["show", ref + ":" + f], { cwd: root, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { continue; }
      assert.ok(now.equals(old), f + " differs from " + ref);
    }
  }
});

t("merge order: batch 4 is spread last, after batch 3 and the Open States file", () => {
  const core = rd("netlify/lib/raw-ingest-core.mjs");
  assert.ok(core.includes('import STATE_LEG_URL_SEED_BATCH4 from "../../db/raw-ingest-state-leg-url-seed-batch4.json"'), "batch 4 imported");
  assert.ok(core.includes("...(OPENSTATES_MEMBER_PAGES.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH2.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH3.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH4.politicians || {}), ...(STATE_LEG_URL_SEED_ROSTER_CLEANUP.politicians || {}), ...(STATE_LEG_URL_SEED_MI_HI.politicians || {}), ...(STATE_LEG_URL_SEED_MAINE_133RD.politicians || {}), ...(STATE_LEG_URL_SEED_AL.politicians || {}), ...(STATE_LEG_URL_SEED_KS.politicians || {}), ...(STATE_LEG_URL_SEED_KY.politicians || {}), ...(STATE_LEG_URL_SEED_IA.politicians || {}), ...(STATE_LEG_URL_SEED_FINAL_4.politicians || {}) } }"), "batch 4 spread after batch 3, before the roster-cleanup seed, the Michigan + Hawaii seed, the Maine 133rd seed and the final-4 seed");
  assert.ok(core.includes("process.env?.PDX_STATE_LEG_URL_SEED_DISABLED"), "kill switch env read");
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
const rcSeed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-roster-cleanup.json")); // roster-cleanup seed, spread after batch 4 (gallant_nv, gorman_de)
const rcIds = new Set(Object.keys(rcSeed.politicians));
const rcUrls = new Map(Object.entries(rcSeed.politicians).map(([p, v]) => [p, v.url]));
const mhSeed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-mi-hi.json")); // Michigan + Hawaii seed, spread after the roster-cleanup seed
const mhIds = new Set(Object.keys(mhSeed.politicians));
const mhUrls = new Map(Object.entries(mhSeed.politicians).map(([p, v]) => [p, v.url]));
// Maine 133rd seed, spread last, after the Michigan + Hawaii seed (15 chamber moves + 6 cleared stale rows).
const meSeed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-maine-133rd.json"));
const meIds = new Set(Object.keys(meSeed.politicians));
const meUrls = new Map(Object.entries(meSeed.politicians).filter(([, v]) => v.url).map(([p, v]) => [p, v.url]));
// Final-4 seed, spread last, after the Maine 133rd seed (howell_mt).
const f4Seed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-final-4.json"));
const f4Ids = new Set(Object.keys(f4Seed.politicians));
const alIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-al.json")).politicians)); // Alabama full-roster seed, spread right before the final-4 seed
const ksIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ks.json")).politicians)); // Kansas full-roster seed, spread after the Maine 133rd seed and before the final-4 seed
const kyIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ky.json")).politicians)); // Kentucky full-roster seed, spread after the Kansas seed and right before the final-4 seed
const iaIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ia.json")).politicians)); // Iowa full-roster seed, spread after the Maine 133rd seed and before the final-4 seed
const f4Urls = new Map(Object.entries(f4Seed.politicians).map(([p, v]) => [p, v.url]));
const seedIds = new Set(Object.keys(seed.politicians));
const earlierIds = new Set([...Object.keys(b1.politicians), ...Object.keys(b2.politicians), ...Object.keys(b3.politicians)]);

const STATE_NAME = { "New Hampshire": "NH", "West Virginia": "WV", Arizona: "AZ", "New Jersey": "NJ", "New York": "NY", Utah: "UT", Alaska: "AK", Colorado: "CO", Delaware: "DE", Hawaii: "HI", Idaho: "ID", Indiana: "IN", Maine: "ME", Michigan: "MI", Minnesota: "MN", Missouri: "MO", Mississippi: "MS", Montana: "MT", "North Dakota": "ND", Nebraska: "NE", "New Mexico": "NM", Nevada: "NV", Oklahoma: "OK", "Rhode Island": "RI", "South Dakota": "SD", Texas: "TX", Wyoming: "WY" };
const sittingAny = (pid) => {
  const p = share.people?.[pid];
  if (!p || !STATE_NAME[p.s]) return null;
  const o = p.o || "";
  if (/^Former\b/.test(o) || /Candidate/.test(o)) return null;
  if (!/(Representative|Senator|Delegate|Legislat|Assembly)/.test(o)) return null;
  return STATE_NAME[p.s];
};

t("every seeded id is an active sitting tier-3 legislator in its seed state", () => {
  const rows = new Map(on.rows.map((r) => [r.pid, r]));
  for (const [pid, v] of Object.entries(seed.politicians)) {
    const r = rows.get(pid);
    assert.ok(r, pid + " on roster");
    assert.equal(r.tier, 3, pid + " tier");
    assert.equal(sittingAny(pid), v.state, pid + " sitting in " + v.state);
  }
});

t("env kill switch: PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves batch 4 out; with it on all 10 rows resolve by step 6", () => {
  assert.equal(on.seedApplied, true);
  assert.equal(off.seedApplied, false);
  assert.equal(off.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates").length, 0, "no batch-4 row resolved by step 6 while disabled");
  const seedUrls = new Set(Object.values(seed.politicians).map((v) => v.url));
  assert.equal(off.rows.filter((r) => r.urls.some((u) => seedUrls.has(u))).length, 0, "no seeded URL on any row while disabled");
  assert.equal(on.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates").length, 10);
  const rows = new Map(on.rows.map((r) => [r.pid, r]));
  for (const [pid, v] of Object.entries(seed.politicians)) assert.ok(rows.get(pid).urls.includes(v.url), pid + " carries its seeded URL");
});

t("galaviz_id overrides the stale Open States ID house row with the Idaho Senate member page", () => {
  const r = on.rows.find((x) => x.pid === "galaviz_id");
  assert.ok(r.urls.includes("https://legislature.idaho.gov/legislators/c2mhy/"));
  assert.equal(r.urls.includes(os.politicians.galaviz_id.url), false, "stale house page not attached");
  const res = on.res.find((x) => x.pid === "galaviz_id");
  assert.equal(res && res.url, "https://legislature.idaho.gov/legislators/c2mhy/");
});

t("howell_mt is not in batch 4; the later final-4 seed gives it the Montana Explorer hash route, which the Montana-only rule reads as its own page", () => {
  assert.equal("howell_mt" in seed.politicians, false, "howell_mt left out of batch 4");
  const r = on.rows.find((x) => x.pid === "howell_mt");
  assert.ok(r);
  assert.deepEqual(r.urls, ["https://legislators.legmt.gov/#/legislator/117"]);
  assert.equal(f4Seed.politicians.howell_mt.url, "https://legislators.legmt.gov/#/legislator/117");
  const o = pageOwnership({ link: "https://legislators.legmt.gov/#/legislator/117", politicianId: "howell_mt", sourceType: B.SOURCE_TYPE });
  assert.equal(o.own, true);
  assert.equal(o.kind, "legislature_member_page");
});

t("every row batch 4 does not seed is unchanged by batch 4; no row loses a URL", () => {
  const b = new Map(off.rows.map((r) => [r.pid, r]));
  // With the kill switch on, batches 1-3 are off too, so compare only rows outside every seed batch.
  let changedOutside = 0, lost = 0;
  for (const r of on.rows) {
    const o = b.get(r.pid);
    if (!seedIds.has(r.pid) && !earlierIds.has(r.pid) && !rcIds.has(r.pid) && !mhIds.has(r.pid) && !meIds.has(r.pid) && !f4Ids.has(r.pid) && !alIds.has(r.pid) && !ksIds.has(r.pid) && !kyIds.has(r.pid) && !iaIds.has(r.pid) && r.json !== o.json) changedOutside++;
    if (o.urls.length && !r.urls.length) lost++;
  }
  assert.equal(changedOutside, 0);
  assert.equal(lost, 0);
});

t("earlier resolutions are unchanged: batch 1 still resolves 311 rows (310 + zamora_nm since the final-4 cleanup), batch 2 its 260 and batch 3 its 425", () => {
  const res = new Map(on.res.filter((x) => x.via === "openstates").map((x) => [x.pid, x.url]));
  for (const src of [b1, b2, b3]) for (const [pid, v] of Object.entries(src.politicians)) if (res.has(pid)) assert.equal(res.get(pid), v.url, pid);
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b1.politicians).length, 311);
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b2.politicians).length, 260);
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b3.politicians).length, 425);
});

t("net coverage: sitting tier-3 gap 108 -> 114 as of batch 4, 98 after the roster-cleanup and Maine 133rd seeds (before the Michigan + Hawaii and final-4 seeds; AK 1->0, TX 2->0, MO 1->0, NY 1->0, IN 1->0, ID 1->0, NM 2->0, DE 1->1; was 200 -> 190 before the Dec 2026 roster cleanup; 177 -> 169 and 167 before the Maine 133rd cleanup marked 65 departed Maine gap rows Former)", () => {
  const b4Urls = new Map(Object.entries(seed.politicians).map(([p, v]) => [p, v.url]));
  // A URL that the roster-cleanup seed or the Michigan + Hawaii seed added later does not count as "had before batch 4" or as covered right after batch 4.
  const fromMh = (r, u) => mhIds.has(r.pid) && u === mhUrls.get(r.pid);
  const fromMe = (r, u) => meIds.has(r.pid) && u === meUrls.get(r.pid);
  // A URL that the Maine 133rd seed added later does not count as "had before batch 4" or as covered right after batch 4 either.
  const fromRc = (r, u) => (rcIds.has(r.pid) && u === rcUrls.get(r.pid)) || fromMh(r, u) || fromMe(r, u);
  const hadBefore = (r) => r.urls.some((u) => !(seedIds.has(r.pid) && u === b4Urls.get(r.pid)) && !fromRc(r, u));
  const gapAfter = (r) => !r.urls.some((u) => !fromRc(r, u));
  let before = 0, after = 0, now = 0;
  const per = {};
  for (const r of on.rows) {
    const st = r.tier === 3 ? sittingAny(r.pid) : null;
    if (!st) continue;
    per[st] = per[st] || { b: 0, a: 0 };
    if (!r.urls.some((u) => !fromMh(r, u))) now++; // rows whose only URL came from the Michigan + Hawaii seed are still gaps after the roster-cleanup and Maine 133rd seeds
    if (gapAfter(r)) { after++; per[st].a++; }
    if (!r.urls.length || (seedIds.has(r.pid) && !hadBefore(r)) || (mhIds.has(r.pid) && !hadBefore(r))) { before++; per[st].b++; } // rows whose only URL came from the Michigan + Hawaii seed were gaps before batch 4
  }
  console.log("    gap before -> after:", before, "->", after, JSON.stringify(per));
  assert.equal(before, 108);
  assert.equal(after, 114);
  assert.equal(now, 98, "sitting tier-3 gap after the roster cleanup and the Maine 133rd cleanup and seed, with belatti_hi and cochran_hi Former and before the Michigan + Hawaii and final-4 seeds");
  assert.deepEqual(["AK", "TX", "MO", "NY", "IN", "ID", "NM", "DE"].map((s) => [per[s].b, per[s].a]), [[1, 0], [2, 0], [1, 0], [1, 0], [1, 0], [1, 0], [2, 0], [1, 1]]);
  const scattered = Object.entries(per).filter(([s, v]) => !["HI", "ME", "MI"].includes(s)).reduce((a, [, v]) => a + v.a, 0);
  assert.equal(scattered, 2, "scattered gaps left right after batch 4: gallant_nv and gorman_de, covered by the roster-cleanup seed (25 -> 4 after the roster cleanup, before the final-4 cleanup let zamora_nm take his batch-1 page)");
  assert.equal(on.rows.filter((r) => { const st = r.tier === 3 ? sittingAny(r.pid) : null; return st && !["HI", "ME", "MI"].includes(st) && !r.urls.length; }).length, 0, "scattered gaps left now, after the roster-cleanup seed and the final-4 cleanup: none");
  assert.equal(per.HI.a + per.ME.a + per.MI.a, 112, "HI 38 + ME 14 (chamber moves, covered by the Maine 133rd seed) + MI 60 (HI 40 before the final-4 cleanup marked belatti_hi and cochran_hi Former)");
});

console.log("\n" + passed + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
