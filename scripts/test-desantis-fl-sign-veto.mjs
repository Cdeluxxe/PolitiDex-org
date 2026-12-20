#!/usr/bin/env node
// DeSantis Florida sign/veto action record — static governor acts shaped like Utah Cox's gov_signed / gov_vetoed rows.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };

const out = await build({
  entryPoints: [join(ROOT, "netlify/lib/fl-governor-actions.ts")],
  bundle: true, write: false, format: "esm", platform: "node", logLevel: "silent",
});
const lib = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
const { flActionsFor, flItemsFor, flMergeItems, flIssueActs, flActionOk } = lib;

const raw = readFileSync(join(ROOT, "db/fl-governor-actions.json"), "utf8");
const file = JSON.parse(raw);
const keys = new Set(JSON.parse(readFileSync(join(ROOT, "db/issue-keys.json"), "utf8")).keys);
// Gov. Ron DeSantis's 45 stance topics (embedded; no external file needed).
const stance = new Set("border_security, cost_living, cut_spending, deportations, disaster_resilience, edu_parental, epstein_files_transparency, infrastructure, pro_life, school_choice, ai_regulation, asylum_rules, audit_spending, back_police, balanced_budget_amendment, border_wall, cartel_strikes, china_policy, civil_service_control, contraception_access, crypto_cbdc, datacenter_growth, datacenter_power, end_dei, energy_production, ev_mandates, federal_workforce_cuts, foreign_farmland_ownership, health_drug_prices, homeless, immig_legal, israel_support, line_item_veto, lower_taxes, mail_voting, medical_freedom, privacy_rights, prop_tax, social_security, states_federal_power, stock_trading_ban, strong_defense, term_limits, tough_on_crime, trans_athletes".split(",").map((s) => s.trim()));
ok(stance.size === 45, "45 embedded DeSantis stance keys (" + stance.size + ")");

// 0. Library reads the Florida file, not California's
ok(/from "\.\.\/\.\.\/db\/fl-governor-actions\.json"/.test(readFileSync(join(ROOT, "netlify/lib/fl-governor-actions.ts"), "utf8")), "fl lib imports db/fl-governor-actions.json");

// 1. Data shape
const acts = flActionsFor("ron_desantis");
ok(acts.length === file.actions.length, "every row passes validation (" + acts.length + "/" + file.actions.length + ")");
ok(acts.length === 54, "54 bills (" + acts.length + ")");
const signed = acts.filter((a) => a.action === "signed").length;
const vetoed = acts.filter((a) => a.action === "vetoed").length;
ok(signed === 40, "40 signed (" + signed + ")");
ok(vetoed === 14, "14 vetoed (" + vetoed + ")");
ok(acts.every((a) => a.politicianId === "ron_desantis"), "every row belongs to ron_desantis");
ok(new Set(acts.map((a) => a.session + a.bill)).size === acts.length, "unique (session, bill)");
ok(acts.every((a) => a.sourceUrl === "https://www.flsenate.gov/Session/Bill/" + a.session + "/" + a.bill.replace(/^(HB|SB)(\d+)[A-Z]?$/, "$2")), "official session-keyed flsenate.gov URLs");
ok(acts.some((a) => a.bill === "SB2C" && a.session === "2025C" && a.action === "signed"), "SB 2-C keyed to 2025C special session (signed)");
ok(acts.some((a) => a.bill === "SB2B" && a.session === "2025B" && a.action === "vetoed"), "SB 2-B keyed to 2025B special session (vetoed)");
ok(acts.some((a) => a.bill === "SB2B" && a.session === "2023B" && a.action === "signed"), "SB 2-B keyed to 2023B special session (signed)");
for (const a of file.actions) for (const i of a.issues) ok(keys.has(i.issueKey), "known issue key " + i.issueKey);
for (const k of stance) ok(keys.has(k), "stance key is canonical: " + k);
ok(!/"(weight|weightLevel|isPrimary|primary)"\s*:/.test(raw), "no bill weights in data");

// 2. Row shape mirrors Cox
const items = flItemsFor("ron_desantis");
const coxKeys = ["kind","measureId","measureType","number","title","chamber","status","date","action","actionType","position","result","isParty","supports","isProcedural","advanceInverted","isAmendment","parentMeasureId","rollcallId","congress","session","rollNumber","tally","measureIdent","issues","source"];
ok(items.length === 54, "54 record rows (" + items.length + ")");
ok(items.every((it) => coxKeys.every((k) => k in it)), "rows carry every field of a Cox position row");
ok(items.filter((it) => it.actionType === "gov_signed").length === 40, "40 gov_signed rows");
ok(items.filter((it) => it.actionType === "gov_vetoed").length === 14, "14 gov_vetoed rows");
ok(items.filter((it) => it.actionType === "gov_signed").every((it) => it.supports === true && it.kind === "position" && it.status === "enacted"), "signed → gov_signed, supports true");
ok(items.filter((it) => it.actionType === "gov_vetoed").every((it) => it.supports === false && it.status === "vetoed"), "vetoed → gov_vetoed, supports false");
ok(items.every((it) => it.issues.every((i) => Object.keys(i).sort().join() === "issueKey,rationale,supportMeaning")), "issues carry only key, direction, rationale");
ok(new Set(items.map((i) => i.measureId)).size === items.length, "distinct synthetic measure ids");
ok(items.every((i) => i.measureId > 100_000_000), "synthetic ids far above database ids");
ok(items.some((i) => i.number === "SB 2-C"), "special-session bill number reads SB 2-C");
ok(!/"(weight|weightLevel|isPrimary|primary)"/.test(JSON.stringify(items)), "no weights emitted");

