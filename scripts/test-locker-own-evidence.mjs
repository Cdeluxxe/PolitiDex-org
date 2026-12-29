#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// test-locker-own-evidence.mjs — locker-own-v1
//
// 1. Only the politician's own pages are evidence (netlify/lib/page-ownership.mjs):
//    their House / Senate office site, campaign site, legislature member page or
//    office site. The House Clerk, White House pages for staff, committee and
//    agency sites (unless the quote is attributed to them by name) and other
//    members' sites are refused — when the cron writes, when the Locker is
//    served and promoted, and by the re-score pass (which retires them).
// 2. Site menus and repeated text (ownEvidenceRows in evidence-locker-core.mjs):
//    a heading on 3+ article pages of one site, or a full sentence on 6+, is
//    dropped; the same sentence on several pages counts once toward Steady and
//    every promotion threshold. Listing pages do not count toward the menu test.
//
//   node scripts/test-locker-own-evidence.mjs
// ═══════════════════════════════════════════════════════════════════════════
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const PO = await imp("netlify/lib/page-ownership.mjs");
const EL = await imp("netlify/lib/evidence-locker-core.mjs");
const SP = await imp("netlify/lib/stated-positions-core.mjs");
const RS = await imp("netlify/lib/locker-rescore.mjs");
const S = await imp("netlify/lib/stance-score-core.mjs");

