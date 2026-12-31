#!/usr/bin/env node
// test-state-leg-url-seed-b3.mjs — state-legislator URL seed, batch 3 (NH, plus akers_wv, mesnard_az, shope_az).
// No network, no database.
//   · NH roster refresh: db/share-index.json / db/raw-ingest-full-roster-2026-11.json carry the 631 NH lawmakers from #1821;
//   · seed file schema: 425 rows (NH 422 = 401 House + 21 Senate, WV 1, AZ 2), every row reviewable, URLs unique;
//   · every seeded URL passes page-ownership.mjs as that legislator's own page;
//   · zero overlap with batch 1, batch 2 and the Open States member-page file (ids and URLs), and those files are byte-identical;
//   · dotted-initials fix in nameTokens: J.B. / J.D. / T.J. match, a lone middle initial is still dropped;
//   · merge order: batch 3 is spread last, so batch 2, batch 1 and Open States rows always win;
//   · every seeded id is an active sitting tier-3 legislator;
//   · PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves the seed out;
//   · net coverage: sitting tier-3 gap 625 -> 200.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (f) => readFileSync(path.join(root, f), "utf8");
const seed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch3.json"));
const b1 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch1.json"));
const b2 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch2.json"));
const os = JSON.parse(rd("db/raw-ingest-openstates-member-pages-2026-12.json"));
const share = JSON.parse(rd("db/share-index.json"));
const full = JSON.parse(rd("db/raw-ingest-full-roster-2026-11.json"));
const { pageOwnership } = await import(pathToFileURL(path.join(root, "netlify/lib/page-ownership.mjs")).href);
const B = await import(pathToFileURL(path.join(root, "scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs")).href);
const R = await import(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-resolve.mjs")).href);

let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

const INITIALS = { akers_wv: "WV", mesnard_az: "AZ", shope_az: "AZ" };
const KEYS = ["accepted_because", "chamber", "district", "openstates_id", "openstates_name", "state", "url"];
const norm = (u) => String(u).toLowerCase().replace(/\/$/, "");

t("NH roster refresh: share-index has 437 sitting + 209 Former NH lawmakers; full roster adds 631 NH rows", () => {
  const nh = Object.entries(share.people).filter(([, p]) => p.s === "New Hampshire");
  assert.equal(nh.filter(([, p]) => /^Former\b/.test(p.o || "")).length, 209);
  assert.equal(nh.filter(([, p]) => !/^Former\b/.test(p.o || "")).length, 437);
  assert.equal(full.politicians.filter((r) => /_nh$/.test(r.politician_id)).length >= 631, true);
});

t("NH roster refresh: the 3 ambiguous bare-name aliases are gone (john_fitzgerald, kevin_scully, thomas_walsh)", () => {
  for (const a of ["john_fitzgerald", "kevin_scully", "thomas_walsh"]) assert.equal(a in (share.personAliases || {}), false, a);
});

t("seed file: header and 425 rows (NH house 401, NH senate 21, WV house 1, AZ senate 2)", () => {
  assert.equal(seed.version, "state-leg-url-seed-batch3-v1");
  assert.equal(seed.batch, 3);
  assert.deepEqual(seed.states, ["NH", "WV", "AZ"]);
  assert.equal(Object.keys(seed.politicians).length, 425);
  const by = {};
  for (const v of Object.values(seed.politicians)) { const k = v.state + " " + v.chamber; by[k] = (by[k] || 0) + 1; }
  assert.deepEqual(by, { "NH senate": 21, "NH house": 401, "WV house": 1, "AZ senate": 2 });
  assert.equal(seed.summary.seeded, 425);
  assert.deepEqual(by, seed.summary.by_state_chamber);
});

t("seed file: every row has the record shape, an https URL, chamber house/senate, a name and review reasons", () => {
  for (const [pid, v] of Object.entries(seed.politicians)) {
    assert.deepEqual(Object.keys(v).sort(), KEYS, pid + " keys");
    assert.match(v.url, /^https:\/\/[^\s]+$/, pid + " url");
    assert.ok(["house", "senate"].includes(v.chamber), pid + " chamber");
    if (v.openstates_id !== null) assert.match(v.openstates_id, /^ocd-person\//, pid + " openstates_id");
    assert.ok(typeof v.openstates_name === "string" && v.openstates_name.trim(), pid + " openstates_name");
    assert.ok(Array.isArray(v.accepted_because) && v.accepted_because.length, pid + " accepted_because");
    if (v.state === "NH") assert.match(v.url, v.chamber === "house" ? /^https:\/\/gc\.nh\.gov\/house\/members\/member\.aspx\?pid=\d+$/ : /^https:\/\/gc\.nh\.gov\/senate\/members\/webpages\/district\d\d\.aspx$/, pid + " NH url shape");
  }
  for (const pid of Object.keys(INITIALS)) assert.ok(seed.politicians[pid], pid + " seeded");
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

t("zero overlap with batch 1, batch 2 and the Open States file (politician ids and URLs)", () => {
  for (const other of [b1, b2, os]) {
    const ids = new Set(Object.keys(other.politicians));
    const urls = new Set(Object.values(other.politicians).map((v) => norm(v.url)));
    assert.deepEqual(Object.keys(seed.politicians).filter((p) => ids.has(p)), []);
    assert.deepEqual(Object.entries(seed.politicians).filter(([, v]) => urls.has(norm(v.url))).map(([p]) => p), []);
  }
});

t("batch 1, batch 2 and the Open States file are unchanged (byte-identical to origin/main)", () => {
  for (const f of ["db/raw-ingest-state-leg-url-seed-batch1.json", "db/raw-ingest-state-leg-url-seed-batch2.json", "db/raw-ingest-openstates-member-pages-2026-12.json"]) {
    const now = readFileSync(path.join(root, f));
    for (const ref of ["HEAD", "origin/main"]) {
      let old;
      try { old = execFileSync("git", ["show", ref + ":" + f], { cwd: root, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { continue; }
      assert.ok(now.equals(old), f + " differs from " + ref);
    }
  }
});

t("dotted-initials fix: J.B. / J.D. / T.J. names match; lone middle initials and different initials behave as before", () => {
  assert.deepEqual(R.nameTokens("J.B. Akers"), ["jb", "akers"]);
  assert.deepEqual(R.nameTokens("J. D. Mesnard"), ["jd", "mesnard"]);
  assert.deepEqual(R.nameTokens("T.J. Shope"), ["tj", "shope"]);
  assert.equal(R.sameName("J.B. Akers", "J.B. Akers"), true);
  assert.equal(R.sameName("J.D. Mesnard", "J.D. Mesnard"), true);
  assert.equal(R.sameName("T.J. Shope", "T.J. Shope"), true);
  assert.equal(R.sameName("J.D. Mesnard", "JD Mesnard"), true);
  assert.equal(R.sameName("J.B. Akers", "J.D. Akers"), false);
  assert.deepEqual(R.nameTokens("John Q. Public"), ["john", "public"]);
  assert.deepEqual(R.nameTokens("George W. Bush"), ["george", "bush"]);
  assert.deepEqual(R.nameTokens("A. Smith"), ["smith"]);
  assert.equal(R.sameName("John Q. Public", "Jane Public"), false);
});

t("merge order: batch 3 is spread last, so batch 2, batch 1 and Open States rows always win", () => {
  const core = rd("netlify/lib/raw-ingest-core.mjs");
  assert.ok(core.includes("...(STATE_LEG_URL_SEED_BATCH2.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH3.politicians || {})"), "batch 3 spread after batch 2");
  // Batch 4 may be spread after batch 3; nothing else may sit between batch 2 and batch 3.
  assert.ok(!core.includes("...(STATE_LEG_URL_SEED_BATCH3.politicians || {}), ...(STATE_LEG_URL_SEED_BATCH2.politicians || {})"), "batch 2 not after batch 3");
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
const seedIds = new Set(Object.keys(seed.politicians));
const earlierIds = new Set([...Object.keys(b1.politicians), ...Object.keys(b2.politicians)]);
// Batch 4 (spread after batch 3) touches its own rows too; they are not "rows batch 3 does not seed".
const b4 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch4.json"));
const rc = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-roster-cleanup.json")); // roster-cleanup seed, spread after batch 4
const mh = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-mi-hi.json")); // Michigan + Hawaii seed, spread after the roster-cleanup seed
// Maine 133rd seed (spread last, after the Michigan + Hawaii seed): its 15 chamber-move rows and 6 cleared stale rows are not "rows batch 3 does not seed";
// its seeded URLs count as added later, like batch 4, the roster-cleanup seed and the Michigan + Hawaii seed.
const me = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-maine-133rd.json"));
const f4 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-final-4.json")); // final-4 seed (howell_mt), spread last, after the Maine 133rd seed
const alSeed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-al.json")); // Alabama full-roster seed, spread right before the Kansas seed and the final-4 seed
const iaSeed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ia.json")); // Iowa full-roster seed, spread after the Kansas seed and before the final-4 seed
const b4Ids = new Set([...Object.keys(b4.politicians), ...Object.keys(rc.politicians), ...Object.keys(mh.politicians), ...Object.keys(me.politicians), ...Object.keys(f4.politicians), ...Object.keys(alSeed.politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ks.json")).politicians), ...Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ky.json")).politicians), ...Object.keys(iaSeed.politicians)]);
const b4Urls = new Map([...Object.entries(b4.politicians), ...Object.entries(rc.politicians), ...Object.entries(mh.politicians), ...Object.entries(me.politicians).filter(([, v]) => v.url), ...Object.entries(f4.politicians)].map(([p, v]) => [p, v.url]));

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

t("env kill switch: PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves batch 3 out; with it on all 425 rows resolve by step 6", () => {
  assert.equal(on.seedApplied, true);
  assert.equal(off.seedApplied, false);
  assert.equal(off.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates").length, 0, "no batch-3 row resolved by step 6 while disabled");
  const seedUrls = new Set(Object.values(seed.politicians).map((v) => v.url));
  assert.equal(off.rows.filter((r) => seedIds.has(r.pid) && r.urls.some((u) => seedUrls.has(u))).length, 0, "no seeded URL on a batch-3 row while disabled");
  assert.equal(on.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates").length, 425);
  const rows = new Map(on.rows.map((r) => [r.pid, r]));
  for (const [pid, v] of Object.entries(seed.politicians)) assert.ok(rows.get(pid).urls.includes(v.url), pid + " carries its seeded URL");
});

t("every row batch 3 does not seed is unchanged by batch 3; no row loses a URL", () => {
  const b = new Map(off.rows.map((r) => [r.pid, r]));
  // With the kill switch on, batches 1 and 2 are off too, so compare only rows outside every seed batch.
  let changedOutside = 0, lost = 0;
  for (const r of on.rows) {
    const o = b.get(r.pid);
    if (!seedIds.has(r.pid) && !earlierIds.has(r.pid) && !b4Ids.has(r.pid) && r.json !== o.json) changedOutside++;
    if (o.urls.length && !r.urls.length) lost++;
  }
  assert.equal(changedOutside, 0);
  assert.equal(lost, 0);
});

t("earlier resolutions are unchanged: batch 1 still resolves 306 rows by Open States (311 before the Dec 28 discovery fold gave turner_ok, vincent_nm, walsh_de, williams_de and woods_nm their own campaign or personal sites) and batch 2 its 239 (260 before the same fold gave 21 batch-2 legislators in AZ, WV and IN their own campaign sites)", () => {
  const res = new Map(on.res.filter((x) => x.via === "openstates").map((x) => [x.pid, x.url]));
  for (const src of [b1, b2]) for (const [pid, v] of Object.entries(src.politicians)) if (res.has(pid)) assert.equal(res.get(pid), v.url, pid);
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b1.politicians).length, 306);
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b2.politicians).length, 239);
});

t("net coverage: sitting tier-3 gap 549 -> 124 (was 550 -> 125 before the Dec 28 discovery fold gave yolanda_jaramillo_nm her own campaign site; NH 422 -> 0, WV 1 -> 0, AZ 2 -> 0; was 625 -> 200 before the Dec 2026 roster cleanup marked 21 departed gap rows Former, and 604 -> 179 before the Maine 133rd cleanup marked 65 departed Maine gap rows Former; gallant_nv and gorman_de count as gaps until the roster-cleanup seed)", () => {
  const b3Urls = new Map(Object.entries(seed.politicians).map(([p, v]) => [p, v.url]));
  // A URL that batch 4 added later does not count as "had before batch 3".
  const hadBefore = (r) => r.urls.some((u) => u !== b3Urls.get(r.pid) && !(b4Ids.has(r.pid) && u === b4Urls.get(r.pid)));
  const gapAfter = (r) => !r.urls.length || (b4Ids.has(r.pid) && !r.urls.some((u) => !(b4Ids.has(r.pid) && u === b4Urls.get(r.pid)))); // rows whose only URL came from batch 4 were still gaps right after batch 3
  let before = 0, after = 0;
  const per = {};
  for (const r of on.rows) {
    const st = r.tier === 3 ? sittingAny(r.pid) : null;
    if (!st) continue;
    per[st] = per[st] || { b: 0, a: 0 };
    if (gapAfter(r)) { after++; per[st].a++; }
    if (!r.urls.length || ((seedIds.has(r.pid) || b4Ids.has(r.pid)) && !hadBefore(r))) { before++; per[st].b++; } // rows whose only URL came from batch 4 were gaps before batch 3
  }
  console.log("    gap before -> after:", before, "->", after, JSON.stringify(per));
  assert.equal(before, 549);
  assert.equal(after, 124);
  assert.deepEqual([per.NH.b, per.NH.a, per.WV.b, per.WV.a, per.AZ.b, per.AZ.a], [422, 0, 1, 0, 2, 0]);
});

console.log("\n" + passed + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
