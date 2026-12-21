#!/usr/bin/env node
// test-final-4-tier3-cleanup.mjs — final-4 tier-3 cleanup: belatti_hi, cochran_hi, howell_mt, zamora_nm.
// No network, no database.
//   · belatti_hi and cochran_hi (left office Nov 3, 2026) are Former with termEnd 2026-11-03, kept on the roster, out of roster-seats/hawaii.js;
//   · howell_mt resolves to the Montana Legislator Explorer page https://legislators.legmt.gov/#/legislator/117 through the final-4 seed;
//   · the Montana-only ownership rule accepts exactly https://legislators.legmt.gov/#/legislator/<digits> for a sitting Montana state legislator,
//     and refuses the root, other hash routes, http, query strings, the Montana candidate row and non-Montana members;
//   · normUrl keeps #/legislator/<digits> only for legislators.legmt.gov, so Montana member pages are not collapsed to the host root;
//   · zamora_nm resolves to https://www.nmlegis.gov/Members/Legislator?SponCode=HZAMO (batch 1's seed) after that page moved off martin_zamora;
//   · the final-4 seed is spread last and left out by PDX_STATE_LEG_URL_SEED_DISABLED=1;
//   · sitting tier-3 gap 167 -> 163 on origin/main (#1847 MI+HI and #1848 ME not merged), with 0 gaps left among the 4 rows.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (f) => readFileSync(path.join(root, f), "utf8");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { pageOwnership } = await imp("netlify/lib/page-ownership.mjs");
const RES = await imp("netlify/lib/raw-ingest-resolve.mjs");
const FRESH = await imp("netlify/lib/raw-ingest-fresh.mjs");
const B = await imp("scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs");
const seed = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-final-4.json"));
const b1 = JSON.parse(rd("db/raw-ingest-state-leg-url-seed-batch1.json"));
const share = JSON.parse(rd("db/share-index.json"));
const pool = JSON.parse(rd("db/raw-ingest-pool-expansion-2026-11.json"));

let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(rd("cmp-data.js"), ctx);
const CMP = ctx.window.CMP_DATA;
const HOWELL = "https://legislators.legmt.gov/#/legislator/117";
const ZAMORA = "https://www.nmlegis.gov/Members/Legislator?SponCode=HZAMO";
const ST = B.SOURCE_TYPE;

const coreUrl = pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href;
const coreOut = (env) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", [
  "const C = await import(" + JSON.stringify(coreUrl) + ");",
  "const rows = C.ROSTER.map((r) => ({ pid: r.politician_id, tier: r.tier, urls: [...(r.sources || []).map((s) => s && s.url), r.official && r.official.url].filter(Boolean) }));",
  "const res = C.RESOLUTION.resolved.map((x) => ({ pid: x.politician_id, via: x.via, url: x.url }));",
  "console.log(JSON.stringify({ seedApplied: C.STATE_LEG_URL_SEED_APPLIED, rows, res }));",
].join("\n")], { encoding: "utf8", maxBuffer: 1 << 30, env: { ...process.env, ...env } }));
const on = coreOut({});
const off = coreOut({ PDX_STATE_LEG_URL_SEED_DISABLED: "1" });
const row = (o, pid) => o.rows.find((r) => r.pid === pid);

const STATE_NAME = { Hawaii: "HI", Montana: "MT", "New Mexico": "NM", Maine: "ME", Michigan: "MI" };
const sittingState = (pid) => {
  const p = share.people?.[pid];
  if (!p) return null;
  const o = p.o || "";
  if (/^Former\b/.test(o) || /Candidate/.test(o)) return null;
  if (!/(Representative|Senator|Delegate|Legislat|Assembly)/.test(o)) return null;
  return p.s;
};

