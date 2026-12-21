#!/usr/bin/env node
// test-raw-ingest-openstates-member-pages.mjs — the URL resolver's step 6
// (Open States member pages) and its offline builder. No network, no database.
//   · builder: one clean name + state + chamber match, one URL unique to that
//     person that passes the Locker ownership rule, past-session pages,
//     caucus / bill / contact pages and shared pages refused;
//   · resolver: applies only to rows still page-less after steps 1–5, never
//     touches a row that already has a page, re-checks office / name / retired
//     / duplicate URLs, attaches an ordinary tier-2 state_legislature page;
//   · the committed file: every entry reviewable, URLs unique, each passes
//     pageOwnership, and the live roster resolves them only onto page-less rows;
//   · PDX_RAW_INGEST_NO_OPENSTATES turns the step off.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const R = await imp("netlify/lib/raw-ingest-resolve.mjs");
const B = await imp("scripts/build-raw-ingest-openstates-member-pages-2026-12.mjs");
const { pageOwnership } = await imp("netlify/lib/page-ownership.mjs");
let passed = 0, failures = 0;
const t = (n, f) => { try { f(); passed++; console.log("  ✓", n); } catch (e) { failures++; console.error("  ✗", n, "\n    ", e.message); } };

t("CSV parser: quotes, doubled quotes, embedded commas and newlines", () => {
  const rows = B.parseCsv('id,name,links\r\na,"Doe, Jane","https://x.gov/a;https://y.gov/b"\nb,"Say ""Hi""\nthere",\n');
  assert.equal(rows.length, 2); assert.equal(rows[0].name, "Doe, Jane"); assert.equal(rows[1].name, 'Say "Hi"\nthere');
});
t("chamber map (NE unicameral → senate)", () => {
  assert.equal(B.chamberOf("upper", "GA"), "senate"); assert.equal(B.chamberOf("lower", "GA"), "house");
  assert.equal(B.chamberOf("legislature", "NE"), "senate"); assert.equal(B.chamberOf("legislature", "DC"), null);
});
t("member page: only legislature / state gov hosts; bills, contact, caucus and past sessions refused; newest wins", () => {
  assert.deepEqual(B.memberPageOf("https://ballotpedia.org/X;https://www.legis.ga.gov/members/house/5089", R).url, "https://www.legis.ga.gov/members/house/5089");
  assert.ok(B.memberPageOf("https://ballotpedia.org/X;https://x.house.gov/", R).why);
  assert.ok(B.memberPageOf("https://www.ncleg.gov/Members/Votes/H/787;https://www.ncleg.gov/Members/Committees/H/787", R).why);
  assert.ok(B.memberPageOf("https://www.nysenate.gov/senators/jane-doe/contact", R).why);
  assert.ok(B.memberPageOf("https://www.maine.gov/housedems/doe", R).why);
  assert.ok(B.memberPageOf("https://www.flsenate.gov/Senators/2018-2020/S16", R).why);
  assert.ok(B.memberPageOf("https://le.utah.gov/house2/CofI/jdunnigan2.pdf", R).why);
  assert.equal(B.memberPageOf("http://ilga.gov/house/Rep.asp?MemberID=1;https://www.ilga.gov/House/Members/Details/3358", R).url, "https://www.ilga.gov/House/Members/Details/3358");
  assert.equal(B.memberPageOf("https://a.legis.ga.gov/members/1;https://b.legis.ga.gov/members/1", R, () => true, "https://a.legis.ga.gov/members/1").url, "https://a.legis.ga.gov/members/1");
});

