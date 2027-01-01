#!/usr/bin/env node
// test-admin-politician-manager-roster.mjs — the admin Politician Manager works
// on the FULL roster (the same one the System Summary counts), not the old
// Utah-only Firestore collection, and sits below Engine Health.
//
//   1. /api/admin/politician-roster is curator-only and serves the same roster
//      (and the same total) buildSystemSummary counts.
//   2. The browser controller lists and counts that roster, layers Firestore
//      docs over it as curator edits, and search / filters / duplicates /
//      quality / delete operate on it.
//   3. Page order: System Summary → Engine Health → Politician Manager.
//
//   node scripts/test-admin-politician-manager-roster.mjs   (no network, no database)
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const R = await imp('netlify/lib/politician-roster.mjs');
const S = await imp('netlify/lib/system-summary.mjs');
const api = await imp('netlify/functions/politician-roster-admin.mts');
const auth = await imp('netlify/lib/admin-auth.mjs');
const { ROSTER } = await imp('netlify/lib/raw-ingest-core.mjs');
const shareIndex = JSON.parse(readFileSync(path.join(root, 'db/share-index.json'), 'utf8'));

let failures = 0, passed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log('  ✓', name); }
  catch (e) { failures++; console.error('  ✗', name, '\n    ', e.stack || e.message); }
};

