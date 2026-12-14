#!/usr/bin/env node
// test-vr-senate-rolls-batch1.mjs — Senate roll calls batch 1 (migration 20270101001035).
// Checks that the committed migration is exactly what the generator builds from the official senate.gov XML
// in scripts/fixtures/senate/, that every roll's totals equal the XML's own count block and the declared
// tally, that every member row matches that senator's vote_cast, that every row links to the roster by LIS id
// with no duplicates, that only decisive questions are stored (no cloture, motion, table or waive), and that
// the held rolls are not in the migration.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CFG, FIXTURES, build, parseSenate, tally, POS } from "./gen-senate-rolls-batch1-migration.mjs";
import { lisMap } from "./gen-bill-standard.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const file = path.join(ROOT, CFG.migration);
ok(fs.existsSync(file), "migration exists");
ok(/\/20270101001035_vr_senate_rolls_batch1\.sql$/.test(CFG.migration), "migration number is 001035");
const body = fs.readFileSync(file, "utf8");
const { sql, stats } = build();
ok(body === sql, "committed migration equals the generator output (no hand edits)");

const lis = lisMap();
const slugs = new Set(Object.values(lis));
ok(CFG.rolls.length >= 1, "at least one roll");
for (const R of CFG.rolls) {
  const D = parseSenate(fs.readFileSync(path.join(FIXTURES, R.file), "utf8"));
  const at = "senate 119/" + R.session + "/" + R.roll;
  const t = tally(D.members);
  ok(t.yea === D.official.yea && t.nay === D.official.nay, at + ": member tally equals the XML count block");
  ok(t.yea === R.expect[0] && t.nay === R.expect[1], at + ": tally equals the declared " + R.expect.join("-"));
  ok(t.present === D.official.present, at + ": present count equals the XML");
  ok(t.yea + t.nay + t.present + t.notVoting === D.members.length, at + ": every voter is counted once");
  ok(D.document === R.measure.number, at + ": document_name is " + R.measure.number);
  ok(!/cloture|motion|table|waive|proceed/i.test(D.question), at + ": decisive question only (" + D.question + ")");
  const re = new RegExp("-- " + at.replace(/\//g, "\\/") + "[^\\n]*\\n  INSERT INTO vr_rollcalls[^\\n]*\\n  VALUES \\(m_id, 'senate', 119, " + R.session + ", " + R.roll + ", [^\\n]*'" + JSON.stringify(t).replace(/[{}[\]()*+?.\\^$|]/g, "\\$&") + "'::jsonb");
  ok(re.test(body), at + ": rollcall row carries the full chamber totals");
  // member rows for this roll
  const seg = body.split("roll_number = " + R.roll + " LIMIT 1;")[1].split("ON CONFLICT (rollcall_id, politician_id)")[0];
  const rows = [...seg.matchAll(/\(rc, '([^']+)', '([a-z_]+)', (?:'(with_party|against_party)'|NULL)\)/g)].map((m) => ({ slug: m[1], pos: m[2] }));
  const bySlug = new Map(rows.map((r) => [r.slug, r.pos]));
  ok(bySlug.size === rows.length, at + ": no senator appears twice");
  let linked = 0;
  for (const m of D.members) {
    const slug = lis[m.id];
    if (!slug) { ok(!rows.some((r) => r.slug === slug), at + ": unlinked " + m.id + " has no row"); continue; }
    linked++;
    ok(bySlug.get(slug) === POS[m.vote], at + ": " + slug + " (" + m.id + ") is " + POS[m.vote]);
  }
  ok(rows.length === linked, at + ": one row per linked senator (" + linked + ")");
  ok(rows.every((r) => slugs.has(r.slug)), at + ": every row is a roster slug");
  const s = stats.find((x) => x.at === at);
  ok(s && s.linked === linked, at + ": stats agree");
}
for (const h of [...CFG.heldForColt, ...CFG.heldLopsided]) {
  ok(!new RegExp("'senate', 119, " + h.session + ", " + h.roll + ",").test(body), "held senate 119/" + h.session + "/" + h.roll + " (" + h.measure + ") is not inserted");
}
ok(!/INSERT INTO vr_measures|INSERT INTO vr_measure_issues|INSERT INTO vr_measure_provisions/.test(body), "no measures, mappings or provisions are created");
ok(!/bipartisan|Republican|Democrat/i.test(body), "no party labels in our copy");
console.log("test-vr-senate-rolls-batch1: " + n + " checks passed");
