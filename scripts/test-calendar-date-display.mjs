
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const self = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(self), '..');
const zones = ['America/Denver', 'America/Los_Angeles', 'Pacific/Honolulu', 'UTC', 'Asia/Tokyo'];

if (!process.env.PDX_DATE_TEST_CHILD) {
  for (const zone of zones) {
    const r = spawnSync(process.execPath, [self], {
      env: { ...process.env, TZ: zone, PDX_DATE_TEST_CHILD: '1' },
      encoding: 'utf8',
    });
    process.stdout.write(r.stdout || '');
    process.stderr.write(r.stderr || '');
    if (r.status !== 0) process.exit(r.status || 1);
  }
  process.exit(0);
}

function extract(file, name) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  const start = src.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, file + ': ' + name);
  // All tested functions are standalone declarations ending at their own indentation.
  const lineStart = src.lastIndexOf('\n', start) + 1;
  const indent = src.slice(lineStart, start);
  const endToken = '\n' + indent + '}';
  const end = src.indexOf(endToken, start);
  assert.notEqual(end, -1, file + ': end of ' + name);
  return src.slice(start, end + endToken.length);
}

function load(file, name) {
  const code = extract(file, name);
  const context = {
    Date, Intl,
    MONTHS: ['January','February','March','April','May','June','July','August','September','October','November','December'],
    str: v => v == null ? '' : String(v),
  };
  vm.createContext(context);
  vm.runInContext(code + '\nthis.result = ' + name + ';', context, { filename: file });
  return context.result;
}

const formatters = [
  ['voting-record.js','fmtDate'],
  ['bill-detail.js','fmtDate'],
  ['bill-detail.js','shortDate'],
  ['issue-page.js','fmtDate'],
  ['impact-ledger.js','fmtDate'],
  ['profiles-full.js','_vrhiDate'],
  ['record-card.js','dateText'],
  ['self-defection.js','dateText'],
  ['district-composer.js','when'],
  ['sunlight-voice.js','dateLine'],
  ['share-record-image.js','dayText'],
  ['bill-voting-record.js','fmtDate'],
];

let checks = 0;
function same(actual, expected, message) {
  assert.equal(actual, expected, message + ' [' + process.env.TZ + ']');
  checks++;
}

for (const [file, name] of formatters) {
  const fn = load(file, name);
  const label = file + ' ' + name;
  for (const day of ['2026-12-28', '2026-04-24', '2026-03-01', '2026-01-01', '2024-02-29']) {
    const forms = [day, day + 'T00:00:00Z', day + 'T00:00:00.000Z'];
    const reference = new Date(day + 'T12:00:00');
    let wanted;
    if (file === 'bill-detail.js' && name === 'shortDate') {
      wanted = reference.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } else if (file === 'impact-ledger.js') {
      wanted = reference.toLocaleDateString(undefined, { year: 'numeric', month: 'short' });
    } else if (file === 'share-record-image.js') {
      wanted = ['January','February','March','April','May','June','July','August','September','October','November','December'][reference.getMonth()] + ' ' + reference.getDate() + ', ' + reference.getFullYear();
    } else if (file === 'bill-detail.js' || file === 'issue-page.js' || file === 'district-composer.js') {
      wanted = reference.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } else {
      wanted = reference.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    }
    for (const value of forms) same(fn(value), wanted, label + ' ' + value);
  }
  same(fn(''), '', label + ' empty');
}

const card = load('voting-record.js', 'fmtDate');
same(card('2026-12-28T00:00:00.000Z'), 'Dec 28, 2026', 'Google Milford');
same(card('2026-04-24T00:00:00.000Z'), 'Apr 24, 2026', 'Stratos');

// Timestamps with an actual time remain local outside federal roll calls.
const utah = '2026-03-27T06:00:00.000Z';
same(card(utah, { kind: 'position', chamber: 'utah house' }),
  new Date(utah).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
  'Utah timestamp');
same(card('2026-07-30T00:00:00.000Z', { kind: 'vote', chamber: 'senate' }), 'Jul 30, 2026', 'Date-only federal vote');

for (const [file, name] of [
  ['community-exchange.js','ago'],
  ['community-forum.js','ago'],
  ['mandate-lane.js','timeAgo'],
  ['stance-library.js','ago'],
]) {
  const fn = load(file, name);
  const wanted = new Date(2024, 0, 1, 12).toLocaleDateString();
  same(fn('2024-01-01'), wanted, file + ' bare date');
  same(fn('2024-01-01T00:00:00.000Z'), wanted, file + ' UTC calendar date');
  const instant = '2024-01-01T03:30:00.000Z';
  same(fn(instant), new Date(instant).toLocaleDateString(), file + ' actual timestamp');
}

const ballot = load('ballot-actions.js', 'fmtDate');
for (const raw of ['2026-11-03', '2026-11-03T00:00:00.000Z']) {
  same(ballot(new Date(raw).getTime(), raw), new Date(2026, 10, 3, 12).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }), 'ballot ' + raw);
}

console.log('Calendar date display: ' + checks + ' checks passed in ' + process.env.TZ);