t("belatti_hi and cochran_hi are Former Hawaii State Representatives, termEnd 2026-11-03, still on the roster", () => {
  for (const [pid, district] of [["belatti_hi", "District 26"], ["cochran_hi", "District 14"]]) {
    const p = CMP[pid];
    assert.ok(p, pid + " kept on the roster (never deleted)");
    assert.equal(p.office, "Former Hawaii State Representative", pid + " office");
    assert.equal(p.termEnd, "2026-11-03", pid + " termEnd");
    assert.equal(p.district, district, pid + " district unchanged");
    assert.equal(p.candidate, false);
    assert.match(share.people[pid].o, /^Former /);
    assert.equal(sittingState(pid), null, pid + " no longer counted as sitting");
  }
  const seats = rd("roster-seats/hawaii.js");
  assert.equal(/"belatti_hi"|"cochran_hi"/.test(seats), false, "departed rows leave roster-seats/hawaii.js");
  const cand = ctx.window.CMP_CANDIDACIES || {};
  assert.equal("belatti_hi" in cand || "cochran_hi" in cand, false, "no stale candidacy entries");
});

t("final-4 seed: one row, howell_mt -> the Montana Explorer hash route, reviewable record shape", () => {
  assert.equal(seed.version, "state-leg-url-seed-final-4-v1");
  assert.deepEqual(Object.keys(seed.politicians), ["howell_mt"]);
  const v = seed.politicians.howell_mt;
  assert.deepEqual(Object.keys(v).sort(), ["accepted_because", "chamber", "district", "openstates_id", "openstates_name", "state", "url"]);
  assert.equal(v.url, HOWELL);
  assert.equal(v.state, "MT");
  assert.equal(v.chamber, "house");
  assert.equal(v.openstates_name, "S.J. Howell");
  assert.ok(v.accepted_because.length >= 3);
});

t("merge order: the final-4 seed is spread last, after the roster-cleanup seed, the Michigan + Hawaii seed and the Maine 133rd seed, under the shared kill switch", () => {
  const core = rd("netlify/lib/raw-ingest-core.mjs");
  assert.ok(core.includes('import STATE_LEG_URL_SEED_FINAL_4 from "../../db/raw-ingest-state-leg-url-seed-final-4.json"'), "final-4 seed imported");
  assert.ok(core.includes("...(STATE_LEG_URL_SEED_ROSTER_CLEANUP.politicians || {}), ...(STATE_LEG_URL_SEED_MI_HI.politicians || {}), ...(STATE_LEG_URL_SEED_MAINE_133RD.politicians || {}), ...(STATE_LEG_URL_SEED_AL.politicians || {}), ...(STATE_LEG_URL_SEED_KS.politicians || {}), ...(STATE_LEG_URL_SEED_KY.politicians || {}), ...(STATE_LEG_URL_SEED_IA.politicians || {}), ...(STATE_LEG_URL_SEED_FINAL_4.politicians || {}) } }"), "final-4 spread last");
  assert.ok(core.includes("process.env?.PDX_STATE_LEG_URL_SEED_DISABLED"), "kill switch env read");
});

t("howell_mt resolves to https://legislators.legmt.gov/#/legislator/117 by step 6; with the seed disabled it has no URL", () => {
  assert.deepEqual(row(on, "howell_mt").urls, [HOWELL]);
  const res = on.res.find((x) => x.pid === "howell_mt");
  assert.equal(res && res.via, "openstates");
  assert.equal(res && res.url, HOWELL);
  assert.equal(row(off, "howell_mt").urls.length, 0, "kill switch leaves howell_mt without a URL");
  assert.equal(sittingState("howell_mt"), "Montana", "howell_mt still sitting");
});

t("Montana-only ownership rule: the Explorer hash route is howell_mt's own page; root, other hash routes, http and query strings are refused", () => {
  const own = (link, pid = "howell_mt") => pageOwnership({ link, politicianId: pid, sourceType: ST });
  const ok = own(HOWELL);
  assert.ok(ok.own && ok.kind === "legislature_member_page", JSON.stringify(ok));
  for (const link of [
    "https://legislators.legmt.gov/",
    "https://legislators.legmt.gov/#/",
    "https://legislators.legmt.gov/#/lists-and-notifications",
    "https://legislators.legmt.gov/#/profile",
    "https://legislators.legmt.gov/#/legislator/abc",
    "https://legislators.legmt.gov/#/legislator/117/votes",
    "https://legislators.legmt.gov/?x=1#/legislator/117",
    "http://legislators.legmt.gov/#/legislator/117",
    "https://bills.legmt.gov/#/legislator/117",
  ]) assert.equal(own(link).own, false, link + " refused");
});