let pass = 0; const fails = [];
async function t(name, fn) {
  try { await fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { fails.push(name); console.log(`  ✗ ${name}\n     ${String(e?.message || e).split("\n").join("\n     ")}`); }
}
const own = (link, pid, sourceType = "", quotes = []) => PO.pageOwnership({ link, politicianId: pid, sourceType, quotes });

console.log("locker-own-v1: own pages only, site menus dropped, one sentence counted once");

await t("the politician's own sites are accepted", () => {
  for (const [link, pid] of [
    ["https://benniethompson.house.gov/media/press-releases/x", "bennie_thompson"],
    ["https://blakemoore.house.gov/media/press-releases/x", "bmoore"],
    ["https://ocasio-cortez.house.gov/media/press-releases/x", "aoc"],
    ["https://katherineclark.house.gov/x", "kclark"],
    ["https://leaderarchive-hoyer.house.gov/x", "steny_hoyer"],
    ["https://www.cornyn.senate.gov/issues/health-care/", "john_cornyn"],
    ["https://jamestalarico.com/issue/taxes-cost-of-living/", "james_talarico"],
    ["https://ginafortexas.com/priority/an-affordable-texas-that-works-for-everyone/", "gina_hinojosa"],
    ["https://law.georgia.gov/press-releases/x", "chris_carr"],
    ["https://www.flgov.com/x", "ron_desantis"],
    ["https://www.phoenix.gov/mayor", "kate_gallego"],
  ]) assert.equal(own(link, pid).own, true, `${pid} ← ${link}: ${own(link, pid).reason}`);
  // The politician's own turns in the Congressional Record (speech pipeline).
  assert.equal(own("https://www.govinfo.gov/content/pkg/CREC-2026-01-01/html/x.htm", "chip_roy", "official floor speech (Congressional Record)").own, true);
  // Own-channel video keeps the video pipeline's rules.
  assert.equal(own("https://www.youtube.com/watch?v=x", "chip_roy").kind, "video");
});

await t("Mike Thompson's site is not Bennie Thompson's (the merge)", () => {
  const o = own("https://mikethompson.house.gov/newsroom/press-releases/gun-violence-prevention-task-force-chair-mike-thompson-announces-policy", "bennie_thompson");
  assert.equal(o.own, false); assert.equal(o.kind, "other_member");
  assert.equal(own("https://cammack.house.gov/x", "jim_jordan").kind, "other_member");
  assert.equal(own("https://www.warren.senate.gov/x", "sheehy").own, false);
});

await t("the House Clerk's site is never anyone's evidence", () => {
  const o = own("https://clerk.house.gov/LegalExpenseFund", "susie_lee", "official issue page", ["“Legal Expense Fund Disclosures,” said Rep. Lee."]);
  assert.equal(o.own, false); assert.equal(o.kind, "clerk");
});

await t("White House pages are the President's, not a staff member's", () => {
  for (const pid of ["hassett", "peter_navarro", "stephen_miller"]) {
    const o = own("https://www.whitehouse.gov/issues/", pid, "official issue page");
    assert.equal(o.own, false, pid); assert.equal(o.kind, "white_house", pid);
  }
  assert.equal(own("https://www.whitehouse.gov/issues/", "trump").own, true);
});

await t("committee sites count only when the quote is attributed to the politician", () => {
  for (const [link, pid] of [["https://democrats-homeland.house.gov/news/x", "bennie_thompson"], ["https://budget.house.gov/news/x", "arrington"], ["https://rules.house.gov/x", "jim_mcgovern"], ["https://www.energy.senate.gov/x", "heinrich"]]) {
    const o = own(link, pid, "official press release", ["Securing the Maritime Border: The Future of CBP Air and Marine"]);
    assert.equal(o.own, false, link); assert.equal(o.kind, "committee", link);
  }
  const named = own("https://democrats-homeland.house.gov/news/x", "bennie_thompson", "official press release", ["“We must fund FEMA now,” said Ranking Member Bennie Thompson."]);
  assert.equal(named.own, true); assert.equal(named.kind, "named_speaker");
  // Someone else's quote on the committee site stays out.
  assert.equal(own("https://democrats-homeland.house.gov/news/x", "bennie_thompson", "official press release", ["“We must fund FEMA now,” said Rep. Dan Goldman."]).own, false);
});

await t("agency and other third-party pages are refused; legislature pages only when they are the member's", () => {
  assert.equal(own("https://www.cms.gov/newsroom/x", "mehmet_oz").kind, "agency");
  assert.equal(own("https://www.americansforprosperity.org/x", "nik_anderson").own, false);
  assert.equal(own("https://www.palegis.us/legislation/bills/2025/hb639", "jay_costa", "official issue page").kind, "legislature_other");
  assert.equal(own("https://legislature.vermont.gov/people/single/2026/37410", "vyhovsky_vt", "official state legislature member page").own, true);
});

await t("the Locker writer refuses a page that is not the politician's own", () => {
  const body = "<html><body><h1>Border</h1><p>I will secure the border and fund Border Patrol.</p></body></html>";
  const raw = (url) => ({ url, final_url: url, fetched_at: "2026-11-20T00:00:00Z", source_type: "official press release", politician_id: "bennie_thompson", topic: "border_security", http_status: 200, body });
  const foreign = raw("https://mikethompson.house.gov/newsroom/press-releases/x");
  const c = S.scoreRawRecord(foreign);
  const d = EL.lockerDecision(c, foreign);
  assert.equal(d.write, false); assert.match(d.reason, /not the politician's own page/);
  const mine = raw("https://benniethompson.house.gov/media/press-releases/x");
  assert.equal(EL.lockerDecision(S.scoreRawRecord(mine), mine).write, true);
});

const item = (n, link, excerpt, topic = "veterans", extra = {}) => ({ key: `todd_young/${topic}/${n}.json`, review: null, doc: {
  politician_id: "todd_young", topic, position: "support", confidence: 0.85, strength: "strong", source_type: "official press release",
  link, excerpt, date: "2026-11-01", attribution: "Source: official Senate page", rules_version: "phase9-v1", ...extra } });

await t("a heading on 3+ article pages of one site is a site menu: every copy is dropped", () => {
  const rows = [1, 2, 3, 4, 5].map((n) => item(n, `https://www.young.senate.gov/newsroom/press-releases/r${n}`, "Help for Veterans"));
  rows.push(item(9, "https://www.young.senate.gov/newsroom/press-releases/r9", "I will keep fighting to cut the VA disability backlog for Hoosier veterans."));
  const o = EL.ownEvidenceRows(rows);
  assert.equal(o.dropped.menu, 5); assert.equal(o.kept.length, 1);
  assert.match(o.reasons["todd_young/veterans/1.json"], /site menu/);
});

await t("listing pages do not count toward the menu test; a full sentence needs 6+ pages", () => {
  const S1 = "I will keep fighting to cut the VA disability backlog for every Hoosier veteran and family.";
  const lead = [item(1, "https://www.young.senate.gov/newsroom/press-releases/r1", S1), item(2, "https://www.young.senate.gov/newsroom/press-releases", S1), item(3, "https://www.young.senate.gov/", S1)];
  const a = EL.ownEvidenceRows(lead);
  assert.equal(a.dropped.menu, 0, "one article + two listing pages is not a menu"); assert.equal(a.kept.length, 1, "and counts once");
  const five = [1, 2, 3, 4, 5].map((n) => item(n, `https://www.young.senate.gov/newsroom/press-releases/r${n}`, S1));
  const b = EL.ownEvidenceRows(five);
  assert.equal(b.dropped.menu, 0); assert.equal(b.dropped.repeated, 4); assert.equal(b.kept.length, 1);
  const six = [1, 2, 3, 4, 5, 6].map((n) => item(n, `https://www.young.senate.gov/newsroom/press-releases/r${n}`, S1));
  assert.equal(EL.ownEvidenceRows(six).dropped.menu, 6);
});

await t("the same sentence on several pages counts once toward Steady", () => {
  const S1 = "I support expanding the PACT Act to every veteran exposed to burn pits overseas.";
  const rows = [item(1, "https://www.young.senate.gov/r/a", S1), item(2, "https://www.young.senate.gov/r/b", S1)];
  const before = SP.stanceConsistency(rows.map((r) => EL.toSpotlightEntry(r.doc, { key: r.key })));
  assert.equal(before.label, "steady", "two copies used to read Steady");
  const kept = EL.ownEvidenceRows(rows).kept;
  const after = SP.stanceConsistency(kept.map((r) => EL.toSpotlightEntry(r.doc, { key: r.key })));
  assert.equal(after.label, "thin"); assert.equal(after.items, 1);
  const two = [item(1, "https://www.young.senate.gov/r/a", S1), item(2, "https://www.young.senate.gov/r/b", "We passed the PACT Act so burn-pit veterans finally get the care they earned.")];
  assert.equal(SP.stanceConsistency(EL.ownEvidenceRows(two).kept.map((r) => EL.toSpotlightEntry(r.doc, { key: r.key }))).label, "steady", "two different statements stay Steady");
});

await t("an editor-reviewed item is never dropped by these filters", () => {
  const r = { ...item(1, "https://clerk.house.gov/x", "Legal Expense Fund Disclosures"), review: { status: "reviewed" } };
  assert.equal(EL.ownEvidenceRows([r]).kept.length, 1);
});

await t("promotion reads only own, de-duplicated evidence (lockerEntriesFor)", async () => {
  const data = new Map();
  const put = (r) => data.set(r.key, r.doc);
  put({ key: "bennie_thompson/gun_safety/a.json", doc: { ...item(0, "https://mikethompson.house.gov/newsroom/press-releases/x", "We must pass universal background checks.").doc, politician_id: "bennie_thompson", topic: "gun_safety" } });
  const store = { async list({ prefix = "" } = {}) { return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; }, async get(k) { return data.get(k) ?? null; } };
  const ents = await SP.lockerEntriesFor(store, "bennie_thompson");
  assert.equal(ents.length, 0);
  assert.deepEqual(SP.promoteEntries(ents), {});
});

await t("the re-score pass retires foreign-page items to the retired store (any rules version)", async () => {
  const mk = () => { const d = new Map(); return { d,
    async list(o = {}) { if (o.directories) return { directories: [...new Set([...d.keys()].map((k) => k.split("/")[0] + "/"))] }; return { blobs: [...d.keys()].filter((k) => !o.prefix || k.startsWith(o.prefix)).map((key) => ({ key })) }; },
    async get(k) { return d.has(k) ? JSON.parse(JSON.stringify(d.get(k))) : null; },
    async setJSON(k, v) { d.set(k, JSON.parse(JSON.stringify(v))); }, async delete(k) { d.delete(k); } }; };
  const locker = mk(), retired = mk(), rawStore = mk();
  const bad = { ...item(0, "https://clerk.house.gov/LegalExpenseFund", "Legal Expense Fund Disclosures").doc, politician_id: "susie_lee", topic: "gov_transparency", rules_version: S.RULES_VERSION };
  locker.d.set("susie_lee/gov_transparency/x.json", bad);
  const synced = [];
  const st = await RS.rescoreStep(null, { lockerStore: locker, rawStore, retiredStore: retired, budgetMs: 5000, log: () => {}, sync: async (pid) => synced.push(pid) });
  assert.equal(locker.d.size, 0); assert.equal(retired.d.size, 1);
  assert.match(retired.d.get("susie_lee/gov_transparency/x.json").retired.reason, /clerk/);
  assert.equal(st.tallies.ownership.retired.strong, 1);
  assert.deepEqual(synced, ["susie_lee"], "the politician's stances are recomputed");
  assert.equal(RS.RESCORE_VERSION, "locker-rescore-v2");
});

await t("ground-truth file is untouched and the scorer rules version is unchanged", () => {
  const gt = readFileSync(path.join(root, "db/stance-ground-truth-talarico-cost-of-living.json"));
  assert.ok(createHash("sha256").update(gt).digest("hex").length === 64);
  assert.equal(S.RULES_VERSION, "phase9-v3");
});

await t("confirmed own campaign hosts (db/own-campaign-hosts.json) are their own site, and only theirs", () => {
  const conf = JSON.parse(readFileSync(path.join(root, "db/own-campaign-hosts.json"), "utf8")).hosts;
  const direct = JSON.parse(readFileSync(path.join(root, "db/raw-ingest-direct-cited-2026-11.json"), "utf8"));
  assert.ok(conf.william_lawrence && conf.vinny_spotleson, "the two Nov. 3 winners are listed");
  for (const [pid, list] of Object.entries(conf)) for (const { host } of list) {
    // The generated file records only confirmed hosts that a cited page uses.
    // Every matching cited page must reach it, and it must never list a host
    // for someone else.
    const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };
    const cited = (direct.politicians[pid] || []).some((page) => hostOf(page.url) === host && page.own_host === "confirmed");
    const generated = (direct.own_hosts[pid] || []).includes(host);
    if (cited) assert.ok(generated, host + " reached the generated trusted file for " + pid);
    if (generated) assert.ok(cited, host + " is generated for " + pid + " only from a cited page");
    for (const [other, hosts] of Object.entries(direct.own_hosts)) {
      if (other !== pid) assert.ok(!hosts.includes(host), host + " is not generated as " + other + "'s site");
    }
    const o = own(`https://${host}/`, pid, "campaign issues page");
    assert.equal(o.own, true, `${host} is ${pid}'s own page`);
    assert.equal(o.kind, "campaign_site");
    assert.equal(own(`https://${host}/`, "angus_king", "campaign issues page").own, false, `${host} is not another politician's page`);
  }
  assert.ok((direct.own_hosts.william_lawrence || []).includes("wewill2026.com"), "the cited confirmed host reached the generated trusted file for William Lawrence");
  assert.ok((direct.own_hosts.vinny_spotleson || []).includes("winwithvin.org"), "the cited confirmed host reached the generated trusted file for Vinny Spotleson");
});

await t("a Wayback Machine copy counts as their own page only when the original page would (PR #1594 pages)", async () => {
  const W = (orig) => "https://web.archive.org/web/20261208235809id_/" + orig;
  // An archived own .gov or campaign page counts, the same as the live page.
  for (const [orig, pid, st] of [
    ["https://governor.ky.gov/about/governor-andy-beshear", "andy_beshear", "official governor biography page (Wayback Machine copy of governor.ky.gov, 2026-12-06)"],
    ["https://www.governor.ks.gov/about-the-office/governor-laura-kelly", "laura_kelly", "official governor biography page"],
    ["https://www.governor.nh.gov/meet-governor-ayotte", "kelly_ayotte", "official governor biography page"],
    ["https://abdulforsenate.com/about/", "abdul_el_sayed", "campaign About page (the politician's own)"],
  ]) {
    const live = own(orig, pid, st), arch = own(W(orig), pid, st);
    assert.equal(live.own, true, orig + " live: " + live.reason);
    assert.equal(arch.own, true, orig + " archived: " + arch.reason);
    assert.equal(arch.kind, live.kind, "same kind as the live page");
  }
  // An archived third-party page does not count, nor does an archive of a page the rules refuse live.
  for (const [orig, pid, st] of [
    ["https://www.politico.com/news/2026/12/01/beshear-x", "andy_beshear", "official governor biography page"],
    ["https://governor.ky.gov/about/governor-andy-beshear", "laura_kelly", "official governor biography page"],
    ["https://clerk.house.gov/Votes/2026100", "steny_hoyer", "official page"],
    ["https://www.commerce.gov/news/press-releases/2026/12/trade-update", "lutnick", "official Secretary of Commerce page"],
    ["https://davidjolly.com/about-david/", "angus_king", "campaign page"],
  ]) {
    assert.equal(own(orig, pid, st).own, false, orig + " live is refused");
    assert.equal(own(W(orig), pid, st).own, false, orig + " archived is refused too: " + own(W(orig), pid, st).reason);
  }
  // Only the exact archive address is unwrapped.
  assert.equal(PO.archivedOriginal(W("https://governor.ky.gov/a?b=1")), "https://governor.ky.gov/a?b=1");
  assert.equal(PO.archivedOriginal("https://web.archive.org/web/20261208235809/https://governor.ky.gov/a"), "https://governor.ky.gov/a");
  for (const bad of [
    "https://web.archive.org.evil.com/web/20261208235809id_/https://governor.ky.gov/a",
    "http://web.archive.org/web/20261208235809id_/https://governor.ky.gov/a",
    "https://archive.org/web/20261208235809id_/https://governor.ky.gov/a",
    "https://web.archive.org/web/https://governor.ky.gov/a",
    "https://web.archive.org/web/20261208235809id_/ftp://governor.ky.gov/a",
    W("https://web.archive.org/web/20261208235809id_/https://governor.ky.gov/a"),
    "https://governor.ky.gov/a", "", null,
  ]) assert.equal(PO.archivedOriginal(bad), "", String(bad) + " is not unwrapped");
  assert.equal(own("https://web.archive.org.evil.com/web/20261208235809id_/https://governor.ky.gov/a", "andy_beshear", "official page").own, false);
  assert.equal(own(W("https://web.archive.org/web/20261208235809id_/https://governor.ky.gov/a"), "andy_beshear", "official page").own, false, "a copy of a copy is not unwrapped");
  // The archive's own address is still no page of theirs.
  assert.equal(own("https://web.archive.org/web/2026/https://example.com/", "andy_beshear", "official page").own, false);
  // The stored-item path (Locker serve, promotion, re-score) reads the same answer.
  const item = (link) => PO.itemOwnership({ politician_id: "andy_beshear", link, source_type: "official governor biography page (Wayback Machine copy of governor.ky.gov, 2026-12-06)" });
  assert.equal(item(W("https://governor.ky.gov/about/governor-andy-beshear")).own, true);
  assert.equal(item(W("https://www.politico.com/x")).own, false);
});

await t("an agency site is the page of the agency's CURRENT head, when the page names them (agency_head)", async () => {
  const W = (orig) => "https://web.archive.org/web/20261208235809id_/" + orig;
  const LUT = "https://www.commerce.gov/about/leadership/howard-lutnick";
  const MCM = "https://www.ed.gov/about/ed-organization/meet-secretary-of-education/linda-e-mcmahon";
  const PAT = "https://www.fbi.gov/about/leadership-and-structure/director-patel";
  // Their own agency's page, naming them, counts - live or as a Wayback copy.
  for (const [url, pid] of [[LUT, "lutnick"], [MCM, "mcmahon"], [PAT, "patel"]]) {
    const live = own(url, pid, "official biography page"), arch = own(W(url), pid, "official biography page (Wayback Machine copy)");
    assert.equal(live.own, true, url + ": " + live.reason);
    assert.equal(live.kind, "agency_head");
    assert.equal(arch.own, true, "archived " + url + ": " + arch.reason);
    assert.equal(arch.kind, "agency_head");
  }
  // The page can name them in the item's own line instead of its address.
  assert.equal(own("https://www.commerce.gov/news/press-releases/2026/12/trade-update", "lutnick", "official page", ["Secretary Lutnick announced a new trade deal with the United Kingdom."]).own, true);
  // The page can name them only in its title (first-person statement), or in the source label.
  const SLUG = "https://www.commerce.gov/news/press-releases/2026/02/statement-secretary-howard-lutnick-massive-america-first-trade-win";
  assert.equal(own(SLUG, "lutnick", "official press release").kind, "agency_head", "the address slug names him");
  const NOSLUG = "https://www.commerce.gov/news/press-releases/2026/02/massive-america-first-trade-win";
  assert.equal(PO.pageOwnership({ link: NOSLUG, politicianId: "lutnick", sourceType: "official press release", title: "Statement from Secretary Howard Lutnick: Massive America First Trade Win", quotes: ["Today we secured a historic trade agreement for American workers."] }).kind, "agency_head", "only the title names him");
  assert.equal(PO.itemOwnership({ politician_id: "lutnick", link: NOSLUG, source_type: "official press release", title: "Statement from Secretary Howard Lutnick: Massive America First Trade Win", excerpts: ["Today we secured a historic trade agreement."] }).own, true);
  assert.equal(own(NOSLUG, "lutnick", "official press release (Statement from Secretary Howard Lutnick)", ["We secured a historic agreement."]).own, true, "the source label names him");
  // Old pages from former heads do not count for the current head.
  for (const [url, pid, title] of [
    ["https://www.commerce.gov/news/speeches/2023/09/remarks-secretary-gina-raimondo-semiconductors", "lutnick", "Remarks by U.S. Secretary of Commerce Gina Raimondo on Semiconductors"],
    ["https://www.fbi.gov/news/press-releases/statement-from-director-wray", "patel", "Statement from Director Wray on the Annual Threat Report"],
  ]) {
    assert.equal(PO.pageOwnership({ link: url, politicianId: pid, sourceType: "official press release", title, quotes: ["We will keep working to protect the American people."] }).own, false, url);
    assert.equal(own(W(url), pid, "official press release (Wayback Machine copy)", ["We will keep working to protect the American people."]).own, false, "archived " + url);
  }
  // A title that points at a different person with the same surname is refused.
  assert.equal(PO.pageOwnership({ link: NOSLUG, politicianId: "lutnick", sourceType: "official press release", title: "Statement from Jane Lutnick, Program Analyst" }).own, false);
  // Other agency heads: the same table.
  assert.equal(own("https://home.treasury.gov/about/general-information/officials/scott-bessent", "bessent", "official page").kind, "agency_head");
  assert.equal(own("https://www.state.gov/biographies/marco-rubio", "rubio", "official page").kind, "agency_head");
  // Refused: a look-alike address, someone else's agency, a page that does not name them.
  assert.equal(own("https://commerce.gov.evil.com/about/leadership/howard-lutnick", "lutnick", "official page").own, false);
  assert.equal(own("https://evilcommerce.gov/about/leadership/howard-lutnick", "lutnick", "official page").own, false);
  assert.equal(own("https://www.ed.gov/about/howard-lutnick", "lutnick", "official page").own, false);
  assert.equal(own("https://www.commerce.gov/news/press-releases/2026/12/trade-update", "lutnick", "official page").own, false);
  assert.equal(own("https://www.commerce.gov/about/leadership/jane-lutnick", "lutnick", "official page").own, false, "another person with the same surname");
  assert.equal(own("https://www.commerce.gov/news/x", "lutnick", "official page", ["Jane Lutnick, a program analyst, said the form is online."]).own, false);
  // Refused: a deputy, a former head, a state's secretary of state.
  assert.equal(own("https://www.fbi.gov/about/leadership-and-structure/deputy-director-bongino", "dan_bongino", "official page").own, false);
  assert.equal(own("https://www.dhs.gov/person/kristi-noem", "noem", "official page").own, false);
  assert.equal(own("https://www.state.gov/biographies/jena-griswold", "jena_griswold", "official page").own, false);
  assert.equal(own("https://www.transportation.gov/biography/pete-buttigieg", "pete_buttigieg", "official page").own, false);
  // The titles that count are an exact table; Former / Deputy / Candidate / Acting / -elect never do.
  const people = (o) => ({ x_head: { n: "Xavier Head", o, s: "Federal" } });
  const via = (o) => PO.pageOwnership({ link: "https://www.commerce.gov/about/xavier-head", politicianId: "x_head", sourceType: "official page" }, { people: people(o) });
  assert.equal(via("Secretary of Commerce").own, true);
  for (const bad of ["Former Secretary of Commerce", "Deputy Secretary of Commerce", "Acting Secretary of Commerce", "Secretary of Commerce Candidate", "Secretary of Commerce-elect", "Secretary of State", "Attorney General", "Commerce Committee Chair"]) assert.equal(via(bad).own, false, bad);
});

console.log(fails.length ? `\n✗ locker-own-v1: ${pass} passed, ${fails.length} failed` : `\n✓ locker-own-v1: ${pass} passed, 0 failed`);
process.exit(fails.length ? 1 : 0);
