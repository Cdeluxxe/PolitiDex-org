#!/usr/bin/env node
// Roster title changes and URL corrections must not silently drop trusted raw-ingest source data.
//   1  db/raw-ingest-official-cited-2026-11.json keeps the official pages already cited for Graham and Hern
//      (Graham is now "Former U.S. Senator"; Hern's roster title no longer matches his House host)
//   2  db/raw-ingest-pool-expansion-2026-11.json keeps Britt's five issue keys, now under the corrected
//      /media/press-releases/ address (the stance cards still cite the old /news address)
//   3  both builders agree with the committed files (--check)
//   4  a former senator whose current title is not "Former U.S. Senator" (Mullin) keeps only their own senate.gov pages
//   5  no scoring, Evidence Locker or ground-truth file is touched by this check
// node scripts/test-raw-ingest-keep-cited.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
let passed = 0; const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };

const cited = J("db/raw-ingest-official-cited-2026-11.json").politicians;
const urls = (pid) => (cited[pid] || []).map((e) => e.url);
ok(urls("graham").includes("https://www.lgraham.senate.gov"), "cited: graham keeps lgraham.senate.gov");
ok(urls("graham").some((u) => /lgraham\.senate\.gov\/public\/index\.cfm\/press-releases/.test(u)), "cited: graham keeps his press-release page");
ok(urls("kevin_hern").includes("https://hern.house.gov/press/"), "cited: kevin_hern keeps hern.house.gov/press");
ok((cited.graham || []).every((e) => e.keys.length), "cited: graham's pages still carry their issue keys");
ok((cited.kevin_hern || []).every((e) => e.keys.length), "cited: kevin_hern's page still carries its issue keys");

const pairs = J("db/raw-ingest-pool-expansion-2026-11.json").issue_pairs;
const britt = pairs.britt || {};
const key = Object.keys(britt).find((k) => /britt\.senate\.gov\/media\/press-releases$/.test(k));
ok(!!key, "pool: britt's pairs sit under /media/press-releases (the corrected address)");
ok(!Object.keys(britt).some((k) => /britt\.senate\.gov\/news$/.test(k)), "pool: no pairs left under the retired /news address");
for (const k of ["border_security", "gov_balance", "energy_production", "family_support", "israel_support"]) ok(key && britt[key].includes(k), `pool: britt keeps ${k}`);

// the resolver itself: a former or chamber-switching member keeps their own member-office host; a stranger or a candidate does not
const R = await import("../netlify/lib/raw-ingest-resolve.mjs");
const SHARE = J("db/share-index.json").people;
ok(!!R.recognizeOfficial("https://www.lgraham.senate.gov", R.identityOf("graham", SHARE.graham)), "resolver: a former senator keeps their own senate.gov host");
ok(!!R.recognizeOfficial("https://hern.house.gov/press/", R.identityOf("kevin_hern", SHARE.kevin_hern)), "resolver: a member listed in the other chamber keeps their own house.gov host");
ok(!R.recognizeOfficial("https://hern.house.gov/press/", R.identityOf("x", { n: "Kevin Hern", o: "U.S. House Candidate (OK-1)", s: "Oklahoma" })), "resolver: a candidate (never seated) is not given a member-office host");
ok(!R.recognizeOfficial("https://hern.house.gov/press/", R.identityOf("x", { n: "Pat Smith", o: "U.S. Senator", s: "Oklahoma" })), "resolver: a different surname never ties to the host");

// A former senator whose roster title is no longer "Former U.S. Senator" (Mullin: "Secretary of Homeland Security")
// keeps their OWN senate.gov office pages, because the Congress member roster lists them as a senator.
const MEMBERS = J("db/vr-member-map.json").members;
const ALIASES = J("db/share-index.json").personAliases || {};
const served = (pid) => R.withServedSenate(R.identityOf(pid, SHARE[pid]), MEMBERS, ALIASES);
ok(SHARE.mullin?.o === "Secretary of Homeland Security", "roster: mullin is listed as Secretary of Homeland Security");
ok(served("mullin").servedSenate === true, "resolver: the member roster lists mullin as a senator");
for (const u of ["https://www.mullin.senate.gov/press-releases/", "https://www.mullin.senate.gov/about/issues/border-security/"]) {
  ok(!!R.recognizeOfficial(u, served("mullin")), `resolver: mullin keeps ${u}`);
  ok(urls("mullin").includes(u), `cited: mullin keeps ${u}`);
}
ok(!R.recognizeOfficial("https://www.lgraham.senate.gov", served("mullin")), "resolver: mullin is not given another senator's senate.gov host");
ok(!R.recognizeOfficial("https://www.mullin.senate.gov/press-releases/", served("someone_else")), "resolver: another roster row is not given mullin's senate.gov host");
ok(!served("kevin_mullin").servedSenate, "resolver: kevin_mullin (House) is not marked as having served in the Senate");
ok(!R.recognizeOfficial("https://www.mullin.senate.gov/press-releases/", R.identityOf("mullin", SHARE.mullin)), "resolver: without the member-roster signal the cabinet title alone gives no senate.gov host");
ok(!R.recognizeOfficial("https://waltz.house.gov/issues/issue/?IssueID=14901", served("mike_waltz")), "resolver: a former House member with a new title is not given a house.gov host by this rule");
ok(!R.withServedSenate(R.identityOf("x", { n: "Markwayne Mullin", o: "U.S. Senate Candidate", s: "Oklahoma" }), MEMBERS, ALIASES).servedSenate, "resolver: a different roster id is never marked as having served in the Senate");
ok(!!R.recognizeOfficial("https://www.lgraham.senate.gov", served("graham")), "resolver: graham (Former U.S. Senator) still keeps his own senate.gov host");

for (const g of ["build-raw-ingest-official-cited-2026-11.mjs", "build-raw-ingest-pool-expansion-2026-11.mjs"]) {
  let out = "";
  try { out = execFileSync(process.execPath, [path.join(ROOT, "scripts", g), "--check"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { out = String(e.stderr || e.message); }
  ok(/is current/.test(out), `${g} --check: committed file is current (${out.trim().slice(0, 120)})`);
}

const src = ["scripts/build-raw-ingest-official-cited-2026-11.mjs", "scripts/build-raw-ingest-pool-expansion-2026-11.mjs"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
ok(!/stance-score-core\.mjs["']\)?[^;]*\bwrite/i.test(src) && !/writeFileSync\([^)]*(?:ground-truth|locker|stance-score)/i.test(src), "builders write no scoring, Evidence Locker or ground-truth file");

if (failures.length) { console.error(failures.map((f) => "FAIL " + f).join("\n")); console.error(`${failures.length} failed, ${passed} passed`); process.exit(1); }
console.log(`ok — ${passed} checks`);
