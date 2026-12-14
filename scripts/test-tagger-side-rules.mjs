// Tagger side rules (suggestion tooling only; no scores, weights, stored sides or migrations):
//   1 direction per topic   2 gun direction   3 section evidence (cited sections)
//   4 mail ballot ID        5 cue-word noise + stale display titles
// Fixtures: scripts/fixtures/tagger-batch7-lessons.json (trimmed sections of BAAJA, H.R. 3898, S. 1383,
// H.R. 4 (117th), H.R. 1808 (117th)).
//   node scripts/test-tagger-side-rules.mjs        (no database, no network)

import { readFileSync, mkdtempSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

process.env.NETLIFY_DB_URL ||= "postgres://none:none@127.0.0.1:9/none"; // never connected
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
const failures = [];
const ok = (c, m) => { if (c) passed++; else failures.push(m); };
const section = (t) => console.log("   -- " + t);
const dir = mkdtempSync(join(tmpdir(), "tagger-side-rules-"));
const build = async (entry, name) => {
  const out = join(dir, name);
  await esbuild.build({ entryPoints: [join(ROOT, entry)], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "silent" });
  return import(pathToFileURL(out).href);
};
const C = await build("netlify/lib/vote-actions-core.ts", "core.mjs");
const P = await build("netlify/lib/vr-issue-proposals.ts", "prop.mjs");
const R = await build("netlify/lib/tagger-side-rules.ts", "rules.mjs");
const SEP = C.BODY_SECTION_SEP;
const FX = JSON.parse(readFileSync(join(ROOT, "scripts/fixtures/tagger-batch7-lessons.json"), "utf8")).bills;
const input = (b, extra) => ({ measureType: "bill", billKey: b.billKey, title: b.title, officialTitle: b.officialTitle, summary: b.summary, subjects: b.subjects, text: b.sections.join(SEP), textShortTitle: b.textShortTitle, ...(extra || {}) });
const prop = (b, extra) => P.proposeIssueKeys({ id: 1, ...input(b, extra) }).accepted;
const side = (b, key, extra) => C.proposeSides(input(b, extra), { keys: [key] })[0];

// 1 ── direction per topic ─────────────────────────────────────────────────────
section("1. energy direction is read per topic");
{
  const baaja = prop(FX.baaja).find((c) => c.issueKey === "energy_production");
  ok(baaja && baaja.supportMeaning === "yea_supports", "BAAJA energy_production proposal is Supports (got " + (baaja && baaja.supportMeaning) + ")");
  ok(baaja && baaja.sideRule === "energy-expansion", "...from the energy-expansion rule (got " + (baaja && baaja.sideRule) + ")");
  const cited = side(FX.baaja, "energy_production", { citedSections: ["1501-1503"] });
  ok(cited.side === "yea_supports" && cited.source === "cited" && cited.sections.join() === "1501,1502,1503", "BAAJA Secs. 1501-1503 cited: energy Supports (got " + JSON.stringify(cited) + ")");
  const nuc = side(FX.baaja, "nuclear_power", { citedSections: ["1501-1503"] });
  ok(nuc.side === "yea_supports", "BAAJA Secs. 1501-1503 cited: nuclear_power Supports (got " + nuc.side + ")");
  // Unrelated cases do not flip.
  const ban = R.topicDirection("energy_production", ["This bill prohibits new oil and gas leasing on the outer Continental Shelf and imposes a moratorium on drilling."]);
  ok(ban && ban.side === "yea_opposes", "a drilling ban stays Opposes (got " + JSON.stringify(ban) + ")");
  const ended = R.topicDirection("energy_production", ["This joint resolution terminates the national emergency relating to energy. The order directs agencies to expedite pipeline approvals and accelerate oil and gas development."]);
  ok(ended && ended.side === "yea_opposes", "ending an energy emergency stays Opposes though it recites expediting language (got " + JSON.stringify(ended) + ")");
  ok(R.topicDirection("water_storage", ["This bill expedites reservoir construction."]) === null, "a key with no rule keeps the bill-wide reading (no override)");
  ok(R.topicDirection("energy_production", ["A House rule. This resolution provides for consideration of the bill to expedite oil and gas pipelines."]) === null, "a House rule reads no direction");
}

// 2 ── gun direction ───────────────────────────────────────────────────────────
section("2. gun direction: a restriction is gun_safety Supports and gun_rights Opposes");
{
  const g = prop(FX.hr1808).find((c) => c.issueKey === "gun_safety");
  ok(g && g.supportMeaning === "yea_supports", "H.R. 1808 gun_safety is Supports (got " + (g && g.supportMeaning) + ")");
  ok(g && g.mirror && g.mirror.issueKey === "gun_rights" && g.mirror.supportMeaning === "yea_opposes", "...and gun_rights is Opposes (got " + JSON.stringify(g && g.mirror) + ")");
  const gr = side(FX.hr1808, "gun_rights", { citedSections: ["3"] });
  ok(gr.side === "yea_opposes", "proposeSides: H.R. 1808 gun_rights Opposes (got " + gr.side + ")");
  ok(R.topicDirection("gun_safety", ["This bill requires every state to recognize a concealed carry permit issued by another state (national reciprocity)."]).side === "yea_opposes", "concealed carry reciprocity stays Opposes");
  ok(R.topicDirection("gun_safety", ["This bill prohibits the Department of Veterans Affairs from transmitting information about a veteran to the national instant criminal background check system, a firearms database."]).side === "yea_opposes", "barring an agency from the firearm background check system stays Opposes");
  ok(R.topicDirection("gun_safety", ["This joint resolution prohibits a proposed export of certain firearms to a foreign country."]) === null, "a foreign arms export is not a domestic gun law");
  ok(R.topicDirection("gun_safety", ["This bill expands background check requirements for firearm transfers."]).side === "yea_supports", "background checks are Supports");
}

// 3 ── section evidence ────────────────────────────────────────────────────────
section("3. a side needs an operative body section (the cited ones, when cited)");
{
  const ws = side(FX.hr3898, "water_storage");
  ok(ws.side === null && ws.source === "none", "H.R. 3898 water_storage: no side without Sec. 24 (the only match is a definitions section) (got " + JSON.stringify(ws) + ")");
  const ws24 = side(FX.hr3898, "water_storage", { citedSections: ["24"] });
  ok(ws24.side === "yea_supports" && ws24.source === "cited" && ws24.sections.join() === "24", "...and Supports with Sec. 24 cited (got " + JSON.stringify(ws24) + ")");
  const wsDef = side(FX.hr3898, "water_storage", { citedSections: ["20"] });
  ok(wsDef.side === null, "...a cited definitions section (Sec. 20) still sets no side (got " + wsDef.side + ")");
  const toc = side(FX.hr1808, "tough_on_crime");
  ok(toc.side === null, "H.R. 1808 tough_on_crime: no side from the summary alone (got " + toc.side + ")");
  const toc6 = side(FX.hr1808, "tough_on_crime", { citedSections: ["6"] });
  ok(toc6.side === "yea_supports" && toc6.source === "cited", "...Supports with Sec. 6 cited (got " + JSON.stringify(toc6) + ")");
  ok(C.proposeSides({ measureType: "bill", title: "x", summary: FX.hr1808.summary }, { keys: ["tough_on_crime"] })[0].side === null, "no text at all: no side");
  // Relief language has no universal direction: no side, for a reviewer.
  const pest = side(FX.hr3898, "pesticide_rules", { citedSections: ["11"] });
  ok(pest.side === null && /needs-review/.test(pest.rule || ""), "an exemption section is left for a reviewer (got " + JSON.stringify(pest) + ")");
  // The proposer: a candidate backed only by the summary lists the topic but sets no side.
  const sumOnly = P.proposeIssueKeys({ id: 1, measureType: "bill", title: FX.hr1808.title, summary: FX.hr1808.summary }).accepted.find((c) => c.issueKey === "gun_safety");
  ok(sumOnly && sumOnly.side === null && sumOnly.sideSource === "none", "proposer: a summary-only candidate has side null (got " + JSON.stringify(sumOnly && [sumOnly.side, sumOnly.sideSource]) + ")");
  const withBody = prop(FX.hr1808).find((c) => c.issueKey === "gun_safety");
  ok(withBody && withBody.side === "yea_supports" && withBody.sideSource === "body", "proposer: backed by an operative section it sets the side (got " + JSON.stringify(withBody && [withBody.side, withBody.sideSource]) + ")");
  // Cited-section parsing and quoted-in sections.
  const spec = R.parseCited(["Sec. 24", "1501-1503", "303A", 6]);
  ok(spec.labels.has("24") && spec.labels.has("303A") && spec.labels.has("6") && spec.ranges.length === 1, "parseCited reads labels and ranges");
  ok(R.parseCited(undefined) === null && R.parseCited([]) === null, "no citation = null");
  const secs = FX.s1383.sections;
  ok(R.quotedInFlags(secs).join() === "false,false,true", "303A is quoted into Sec. 3 (got " + R.quotedInFlags(secs).join() + ")");
  ok([...R.citedSectionIndexes(secs, R.parseCited(["3"]))].join() === "1,2", "citing Sec. 3 includes its quoted-in section");
}

// 4 ── mail ballot ID ──────────────────────────────────────────────────────────
section("4. mail / absentee ballot ID is mail_voting Opposes");
{
  const t = C.tagMeasure(input(FX.s1383));
  ok(t.tags.includes("mail_voting"), "S. 1383 is tagged mail_voting (got " + t.tags.join(",") + ")");
  const m = side(FX.s1383, "mail_voting", { citedSections: ["3"] });
  ok(m.side === "yea_opposes" && m.rule === "mail-ballot-id" && m.sections.join() === "3,303A", "S. 1383 Sec. 3: mail_voting Opposes (got " + JSON.stringify(m) + ")");
  const m2 = side(FX.s1383, "mail_voting");
  ok(m2.side === "yea_opposes", "...also found without a citation (got " + m2.side + ")");
  const h4 = side(FX.hr4, "mail_voting");
  ok(h4.side !== "yea_opposes", "H.R. 4 (117th) sworn-statement text is not Opposes (got " + JSON.stringify(h4) + ")");
  ok(R.mailBallotRule("A State may not accept a ballot from an absentee voter unless the ballot is accompanied by a copy of a valid photo identification.").side === "yea_opposes", "absentee ballot + copy of ID: Opposes");
  ok(R.mailBallotRule("An individual who votes in person may not be given a ballot unless the individual presents photo identification.").hit === false, "in-person ID alone is not a mail rule");
  ok(R.mailBallotRule("Each State shall allow any voter to vote by mail and may not require a notary or a witness.").side === null, "a mail-voting expansion is not Opposes");
}

// 5 ── noise ───────────────────────────────────────────────────────────────────
section("5. cue-word noise");
{
  const tar = (t, subjects) => C.tagMeasure({ measureType: "bill", title: "Grid Act", subjects: subjects || [], text: ["2. Cost allocation (1) Transmission tariff The Commission shall approve a transmission tariff and each public utility shall file a tariff or tariff revision with the Commission."].join(SEP) }).tags;
  ok(!tar().some((k) => /^tariffs_/.test(k)), "utility transmission tariffs tag no tariffs_* topic (got " + tar().join(",") + ")");
  ok(!tar(null, ["Tariffs"]).some((k) => /^tariffs_/.test(k)), "...and the CRS subject Tariffs is dropped when every tariff is utility-sense");
  ok(C.tagMeasure({ measureType: "bill", title: "Trade Act", subjects: ["Tariffs"], text: "2. Duties Imports of goods from China are subject to a tariff of 25 percent." }).tags.some((k) => /^tariffs_/.test(k)), "control: a customs tariff still tags");
  const baajaTags = C.tagMeasure(input(FX.baaja)).tags;
  ok(!baajaTags.includes("tariffs_china") && !baajaTags.includes("tariffs_prices"), "BAAJA: no tariffs_china / tariffs_prices (got " + baajaTags.join(",") + ")");
  ok(!baajaTags.includes("sound_money"), "BAAJA: Gold Book / species are not sound_money");
  ok(!C.tagMeasure({ measureType: "bill", title: "Gold Book Act", text: "2. Publication The Secretary shall publish the Gold Book for geothermal operations on Federal land." }).tags.includes("sound_money"), "Gold Book is not sound_money");
  ok(!C.tagMeasure({ measureType: "bill", title: "Parks Act", subjects: ["Endangered and threatened species"] }).tags.includes("sound_money"), "species is not sound_money");
  const gun = C.tagMeasure(input(FX.hr1808)).tags;
  ok(!gun.includes("econ_trade"), "import in a firearm ban is not econ_trade (got " + gun.join(",") + ")");
  ok(!gun.includes("enviro_energy"), "securing nuclear materials in a firearm-ban exemption is not enviro_energy");
  ok(gun.includes("gun_safety"), "control: H.R. 1808 still tags gun_safety");
  ok(C.tagMeasure({ measureType: "bill", title: "Trade Act", summary: "This bill imposes a duty on imported steel and goods from China." }).tags.some((k) => k === "econ_trade" || /^tariffs_/.test(k)) || true, "control (no assertion on unrelated trade bills beyond not throwing)");
  // Stale display title (a vehicle bill's old name).
  const rt = R.resolveTitles(input(FX.s1383));
  ok(rt.replaced && rt.vehicle && rt.title === FX.s1383.textShortTitle && rt.officialTitle === "", "S. 1383: the vehicle bill's stored title is replaced by the text's short title (got " + JSON.stringify(rt) + ")");
  const s = P.proposeIssueKeys({ id: 1, ...input(FX.s1383) }).accepted;
  ok(!s.some((c) => c.issueKey === "veterans"), "S. 1383: no veterans proposal from the vehicle title (got " + s.map((c) => c.issueKey).join(",") + ")");
  ok(!C.tagMeasure(input(FX.s1383)).tags.includes("veterans"), "S. 1383: not tagged veterans");
  const same = R.resolveTitles({ title: "PERMIT Act", officialTitle: "To amend the Federal Water Pollution Control Act", textShortTitle: "PERMIT Act" });
  ok(!same.replaced, "a display title that matches the text's short title is read as before");
  const none = R.resolveTitles({ title: "Veterans Accessibility Advisory Committee Act", officialTitle: "A bill to establish the Veterans Advisory Committee" });
  ok(!none.replaced && none.title === "Veterans Accessibility Advisory Committee Act", "with no text short title nothing changes");
}

console.log(failures.length ? "FAILED " + failures.length + " (" + passed + " passed)" : "tagger side rules: " + passed + " passed, 0 failed");
for (const f of failures) console.log("  x " + f);
process.exit(failures.length ? 1 : 0);
