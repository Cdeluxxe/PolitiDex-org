#!/usr/bin/env node
// test-state-leg-url-seed-maine-133rd.mjs — Maine 133rd Legislature roster cleanup + URL seed.
// No network, no database.
//   · cmp-data.js: 66 departed 132nd members kept as "Former ..." rows with termEnd 2026-11-30; 15 chamber moves updated in place;
//     their won candidacies removed from CMP_CANDIDACIES; nobody deleted;
//   · seed file: 15 chamber-move rows (11 House -> Senate, 4 Senate -> House) + 6 cleared stale 132nd Senate /DistrictN rows;
//   · every seeded URL passes page-ownership.mjs as that legislator's own page;
//   · earlier seed files and the Open States file are byte-identical;
//   · merge order: the Maine seed is spread last, after the roster-cleanup seed, under PDX_STATE_LEG_URL_SEED_DISABLED=1;
//   · the reused /DistrictN pages resolve to the new senators, never rejected as listed for more than one row;
//   · net coverage: Maine sitting tier-3 gap 65 -> 0; overall sitting tier-3 gap 167 -> 102.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (f) => readFileSync(path.join(root, f), "utf8");
const seed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-maine-133rd.json"));
const os = JSON.parse(rd("db/raw-ingest-openstates-member-pages-2026-12.json"));
const share = JSON.parse(rd("db/share-index.json"));
const { pageOwnership } = await import(pathToFileURL(path.join(root, "netlify/lib/page-ownership.mjs")).href);
const B = await import(pathToFileURL(path.join(root, "scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs")).href);

let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

const ctx = { window: {} };
ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(rd("cmp-data.js"), ctx);
const D = ctx.window.CMP_DATA, C = ctx.window.CMP_CANDIDACIES || {};

const DEPARTED_HOUSE = "babin_me underwood_me swallow_me drinkwater_me foster_me griffin_me dodge_me doudera_me pluecker_me simmons_me crafts_me stover_me hepler_me shagoury_me rollins_me nutting_me rudnicki_me hall_me bunker_me jackson_me wood_me wadsworth_me cimino_me olsen_me chapman_me libby_me morris_me abdi_me lajoie_me sachs_me bell_me arata_me bagshaw_me cooper_me sato_me crockett_me pugh_me brennan_me skold_me dhalac_me kessler_me gramlich_me carlow_me blier_me woodsome_me lanigan_me mastraccio_me fredericks_me adams_me foley_me lavigne_me roberts_me".split(" ");
const DEPARTED_SENATE = "brad_farrin_me moore_me baldacci_me beebe_center_me bradstreet_me cyrway_me bickford_me rotundo_me jim_libby_me carney_me brenner_me rafferty_me lawrence_me rick_bennett".split(" ");
const SD = (n) => "https://legislature.maine.gov/District" + n;
const HD = (n) => "https://legislature.maine.gov/house/MemberProfiles/Details/" + n;
const MOVES = {
  daigle_me: ["Maine State Senator", "SD 1", SD(1)],
  perkins_me: ["Maine State Senator", "SD 4", SD(4)],
  caruso_me: ["Maine State Senator", "SD 5", SD(5)],
  faulkingham_me: ["Maine State Senator", "SD 6", SD(6)],
  roeder_me: ["Maine State Senator", "SD 9", SD(9)],
  matlack_me: ["Maine State Senator", "SD 12", SD(12)],
  mason_me: ["Maine State Senator", "SD 17", SD(17)],
  pomerleau_me: ["Maine State Senator", "SD 22", SD(22)],
  warren_me: ["Maine State Senator", "SD 30", SD(30)],
  sayre_me: ["Maine State Senator", "SD 34", SD(34)],
  meyer_me: ["Maine State Senator", "SD 35", SD(35)],
  bernard_me: ["Maine State Representative", "HD 3", HD(1445)],
  guerin_me: ["Maine State Representative", "HD 34", HD(76)],
  black_me: ["Maine State Representative", "HD 74", HD(22)],
  timberlake_me: ["Maine State Representative", "HD 91", HD(52)],
};
const CLEARED = {
  baldacci_me: SD(9),
  beebe_center_me: SD(12),
  jim_libby_me: SD(22),
  brenner_me: SD(30),
  rafferty_me: SD(34),
  lawrence_me: SD(35),
};

