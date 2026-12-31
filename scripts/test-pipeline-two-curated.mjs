#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { STANCE_FILES } from "./stance-bundle-files.mjs";
import { buildCurated } from "./build-pipeline-two-curated.mjs";
import { REFERENCE } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { evaluateCard } from "../netlify/lib/pipeline-two-gates.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (base, f) => fs.readFileSync(path.join(base, f), "utf8");
const json = (base, f) => JSON.parse(read(base, f));
const pairsFile = "netlify/lib/pipeline-two-curated-pairs.json";
const dirsFile = "netlify/lib/pipeline-two-curated-directions.json";
const evFile = "netlify/lib/pipeline-two-curated-evidence.json";

const pairs = json(root, pairsFile);
const directions = json(root, dirsFile).directions;
const evidence = json(root, evFile);
const indexed = new Set(pairs);

assert.equal(indexed.size, pairs.length, "curated index has duplicate pairs");
assert.equal(directions.length, pairs.length);
assert.equal(evidence.length, pairs.length);

// Independently read every stance script the profile and homepage load.
const loaded = new Set();
for (const page of ["index.html", "person.html"]) {
  for (const m of read(root, page).matchAll(/<script[^>]+src="\/?((?:politician|state-senate)-stances[^"?]*\.js)(?:\?[^"]*)?"/g)) loaded.add(m[1]);
}
assert.ok(loaded.size > 0);
assert.deepEqual([...loaded].sort(), [...STANCE_FILES].sort());
const missing = [];
let checked = 0;
for (const f of loaded) {
  const box = { window: {} };
  vm.runInNewContext(read(root, f), box);
  for (const [pid, cards] of Object.entries(box.window.ISSUE_STANCE_DATA || {})) {
    for (const c of cards || []) {
      if (!c?.issueKey) continue;
      checked++;
      const k = pid + "|" + c.issueKey;
      if (!indexed.has(k)) missing.push(k);
      else assert.ok(evidence[pairs.indexOf(k)]?.length, "no curated evidence for " + k);
    }
  }
}
assert.ok(checked > 0);
assert.deepEqual([...new Set(missing)], [], "static curated cards missing from Pipeline Two index");

const built = buildCurated(root);
assert.deepEqual(pairs, built.pairs);
assert.equal(directions, built.directions);
assert.deepEqual(evidence, built.evidence);

function intake(stance, quote) {
  return evaluateCard({
    personId: "warren",
    issueKey: "wealth_inequality_tax_fairness",
    stance,
    title: stance === "support" ? "Supports reducing wealth inequality" : "Opposes reducing wealth inequality",
    summary: stance === "support"
      ? "Elizabeth Warren supports reducing wealth inequality for working people."
      : "Elizabeth Warren opposes reducing wealth inequality for working people.",
    quote,
    url: "https://www.facebook.com/ElizabethWarren/posts/1752220619605762",
    sourceLabel: "Facebook: Elizabeth Warren",
    speaker: "Elizabeth Warren",
  }, { ...REFERENCE, sourceText: quote, sourceIsHtml: false });
}
const warrenIndex = pairs.indexOf("warren|wealth_inequality_tax_fairness");
assert.ok(warrenIndex >= 0);
assert.equal(directions[warrenIndex], "s");
const same = intake("support", "Are we going to carefully craft our policies to ensure the rich keep getting richer, or are we going to build a party that ferociously and unapologetically serves the needs of working people? I know my answer.");
assert.equal(same.decision, "attached", JSON.stringify(same.reasons));
const opposite = intake("oppose", "I oppose reducing wealth inequality.");
assert.equal(opposite.decision, "review", JSON.stringify(opposite.reasons));
assert.equal(opposite.conflict?.type, "direction_conflict");
assert.ok(opposite.conflict.existing.some((e) => e.kind === "curated" && e.personId === "warren"));

// A newly added card in any bundle, including state senate waves, is discovered
// without editing the old index. Removed cards disappear from the next build.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "p2-curated-"));
try {
  fs.mkdirSync(path.join(tmp, "netlify/lib"), { recursive: true });
  const write = (f, text) => fs.writeFileSync(path.join(tmp, f), text);
  for (const f of STANCE_FILES) write(f, "window.ISSUE_STANCE_DATA = window.ISSUE_STANCE_DATA || {};\n");
  write("index.html", STANCE_FILES.map((f) => '<script src="/' + f + '"><\/script>').join("\n"));
  write("stance-helpers.js", "var STANCE_ALIASES = {\n  roster_person: 'state_person',\n};\n");
  write("cmp-data.js", 'window.CMP_DATA = { roster_person: { name: "Roster Person" } };');
  const setCards = (f, data) => write(f, "Object.assign(window.ISSUE_STANCE_DATA, " + JSON.stringify(data) + ");\n");
  STANCE_FILES.forEach((f, i) => setCards(f, {
    ["person_" + i]: [{ issueKey: "housing", issueStance: "support", text: "Build housing." }],
  }));
  setCards(STANCE_FILES[STANCE_FILES.length - 1], {
    state_person: [{ issueKey: "housing", pos: "oppose", text: "Oppose this housing plan." }],
  });

  const generator = path.join(root, "scripts/build-pipeline-two-curated.mjs");
  const run = (...args) => spawnSync(process.execPath, [generator, ...args], { cwd: tmp, encoding: "utf8" });
  assert.equal(run().status, 0);
  assert.equal(run("--check").status, 0);
  let generated = json(tmp, pairsFile);
  for (let i = 0; i < STANCE_FILES.length - 1; i++) assert.ok(generated.includes("person_" + i + "|housing"));
  assert.ok(generated.includes("state_person|housing"));
  assert.ok(generated.includes("roster_person|housing"));
  assert.equal(json(tmp, dirsFile).directions[generated.indexOf("roster_person|housing")], "o");

  setCards(STANCE_FILES[0], {
    new_person: [{ issueKey: "wealth_inequality_tax_fairness", issueStance: "support", text: "Tax extreme wealth." }],
  });
  assert.equal(run("--check").status, 1, "check detects a stale index");
  assert.ok(!json(tmp, pairsFile).includes("new_person|wealth_inequality_tax_fairness"), "check does not write");
  const partial = run("--only", "new_person|wealth_inequality_tax_fairness");
  assert.equal(partial.status, 0, partial.stderr);
  generated = json(tmp, pairsFile);
  const added = generated.indexOf("new_person|wealth_inequality_tax_fairness");
  assert.ok(added >= 0);
  assert.equal(json(tmp, evFile)[added][0][1], "Tax extreme wealth.");
  assert.equal(run().status, 0);
  generated = json(tmp, pairsFile);
  assert.ok(!generated.includes("person_0|housing"));
  assert.equal(run("--check").status, 0);

  write("index.html", read(tmp, "index.html") + '<script src="/state-senate-stances-new.js"><\/script>');
  assert.notEqual(run().status, 0, "an unlisted stance bundle fails generation");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

const toml = read(root, "netlify.toml").split(String.fromCharCode(10));
const buildLine = toml[toml.indexOf("[build]") + 1].split("=")[1].trim();
const command = JSON.parse(buildLine);
const steps = command.split("&&").map((s) => s.trim());
const genStep = steps.indexOf("node scripts/build-pipeline-two-curated.mjs");
assert.ok(genStep >= 0, "Netlify build regenerates the curated index");
assert.ok(genStep < steps.indexOf("node scripts/build-assets.mjs"), "curated index is generated before assets are processed");

console.log("test-pipeline-two-curated: passed (" + pairs.length + " curated pairs)");
