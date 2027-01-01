#!/usr/bin/env node
// lint-stance-verbatim-quotes.mjs
// Flags stance cards whose quote slot (text) is an editorial summary or
// third-person narration instead of the politician's own verbatim words.
//
//   node scripts/lint-stance-verbatim-quotes.mjs            # report only
//   node scripts/lint-stance-verbatim-quotes.mjs --strict   # exit 1 on curated summary quotes
//   node scripts/lint-stance-verbatim-quotes.mjs --json out.json
//
// A curated card passes when its text is a quotation: it opens with a quote
// mark and closes with one, so the slot holds the words themselves rather
// than a sentence about the politician that may embed a fragment.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [
  'politician-stances-core.js',
  'politician-stances-ext.js',
  'state-senate-stances.js',
  ...Array.from({ length: 15 }, (_, i) => `state-senate-stances-w${i + 2}.js`),
];

export function isVerbatimQuoteSlot(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return false;
  const opens = /^[“"]/.test(t);
  const closes = /[”"]$/.test(t);
  return opens && closes;
}

const SUMMARY_HINT = /\b(favors|has probed|supporters call|critics call|longtime|a senior member|backs|championed|pledges|argues|says)\b/i;

export function scanCurated(root = ROOT) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
  const data = ctx.window.ISSUE_STANCE_DATA || {};
  const flagged = [];
  let scanned = 0;
  for (const pid of Object.keys(data)) {
    for (const card of data[pid] || []) {
      scanned++;
      if (!isVerbatimQuoteSlot(card.text)) {
        flagged.push({
          pid,
          issueKey: card.issueKey,
          stance: card.issueStance || card.pos,
          text: card.text,
          summaryHint: SUMMARY_HINT.test(card.text || ''),
          source: card.source && (card.source.url || card.source.link) || null,
        });
      }
    }
  }
  return { scanned, flagged };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { scanned, flagged } = scanCurated();
  const jsonAt = process.argv.indexOf('--json');
  if (jsonAt > 0 && process.argv[jsonAt + 1]) {
    fs.writeFileSync(process.argv[jsonAt + 1], JSON.stringify({ scanned, flagged: flagged.length, cards: flagged }, null, 2));
  }
  console.log(`stance quote lint: scanned ${scanned} curated cards, ${flagged.length} quote slots are not verbatim quotations`);
  for (const f of flagged.slice(0, 15)) console.log(`  ${f.pid} ${f.issueKey}: ${String(f.text).slice(0, 110)}`);
  if (process.argv.includes('--strict') && flagged.length) process.exit(1);
}
