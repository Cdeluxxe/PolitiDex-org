#!/usr/bin/env node
// test-state-leg-url-seed-mi-hi.mjs — state-legislator URL seed, Michigan + Hawaii (batch 6, spread after the roster-cleanup seed).
// No network, no database.
//   · seed file schema: 98 rows (MI 60 = house 48 + senate 12, HI 38 = house 27 + senate 11), every row reviewable, URLs unique;
//   · Michigan: the member page on the official caucus site the official Michigan directories link (gophouse.org, housedems.com,
//     senatedems.com), or the Senate Republican member website listed by the official Senate directory (campaign_site);
//     Hawaii: the official capitol.hawaii.gov/legislature/memberpage.aspx?member=<id> page;
//   · all 98 seeded URLs pass page-ownership.mjs (own: true) for their exact politician id;
//   · negative ownership cases: shared caucus pages, another member's caucus page, the Greene surname collision,
//     non-Michigan politicians, arbitrary personal sites, http://, Hawaii memberpage without a numeric id, Hawaii bill pages,
//     a Michigan politician on a Hawaii member page;
//   · zero overlap with batches 1-4, the roster-cleanup seed and the Open States file;
//   · merge order: spread last, right after the roster-cleanup seed, under the same kill switch;
//   · every seeded id is an active sitting tier-3 legislator;
//   · PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves the seed out;
//   · belatti_hi and cochran_hi (departed Nov 3, 2026) are not seeded; the 4 dual-id Hawaii Senators use their current Senate id;
//   · net coverage: sitting tier-3 gap 167 -> 69 (MI 60 -> 0, HI 40 -> 2, ME 65, howell_mt + zamora_nm).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (f) => readFileSync(path.join(root, f), "utf8");
const seed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-mi-hi.json"));
const earlier = ["batch1", "batch2", "batch3", "batch4", "roster-cleanup"].map((b) => JSON.parse(rd("db/raw-ingest-state-leg-url-seed-" + b + ".json")));
const os = JSON.parse(rd("db/raw-ingest-openstates-member-pages-2026-12.json"));
const share = JSON.parse(rd("db/share-index.json"));
const { pageOwnership } = await import(pathToFileURL(path.join(root, "netlify/lib/page-ownership.mjs")).href);
const B = await import(pathToFileURL(path.join(root, "scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs")).href);
const ST = B.SOURCE_TYPE;

let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

const KEYS = ["accepted_because", "chamber", "district", "openstates_id", "openstates_name", "state", "url"];
const norm = (u) => String(u).toLowerCase().replace(/\/$/, "");
const hostOf = (u) => new URL(u).hostname.replace(/^www\./, "");
const MI_CAUCUS = new Set(["gophouse.org", "housedems.com", "senatedems.com"]);
const MI_SENATE_SITES = { huizenga_mi: "https://senatormarkhuizenga.com/", lauwers_mi: "https://www.senatordanlauwers.com/", theis_mi: "https://www.senatorlanatheis.com/", victory_mi: "https://www.senatorrogervictory.com/" };
const DUAL_ID_SENATE = { decoite_hi: "161", keohokalole_hi: "187", mckelvey_hi: "241", wakai_hi: "217" };
const DEPARTED_HI = ["belatti_hi", "cochran_hi"];

t("seed file: header and 98 rows (MI house 48, MI senate 12, HI house 27, HI senate 11)", () => {
  assert.equal(seed.version, "state-leg-url-seed-mi-hi-v1");
  assert.equal(seed.batch, 6);
  assert.deepEqual(seed.states, ["MI", "HI"]);
  assert.equal(Object.keys(seed.politicians).length, 98);
  const by = {};
  for (const v of Object.values(seed.politicians)) { const k = v.state + " " + v.chamber; by[k] = (by[k] || 0) + 1; }
  assert.deepEqual(by, { "HI house": 27, "MI senate": 12, "HI senate": 11, "MI house": 48 });
  assert.equal(Object.values(seed.politicians).filter((v) => v.state === "MI").length, 60);
  assert.equal(Object.values(seed.politicians).filter((v) => v.state === "HI").length, 38);
  assert.equal(seed.summary.seeded, 98);
  assert.deepEqual(by, seed.summary.by_state_chamber);
  assert.deepEqual(seed.summary.skipped_departed, DEPARTED_HI);
});