t("cmp-data.js: 66 departed 132nd members (52 House + 14 Senate) kept as Former rows with termEnd 2026-11-30", () => {
  assert.equal(DEPARTED_HOUSE.length, 52);
  assert.equal(DEPARTED_SENATE.length, 14);
  for (const pid of DEPARTED_HOUSE) {
    assert.ok(D[pid], pid + " still on the roster");
    assert.equal(D[pid].office, "Former Maine State Representative", pid);
    assert.equal(D[pid].termEnd, "2026-11-30", pid);
    assert.equal(D[pid].candidate, false, pid);
  }
  for (const pid of DEPARTED_SENATE) {
    assert.ok(D[pid], pid + " still on the roster");
    assert.equal(D[pid].office, "Former Maine State Senator", pid);
    assert.equal(D[pid].termEnd, "2026-11-30", pid);
    assert.equal(D[pid].candidate, false, pid);
  }
  const former = Object.entries(D).filter(([, v]) => v && v.state === "Maine" && /^Former Maine State (Representative|Senator)$/.test(v.office));
  assert.equal(former.length, 66);
  const src = rd("cmp-data.js");
  for (const pid of [...DEPARTED_HOUSE, ...DEPARTED_SENATE]) {
    const i = src.indexOf('\n "' + pid + '": {\n');
    assert.ok(i >= 0, pid);
    const block = src.slice(i, src.indexOf("\n },", i));
    assert.ok(block.includes('"candidate": false, "termEnd": "2026-11-30"'), pid + " termEnd right after candidate");
  }
});

t("cmp-data.js: 15 chamber moves updated in place (11 House -> Senate, 4 Senate -> House), won candidacies removed", () => {
  for (const [pid, [office, district]] of Object.entries(MOVES)) {
    assert.ok(D[pid], pid);
    assert.equal(D[pid].office, office, pid);
    assert.equal(D[pid].district, district, pid);
    assert.equal(C[pid], undefined, pid + " candidacy removed");
  }
  const me = Object.values(D).filter((v) => v && v.state === "Maine");
  assert.equal(me.filter((v) => v.office === "Maine State Senator").length, 28, "sitting Maine senators on the roster (SD 29 vacant; new senators not yet profiled)");
});

t("seed file: header, 15 chamber-move rows and 6 cleared stale rows", () => {
  assert.equal(seed.version, "state-leg-url-seed-maine-133rd-v1");
  assert.deepEqual(seed.states, ["ME"]);
  const seeded = Object.entries(seed.politicians).filter(([, v]) => v.url);
  const cleared = Object.entries(seed.politicians).filter(([, v]) => !v.url);
  assert.equal(seeded.length, 15);
  assert.equal(cleared.length, 6);
  assert.deepEqual(seeded.map(([p]) => p).sort(), Object.keys(MOVES).sort());
  for (const [pid, [, , url]] of Object.entries(MOVES)) assert.equal(seed.politicians[pid].url, url, pid);
  assert.equal(seeded.filter(([, v]) => v.chamber === "senate").length, 11);
  assert.equal(seeded.filter(([, v]) => v.chamber === "house").length, 4);
  assert.deepEqual(cleared.map(([p]) => p).sort(), Object.keys(CLEARED).sort());
  for (const [pid, url] of Object.entries(CLEARED)) {
    assert.equal(seed.politicians[pid].url, null, pid);
    assert.equal(seed.politicians[pid].cleared_url, url, pid);
    assert.equal(os.politicians[pid].url, url, pid + " stale entry still in the untouched Open States file");
  }
  assert.equal(os.politicians.timberlake_me.url, SD(17));
  const urls = seeded.map(([, v]) => v.url.toLowerCase());
  assert.equal(new Set(urls).size, urls.length, "seeded URLs unique");
});

