#!/usr/bin/env node
// The older evidence-room chat, politician comments and evidence submissions
// must pass through the shared server-side content filter.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { generateKeyPairSync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { drizzle as proxy } from 'drizzle-orm/pg-proxy';
import { tightenRules } from './tighten-firestore-comment-rules.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-comments-'));
const sqlite = new DatabaseSync(':memory:');
let passed = 0;
function check(cond, msg) { assert.ok(cond, msg); passed++; }

const db = proxy(async (query, params, method) => {
  const values = [];
  const q = query
    .replace(/greatest\(/gi, 'max(')
    .replace(/\$(\d+)/g, (_, n) => { values.push(params[Number(n) - 1]); return '?'; });
  const bound = values.map(v => v instanceof Date ? v.toISOString() : v);
  try {
    const stmt = sqlite.prepare(q);
    if (method === 'all') {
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
  for (const file of ['20270101001211_pdx_ugc_reports.sql', '20270101001212_pdx_legacy_comments.sql']) {
    sqlite.exec(fs.readFileSync(path.join(ROOT, 'netlify/database/migrations', file), 'utf8')
      .replace(/SERIAL PRIMARY KEY/g, 'INTEGER PRIMARY KEY AUTOINCREMENT')
      .replace(/TIMESTAMPTZ/g, 'TEXT')
      .replace(/DEFAULT NOW\(\)/g, 'DEFAULT CURRENT_TIMESTAMP'));
  }

  const stubs = {
    db: 'export const db = globalThis.__legacyDb;',
    auth: "export async function verifyUser(req) { return req.headers.get('authorization') === 'Bearer member' ? { uid: 'member' } : null; }",
    rate: [
      "export function clientIp() { return '127.0.0.1'; }",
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
          b.onResolve({ filter: /db[\\/]firebase-auth(\.js)?$/ }, () => ({ path: 'auth', namespace: 'stub' }));
          b.onResolve({ filter: /rate-limit(\.(js|ts))?$/ }, () => ({ path: 'rate', namespace: 'stub' }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({ contents: stubs[a.path], loader: 'js' }));
        },
      }],
    });
    const f = path.join(tmp, name + '.cjs');
    fs.writeFileSync(f, result.outputFiles[0].text);
    return require(f);
  }
  const endpoint = await load('endpoint', 'netlify/functions/legacy-comments.mts');
  const reports = await load('reports', 'netlify/lib/ugc-reports.mjs');
  check(endpoint.config.path.includes('/api/legacy-comments'), 'endpoint route is registered');

  const external = [];
  let firestoreFails = false;
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    external.push({ url: u, opts });
    if (u === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'test-admin-token' });
    if (u.startsWith('https://firestore.googleapis.com/')) return new Response('{}', { status: firestoreFails ? 500 : 200 });
    throw new Error('Unexpected external request: ' + u);
  };

  let host = 'https://politidex.fyi';
  async function rawCall(url, opts = {}) {
    return endpoint.default(new Request(host + url, opts));
  }
  async function call(body, token) {
    const headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = 'Bearer ' + token;
    const res = body === undefined
      ? await rawCall('/api/legacy-comments?pid=person-a', { headers })
      : await rawCall('/api/legacy-comments', { method: 'POST', headers, body: JSON.stringify(body) });
    return { status: res.status, data: await res.json() };
  }
  const count = () => sqlite.prepare('select count(*) as n from pdx_legacy_comments').get().n;
  const base = kind => ({
    kind, pid: 'person-a', name: 'Visitor', text: 'The published record shows this vote.',
    ...(kind === 'evidence' ? { source: 'https://example.org/record', evidenceType: 'correction' } : {}),
  });
  const rejected = ['I will kill you for this', 'You are a n1gger here', 'email me bob@example.com'];

  for (const kind of ['chat', 'comment', 'evidence']) {
    for (const text of rejected) {
      const before = count();
      const r = await call({ ...base(kind), text });
      check(r.status === 400 && r.data.code === 'content_filter', kind + ' rejects ' + text);
      check(count() === before, kind + ' does not store rejected text');
    }
    const named = await call({ ...base(kind), name: 'I will kill you' });
    check(named.status === 400 && named.data.code === 'content_filter', kind + ' filters display names');

    const ok = await call({ ...base(kind), name: 'shit visitor', text: 'This policy is shit, in my opinion.', likes: 999 });
    check(ok.status === 201, kind + ' allows anonymous visitors to post');
    check(ok.data.comment.text.includes('This policy is s***'), kind + ' masks profanity in text');
    check(ok.data.comment.name === 's*** visitor', kind + ' masks profanity in names');
    check(ok.data.comment.likes === 0 && ok.data.comment.id.startsWith('db_'), kind + ' controls stored metadata');
  }
  const badSource = await call({ ...base('evidence'), source: 'https://example.org bob@example.com' });
  check(badSource.status === 400 && badSource.data.code === 'content_filter', 'evidence source is filtered');

  const list = await call();
  check(list.status === 200 && list.data.comments.length === 3 && list.data.poll === true, 'reads stored database comments');
  const comment = list.data.comments.find(c => c.id.includes('_lc_'));
  const reply = await call({ ...base('comment'), parent_id: comment.id }, 'member');
  check(reply.status === 201 && reply.data.comment.parent_id === comment.id, 'signed-in user can reply');
  check((await call(base('chat'), 'expired')).status === 401, 'invalid sign-in is rejected');
  check((await call({ ...base('chat'), kind: 'constructor' })).status === 400, 'unknown kind is rejected');
  check((await call({ ...base('chat'), text: 'x'.repeat(5001) })).status === 400, 'oversized text is rejected');

  const vote = (likes, dislikes) => rawCall('/api/legacy-comments/vote', {
    method: 'POST', body: JSON.stringify({ id: comment.id, likes, dislikes }),
  });
  check((await vote(1, 0)).status === 200, 'database comment accepts a vote');
  check((await vote(50, 0)).status === 400, 'large vote changes are rejected');
  check((await vote(-1, -1)).status === 200, 'vote can be removed');
  const afterVote = (await call()).data.comments.find(c => c.id === comment.id);
  check(afterVote.likes === 0 && afterVote.dislikes === 0, 'votes cannot make counts negative');

  globalThis.__legacyLimited = true;
  check((await call(base('chat'))).status === 429, 'posting is rate limited');
  globalThis.__legacyLimited = false;

  const reported = await reports.loadContent('chat_message', comment.id, null);
  check(reported && reported.body === comment.text, 'database comments can be reported');
  sqlite.prepare("insert into pdx_ugc_hidden(kind,content_id) values ('chat_message',?)").run(comment.id);
  check(!(await call()).data.comments.some(c => c.id === comment.id), 'moderator-hidden comments are not returned');
  check(external.length === 0, 'database mode makes no external requests');

  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
    client_email: 'test@example.invalid',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  });
  const beforeFs = count();
  const blocked = await call({ ...base('chat'), text: rejected[0] });
  check(blocked.status === 400 && external.length === 0, 'rejected content never reaches Firestore');
  for (const kind of ['chat', 'comment', 'evidence']) {
    const r = await call({ ...base(kind), text: 'This policy is shit, in my opinion.' });
    check(r.status === 201 && !r.data.comment.id.startsWith('db_'), kind + ' writes to production Firestore');
    const write = external.at(-1);
    check(write.url.includes('/documents/comments_v2?documentId=' + r.data.comment.id), kind + ' uses the existing collection');
    check(write.opts.headers.Authorization === 'Bearer test-admin-token', kind + ' uses server credentials');
    const fields = JSON.parse(write.opts.body).fields;
    check(fields.text.stringValue.includes('s***') && !fields.text.stringValue.includes('shit'), kind + ' stores only filtered text');
    check(fields.parent_id.nullValue === null && typeof fields.created_at.integerValue === 'string', kind + ' preserves the existing document format');
  }
  check(count() === beforeFs, 'production Firestore writes do not duplicate into the database');
  check((await call()).data.poll === false, 'production does not poll the database chat');

  const writesBefore = external.length;
  host = 'https://deploy-preview-2070--politidex-org.netlify.app';
  const preview = await call(base('chat'));
  check(preview.status === 201 && preview.data.comment.id.startsWith('db_') && external.length === writesBefore, 'preview posts stay out of live Firestore');
  check((await call()).data.poll === true, 'preview chat polls the database');
  host = 'https://politidex.fyi';

  console.error = () => {};
  firestoreFails = true;
  const failed = await call(base('comment'));
  check(failed.status === 500 && !failed.data.comment, 'Firestore failure is returned to the user');
  firestoreFails = false;
  process.env.FIREBASE_SERVICE_ACCOUNT = 'unreadable';
  check((await call(base('comment'))).status === 500, 'invalid server credentials fail closed');
  console.error = originalError;
  delete process.env.FIREBASE_SERVICE_ACCOUNT;

  // Run the actual browser submission and subscription code against the endpoint.
  const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const section = (src, from, to) => {
    const a = src.indexOf(from), b = src.indexOf(to, a + from.length);
    assert.ok(a >= 0 && b > a, 'Missing section: ' + from + ' ... ' + to);
    return src.slice(a, b);
  };
  function environment() {
    const elements = {};
    const el = id => elements[id] || (elements[id] = {
      value: '', textContent: '', innerHTML: '', style: {}, disabled: false,
      classList: { add() {}, remove() {}, contains() { return false; } },
    });
    const store = new Map();
    const firestoreWrites = [];
    const state = { snapshot: null };
    const docRef = id => ({
      set() { firestoreWrites.push('set'); return Promise.resolve(); },
      update(data) { firestoreWrites.push({ id, data }); return Promise.resolve(); },
      get() {
        const ref = docRef(id);
        return Promise.resolve({ exists: true, ref, data: () => ({ likes: 0, dislikes: 0 }) });
      },
    });
    const collection = {
      doc: docRef,
      add() { firestoreWrites.push('add'); return Promise.resolve(); },
      where() { return this; },
      onSnapshot(cb) { state.snapshot = cb; return () => {}; },
    };
    const ctx = {
      console: { log() {}, warn() {}, error() {} },
      db: { collection(name) { assert.equal(name, 'comments_v2'); return collection; } },
      _commentsColl: () => collection,
      state, firestoreWrites,
      document: { hidden: false, getElementById: el, querySelectorAll: () => [] },
      localStorage: {
        getItem: k => store.has(k) ? store.get(k) : null,
        setItem: (k, v) => store.set(k, String(v)),
      },
      fetch: (url, opts) => rawCall(url, opts),
      setInterval: () => 1,
      renderChatMessages() {}, cancelChatReply() {}, cancelReply() {},
      _loadCommentsAndRender() {}, _syncCommentCountToUI() {},
    };
    ctx.window = ctx;
    vm.createContext(ctx);
    return ctx;
  }
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };
  const get = (ctx, expr) => vm.runInContext(expr, ctx);
  const oldDocs = id => ({ forEach(fn) {
    fn({ id, data: () => ({ pid: 'person-b', name: 'Earlier', text: 'Existing message', likes: 0, dislikes: 0 }) });
  } });

  const chatSrc = read('submit-evidence.js');
  const c = environment();
  vm.runInContext(
    "var _currentChatPid='chat-test', _chatUnsubscribe=null, _chatReplyToId=null, _chatVotes={}, _chatMessagesList=[];\n" +
    section(chatSrc, '  var _chatDbList = [];', '  function initChatSystem()') +
    section(chatSrc, '  function startChatRealtimeListener()', '  function renderChatMessages()') +
    section(chatSrc, '  function voteChatMessage(', '  if (document.readyState === \'loading\') {'),
    c
  );
  c.startChatRealtimeListener();
  await settle();
  const ce = id => c.document.getElementById(id);
  ce('chat-name-input').value = 'Visitor';
  ce('chat-message-input').value = rejected[0];
  await c.submitChatMessage();
  check(ce('chat-message-input').value === rejected[0], 'rejected chat input is kept');
  check(ce('chat-error-text').textContent.includes('Keep it civil'), 'chat shows the filter error');
  check(get(c, '_chatMessagesList.length') === 0, 'rejected chat is not displayed');
  ce('chat-message-input').value = 'This policy is shit';
  await c.submitChatMessage();
  check(ce('chat-message-input').value === '', 'accepted chat clears the input');
  check(get(c, '_chatMessagesList[0].text') === 'This policy is s***', 'chat displays the masked message');
  c.state.snapshot(oldDocs('old-chat'));
  check(get(c, '_chatMessagesList.length') === 2, 'existing Firestore chat merges with new messages');
  c.voteChatMessage('old-chat', 'like');
  c.voteChatMessage(get(c, '_chatDbList[0].id'), 'like');
  await settle();
  check(c.firestoreWrites.length === 1 && c.firestoreWrites[0].id === 'old-chat', 'chat only writes votes directly to existing Firestore messages');
  check(sqlite.prepare("select likes from pdx_legacy_comments where pid='chat-test'").get().likes === 1, 'chat database vote reaches the server');

  const src = read('like-dislike.js');
  const m = environment();
  vm.runInContext(
    "var _currentCommentPolitician='person-b', _replyToCommentId=null, _commentsUnsubscribe=null, _firestoreComments=[], _commentCounts={}, _commentedPids=new Set(), _myCommentVotes={};\n" +
    section(src, '  var _legacyDbComments = [];', '  var _commentsUnsubscribe = null;') +
    section(src, '  function _startCommentsRealtimeListener()', '  function _loadCommentsAndRender()') +
    section(src, '  function _voteCommentNode(', '  function closeCommentModal()') +
    section(src, '  var _commentSubmitting = false;', '  function _timeAgo(date)'),
    m
  );
  m._startCommentsRealtimeListener();
  await settle();
  const me = id => m.document.getElementById(id);
  const local = () => JSON.parse(m.localStorage.getItem('pdx_local_comments_v3') || '[]');

  me('cf-name').value = 'Visitor';
  me('cf-comment').value = rejected[1];
  await m.submitComment();
  check(me('cf-comment').value === rejected[1] && local().length === 0, 'rejected politician comment stays in the form and is not cached');
  check(me('cf-error-text').textContent.includes('Keep it civil') && me('cf-submit-btn').disabled === false, 'rejected comment shows an error and restores the button');
  me('cf-comment').value = 'This policy is shit';
  await m.submitComment();
  check(me('cf-comment').value === '' && local().length === 1 && local()[0].text === 'This policy is s***', 'accepted politician comment is cached only after filtering');

  me('ev-name').value = 'Visitor';
  me('ev-type').value = 'source';
  me('ev-source').value = 'https://example.org/record';
  me('ev-comment').value = rejected[2];
  await m.submitEvidence();
  check(local().length === 1 && me('ev-error-text').textContent.includes('Keep it civil'), 'rejected evidence is not saved and shows an error');
  me('ev-comment').value = 'This source shows a shit policy decision.';
  await m.submitEvidence();
  check(local().length === 2 && local()[1].text.startsWith('[EVIDENCE: SOURCE]') && local()[1].text.includes('s***'), 'accepted evidence stores the filtered text');

  m.state.snapshot(oldDocs('old-comment'));
  check(get(m, '_firestoreComments.length') === 3, 'existing politician comments remain alongside new ones');
  m._voteCommentNode('old-comment', 'like');
  m._voteCommentNode(local()[0].id, 'like');
  await settle();
  check(m.firestoreWrites.length === 1 && m.firestoreWrites[0].id === 'old-comment', 'politician comments and evidence never create Firestore documents directly');
  assert.deepEqual({ ...m.firestoreWrites[0].data }, { likes: 1, dislikes: 0 });
  check(local().find(x => x.id.startsWith('db_lc_')).likes === 1, 'politician comment vote persists');

  const fetchThroughServer = m.fetch;
  m.fetch = async () => { throw new Error('Network unavailable'); };
  me('cf-comment').value = 'Another reasonable comment';
  await m.submitComment();
  check(local().length === 2 && me('cf-error-text').textContent === 'Network unavailable' && m.firestoreWrites.length === 1, 'network failure does not fall back to a direct write');
  m.fetch = fetchThroughServer;

  const rules = [
    "rules_version = '2';",
    'service cloud.firestore {',
    '  match /databases/{database}/documents {',
    '    match /comments_v2/{id} {',
    '      allow read, write: if request.auth != null;',
    '    }',
    '    match /users/{uid} {',
    '      allow read, write: if request.auth != null && request.auth.uid == uid;',
    '    }',
    '  }',
    '}',
    '',
  ].join('\n');
  const tight = tightenRules(rules);
  check(tight.includes('allow read: if request.auth != null;'), 'combined read permission keeps its original condition');
  check(tight.includes('allow create, delete: if false;'), 'browsers cannot create or delete comments');
  check(!tight.includes('allow read, write: if request.auth != null;'), 'unrestricted writes are removed');
  check(tight.includes("affectedKeys().hasOnly(['likes', 'dislikes'])"), 'only vote counters can be updated');
  check(tight.includes(rules.slice(rules.indexOf('    match /users/'))), 'other collections are unchanged');
  check(tightenRules(tight) === tight, 'tightening rules twice makes no further change');
  assert.throws(() => tightenRules(rules.replace('match /users/{uid}', 'match /{document=**}')), /broader rule/);
  passed++;
  assert.throws(() => tightenRules(rules.replace('match /users/{uid}', 'match /{collection}/{id}')), /broader rule/);
  passed++;

  console.log('Legacy comments: ' + passed + ' checks passed');
} finally {
  console.error = originalError;
  globalThis.fetch = originalFetch;
  delete process.env.FIREBASE_SERVICE_ACCOUNT;
  fs.rmSync(tmp, { recursive: true, force: true });
  sqlite.close();
}
