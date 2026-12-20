#!/usr/bin/env node
// Newsom California sign/veto action record — static governor acts shaped like Utah Cox's gov_signed / gov_vetoed rows.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } };

const out = await build({
  entryPoints: [join(ROOT, "netlify/lib/ca-governor-actions.ts")],
  bundle: true, write: false, format: "esm", platform: "node", logLevel: "silent",
});
const lib = await import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
const { caActionsFor, caItemsFor, caMergeItems, caIssueActs, caActionOk } = lib;

const raw = readFileSync(join(ROOT, "db/ca-governor-actions.json"), "utf8");
const file = JSON.parse(raw);
const keys = new Set(JSON.parse(readFileSync(join(ROOT, "db/issue-keys.json"), "utf8")).keys);
const union = new Set(readFileSync("/tmp/newsom-sv/union.txt", "utf8").split(/\s+/).filter(Boolean));

// 1. Data shape
const acts = caActionsFor("gavin_newsom");
ok(acts.length === file.actions.length, `every row passes validation (${acts.length}/${file.actions.length})`);
ok(acts.length >= 50 && acts.length <= 58, `50–58 bills (${acts.length})`);
const signed = acts.filter((a) => a.action === "signed").length;
const vetoed = acts.filter((a) => a.action === "vetoed").length;
ok(signed >= 38 && signed <= 42, `38–42 signed (${signed})`);
ok(vetoed >= 13, `vetoes present (${vetoed})`);
ok(new Set(acts.map((a) => a.session + a.bill)).size === acts.length, "unique (session, bill)");
ok(acts.every((a) => a.sourceUrl === `https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=${a.session}${a.bill}`), "official session-keyed leginfo URLs");
ok(acts.some((a) => a.bill === "SB1144" && a.session === "202320240" && a.action === "signed"), "SB 1144 keyed to 2023–24 session (signed)");
for (const a of file.actions) for (const i of a.issues) ok(keys.has(i.issueKey), `known issue key ${i.issueKey}`);
ok(!/"(weight|weightLevel|isPrimary|primary)"\s*:/.test(raw), "no bill weights in data");

// 2. Row shape mirrors Cox
const items = caItemsFor("gavin_newsom");
const coxKeys = ["kind","measureId","measureType","number","title","chamber","status","date","action","actionType","position","result","isParty","supports","isProcedural","advanceInverted","isAmendment","parentMeasureId","rollcallId","congress","session","rollNumber","tally","measureIdent","issues","source"];
ok(items.every((it) => coxKeys.every((k) => k in it)), "rows carry every field of a Cox position row");
ok(items.filter((it) => it.actionType === "gov_signed").every((it) => it.supports === true && it.kind === "position" && it.status === "enacted"), "signed → gov_signed, supports true");
ok(items.filter((it) => it.actionType === "gov_vetoed").every((it) => it.supports === false && it.status === "vetoed"), "vetoed → gov_vetoed, supports false");
ok(items.every((it) => it.issues.every((i) => Object.keys(i).sort().join() === "issueKey,rationale,supportMeaning")), "issues carry only key, direction, rationale");
ok(new Set(items.map((i) => i.measureId)).size === items.length, "distinct synthetic measure ids");
ok(items.every((i) => i.measureId > 100_000_000), "synthetic ids far above database ids");
ok(!/"(weight|weightLevel|isPrimary|primary)"/.test(JSON.stringify(items)), "no weights emitted");

// 3. Validation fails closed
const good = file.actions[0];
ok(!caActionOk({ ...good, sourceUrl: "https://example.com/x" }), "non-official source rejected");
ok(!caActionOk({ ...good, issues: [{ ...good.issues[0], weight: 50 }] }), "issue with a weight rejected");
ok(!caActionOk({ ...good, sourceUrl: good.sourceUrl.replace(good.session, "202120220" === good.session ? "202320240" : "202120220") }), "session mismatch rejected");

// 4. Other members untouched; filters
ok(caItemsFor("cox").length === 0 && caIssueActs("cox").size === 0, "no acts for other members");
ok(caItemsFor("gavin_newsom", { actionType: "passage" }).length === 0, "vote-only actionType filter omits positions");
const guns = caItemsFor("gavin_newsom", { issue: "gun_safety" });
ok(guns.length >= 4 && guns.every((i) => i.issues.some((x) => x.issueKey === "gun_safety")), `issue filter (${guns.length})`);
const asc = caItemsFor("gavin_newsom", { sort: "date_asc" });
ok(asc.length === items.length, "all rows returned");

// 5. Merge keeps Newsom's existing court records
const court = [
  { kind: "position", number: "Oregon v. Trump (D. Or., 2025)", actionType: "plaintiff", date: "2025-10-05T00:00:00.000Z", issues: [{ issueKey: "guard_authority" }] },
  { kind: "position", number: "Newsom v. Trump (N.D. Cal. 3:25-cv-04870)", actionType: "plaintiff", date: "2025-06-09T00:00:00.000Z", issues: [{ issueKey: "guard_authority" }] },
];
const merged = caMergeItems(court, "gavin_newsom", { sort: "date" });
ok(merged.length === court.length + items.length, `merge adds ${items.length} to the 2 court records (${merged.length})`);
ok(court.every((c) => merged.includes(c)), "both guard_authority court records preserved");
ok(merged.every((m, i) => i === 0 || (merged[i - 1].date ?? "") >= (m.date ?? "")), "merged list sorted newest first");
const other = [{ kind: "vote", date: "2020-01-01" }];
ok(caMergeItems(other, "cox") === other, "other members' lists returned unchanged");

// 6. Issue-key acts and Word vs Action overlap
const ia = caIssueActs("gavin_newsom");
const overlap = [...ia.keys()].filter((k) => union.has(k));
ok(ia.get("guard_authority") === undefined, "court-record key not double counted");

// 7. Wiring
const vr = readFileSync(join(ROOT, "netlify/functions/voting-record.mts"), "utf8");
ok(/caMergeItems\(\s*assembleRecordItems\(/.test(vr), "member read merges CA acts before paging");
ok(/for \(const \[key, n\] of caIssueActs\(politicianId\)\)/.test(vr), "issue-keys read counts CA acts");

// 8. Polarity spot checks on inverted keys
const lib1078 = acts.find((a) => a.bill === "AB1078");
ok(lib1078 && lib1078.issues.some((i) => i.issueKey === "school_library_books" && i.supportMeaning === "yea_opposes"), "AB 1078 opposes school_library_books (support = letting boards remove books)");

console.log(`newsom-ca-sign-veto: ${pass} passed, ${fail} failed | bills ${acts.length} (signed ${signed}, vetoed ${vetoed}) | issue keys ${ia.size} | WvA overlap with 68 stance keys ${overlap.length}: ${overlap.sort().join(" ")}`);
process.exit(fail ? 1 : 0);