// ── auth fixture (same shape the system-summary suite uses) ──
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const KID = 'k1';
const authOpts = { getCerts: async () => ({ [KID]: publicKey.export({ type: 'spki', format: 'pem' }) }) };
const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (claims = {}) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${enc({ alg: 'RS256', kid: KID, typ: 'JWT' })}.${enc({ aud: auth.FIREBASE_PROJECT_ID, iss: `https://securetoken.google.com/${auth.FIREBASE_PROJECT_ID}`, sub: 'uid1', exp: now + 600, email: auth.ADMIN_EMAILS[0], ...claims })}`;
  return `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), privateKey).toString('base64url')}`;
};
const call = (tok, deps = {}) => api.handle(new Request('https://politidex.fyi/api/admin/politician-roster', { headers: tok ? { authorization: `Bearer ${tok}` } : {} }), { auth: authOpts, ...deps });

// ═════════════════════ 1 · the roster route ═════════════════════
await t('the builder joins roster rows with the site index and dedupes ids', () => {
  const b = R.buildPoliticianRoster(
    [{ politician_id: 'b_x', tier: 3 }, { politician_id: 'a_y', name: 'Ann Y', tier: 1, has_board: true }, { politician_id: 'b_x', tier: 2 }, { name: 'no id' }],
    { b_x: { n: 'Bea X', o: 'State Senator', s: 'Ohio', p: 'R' } },
  );
  assert.equal(b.total, 2);
  assert.deepEqual(b.politicians.map((p) => p.id), ['a_y', 'b_x']);
  assert.deepEqual(b.politicians[1], { id: 'b_x', name: 'Bea X', office: 'State Senator', state: 'Ohio', party: 'Republican', tier_rank: 3 });
  assert.equal(R.partyName('D'), 'Democrat');
  assert.equal(R.partyName('Green Party'), 'Green Party');
});

await t('the route is curator-only', async () => {
  assert.equal((await call(null)).status, 401);
  assert.equal((await call(token({ email: 'someone@example.com' }))).status, 403);
});

let realBody = null;
await t('the route serves the full roster, with the same total as the System Summary', async () => {
  const res = await call(token());
  assert.equal(res.status, 200);
  realBody = await res.json();
  const summaryTotal = S.buildSystemSummary({ roster: ROSTER }).roster.total;
  assert.equal(realBody.total, summaryTotal, 'manager and summary disagree on the roster total');
  assert.equal(realBody.politicians.length, realBody.total);
  assert.ok(realBody.total > 7000, `roster total ${realBody.total} is not the full roster`);
  assert.notEqual(realBody.total, 362);
  // Identity comes from the site index where it has one.
  const someone = realBody.politicians.find((p) => shareIndex.people[p.id]?.o);
  assert.ok(someone && someone.office === shareIndex.people[someone.id].o);
  assert.equal(api.config.path, '/api/admin/politician-roster');
});

// ═════════════════════ 2 · the browser controller ═════════════════════
function fakeEl(id) {
  const classes = new Set(id === 'pm-editor' || id === 'pm-coverage-panel' || id === 'pm-quality-panel' ? ['hidden'] : []);
  return {
    id, innerHTML: '', textContent: '', value: /^pm-filter-/.test(id) ? (id === 'pm-filter-sort' ? 'name' : 'all') : '', title: '', style: {}, tagName: 'DIV', children: [], options: [],
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c), toggle: (c, on) => { const v = on === undefined ? !classes.has(c) : on; v ? classes.add(c) : classes.delete(c); return v; },
    },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {},
    querySelector() { return null; }, querySelectorAll() { return []; }, scrollIntoView() {}, focus() {}, closest() { return null; },
  };
}
function mount({ rosterBody, firestore = {}, rosterStatus = 200 }) {
  const els = {};
  const writes = [];
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, Promise, JSON, Object, Array, Number, String, Math, Date, isFinite, RegExp, Error,
    navigator: {},
    PROFILES: firestore,
    auth: { currentUser: { getIdToken: async () => 'tok' } },
    fetch: async (url, init) => {
      assert.equal(url, '/api/admin/politician-roster');
      assert.equal(init?.headers?.authorization, 'Bearer tok');
      if (rosterStatus !== 200) return { ok: false, status: rosterStatus, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(rosterBody)) };
    },
    db: {
      collection: () => ({ doc: (id) => ({
        set: async (doc) => { writes.push({ op: 'set', id, doc }); },
        delete: async () => { writes.push({ op: 'delete', id }); },
      }) }),
    },
    document: {
      readyState: 'complete',
      getElementById: (id) => (els[id] ||= fakeEl(id)),
      querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
      createElement: () => fakeEl('x'), body: fakeEl('body'),
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(path.join(root, 'admin-politician-manager.js'), 'utf8'), sandbox);
  return { els, writes, w: sandbox };
}
const settle = () => new Promise((r) => setTimeout(r, 15));
const rosterFixture = {
  total: 4,
  politicians: [
    { id: 'ann_lee', name: 'Ann Lee', office: 'U.S. Representative', state: 'Ohio', party: 'Democrat', tier_rank: 3 },
    { id: 'bob_ray', name: 'Bob Ray', office: 'Governor', state: 'Texas', party: 'Republican', tier_rank: 1, has_board: true },
    { id: 'robert_ray', name: 'Robert Ray', office: 'Governor', state: 'Texas', party: 'Republican' },
    { id: 'cy_utah', name: 'Cy Ute', office: 'State Senator', state: 'Utah', party: 'Republican' },
  ],
};

await t('the list and counts come from the full roster, not the Firestore collection', async () => {
  // Firestore holds one edited roster politician and one curator-only record.
  const fs = {
    cy_utah: { name: 'Cy Ute', office: 'State Senator', state: 'Utah', party: 'Republican', bio: 'Edited bio' },
    zed_new: { name: 'Zed New', office: 'Mayor', state: 'Utah', party: 'Independent' },
  };
  const { els, w } = mount({ rosterBody: rosterFixture, firestore: fs });
  await settle();
  w.pmRenderList();
  assert.equal(els['pm-count-total'].textContent, '5', 'total is not roster (4) + curator-added (1)');
  assert.match(els['pm-count-source'].textContent, /full roster \+ 1 curator-added/);
  assert.equal(els['pm-count-shown'].textContent, '5');
  for (const n of ['Ann Lee', 'Bob Ray', 'Robert Ray', 'Cy Ute', 'Zed New']) assert.ok(els['pm-list'].innerHTML.includes(n), `${n} missing from the list`);
  // The Firestore edit wins over the roster row (Cy has a bio → Full).
  assert.equal(els['pm-count-full'].textContent, 1);
  assert.equal(els['pm-count-stub'].textContent, 4);
  // Rotation metadata never enters a record.
  assert.ok(!els['pm-list'].innerHTML.includes('tier_rank'));
  // Duplicates run across the roster: Bob/Robert Ray, same office + state.
  assert.equal(els['pm-count-dupe'].textContent, 2);
});

await t('search and filters operate on the roster', async () => {
  const { els, w } = mount({ rosterBody: rosterFixture });
  await settle();
  els['pm-search'].value = 'ann';
  w.pmRenderList();
  assert.equal(els['pm-count-shown'].textContent, '1');
  assert.ok(els['pm-list'].innerHTML.includes('Ann Lee') && !els['pm-list'].innerHTML.includes('Bob Ray'));
  els['pm-search'].value = '';
  els['pm-filter-party'].value = 'rep';
  w.pmRenderList();
  assert.equal(els['pm-count-shown'].textContent, '3');
  assert.equal(els['pm-count-total'].textContent, '4');
});

await t('editing a roster politician saves to Firestore and keeps the global mirror in step', async () => {
  const fs = {};
  const { els, writes, w } = mount({ rosterBody: rosterFixture, firestore: fs });
  await settle();
  w.pmSetStatus('ann_lee', 'full');
  await settle();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].id, 'ann_lee');
  assert.equal(writes[0].doc.name, 'Ann Lee');
  assert.equal(writes[0].doc.profileStatus, 'full');
  assert.ok(!('tier_rank' in writes[0].doc) && !('has_board' in writes[0].doc), 'roster metadata was written to Firestore');
  assert.equal(fs.ann_lee.profileStatus, 'full', 'global Firestore mirror not updated');
  assert.equal(els['pm-count-full'].textContent, 1);
  assert.equal(els['pm-count-total'].textContent, '4', 'an edit changed the roster total');
  // Deleting the Firestore doc leaves the politician on the roster.
  w.pmDeleteConfirmed('ann_lee');
  await settle();
  assert.equal(writes[1].op, 'delete');
  assert.ok(!('ann_lee' in fs));
  assert.equal(els['pm-count-total'].textContent, '4');
  assert.equal(els['pm-count-full'].textContent, 0);
  assert.ok(els['pm-list'].innerHTML.includes('Ann Lee'));
});

await t('the quality check assesses roster records', async () => {
  const { w } = mount({ rosterBody: rosterFixture });
  await settle();
  const a = w.pmQualityAssess({ name: 'Bob Ray', office: 'Governor', state: 'Texas' });
  assert.ok(a && typeof a.score === 'number' && Array.isArray(a.flags));
});

await t('a failed roster load says so instead of showing a partial total as the real one', async () => {
  const { els, w } = mount({ rosterBody: rosterFixture, rosterStatus: 500, firestore: { only: { name: 'Only One' } } });
  await settle();
  w.pmRenderList();
  assert.match(els['pm-count-source'].textContent, /roster unavailable/);
  assert.equal(els['pm-count-total'].title, 'Roster not loaded yet');
});

await t('the real roster loads and paints a capped list with the full count', async () => {
  const { els, w } = mount({ rosterBody: realBody });
  await settle();
  const t0 = Date.now();
  w.pmRenderList();
  const ms = Date.now() - t0;
  assert.equal(els['pm-count-total'].textContent, realBody.total.toLocaleString('en-US'));
  assert.equal(els['pm-count-shown'].textContent, realBody.total.toLocaleString('en-US'));
  assert.ok(els['pm-list'].innerHTML.includes('id="pm-list-more"'), 'no cap note on an 8,000-row list');
  assert.ok((els['pm-list'].innerHTML.match(/window\.pmSelect\(/g) || []).length <= 500);
  console.log(`    (full-roster render: ${ms} ms)`);
});

// ═════════════════════ 3 · page order ═════════════════════
await t('page order is Review Queue → Alerts → System Summary → Engine Health → Generator Suggestions → Compass Demand Gaps → Politician Manager', () => {
  const html = readFileSync(path.join(root, 'admin.html'), 'utf8');
  const tpl = html.indexOf('<template id="pdx-admin-tools">'), end = html.indexOf('</template>', tpl);
  const sum = html.indexOf('id="sys-summary"');
  const vr = html.indexOf('<section id="vr-health"');
  const sg = html.indexOf('<section id="suggestions"');
  const pm = html.indexOf('<section id="politician-manager"');
  assert.ok(tpl > 0 && sum > tpl && sum < vr && vr < sg && sg < pm && pm < end, 'sections are out of order');
  // The page stops at the manager: the bulk import section is gone, and no
  // other section follows the manager inside the template.
  assert.equal(html.indexOf('<section id="database-expansion"'), -1, 'the bulk import section is still on the page');
  const sections = [...html.slice(tpl, end).matchAll(/<section id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(sections, ['pipeline-two', 'admin-alerts', 'system-summary-section', 'vr-health', 'suggestions', 'compass-gaps', 'politician-manager']);
  // Nothing else stands between the summary and Engine Health.
  const between = html.slice(sum, vr);
  assert.ok(!/<section id="/.test(between.slice(between.indexOf('</section>'))), 'a section sits between System Summary and Engine Health');
  // The new section is gated like the others.
  assert.ok(html.includes('html:not(.pdx-admin) #system-summary-section'));
  assert.ok(/var sectionIds = \[[^\]]*'system-summary-section'/.test(html) && /var ids = \[[^\]]*'system-summary-section'/.test(html));
  const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(!sw.includes('politician-roster'));
});

console.log(`\n${failures ? '✗' : '✓'} admin politician manager roster: ${passed} passed, ${failures} failed`);
if (failures) process.exit(1);
