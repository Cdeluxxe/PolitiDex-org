#!/usr/bin/env node
// test-eight-state-roster.mjs — Arkansas, Delaware, Hawaii, North Dakota,
// New Mexico, Oklahoma, West Virginia and Wyoming.
//
// The original pass (Dec 3, 2026) is verified unchanged against the commit
// where it landed: scripts/eight-state-roster-original.mjs. That pass promised
// to add exactly 889 rows and touch nothing else AT THAT TIME. Later passes
// added people and recorded departures, so the checks here verify the CURRENT
// roster against the current shipped seat files and share index.
//
//   node scripts/test-eight-state-roster.mjs
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import vm from "node:vm";
import { R, AT, boot } from "./state-leg-harness.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); return !!c; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + " — expected " + JSON.stringify(b) + ", got " + JSON.stringify(a));
const load = (src) => { const w = {}; w.window = w; vm.runInContext(src, vm.createContext(w)); return w; };
const J = (f) => JSON.parse(R(f));
const REC_FILE = "db/roster-state-legislators-ar-de-hi-nd-nm-ok-wv-wy-2026-12.json";
const LANDED = "9c1a4e248";
const old = AT(LANDED);

const original = spawnSync(process.execPath, [join(HERE, "eight-state-roster-original.mjs")], { cwd: join(HERE, ".."), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
process.stdout.write(original.stdout || "");
process.stderr.write(original.stderr || "");
ok(original.status === 0, "the original eight-state pass no longer verifies at " + LANDED);

console.log("\n   ── current roster");
const oldRec = JSON.parse(old(REC_FILE));
eq(J(REC_FILE).rows.map(({ name, ...rest }) => rest), oldRec.rows.map(({ name, ...rest }) => rest), "the historical eight-state record keeps every seat and id");
const REC = J(REC_FILE);
const RO = load(R("cmp-data.js")).CMP_DATA;
const BEFORE = load(AT("09cc6e0c")("cmp-data.js")).CMP_DATA;
const SI = J("db/share-index.json");
const SI0 = JSON.parse(AT("09cc6e0c")("db/share-index.json"));
const STATES = [
  ["Arkansas", "ar", "arkansas"], ["Delaware", "de", "delaware"], ["Hawaii", "hi", "hawaii"],
  ["North Dakota", "nd", "north-dakota"], ["New Mexico", "nm", "new-mexico"], ["Oklahoma", "ok", "oklahoma"],
  ["West Virginia", "wv", "west-virginia"], ["Wyoming", "wy", "wyoming"],
];
const seats = {};
for (const [, , file] of STATES) Object.assign(seats, load(R("roster-seats/" + file + ".js")).PDX_SEAT_ROSTER || {});
const slug = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const districtNo = (d) => String(d || "").replace(/^District\s+/i, "").replace(/^(HD|SD|LD)\s*/i, "").replace(/^0+(?=\d)/, "");

// Nine New Mexico legislators in this historical record left office on
// December 31, 2026. Preserve each former row and verify its successor below.
const NM_DEPARTED_2026 = {
  "joseph_hernandez_nm": "heather_scott_ellison_nm",
  "moya_nm": "rickie_allen_gonzales_nm",
  "matthews_nm": "abby_christine_foster_nm",
  "dow_nm": "david_l_mooney_nm",
  "terrazas_nm": "raul_s_turrieta_nm",
  "mcqueen_nm": "sarah_boses_nm",
  "cullen_nm": "chriselle_verene_martinez_nm",
  "murphy_nm": "stephen_ryan_dodson_nm",
  "mason_nm": "leanne_gandy_nm"
};
for (const pid of Object.keys(NM_DEPARTED_2026)) ok(REC.rows.some((r) => r.pid === pid && r.state === "New Mexico"), pid + ": departed member missing from the New Mexico record");

const ids = new Set();
for (const r of REC.rows) {
  ok(!ids.has(r.pid), "duplicate id " + r.pid); ids.add(r.pid);
  ok(/_(ar|de|hi|nd|nm|ok|wv|wy)$/.test(r.pid) || (REC.usesExistingStanceKeyId || []).some((u) => u.pid === r.pid), r.pid + ": id is not state-suffixed or declared");
  const row = RO[r.pid];
  if (!ok(row, r.pid + " is not in cmp-data.js")) continue;
  ok(!(r.pid in BEFORE), r.pid + " was already on the roster before this pass");
  eq(row.state, r.state, r.pid + " state");
  eq(row.candidate, false, r.pid + " candidate");
  ok(row.score === null && Array.isArray(row.issues) && row.issues.length === 0, r.pid + " carries a score or stances");
  const former = String(row.office || "").startsWith("Former ");
  if (former) {
    ok(/^\d{4}(-\d{2}-\d{2})?$/.test(String(row.termEnd || "")), r.pid + ": former member has a recorded term end");
    ok(!seats[r.pid], r.pid + ": former member still holds a seat");
    eq(row.office, "Former " + r.office, r.pid + ": former office");
    eq(row.name, r.name, r.pid + ": former member's name");
  } else {
    const s = seats[r.pid];
    if (ok(s, r.pid + ": current member is missing from the state seat file")) {
      eq([row.name, row.office, row.state, districtNo(row.district)], [s.name, s.office, s.state, districtNo(s.district)], r.pid + ": roster matches the current seat file");
      if (row.party) {
        eq(row.party, s.party, r.pid + ": party matches the current seat file");
      }
    }
  }
  const allowed = ["name", "office", "state", "district", "position", "candidate", "score", "kept", "broken", "pending", "icon", "issues", "termStart", "termEnd", "party"];
  eq(Object.keys(row).filter((k) => !allowed.includes(k)), [], r.pid + " carries an unexpected field");
  const sh = SI.people[r.pid];
  if (ok(sh, r.pid + " is missing from the share index")) eq(sh.n, row.name, r.pid + ": share index name");
  if (NM_DEPARTED_2026[r.pid]) {
    eq(row.office, "Former " + r.office, r.pid + ": January 2027 former office");
    eq(row.termEnd, "2026-12-31", r.pid + ": term ended December 31, 2026");
    const next = RO[NM_DEPARTED_2026[r.pid]] || {};
    eq([next.office, next.state, next.district, next.candidate, next.termStart],
      [r.office, r.state, r.district, false, "2027-01-01"], r.pid + ": successor holds the same seat from January 1, 2027");
  }
}
for (const [s] of STATES) {
  eq(REC.counts[s].statesenate + REC.counts[s].statehouse, REC.counts[s].total, s + ": record counts add up");
  eq(REC.rows.filter((r) => r.state === s).length, REC.counts[s].total, s + ": record rows");
}

// Everyone who was on the roster before the pass is still addressable, either
// by the same id or through an alias.
for (const k of Object.keys(BEFORE)) ok(RO[k] || RO[SI.personAliases[k]], k + ": an existing roster person disappeared");

const SIX = ["Fred Love", "Brenton Awa", "Cyndi Munson", "Mark Tedford", "Eric Barlow", "Martin Zamora"];
eq(REC.onFileAsCandidate.map((x) => x.name).sort(), SIX.slice().sort(), "record lists the six");
for (const n of SIX) {
  ok(Object.values(RO).some((r) => r.name === n), n + " is no longer on the roster");
  const rows = Object.entries(RO).filter(([, r]) => String(r.name || "").toLowerCase() === n.toLowerCase());
  for (const [k, r] of rows) {
    if (r.candidate && !/Governor-elect/.test(r.office)) {
      for (const [, , file] of STATES) {
        const s = seats[k];
        if (s) ok(!/Candidate/.test(s.office), n + ": a candidate is listed as a sitting officeholder");
      }
    }
    if (!BEFORE[k]) ok(!ids.has(k), n + " was counted among the original eight-state rows");
  }
}

// Current resolver: an original member who still holds the same seat resolves
// to that seat; a former member is never returned as its sitting holder.
{
  const w = boot({ state: "Delaware" });
  if (typeof w._pdxStateLegSeat !== "function" || typeof w._pdxStateLegPosition !== "function") throw new Error("the resolver did not load");
  const seat = (s, ch, d) => w._pdxStateLegSeat(s, ch, d);
  const keyFor = (s, ch, d) => {
    const n = districtNo(d);
    return s === "North Dakota" ? w.pdxLegDistrictKey("North Dakota", ch, /^\d+$/.test(n) ? n.padStart(3, "0") : "0" + n) : n;
  };
  const resolve = (r, row = r) => {
    const k = keyFor(r.state, r.chamber, row.district);
    return row.position ? w._pdxStateLegPosition(r.state, r.chamber, k, row.position) : seat(r.state, r.chamber, k);
  };
  for (const r of REC.rows) {
    const row = RO[r.pid];
    if (!row) continue;
    const same = row.office === r.office && row.district === r.district && (row.position ?? null) === (r.position ?? null);
    // North Dakota House and West Virginia Senate districts elect by position;
    // the district alone intentionally names nobody.
    const got = resolve(r, { ...row });
    if (same) eq(got, r.pid, r.state + " " + r.chamber + " " + r.district + " names " + r.pid);
    else {
      const previous = resolve(r, r);
      ok(previous !== r.pid, r.pid + " is still returned for a seat they left");
      if (previous) {
        const p = RO[previous];
        ok(p && !p.candidate && !String(p.office).startsWith("Former ") && p.state === r.state, r.pid + ": successor is a sitting member of the same state");
      }
    }
  }
  for (const [s, ch, d, pid] of [
    ["Arkansas", "statesenate", "18", null],
    ["New Mexico", "statehouse", "64", null],
    ["Oklahoma", "statehouse", "99", null],
  ]) {
    const got = seat(s, ch, d);
    if (got !== pid) {
      // A historically vacant seat may now be filled, but only by a current holder.
      const row = RO[got];
      ok(row && !row.candidate && !String(row.office).startsWith("Former ") && row.state === s && districtNo(row.district) === d && seats[got], s + " " + ch + " " + d + " has no valid current holder");
    } else ok(true, "");
  }
  // New Mexico House 64 was vacant in the historical record; Andrea R Reeb
  // took office there on January 1, 2027.
  eq(seat("New Mexico", "statehouse", 64), "andrea_r_reeb_nm", "New Mexico House 64 names its 2027 representative");
  eq([RO.andrea_r_reeb_nm?.name, RO.andrea_r_reeb_nm?.office, RO.andrea_r_reeb_nm?.state, RO.andrea_r_reeb_nm?.district, RO.andrea_r_reeb_nm?.candidate, RO.andrea_r_reeb_nm?.termStart],
    ["Andrea R Reeb", "New Mexico State Representative", "New Mexico", "District 64", false, "2027-01-01"], "New Mexico House 64: the 2027 representative's record");
  eq([w.pdxLegPositions("South Dakota", "statehouse"), w.pdxLegPositions("Washington", "statehouse"), w.pdxLegPositions("Vermont", "statesenate")], [2, 2, 3], "neighbouring position states");
}

// Aliases: preserve each old alias unless the display name became ambiguous or changed.
const names = new Map();
for (const [id, r] of Object.entries(RO)) {
  for (const key of new Set([slug(r.name)])) {
    if (!names.has(key)) names.set(key, new Set());
    names.get(key).add(id);
  }
}
for (const [alias, target] of Object.entries(SI0.personAliases)) {
  const now = SI.personAliases[alias];
  if (now === target) { ok(true, ""); continue; }
  if (SI.people[alias]) {
    // The alias now belongs to its own roster person.
    ok(!now || now === alias, alias + ": a distinct person is also aliased elsewhere");
    continue;
  }
  const oldPerson = SI0.people[target];
  const currentPerson = RO[target];
  ok(!!currentPerson || !!RO[now], alias + ": alias target disappeared");
  if (now) {
    ok(!!RO[now], alias + ": alias points to a missing person");
    ok(false, alias + ": alias changed from " + target + " to " + now);
    continue;
  }
  const renamed = currentPerson && oldPerson && slug(currentPerson.name) !== slug(oldPerson.n);
  const matching = Object.entries(RO).filter(([, r]) => slug(r.name) === alias || slug(String(r.name || "").replace(/\s+(Jr\.?|Sr\.?|II|III)$/i, "")) === alias);
  let ambiguous = matching.length > 1;
  if (!ambiguous && SI.people) {
    // Share index can include people beyond CMP_DATA.
    const others = Object.entries(SI.people).filter(([, p]) => slug(p.n) === alias);
    ambiguous = others.length > 1;
  }
  ok(renamed || ambiguous, alias + ": a share-index alias was lost without a rename or an ambiguous name");
}
for (const x of REC.nameSharedWithAnotherRecord) {
  ok(SI.people[x.pid] && x.sameDisplayNameAs.length >= 1, x.pid + ": not on the share index with a note");
  for (const o of x.sameDisplayNameAs) ok(o.pid !== x.pid && SI.people[o.pid], x.pid + " shares an id with " + o.pid);
}
for (const f of ["profile-evidence.js", "profile-alias.js"]) {
  const src = R(f), at = src.indexOf("window.PDX_PROFILE_ALIAS = window.PDX_PROFILE_ALIAS || {");
  if (!ok(at >= 0, f + ": no PDX_PROFILE_ALIAS literal")) continue;
  const A = vm.runInNewContext("(" + src.slice(src.indexOf("{", at), src.indexOf("\n    };", at) + 6).replace(/;\s*$/, "") + ")");
  for (const [k, v] of [["mike_lee", "lee"], ["mike_smith", "mike_smith_sheriff"], ["frank_burns", "burns_pa"], ["jason_barrett", "barrett_ms"]]) eq(A[k], v, f + ": " + k);
}

// Person map: no original mapping moved to a different person.
const PM1 = J("db/openstates-person-map-2026-12.json").people;
const PM0 = JSON.parse(old("db/openstates-person-map-2026-12.json")).people;
for (const k of Object.keys(PM0)) ok(PM1[k] && PM1[k].pid === PM0[k].pid, "person-map row " + k + " moved");

const EQUITY = /\bequity\b|\bshareholders?\b|\bdividends?\b|\bcrowdfund/i;
const block = String(R("cmp-data.js").split("// ── Sitting state legislators, Arkansas, Delaware")[1] || "").split("\n// ── 2026 state legislative candidates, Michigan")[0];
ok(block.length > 0, "the eight-state roster block is present");
ok(!EQUITY.test(block) && !EQUITY.test(JSON.stringify(REC)), "equity language in the eight-state roster");
ok(!/utah.first/i.test(block + JSON.stringify(REC)), "Utah-first wording");
const version = /const CACHE_VERSION = 'v(\d+)';/.exec(R("sw.js"));
ok(version && Number(version[1]) >= 635, "worker is older than v635");

console.log(failures.length
  ? "\n✗ eight-state roster: " + failures.length + " failed, " + passed + " passed\n" + failures.slice(0, 80).map((f) => "   · " + f).join("\n")
  : "\n✓ eight-state roster (current): " + passed + " checks passed");
process.exit(failures.length ? 1 : 0);