t("every seeded URL passes the ownership check as that legislator's own page", () => {
  for (const [pid, v] of Object.entries(seed.politicians)) {
    if (!v.url) continue;
    const o = pageOwnership({ link: v.url, politicianId: pid, sourceType: B.SOURCE_TYPE });
    assert.ok(o.own && o.kind === "legislature_member_page", pid + " " + v.url + " " + JSON.stringify(o));
  }
});

t("earlier seed files and the Open States file are unchanged (byte-identical to HEAD / origin/main)", () => {
  for (const f of ["db/raw-ingest-state-leg-url-seed-batch1.json", "db/raw-ingest-state-leg-url-seed-batch2.json", "db/raw-ingest-state-leg-url-seed-batch3.json", "db/raw-ingest-state-leg-url-seed-batch4.json", "db/raw-ingest-state-leg-url-seed-roster-cleanup.json", "db/raw-ingest-openstates-member-pages-2026-12.json"]) {
    const now = readFileSync(path.join(root, f));
    for (const ref of ["HEAD", "origin/main"]) {
      let old;
      try { old = execFileSync("git", ["show", ref + ":" + f], { cwd: root, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { continue; }
      assert.ok(now.equals(old), f + " differs from " + ref);
    }
  }
});

t("merge order: the Maine 133rd seed is spread last, after the roster-cleanup seed and the Michigan + Hawaii seed, behind the shared kill switch", () => {
  const core = rd("netlify/lib/raw-ingest-core.mjs");
  assert.ok(core.includes('import STATE_LEG_URL_SEED_MAINE_133RD from "../../db/raw-ingest-state-leg-url-seed-maine-133rd.json"'), "Maine seed imported");
  assert.ok(core.includes("...(STATE_LEG_URL_SEED_ROSTER_CLEANUP.politicians || {}), ...(STATE_LEG_URL_SEED_MI_HI.politicians || {}), ...(STATE_LEG_URL_SEED_MAINE_133RD.politicians || {}), ...(STATE_LEG_URL_SEED_AL.politicians || {}), ...(STATE_LEG_URL_SEED_KS.politicians || {}), ...(STATE_LEG_URL_SEED_KY.politicians || {}), ...(STATE_LEG_URL_SEED_IA.politicians || {}), ...(STATE_LEG_URL_SEED_FINAL_4.politicians || {}) } }"), "Maine seed spread after the Michigan + Hawaii seed, before the final-4 seed");
  assert.ok(core.includes("process.env?.PDX_STATE_LEG_URL_SEED_DISABLED"), "kill switch env read");
});

const coreUrl = pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href;
const coreOut = (env) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", [
  "const C = await import(" + JSON.stringify(coreUrl) + ");",
  "const rows = C.ROSTER.map((r) => ({ pid: r.politician_id, tier: r.tier, urls: [...(r.sources || []).map((s) => s && s.url), r.official && r.official.url].filter(Boolean) }));",
  "const unres = C.RESOLUTION.unresolved.map((x) => ({ pid: x.politician_id, why: x.why }));",
  "console.log(JSON.stringify({ seedApplied: C.STATE_LEG_URL_SEED_APPLIED, rows, unres }));",
].join("\n")], { encoding: "utf8", maxBuffer: 1 << 30, env: { ...process.env, ...env } }));
const on = coreOut({});
const off = coreOut({ PDX_STATE_LEG_URL_SEED_DISABLED: "1" });
const rowsOn = new Map(on.rows.map((r) => [r.pid, r]));

