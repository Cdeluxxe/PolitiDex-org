#!/usr/bin/env node
// Compass direct answers name the whole source, not the 40-character share-card cut.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCompassDirectAnswerTurn } from "../netlify/lib/compass-direct-answers.mjs";

const full = JSON.parse(readFileSync(new URL("../netlify/lib/compass-source-labels.json", import.meta.url), "utf8")).labels;
const share = JSON.parse(readFileSync(new URL("../db/share-stances.json", import.meta.url), "utf8")).stances;

let n = 0;
async function t(name, fn) { await fn(); n++; console.log("ok", name); }

await t("every cut share-card source label has its full name", () => {
  const cut = Object.entries(share).filter(([, v]) => v.s && v.s.endsWith("…")).map(([k]) => k);
  assert.ok(cut.length > 2000);
  const missing = cut.filter((k) => !full[k] || full[k].endsWith("…"));
  assert.deepEqual(missing, []);
});

await t("tariff answer shows the full platform source name", async () => {
  const turn = await buildCompassDirectAnswerTurn("Where does Trump stand on tariffs?");
  assert.ok(turn && turn.reply);
  assert.match(turn.reply, /\(Source: The American Presidency Project — 2024 Republican Party Platform\)/);
  assert.doesNotMatch(turn.reply, /\(Source: [^)]*…\)/);
});

await t("immigration answer shows the full podcast source name", async () => {
  const turn = await buildCompassDirectAnswerTurn("Where does Trump stand on immigration?");
  assert.ok(turn && turn.reply);
  assert.doesNotMatch(turn.reply, /\(Source: [^)]*…\)/);
});

console.log(n + " passed");
