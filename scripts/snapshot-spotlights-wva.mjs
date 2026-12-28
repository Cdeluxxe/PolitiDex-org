#!/usr/bin/env node
// scripts/snapshot-spotlights-wva.mjs — refreshes db/spotlights-word-vs-action-snapshot.json.
//
// Runs the SAME Word vs Action engine the profile pages run (PDXWordAction.figure,
// the all-time read behind the profile letterhead ring) in a Node sandbox, after
// feeding it the same two live inputs a profile loads:
//   • promoted pipeline stance cards from GET https://politidex.fyi/api/stated-positions
//     (PDXPipelineStances.ingest)
//   • the member's official record from GET https://politidex.fyi/api/voting-record/member/<pid>
//     (PDXVotingRecord.noteMember)
// and records, per featured Politician Spotlight, the published percentage, the
// tested / eligible issue counts behind it, and the date of the latest official
// record item (for the Most Recent sort). Nothing is estimated: a read the engine
// does not publish is stored with pct null.
//
//   node scripts/snapshot-spotlights-wva.mjs && node scripts/gen-spotlights-live.mjs
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { makeSandbox } from './gen-hero-showcase.mjs';

const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '..');
const ENGINE_FILES = [
  'cmp-data.js', 'issue-map.js', 'formal-index.js', 'politician-stances-core.js', 'politician-stances-ext.js',
  'state-senate-stances.js', 'stance-helpers.js', 'alignment-tool.js',
  'acct-spotlight-data.js', 'say-vs-do.js', 'exec-action-data.js', 'exec-record.js',
  'exec-record-ui.js', 'consistency.js', 'voting-record.js', 'word-action.js',
  'publication-floor.js',
];

const live = JSON.parse(fs.readFileSync(path.join(ROOT, 'spotlights-live-data.js'), 'utf8').replace(/^[\s\S]*?window\.PDX_SPOTLIGHTS_LIVE = /, '').replace(/;\s*\}\)\(\);\s*$/, ''));
const pids = live.politicians.map((p) => p.pid);

const win = makeSandbox();
const ctx = vm.createContext(win);
for (const f of ENGINE_FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
win.PROFILES = win.CMP_DATA;

const spRes = await fetch('https://politidex.fyi/api/stated-positions', { headers: { accept: 'application/json' } });
if (!spRes.ok) throw new Error('stated-positions ' + spRes.status);
win.PDXPipelineStances.ingest(await spRes.json());

const politicians = {};
for (const pid of pids) {
  const res = await fetch('https://politidex.fyi/api/voting-record/member/' + encodeURIComponent(pid) + '?pageSize=1000', { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error('voting-record ' + pid + ' ' + res.status);
  const vr = await res.json();
  win.PDXVotingRecord.noteMember(pid, vr.items || []);
  const fig = win.PDXWordAction.figure(pid, win.CMP_DATA[pid]);
  const dates = (vr.items || []).map((i) => String(i.date || '').slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const published = fig.shows && typeof fig.pct === 'number';
  politicians[pid] = {
    pct: published ? fig.pct : null,
    tested: fig.tested,
    eligible: fig.eligible,
    publishable: published,
    latestRecordDate: dates.length ? dates[dates.length - 1] : '',
    recordItems: (vr.items || []).length,
    mappingVersion: vr.mappingVersion || '',
  };
  console.log(pid, JSON.stringify(politicians[pid]));
}

const out = {
  _comment: 'Word vs Action snapshot for the /spotlights Politician Spotlight cards and sorts. Each figure is PDXWordAction.figure(pid) — the same all-time read the profile letterhead prints — computed by scripts/snapshot-spotlights-wva.mjs with the live pipeline stance cards (/api/stated-positions) and the live official record (/api/voting-record/member/<pid>) loaded. pct is null when the engine does not publish a percentage. latestRecordDate is the date of the newest official record item. Read by scripts/gen-spotlights-live.mjs.',
  sources: {
    statedPositions: 'https://politidex.fyi/api/stated-positions',
    votingRecord: 'https://politidex.fyi/api/voting-record/member/<pid>',
    engine: 'word-action.js PDXWordAction.figure',
  },
  fetchedAt: (() => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); })(),
  politicians,
};
fs.writeFileSync(path.join(ROOT, 'db/spotlights-word-vs-action-snapshot.json'), JSON.stringify(out, null, 1) + '\n');
console.log('wrote db/spotlights-word-vs-action-snapshot.json');