const STATE_NAME = { "New Hampshire": "NH", "West Virginia": "WV", Arizona: "AZ", "New Jersey": "NJ", "New York": "NY", Utah: "UT", Alaska: "AK", Colorado: "CO", Delaware: "DE", Hawaii: "HI", Idaho: "ID", Indiana: "IN", Maine: "ME", Michigan: "MI", Minnesota: "MN", Missouri: "MO", Mississippi: "MS", Montana: "MT", "North Dakota": "ND", Nebraska: "NE", "New Mexico": "NM", Nevada: "NV", Oklahoma: "OK", "Rhode Island": "RI", "South Dakota": "SD", Texas: "TX", Wyoming: "WY" };
const sittingAny = (pid) => {
  const p = share.people?.[pid];
  if (!p || !STATE_NAME[p.s]) return null;
  const o = p.o || "";
  if (/^Former\b/.test(o) || /Candidate/.test(o)) return null;
  if (!/(Representative|Senator|Delegate|Legislat|Assembly)/.test(o)) return null;
  return STATE_NAME[p.s];
};

t("every seeded chamber-move id is an active sitting tier-3 Maine legislator", () => {
  for (const pid of Object.keys(MOVES)) {
    assert.equal(rowsOn.get(pid)?.tier, 3, pid);
    assert.equal(sittingAny(pid), "ME", pid);
  }
});

t("kill switch: with the seed on, 14 chamber moves carry their seeded page (black_me keeps his own site); with it off none do", () => {
  assert.equal(on.seedApplied, true);
  assert.equal(off.seedApplied, false);
  let carried = 0;
  for (const [pid, [, , url]] of Object.entries(MOVES)) {
    if (rowsOn.get(pid).urls.includes(url)) carried++;
    else assert.equal(pid, "black_me", pid + " missing seeded URL");
  }
  assert.equal(carried, 14);
  assert.ok(rowsOn.get("black_me").urls.length > 0, "black_me has a URL");
  const seedUrls = new Set(Object.values(MOVES).map((m) => m[2]));
  assert.equal(off.rows.filter((r) => r.urls.some((u) => seedUrls.has(u))).length, 0, "no seeded URL attached while disabled");
});

t("reused /DistrictN pages: the new senators get them; no duplicate-URL rejection; stale holders no longer carry them", () => {
  const unres = new Map(on.unres.map((u) => [u.pid, u.why]));
  for (const pid of ["roeder_me", "matlack_me", "mason_me", "pomerleau_me", "warren_me", "sayre_me", "meyer_me"]) {
    assert.ok(rowsOn.get(pid).urls.includes(MOVES[pid][2]), pid);
    assert.ok(!/more than one row/.test(unres.get(pid) || ""), pid + " duplicate rejection");
  }
  for (const [pid, url] of Object.entries(CLEARED)) assert.ok(!rowsOn.get(pid).urls.includes(url), pid + " still carries " + url);
  assert.ok(!rowsOn.get("timberlake_me").urls.includes(SD(17)), "timberlake_me still carries District17");
  for (const url of [...Object.values(CLEARED), SD(17)]) {
    const holders = on.rows.filter((r) => r.urls.some((u) => u.toLowerCase() === url.toLowerCase())).map((r) => r.pid);
    assert.ok(holders.length <= 1, url + " on " + holders.join(", "));
  }
});

t("net coverage: Maine sitting tier-3 gap 65 -> 0; overall sitting tier-3 gap 0 after the Michigan + Hawaii seed and the final-4 cleanup (4 before the final-4 cleanup: HI 2 belatti_hi, cochran_hi + howell_mt + zamora_nm)", () => {
  const per = {};
  let total = 0;
  for (const r of on.rows) {
    const st = r.tier === 3 ? sittingAny(r.pid) : null;
    if (!st || r.urls.length) continue;
    per[st] = (per[st] || 0) + 1;
    total++;
  }
  console.log("    sitting tier-3 gap now:", total, JSON.stringify(per));
  assert.equal(per.ME || 0, 0);
  assert.equal(total, 0, "sitting tier-3 URL gap closed by the final-4 cleanup");
  assert.equal(per.HI || 0, 0);
  assert.equal(per.MI || 0, 0);
});

console.log("\n" + passed + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
