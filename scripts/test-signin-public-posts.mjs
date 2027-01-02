#!/usr/bin/env node
// Signed Firebase ID tokens authorize public posts.
// Guests and anonymous sessions can read, but cannot write.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import crypto, { generateKeyPairSync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { drizzle as proxy } from 'drizzle-orm/pg-proxy';


const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-comments-'));
const sqlite = new DatabaseSync(':memory:');
let passed = 0;
function check(cond, msg) { assert.ok(cond, msg); passed++; }

const db = proxy(async (query, params, method) => {
  const values = [];
    let translated = query;
    // SQLite does not accept Postgres DEFAULT inside INSERT ... VALUES.
    const insert = translated.match(/^insert into "(pdx_proposals|pdx_proposal_votes)" [(](.+)[)] values [(](.+?)[)](.*)$/);
    if (insert) {
      const defaults = {
        id: 'NULL', support_count: '0', status: "'active'",
        created_at: "'2027-01-01T00:00:00Z'", linked_politician_ids: "'[]'", linked_race_ids: "'[]'",
      };
      const cols = insert[2].split(', ').map(c => c.replaceAll('"', ''));
      const vals = insert[3].split(', ').map((v, i) => v === 'default' ? (defaults[cols[i]] ?? 'NULL') : v);
      translated = 'insert into "' + insert[1] + '" (' + insert[2] + ') values (' + vals.join(', ') + ')' + insert[4];
    }
    const q = translated.replace(/::(int|jsonb)/g, '')
    .replace(/greatest\(/gi, 'max(')
    .replace(/\$(\d+)/g, (_, n) => { values.push(params[Number(n) - 1]); return '?'; });
  const bound = values.map(v => v instanceof Date ? v.toISOString() : v);
  try {
    const stmt = sqlite.prepare(q);
    if (method === 'all' || /returning/i.test(q)) {
      stmt.setReturnArrays(true);
      return { rows: stmt.all(...bound) };
    }
    stmt.run(...bound);
    return { rows: [] };
  } catch (e) {
    console.error('SQL failed:', query, e.message);
    throw e;
  }
});
globalThis.__legacyDb = db;
globalThis.__legacyLimited = false;
delete process.env.FIREBASE_SERVICE_ACCOUNT;
delete process.env.CONTEXT;

const originalFetch = globalThis.fetch;
const originalError = console.error;
try {
  for (const file of ['20270101001211_pdx_ugc_reports.sql', '20270101001212_pdx_legacy_comments.sql', '20270101001222_pdx_legacy_comments_author.sql']) {
    sqlite.exec(fs.readFileSync(path.join(ROOT, 'netlify/database/migrations', file), 'utf8')
      .replace(/SERIAL PRIMARY KEY/g, 'INTEGER PRIMARY KEY AUTOINCREMENT')
      .replace(/TIMESTAMPTZ/g, 'TEXT')
      .replace(/ADD COLUMN IF NOT EXISTS/g, 'ADD COLUMN')
      .replace(/DEFAULT NOW\(\)/g, 'DEFAULT CURRENT_TIMESTAMP'));
  }

  const stubs = {
    db: 'export const db = globalThis.__legacyDb;',
    rate: [
      "export function clientIp() { return '127.0.0.1'; } export async function limitPublicRead() { return null; }",
      'export async function checkLimits() { return { ok: !globalThis.__legacyLimited, retryAfter: 10 }; }',
      "export function tooManyRequests() { return new Response(JSON.stringify({ error: 'Too many requests' }), { status: 429 }); }",
    ].join('\n'),
  };
  async function load(name, entry) {
    const result = await build({
      entryPoints: [path.join(ROOT, entry)],
      bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent',
      plugins: [{
        name: 'stubs',
        setup(b) {
          b.onResolve({ filter: /db[\\/]index(\.js)?$/ }, () => ({ path: 'db', namespace: 'stub' }));
          b.onResolve({ filter: /rate-limit(\.(js|ts))?$/ }, () => ({ path: 'rate', namespace: 'stub' }));
          b.onResolve({ filter: /^@netlify/ }, a => a.path === '@netlify/blobs' ? { path: 'blobs', namespace: 'stub' } : undefined);
          b.onResolve({ filter: /mandate-moderation/ }, () => ({ path: 'moderation', namespace: 'stub' }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({ contents: stubs[a.path], loader: 'js' }));
        },
      }],
    });
    const f = path.join(tmp, name + '.cjs');
    fs.writeFileSync(f, result.outputFiles[0].text);
    return require(f);
  }

  stubs.blobs = 'export const getStore = () => globalThis.__signinStore;';
  stubs.moderation = 'export const notifyNewProposal = async () => ({ sent: true }); export const verifyHideToken = () => false; export const moderationPage = () => "";';

  for (const f of ['20270101001213_pdx_shared_votes.sql']) {
    sqlite.exec(fs.readFileSync(path.join(ROOT, 'netlify/database/migrations', f), 'utf8')
      .replace(/TIMESTAMPTZ/g, 'TEXT').replace(/DEFAULT NOW\(\)/g, 'DEFAULT CURRENT_TIMESTAMP'));
  }
  sqlite.exec([
    "CREATE TABLE pdx_proposals (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT NOT NULL, category TEXT, linked_politician_ids TEXT DEFAULT '[]', linked_race_ids TEXT DEFAULT '[]', submitter_name TEXT NOT NULL DEFAULT 'Anonymous', submitter_key TEXT, support_count INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);",
    "CREATE TABLE pdx_proposal_votes (id INTEGER PRIMARY KEY AUTOINCREMENT, proposal_id INTEGER NOT NULL, voter_key TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(proposal_id, voter_key));",
  ].join('\n'));

  const blobs = new Map();
  globalThis.__signinStore = {
    setJSON: async (k, v) => { blobs.set(k, v); },
    get: async k => blobs.get(k) ?? null,
    list: async () => ({ blobs: [] }),
  };
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const otherKeys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  globalThis.fetch = async url => {
    if (String(url) === 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com') {
      return Response.json({ test: keys.publicKey.export({ type: 'spki', format: 'pem' }) });
    }
    throw new Error('Unexpected external request: ' + String(url));
  };
  function token(extra = {}, key = keys.privateKey) {
    const now = Math.floor(Date.now() / 1000);
    const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    const payload = {
      aud: 'politidex-979bd', iss: 'https://securetoken.google.com/politidex-979bd',
      sub: 'verified-member', email: 'member@example.invalid', exp: now + 3600, iat: now,
      firebase: { sign_in_provider: 'password' }, ...extra,
    };
    const signed = enc({ alg: 'RS256', kid: 'test' }) + '.' + enc(payload);
    return signed + '.' + crypto.sign('RSA-SHA256', Buffer.from(signed), key).toString('base64url');
  }
  const member = token();
  const second = token({ sub: 'second-member' });
  const denied = {
    guest: null,
    anonymous: token({ sub: 'anon', email: null, firebase: { sign_in_provider: 'anonymous' } }),
    expired: token({ exp: 1 }),
    forged: token({}, otherKeys.privateKey),
    'wrong audience': token({ aud: 'another-project' }),
    invalid: 'not-a-token',
  };
  const fns = {};
  for (const n of ['legacy-comments', 'shared-votes', 'mandate-proposals', 'evidence-locker-items']) {
    fns[n] = await load(n, 'netlify/functions/' + n + '.mts');
  }
  async function request(n, route, body, t = null) {
    const headers = { 'content-type': 'application/json' };
    if (t) headers.authorization = 'Bearer ' + t;
    const res = await fns[n].default(new Request('https://deploy-preview-9999--politidex-org.netlify.app' + route, {
      method: body === undefined ? 'GET' : 'POST', headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }));
    return { status: res.status, data: await res.json().catch(() => null) };
  }
  const count = table => sqlite.prepare('select count(*) as n from ' + table).get().n;
  const spoof = { uid: 'spoofed', author_uid: 'spoofed', authorUid: 'spoofed', submitterKey: 'fb:spoofed', voterKey: 'fb:spoofed' };
  const proposal = { ...spoof, title: 'Publish every public vote', description: 'Every public vote should be published with its source.' };
  const writes = [
    ...['comment', 'chat', 'evidence'].map(kind => ['legacy-comments', '/api/legacy-comments', {
      ...spoof, kind, pid: 'person-a', name: 'Member', text: 'The published record shows this vote.',
      ...(kind === 'evidence' ? { source: 'https://example.org/record', evidenceType: 'correction' } : {}),
    }, 201]),
    ['shared-votes', '/api/shared-votes', { ...spoof, pid: 'person-a', likes: 1, dislikes: 0 }, 200],
    ['mandate-proposals', '/api/mandate-proposals', proposal, 201],
    ['evidence-locker-items', '/api/evidence-locker/items', { ...spoof, kind: 'dirkey_flag', politician_id: 'massie', key: 'ukraine_aid', note: 'Check this source.' }, 202],
  ];
  for (const [who, t] of Object.entries(denied)) {
    for (const [n, route, body] of writes) {
      const r = await request(n, route, body, t);
      check(r.status === 401 && r.data.error === 'Sign in to do that.', route + ' ' + (body.kind || '') + ' blocks ' + who + ': ' + JSON.stringify(r));
    }
  }
  for (const table of ['pdx_legacy_comments', 'pdx_shared_votes', 'pdx_proposals', 'pdx_proposal_votes']) {
    check(count(table) === 0, 'blocked writes leave ' + table + ' empty');
  }
  check(blobs.size === 0, 'blocked flags store nothing');

  const created = [];
  for (const [n, route, body, status] of writes) {
    const r = await request(n, route, body, member);
    check(r.status === status, route + ' ' + (body.kind || '') + ' accepts signed-in member: ' + JSON.stringify(r));
    created.push(r.data);
  }
  check(sqlite.prepare('select author_uid from pdx_legacy_comments').all().every(r => r.author_uid === 'verified-member'), 'every comment stores the verified uid');
  check(sqlite.prepare('select submitter_key from pdx_proposals').get().submitter_key === 'fb:verified-member', 'proposal stores the verified uid');
  check(blobs.size === 1, 'signed-in flag is stored');
  check(!JSON.stringify(created).includes('verified-member'), 'write responses do not expose account ids');

  const commentId = created[0].comment.id;
  const proposalId = created[4].proposal.id;
  const votes = [
    ['legacy-comments', '/api/legacy-comments/vote', { ...spoof, id: commentId, likes: 1, dislikes: 0 }],
    ['mandate-proposals', '/api/mandate-proposals/' + proposalId + '/support', spoof],
  ];
  for (const [who, t] of Object.entries(denied)) {
    for (const [n, route, body] of votes) {
      const r = await request(n, route, body, t);
      check(r.status === 401, route + ' blocks vote by ' + who);
    }
  }
  for (const [n, route, body] of votes) {
    const r = await request(n, route, body, member);
    check(r.status === 200, route + ' accepts signed-in vote: ' + JSON.stringify(r));
  }
  check(sqlite.prepare('select voter_key from pdx_proposal_votes').get().voter_key === 'fb:verified-member', 'proposal support stores the verified uid');

  for (const [who, t] of Object.entries({ ...denied, member })) {
    for (const [n, route] of [
      ['legacy-comments', '/api/legacy-comments?pid=person-a'],
      ['legacy-comments', '/api/legacy-comments/counts?pid=person-a'],
      ['shared-votes', '/api/shared-votes?pid=person-a'],
      ['mandate-proposals', '/api/mandate-proposals?key=fb:verified-member'],
    ]) {
      const r = await request(n, route, undefined, t);
      check(r.status === 200, route + ' remains readable for ' + who + ': ' + JSON.stringify(r));
      check(!JSON.stringify(r.data).includes('verified-member'), route + ' does not expose account ids');
    }
  }
  const mine = await request('mandate-proposals', '/api/mandate-proposals', undefined, member);
  const theirs = await request('mandate-proposals', '/api/mandate-proposals?key=fb:verified-member', undefined, second);
  check(mine.data.proposals[0].youSupported === true, 'member sees their own proposal support');
  check(theirs.data.proposals[0].youSupported === false, 'another member cannot claim support using a client key');
  const off = await request('mandate-proposals', '/api/mandate-proposals/' + proposalId + '/support', {}, member);
  check(off.status === 200 && off.data.supported === false, 'member can undo their support');
  sqlite.prepare('insert into pdx_proposal_votes(proposal_id, voter_key) values (?, ?)').run(proposalId, 'pk-old-browser');
  sqlite.prepare('update pdx_proposals set support_count = 1 where id = ?').run(proposalId);
  const legacyOff = await request('mandate-proposals', '/api/mandate-proposals/' + proposalId + '/support', { voterKey: 'pk-old-browser' }, member);
  check(legacyOff.status === 200 && legacyOff.data.supported === false, 'member can undo support given by their older browser key');

  globalThis.__legacyLimited = true;
  for (const [n, route, body] of [...writes, ...votes]) {
    const r = await request(n, route, body, member);
    check(r.status === 429, route + ' keeps its rate limit for signed-in members');
  }
  globalThis.__legacyLimited = false;



  // The actual client composer functions, with a small DOM.
  function browser({ modal = true, pathname = '/', search = '', saved = null } = {}) {
    const elements = {};
    function element(id = '') {
      const props = {};
      const e = {
        id, value: '', textContent: '', hidden: false, children: [], parentNode: null, listeners: {},
        style: {
          set display(v) { props.display = v; }, get display() { return props.display || ''; },
          setProperty(k, v) { props[k] = v; }, getPropertyValue(k) { return props[k] || ''; },
          getPropertyPriority() { return ''; }, removeProperty(k) { delete props[k]; },
        },
        appendChild(c) { c.parentNode = e; e.children.push(c); return c; },
        insertBefore(c, ref) { c.parentNode = e; e.children.splice(e.children.indexOf(ref), 0, c); return c; },
        setAttribute() {}, addEventListener(type, fn) { this.listeners[type] = fn; },
      };
      if (id) elements[id] = e;
      return e;
    }
    const root = element('root');
    const comments = element('comments'); comments.innerHTML = 'Public comment'; root.appendChild(comments);
    const commentForm = element('comment-form'); root.appendChild(commentForm);
    for (const id of ['cf-user-avatar', 'cf-name', 'cf-comment']) commentForm.appendChild(element(id));
    const ev = element('evidence-form-wrap'); root.appendChild(ev); ev.appendChild(element('ev-name'));
    root.appendChild(element('ev-submit-btn'));
    const chat = element('chat-form'); root.appendChild(chat);
    const chatNameWrap = element(); chat.appendChild(chatNameWrap); chatNameWrap.appendChild(element('chat-name-input'));
    if (modal) root.appendChild(element('auth-overlay'));
    const listeners = [];
    const auth = {
      currentUser: null,
      onAuthStateChanged(fn) { listeners.push(fn); },
    };
    const storage = new Map(saved ? [['pdx_comment_signin_return', saved]] : []);
    const state = { opened: 0, navigations: [], posts: [] };
    const ctx = {
      console, URL, URLSearchParams, Map, auth, state,
      setTimeout() { return 1; },
      _updateUserAvatar() {},
      location: { href: 'https://politidex.fyi' + pathname + search, origin: 'https://politidex.fyi', pathname, search, hash: '', assign(u) { state.navigations.push(u); } },
      history: { state: null, replaceState() {} },
      sessionStorage: {
        getItem: k => storage.has(k) ? storage.get(k) : null,
        setItem: (k, v) => storage.set(k, v),
        removeItem: k => storage.delete(k),
      },
      document: {
        readyState: 'complete',
        getElementById: id => elements[id] || root.children.find(c => c.id === id) ||
          [...Object.values(elements)].flatMap(e => e.children).find(c => c.id === id) || null,
        createElement: () => element(),
        addEventListener() {},
      },
      fetch: async (url, opts) => {
        state.posts.push({ url, opts });
        return fns['legacy-comments'].default(new Request('https://deploy-preview-9999--politidex-org.netlify.app' + url, opts));
      },
    };
    ctx.window = ctx;
    if (modal) ctx.openAuthModal = () => { state.opened++; };
    vm.createContext(ctx);
    const boot = fs.readFileSync(path.join(ROOT, 'firebase-boot.js'), 'utf8');
    vm.runInContext(boot.slice(boot.indexOf('// Shared sign-in gate for public comments')), ctx);
    const ld = fs.readFileSync(path.join(ROOT, 'like-dislike.js'), 'utf8');
    vm.runInContext(ld.slice(ld.indexOf('  function _commentRequiresSignIn()'), ld.indexOf('  function _showCommentModal()')), ctx);
    const se = fs.readFileSync(path.join(ROOT, 'submit-evidence.js'), 'utf8');
    vm.runInContext(se.slice(se.indexOf('  function _chatRequiresSignIn()'), se.indexOf('  function initChatSystem()')), ctx);
    vm.runInContext('_syncCommentComposerAuth(); _syncChatComposerAuth();', ctx);
    const change = u => { auth.currentUser = u; ctx.PDXPostAuth.refresh(); };
    return { ctx, state, storage, change, el: ctx.document.getElementById };
  }

  {
    const b = browser();
    const forms = [['comment-form', 'cf-signin-prompt'], ['chat-form', 'chat-signin-prompt'], ['evidence-form-wrap', 'ev-signin-prompt']];
    for (const guest of [null, { uid: 'anon', isAnonymous: true, getIdToken: async () => denied.anonymous }]) {
      b.change(guest);
      for (const [form, prompt] of forms) {
        check(b.el(form).style.display === 'none', form + ' is hidden from guests');
        check(b.el(prompt).style.display === 'flex', prompt + ' is shown to guests');
      }
      check(b.el('comments').innerHTML === 'Public comment' && b.el('comments').style.display !== 'none', 'guest still sees existing comments');
      const button = b.el('cf-signin-prompt').children.find(c => c.textContent === 'Sign in to comment');
      check(!!button, 'guest prompt says Sign in to comment');
      const opened = b.state.opened;
      button.listeners.click();
      check(b.state.opened === opened + 1, 'prompt opens the existing sign-in flow');
      check(Number(b.el('auth-overlay').style.zIndex) > 2147483007, 'sign-in appears above the comment sheet');
      let rejected = false;
      try { await b.ctx.PDXPostAuth.post('/api/legacy-comments', writes[0][2]); } catch { rejected = true; }
      check(rejected && b.state.posts.length === 0, 'guest client sends no post');
    }
    b.change({ uid: 'verified-member', isAnonymous: false, displayName: 'Member', getIdToken: async () => member });
    for (const [form, prompt] of forms) {
      check(b.el(form).style.display !== 'none', form + ' appears after sign-in');
      check(b.el(prompt).style.display === 'none', prompt + ' disappears after sign-in');
    }
    check(b.el('cf-name').value === 'Member' && b.el('chat-name-input').value === 'Member', 'signed-in display name fills the composer');
    const before = count('pdx_legacy_comments');
    const res = await b.ctx.PDXPostAuth.post('/api/legacy-comments', writes[0][2]);
    check(res.status === 201 && count('pdx_legacy_comments') === before + 1, 'signed-in client posts successfully');
    check(b.state.posts[0].opts.headers.Authorization === 'Bearer ' + member, 'client sends its Firebase ID token');
    b.change(null);
    check(b.el('comment-form').style.display === 'none', 'signing out hides the composer again');
  }
  {
    const b = browser({ modal: false, pathname: '/evidence', search: '?pid=person-a' });
    b.ctx.PDXPostAuth.open();
    check(b.state.navigations[0] === '/?comment_signin=1', 'page without a sign-in sheet sends guest to the homepage sheet');
    check(b.storage.get('pdx_comment_signin_return') === '/evidence?pid=person-a', 'original page is remembered');
    const home = browser({ search: '?comment_signin=1', saved: '/evidence?pid=person-a' });
    check(home.state.opened === 1, 'homepage opens sign-in for the redirected guest');
    home.ctx.PDXPostAuth.settled();
    check(home.state.navigations[0] === '/evidence?pid=person-a', 'closing sign-in returns to the original page');
    for (const bad of ['https://evil.example/', '//evil.example/', '/\\\\evil.example']) {
      const unsafe = browser({ search: '?comment_signin=1', saved: bad });
      unsafe.ctx.PDXPostAuth.settled();
      check(unsafe.state.navigations.length === 0, 'return path rejects ' + bad);
    }
  }

  console.log('Sign-in public posts: ' + passed + ' checks passed');
} finally {
  console.error = originalError;
  globalThis.fetch = originalFetch;
  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  fs.rmSync(tmp, { recursive: true, force: true });
  sqlite.close();
}