const people = {
  jane_doe_ga: { n: "Jane Doe", o: "Georgia State Representative", s: "Georgia" },
  bob_roe_ga: { n: "Bob Roe", o: "Georgia State Senator", s: "Georgia" },
  cand_ga: { n: "Cara Cand", o: "Georgia State House Candidate (District 4)", s: "Georgia" },
  has_page_ga: { n: "Hal Page", o: "Georgia State Representative", s: "Georgia" },
  twin_a: { n: "Sam Twin", o: "Georgia State Representative", s: "Georgia" },
};
const records = [
  { id: "ocd-person/1", name: "Jane Doe", state: "GA", chamber: "house", links: "https://www.legis.ga.gov/members/house/1", sources: "" },
  { id: "ocd-person/2", name: "Robert Roe", state: "GA", chamber: "senate", links: "https://www.legis.ga.gov/members/senate/2", sources: "" },
  { id: "ocd-person/3", name: "Cara Cand", state: "GA", chamber: "house", links: "https://www.legis.ga.gov/members/house/3", sources: "" },
  { id: "ocd-person/4", name: "Hal Page", state: "GA", chamber: "house", links: "https://www.legis.ga.gov/members/house/4", sources: "" },
  { id: "ocd-person/5", name: "Sam Twin", state: "GA", chamber: "house", links: "https://www.legis.ga.gov/members/house/shared", sources: "" },
  { id: "ocd-person/6", name: "Other Person", state: "GA", chamber: "house", links: "https://www.legis.ga.gov/members/house/shared", sources: "" },
];
const roster = () => Object.keys(people).map((p) => ({ politician_id: p, tier: 3, sources: p === "has_page_ga" ? [{ politician_id: p, topic: "cost_living", url: "https://halpage.com/", source_class: "own_site" }] : [] }));
const doc = B.buildDoc({ roster: roster(), people, records, R, ownership: (a) => pageOwnership(a, { people }), fetchedOn: "2026-12-02" });

t("builder: sitting legislators only, nickname match, shared page refused", () => {
  assert.deepEqual(Object.keys(doc.politicians).sort(), ["bob_roe_ga", "has_page_ga", "jane_doe_ga"]);
  assert.equal(doc.politicians.bob_roe_ga.url, "https://www.legis.ga.gov/members/senate/2");
  assert.equal(doc.politicians.jane_doe_ga.openstates_id, "ocd-person/1");
  assert.ok(doc.politicians.jane_doe_ga.accepted_because.length >= 3);
  assert.ok(!doc.politicians.cand_ga, "a candidate is never matched to a sitting member's page");
  assert.ok(!doc.politicians.twin_a, "a page two Open States records list is never used");
});

