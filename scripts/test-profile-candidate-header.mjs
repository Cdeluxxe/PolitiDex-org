#!/usr/bin/env node
// Profile letterheads and share cards must describe candidates by their recorded race.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const roster = {};
roster.window = roster;
vm.runInNewContext(read('cmp-data.js'), roster);

const profile = read('profiles-full.js');
const a = profile.indexOf('const _pdxProfileGoldBand = ');
const b = profile.indexOf('const _pdxGoldBandHtml = ', a);
assert(a >= 0 && b > a);
const liveBand = vm.runInNewContext(profile.slice(a, b) + '\n_pdxProfileGoldBand;');

const share = read('share-record-image.js');
const c = share.indexOf('  function profileGoldBandOf(');
const end = share.indexOf('\n  }', c);
assert(c >= 0 && end > c);
const clean = x => String(x || '').replace(/\s+/g, ' ').trim();
const shareBand = vm.runInNewContext(share.slice(c, end + 4) + '\nprofileGoldBandOf;', { window: {}, clean, str: x => x == null ? '' : String(x) });

const cases = [
  [roster.CMP_DATA.stephen_miller_ut, 'UTAH · OUT OF RACE', 'UTAH HOUSE OF REPRESENTATIVES — 2026 CANDIDATE (HOUSE DISTRICT 41)'],
  [{ office: 'U.S. House Candidate (UT-02)', state: 'Utah', candidate: true }, 'UTAH', 'U.S. HOUSE CANDIDATE (UT-02)'],
  [{ office: 'U.S. Senate — 2026 Democratic Nominee', state: 'Utah' }, 'UTAH', 'U.S. SENATE — 2026 DEMOCRATIC NOMINEE'],
  [{ office: 'Former U.S. Senate Candidate', state: 'Iowa' }, 'IOWA', 'FORMER U.S. SENATE CANDIDATE'],
  [{ office: 'U.S. House', state: 'Utah', candidate: true }, 'UTAH', 'U.S. HOUSE — CANDIDATE'],
  [{ office: 'Utah House of Representatives', state: 'Utah' }, 'UTAH LEGISLATURE', 'STATE HOUSE'],
  [{ office: 'U.S. Representative', state: 'Utah', candidacyStatus: 'active' }, '120TH CONGRESS', 'U.S. HOUSE OF REPRESENTATIVES'],
  [{ office: 'U.S. Senator', state: 'Utah' }, '120TH CONGRESS', 'U.S. SENATE'],
  [{ office: 'Speaker of the U.S. House', state: 'Louisiana' }, '120TH CONGRESS', 'U.S. HOUSE OF REPRESENTATIVES'],
  [{ office: 'State Representative', state: 'Utah' }, 'UTAH LEGISLATURE', 'STATE HOUSE'],
  [{ office: 'Governor', state: 'Utah' }, 'STATE OF UTAH', 'GOVERNOR'],
];
for (const [p, left, right] of cases) {
  for (const fn of [liveBand, shareBand]) assert.deepEqual(clone(fn(p)), { left, right });
}
let candidates = 0;
for (const [id, p] of Object.entries(roster.CMP_DATA)) {
  if (!/\b(candidate|nominee)\b/i.test(String(p.office || ''))) continue;
  candidates++;
  const x = clone(liveBand(p));
  assert.deepEqual(clone(shareBand(p)), x, id);
  assert(!/TH CONGRESS$/.test(x.left), id + ': candidate labeled as Congress');
  assert.equal(x.right, String(p.office).replace(/\s+/g, ' ').trim().replace(/^[^A-Za-z0-9]+/, '').toUpperCase(), id);
}

// Exercise the share-card entry point as well: it must forward candidacy fields.
const win = {
  location: { origin: 'https://politidex.fyi', pathname: '/p/test', href: 'https://politidex.fyi/p/test' },
  PROFILES: {
    utah: roster.CMP_DATA.stephen_miller_ut,
    flagged: { name: 'Flagged Candidate', office: 'U.S. House', state: 'Utah', candidate: true, candidacyStatus: 'active' }
  }
};
win.window = win;
const ctx = vm.createContext(win);
vm.runInContext(share, ctx);
for (const id of Object.keys(win.PROFILES)) {
  const expected = clone(liveBand(win.PROFILES[id]));
  delete win._pdxProfileGoldBand;
  let card;
    card = win.PDXShareRecordImage.fromProfile({}, id);
  assert.deepEqual(clone(card.goldBand), expected, id + ' share card');
  win._pdxProfileGoldBand = liveBand;
  assert.deepEqual(clone(win.PDXShareRecordImage.fromProfile({}, id).goldBand), expected, id + ' share card with profile loaded');
}

console.log('candidate header checks passed for ' + candidates + ' roster candidates');
