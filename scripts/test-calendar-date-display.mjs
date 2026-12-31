
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const self = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(self), '..');
const zones = ['America/New_York', 'America/Denver', 'America/Los_Angeles', 'Pacific/Honolulu', 'UTC', 'Asia/Tokyo'];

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

const helperContext = { Date, Intl };
vm.createContext(helperContext);
vm.runInContext(fs.readFileSync(path.join(root, 'official-date.js'), 'utf8'), helperContext, { filename: 'official-date.js' });
const helper = helperContext.PDXOfficialDate;
helperContext.window = helperContext;

function load(file, name) {
  let code = extract(file, name);
  if (file === 'bill-detail.js') code = extract(file, 'dateContext') + '\n' + code;
  const context = {
    Date, Intl,
    window: { PDXOfficialDate: helper },
    SV_MONTHS: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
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

const senate332 = {
  kind: 'vote', chamber: 'senate', rollNumber: 332,
  date: '2026-12-20T06:17:00.000Z',
  source: { url: 'https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00332.xml', label: 'U.S. Senate' },
};
same(card(senate332.date, senate332), 'Dec 20, 2026', 'Senate roll call 332');
same(load('share-record-image.js', 'dayText')(senate332.date, senate332), 'December 20, 2026', 'Senate roll call 332 share card');
same(card('2026-07-30T00:00:00.000Z', { kind: 'vote', chamber: 'senate' }), 'Jul 30, 2026', 'Date-only federal vote');
same(card('2026-03-27T06:00:00.000Z', { kind: 'position', chamber: 'utah house' }), 'Mar 27, 2026', 'Utah local midnight');
same(helper.format(senate332.date, { ...senate332, state: 'UT' }, { month:'short', day:'numeric', year:'numeric' }, 'en-US'),
  'Dec 20, 2026', 'Congressional source stays Eastern for a senator from another state');

const cases = [
  { label:'Senate', record:{chamber:'senate'}, zone:'America/New_York', value:'2026-12-20T06:17:00.000Z', day:'2026-12-20', before:'2026-12-20T04:59:00Z', beforeDay:'2026-12-19' },
  { label:'House summer', record:{chamber:'house'}, zone:'America/New_York', value:'2026-07-31T03:30:00Z', day:'2026-07-30', before:'2026-07-31T04:30:00Z', beforeDay:'2026-07-31' },
  { label:'Utah', record:{chamber:'utah house'}, zone:'America/Denver', value:'2026-12-20T06:17:00Z', day:'2026-12-19', before:'2026-12-20T07:01:00Z', beforeDay:'2026-12-20' },
  { label:'Utah governor', record:{chamber:'executive',source:{url:'https://governor.utah.gov/news/'}}, zone:'America/Denver', value:'2026-07-01T05:30:00Z', day:'2026-06-30', before:'2026-07-01T06:30:00Z', beforeDay:'2026-07-01' },
  { label:'California', record:{state:'CA',chamber:'senate',chamberLabel:'California Senate'}, zone:'America/Los_Angeles', value:'2026-12-20T07:59:00Z', day:'2026-12-19', before:'2026-12-20T08:01:00Z', beforeDay:'2026-12-20' },
  { label:'California source', record:{chamber:'senate',sourceUrl:'https://leginfo.legislature.ca.gov/faces/billVotesClient.xhtml'}, zone:'America/Los_Angeles', value:'2026-07-01T06:59:00Z', day:'2026-06-30', before:'2026-07-01T07:01:00Z', beforeDay:'2026-07-01' },
  { label:'Hawaii', record:{chamber:'hawaii senate'}, zone:'Pacific/Honolulu', value:'2026-12-20T09:59:00Z', day:'2026-12-19', before:'2026-12-20T10:01:00Z', beforeDay:'2026-12-20' },
  { label:'Hawaii governor', record:{chamber:'executive',sourceUrl:'https://governor.hawaii.gov/'}, zone:'Pacific/Honolulu', value:'2026-07-01T09:30:00Z', day:'2026-06-30', before:'2026-07-01T10:30:00Z', beforeDay:'2026-07-01' },
  { label:'Texas', record:{chamber:'texas house'}, zone:'America/Chicago', value:'2026-12-20T05:30:00Z', day:'2026-12-19', before:'2026-12-20T06:30:00Z', beforeDay:'2026-12-20' },
  { label:'Arizona', record:{state:'AZ',chamber:'house'}, zone:'America/Phoenix', value:'2026-07-01T06:30:00Z', day:'2026-06-30', before:'2026-07-01T07:30:00Z', beforeDay:'2026-07-01' },
  { label:'President', record:{chamber:'executive',sourceUrl:'https://www.whitehouse.gov/'}, zone:'America/New_York', value:'2026-12-24T04:30:00Z', day:'2026-12-23', before:'2026-12-24T05:30:00Z', beforeDay:'2026-12-24' },
];
const officialFormatters = [
  ['voting-record.js','fmtDate'], ['voting-record.js','svDate'],
  ['bill-detail.js','fmtDate'], ['bill-detail.js','shortDate'],
  ['bill-voting-record.js','fmtDate'], ['issue-page.js','fmtDate'],
  ['profiles-full.js','_vrhiDate'], ['record-card.js','dateText'],
  ['self-defection.js','dateText'], ['share-record-image.js','dayText'],
  ['consistency.js','_dosDay'], ['exec-record-ui.js','niceDate'], ['index.html','fmtRecordDate'],
];
const shortMonths=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const longMonths=['January','February','March','April','May','June','July','August','September','October','November','December'];
for (const [file, name] of officialFormatters) {
  const fn = load(file, name);
  for (const c of cases) {
    same(helper.zone(c.record), c.zone, c.label + ' time zone');
    for (const [value, day] of [[c.value, c.day], [c.before, c.beforeDay]]) {
      const [y, m, d] = day.split('-').map(Number);
      const date = new Date(y, m - 1, d, 12);
      let want = shortMonths[m - 1] + ' ' + d + ', ' + y;
      if (file === 'consistency.js') want = day;
      else if (file === 'share-record-image.js' || file === 'exec-record-ui.js') want = longMonths[m - 1] + ' ' + d + ', ' + y;
      else if (file === 'bill-detail.js' && name === 'shortDate') want = date.toLocaleDateString(undefined, { month:'short', day:'numeric' });
      else if (['bill-detail.js','issue-page.js','index.html'].includes(file)) want = date.toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' });
      same(fn(value, c.record), want, file + ' ' + name + ' ' + c.label + ' ' + value);
    }
    same(helper.day('2026-12-28', c.record), '2026-12-28', c.label + ' date-only');
    same(helper.day('2026-12-28T00:00:00.000Z', c.record), '2026-12-28', c.label + ' UTC calendar date');
  }
}

// Every page must load the shared helper before any script that uses it.
const { execFileSync } = await import('node:child_process');
const tracked = execFileSync('git', ['ls-files', '*.html', '*.js'], { cwd: root, encoding: 'utf8', maxBuffer: 100e6 }).trim().split('\n');
const consumers = new Set(tracked.filter(f => f.endsWith('.js') && !f.includes('/') && f !== 'official-date.js' && f !== 'sw.js')
  .filter(f => fs.readFileSync(path.join(root, f), 'utf8').includes('window.PDXOfficialDate')));
const loadingProblems = [];
for (const f of tracked.filter(f => f.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const tags = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)]
    .map(m => ({ src: m[1].split('/').pop().split('?')[0], tag: m[0], index: m.index }));
  const uses = tags.filter(t => consumers.has(t.src));
  if (!uses.length) continue;
  const h = tags.find(t => t.src === 'official-date.js');
  if (!h) { loadingProblems.push(f + ': missing official-date.js'); continue; }
  for (const u of uses) {
    if (h.index > u.index || (/\bdefer\b/i.test(h.tag) && !/\bdefer\b/i.test(u.tag)))
      loadingProblems.push(f + ': official-date.js must precede ' + u.src);
  }
}
assert.deepEqual(loadingProblems, [], 'shared date helper loading');
checks++;

const ballot = load('ballot-actions.js', 'fmtDate');
for (const raw of ['2026-11-03', '2026-11-03T00:00:00.000Z']) {
  same(ballot(new Date(raw).getTime(), raw), new Date(2026, 10, 3, 12).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }), 'ballot ' + raw);
}

console.log('Calendar date display: ' + checks + ' checks passed in ' + process.env.TZ);