t("resolver: step 6 attaches a tier-2 page only to rows still page-less", () => {
  const ro = roster();
  const rep = R.resolveRoster(ro, { people, openstates: doc });
  const page = ro.find((r) => r.politician_id === "jane_doe_ga").sources[0];
  assert.equal(page.source_tier, 2); assert.equal(page.source_class, "state_legislature"); assert.equal(page.resolved_by, "openstates");
  assert.equal(page.source_type, R.OPENSTATES_SOURCE_TYPE); assert.equal(page.url, "https://www.legis.ga.gov/members/house/1");
  assert.deepEqual(ro.find((r) => r.politician_id === "has_page_ga").sources.map((s) => s.url), ["https://halpage.com/"], "a row with a page is untouched");
  assert.equal(rep.resolved.filter((x) => x.via === "openstates").length, 2);
  assert.ok(pageOwnership({ link: page.url, politicianId: "jane_doe_ga", sourceType: page.source_type }, { people }).own);
});
t("resolver: re-checks office, name, retired and duplicate URLs", () => {
  const changed = { ...people, jane_doe_ga: { ...people.jane_doe_ga, o: "Former Georgia State Representative" } };
  let ro = roster(); let rep = R.resolveRoster(ro, { people: changed, openstates: doc });
  assert.ok(!ro.find((r) => r.politician_id === "jane_doe_ga").sources.length);
  ro = roster(); rep = R.resolveRoster(ro, { people, openstates: doc, retired: ["https://www.legis.ga.gov/members/house/1"] });
  assert.match(rep.unresolved.find((u) => u.politician_id === "jane_doe_ga").why, /open states: .*retired/);
  const dup = { politicians: { ...doc.politicians, bob_roe_ga: { ...doc.politicians.bob_roe_ga, url: doc.politicians.jane_doe_ga.url } } };
  ro = roster(); rep = R.resolveRoster(ro, { people, openstates: dup });
  assert.equal(rep.resolved.filter((x) => x.via === "openstates").length, 0);
  const renamed = { politicians: { jane_doe_ga: { ...doc.politicians.jane_doe_ga, openstates_name: "Janet Smith" } } };
  ro = roster(); R.resolveRoster(ro, { people, openstates: renamed });
  assert.ok(!ro.find((r) => r.politician_id === "jane_doe_ga").sources.length);
});
t("resolver: a step-3 portrait mismatch blocks step 6", () => {
  const ro = roster();
  const legislature = { states: { GA: { member_page: { house: "https://www.legis.ga.gov/members/house/{id}" }, portrait_ids: { jane_doe_ga: "OTHER" }, members: [{ id: "DOEJ", name: "Rep. Doe, Jane", chamber: "house" }] } } };
  const rep = R.resolveRoster(ro, { people, legislature, openstates: doc });
  assert.ok(!ro.find((r) => r.politician_id === "jane_doe_ga").sources.length);
  assert.match(rep.unresolved.find((u) => u.politician_id === "jane_doe_ga").why, /open states: the site's official portrait names a different member/);
});
t("resolver: steps 1–5 win (a row a discovered own site resolves gets no Open States page)", () => {
  const ro = roster();
  const discovered = { run_on: "2026-11-18", politicians: { jane_doe_ga: { urls: [{ url: "https://janedoeforga.com/", source_class: "own_site", source_type: "campaign site (the politician's own)", source_tier: 1, accepted_because: ["x"] }] } } };
  R.resolveRoster(ro, { people, discovered, openstates: doc });
  assert.deepEqual(ro.find((r) => r.politician_id === "jane_doe_ga").sources.map((s) => s.resolved_by), ["discovered"]);
});

// The Maine 133rd Legislature seated in Dec 2026: departed 132nd senators stay on the roster as "Former ..." rows and
// timberlake_me moved from the Senate to the House. Their committed 132nd Open States entries are historical, so the
// ownership rule is checked against the office the entry was recorded for (its state and chamber), not today's office.
const SHARE_PEOPLE = JSON.parse(readFileSync(path.join(root, "db/share-index.json"), "utf8")).people || {};
const STATE_NAMES = { ME: "Maine" };
function ownAsRecorded(pid, v) {
  const args = { link: v.url, politicianId: pid, sourceType: R.OPENSTATES_SOURCE_TYPE };
  if (pageOwnership(args).own) return true;
  const cur = SHARE_PEOPLE[pid];
  if (!cur || v.state !== "ME") return false;
  const recorded = `${STATE_NAMES[v.state]} State ${v.chamber === "senate" ? "Senator" : "Representative"}`;
  if (cur.o === recorded) return false;
  return pageOwnership(args, { people: { ...SHARE_PEOPLE, [pid]: { ...cur, o: recorded } } }).own;
}
const committed = JSON.parse(readFileSync(path.join(root, "db/raw-ingest-openstates-member-pages-2026-12.json"), "utf8"));
t("committed file: reviewable entries, unique https URLs, each passes the ownership rule", () => {
  const entries = Object.entries(committed.politicians);
  assert.ok(entries.length > 1000);
  const urls = new Set();
  for (const [pid, v] of entries) {
    assert.match(v.url, /^https:\/\//); assert.ok(v.accepted_because.length >= 3 && v.openstates_id.startsWith("ocd-person/"));
    assert.ok(!urls.has(R.normUrl(v.url)), `duplicate ${v.url}`); urls.add(R.normUrl(v.url));
    assert.ok(ownAsRecorded(pid, v), `${pid} ${v.url}`);
  }
});
// ── Allowlisted legislature hosts (page-ownership.mjs OPEN_STATES_MEMBER_HOSTS) ──
const AL = {
  pa_rep: { n: "Pat Quimby", o: "Pennsylvania State Representative", s: "Pennsylvania" },
  pa_sen: { n: "Sue Voss", o: "Pennsylvania State Senator", s: "Pennsylvania" },
  mo_rep: { n: "Mo Hale", o: "Missouri State Representative", s: "Missouri" },
  ca_asm: { n: "Cal Pruitt", o: "California State Assembly Member", s: "California" },
  la_sen: { n: "Lou Tibbs", o: "Louisiana State Senator", s: "Louisiana" },
  pa_cand: { n: "Cam Dorsey", o: "Pennsylvania State House Candidate (District 4)", s: "Pennsylvania" },
  ga_rep: { n: "Gus Yount", o: "Georgia State Representative", s: "Georgia" },
  us_rep: { n: "Uma Wexler", o: "U.S. Representative", s: "Ohio" },
  me_rep: { n: "Mana Abdi", o: "Maine State Representative", s: "Maine" },
  me_sen: { n: "Donna Bailey", o: "Maine State Senator", s: "Maine" },
};
const own = (link, pid, sourceType = R.OPENSTATES_SOURCE_TYPE) => pageOwnership({ link, politicianId: pid, sourceType }, { people: AL });
const PA = "https://www.legis.state.pa.us/cfdocs/legis/home/member_information/";
t("allowlist: an allowlisted host + the member's own page passes", () => {
  assert.ok(own(`${PA}House_bio.cfm?id=1933`, "pa_rep").own);
  assert.ok(own(`${PA}Senate_bio.cfm?id=153`, "pa_sen").own);
  assert.ok(own("https://house.mo.gov/MemberDetails.aspx?district=017", "mo_rep").own);
  assert.ok(own("https://www.assembly.ca.gov/assemblymembers/04", "ca_asm").own);
  assert.ok(own("https://senate.la.gov/smembers?ID=9", "la_sen").own);
  assert.ok(own("https://senate.la.gov/smembers.aspx?ID=9", "la_sen").own);
  assert.ok(own("https://legislature.maine.gov/house/MemberProfiles/Details/1492", "me_rep").own);
  assert.ok(own("https://legislature.maine.gov/house/house/MemberProfiles/Details/1492", "me_rep").own);
  assert.ok(own("https://www.legislature.maine.gov/house/MemberProfiles/Details/63", "me_rep").own);
  assert.ok(own("https://legislature.maine.gov/District31", "me_sen").own);
  assert.ok(own("https://legislature.maine.gov/District31/", "me_sen").own);
  assert.ok(own("https://legislature.maine.gov/district31", "me_sen").own);
});
t("allowlist: a chamber homepage, roster index, bill or id-less page is refused", () => {
  for (const [u, p] of [[`${PA}representatives_alpha.cfm`, "pa_rep"], [`${PA}senators_alpha.cfm`, "pa_sen"], [`${PA}House_bio.cfm`, "pa_rep"], [`${PA}House_bio.cfm?id=abc`, "pa_rep"],
    ["https://www.legis.state.pa.us/", "pa_rep"], ["https://www.legis.state.pa.us/cfdocs/billinfo/billinfo.cfm?syear=2025&sind=0&body=H&type=B&bn=1", "pa_rep"],
    ["https://house.mo.gov/", "mo_rep"], ["https://house.mo.gov/MemberGridCluster.aspx", "mo_rep"], ["https://house.mo.gov/MemberDetails.aspx", "mo_rep"], ["https://house.mo.gov/MemberDetails.aspx?district=017&year=2024", "mo_rep"],
    ["https://www.assembly.ca.gov/assemblymembers", "ca_asm"], ["https://www.assembly.ca.gov/", "ca_asm"], ["https://senate.la.gov/", "la_sen"], ["https://senate.la.gov/Senators_Alphabetical", "la_sen"], ["https://senate.la.gov/smembers", "la_sen"]]) {
    const r = own(u, p); assert.ok(!r.own, `${u} should be refused (${r.kind})`);
  }
});
t("allowlist: a non-legislator, the wrong state or the wrong chamber on an allowlisted host is refused", () => {
  assert.ok(!own(`${PA}House_bio.cfm?id=1933`, "pa_cand").own, "a candidate");
  assert.ok(!own(`${PA}House_bio.cfm?id=1933`, "us_rep").own, "a U.S. Representative");
  assert.ok(!own(`${PA}House_bio.cfm?id=1933`, "ga_rep").own, "a legislator from another state");
  assert.ok(!own("https://house.mo.gov/MemberDetails.aspx?district=017", "pa_rep").own, "another state's host");
  assert.ok(!own(`${PA}Senate_bio.cfm?id=153`, "pa_rep").own, "a House member on a Senate bio page");
  assert.ok(!own("https://senate.la.gov/smembers?ID=9", "mo_rep").own);
  assert.ok(!own("https://legislature.maine.gov/house/MemberProfiles/Details/1492", "me_sen").own, "a senator on a House member page");
  assert.ok(!own("https://legislature.maine.gov/District31", "me_rep").own, "a House member on a Senate district page");
  assert.ok(!own("https://legislature.maine.gov/house/MemberProfiles/Details/1492", "ga_rep").own, "a legislator from another state");
  assert.ok(!own("https://legislature.maine.gov/District31", "pa_cand").own, "a candidate");
  assert.ok(own(`${PA}House_bio.cfm?id=1933`, "nobody_pa", R.OPENSTATES_SOURCE_TYPE).kind === "unverified_name", "an id with no roster name is the pre-existing 'unverified' path, unchanged by the allowlist");
});
t("allowlist: only for an Open States member-page source; a plain source type is refused", () => {
  assert.ok(!own(`${PA}House_bio.cfm?id=1933`, "pa_rep", "news article").own);
  assert.ok(!own(`${PA}House_bio.cfm?id=1933`, "pa_rep", "state legislature page").own);
  assert.ok(!own(`${PA}House_bio.cfm?id=1933`, "pa_rep", "").own);
});
t("allowlist: lookalike hosts, other schemes and decorated addresses are refused", () => {
  for (const u of ["https://legis.state.pa.us.evil.example/cfdocs/legis/home/member_information/House_bio.cfm?id=1933", "https://evil-legis.state.pa.us.example.com/x", "https://notlegis.state.pa.us/cfdocs/legis/home/member_information/House_bio.cfm?id=1933",
    "https://house.mo.gov.evil.com/MemberDetails.aspx?district=017", "https://xhouse.mo.gov/MemberDetails.aspx?district=017", "https://assembly.ca.gov.evil.com/assemblymembers/04", "https://fake-assembly.ca.gov.example/assemblymembers/04",
    "http://house.mo.gov/MemberDetails.aspx?district=017", "https://house.mo.gov:8443/MemberDetails.aspx?district=017", "https://user@house.mo.gov/MemberDetails.aspx?district=017",
    "https://senate.la.gov.example.org/smembers?ID=9", "https://azleg.gov/House/House-member/?legislature=54&session=122&legislator=1905",
    "https://legislature.maine.gov.evil.com/house/MemberProfiles/Details/1492", "https://notlegislature.maine.gov/house/MemberProfiles/Details/1492", "https://legislature.maine.gov.example/District31", "http://legislature.maine.gov/house/MemberProfiles/Details/1492", "https://legislature.maine.gov:8443/house/MemberProfiles/Details/1492", "https://user@legislature.maine.gov/District31"]) {
    const pid = u.includes("mo.gov") ? "mo_rep" : u.includes("ca.gov") ? "ca_asm" : u.includes("la.gov") ? "la_sen" : u.includes("maine.gov") ? "me_rep" : "pa_rep";
    assert.ok(!own(u, pid).own, `${u} should be refused`);
  }
});
t("allowlist: the table is explicit exact hosts only (no bare .gov / .us, no wildcards)", async () => {
  const src = readFileSync(path.join(root, "netlify/lib/page-ownership.mjs"), "utf8");
  const block = /const OPEN_STATES_MEMBER_HOSTS = \{([\s\S]*?)\n\};/.exec(src)[1];
  const hosts = [...block.matchAll(/^  "([^"]+)": \{ state:/gm)].map((m) => m[1]);
  assert.deepEqual(hosts.sort(), ["assembly.ca.gov", "azleg.gov", "house.mo.gov", "legis.state.pa.us", "legis.state.wv.us", "legislature.maine.gov", "senate.la.gov", "wvlegislature.gov"]);
});
t("committed file: the new hosts' entries are each one member page, none an index", () => {
  const hosts = ["legis.state.pa.us", "house.mo.gov", "assembly.ca.gov", "senate.la.gov", "legislature.maine.gov"];
  const mine = Object.entries(committed.politicians).filter(([, v]) => hosts.includes(new URL(v.url).hostname.replace(/^www\./, "")));
  assert.ok(mine.length > 300, `only ${mine.length}`);
  for (const [, v] of mine) {
    const host = new URL(v.url).hostname.replace(/^www\./, "");
    assert.ok(!/MemberProfiles\/List|representatives_alpha|senators_alpha/i.test(v.url), v.url);
    if (host === "legislature.maine.gov") {
      if (/MemberProfiles/i.test(v.url)) assert.match(v.url, /\/house\/MemberProfiles\/Details\/\d+$/, v.url);
      else if (/district/i.test(v.url)) assert.match(v.url, /\/District\d+$/, v.url);
    } else {
      assert.match(v.url, /(?:id=\d+|district=\d+|assemblymembers\/\d+)$/i, v.url);
    }
  }
});
t("allowlist: Maine official snapshot confirms the person and canonicalizes the URL; a stale or mismatched page is refused", () => {
  const official = B.indexMaineOfficial({
    house: [{ id: "63", name: "Ryan Fecteau", district: "132" }, { id: "1454", name: "Roger Albert", district: "2" }],
    senate: [{ district: "31", name: "Donna Bailey" }, { district: "1", name: "Lucien J.B. Daigle" }],
  });
  const okHouse = B.maineOfficialPage("https://legislature.maine.gov/house/house/MemberProfiles/Details/63", { name: "Ryan Fecteau", chamber: "house" }, official, R);
  assert.equal(okHouse.url, "https://legislature.maine.gov/house/MemberProfiles/Details/63");
  const nick = B.maineOfficialPage("https://legislature.maine.gov/house/MemberProfiles/Details/1454", { name: "Roger Albert", chamber: "house" }, official, R);
  assert.equal(nick.url, "https://legislature.maine.gov/house/MemberProfiles/Details/1454");
  // A leftover Open States id that is no longer on the official list (redirects to the member list).
  assert.equal(B.maineOfficialPage("https://legislature.maine.gov/house/house/MemberProfiles/Details/1492", { name: "Mana Abdi", chamber: "house" }, official, R).refuse, true);
  // Same id, different surname: treat as id reuse, refuse.
  assert.equal(B.maineOfficialPage("https://legislature.maine.gov/house/MemberProfiles/Details/63", { name: "Mana Abdi", chamber: "house" }, official, R).refuse, true);
  const okSen = B.maineOfficialPage("https://legislature.maine.gov/district31", { name: "Donna Bailey", chamber: "senate" }, official, R);
  assert.equal(okSen.url, "https://legislature.maine.gov/District31");
  // Official page for this district now names a different senator.
  assert.equal(B.maineOfficialPage("https://legislature.maine.gov/District1", { name: "Sue Bernard", chamber: "senate" }, official, R).refuse, true);
  assert.equal(B.maineOfficialPage("https://legislature.maine.gov/District31", { name: "Donna Bailey", chamber: "house" }, official, R).refuse, true);
  // A non-member Maine path is left alone (e.g. a name-slug page the generic rules already accept).
  assert.equal(B.maineOfficialPage("https://legislature.maine.gov/representative-bill-pluecker", { name: "Bill Pluecker", chamber: "house" }, official, R), null);
  assert.equal(B.maineOfficialPage("https://house.mo.gov/MemberDetails.aspx?district=017", { name: "Mo Hale", chamber: "house" }, official, R), null);
});
t("builder: a confirmed Maine member page is kept and rewritten; a stale House id and a replaced senator are not", () => {
  const people = {
    ryan_fecteau: { n: "Ryan Fecteau", o: "Maine State Representative", s: "Maine" },
    mana_abdi: { n: "Mana Abdi", o: "Maine State Representative", s: "Maine" },
    donna_bailey: { n: "Donna Bailey", o: "Maine State Senator", s: "Maine" },
    sue_bernard: { n: "Sue Bernard", o: "Maine State Senator", s: "Maine" },
  };
  const records = [
    { id: "ocd-person/me-63", name: "Ryan Fecteau", state: "ME", chamber: "house", district: "132", links: "https://legislature.maine.gov/house/house/MemberProfiles/Details/63", sources: "" },
    { id: "ocd-person/me-1492", name: "Mana Abdi", state: "ME", chamber: "house", district: "95", links: "https://legislature.maine.gov/house/house/MemberProfiles/Details/1492", sources: "" },
    { id: "ocd-person/me-31", name: "Donna Bailey", state: "ME", chamber: "senate", district: "31", links: "https://legislature.maine.gov/district31", sources: "" },
    { id: "ocd-person/me-1", name: "Sue Bernard", state: "ME", chamber: "senate", district: "1", links: "https://legislature.maine.gov/District1", sources: "" },
  ];
  const roster = () => Object.keys(people).map((p) => ({ politician_id: p, tier: 3, sources: [] }));
  const official = B.indexMaineOfficial({
    house: [{ id: "63", name: "Ryan Fecteau", district: "132" }],
    senate: [{ district: "31", name: "Donna Bailey" }, { district: "1", name: "Lucien J.B. Daigle" }],
  });
  const doc = B.buildDoc({ roster: roster(), people, records, R, ownership: (a) => pageOwnership(a, { people }), fetchedOn: "2026-12-02", maineOfficial: official });
  assert.equal(doc.politicians.ryan_fecteau.url, "https://legislature.maine.gov/house/MemberProfiles/Details/63");
  assert.equal(doc.politicians.donna_bailey.url, "https://legislature.maine.gov/District31");
  assert.ok(!doc.politicians.mana_abdi, "a House id that now redirects to the member list is not kept");
  assert.ok(!doc.politicians.sue_bernard, "a Senate district page that now names a different senator is not kept");
});
const coreOut = (env) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", `const C=await import(${JSON.stringify(pathToFileURL(path.join(root, "netlify/lib/raw-ingest-core.mjs")).href)});const os=C.RESOLUTION.resolved.filter(x=>x.via==="openstates");const pl=C.ROSTER.filter(r=>(r.sources||[]).length||r.official).length;const bad=os.filter(x=>C.ROSTER.find(r=>r.politician_id===x.politician_id).sources.length!==1).length;const osSet=new Set(os.map(x=>x.politician_id));const rows=C.ROSTER.filter(r=>!osSet.has(r.politician_id)).map(r=>JSON.stringify(r));const res=C.RESOLUTION.resolved.filter(x=>x.via!=="openstates").map(x=>JSON.stringify(x));console.log(JSON.stringify({os:os.length,pl,bad,applied:C.OPENSTATES_APPLIED,osPids:[...osSet],rows,res,dunnigan:(C.ROSTER.find(r=>r.politician_id==="james_dunnigan")?.sources||[]).filter(x=>x.resolved_by==="openstates").length}))`], { encoding: "utf8", maxBuffer: 1 << 30, env: { ...process.env, ...env } }));
t("live roster: step 6 adds pages only to page-less rows; the env switch turns it off", () => {
  const on = coreOut({}), off = coreOut({ PDX_RAW_INGEST_NO_OPENSTATES: "1" });
  assert.ok(on.applied && !off.applied);
  assert.ok(on.os > 1000, `only ${on.os} resolved`); assert.equal(off.os, 0);
  assert.equal(on.bad, 0, "every Open States row carries exactly its one new page");
  assert.equal(on.pl - off.pl, on.os, "plannable grows by exactly the rows step 6 resolved");
});
t("live roster: steps 1–5 resolve exactly what they did, and every other row is byte-identical", () => {
  const on = coreOut({}), off = coreOut({ PDX_RAW_INGEST_NO_OPENSTATES: "1" });
  assert.deepEqual(on.res, off.res, "steps 1–5 resolutions unchanged");
  const offRows = new Map(off.rows.map((r) => [JSON.parse(r).politician_id, r]));
  for (const r of on.rows) assert.equal(r, offRows.get(JSON.parse(r).politician_id));
  assert.equal(on.dunnigan, 0, "a row step 3 refused on a portrait mismatch never gets an Open States page");
});
console.log(`\n${passed} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