t("seed file: every row has the record shape, an https URL, chamber house/senate, a name and review reasons", () => {
  for (const [pid, v] of Object.entries(seed.politicians)) {
    assert.deepEqual(Object.keys(v).sort(), KEYS, pid + " keys");
    assert.match(v.url, /^https:\/\/[^\s]+$/, pid + " url");
    assert.ok(["MI", "HI"].includes(v.state), pid + " state");
    assert.ok(["house", "senate"].includes(v.chamber), pid + " chamber");
    if (v.openstates_id !== null) assert.match(v.openstates_id, /^ocd-person\//, pid + " openstates_id");
    assert.ok(typeof v.openstates_name === "string" && v.openstates_name.trim(), pid + " openstates_name");
    assert.ok(Array.isArray(v.accepted_because) && v.accepted_because.length, pid + " accepted_because");
  }
});

t("seed file: URLs unique within the seed; hosts are the three Michigan caucus sites, the 4 Senate Republican member sites, or capitol.hawaii.gov", () => {
  const seen = new Map();
  for (const [pid, v] of Object.entries(seed.politicians)) {
    const n = norm(v.url);
    assert.ok(!seen.has(n), v.url + " on both " + seen.get(n) + " and " + pid);
    seen.set(n, pid);
    const h = hostOf(v.url);
    if (v.state === "HI") {
      assert.equal(h, "capitol.hawaii.gov", pid);
      assert.match(v.url, /^https:\/\/www\.capitol\.hawaii\.gov\/legislature\/memberpage\.aspx\?member=\d+$/, pid);
    } else if (pid in MI_SENATE_SITES) {
      assert.equal(v.url, MI_SENATE_SITES[pid], pid);
    } else {
      assert.ok(MI_CAUCUS.has(h), pid + " host " + h);
    }
  }
  const hosts = {};
  for (const v of Object.values(seed.politicians)) { const h = hostOf(v.url); hosts[h] = (hosts[h] || 0) + 1; }
  assert.equal(hosts["gophouse.org"], 24);
  assert.equal(hosts["housedems.com"], 24);
  assert.equal(hosts["senatedems.com"], 8);
  assert.equal(hosts["capitol.hawaii.gov"], 38);
});

t("Hawaii: the 4 dual-id Senators use their current Senate member id (DeCoite 161, Keohokalole 187, McKelvey 241, Wakai 217)", () => {
  for (const [pid, id] of Object.entries(DUAL_ID_SENATE)) {
    const v = seed.politicians[pid];
    assert.ok(v, pid + " seeded");
    assert.equal(v.chamber, "senate", pid);
    assert.equal(new URL(v.url).searchParams.get("member"), id, pid);
  }
  const ids = Object.values(seed.politicians).filter((v) => v.state === "HI").map((v) => new URL(v.url).searchParams.get("member"));
  assert.equal(new Set(ids).size, 38, "Hawaii member ids unique");
});

t("Hawaii: belatti_hi and cochran_hi (departed Nov 3, 2026) are not seeded; Maine is left to its own PR", () => {
  for (const pid of DEPARTED_HI) assert.equal(pid in seed.politicians, false, pid + " not seeded");
  assert.deepEqual(Object.keys(seed.politicians).filter((p) => p.endsWith("_me")), []);
});

t("all 98 seeded URLs (60 MI + 38 HI) pass page-ownership.mjs (own: true) for their exact politician id", () => {
  let mi = 0, hi = 0;
  for (const [pid, v] of Object.entries(seed.politicians)) {
    const o = pageOwnership({ link: v.url, politicianId: pid, sourceType: ST });
    assert.equal(o.own, true, pid + " " + v.url + " " + JSON.stringify(o));
    if (pid in MI_SENATE_SITES) assert.equal(o.kind, "campaign_site", pid + " Senate member website names them");
    else assert.equal(o.kind, "legislature_member_page", pid + " " + JSON.stringify(o));
    if (v.state === "MI") mi++; else hi++;
  }
  assert.equal(mi, 60);
  assert.equal(hi, 38);
});

const rejected = (pid, link, why) => {
  const o = pageOwnership({ link, politicianId: pid, sourceType: ST });
  assert.equal(o.own, false, why + ": " + pid + " " + link + " " + JSON.stringify(o));
};

t("negative: shared caucus root, news and press-release pages are rejected", () => {
  for (const [pid, link] of [
    ["anthony_mi", "https://senatedems.com/"], ["anthony_mi", "https://senatedems.com/news"], ["anthony_mi", "https://senatedems.com/press-releases"],
    ["carra_mi", "https://gophouse.org/"], ["carra_mi", "https://gophouse.org/news/"], ["carra_mi", "https://gophouse.org/press-releases/"],
    ["brixie_mi", "https://housedems.com/"], ["brixie_mi", "https://housedems.com/news/"], ["brixie_mi", "https://housedems.com/press-releases/"],
    ["anthony_mi", "https://senatedems.com/members"], ["brixie_mi", "https://housedems.com/representatives/"],
  ]) rejected(pid, link, "shared caucus page");
});

t("negative: another member's caucus page is rejected", () => {
  rejected("anthony_mi", "https://senatedems.com/bayer", "another member's page");
  rejected("bayer_mi", "https://senatedems.com/anthony", "another member's page");
  rejected("carra_mi", "https://gophouse.org/member/RepJaimeGreene/posts", "another member's page");
  rejected("brixie_mi", "https://housedems.com/matt-koleszar/", "another member's page");
  rejected("anthony_mi", seed.politicians.anthony_mi.url.replace("anthony", "irwin"), "another member's page");
});

t("negative: senatedems.com/greene is rejected for jaime_greene_mi (surname collision with Sen. Chedrick Greene); her own page is accepted", () => {
  assert.equal(share.people.chedrick_greene_mi?.n, "Chedrick Greene");
  rejected("jaime_greene_mi", "https://senatedems.com/greene", "surname collision");
  rejected("jaime_greene_mi", "https://senatedems.com/greene/", "surname collision");
  const own = pageOwnership({ link: seed.politicians.jaime_greene_mi.url, politicianId: "jaime_greene_mi", sourceType: ST });
  assert.equal(own.own, true);
});

t("negative: a non-Michigan politician on a Michigan caucus domain is rejected", () => {
  rejected("gallant_nv", "https://senatedems.com/gallant", "non-MI politician");
  rejected("alcos_hi", "https://housedems.com/alcos", "non-MI politician");
  rejected("gorman_de", "https://gophouse.org/member/RepGorman/posts", "non-MI politician");
});

t("negative: an arbitrary personal site that does not name the member is rejected", () => {
  rejected("anthony_mi", "https://randomsite.com/anthony", "arbitrary personal site");
  rejected("carra_mi", "https://michiganpoliticsblog.com/steve-carra", "arbitrary personal site");
  rejected("brixie_mi", "https://example-personal-site.net/julie", "arbitrary personal site");
});

t("negative: an http:// caucus URL is rejected", () => {
  rejected("anthony_mi", "http://senatedems.com/anthony", "http caucus URL");
  rejected("carra_mi", "http://gophouse.org/member/repstevecarra/posts", "http caucus URL");
  rejected("brixie_mi", "http://housedems.com/julie-brixie/", "http caucus URL");
});

t("negative: a Hawaii memberpage.aspx without a numeric member id is rejected", () => {
  rejected("alcos_hi", "https://www.capitol.hawaii.gov/legislature/memberpage.aspx", "no member id");
  rejected("alcos_hi", "https://www.capitol.hawaii.gov/legislature/memberpage.aspx?member=", "empty member id");
  rejected("alcos_hi", "https://www.capitol.hawaii.gov/legislature/memberpage.aspx?member=abc", "non-numeric member id");
});

t("negative: a Hawaii bill page is rejected", () => {
  rejected("alcos_hi", "https://www.capitol.hawaii.gov/sessions/session2025/bills/HB1_.HTM", "bill page");
  rejected("alcos_hi", "https://www.capitol.hawaii.gov/legislature/measure_indiv.aspx?billtype=HB&billnumber=1", "bill page");
});

t("negative: a Michigan politician on a Hawaii member page is rejected", () => {
  rejected("anthony_mi", "https://www.capitol.hawaii.gov/legislature/memberpage.aspx?member=249", "MI politician on HI page");
  rejected("carra_mi", "https://www.capitol.hawaii.gov/legislature/memberpage.aspx?member=161", "MI politician on HI page");
});

t("zero overlap with batches 1-4, the roster-cleanup seed and the Open States file (ids and URLs)", () => {
  for (const other of [...earlier, os]) {
    const ids = new Set(Object.keys(other.politicians));
    const urls = new Set(Object.values(other.politicians).map((v) => norm(v.url)));
    assert.deepEqual(Object.keys(seed.politicians).filter((p) => ids.has(p)), []);
    assert.deepEqual(Object.entries(seed.politicians).filter(([, v]) => urls.has(norm(v.url))).map(([p]) => p), []);
  }
});

t("earlier seed files and the Open States file are unchanged (byte-identical to HEAD / origin/main)", () => {
  for (const f of ["batch1", "batch2", "batch3", "batch4", "roster-cleanup"].map((b) => "db/raw-ingest-state-leg-url-seed-" + b + ".json").concat(["db/raw-ingest-openstates-member-pages-2026-12.json"])) {
    const now = readFileSync(path.join(root, f));
    for (const ref of ["HEAD", "origin/main"]) {
      let old;
      try { old = execFileSync("git", ["show", ref + ":" + f], { cwd: root, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }); } catch { continue; }
      assert.ok(now.equals(old), f + " differs from " + ref);
    }
  }
});

t("merge order: the Michigan + Hawaii seed is spread right after the roster-cleanup seed, before the Maine 133rd seed, under the same kill switch", () => {
  const core = rd("netlify/lib/raw-ingest-core.mjs");
  assert.ok(core.includes('import STATE_LEG_URL_SEED_MI_HI from "../../db/raw-ingest-state-leg-url-seed-mi-hi.json"'), "mi-hi imported");
  assert.ok(core.includes("...(STATE_LEG_URL_SEED_BATCH4.politicians || {}), ...(STATE_LEG_URL_SEED_ROSTER_CLEANUP.politicians || {}), ...(STATE_LEG_URL_SEED_MI_HI.politicians || {}), ...(STATE_LEG_URL_SEED_MAINE_133RD.politicians || {}), ...(STATE_LEG_URL_SEED_AL.politicians || {}), ...(STATE_LEG_URL_SEED_KS.politicians || {}), ...(STATE_LEG_URL_SEED_KY.politicians || {}), ...(STATE_LEG_URL_SEED_IA.politicians || {}), ...(STATE_LEG_URL_SEED_FINAL_4.politicians || {}) } }"), "mi-hi spread right after the roster-cleanup seed, before the Maine 133rd seed");
  assert.ok(core.includes("STATE_LEG_URL_SEED_APPLIED\n  ? { ...OPENSTATES_MEMBER_PAGES"), "behind the shared kill switch");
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
const earlierIds = new Set(earlier.flatMap((s) => Object.keys(s.politicians)));
const meIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-maine-133rd.json")).politicians)); // Maine 133rd seed, spread after the Michigan + Hawaii seed
const f4Ids = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-final-4.json")).politicians)); // final-4 seed (howell_mt), spread last, after the Maine 133rd seed
const ksIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ks.json")).politicians)); // Kansas full-roster seed, spread before the final-4 seed // final-4 seed (howell_mt), spread last, after the Maine 133rd seed
const alIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-al.json")).politicians)); // Alabama full-roster seed, spread right before the final-4 seed
const kyIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ky.json")).politicians)); // Kentucky full-roster seed, spread after the Kansas seed and right before the final-4 seed
const iaIds = new Set(Object.keys(JSON.parse(rd("db/raw-ingest-state-leg-url-seed-ia.json")).politicians)); // Iowa full-roster seed, spread after the Maine 133rd seed and before the final-4 seed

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

t("env kill switch: PDX_STATE_LEG_URL_SEED_DISABLED=1 leaves the Michigan + Hawaii seed out; with it on all 98 rows resolve by step 6", () => {
  assert.equal(on.seedApplied, true);
  assert.equal(off.seedApplied, false);
  assert.equal(off.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates").length, 0, "no mi-hi row resolved by step 6 while disabled");
  const seedUrls = new Set(Object.values(seed.politicians).map((v) => v.url));
  assert.equal(off.rows.filter((r) => r.urls.some((u) => seedUrls.has(u))).length, 0, "no seeded URL on any row while disabled");
  assert.equal(on.res.filter((x) => seedIds.has(x.pid) && x.via === "openstates").length, 98);
  const rows = new Map(on.rows.map((r) => [r.pid, r]));
  for (const [pid, v] of Object.entries(seed.politicians)) assert.ok(rows.get(pid).urls.includes(v.url), pid + " carries its seeded URL");
});

t("every row the Michigan + Hawaii seed does not seed is unchanged; no row loses a URL", () => {
  const b = new Map(off.rows.map((r) => [r.pid, r]));
  let changedOutside = 0, lost = 0;
  for (const r of on.rows) {
    const o = b.get(r.pid);
    if (!seedIds.has(r.pid) && !earlierIds.has(r.pid) && !meIds.has(r.pid) && !f4Ids.has(r.pid) && !alIds.has(r.pid) && !ksIds.has(r.pid) && !kyIds.has(r.pid) && !iaIds.has(r.pid) && r.json !== o.json) changedOutside++;
    if (o.urls.length && !r.urls.length) lost++;
  }
  assert.equal(changedOutside, 0);
  assert.equal(lost, 0);
});

t("earlier resolutions are unchanged: batch 1 still resolves 311 rows (310 + zamora_nm since the final-4 cleanup), batch 2 its 260, batch 3 its 425 and batch 4 its 10", () => {
  const res = new Map(on.res.filter((x) => x.via === "openstates").map((x) => [x.pid, x.url]));
  for (const src of earlier) for (const [pid, v] of Object.entries(src.politicians)) if (res.has(pid)) assert.equal(res.get(pid), v.url, pid);
  const [b1, b2, b3, b4] = earlier;
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b1.politicians).length, 311);
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b2.politicians).length, 260);
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b3.politicians).length, 425);
  assert.equal(on.res.filter((x) => x.via === "openstates" && x.pid in b4.politicians).length, 10);
});