// 3. Validation fails closed
const good = file.actions[0];
ok(flActionOk(good), "a stored row validates");
ok(!flActionOk({ ...good, sourceUrl: "https://example.com/x" }), "non-official source rejected");
ok(!flActionOk({ ...good, issues: [{ ...good.issues[0], weight: 50 }] }), "issue with a weight rejected");
ok(!flActionOk({ ...good, session: "2020" }), "session mismatch rejected");

// 4. Other members untouched; filters
ok(flItemsFor("gavin_newsom").length === 0 && flIssueActs("gavin_newsom").size === 0, "no FL acts for Newsom");
ok(flItemsFor("cox").length === 0 && flIssueActs("cox").size === 0, "no FL acts for Cox");
ok(flItemsFor("ron_desantis", { actionType: "passage" }).length === 0, "vote-only actionType filter omits positions");
const school = flItemsFor("ron_desantis", { issue: "school_choice" });
ok(school.length >= 3 && school.every((i) => i.issues.some((x) => x.issueKey === "school_choice")), "issue filter school_choice (" + school.length + ")");
const asc = flMergeItems([], "ron_desantis", { sort: "date_asc" });
ok(asc.length === items.length && asc.every((m, i) => i === 0 || (asc[i - 1].date ?? "") <= (m.date ?? "")), "date_asc merge returns all rows oldest first");

// 5. Merge adds Florida acts and leaves other governors' lists unchanged
const base = [{ kind: "vote", number: "X", date: "2020-01-01T00:00:00.000Z" }];
const merged = flMergeItems(base, "ron_desantis", { sort: "date" });
ok(merged.length === base.length + items.length, "merge adds " + items.length + " rows (" + merged.length + ")");
ok(merged.includes(base[0]), "existing rows preserved");
ok(merged.every((m, i) => i === 0 || (merged[i - 1].date ?? "") >= (m.date ?? "")), "merged list sorted newest first");
const other = [{ kind: "vote", date: "2020-01-01" }];
ok(flMergeItems(other, "gavin_newsom") === other && flMergeItems(other, "cox") === other, "Newsom's and Cox's lists returned unchanged");

// 6. Issue-key acts and Word vs Action overlap
const ia = flIssueActs("ron_desantis");
const overlap = [...ia.keys()].filter((k) => stance.has(k));
ok(ia.size === 40, "40 distinct issue keys (" + ia.size + ")");
ok(overlap.length === 20, "20 of 45 stance keys overlap (" + overlap.length + ")");
ok(ia.get("election_integrity") === 5 && ia.get("border_security") === 4 && ia.get("disaster_resilience") === 4, "per-key act counts");

// 7. Wiring (Florida wraps California; California wiring intact)
const vr = readFileSync(join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
ok(/import \{ flMergeItems, flIssueActs \} from "\.\.\/lib\/fl-governor-actions\.js";/.test(vr), "voting-record imports FL merge");
ok(/flMergeItems\(\s*caMergeItems\(\s*assembleRecordItems\(/.test(vr), "member read merges FL acts around CA acts before paging");
ok(/for \(const \[key, n\] of caIssueActs\(politicianId\)\)/.test(vr), "issue-keys read still counts CA acts");
ok(/for \(const \[key, n\] of flIssueActs\(politicianId\)\)/.test(vr), "issue-keys read counts FL acts");

// 8. Polarity spot checks
const sb90 = acts.find((a) => a.bill === "SB90" && a.session === "2021");
ok(sb90 && sb90.issues.some((i) => i.issueKey === "mail_voting" && i.supportMeaning === "yea_opposes"), "SB 90 (2021) opposes mail_voting");
const hemp = acts.find((a) => a.bill === "SB1698");
ok(hemp && hemp.action === "vetoed" && hemp.issues.some((i) => i.issueKey === "cannabis_reform" && i.supportMeaning === "yea_opposes"), "SB 1698 hemp veto filed as cannabis_reform yea_opposes");

console.log("desantis-fl-sign-veto: " + pass + " passed, " + fail + " failed | bills " + acts.length + " (signed " + signed + ", vetoed " + vetoed + ") | issue keys " + ia.size + " | WvA overlap with 45 stance keys " + overlap.length + ": " + overlap.sort().join(" "));
process.exit(fail ? 1 : 0);