t("Montana-only ownership rule: refused for the Montana candidate row sj_howell and for non-Montana members", () => {
  for (const pid of ["sj_howell", "zamora_nm", "belatti_hi", "howell_tn"]) {
    assert.equal(pageOwnership({ link: HOWELL, politicianId: pid, sourceType: ST }).own, false, pid + " refused");
  }
  const other = pageOwnership({ link: "https://legislators.legmt.gov/#/legislator/5", politicianId: "byrne_mt", sourceType: ST });
  assert.ok(other.own && other.kind === "legislature_member_page", "another sitting Montana representative's Explorer page passes the same narrow rule");
});

t("normUrl keeps #/legislator/<digits> only for legislators.legmt.gov", () => {
  for (const norm of [RES.normUrl, FRESH.normUrl]) {
    assert.equal(norm(HOWELL), "https://legislators.legmt.gov#/legislator/117");
    assert.notEqual(norm(HOWELL), norm("https://legislators.legmt.gov/#/legislator/118"));
    assert.notEqual(norm(HOWELL), norm("https://legislators.legmt.gov/"));
    assert.equal(norm("https://legislators.legmt.gov/#/profile"), "https://legislators.legmt.gov");
    assert.equal(norm("https://example.com/#/legislator/117"), "https://example.com");
    assert.equal(norm(ZAMORA + "#top"), norm(ZAMORA));
  }
});

t("zamora_nm resolves to his NM House page; martin_zamora no longer holds it but keeps his campaign page", () => {
  assert.equal(b1.politicians.zamora_nm.url, ZAMORA);
  assert.deepEqual(row(on, "zamora_nm").urls, [ZAMORA]);
  const res = on.res.find((x) => x.pid === "zamora_nm");
  assert.equal(res && res.url, ZAMORA);
  const mz = row(on, "martin_zamora");
  assert.ok(mz, "martin_zamora kept");
  assert.equal(mz.urls.some((u) => u.toLowerCase() === ZAMORA.toLowerCase()), false);
  assert.ok(mz.urls.includes("https://zamorafornewmexico.com/"));
  const poolMz = pool.politicians.find((p) => p.politician_id === "martin_zamora");
  assert.equal(poolMz.sources.some((s) => /HZAMO/i.test(s.url)), false, "pool expansion no longer lists the NM House page on martin_zamora");
  const o = pageOwnership({ link: ZAMORA, politicianId: "zamora_nm", sourceType: ST });
  assert.ok(o.own && o.kind === "legislature_member_page", JSON.stringify(o));
  assert.equal(sittingState("zamora_nm"), "New Mexico", "zamora_nm still sitting");
});

t("gap: 0 of the 4 rows remain; overall sitting tier-3 gap is 0 with #1847 (MI+HI) and #1848 (Maine 133rd) merged (4 -> 0; was 167 -> 163 on the pre-#1847/#1848 main)", () => {
  for (const pid of ["belatti_hi", "cochran_hi"]) assert.equal(sittingState(pid), null);
  for (const pid of ["howell_mt", "zamora_nm"]) assert.ok(row(on, pid).urls.length > 0, pid + " has a URL");
  const gaps = on.rows.filter((r) => r.tier === 3 && STATE_NAME[sittingState(r.pid)] && !r.urls.length);
  const by = {};
  for (const r of gaps) { const s = STATE_NAME[sittingState(r.pid)]; by[s] = (by[s] || 0) + 1; }
  console.log("    sitting tier-3 gap now:", gaps.length, JSON.stringify(by));
  assert.equal(gaps.some((r) => ["belatti_hi", "cochran_hi", "howell_mt", "zamora_nm"].includes(r.pid)), false);
  assert.equal(by.MT || 0, 0);
  assert.equal(by.NM || 0, 0);
  assert.equal(by.HI || 0, 0);
  assert.equal(gaps.length, 0, "overall sitting tier-3 URL gap is 0");
});

console.log("\n" + passed + " passed, " + failures + " failed");
process.exit(failures ? 1 : 0);