const gapsOf = (out) => {
  const per = {}; let total = 0; const ids = [];
  for (const r of out.rows) {
    const st = r.tier === 3 ? sittingAny(r.pid) : null;
    if (!st || r.urls.length) continue;
    per[st] = (per[st] || 0) + 1; total++; ids.push(r.pid);
  }
  return { per, total, ids };
};

// The shared kill switch turns every seed batch off, so "before" is measured with the seed on, treating a row whose only URL
// came from the Michigan + Hawaii seed as still a gap (the gap left after the roster-cleanup seed).
const mhUrls = new Map(Object.entries(seed.politicians).map(([p, v]) => [p, v.url]));
const fromMh = (r, u) => seedIds.has(r.pid) && u === mhUrls.get(r.pid);
const gapsBefore = (out) => {
  const per = {}; let total = 0; const ids = [];
  for (const r of out.rows) {
    const st = r.tier === 3 ? sittingAny(r.pid) : null;
    if (!st || r.urls.some((u) => !fromMh(r, u))) continue;
    per[st] = (per[st] || 0) + 1; total++; ids.push(r.pid);
  }
  return { per, total, ids };
};

t("kill switch: PDX_STATE_LEG_URL_SEED_DISABLED=1 turns every seed batch off (no Michigan + Hawaii URL attached)", () => {
  const g = gapsOf(off);
  console.log("    gap with seed disabled:", g.total, JSON.stringify(g.per));
  assert.ok(g.total > 167, "all seed batches off");
  assert.equal(g.per.MI, 60);
  assert.equal(g.per.HI, 38, "HI 40 before the final-4 cleanup marked belatti_hi and cochran_hi Former");
  assert.equal(g.per.ME, 14, "ME 65 before the Maine 133rd cleanup marked 65 departed Maine gap rows Former");
});

