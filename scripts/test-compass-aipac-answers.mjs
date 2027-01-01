#!/usr/bin/env node
// Compass answers AIPAC questions from FEC data, never from tracker figures.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCompassDirectAnswerTurn } from "../netlify/lib/compass-direct-answers.mjs";

let n = 0;
async function t(name, fn) { await fn(); n++; console.log("ok", name); }

await t("What is AIPAC? gets the sourced explainer", async () => {
  const turn = await buildCompassDirectAnswerTurn("What is AIPAC?");
  assert.equal(turn.direct_answer_kind, "aipac_explainer");
  assert.match(turn.reply, /American Israel Public Affairs Committee/);
  assert.match(turn.reply, /C00797670/);
  assert.match(turn.reply, /NORPAC/);
  assert.match(turn.reply, /C00799031/);
  assert.match(turn.reply, /fec\.gov\/data\/committee\/C00797670/);
  assert.match(turn.reply, /fec\.gov\/data\/committee\/C00799031/);
});

await t("Ted Cruz gets AIPAC PAC and NORPAC 2024 amounts with FEC links", async () => {
  const turn = await buildCompassDirectAnswerTurn("Has Ted Cruz taken AIPAC money?");
  assert.equal(turn.direct_answer_kind, "aipac_person");
  assert.match(turn.reply, /2024: \$10,000 from AIPAC PAC/);
  assert.match(turn.reply, /2024: \$7,000 from NORPAC/);
  assert.match(turn.reply, /fec\.gov\/data\/candidate\/S2TX00312/);
});

await t("no FEC record is stated plainly", async () => {
  const turn = await buildCompassDirectAnswerTurn("Has Bernie Sanders taken AIPAC money?");
  assert.match(turn.reply, /no direct contributions from AIPAC PAC or NORPAC to Bernie Sanders/);
});

await t("UDP spending for and against is reported, refunds are not called spending", async () => {
  const latimer = await buildCompassDirectAnswerTurn("Has George Latimer taken AIPAC money?");
  assert.match(latimer.reply, /\$4,643,836\.68 in independent expenditures supporting/);
  assert.match(latimer.reply, /\$84,325\.84 in independent expenditures opposing/);
  const foushee = await buildCompassDirectAnswerTurn("Has Valerie Foushee taken AIPAC money?");
  assert.match(foushee.reply, /refund or adjustment of \$22,980\.47/);
  assert.doesNotMatch(foushee.reply, /\$22,980\.47 in independent expenditures/);
});

await t("Who got the most AIPAC money? lists a top 10 with cycles and PACs", async () => {
  const turn = await buildCompassDirectAnswerTurn("Who got the most AIPAC money?");
  assert.equal(turn.direct_answer_kind, "aipac_top");
  assert.match(turn.reply, /AIPAC PAC and NORPAC combined, 2024 and 2026 cycles/);
  assert.match(turn.reply, /1\. Josh Gottheimer: \$103,200/);
  assert.equal((turn.reply.match(/^\d+\. /gm) || []).length, 10);
  assert.match(turn.reply, /not on PolitiDex/);
});

await t("answers never cite trackaipac", async () => {
  for (const q of ["What is AIPAC?", "Has Ted Cruz taken AIPAC money?", "Who got the most AIPAC money?"]) {
    const turn = await buildCompassDirectAnswerTurn(q);
    assert.doesNotMatch(turn.reply, /trackaipac/i);
  }
  const src = readFileSync(new URL("../netlify/lib/compass-aipac-answers.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(src, /^import .*?(trackaipac|AIPAC_TRACKER)/im);
  assert.doesNotMatch(src, /pdx-aipac/);
});

await t("stance answers still work", async () => {
  const turn = await buildCompassDirectAnswerTurn("Where does Trump stand on tariffs?");
  assert.equal(turn.direct_answer_kind, "person_stance");
});

console.log(n + " passed");
