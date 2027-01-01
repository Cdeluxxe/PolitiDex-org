#!/usr/bin/env node
// Checks the verbatim-quote lint and the cards this pass rewrote.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { isVerbatimQuoteSlot, scanCurated } from './lint-stance-verbatim-quotes.mjs';
import { toCard } from '../netlify/lib/stated-positions-core.mjs';

assert.equal(isVerbatimQuoteSlot('A longtime skeptic of free-trade deals on labor and wage grounds, DeLauro favors trade enforcement that protects American workers over broad liberalization.'), false);
assert.equal(isVerbatimQuoteSlot('A senior member of Homeland Security & Governmental Affairs, Johnson has probed federal agencies and pandemic policy.' ), false);
assert.equal(isVerbatimQuoteSlot('Calls for abolishing ICE, saying the agency "can\'t be reformed."'), false);
assert.equal(isVerbatimQuoteSlot('"America is overdue for a worker-centered approach to trade that delivers benefits to everyone—not just those at the very top."'), true);

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['politician-stances-core.js', 'politician-stances-ext.js']) vm.runInContext(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
const d = ctx.window.ISSUE_STANCE_DATA;
const delauro = d.delauro.find((c) => c.issueKey === 'econ_trade');
assert.equal(delauro.issueStance, 'mixed', 'stance is not changed by a quote rewrite');
assert.ok(isVerbatimQuoteSlot(delauro.text), 'DeLauro trade card quote is verbatim');
assert.match(delauro.text, /worker-centered approach to trade/);
const johnson = d.ron_johnson.find((c) => c.issueKey === 'gov_transparency');
assert.equal(johnson.issueStance, 'mixed');
assert.ok(isVerbatimQuoteSlot(johnson.text), 'Ron Johnson transparency card quote is verbatim');

const card = toCard({ politicianId: 'raul_ruiz', issueKey: 'health_rural', stance: 'support', text: 'Raul Ruiz supports reauthorizing programs that strengthen rural healthcare.', quote: 'The committee is considering a bipartisan bill today that I support.', pipelineLabel: 'pipeline_two', sourceUrl: 'https://www.govinfo.gov/x', sourceLabel: 'GovInfo' });
assert.equal(card.text, '“The committee is considering a bipartisan bill today that I support.”');

// One verbatim sentence may support several topics for the same person.
for (const [a, b] of [["air_quality", "water"]]) {
  const first = d.james_talarico.find((c) => c.issueKey === a);
  const second = d.james_talarico.find((c) => c.issueKey === b);
  assert.ok(isVerbatimQuoteSlot(first.text));
  assert.equal(first.text, second.text);
  assert.equal(first.issueStance, "support");
  assert.equal(second.issueStance, "support");
}
const banks = d.banks.find((c) => c.issueKey === "border_security");
assert.equal(banks.issueStance, "support");
assert.match(banks.text, /^"No illegals behind the wheel of a semi-truck/);
const fedorchak = d.julie_fedorchak.find((c) => c.issueKey === "cut_spending");
assert.equal(fedorchak.text, "\"North Dakotans understand the importance of living within their means, and it's time Washington does the same.\"");
const mono = { window: {} };
vm.createContext(mono);
vm.runInContext(fs.readFileSync(new URL("../politician-stances.js", import.meta.url), "utf8"), mono);
assert.equal(mono.window.ISSUE_STANCE_DATA.julie_fedorchak.find((c) => c.issueKey === "cut_spending").text, fedorchak.text);

const liveCore = await import('../netlify/lib/stated-positions-core.mjs');
const liveFixes = JSON.parse(fs.readFileSync(new URL('../netlify/lib/live-stance-verbatim-quotes.json', import.meta.url), 'utf8'));
const scott = liveFixes['tim_scott|sanctuary_cities'];
assert.ok(scott, 'Tim Scott replacement is registered');
const promotion = { stance: 'support', text: scott[0].slice(1, -1), textKind: 'headline', sourceUrl: scott[2] };
const preserved = liveCore.preserveVerbatimPromotions('tim_scott', { sanctuary_cities: promotion }, liveFixes).sanctuary_cities;
assert.deepEqual(preserved, { ...promotion, text: scott[1], textKind: null });
const different = { ...promotion, text: 'A different statement about sanctuary cities.' };
assert.equal(liveCore.preserveVerbatimPromotions('tim_scott', { sanctuary_cities: different }, liveFixes).sanctuary_cities, different);
await liveCore.syncPolitician('tim_scott', [], { db: { rowsFor: async () => [], upsert: async () => {}, withdraw: async () => {} }, log: () => {} });

const { scanned, flagged } = scanCurated();
assert.ok(scanned > 8000);
console.log(`test-stance-verbatim-quotes: ok (${scanned} curated cards scanned, ${flagged.length} still not verbatim)`);