t("net coverage: sitting tier-3 gap 98 -> 0 (MI 60 -> 0, HI 38 -> 0, ME 0 after the Maine 133rd cleanup and seed; 102 -> 4 before the final-4 cleanup marked belatti_hi and cochran_hi Former and covered howell_mt + zamora_nm)", () => {
  const before = gapsBefore(on), after = gapsOf(on);
  console.log("    gap before -> after:", before.total, "->", after.total, JSON.stringify(after.per));
  assert.equal(before.total, 98);
  assert.equal(after.total, 0, "sitting tier-3 URL gap is closed after the final-4 cleanup");
  assert.equal(before.per.MI, 60);
  assert.equal(after.per.MI || 0, 0);
  assert.equal(before.per.HI, 38);
  assert.equal(after.per.HI || 0, 0);
  assert.equal(after.per.ME || 0, 0);
  assert.deepEqual(after.ids.filter((p) => sittingAny(p) === "HI").sort(), [], "belatti_hi and cochran_hi are Former since the final-4 cleanup");
  assert.deepEqual(after.ids.filter((p) => !["_me"].some((s) => p.endsWith(s)) && sittingAny(p) !== "HI").sort(), [], "howell_mt and zamora_nm covered by the final-4 cleanup");
});

console.log("\n" + passed + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
